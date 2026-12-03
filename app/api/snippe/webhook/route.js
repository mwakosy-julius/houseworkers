import { verifyWebhook } from '@snippe/sdk';
import { db } from '@/lib/db';
import { applyStatus, SNIPPE_WEBHOOK_SECRET } from '@/lib/payments';

export const dynamic = 'force-dynamic';

const STATUS_FOR_EVENT = {
  'payment.completed': 'completed',
  'payment.failed': 'failed',
  'payment.cancelled': 'cancelled',
  'payment.reversed': 'reversed',
};

// Snippe calls this when a payment finishes. The signature proves it came from Snippe.
export async function POST(request) {
  const rawBody = await request.text();
  const secret = SNIPPE_WEBHOOK_SECRET;
  if (!secret) {
    console.error('Snippe webhook received but SNP_WEBHOOK_SECRET is not set');
    return new Response('Webhook secret not configured', { status: 500 });
  }

  let event;
  try {
    event = verifyWebhook({
      rawBody,
      signature: request.headers.get('x-webhook-signature'),
      timestamp: request.headers.get('x-webhook-timestamp'),
      signingKey: secret,
    });
  } catch (err) {
    console.warn('Rejected Snippe webhook:', err.message);
    return new Response('Invalid signature', { status: 400 });
  }

  const status = STATUS_FOR_EVENT[event.type];
  const data = event.data || {};
  if (status && data.reference) {
    try {
      const sql = await db();
      await applyStatus(sql, { reference: data.reference }, status, {
        amount: status === 'completed' ? data.amount?.value : undefined,
        reason: data.failure_reason || null,
      });
    } catch (err) {
      console.error('Snippe webhook DB update failed', err);
      return new Response('Temporary error', { status: 500 }); // Snippe will retry
    }
  }
  return new Response('OK', { status: 200 });
}
