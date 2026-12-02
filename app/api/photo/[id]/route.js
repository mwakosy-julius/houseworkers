import { db } from '@/lib/db';
import { isAdmin } from '@/lib/auth';
import { currentWorkerId } from '@/lib/workerAuth';

export const dynamic = 'force-dynamic';

// Public for approved workers; pending/hidden photos only for the admin or the worker.
export async function GET(_request, { params }) {
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) return new Response('Not found', { status: 404 });
  const sql = await db();
  const [row] = await sql`
    select p.data, w.status from worker_photos p join workers w on w.id = p.worker_id
    where p.worker_id = ${Number(id)}`;
  if (!row) return new Response('Not found', { status: 404 });

  const isPublic = row.status === 'approved';
  if (!isPublic && !(await isAdmin()) && (await currentWorkerId()) !== Number(id)) {
    return new Response('Not found', { status: 404 });
  }
  return new Response(row.data, {
    headers: {
      'Content-Type': 'image/jpeg',
      'Cache-Control': isPublic ? 'public, max-age=86400, stale-while-revalidate=604800' : 'private, no-store',
    },
  });
}
