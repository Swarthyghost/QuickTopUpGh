# QuickTopUpGh apps

Each folder is an independent Next.js project with its own source, dependencies, lockfile, and commands:

- `admin/` — staff dashboard, PIN flow, and server actions.
- `buyers/` — customer storefront, accounts, and payment callbacks.
- `api/` — order, wallet, supplier, and payment webhook endpoints.

## Run locally

In a separate terminal for each app:

```sh
cd apps/buyers && cp .env.example .env.local && npm install && npm run dev
cd apps/admin && cp .env.example .env.local && npm install && npm run dev
cd apps/api && cp .env.example .env.local && npm install && npm run dev
```

Ports are 3000 (buyers), 3001 (admin), and 3002 (API). Configure each app's own `.env.local` from its example. In production, set `NEXT_PUBLIC_API_URL` for the frontends, `NEXT_PUBLIC_BUYERS_URL` for admin, `API_ALLOWED_ORIGINS` for the API, and `NEXT_PUBLIC_COOKIE_DOMAIN` where subdomain cookie sharing is needed. Add the buyer and admin auth callback URLs to Supabase's redirect allowlist.

The database schema and migrations live under `api/supabase/`; the apps currently connect to that same Supabase project.

Run checks from an app folder:

```sh
npm run typecheck
npm run lint
npm run build
```

