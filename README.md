# Echelon

A status-signaling social app run as a research study for TCSS 490 (Artifact 5: The Moonshot). Members spend play credits on dues to keep a streak, climb five tiers, and pay to unlock higher-tier profiles, while an AI concierge treats them differently by tier. See [CLAUDE.md](CLAUDE.md) for the rules and [docs/PROPOSAL.md](docs/PROPOSAL.md) for the plan.

## Stack

Next.js 15 (App Router, TypeScript, Tailwind 4) · Supabase (Postgres + Auth, RLS on every table) · Anthropic API (`claude-haiku-5-5`) · Vercel

## How it fits together

- **Reads and writes go through server code.** Signed-in users can only read their own rows (RLS). Every write uses the service role on the server.
- **Credit changes are atomic.** Server actions compute the new state with the pure, unit-tested functions in `lib/economy`, then commit it through one Postgres function, `commit_economy_change`. It updates the profile only if nobody else changed it first, and writes the ledger rows, research events, and dues or unlock record in the same transaction.
- **Missed deadlines** are applied when a profile is loaded, and by a daily cron job (`/api/cron/resolve-streaks`) so the leaderboard stays honest.
- **Research events** go through `lib/events/log.ts` or `commit_economy_change`, with user IDs only. See [docs/RESEARCH.md](docs/RESEARCH.md).

## Set up (one time)

1. **Supabase:** create a free project at supabase.com.
   - SQL Editor: paste and run `supabase/migrations/0001_init.sql`.
   - Authentication > URL Configuration: set Site URL to your site (e.g. `http://localhost:3000`), and add `http://localhost:3000/auth/callback` and `https://<your-vercel-domain>/auth/callback` to Redirect URLs.
   - Project Settings > API: copy the URL, the anon key, and the service_role key.
2. **Anthropic:** create an API key at console.anthropic.com. Without one, the concierge uses fixed fallback lines.
3. **Local env:** copy `.env.example` to `.env.local` and fill it in.
4. `npm install`, then `npm run dev` and open http://localhost:3000.

## Deploy (Vercel)

Import the GitHub repo in Vercel, add every variable from `.env.example` in Project Settings > Environment Variables (with `NEXT_PUBLIC_SITE_URL` set to the Vercel URL), and deploy. `vercel.json` schedules the streak job daily at 08:10 UTC (just after Pacific midnight).

## Checks

```
npm run lint      # TypeScript
npm test          # unit tests (economy, time, gating, concierge, consent text)
npm run build     # production build
npm run test:db   # migration + RLS tests against a scratch Postgres (see the file header)
```

`npm run test:db` creates roles and an `auth` schema, so point it at an empty throwaway database, never at Supabase.
