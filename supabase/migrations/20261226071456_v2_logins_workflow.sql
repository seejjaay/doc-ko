-- v2: sign-in, visit confirmation, history and inbox. Additive, so the earlier app version keeps working.

create table public.accounts (
  id text primary key, -- same as the patient or doctor it signs in as
  email text not null unique,
  password_hash text not null,
  role text not null check (role in ('patient', 'doctor', 'specialist'))
);

create table public.sessions (
  token_hash text primary key,
  account_id text not null references public.accounts on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.appointments add column confirmed_at timestamptz;

-- A booked time can't be removed. Checked after the whole statement, so deleting a demo copy still works.
alter table public.appointments
  drop constraint appointments_slot_id_fkey,
  add constraint appointments_slot_id_fkey foreign key (slot_id) references public.slots on delete no action;

create table public.events (
  id uuid primary key default gen_random_uuid(),
  demo_id uuid not null references public.demos on delete cascade,
  referral_id uuid references public.referrals on delete cascade,
  appointment_id uuid, -- no foreign key: a cancelled visit is removed but its history stays
  message text not null check (char_length(message) <= 700),
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  demo_id uuid not null references public.demos on delete cascade,
  account_id text not null references public.accounts on delete cascade,
  referral_id uuid references public.referrals on delete cascade,
  appointment_id uuid,
  message text not null check (char_length(message) <= 700),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index on public.events (demo_id);
create index on public.notifications (demo_id, account_id);

-- Demo accounts. Their shared password is public on purpose and listed in the README.
insert into public.accounts (id, email, password_hash, role) values
  ('ana', 'ana@doc-ko.example', 'c7c497e3080cf336b118e731d8bbebe5:23e68cd29a094d58ad8aea218fe07a4d4eced493a4c9b89003f5ca62667b70cbb5b4d501e122a3d93938a9ba28fb434f85dc935b4ad5aaddb72444afd6603393', 'patient'),
  ('ben', 'ben@doc-ko.example', 'b8befbc9a630f93f074caa9e799cc394:aac394b55c48f11f97e1af21f6bfdabcc2c0e4a31a1acacd6c4233481de3d051a7e2b29805fac8bf3b53d9a4e594c3540afdae9e5bfe03de2a83a284cb7bc054', 'patient'),
  ('tansay', 'tansay@doc-ko.example', 'fa4718a5164392b5bba47cacb635977b:327486234dd99693476cc3a2e204099c135e6f5053c9d234e251ef2e622fa79c3b4ef122d272b70ef63bfb70e7c107708fb7c73590d64ea2d13a45d38500fde2', 'doctor'),
  ('serravilla', 'serravilla@doc-ko.example', '7f5d2d758aebd89d9ed05a1f5a494324:ddc0fc45f7960ef1009f157688249a6d5fa114f57b824e5bdec12a70cabd99acb8a25418e1277e41db823362367b4b0194052b7929115cbb0d6136acf094c683', 'specialist'),
  ('lacsaron', 'lacsaron@doc-ko.example', 'ad5a953a65264b50ff99a9d8f676b2d9:b7f0f1993e6aa07aab5341b98ec78210fe0ebe29c382419b505c8a57481a7f99d3d67b139fb2e653c620165f2dfce7fffcd36fdf9a2b701d4c33a27ce633e7dd', 'specialist'),
  ('valdemor', 'valdemor@doc-ko.example', '8d7ed61a931d6a44b9b9adbadf041ad1:8e792111a5e9d8bed98c5aa592c54c1dabe7af2b161e8f44dbe97c20820a49df8a938f89329b19a3af7e22caea10177b54c893e018c0c0a370ba5814d1e99858', 'specialist'),
  ('abrantina', 'abrantina@doc-ko.example', 'd3b72f1c619fc6b4cce5b541b5239c80:1a2be5298cef560a7d44876d313cd3b666335c252cbef4ce7d2250ffa0d3a34d7e0c42cbf9e384430ebabeb2cb0fe36d8436d73fcf2df492a240388a8618d808', 'specialist'),
  ('magbalon', 'magbalon@doc-ko.example', 'c6a43340a31634eae7624a2bb9f6e8cc:87f3b5b071aab76773cafc4bbb3210be7787380475cf63336acd2f4e7df4fe5e70d48fb3a57bef60474b0395ca370144e1f17cf132576a30baf8aff815e34584', 'specialist'),
  ('almonria', 'almonria@doc-ko.example', '9cf591e8396a34012ebeb7dabe78b8f9:f4a6888241383a90da8fabf9fb62ffa6f3ac9a0e6e33b6ae2522bb10c0131592ffe17c4ccf354f7e03ec15adf483ed06e65003f13b39961b09c035f03a1103c9', 'specialist');

alter table public.accounts enable row level security;
alter table public.sessions enable row level security;
alter table public.events enable row level security;
alter table public.notifications enable row level security;
revoke all on public.accounts, public.sessions, public.events, public.notifications from anon, authenticated;
grant select, insert, update, delete on public.accounts, public.sessions, public.events, public.notifications to service_role;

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
                            approved_fields, confirmed_at, seen_at, created_at)
  values (v_demo, 'ben', 'lacsaron', v_slot, v_referral,
          array['reason', 'history', 'medications'], now() - interval '7 days', now() - interval '1 day', now() - interval '8 days');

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
                            approved_fields, confirmed_at, seen_at, note, note_at, created_at)
  values (v_demo, 'ana', 'magbalon', v_slot, v_referral, array['reason', 'history', 'allergies'],
          now() - interval '17 days', now() - interval '7 days',
          'Seen for the left shoulder. Range of motion is limited. Home exercises given; review in six weeks.',
          now() - interval '6 days', now() - interval '18 days');

  -- Starting history and inbox, built from the rows above.
  insert into events (demo_id, referral_id, message, created_at)
  select v_demo, r.id, 'Dr. Elmira Tansay sent the referral.', r.created_at from referrals r where r.demo_id = v_demo;

  insert into events (demo_id, referral_id, appointment_id, message, created_at)
  select v_demo, a.referral_id, a.id, p.name || ' booked ' || d.name || '.', a.created_at
  from appointments a join patients p on p.id = a.patient_id join doctors d on d.id = a.doctor_id where a.demo_id = v_demo;

  insert into events (demo_id, referral_id, appointment_id, message, created_at)
  select v_demo, a.referral_id, a.id, d.name || ' sent a note back.', a.note_at
  from appointments a join doctors d on d.id = a.doctor_id where a.demo_id = v_demo and a.note_at is not null;

  insert into notifications (demo_id, account_id, referral_id, message, created_at)
  select v_demo, r.patient_id, r.id, 'Dr. Elmira Tansay referred you to ' || lower(r.specialty) || '.', r.created_at
  from referrals r where r.demo_id = v_demo;

  insert into notifications (demo_id, account_id, referral_id, appointment_id, message, created_at)
  select v_demo, a.doctor_id, a.referral_id, a.id, 'New booking from ' || p.name || '. Please confirm it.', a.created_at
  from appointments a join patients p on p.id = a.patient_id where a.demo_id = v_demo and a.confirmed_at is null;

  insert into notifications (demo_id, account_id, referral_id, appointment_id, message, created_at)
  select v_demo, 'tansay', a.referral_id, a.id, d.name || ' sent a note about ' || p.name || '.', a.note_at
  from appointments a join patients p on p.id = a.patient_id join doctors d on d.id = a.doctor_id
  where a.demo_id = v_demo and a.note_at is not null;

  return v_demo;
end;
$$;

