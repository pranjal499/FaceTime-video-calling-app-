# Development and Environment

## Package commands

From `app/server`:

- `pnpm dev` — run the server with `tsx watch`.
- `pnpm build` — run TypeScript compilation.
- `pnpm start` — run compiled `dist/app.js`.
- `pnpm prisma:generate` — generate the Prisma client.

From `app/web`:

- `pnpm dev` — start the Vite development server.
- `pnpm build` — type-check/build the web app.
- `pnpm lint` — run ESLint.
- `pnpm preview` — preview the production build.

The root and `app` packages do not define useful application orchestration scripts yet.

## Environment variables observed

- `SERVER_PORT` — port used by the Express HTTP server.
- `DIRECT_SUPABASE_URL` — PostgreSQL/Supabase connection string used by Prisma.
- `TEST_USER_ID` — temporary host ID used by meeting creation.

Do not commit real values or credentials. A future `.env.example` should document safe placeholders and distinguish public web variables from server-only secrets.

## Local setup checklist

1. Install the declared pnpm version or a compatible pnpm 10 release.
2. Install dependencies in the server and web workspaces.
3. Configure server environment variables.
4. Generate Prisma client output.
5. Apply migrations against a development database if needed.
6. Start the server and web app separately.
7. Verify build/lint status before making feature claims.

## Verification status for this documentation pass

No dependency installation, database connection, server start, or frontend build was performed. The documentation is based on static repository inspection only.
