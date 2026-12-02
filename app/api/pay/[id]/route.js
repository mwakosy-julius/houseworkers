import { db } from '@/lib/db';
import { readToken, snippe, applyStatus } from '@/lib/payments';

export const dynamic = 'force-dynamic';

// The waiting page polls this. If the webhook hasn't arrived yet, we ask
// Snippe directly (at most every 5 seconds) so payments never get stuck.
export async function GET(_request, { params }) {
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) return Response.json({ error: 'not_found' }, { status: 404 });

  const token = await readToken();
  const sql = await db();
  let [p] = await sql`select * from payments where id = ${Number(id)}`;
  if (!p || p.token !== token) return Response.json({ error: 'not_found' }, { status: 404 });

  if (p.status === 'pending' && p.mode === 'live' && p.reference) {
    const [claim] = await sql`
      update payments set checked_at = now()
      where id = ${p.id} and (checked_at is null or checked_at < now() - interval '5 seconds')
      returning id`;
    if (claim) {
      try {
        const remote = await snippe().payments.get(p.reference);
        if (remote?.status && remote.status !== 'pending') {
          p = (await applyStatus(sql, { id: p.id }, remote.status, {
            amount: remote.status === 'completed' ? remote.amount?.value : undefined,
            reason: remote.failureReason || null,
          })) || p;
        }
      } catch (err) {
        console.warn('Snippe status check failed', err?.errorCode, err?.message);
      }
    }
  }

  return Response.json({ status: p.status }, { headers: { 'Cache-Control': 'no-store' } });
}
