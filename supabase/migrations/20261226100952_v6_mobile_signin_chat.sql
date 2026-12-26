-- v6: patient sign-in by mobile number (code shown on screen), and messages. Additive.

-- Sample numbers only. Nothing is ever sent to them.
alter table public.accounts add column phone text unique;
update public.accounts set phone = '09000000001' where id = 'ana';
update public.accounts set phone = '09000000002' where id = 'ben';

create table public.otp_codes (
  account_id text primary key references public.accounts on delete cascade,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0
);

-- thread: "p.<patient>.<doctor>" for a patient and a doctor, "r.<referral>.<receiving doctor>" for two doctors.
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  demo_id uuid not null references public.demos on delete cascade,
  thread text not null check (char_length(thread) <= 120),
  sender_id text not null references public.accounts,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index on public.messages (demo_id, thread, created_at);

create table public.message_reads (
  demo_id uuid not null references public.demos on delete cascade,
  account_id text not null references public.accounts on delete cascade,
  thread text not null,
  read_at timestamptz not null default now(),
  primary key (demo_id, account_id, thread)
);

alter table public.otp_codes enable row level security;
alter table public.messages enable row level security;
alter table public.message_reads enable row level security;
revoke all on public.otp_codes, public.messages, public.message_reads from anon, authenticated;
grant select, insert, update, delete on public.otp_codes, public.messages, public.message_reads to service_role;
