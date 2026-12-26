-- Doc-Ko schema. Every row in every table is fictional sample data.
-- The browser never talks to the database: only server code does, with the secret key.

create table public.doctors (
  id text primary key,
  name text not null,
  specialty text not null,
  role text not null check (role in ('referrer', 'specialist')),
  area text not null,
  distance_km numeric(4, 1) not null,
  fee_php integer not null,
  offers_online boolean not null default false,
  schedule_summary text not null
);

create table public.patients (
  id text primary key,
  name text not null,
  age integer not null,
  area text not null,
  history text not null,
  medications text not null,
  allergies text not null
);

create table public.demos (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now()
);

create table public.slots (
  id uuid primary key default gen_random_uuid(),
  demo_id uuid not null references public.demos on delete cascade,
  doctor_id text not null references public.doctors,
  starts_at timestamptz not null,
  is_online boolean not null default false,
  unique (demo_id, doctor_id, starts_at)
);

create table public.referrals (
  id uuid primary key default gen_random_uuid(),
  demo_id uuid not null references public.demos on delete cascade,
  patient_id text not null references public.patients,
  referrer_id text not null references public.doctors,
  specialty text not null,
  reason text not null check (char_length(reason) between 1 and 500),
  urgency text not null check (urgency in ('routine', 'soon', 'urgent')),
  recommended_doctor_id text references public.doctors,
  online_allowed boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  demo_id uuid not null references public.demos on delete cascade,
  patient_id text not null references public.patients,
  doctor_id text not null references public.doctors,
  -- unique: the database itself refuses a double booking
  slot_id uuid not null unique references public.slots on delete cascade,
  -- null for a direct booking; unique: one visit per referral
  referral_id uuid unique references public.referrals on delete cascade,
  approved_fields text[] not null default '{}',
  visit_reason text not null default '' check (char_length(visit_reason) <= 500),
  seen_at timestamptz,
  note text check (char_length(note) <= 1000),
  note_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.blockers (
  referral_id uuid primary key references public.referrals on delete cascade,
  demo_id uuid not null references public.demos on delete cascade,
  reason text not null check (reason in ('cost', 'schedule', 'distance', 'nervous')),
  question text check (char_length(question) <= 500),
  answer text check (char_length(answer) <= 500),
  created_at timestamptz not null default now()
);

create table public.share_links (
  id uuid primary key default gen_random_uuid(),
  demo_id uuid not null references public.demos on delete cascade,
  referral_id uuid not null references public.referrals on delete cascade,
  token_hash text not null unique,
  approved_fields text[] not null default '{}',
  expires_at timestamptz not null,
  revoked_at timestamptz,
  reply_name text check (char_length(reply_name) <= 80),
  reply text check (char_length(reply) <= 1000),
  replied_at timestamptz,
  created_at timestamptz not null default now()
);

create index on public.slots (demo_id, doctor_id, starts_at);
create index on public.referrals (demo_id);
create index on public.appointments (demo_id);
create index on public.share_links (demo_id, referral_id);

-- Row-level security on, with no policies: public keys can read and write nothing.
alter table public.doctors enable row level security;
alter table public.patients enable row level security;
alter table public.demos enable row level security;
alter table public.slots enable row level security;
alter table public.referrals enable row level security;
alter table public.appointments enable row level security;
alter table public.blockers enable row level security;
alter table public.share_links enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant select, insert, update, delete on all tables in schema public to service_role;

-- Creates (or resets) one visitor's private copy of the sample data.
create or replace function public.seed_demo(p_demo uuid default null)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_demo uuid := coalesce(p_demo, gen_random_uuid());
  v_today date := (now() at time zone 'Asia/Manila')::date;
  v_referral uuid;
  v_slot uuid;
begin
  -- Old copies are cleaned up so the free database doesn't fill.
  delete from demos where created_at < now() - interval '14 days';
  delete from demos where id = v_demo;
  insert into demos (id) values (v_demo);

  -- Open times for the next 14 days. isodow: 1 = Monday, 7 = Sunday.
  insert into slots (demo_id, doctor_id, starts_at, is_online)
  select v_demo, p.doctor_id, (d::date + p.at_time) at time zone 'Asia/Manila', p.is_online
  from (
    values
      ('serravilla', array[1, 2, 3, 4, 5], time '09:00', false),
      ('serravilla', array[1, 2, 3, 4, 5], time '10:30', false),
      ('lacsaron', array[1, 3, 5], time '17:30', false),
      ('lacsaron', array[1, 3, 5], time '18:30', true),
      ('lacsaron', array[6], time '09:00', false),
      ('valdemor', array[1, 2, 3, 4, 5], time '10:00', false),
      ('valdemor', array[2, 4], time '15:00', false),
      ('abrantina', array[2, 4], time '13:00', true),
      ('abrantina', array[6], time '11:00', false),
      ('magbalon', array[1, 2, 3, 4, 5], time '13:30', false),
      ('magbalon', array[1, 3, 5], time '15:00', false),
      ('almonria', array[6, 7], time '10:00', false),
      ('almonria', array[6, 7], time '14:00', false)
  ) as p (doctor_id, days, at_time, is_online)
  cross join generate_series(v_today + 1, v_today + 14, interval '1 day') as d
  where extract(isodow from d)::int = any (p.days);

  -- 1. Ana, cardiology, to book. The main demo story.
  insert into referrals (demo_id, patient_id, referrer_id, specialty, reason, urgency,
                         recommended_doctor_id, online_allowed, created_at)
  values (v_demo, 'ana', 'tansay', 'Cardiology',
          'Heart racing on and off over the past month. Please evaluate.', 'soon',
          'serravilla', true, now() - interval '1 day');

  -- 2. Ana, dermatology, booked.
  insert into referrals (demo_id, patient_id, referrer_id, specialty, reason, urgency,
                         recommended_doctor_id, online_allowed, created_at)
  values (v_demo, 'ana', 'tansay', 'Dermatology',
          'Itchy rash on both forearms that keeps coming back.', 'routine',
          'valdemor', true, now() - interval '6 days')
  returning id into v_referral;

  select id into v_slot from slots
  where demo_id = v_demo and doctor_id = 'valdemor' order by starts_at offset 2 limit 1;

  insert into appointments (demo_id, patient_id, doctor_id, slot_id, referral_id, approved_fields, created_at)
  values (v_demo, 'ana', 'valdemor', v_slot, v_referral, array['reason', 'allergies'], now() - interval '4 days');

  -- 3. Ben, orthopedics, unbooked for five days, so the check-in shows on its own.
  insert into referrals (demo_id, patient_id, referrer_id, specialty, reason, urgency,
                         recommended_doctor_id, online_allowed, created_at)
  values (v_demo, 'ben', 'tansay', 'Orthopedics',
          'Right knee pain for three months, worse on stairs.', 'routine',
          'almonria', false, now() - interval '5 days');

  -- 4. Ben, cardiology, seen but no note yet.
  insert into referrals (demo_id, patient_id, referrer_id, specialty, reason, urgency,
                         recommended_doctor_id, online_allowed, created_at)
  values (v_demo, 'ben', 'tansay', 'Cardiology',
          'Follow-up on high blood pressure readings at the last two visits.', 'routine',
          'lacsaron', false, now() - interval '10 days')
  returning id into v_referral;

  insert into slots (demo_id, doctor_id, starts_at)
  values (v_demo, 'lacsaron', ((v_today - 1) + time '17:30') at time zone 'Asia/Manila')
  returning id into v_slot;

  insert into appointments (demo_id, patient_id, doctor_id, slot_id, referral_id,
                            approved_fields, seen_at, created_at)
  values (v_demo, 'ben', 'lacsaron', v_slot, v_referral,
          array['reason', 'history', 'medications'], now() - interval '1 day', now() - interval '8 days');

  -- 5. Ana, orthopedics, note returned.
  insert into referrals (demo_id, patient_id, referrer_id, specialty, reason, urgency,
                         recommended_doctor_id, online_allowed, created_at)
  values (v_demo, 'ana', 'tansay', 'Orthopedics',
          'Stiff left shoulder since a fall two months ago.', 'routine',
          'magbalon', false, now() - interval '20 days')
  returning id into v_referral;

  insert into slots (demo_id, doctor_id, starts_at)
  values (v_demo, 'magbalon', ((v_today - 7) + time '13:30') at time zone 'Asia/Manila')
  returning id into v_slot;

  insert into appointments (demo_id, patient_id, doctor_id, slot_id, referral_id,
                            approved_fields, seen_at, note, note_at, created_at)
  values (v_demo, 'ana', 'magbalon', v_slot, v_referral, array['reason', 'history', 'allergies'],
          now() - interval '7 days',
          'Seen for the left shoulder. Range of motion is limited. Home exercises given; review in six weeks.',
          now() - interval '6 days', now() - interval '18 days');

  return v_demo;
end;
$$;

revoke execute on function public.seed_demo (uuid) from public, anon, authenticated;
grant execute on function public.seed_demo (uuid) to service_role;
