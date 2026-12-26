-- v12: visitors can sign up as a patient. A sign-up belongs to the demo copy it was made in. Additive.

-- No foreign key on purpose: resetting a demo copy shouldn't delete the person who signed up in it.
alter table public.patients add column demo_id uuid;
alter table public.accounts add column demo_id uuid;
alter table public.accounts alter column email drop not null;
alter table public.accounts alter column password_hash drop not null;

-- A number is unique within one demo copy, so two visitors can try the same sample number.
alter table public.accounts drop constraint accounts_phone_key;
create unique index accounts_phone on public.accounts
  (coalesce(demo_id, '00000000-0000-0000-0000-000000000000'::uuid), phone) where phone is not null;

create table public.signup_codes (
  demo_id uuid not null references public.demos on delete cascade,
  phone text not null,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0,
  primary key (demo_id, phone)
);
alter table public.signup_codes enable row level security;
revoke all on public.signup_codes from anon, authenticated;
grant select, insert, update, delete on public.signup_codes to service_role;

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
  -- Sign-ups whose demo copy has been cleaned up go with it.
  delete from accounts where demo_id is not null and demo_id not in (select id from demos);
  delete from patients where demo_id is not null and demo_id not in (select id from demos);
  return v_demo;
end;
$$;
