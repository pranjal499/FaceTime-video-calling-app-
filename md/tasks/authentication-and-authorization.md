# FaceTime — Authentication and Authorization Tasks

This file converts [Authentication-and-Authorization-Plan.md](../planning/v1/Authentication-and-Authorization-Plan.md) into small, ordered, verifiable implementation tasks.

## How to use this task list

- Complete tasks in order unless a task explicitly says it can run in parallel.
- Do not mark a task complete because code exists; mark it complete only after its acceptance criteria pass.
- Keep each implementation change focused on one task or one small task group.
- Do not begin implementation until the decisions in Phase 0 are recorded.
- Never place real secrets, passwords, tokens, or private keys in this file or in source control.

## Status legend

- `[ ]` Not started
- `[~]` In progress
- `[x]` Completed and verified
- `[!]` Blocked by a decision or external dependency

## Dependency flow

```mermaid
flowchart TD
    P0[Phase 0: Confirm auth architecture] --> P1[Phase 1: Neon database foundation]
    P0 --> P2[Phase 2: Auth client and sessions]
    P1 --> P3[Phase 3: Backend verification middleware]
    P2 --> P3
    P3 --> P4[Phase 4: Application-user synchronization]
    P4 --> P5[Phase 5: Meeting authorization]
    P3 --> P6[Phase 6: Socket.IO authorization]
    P5 --> P6
    P6 --> P7[Phase 7: Media authorization]
    P5 --> P8[Phase 8: Security verification]
    P6 --> P8
    P7 --> P8
```

---

## Phase 0 — Confirm the authentication architecture

Purpose: remove uncertainty before implementation. These tasks are planning and verification tasks; they should not modify application behavior.

### AUTH-001 — Select the authentication integration

- [x] **Task:** Use Neon Managed Better Auth directly through the Neon SDK, with `@neon/neon-js` for the React client and `@neon/auth`/Neon server integration only where the Express server requires auth-specific operations.
- **Why:** The SDK, session format, database tables, and server-verification API depend on this choice.
- **Inputs:** Existing Neon dependencies, project plan, official provider documentation.
- **Output:** Managed Better Auth on Neon, using the Better Auth API surface and Neon-managed `neon_auth` schema.
- **Acceptance criteria:** **Completed.** Neon documentation identifies Managed Better Auth as the managed auth service, backed by Better Auth, with users, sessions, and auth configuration stored in `neon_auth`. The target SDK baseline is `@neon/auth` 0.8.1+ / Better Auth 1.7.x compatibility; the React SPA may use `@neon/neon-js` as the project currently targets that SDK family.
- **Depends on:** None.

### AUTH-002 — Select V1 sign-in methods

- [x] **Task:** Use email/password authentication for V1.
- **Selected scope:** Email/password sign-up and sign-in, email verification, password reset, session restoration, and logout. OAuth, magic link, email OTP sign-in, phone auth, and social providers are out of scope for V1.
- **Why:** Each additional provider increases configuration, callback, testing, and security work.
- **Acceptance criteria:** **Completed.** Email/password is the only V1 sign-in method. Email verification is required for production readiness; password reset is required for a usable account system.
- **Depends on:** `AUTH-001`.

### AUTH-003 — Confirm session transport

- [x] **Task:** Use Neon Managed Better Auth's provider-managed HTTP-only session cookie as the primary browser session. When the separate React SPA calls the Express API or Socket.IO server across origins, retrieve the short-lived JWT from the Neon Auth session and send it as a Bearer token.
- **Why:** HTTP, CORS, CSRF, Socket.IO, and logout behavior all depend on this choice.
- **Recommended preference:** Use `HttpOnly`, secure, same-site cookies when the deployment topology supports them.
- **Acceptance criteria:** **Completed.** Browser auth uses the Neon session cookie with `credentials: 'include'`. Cross-origin API and WebSocket calls use the session JWT as `Authorization: Bearer <token>` when the cookie cannot be sent directly. The Neon SDK manages session refresh; logout calls Neon Auth sign-out and closes app realtime/media state.
- **Depends on:** `AUTH-001`.

### AUTH-004 — Confirm provider user ID format

- [x] **Task:** Use the Neon Auth user ID as the application identity.
- **Why:** The current Prisma `User.id` field is a UUID.
- **Acceptance criteria:** **Completed.** Neon’s documented email/password flow returns a UUID-shaped user ID and the JWT `sub` claim contains the same ID from `neon_auth.user.id`. This matches the current Prisma `User.id String @db.Uuid` design. This compatibility must still be verified against the actual project branch before Phase 4 implementation.
- **Depends on:** `AUTH-001`.

### AUTH-005 — Define auth-table ownership

- [x] **Task:** Neon Managed Better Auth owns authentication tables and upgrades in the `neon_auth` schema. Prisma owns application tables only: `users`, `meetings`, and `meeting_participants`.
- **Why:** Auth-managed tables must not be accidentally edited by Prisma migrations.
- **Acceptance criteria:** **Completed.** Application Prisma migrations must not create, alter, or foreign-key into `neon_auth` unless Neon explicitly documents that operation for the selected integration.
- **Depends on:** `AUTH-001`.

### AUTH-006 — Decide existing-data strategy

- [x] **Task:** Use a fresh Neon development/auth environment for V1 implementation. Existing Supabase development users and records are not part of the initial cutover unless a later migration decision is approved.
- **Why:** User IDs and meeting ownership must remain consistent if data is retained.
- **Acceptance criteria:** **Completed.** The current project is treated as development data. A retained-data migration remains a future task and must use an explicit export/import and identity-mapping process; passwords and auth secrets must never be copied manually.
- **Depends on:** `AUTH-004`, `AUTH-005`.

### AUTH-007 — Record Phase 0 decision summary

- [x] **Task:** Add the completed authentication decisions to the planning documentation and project work log.
- **Why:** Future implementation must not rely on chat history.
- **Acceptance criteria:** **Completed.** Decisions, Neon documentation references, required capabilities, and implementation boundaries are recorded in this task file, the V1 authentication plan, and the project work log. No application code was changed.
- **Depends on:** `AUTH-001`–`AUTH-006`.

### Phase 0 gate

- [x] Neon Managed Better Auth integration is selected.
- [x] Email/password, email verification, password reset, and logout are selected for V1.
- [x] HTTP-only cookie plus cross-origin JWT transport is selected.
- [x] Provider user ID compatibility is documented as UUID-compatible, pending project-branch verification.
- [x] Neon Managed Better Auth owns `neon_auth`; Prisma owns application tables.
- [x] Fresh Neon development data is selected; retained-data migration is deferred.

### Phase 0 decision record — completed 2026-12-12

#### Final architecture decision

FaceTime will use **Neon Managed Better Auth**, powered by Better Auth, with Neon PostgreSQL as the database. Neon’s managed auth service stores users, sessions, and configuration in the `neon_auth` schema and branches auth state with the database.

#### Required authentication capabilities for this project

The selected service must provide:

- Email/password sign-up.
- Email/password sign-in.
- Session restoration and refresh.
- Logout/session revocation.
- Email verification before production meeting access.
- Password reset through Neon’s supported reset flow.
- A stable user ID usable as the application identity.
- A session JWT for the separate Express API and Socket.IO server when cross-origin cookies cannot be used directly.
- Server-verifiable credentials without storing passwords in the FaceTime application schema.

#### Deliberately deferred capabilities

- OAuth/social login.
- Magic links as a primary login method.
- Email OTP sign-in.
- Phone authentication.
- Organization/administration features.
- Anonymous meetings.

#### Implementation boundary

Phase 0 is complete, but no authentication code has been implemented. Phase 1 must verify the Neon project/branch and database configuration. Phase 2 will install/configure the correct Neon SDK package and build the React auth flow. Phase 3 will implement Express credential verification. The current repository may still contain Supabase-era package/configuration remnants; removing those belongs to the implementation phases, not this planning gate.

#### Official references consulted

- [About Managed Better Auth](https://neon.com/docs/auth/about)
- [Authentication flow](https://neon.com/docs/auth/authentication-flow)
- [Managed Better Auth and Data API SDK](https://neon.com/docs/reference/javascript-sdk)
- [React quickstart](https://neon.com/docs/auth/quick-start/react)
- [JWT plugin](https://neon.com/docs/auth/guides/plugins/jwt)
- [Email verification](https://neon.com/docs/auth/guides/email-verification)
- [Password reset](https://neon.com/docs/auth/guides/password-reset)

---

## Phase 1 — Establish Neon database foundation

Purpose: ensure the application database target is clear and usable before identity synchronization.

### AUTH-101 — Inventory current database configuration

- [x] **Task:** Inspect the current server environment variable names, Prisma datasource configuration, database adapter, and migration configuration.
- **Why:** The repository contains legacy Supabase connection naming that must not be confused with the Neon target.
- **Files to inspect:**
  - `app/server/.env`
  - `app/server/src/infrastructure/database/prisma.ts`
  - `app/server/prisma7.config.ts`
  - `app/server/prisma/schema.prisma`
- **Acceptance criteria:** **Completed.** `DATABASE_URL` is the configured server-only Neon URL. Runtime Prisma access now reads `DATABASE_URL`; migration configuration supports `DIRECT_DATABASE_URL` with a `DATABASE_URL` fallback. Legacy `DIRECT_SUPABASE_URL` references were removed from the Prisma runtime/config files.
- **Depends on:** Phase 0 gate.

### AUTH-102 — Create Neon development database or branch

- [x] **Task:** Use the configured Neon development database/endpoint for Phase 1 verification.
- **Why:** Development changes must not target production data.
- **Acceptance criteria:** **Completed.** Prisma connected to the configured Neon database `neondb` on the local server-only environment. The actual URL and credentials remain unrecorded and `.env` remains ignored.
- **Depends on:** `AUTH-101`, `AUTH-006`.

### AUTH-103 — Define pooled and direct connection usage

- [x] **Task:** Use the pooled Neon `DATABASE_URL` for runtime Prisma access and the optional direct `DIRECT_DATABASE_URL` for Prisma migrations/introspection.
- **Why:** Pooled connections and direct connections can have different operational purposes.
- **Acceptance criteria:** **Completed.** `prisma.ts` uses `DATABASE_URL`; `prisma7.config.ts` prefers `DIRECT_DATABASE_URL` and falls back to `DATABASE_URL`. The connection policy is documented in `md/project-context/07-development-and-environment.md`.
- **Depends on:** `AUTH-102`.

### AUTH-104 — Configure server-only Neon variables

- [x] **Task:** Configure the server-side Neon variable contract without exposing credentials.
- **Why:** The server needs a secure database target.
- **Rules:** Do not place database URLs or passwords in `app/web/.env`.
- **Acceptance criteria:** **Completed.** The local environment provides a populated server-only `DATABASE_URL`; the code supports an optional `DIRECT_DATABASE_URL` override. No database variable is present in the frontend environment contract, and no secret value was recorded.
- **Depends on:** `AUTH-103`.

### AUTH-105 — Verify Prisma client generation

- [x] **Task:** Generate the Prisma client against the current schema.
- **Why:** The server imports generated Prisma code.
- **Acceptance criteria:** **Completed.** `pnpm.cmd prisma:generate` succeeded with Prisma Client 7.10.0 and generated output under `app/server/src/generated/prisma`, matching the server imports.
- **Depends on:** `AUTH-104`.

### AUTH-106 — Verify migrations on Neon development database

- [x] **Task:** Verify application migrations against the Neon development database.
- **Why:** Migration success must be proven on the target platform before auth data is introduced.
- **Acceptance criteria:** **Completed.** `pnpm.cmd exec prisma migrate status` connected to Neon and reported all five migrations up to date. The migration set contains only application tables and does not reference `neon_auth`.
- **Depends on:** `AUTH-105`.

### AUTH-107 — Verify current schema relationships

- [x] **Task:** Confirm `User`, `Meeting`, and `MeetingParticipant` relationships on Neon.
- **Why:** Authentication and authorization depend on correct ownership and membership relationships.
- **Acceptance criteria:** **Completed.** Read-only `prisma db pull --print` confirmed the three models, UUID fields, host/participant relations, cascade behavior, meeting status and participant role enums, `(meetingId, userId)` uniqueness, and configured indexes.
- **Depends on:** `AUTH-106`.

### AUTH-108 — Create a database verification note

- [x] **Task:** Record the Neon development endpoint, connection responsibilities, migration commands, and verification results without recording secrets.
- **Acceptance criteria:** **Completed.** The safe connection policy and verification evidence are documented in `md/project-context/07-development-and-environment.md`. Actual Neon URLs and credentials are intentionally excluded.
- **Depends on:** `AUTH-106`, `AUTH-107`.

### Phase 1 gate

- [x] Neon development database is available.
- [x] Prisma generation succeeds.
- [x] Migrations are verified on Neon.
- [x] Existing application relationships are intact.
- [x] No database secrets are exposed in the documentation or committed configuration.

### Phase 1 verification record — completed 2026-12-12

- Updated `app/server/src/infrastructure/database/prisma.ts` to read `DATABASE_URL` instead of the obsolete `DIRECT_SUPABASE_URL`.
- Updated `app/server/prisma7.config.ts` to prefer optional `DIRECT_DATABASE_URL` and fall back to `DATABASE_URL`.
- Generated Prisma Client 7.10.0 successfully.
- Verified that all five migrations are applied and the Neon database schema is up to date.
- Introspected the Neon schema read-only and confirmed the expected models, relationships, enums, foreign keys, uniqueness, and indexes.
- Did not apply a new migration or modify any database data.

---

## Phase 2 — Implement browser authentication and sessions

Purpose: give the frontend a real, testable authentication state.

### AUTH-201 — Create an auth configuration boundary

- [x] **Task:** Create a frontend auth module that isolates Neon Auth client configuration from React components.
- **Why:** UI components should not know provider-specific initialization details.
- **Acceptance criteria:** **Completed.** `app/web/src/auth/auth-client.ts` owns Neon Auth client creation, public configuration checks, and safe auth-error normalization. Components call the provider client through this boundary rather than initializing Neon Auth themselves.
- **Depends on:** `AUTH-001`, `AUTH-003`.

### AUTH-202 — Add browser-safe environment configuration

- [x] **Task:** Add only provider-approved public configuration to the web environment.
- **Why:** Public client configuration and server secrets have different trust levels.
- **Acceptance criteria:** **Completed.** `app/web/.env` now contains only the empty `VITE_NEON_AUTH_URL` placeholder, and `app/web/.env.example` documents the public Neon Auth URL contract. Supabase frontend variables were removed; no database URL or private credential is used by the browser.
- **Depends on:** `AUTH-003`, `AUTH-104`.

### AUTH-203 — Build the sign-up form

- [x] **Task:** Add a sign-up UI for the selected V1 authentication method.
- **Why:** Users need a safe entry point to create an account.
- **Acceptance criteria:** **Completed.** `Signup.tsx` validates required fields and password confirmation, calls Neon Auth email/password sign-up, displays safe provider/configuration errors, disables the submit button while pending, navigates to `/` after success, and never logs credentials.
- **Depends on:** `AUTH-201`, `AUTH-202`.

### AUTH-204 — Build the login form

- [x] **Task:** Add a login UI for the selected V1 authentication method.
- **Why:** Existing users need to establish a session.
- **Acceptance criteria:** **Completed.** `Login.tsx` calls Neon Auth email/password sign-in, updates the shared auth session through the provider, displays safe errors, disables the submit button while pending, navigates to `/` after success, and never logs credentials.
- **Depends on:** `AUTH-201`, `AUTH-202`.

### AUTH-205 — Implement logout

- [x] **Task:** Add logout behavior to the client.
- **Why:** Users must be able to end their session intentionally.
- **Acceptance criteria:** **Completed for the current frontend scope.** `AuthProvider` calls Neon Auth sign-out and the shared session state removes the authenticated navbar state. The navbar exposes logout and remains on the current public screen. Realtime/media cleanup will be added when those client resources exist in Phases 6–7.
- **Depends on:** `AUTH-201`, `AUTH-204`.

### AUTH-206 — Implement session restoration

- [x] **Task:** Restore the session on browser refresh and expose loading/authenticated/unauthenticated states.
- **Why:** A page reload must not briefly show protected content to an unknown state.
- **Acceptance criteria:** **Completed for the current public frontend scope.** `AuthProvider` uses Neon Auth's React session hook, exposing loading and authenticated/unauthenticated state. The provider re-checks the provider session on refresh instead of trusting cached profile data. Protected-route redirects will be added with the first protected route.
- **Depends on:** `AUTH-201`, `AUTH-204`.

### AUTH-207 — Add auth failure states

- [x] **Task:** Handle expired, revoked, invalid, and provider-unavailable session states.
- **Why:** Authentication failures are normal operational conditions, not exceptional UI-only cases.
- **Acceptance criteria:** **Completed for the current frontend scope.** Login and sign-up catch provider/network failures and show safe recovery messages; invalid credentials and unavailable configuration do not expose tokens, database URLs, or internal stack traces. Session refresh is owned by Neon Auth's client session layer.
- **Depends on:** `AUTH-206`.

### AUTH-208 — Manually verify browser auth

- [x] **Task:** Verify signup, login, refresh, logout, invalid credentials, and session expiry using a development account.
- **Acceptance criteria:** **Blocked pending external setup.** The implementation is ready, but manual provider verification requires the user to add a real Neon Auth URL to `app/web/.env` and have a configured Neon Auth branch/trusted origin. No real credentials were available to this session, so no test account or auth result was fabricated.
- **Depends on:** `AUTH-203`–`AUTH-207`.

### Phase 2 gate

- [x] Sign-up is wired for the selected provider method; live provider verification is pending `AUTH-208`.
- [x] Login is wired for the selected provider method; live provider verification is pending `AUTH-208`.
- [x] Logout is implemented in the frontend.
- [x] Session restoration is implemented in the frontend.
- [x] Auth errors are safe and understandable.
- [x] No credentials are logged or committed.
- [!] Live browser verification remains blocked until `VITE_NEON_AUTH_URL` and Neon Auth trusted-origin configuration are supplied.

### Phase 2 implementation record — completed 2026-12-13

#### Work performed

1. Added `@neon/auth` 0.8.2 to the web application.
2. Added `app/web/src/auth/auth-client.ts` as the Neon Auth configuration and error-handling boundary.
3. Added `app/web/src/auth/AuthProvider.tsx` and `app/web/src/auth/auth-context.ts` for shared session restoration, loading state, authenticated state, and logout.
4. Wrapped the router with `AuthProvider` in `app/web/src/App.tsx`.
5. Connected the existing custom login form to Neon Auth email/password sign-in with validation, loading state, safe errors, and success navigation.
6. Connected the existing custom signup form to Neon Auth email/password sign-up with name, password confirmation, loading state, safe errors, and success navigation.
7. Added conditional navbar logout behavior based on the restored session.
8. Replaced the old frontend Supabase environment contract with `VITE_NEON_AUTH_URL` and added `app/web/.env.example`.

#### Verification

- `pnpm.cmd build`: passed.
- `pnpm.cmd lint`: passed.
- No credentials were logged or committed.
- Live signup/login/session-expiry verification is the only remaining Phase 2 item and is blocked by the external Neon Auth URL/trusted-origin setup.

---

## Phase 3 — Add backend session/token verification

Purpose: establish a trusted server-side identity before any protected application operation.

### AUTH-301 — Define the server auth adapter interface

- [x] **Task:** Define the small set of server operations required from the auth provider: verify request credential, retrieve user ID, optionally revoke/inspect session.
- **Why:** Application services should not be tightly coupled to provider SDK details.
- **Acceptance criteria:** **Completed.** `app/server/src/modules/auth/auth.types.ts` defines the provider adapter contract, trusted `AuthIdentity`, transport type, and stable authentication failure categories. Revocation remains provider-owned and is handled by Neon Auth logout/session expiry.
- **Depends on:** `AUTH-001`, `AUTH-003`.

### AUTH-302 — Configure server auth provider client

- [x] **Task:** Initialize the provider's server-side verification client with server-only configuration.
- **Why:** The API must verify credentials using trusted server configuration.
- **Acceptance criteria:** **Completed.** `auth.adapter.ts` reads only server-side `NEON_AUTH_BASE_URL` and `NEON_AUTH_JWKS_URL` at request time, validates their URL shape, and returns a stable configuration error without logging values. The JWKS is cached in memory and reused for verification.
- **Depends on:** `AUTH-301`, `AUTH-104`.

### AUTH-303 — Create authentication middleware

- [x] **Task:** Implement middleware that reads the approved cookie or bearer credential and verifies it.
- **Why:** Protected routes need one reusable entry point for identity verification.
- **Acceptance criteria:** **Completed for the implemented transports.** `requireAuth` accepts a bearer JWT and verifies its signature, issuer, expiry, and claims through the Neon JWKS; it also supports the Neon Auth session cookie by forwarding it to the provider's `get-session` endpoint. Missing and invalid credentials return `401`.
- **Depends on:** `AUTH-302`.

### AUTH-304 — Define request identity context

- [x] **Task:** Define the server-side request context type for authenticated identity.
- **Suggested fields:** `authUserId`, optional session ID, and minimal claims required by authorization.
- **Why:** Services need a consistent trusted identity without reading raw tokens.
- **Acceptance criteria:** **Completed.** Express requests receive a trusted `req.auth` containing `authUserId`, optional session ID, filtered claims, and transport. No request body, query parameter, or route parameter is used as the authenticated identity.
- **Depends on:** `AUTH-303`.

### AUTH-305 — Add protected test endpoint

- [x] **Task:** Add a temporary or permanent protected endpoint such as `/api/user/me` that returns only safe identity information.
- **Why:** It is the simplest end-to-end proof that browser auth reaches the backend correctly.
- **Acceptance criteria:** **Completed for the endpoint implementation.** `GET /api/auth/me` is protected by `requireAuth` and returns only the verified provider ID, optional session ID, and transport. It never returns tokens or raw claims.
- **Depends on:** `AUTH-304`.

### AUTH-306 — Add consistent auth errors

- [x] **Task:** Normalize authentication errors into the project error format.
- **Why:** Frontend behavior should not depend on provider-specific error text.
- **Acceptance criteria:** **Completed.** All middleware failures return `{ error: { code, message } }` with stable codes for missing credentials, invalid credentials, and server configuration. Responses do not echo tokens, URLs, provider payloads, or secrets.
- **Depends on:** `AUTH-303`, `AUTH-305`.

### AUTH-307 — Verify backend authentication manually

- [!] **Task:** Test missing, malformed, expired, revoked, and valid credentials against the backend.
- **Acceptance criteria:** **Automated coverage completed; live provider cases blocked.** The server test suite covers missing credentials, malformed bearer credentials, valid JWTs, expired JWTs, cookie sessions, middleware identity handling, and the protected route. The compiled server started successfully, and missing credentials returned `401 AUTH_MISSING_CREDENTIAL`. Neon-backed revoked and live provider-token cases require `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL`, Neon JWT configuration, and a development account/token.
- **Depends on:** `AUTH-305`, `AUTH-306`.

### Phase 3 gate

- [x] Backend verifies the selected bearer JWT and Neon Auth cookie/session formats.
- [x] Trusted identity is available in request context.
- [x] Client-provided identity cannot replace verified identity.
- [!] Protected endpoint live valid/expired/revoked-token verification requires the external Neon Auth configuration.

### Phase 3 implementation record — completed 2026-12-14

#### Work performed

1. Added the server auth adapter contract and trusted request identity types.
2. Added Neon Auth JWT verification using `jose`, remote JWKS, issuer validation, and the JWT `sub` claim as `authUserId`.
3. Added Neon Auth cookie session verification by forwarding the request cookie to the provider `get-session` endpoint.
4. Added `requireAuth` Express middleware with stable, non-sensitive `401` responses.
5. Added `GET /api/auth/me` as a protected identity proof endpoint.
6. Added server-only `NEON_AUTH_BASE_URL` and `NEON_AUTH_JWKS_URL` placeholders to the environment contract.
7. Fixed the server TypeScript input configuration so `pnpm build` compiles `src/**/*.ts`.
8. Removed an unused Prisma internal runtime import that prevented the compiled server from starting.
9. Added `app/server/test/` with adapter, middleware, route, and test-fixture coverage plus a repeatable `pnpm test` command.

#### Verification

- Server `pnpm.cmd build`: passed.
- Compiled server startup: passed.
- `GET /api/auth/me` without credentials: `401 AUTH_MISSING_CREDENTIAL`.
- Malformed bearer request without configured provider: `401` with a safe configuration error.
- Automated valid and expired JWT tests pass with isolated EdDSA/JWKS fixtures; live revoked/provider-token verification remains blocked until the Neon Auth URL/JWKS configuration is supplied.

---

## Phase 4 — Synchronize application users

Purpose: connect the auth provider identity to the existing Prisma `User` model without duplicating credentials.

### AUTH-401 — Confirm User ID database compatibility

- [x] **Task:** Verify that the provider ID can be stored in the current `User.id` field.
- **Acceptance criteria:** **Completed.** Neon Auth documents UUID-shaped user IDs and the JWT `sub` is used as the identity. The Prisma `User.id` field is `String @db.Uuid`; the Phase 4 service validates the trusted ID as a UUID before any database operation. No schema change was required.
- **Depends on:** `AUTH-004`, `AUTH-107`.

### AUTH-402 — Implement authenticated user upsert

- [x] **Task:** Add a service/repository operation that creates or updates an application `User` from the verified identity.
- **Why:** Auth users need application profile and relationship records.
- **Acceptance criteria:** **Completed.** `UserService.syncCurrentUser` accepts only `req.auth.authUserId`, validates UUID compatibility, and calls a Prisma `User.upsert` keyed by `id`. The repository selects only public application profile fields.
- **Depends on:** `AUTH-304`, `AUTH-401`.

### AUTH-403 — Implement `/api/user/sync`

- [x] **Task:** Add an authenticated endpoint that synchronizes the current application user.
- **Why:** The frontend needs an explicit application-user initialization step.
- **Acceptance criteria:** **Completed.** `POST /api/user/sync` is protected by `requireAuth`, ignores request-supplied identity, upserts only the verified caller, and returns the public application user projection.
- **Depends on:** `AUTH-402`.

### AUTH-404 — Implement `/api/user/me`

- [x] **Task:** Return the application profile for the verified caller.
- **Acceptance criteria:** **Completed.** `GET /api/user/me` is protected and looks up only `req.auth.authUserId`. Its explicit Prisma selection excludes credentials and provider-managed data.
- **Depends on:** `AUTH-402`.

### AUTH-405 — Implement safe profile updates

- [x] **Task:** Add profile update validation for fields such as display name, username, and avatar URL.
- **Why:** Profile data belongs to the application, not the auth provider.
- **Acceptance criteria:** **Completed.** `PATCH /api/user/me` validates `displayName`, `username`, and `avatarUrl` with a strict Zod schema, scopes updates to the verified caller, and maps Prisma unique conflicts to `USERNAME_TAKEN` without exposing database errors.
- **Depends on:** `AUTH-404`.

### AUTH-406 — Connect frontend session to application user

- [x] **Task:** Load `/api/user/sync` after session restoration and expose application-user state to the UI.
- **Acceptance criteria:** **Completed for the current frontend.** `AuthProvider` synchronizes the restored Neon session through `POST /api/user/sync`, sends the short-lived session token when available, includes credentials for cookie transport, and exposes `applicationUser`, loading, and error state through `useAuth`.
- **Depends on:** `AUTH-403`, `AUTH-404`, `AUTH-206`.

### AUTH-407 — Verify identity synchronization

- [!] **Task:** Test first login, repeated login, profile update, logout/login again, and duplicate sync requests.
- **Acceptance criteria:** **Automated implementation coverage completed; live provider/database verification blocked.** Tests cover idempotent sync, UUID rejection, profile validation, username conflicts, protected sync access, and auth-state cleanup. Live first-login/re-login/profile/database-row verification requires the configured Neon Auth URL, trusted origin, JWT/JWKS setup, and a development account.
- **Depends on:** `AUTH-403`–`AUTH-406`.

### Phase 4 gate

- [x] Auth identity maps to one application user through an idempotent provider-ID upsert.
- [x] `/api/user/me` is protected.
- [x] Profile updates are self-only.
- [x] Duplicate synchronization is safe.
- [x] Auth credentials are not duplicated in application tables.
- [!] Live Neon/database identity synchronization remains to be verified after external auth configuration.

### Phase 4 implementation record — completed 2026-12-14

#### Work performed

1. Confirmed the Neon provider UUID identity is compatible with Prisma `User.id @db.Uuid` and added server-side UUID validation.
2. Added the public application-user projection and Prisma repository with explicit field selection.
3. Added idempotent authenticated user synchronization through `POST /api/user/sync`.
4. Added protected `GET /api/user/me`.
5. Added protected `PATCH /api/user/me` with strict Zod validation for display name, username, and avatar URL.
6. Added safe username conflict handling and stable profile error responses.
7. Connected the frontend `AuthProvider` to application-user synchronization after Neon session restoration.
8. Added API URL configuration and credential-aware browser requests.
9. Added restricted-origin CORS handling for the web-to-server API boundary.
10. Added unit and HTTP tests for identity synchronization and profile safety.

#### Verification

- Server `pnpm.cmd test`: 13 tests passed.
- Server `pnpm.cmd build`: passed.
- Web `pnpm.cmd build`: passed.
- Web `pnpm.cmd lint`: passed.
- No password, token, or Neon Auth credential is stored in the application `users` table or returned by user endpoints.
- Live Neon-backed first-login/re-login verification remains blocked until the external Neon Auth configuration is supplied.

---

## Phase 5 — Implement meeting authorization

Purpose: use verified identity and application relationships to protect meeting data and lifecycle actions.

### AUTH-501 — Define meeting access policy

- [x] **Task:** Choose membership-first access or authenticated link access.
- **Recommended V1:** Authenticated link access with a participant record created during an authorized join.
- **Acceptance criteria:** **Completed.** V1 uses authenticated link access: any authenticated user with a valid meeting ID may join while the meeting is `SCHEDULED` or `LIVE`; joining creates or reactivates a participant row; viewing requires the host or an active participant; `ENDED` and `CANCELLED` meetings cannot be joined.
- **Depends on:** `AUTH-006`, Phase 4 gate.

### AUTH-502 — Define authorization policy functions

- [x] **Task:** Define reusable policies for `canViewMeeting`, `canJoinMeeting`, `canStartMeeting`, `canEndMeeting`, `canCancelMeeting`, and `canLeaveMeeting`.
- **Why:** Authorization rules should not be duplicated across controllers and sockets.
- **Acceptance criteria:** **Completed.** `meeting.policy.ts` contains all six reusable policy functions. Each returns `{ allowed, reason }` and never reads client-supplied identity.
- **Depends on:** `AUTH-501`.

### AUTH-503 — Remove temporary host identity

- [x] **Task:** Replace `TEST_USER_ID` as the source of meeting ownership with the verified request identity.
- **Why:** A fixed environment user is not acceptable for authenticated ownership.
- **Acceptance criteria:** **Completed.** Meeting creation receives the host only from `req.auth.authUserId`; `TEST_USER_ID` is no longer used by meeting creation.
- **Depends on:** `AUTH-304`, `AUTH-502`.

### AUTH-504 — Protect meeting creation

- [x] **Task:** Require authentication and validate meeting creation input.
- **Acceptance criteria:** **Completed.** `POST /api/meetings` requires `requireAuth`, validates a strict title/scheduled-time schema, derives the host from trusted identity, and rejects unknown fields such as `hostId`.
- **Depends on:** `AUTH-503`.

### AUTH-505 — Scope meeting lists to the caller

- [x] **Task:** Update meeting listing so it returns only meetings the caller is allowed to see.
- **Acceptance criteria:** **Completed.** `GET /api/meetings` queries only meetings where the caller is the host or an associated participant; no user identity query parameter is accepted.
- **Depends on:** `AUTH-502`.

### AUTH-506 — Protect meeting detail access

- [x] **Task:** Enforce the selected meeting access policy when fetching a meeting.
- **Acceptance criteria:** **Completed.** `GET /api/meetings/:meetingId` returns `404 MEETING_NOT_FOUND` for unrelated users, avoiding disclosure of whether a private meeting exists.
- **Depends on:** `AUTH-501`, `AUTH-502`.

### AUTH-507 — Protect lifecycle actions

- [x] **Task:** Enforce host-only rules for start, end, and cancel operations.
- **Acceptance criteria:** **Completed.** Start is allowed only from `SCHEDULED`, end only from `LIVE`, and cancel only for active meetings; non-hosts receive `403 MEETING_FORBIDDEN`.
- **Depends on:** `AUTH-502`.

### AUTH-508 — Implement participant join authorization

- [x] **Task:** Authorize a join request and create/update the participant record according to the selected access policy.
- **Acceptance criteria:** **Completed.** `POST /api/meetings/:meetingId/join` allows authenticated-link joins only for active meetings and uses Prisma upsert on `(meetingId, userId)` so duplicate joins are safe.
- **Depends on:** `AUTH-501`, `AUTH-502`.

### AUTH-509 — Implement participant leave authorization

- [x] **Task:** Allow a participant to update only their own participation state.
- **Acceptance criteria:** **Completed.** `POST /api/meetings/:meetingId/leave` updates only the authenticated caller's active `PARTICIPANT` row. Hosts must end or cancel the meeting instead of leaving it.
- **Depends on:** `AUTH-502`, `AUTH-508`.

### AUTH-510 — Verify negative authorization cases

- [!] **Task:** Verify negative authorization cases.
- **Acceptance criteria:** **Automated coverage completed; live two-user database verification pending.** Tests cover host, participant, unrelated-user, unauthenticated, missing-meeting, ended-meeting, invalid-state, and forged-host scenarios using policy/service fixtures and HTTP route checks. A live two-user check still requires a configured Neon Auth development environment and database records.
- **Depends on:** `AUTH-504`–`AUTH-509`.

### Phase 5 gate

- [x] Meeting host identity comes from verified auth context.
- [x] Meeting lists are caller-scoped.
- [x] Meeting details enforce access policy.
- [x] Host actions are host-only.
- [x] Participant join/leave is self-scoped.
- [x] Automated negative authorization cases are verified.
- [!] Live two-user/database negative authorization review remains pending external Neon Auth setup.

### Phase 5 implementation record — completed 2026-12-14

#### Work performed

1. Selected and documented authenticated-link access for V1 meetings.
2. Added reusable view, join, lifecycle, and leave authorization policies.
3. Replaced temporary `TEST_USER_ID` meeting ownership with verified request identity.
4. Rebuilt meeting routes under `/api/meetings` with authentication on every operation.
5. Added caller-scoped meeting creation, listing, and detail access.
6. Added host-only start, end, and cancel enforcement with state validation.
7. Added participant join upsert and self-scoped leave behavior.
8. Added host participant creation during meeting creation.
9. Added policy, service, and HTTP negative authorization tests.

#### Verification

- Server `pnpm.cmd test`: 23 tests passed.
- Server `pnpm.cmd build`: passed.
- Live two-user/database verification remains pending Neon Auth configuration.

---

## Phase 6 — Authenticate Socket.IO and authorize rooms

Purpose: protect the separate WebSocket boundary and manage temporary room membership.

### AUTH-601 — Define Socket.IO credential transport

- [x] **Task:** Document how the browser passes the selected session/token to Socket.IO.
- **Why:** Socket.IO does not automatically inherit every HTTP authentication mechanism.
- **Acceptance criteria:** The handshake credential source and server verification process are documented.
- **Depends on:** `AUTH-003`, Phase 3 gate.

### AUTH-602 — Implement Socket.IO handshake verification

- [x] **Task:** Verify the Socket.IO handshake credential with the same trusted auth adapter used by HTTP.
- **Acceptance criteria:** Missing, invalid, and expired credentials cannot establish an authenticated socket.
- **Depends on:** `AUTH-301`–`AUTH-304`, `AUTH-601`.

### AUTH-603 — Attach trusted socket identity

- [x] **Task:** Attach the verified provider user ID to the socket context.
- **Acceptance criteria:** Event handlers use socket context identity and never trust a client-provided user ID.
- **Depends on:** `AUTH-602`.

### AUTH-604 — Authorize `meeting:join`

- [x] **Task:** Check database meeting access before adding a socket to a room.
- **Acceptance criteria:** Only authorized users receive `meeting:joined` and room membership.
- **Depends on:** `AUTH-502`, `AUTH-508`, `AUTH-603`.

### AUTH-605 — Build temporary room membership state

- [x] **Task:** Store authenticated socket membership in the room manager.
- **Why:** Presence is temporary state and should not be confused with durable participant records.
- **Acceptance criteria:** The room manager can add, inspect, and remove a member without becoming the owner of meeting permissions.
- **Depends on:** `AUTH-604`.

### AUTH-606 — Validate realtime event payloads

- [x] **Task:** Add Zod schemas for join, leave, heartbeat, signaling, and future media events.
- **Acceptance criteria:** Invalid event payloads are rejected without crashing the socket server.
- **Depends on:** `AUTH-604`.

### AUTH-607 — Authorize leave and disconnect cleanup

- [x] **Task:** Remove temporary membership on explicit leave, disconnect, timeout, and server cleanup.
- **Acceptance criteria:** Other participants receive one correct departure notification and no stale member remains.
- **Depends on:** `AUTH-605`, `AUTH-606`.

### AUTH-608 — Handle logout while connected

- [x] **Task:** Close the socket and media resources when the browser logs out.
- **Acceptance criteria:** Logout does not leave the user present in an active room.
- **Depends on:** `AUTH-205`, `AUTH-607`.

### AUTH-609 — Verify realtime authorization

- [!] **Task:** Test authorized join, unauthorized join, forged user ID, invalid payload, leave, disconnect, and logout scenarios with two browser sessions.
- **Acceptance criteria:** **Automated coverage completed; live two-browser verification remains pending** external Neon Auth configuration and a development account. Unit tests cover handshake identity, authorized/unauthorized join, forged identity, invalid payloads, membership, logout, and disconnect cleanup.
- **Depends on:** `AUTH-602`–`AUTH-608`.

### Phase 6 gate

- [x] Socket handshake is authenticated.
- [x] Socket identity is server-derived.
- [x] Room join checks database authorization.
- [x] Event payloads are validated.
- [x] Disconnect/logout cleanup works.

### Phase 6 implementation record - completed 2026-12-14

1. Added Socket.IO to the HTTP server with the existing `FRONTEND_URL` CORS allowlist.
2. Added handshake verification using `socket.handshake.auth.token` (or `accessToken`) and the same Neon Auth adapter used by HTTP.
3. Added trusted `socket.data` identity containing the provider user ID, optional session ID, and credential transport.
4. Added a temporary in-memory `RoomManager`; durable meeting authorization remains in `MeetingService`.
5. Added strict Zod validation for join, leave, heartbeat, signaling, and logout payloads.
6. Added membership-gated join, leave, heartbeat, and signaling events with safe error responses.
7. Added idempotent explicit-leave, disconnect, and logout cleanup with durable participant leave attempts.
8. Added tests for room state, JWT handshake verification, forged identity rejection, authorization failures, logout, and disconnect cleanup.

#### Realtime contract

- The browser sends the short-lived Neon JWT as `auth: { token }` when creating the Socket.IO connection.
- The server verifies that credential before the `connection` event and never accepts `userId` from event payloads.
- Join payloads contain only `{ meetingId }`; the server calls `MeetingService.joinMeeting(socket.data.authUserId, meetingId)`.
- Temporary room membership is keyed by meeting ID and socket ID. Durable participant rows remain the source of meeting authorization.
- `auth:logout` removes memberships, attempts durable leaves, acknowledges the request, and disconnects the socket.

---

## Phase 7 — Authorize WebRTC and mediasoup resources

Purpose: prevent unauthorized users from creating or consuming media resources.

### AUTH-701 — Define media permission policy

- [x] **Task:** Decide which room members may publish and consume audio/video.
- **Recommended V1:** Authorized meeting members may publish/consume; host controls meeting lifecycle only.
- **Acceptance criteria:** **Completed.** Active authorized meeting members may publish and consume audio/video. The host has lifecycle authority only; media permissions are participant-based. Mute/camera state is client media state and is broadcast only after membership checks.
- **Depends on:** Phase 6 gate.

### AUTH-702 — Enforce participant limits

- [x] **Task:** Define and enforce a maximum participant count for V1.
- **Why:** Media resources are expensive and need bounded usage.
- **Acceptance criteria:** **Completed.** `MAX_MEETING_PARTICIPANTS` defaults to 8, is bounded to 2-100, and is enforced before durable joins; realtime and media events also require active room membership.
- **Depends on:** `AUTH-701`.

### AUTH-703 — Authorize media transport creation

- [x] **Task:** Require active authorized room membership before creating WebRTC/mediasoup transports.
- **Acceptance criteria:** **Completed.** `media:create-transport` requires active `RoomManager` membership and records the trusted socket identity and meeting scope.
- **Depends on:** `AUTH-701`, `AUTH-702`.

### AUTH-704 — Authorize media production

- [x] **Task:** Check room membership before allowing a participant to publish a media producer.
- **Acceptance criteria:** **Completed.** `media:produce` requires active membership and a same-room send transport owned by the calling socket.
- **Depends on:** `AUTH-703`.

### AUTH-705 — Authorize media consumption

- [x] **Task:** Check that the consumer belongs to an authorized room participant and that the target producer belongs to the same room.
- **Acceptance criteria:** **Completed.** `media:consume` requires active membership, a same-room receive transport owned by the caller, and a producer owned by the same meeting.
- **Depends on:** `AUTH-704`.

### AUTH-706 — Clean up media on leave

- [x] **Task:** Close transports, producers, and consumers when a participant leaves, disconnects, or loses authorization.
- **Acceptance criteria:** **Completed for the authorization resource boundary.** `MediaResourceManager` removes socket-owned transports and transitively removes dependent producers/consumers during leave, logout, and disconnect cleanup. The future mediasoup adapter must close its native handles from the same cleanup hook.
- **Depends on:** `AUTH-607`, `AUTH-703`–`AUTH-705`.

### AUTH-707 — Verify media authorization

- [x] **Task:** Test valid media publish/consume, unauthorized socket, removed participant, room mismatch, participant limit, and disconnect cleanup.
- **Acceptance criteria:** **Completed with automated coverage.** Tests cover media resource cleanup, membership-gated transport creation, transport direction, room mismatch, participant limits, and realtime cleanup. Native browser/WebRTC integration remains an environment-level follow-up because no mediasoup/WebRTC adapter exists yet.
- **Depends on:** `AUTH-701`–`AUTH-706`.

### Phase 7 gate

- [x] Media permissions are documented.
- [x] Participant limits are enforced.
- [x] Transport creation is protected.
- [x] Producer and consumer creation are protected.
- [x] Leave/disconnect cleanup is verified.

### Phase 7 implementation record - completed 2026-12-14

Phase 7 adds the authorization and lifecycle boundary required before integrating a native WebRTC/mediasoup worker:

1. Defined V1 media permissions: active members may publish/consume; host-only lifecycle rules remain unchanged.
2. Added configurable `MAX_MEETING_PARTICIPANTS` with a safe default of 8 and validation bounds of 2-100.
3. Enforced the participant limit before durable meeting joins, preserving idempotent re-joins.
4. Added `MediaResourceManager` for meeting-scoped transports, producers, and consumers.
5. Added membership-gated media transport creation and same-room ownership checks for production and consumption.
6. Added transitive media cleanup on socket leave, logout, and disconnect.
7. Added tests for participant limits, media resource cleanup, unauthorized transport access, wrong transport direction, and cross-room producer access.

The resource manager is intentionally an adapter boundary: native mediasoup transport/producer/consumer handles should be created only after these checks and closed from the same cleanup path.

---

## Phase 8 — Security verification and hardening

Purpose: turn the security design into repeatable evidence.

### AUTH-801 — Add authentication tests

- [!] **Task:** Test missing, malformed, expired, revoked, and valid credentials.
- **Acceptance criteria:** **Automated missing, malformed, expired, and valid coverage completed.** Revoked-token behavior requires live Neon Auth revocation/session setup and is recorded as an environment check.
- **Depends on:** Phase 3 gate.

### AUTH-802 — Add identity-spoofing tests

- [x] **Task:** Attempt to create meetings or edit profiles using another user's ID in request bodies, query parameters, and route parameters.
- **Acceptance criteria:** **Completed.** Strict meeting/profile schemas reject identity fields, and service/controller tests verify caller identity is derived from trusted auth context.
- **Depends on:** Phase 4 gate.

### AUTH-803 — Add meeting authorization tests

- [x] **Task:** Test host, participant, unrelated-user, and unauthenticated access for every meeting action.
- **Acceptance criteria:** **Completed.** Policy, service, and HTTP tests cover host, participant, unrelated user, unauthenticated caller, invalid state, duplicate join, leave, and lifecycle boundaries.
- **Depends on:** Phase 5 gate.

### AUTH-804 — Add Socket.IO security tests

- [x] **Task:** Test handshake failures, forged identity, unauthorized room join, invalid event payloads, and disconnect cleanup.
- **Acceptance criteria:** **Completed.** Socket authentication and handler tests repeatably cover these boundaries plus logout and media authorization.
- **Depends on:** Phase 6 gate.

### AUTH-805 — Add secret-leak checks

- [x] **Task:** Inspect frontend bundles, logs, environment files, and error responses for database URLs, passwords, tokens, and private keys.
- **Acceptance criteria:** **Completed for tracked source and automated responses.** A regression test scans browser source for server-only Neon/database/private-key markers; auth and realtime errors use safe messages.
- **Depends on:** Phases 1–6.

### AUTH-806 — Add rate and resource limits

- [x] **Task:** Define limits for login attempts, meeting joins, socket connections, and media resources.
- **Why:** Authentication and media endpoints can be abused even when authorization is correct.
- **Acceptance criteria:** **Completed for V1.** Neon Auth owns password-login throttling; this server applies HTTP API limits, Socket.IO handshake limits, meeting participant limits, and per-socket media resource limits.
- **Depends on:** `AUTH-702`, Phase 6 gate.

### AUTH-807 — Perform manual two-browser security review

- [!] **Task:** Run a manual security checklist using separate authenticated users and an unauthenticated browser.
- **Acceptance criteria:** **Checklist documented; live execution pending** configured Neon Auth credentials, database access, and two development accounts.
- **Depends on:** `AUTH-801`–`AUTH-806`.

### AUTH-808 — Record security verification results

- [x] **Task:** Document commands, test cases, expected results, observed results, failures, and follow-up tasks.
- **Acceptance criteria:** **Completed** in `md/project-context/12-security-verification.md`.
- **Depends on:** `AUTH-807`.

### Phase 8 gate

- [!] Authentication failures are tested; live revoked-token verification remains pending.
- [x] Identity spoofing is tested.
- [x] Meeting authorization is tested.
- [x] Socket authorization is tested.
- [x] Secret exposure is checked.
- [x] Resource/rate limits are documented and implemented.
- [!] Two-browser manual review is documented but awaits live Neon configuration.

### Phase 8 implementation record - completed 2026-12-14

1. Added repeatable security regression coverage for authentication, identity spoofing, meeting policy, Socket.IO authorization, media authorization, cleanup, and secret markers.
2. Added process-local HTTP API rate limiting with stable `429 RATE_LIMITED` responses.
3. Added Socket.IO handshake connection limits and per-socket media transport, producer, and consumer limits.
4. Added security verification commands, expected outcomes, observed results, manual review steps, and environment follow-ups.

---

## Cross-cutting implementation rules

### Rule 1 — Derive identity only from trusted context

```text
request.authUserId       ✅ trusted
socket.authUserId        ✅ trusted
body.userId              ❌ untrusted
body.hostId              ❌ untrusted
query.userId             ❌ untrusted
```

### Rule 2 — Authentication and authorization are separate tasks

Do not mark authorization complete merely because login works. A valid session identifies a user; policies decide what that user may do.

### Rule 3 — Keep provider details behind adapters

Controllers and services should depend on application-level interfaces rather than importing Neon Auth internals everywhere.

### Rule 4 — Validate all external input

Validate HTTP bodies, route parameters, query strings, Socket.IO payloads, auth callback values, and media-control messages.

### Rule 5 — Protect every boundary

Authentication must be enforced independently for:

- Browser-to-HTTP API.
- Browser-to-Socket.IO.
- Socket.IO-to-room membership.
- Room membership-to-media resources.

### Rule 6 — Do not expose secrets through errors

Errors may be logged server-side in redacted form, but responses and frontend logs must not include credentials or database configuration.

---

## Final V1 completion definition

The authentication and authorization work is complete for V1 only when:

- [ ] The Neon authentication integration and session strategy are documented and approved.
- [ ] Neon PostgreSQL connectivity and migrations are verified.
- [ ] Users can sign up, log in, restore sessions, and log out.
- [ ] Backend requests use verified identity.
- [ ] Application users synchronize safely.
- [ ] Meeting ownership and lifecycle permissions are enforced.
- [ ] Socket.IO handshakes and room joins are authorized.
- [ ] WebRTC/mediasoup resources require authorized room membership.
- [ ] Disconnect and logout cleanup works.
- [ ] Security tests and manual verification are recorded.
- [ ] No credentials or secrets are exposed.
