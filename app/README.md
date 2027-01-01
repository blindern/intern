# App

TanStack Start (SPA mode) fullstack app. Serves the SPA at `/intern/` and API routes at `/intern/api/`.

## Local development

```bash
# Start PostgreSQL
docker compose up -d database

# Install dependencies
pnpm install

# Set up environment (USERS_API_KEY and SESSION_SECRET are required)
cp .env.example .env
# Edit .env and fill in USERS_API_KEY and SESSION_SECRET

# Push database schema
pnpm drizzle-kit push

# Start dev server
pnpm dev
```

The app will be available at http://localhost:5173/intern/.

To work on the frontend without a local database, proxy server calls to production:

```bash
PROXY_API=https://foreningenbs.no pnpm dev
```

## Commands

```bash
pnpm dev          # Dev server
pnpm build        # Production build
pnpm start        # Start production server (after build)
pnpm lint         # ESLint
pnpm lint:fix     # ESLint with auto-fix
pnpm typecheck    # TypeScript type checking
pnpm test         # Unit tests (Vitest). Set TEST_DATABASE_URL to include those that need an empty database
pnpm test:e2e     # Playwright e2e tests (against production by default)
```

## E2e tests

Tests run against `https://foreningenbs.no` by default. Override with `BASE_URL`:

```bash
FBS_TEST_USERNAME=<user> FBS_TEST_PASSWORD=<pass> pnpm test:e2e
```

## API for the mobile app

`/intern/api/app/` is used by [the app](https://github.com/blindern/app), which
has the [contract](https://github.com/blindern/app/blob/main/api/openapi.yaml).
The app signs in with OpenID Connect at SimpleSAMLphp and sends the access token.
Everything but `plan` is only for members of `beboer` and `admin`, checked on
every request.
