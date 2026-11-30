# QuickTopUp Admin

Standalone staff dashboard for QuickTopUp.

## Local development

```sh
cp .env.example .env.local
npm install
npm run dev
```

The app runs at `http://localhost:3001`. Configure its environment from `.env.example`, including the API URL and buyer app URL.

## Checks

```sh
npm run typecheck
npm run lint
npm run build
```

Development and verification belong on the `Testing` branch. Promote to `Production` only after confirming the tested changes work correctly.
