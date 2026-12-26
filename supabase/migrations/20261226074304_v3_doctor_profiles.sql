-- v3: one doctor role, public doctor profiles, family doctors. Additive, so the earlier app version keeps working.

-- A family doctor can refer their patients without a visit in the app first.
alter table public.patients add column family_doctor_id text references public.doctors;
update public.patients set family_doctor_id = 'tansay' where exists (select 1 from public.doctors where id = 'tansay');

-- Written by the doctor, read by patients. Kept per demo copy, so one visitor's edits never reach another.
create table public.doctor_profiles (
  demo_id uuid not null references public.demos on delete cascade,
  doctor_id text not null references public.doctors,
  about text not null default '' check (char_length(about) <= 600),
  focus text not null default '' check (char_length(focus) <= 300),
  languages text not null default '' check (char_length(languages) <= 120),
  years integer not null default 0 check (years between 0 and 70),
  fee_php integer not null check (fee_php between 0 and 100000),
  is_public boolean not null default true,
  primary key (demo_id, doctor_id)
);
alter table public.doctor_profiles enable row level security;
revoke all on public.doctor_profiles from anon, authenticated;
grant select, insert, update, delete on public.doctor_profiles to service_role;

-- Sample profiles, plus open times for the family doctor. Safe to run twice on the same copy.
create function public.seed_doctors(p_demo uuid)
returns void
language sql
security invoker
set search_path = public
as $$
  insert into doctor_profiles (demo_id, doctor_id, about, focus, languages, years, fee_php)
  select p_demo, d.id, p.about, p.focus, p.languages, p.years, d.fee_php
  from (
    values
      ('tansay', 'I look after people and families over the long run, from check-ups to ongoing conditions. When you need someone else, I help you get there.', 'Check-ups, Ongoing conditions, Vaccinations, Referrals', 'English, Filipino', 18),
      ('serravilla', 'I explain your results in plain words, then we decide on the next step together.', 'Irregular heartbeat, High blood pressure, Heart check-ups', 'English, Filipino', 22),
      ('lacsaron', 'Many of my patients work during the day, so I keep evening hours and offer some visits online.', 'Heart check-ups, High blood pressure, Follow-up visits', 'English, Filipino, Cebuano', 9),
      ('valdemor', 'Bring your questions and the products you use now. We will go through both.', 'Rashes, Eczema, Acne, Skin checks', 'English, Filipino', 14),
      ('abrantina', 'I see most follow-ups online, so you only travel when an in-person look is needed.', 'Rashes, Acne, Online follow-ups', 'English, Filipino, Ilocano', 7),
      ('magbalon', 'I start with how the problem affects your day, and talk through every option before any procedure.', 'Shoulder and knee pain, Sports injuries, Joint problems', 'English, Filipino', 19),
      ('almonria', 'I keep weekend hours for students and workers, and focus on getting you moving again.', 'Knee and back pain, Sprains, Recovery after injury', 'English, Filipino, Bikolano', 11)
  ) as p (id, about, focus, languages, years)
  join doctors d on d.id = p.id
  on conflict do nothing;

  insert into slots (demo_id, doctor_id, starts_at, is_online)
  select p_demo, d.id, (day::date + t.at_time) at time zone 'Asia/Manila', t.is_online
  from doctors d
  cross join (values (time '08:30', false), (time '11:00', false), (time '14:00', true)) as t (at_time, is_online)
  cross join generate_series((now() at time zone 'Asia/Manila')::date + 1, (now() at time zone 'Asia/Manila')::date + 14, interval '1 day') as day
  where d.id = 'tansay' and extract(isodow from day) <= 5
  on conflict do nothing;
$$;

-- Same name and result as before; it now also adds the doctors' profiles and times.
alter function public.seed_demo (uuid) rename to seed_demo_records;
create function public.seed_demo(p_demo uuid default null)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_demo uuid := seed_demo_records(p_demo);
begin
  perform seed_doctors(v_demo);
  return v_demo;
end;
$$;

revoke execute on function public.seed_demo (uuid), public.seed_demo_records (uuid), public.seed_doctors (uuid) from public, anon, authenticated;
grant execute on function public.seed_demo (uuid), public.seed_demo_records (uuid), public.seed_doctors (uuid) to service_role;

-- Demo copies people already have.
select public.seed_doctors(id) from public.demos;
