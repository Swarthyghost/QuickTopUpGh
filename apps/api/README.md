# QuickTopUp API

Standalone API service for orders, wallets, supplier fulfillment, and payment webhooks.

## Local development

```sh
cp .env.example .env.local
npm install
npm run dev
```

The app runs at `http://localhost:3002`. Configure its environment from `.env.example`. Database schema and migrations are under `supabase/`.

## Checks

```sh
npm run typecheck
npm run lint
npm run build
```

Development and verification belong on the `Testing` branch. Promote to `Production` only after confirming the tested changes work correctly.
