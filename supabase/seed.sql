-- Fictional people and places. Nothing here describes a real doctor, patient or clinic.
-- Safe to run again.

insert into public.doctors (id, name, specialty, role, area, distance_km, fee_php, offers_online, schedule_summary, hospital_id)
values
  ('tansay', 'Dr. Elmira Tansay', 'Family medicine', 'referrer', 'Tala Ridge', 1.0, 600, false, 'Weekdays', 'sinaglaya'),
  ('serravilla', 'Dr. Paolo Serravilla', 'Cardiology', 'specialist', 'Tala Ridge', 3.0, 1800, false, 'Weekday mornings', 'sinaglaya'),
  ('lacsaron', 'Dr. Mina Lacsaron', 'Cardiology', 'specialist', 'Mayari Bay', 8.0, 900, true, 'Mon, Wed and Fri evenings, Saturday mornings', 'mayari'),
  ('valdemor', 'Dr. Iris Valdemor', 'Dermatology', 'specialist', 'Amihan Point', 2.0, 1500, false, 'Weekday mornings, Tue and Thu afternoons', 'sinaglaya'),
  ('abrantina', 'Dr. Noel Abrantina', 'Dermatology', 'specialist', 'Habagat Crossing', 11.0, 700, true, 'Tue and Thu afternoons online, Saturdays', 'habagat'),
  ('magbalon', 'Dr. Tess Magbalon', 'Orthopedics', 'specialist', 'Perlas Walk', 5.0, 2000, false, 'Weekday afternoons', 'luntianbay'),
  ('almonria', 'Dr. Rico Almonria', 'Orthopedics', 'specialist', 'Bituin Flats', 9.0, 1100, false, 'Weekends', 'mayari')
on conflict (id) do update set
  name = excluded.name,
  specialty = excluded.specialty,
  role = excluded.role,
  area = excluded.area,
  distance_km = excluded.distance_km,
  fee_php = excluded.fee_php,
  offers_online = excluded.offers_online,
  schedule_summary = excluded.schedule_summary,
  hospital_id = excluded.hospital_id;

insert into public.patients (id, name, age, area, history, medications, allergies, family_doctor_id)
values
  ('ana', 'Ana Delmoro', 34, 'Tala Ridge', 'Asthma as a child. No heart problems recorded.', 'Cetirizine 10 mg when needed', 'Penicillin', 'tansay'),
  ('ben', 'Ben Caravilla', 58, 'Mayari Bay', 'High blood pressure, noted in 2024.', 'Amlodipine 5 mg daily', 'None known', 'tansay')
on conflict (id) do update set
  name = excluded.name,
  age = excluded.age,
  area = excluded.area,
  history = excluded.history,
  medications = excluded.medications,
  allergies = excluded.allergies,
  family_doctor_id = excluded.family_doctor_id;
