# Doc-Ko

**Your doctor, your choice.** A referral and booking hub for a clinic network. Hackathon prototype.

**Live demo: https://doc-ko.vercel.app** (no sign-up)

## The problem

A referral often leaves the patient to find a specialist, arrange a new appointment, repeat their story and keep
track of the information. If something gets in the way, the visit may never happen.

## The solution

A doctor creates a referral and can recommend a specialist. The patient books that doctor or chooses another by
schedule and estimated cost, approves what gets shared, and the specialist sends a note back to the referring doctor.

Referrals move through **To book > Booked > Confirmed > Seen > Note returned**.

- The specialist **confirms** a booking, or declines it with a reason.
- The patient can **change the time** (same doctor, confirmed again) or **cancel**. So can the specialist, with a reason.
- Specialists **set their own open times**.
- Everyone has an **inbox**, and each referral shows its **history**.

When a referral stays unbooked, Doc-Ko asks **"What's stopping you?"** and offers a next step:

| Reason | What Doc-Ko offers |
|---|---|
| Too expensive | Specialists with a lower estimated fee |
| Schedule doesn't work | Evening and weekend times, and other doctors |
| Too far | Closer doctors, or online visits if the referring doctor allows them |
| Nervous or unsure | A question to the referring doctor |

These are simple rules, not AI. Doc-Ko gives no medical advice or diagnosis.

Patients can also book without a referral, or take a referral to a doctor outside the network with a secure link.
The outside doctor replies without an account, and the patient arranges the visit.

**Sustainability:** clinics subscribe for hosting, setup and support. Patients use it for free.

## Sign in

No sign-up. The sign-in screen has one-tap buttons for every demo account. The email form works too: each address is
`name@doc-ko.example` (for example `ana@doc-ko.example`) with the password `dockodemo2026`.

| Role | Accounts |
|---|---|
| Patient | `ana`, `ben` |
| Referring doctor | `tansay` |
| Specialist | `serravilla`, `lacsaron`, `valdemor`, `abrantina`, `magbalon`, `almonria` |

**Switch account** is in the header, so one person can walk the whole story. One browser holds one sign-in; use a
second device to watch two roles at once.

## Try the story in two minutes

1. As **Dr. Elmira Tansay**, send Ana a cardiology referral and recommend Dr. Paolo Serravilla.
2. Switch to **Ana**, open it, press **Demo: skip ahead 3 days**, then **Too expensive**.
3. Pick a time with Dr. Mina Lacsaron and tick what to share.
4. Switch to **Dr. Mina Lacsaron**. Only what you ticked is there. Confirm, mark as seen and send a note.
5. Switch back to **Dr. Tansay** and open the note from the inbox.

**Reset demo data** (in Account) starts over. **Open on your phone** joins a second device to the same demo: scan
first, then sign in.

## Privacy and security

- Every person, doctor and place is fictional. Do not enter real patient information.
- The browser never talks to the database. Row-level security is on for every table, with no public access.
- Passwords are stored as scrypt hashes. Sessions are random tokens in httpOnly cookies, stored only as hashes.
- Every page and action checks who is signed in and only loads that person's records.
- A specialist's page is built on the server from approved fields only, so unapproved details are never sent. A
  declined or cancelled visit removes that doctor's access.
- Secure links use a random 32-byte token, stored only as a hash. They expire in 7 days, can be revoked, accept one
  reply and ask search engines not to index them.
- Each visitor gets a private copy of the sample data. Copies older than 14 days are removed.
- **This is demo sign-in, not production identity.** The accounts and their password are public. A real deployment
  would need its own accounts, rate limiting, consent records and an audit trail.

Out of scope for this prototype: payments, chat, video calls, sign-up and real integrations.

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
