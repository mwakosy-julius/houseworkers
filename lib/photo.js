// Photos are resized to a 512×512 JPEG on the worker's phone before upload
// (which also drops location data hidden in the original), then stored in Postgres.

export const MAX_PHOTO_BYTES = 400 * 1024;

// Returns { buffer } or { error: 'photo' | 'photo_bad' }.
export function parsePhoto(dataUrl) {
  if (!dataUrl) return { error: 'photo' };
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m) return { error: 'photo_bad' };
  const buffer = Buffer.from(m[1], 'base64');
  const isJpeg = buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (!isJpeg || buffer.length > MAX_PHOTO_BYTES) return { error: 'photo_bad' };
  return { buffer };
}

export async function savePhoto(sql, workerId, buffer) {
  await sql`
    insert into worker_photos (worker_id, data) values (${workerId}, ${buffer})
    on conflict (worker_id) do update set data = excluded.data, updated_at = now()`;
  await sql`update workers set photo_version = coalesce(photo_version, 0) + 1 where id = ${workerId}`;
}

export const photoUrl = (w) => (w.photo_version ? `/api/photo/${w.id}?v=${w.photo_version}` : null);
