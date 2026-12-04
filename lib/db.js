import postgres from 'postgres';

// Vercel's Neon integration sets DATABASE_URL; Supabase sets POSTGRES_URL.
const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';

export const dbConfigured = Boolean(connectionString);

const SCHEMA = `
create table if not exists workers (
  id serial primary key,
  full_name text not null,
  gender text,
  birth_year int not null,
  phone text not null,
  has_whatsapp boolean not null default true,
  region text not null,
  area text not null,
  skills text[] not null default '{}',
  availability text[] not null default '{}',
  languages text[] not null default '{}',
  experience_years int not null default 0,
  expected_pay text,
  about text,
  reference_name text,
  reference_phone text,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  approved_at timestamptz
);
create index if not exists workers_status_idx on workers (status, approved_at desc);
create index if not exists workers_phone_idx on workers (phone);

create table if not exists reports (
  id serial primary key,
  worker_id int references workers(id) on delete cascade,
  reason text not null,
  message text,
  contact text,
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists payments (
  id serial primary key,
  token text not null,
  phone text not null,
  amount int not null,
  mode text not null,
  reference text unique,
  status text not null default 'pending',
  failure_reason text,
  next_path text,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  checked_at timestamptz
);
create index if not exists payments_token_idx on payments (token, completed_at desc);
create index if not exists payments_created_idx on payments (created_at desc);

-- Added later: photos, worker PIN login, available on/off.
alter table workers add column if not exists available boolean not null default true;
alter table workers add column if not exists available_changed_at timestamptz;
alter table workers add column if not exists photo_version int;
alter table workers add column if not exists pin_hash text;
alter table workers add column if not exists pin_failures int not null default 0;
alter table workers add column if not exists pin_locked_until timestamptz;

create table if not exists worker_photos (
  worker_id int primary key references workers(id) on delete cascade,
  data bytea not null,
  updated_at timestamptz not null default now()
);

-- Each payment unlocks one worker.
alter table payments add column if not exists worker_id int references workers(id) on delete set null;
create index if not exists payments_token_worker_idx on payments (token, worker_id) where status = 'completed';

-- No approval step: anyone still waiting goes live.
update workers set status = 'approved', approved_at = coalesce(approved_at, now()) where status = 'pending';

create table if not exists worker_sessions (
  token text primary key,
  worker_id int not null references workers(id) on delete cascade,
  expires_at timestamptz not null
);
`;

function client() {
  if (!connectionString) {
    throw new Error('No database configured. Set DATABASE_URL (or add Neon/Supabase in Vercel Storage).');
  }
  if (!globalThis.__hwSql) {
    globalThis.__hwSql = postgres(connectionString, {
      prepare: false, // works with connection poolers (Supabase, Neon)
      max: 3,
      idle_timeout: 20,
      connect_timeout: 10,
    });
  }
  return globalThis.__hwSql;
}

// Returns the sql client, creating the tables the first time it is used.
export async function db() {
  const sql = client();
  if (!globalThis.__hwSchema) {
    globalThis.__hwSchema = sql.unsafe(SCHEMA).catch((err) => {
      globalThis.__hwSchema = undefined;
      throw err;
    });
  }
  await globalThis.__hwSchema;
  return sql;
}
