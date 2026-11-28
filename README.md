# HouseWorkers TZ

A free website where house workers in Tanzania register, and families find and contact them directly. No fees.

- **Swahili and English** (toggle in the header, Swahili by default)
- **Search** by name/area, region, type of work and live-in / day work
- **Worker profiles** with Call and WhatsApp buttons. Exact addresses are never collected.
- **Registration form** with checks (18+, valid Tanzanian phone number, consent to be listed)
- **Admin page** (`/admin`): approve, hide or delete profiles, and handle reports
- **Report / remove** form on every profile, so workers can ask to be removed and anyone can flag a problem
- **Safety tips** page for employers and workers

Built with Next.js and Postgres. The database tables are created automatically the first time the site runs.

## Setting it up on Vercel

1. **Import this repository** into Vercel (Add New → Project).
2. **Add a database:** in the Vercel project, open **Storage** → create **Neon** (or Supabase) and connect it to this project. Vercel adds `DATABASE_URL` (or `POSTGRES_URL`) automatically.
3. **Set the admin password:** Settings → Environment Variables → add `ADMIN_PASSWORD` with a long password only you know.
4. **Redeploy** (Deployments → ⋯ → Redeploy) so the new settings take effect.

Then open `/admin` on your site and log in with that password. New registrations wait in **Pending** until you approve them.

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
