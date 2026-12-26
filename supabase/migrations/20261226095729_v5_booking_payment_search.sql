-- v5: hospitals, demo payments, meeting links, "seeing someone outside".
-- Additive, so the earlier app version keeps working.

create table public.hospitals (
  id text primary key,
  name text not null,
  area text not null,
  distance_km numeric(4, 1) not null
);

-- Made up, and checked against real facility names.
insert into public.hospitals (id, name, area, distance_km) values
  ('sinaglaya', 'Sinaglaya Community Hospital', 'Tala Ridge', 3.0),
  ('luntianbay', 'Luntianbay Specialty Clinic', 'Perlas Walk', 5.0),
  ('mayari', 'Mayari Bay Medical Center', 'Mayari Bay', 8.0),
  ('habagat', 'Habagat Crossing Clinic', 'Habagat Crossing', 11.0);

alter table public.doctors add column hospital_id text references public.hospitals;
update public.doctors set hospital_id = case id
  when 'magbalon' then 'luntianbay'
  when 'lacsaron' then 'mayari'
  when 'almonria' then 'mayari'
  when 'abrantina' then 'habagat'
  else 'sinaglaya' end;

-- The patient is seeing a doctor outside the network. Cleared if they change their mind.
alter table public.referrals add column outside_at timestamptz;

alter table public.appointments add column meeting_url text
  check (meeting_url like 'https://%' and char_length(meeting_url) <= 500);

-- Simulated: no money moves. Kept apart from the visit, because a cancelled visit is removed and its
-- refund must not disappear with it.
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  demo_id uuid not null references public.demos on delete cascade,
  patient_id text not null references public.patients,
  doctor_id text not null references public.doctors,
  appointment_id uuid not null unique,
  amount_php integer not null check (amount_php >= 0),
  paid_at timestamptz not null default now(),
  refunded_at timestamptz
);
create index on public.payments (demo_id, patient_id);

alter table public.hospitals enable row level security;
alter table public.payments enable row level security;
revoke all on public.hospitals, public.payments from anon, authenticated;
grant select, insert, update, delete on public.hospitals, public.payments to service_role;

-- Books the time and records the payment together, so neither can exist without the other.
create function public.book_visit(
  p_demo uuid, p_patient text, p_doctor text, p_slot uuid, p_referral uuid, p_note text, p_amount integer
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_visit uuid;
begin
  insert into appointments (demo_id, patient_id, doctor_id, slot_id, referral_id, approved_fields, visit_reason, confirmed_at)
  values (p_demo, p_patient, p_doctor, p_slot, p_referral,
          case when p_referral is null then '{}'::text[] else array['reason'] end, p_note, now())
  returning id into v_visit;

  if p_amount is not null then
    insert into payments (demo_id, patient_id, doctor_id, appointment_id, amount_php)
    values (p_demo, p_patient, p_doctor, v_visit, p_amount);
  end if;
  update referrals set outside_at = null where id = p_referral and demo_id = p_demo;
  return v_visit;
end;
$$;

-- Removes a visit that hasn't happened and refunds it in the same step.
-- Returns the refunded amount, 0 if nothing had been paid, or null if there was nothing to cancel.
create function public.cancel_visit(p_demo uuid, p_visit uuid)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_amount integer;
begin
  delete from appointments where id = p_visit and demo_id = p_demo and seen_at is null;
  if not found then
    return null;
  end if;
  update payments set refunded_at = now()
  where appointment_id = p_visit and demo_id = p_demo and refunded_at is null
  returning amount_php into v_amount;
  return coalesce(v_amount, 0);
end;
$$;

-- Bookings no longer wait for an answer, so the sample inbox shouldn't ask for one.
create or replace function public.seed_demo(p_demo uuid default null)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_demo uuid := seed_demo_records(p_demo);
begin
  perform seed_doctors(v_demo);
  update notifications set message = replace(message, ' Please confirm it.', '') where demo_id = v_demo;
  return v_demo;
end;
$$;

revoke execute on function
  public.book_visit (uuid, text, text, uuid, uuid, text, integer), public.cancel_visit (uuid, uuid)
  from public, anon, authenticated;
grant execute on function
  public.book_visit (uuid, text, text, uuid, uuid, text, integer), public.cancel_visit (uuid, uuid)
  to service_role;
