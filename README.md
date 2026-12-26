# Doc-Ko

**Your doctor, your choice.** An appointment app for a clinic network that also carries referrals through. Hackathon prototype.

**Live demo: https://doc-ko.vercel.app** (no sign-up)

## The problem

A referral often leaves the patient to find a specialist, arrange a new appointment, repeat their story and keep
track of the information. If something gets in the way, the visit may never happen.

## The solution

Patients search by doctor, specialty, hospital or concern, filter the results, read a profile and book. When a doctor
refers a patient to another doctor, the patient books the recommended one or another, sees exactly what will be sent
(the referrer's reason, plus an optional note), and the new doctor sends a note back to the one who referred.

Referrals move through **To book > Booked > Seen > Note returned**.

- A booking is **confirmed at once**, because doctors set their own open times and a time can't be booked twice.
- **Online visits are paid while booking** (simulated). The doctor then sends the meeting link. In-person visits are
  paid at the clinic.
- The patient can **change the time** (same doctor, same kind of visit) or **cancel**, and so can the doctor, with a
  reason. A paid visit that is cancelled is refunded.
- Doctors can set **weekly hours** for up to eight weeks at once, or change single days.
- Doctors **set their own open times** and **write their own profile**, which they can hide. Patients pick from a
  **calendar**.
- A doctor can refer only their own patients: ones they have seen, or whose family doctor they are.
- Everyone has an **inbox** with updates and **messages**, and each referral shows its **history**.
- Patients and doctors can message once a booking or referral connects them. Two doctors sharing a referral have a
  private thread. Patient updates are also shown as sent by text and email (simulated).

When a referral stays unbooked, Doc-Ko asks **"What's stopping you?"** and offers a next step:

| Reason | What Doc-Ko offers |
|---|---|
| Too expensive | Doctors with a lower estimated fee |
| Schedule doesn't work | Evening and weekend times, and other doctors |
| Too far | Closer doctors, or online visits if the referring doctor allows them |
| Nervous or unsure | A message to the doctor who referred them |

These are simple rules, not AI. Doc-Ko gives no medical advice or diagnosis.

Patients can also book without a referral. To see their own doctor elsewhere, they print a **referral letter** and
tap **I'll see my own doctor**, so the referring doctor knows.

**Sustainability:** clinics subscribe for hosting, setup and support. Patients use it for free.

## Sign in

**Anyone can browse doctors and profiles** without an account. Booking asks for a quick sign-up (name, age and a
sample mobile number starting `0900`, confirmed with a code shown on screen), or use **Sign in**, which has one-tap
buttons for every demo account.

- **Patients** can also sign in with a mobile number and a one-time code: `0900 000 0001` (Ana) or `0900 000 0002`
  (Ben). Nothing is texted; the code is shown on screen.
- **Doctors** can use `name@doc-ko.example` (for example `tansay@doc-ko.example`) with the password `dockodemo2026`.

| Role | Accounts |
|---|---|
| Patient | `ana`, `ben` |
| Doctor | `tansay` (family medicine), `serravilla`, `lacsaron`, `valdemor`, `abrantina`, `magbalon`, `almonria` |

**Switch account** is the round button in the header, so one person can walk the whole
story. One browser holds one sign-in; use a second device to watch two roles at once.

## Try the story in two minutes

1. As **Ana**, book a visit with Dr. Elmira Tansay.
2. Switch to **Dr. Tansay**, mark it as seen and press **Refer to another doctor** (cardiology,
   recommending Dr. Paolo Serravilla).
3. Switch to **Ana**, open the referral, press **Demo: skip ahead 3 days**, then **Too expensive**.
4. Pick a time with Dr. Mina Lacsaron and review what will be sent.
5. Switch to **Dr. Lacsaron**. Only the reason and your note are there. Mark as seen and send a note.
6. Switch back to **Dr. Tansay** and open the note from the inbox.

Short on time? Ana already has a cardiology referral waiting. **Reset demo data** (in Account) starts over.
**Open on your phone** joins a second device to the same demo: scan first, then sign in.

## Privacy and security

- Every person, doctor and place is fictional. Do not enter real patient information.
- The browser never talks to the database. Row-level security is on for every table, with no public access.
- Passwords are stored as scrypt hashes. One-time codes are stored as hashes, last 5 minutes and allow 5 tries.
  **In this demo the code is shown on screen, so it proves nothing about who holds the phone.** Sessions are random tokens in httpOnly cookies, stored only as hashes.
- Every page and action checks who is signed in and only loads that person's records.
- A doctor receiving a patient sees a page built on the server from what was sent: the reason and the patient's note.
  Health records are never sent, and the receiving doctor cannot open the referring doctor's page. A cancelled visit
  removes their access.
- Messages are only shown to the two people in a conversation, checked on the server. The doctors' thread is private
  to them, so a doctor could mention something the patient did not send.
- Meeting links must be `https` addresses, and patients see which site a link opens before pressing it.
- **Payments are simulated.** No card or e-wallet details are asked for and no money moves. A real version would use a
  licensed payment provider, so Doc-Ko never holds money.
- Each visitor gets a private copy of the sample data. Copies older than 14 days are removed.
- **This is demo sign-in, not production identity.** The accounts and their password are public. A real deployment
  would need its own accounts, rate limiting, consent records and an audit trail.

Out of scope for this prototype: real payments, built-in video calls, sign-up, real SMS or email and real integrations.

## Built with

Next.js 16, TypeScript, Tailwind CSS 4, Supabase (Postgres), Vercel, Vitest and Playwright.

## Setup

Needs Node 22 or newer and a Supabase project.

```bash
git clone https://github.com/seejjaay/doc-ko.git
cd doc-ko
npm install
cp .env.example .env.local    # add your Supabase URL and secret key
npx supabase db push --remote="YOUR_DATABASE_CONNECTION_STRING" --include-seed
npm run dev
```

Checks:

```bash
npm test                                             # referral rules
npm run build && npm run test:e2e                    # full story in a phone-sized browser (uses Microsoft Edge)
node --env-file=.env.local scripts/db-check.mjs      # double booking, reset and public-access checks
```

To deploy, import the repo into Vercel and set the two variables from `.env.example`. `vercel.json` runs the server
in Singapore, next to the database. Change the region if your database is elsewhere.

## License

[MIT](LICENSE)
