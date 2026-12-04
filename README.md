# HouseWorkers TZ

A free website where house workers in Tanzania register, and families find and contact them directly. No fees.

- **Swahili and English** (toggle in the header, Swahili by default)
- **Search** by name/area, region, type of work and live-in / day work
- **Worker profiles** with Call and WhatsApp buttons. Exact addresses are never collected.
- **Registration form** with checks (18+, valid Tanzanian phone number, consent to be listed). New workers appear in search **immediately** — there is no admin page or approval step.
- **Safety tips** page for employers and workers

Built with Next.js and Postgres. The database tables are created automatically the first time the site runs.

## Setting it up on Vercel

1. **Import this repository** into Vercel (Add New → Project).
2. **Add a database:** in the Vercel project, open **Storage** → create **Neon** (or Supabase) and connect it to this project. Vercel adds `DATABASE_URL` (or `POSTGRES_URL`) automatically.
3. **Redeploy** (Deployments → ⋯ → Redeploy) so the new settings take effect.

## Worker photos, PIN and "available" switch

- Workers must add a photo when registering. It's cropped and shrunk to 512×512 on their phone before upload (which also removes hidden location data) and stored in the database.
- Registration asks only for the essentials: no PIN and no reference/next of kin.
- There is no worker login. "Wasifu wangu" (My profile) only appears on the phone a worker registered with, where they stay recognised for a year. Everyone else who opens `/my` is sent to the homepage. There they can:
  - switch their profile **off** when they find work (they disappear from search and nobody can pay for their number) and back **on** when they're looking again,
  - change their photo,
  - delete their profile.
- If a worker changes phone or clears their browser, they can no longer reach "Wasifu wangu". Their profile stays listed until they re-register or it is removed in the database.

## Charging families to see contacts

Searching and browsing profiles is always free. When payments are on, a worker's phone number and WhatsApp button are hidden until the visitor pays (TSh 1,000 by default). One payment unlocks every worker's contacts for 24 hours in that browser. Workers never pay.

Payments go through [Snippe](https://snippe.sh) (M-Pesa, Airtel Money, Mixx by Yas, HaloPesa): the payer gets a PIN prompt on their phone, and the site unlocks as soon as Snippe confirms.

| Variable | What it does |
| --- | --- |
| `PAYMENT_MODE=test` | Try the paid flow with fake payments (you click "succeeds" or "fails"). |
| `SNP_SECRET_KEY` (or `SNIPPE_API_KEY`) | Your Snippe API key. Setting it turns on **real** payments. |
| `SNP_WEBHOOK_SECRET` (or `SNIPPE_WEBHOOK_SECRET`) | From Snippe dashboard → Settings → Webhook Secret, so the site only trusts real Snippe confirmations. |
| `SNP_BASE_URL` | Optional. Defaults to `https://api.snippe.sh`. |
| `SNP_WEBHOOK_URL` | Optional. Defaults to `https://YOUR-SITE/api/snippe/webhook`. |
| `CONTACT_PRICE` | Price in TSh (default 1000, minimum 500). |
| `ACCESS_HOURS` | Hours one payment keeps contacts unlocked (default 24). |
| `PAYMENT_MODE=off` | Make contacts free again without removing your keys. |

In Snippe, set the webhook URL to `https://YOUR-SITE/api/snippe/webhook`. The site also sends this URL with every payment, and checks Snippe directly while the payer waits, so a payment is never stuck if a webhook is late.

Payments and totals are in your Snippe dashboard (and in the `payments` table of the database).

## Changing things

- Site name: `SITE_NAME` in `lib/options.js`
- Regions, types of work, report reasons: `lib/options.js`
- All Swahili and English text: `lib/i18n.js`
- Colours and layout: `app/globals.css`

## Running locally

```bash
npm install
cp .env.example .env.local   # then fill in DATABASE_URL and ADMIN_PASSWORD
npm run dev
```
