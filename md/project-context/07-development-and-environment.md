# Development and Environment

## Package commands

From `app/server`:

- `pnpm dev` — run the server with `tsx watch`.
- `pnpm build` — run TypeScript compilation.
- `pnpm start` — run compiled `dist/app.js`.
- `pnpm prisma:generate` — generate the Prisma client.
- `pnpm exec prisma migrate status` — verify migration state.
- `pnpm exec prisma db pull --print` — read-only schema introspection.

From `app/web`:

- `pnpm dev` — start the Vite development server.
- `pnpm build` — type-check/build the web app.
- `pnpm lint` — run ESLint.
- `pnpm preview` — preview the production build.

The root and `app` packages do not define useful application orchestration scripts yet.

## Environment variables observed

- `SERVER_PORT` — port used by the Express HTTP server.
- `DATABASE_URL` — server-only Neon PostgreSQL connection string used by the runtime Prisma adapter. The current local value is a Neon pooled endpoint.
- `DIRECT_DATABASE_URL` — optional server-only direct Neon PostgreSQL connection string for Prisma migrations and schema-engine operations. Prisma falls back to `DATABASE_URL` when this override is not set.
- `TEST_USER_ID` — temporary host ID used by meeting creation.

Do not commit real values or credentials. A future `.env.example` should document safe placeholders and distinguish public web variables from server-only secrets.

## Neon database connection policy

- Runtime application queries use `DATABASE_URL`.
- Prisma migration, status, and introspection commands prefer `DIRECT_DATABASE_URL` when available.
- `prisma7.config.ts` falls back to `DATABASE_URL` for development environments that expose only one Neon URL.
- The frontend must never receive either database variable.

## Local setup checklist

1. Install the declared pnpm version or a compatible pnpm 10 release.
2. Install dependencies in the server and web workspaces.
3. Configure server environment variables.
4. Generate Prisma client output.
5. Verify migration status against the Neon development database.
6. Start the server and web app separately.
7. Verify build/lint status before making feature claims.

## Phase 1 database verification

On 2026-12-12, against the configured Neon development endpoint:

- `pnpm.cmd prisma:generate` succeeded and generated Prisma Client 7.10.0 under `app/server/src/generated/prisma`.
- `pnpm.cmd exec prisma migrate status` succeeded and reported all five migrations up to date.
- `pnpm.cmd exec prisma db pull --print` succeeded and confirmed the application models, UUID fields, relationships, foreign keys, enum values, participant uniqueness, and indexes.
- No application migration references the Neon Managed Better Auth `neon_auth` schema.

The actual Neon URL and credentials are intentionally not recorded here.

## Phase 3 backend authentication verification

- `NEON_AUTH_BASE_URL` is the server-only Neon Managed Better Auth base URL used for cookie session introspection and JWT issuer validation.
- `NEON_AUTH_JWKS_URL` is the server-only Neon Managed Better Auth JWKS URL used to verify bearer JWT signatures.
- `GET /api/auth/me` is protected by the shared `requireAuth` middleware.
- Bearer credentials are verified locally against the configured Neon Auth JWKS with `jose`.
- Cookie credentials are verified by forwarding the cookie to Neon Auth's `get-session` endpoint.
- The trusted identity is attached to `req.auth`; client-provided user IDs are not accepted as identity.
- Missing or invalid credentials return `401` with a stable `{ error: { code, message } }` response and no sensitive provider details.
- The frontend must never receive either server verification variable; it only uses the public `VITE_NEON_AUTH_URL`.
- Live valid/expired/revoked token verification requires the Neon Auth base URL, JWKS URL, JWT configuration, and a development account.

## Phase 4 application-user synchronization

- `POST /api/user/sync` creates or updates the Prisma `users` row keyed only by the verified Neon Auth `sub` value.
- `GET /api/user/me` returns the current application profile and never accepts a user ID from the client.
- `PATCH /api/user/me` accepts only validated `displayName`, `username`, and `avatarUrl` fields.
- The Prisma repository uses an explicit public-user selection and does not expose authentication-provider fields.
- `VITE_API_URL` is the browser-safe API base URL; `FRONTEND_URL` is the server-side CORS allowlist origin.

## Phase 5 meeting authorization

- V1 meeting access uses authenticated-link access.
- `POST /api/meetings` derives `hostId` from the verified request identity.
- `GET /api/meetings` returns only caller-owned or caller-participant meetings.
- `GET /api/meetings/:meetingId` returns a privacy-safe `404` for unrelated users.
- `POST /api/meetings/:meetingId/join` creates or reactivates a participant row only while a meeting is `SCHEDULED` or `LIVE`.
- Start, end, and cancel are host-only lifecycle operations.
- Leave updates only the authenticated caller's participant row; hosts must end or cancel instead.

## Phase 6 realtime authorization

- Socket.IO is attached to the same HTTP server and uses `FRONTEND_URL` for its credentialed CORS allowlist.
- The browser provides the short-lived Neon JWT through `socket.handshake.auth.token` (with `accessToken` accepted as a compatibility alias). Cookie transport is also supported through the handshake headers.
- The server verifies the handshake with the shared Neon Auth adapter, then stores only the trusted identity in `socket.data`.
- Realtime meeting events accept meeting IDs and signaling data, never client-supplied user IDs. `meeting:join` calls the database-backed `MeetingService` before room membership is created.
- `RoomManager` is temporary process-local presence state. It is not a replacement for durable participant authorization.
- `meeting:leave`, `auth:logout`, and `disconnect` remove temporary state and attempt the durable participant leave operation. Cleanup is best-effort and idempotent.

## Phase 7 media authorization

- V1 media permission is participant-based: an active meeting member may publish and consume audio/video; the host retains meeting lifecycle authority but receives no implicit media privilege beyond membership.
- `MAX_MEETING_PARTICIPANTS` is a server-only limit with a default of 8 and valid range 2-100. It is enforced before durable joins, while realtime media events additionally require active socket membership.
- `media:create-transport` requires membership and stores the trusted socket/user/meeting scope. `media:produce` requires a same-room send transport owned by that socket. `media:consume` requires a same-room receive transport and a producer from the same meeting.
- `MediaResourceManager` is the authorization/lifecycle seam for the future mediasoup integration. It tracks resource ownership and transitively removes dependent resources on leave, logout, or disconnect.

## Phase 8 security hardening

- The HTTP API has a process-local per-client-IP limiter with a default of 120 requests per 60 seconds and a stable `429 RATE_LIMITED` response.
- Socket.IO handshakes are limited to 20 per address per 60 seconds. Media resources are limited per socket to 4 transports, 4 producers, and 16 consumers by default.
- Limits are configurable through server-only environment variables and must use a shared gateway/store when the server is scaled beyond one process.
- Browser-source regression tests reject server-only Neon/database configuration and private-key markers. Real environment files are not committed or scanned as source.
- The repeatable verification record and pending live checks are documented in `md/project-context/12-security-verification.md`.
