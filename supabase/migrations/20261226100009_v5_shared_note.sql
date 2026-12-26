-- What a doctor may see is recorded per visit. "note" marks a patient note that was meant to be sent,
-- so text a patient chose not to share on an older visit stays hidden.
create or replace function public.book_visit(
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
          case when p_referral is null then array['note'] else array['reason', 'note'] end, p_note, now())
  returning id into v_visit;

  if p_amount is not null then
    insert into payments (demo_id, patient_id, doctor_id, appointment_id, amount_php)
    values (p_demo, p_patient, p_doctor, v_visit, p_amount);
  end if;
  update referrals set outside_at = null where id = p_referral and demo_id = p_demo;
  return v_visit;
end;
$$;
