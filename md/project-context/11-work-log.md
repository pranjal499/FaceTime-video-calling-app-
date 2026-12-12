# Work Log

## 2026-12-01 — Initial project context setup

### Request

Create an `md` folder with an organized nested folder containing project context, memory, and a complete record of the work so future developers can maintain and extend the application.

### Work performed

1. Inspected the repository root, package metadata, and Git status.
2. Enumerated project files while excluding dependency/build directories from the source inventory.
3. Read the server and web package manifests, lockfile headers, TypeScript/Vite configuration, Prisma schema, all migrations, seed script, server modules, frontend components/styles, and static asset metadata.
4. Reviewed recent Git history to understand the current branch direction, including Supabase/Auth preparation work.
5. Created `md/project-context/`.
6. Added the documentation files `00-README.md` through `11-work-log.md`.

### Decisions made

- Documentation is nested as `md/project-context/` so the top-level `md` folder can later contain other documentation sets without mixing project memory with feature docs.
- Files are numbered to create a readable maintenance order.
- Implementation status is explicitly labeled so future contributors do not confuse aspirations with working features.
- No application source files were edited.

### Verification

- The working tree was clean before documentation files were created.
- Static inspection only; no build, lint, server, database, or browser verification was run.

## 2026-12-12 — Completed authentication Phase 0

### Request

Complete every task in Phase 0 of `md/tasks/authentication-and-authorization.md` using Neon Managed Better Auth and email/password authentication.

### Work performed

1. Re-read the Phase 0 tasks and the Neon authentication plan.
2. Inspected the current server manifest and lockfile state without exposing environment secrets.
3. Verified current Neon Managed Better Auth behavior against official Neon documentation.
4. Selected Neon Managed Better Auth, powered by Better Auth, as the authentication integration.
5. Selected email/password sign-up and sign-in for V1.
6. Required email verification for production readiness and password reset for account recovery.
7. Selected Neon’s HTTP-only browser session cookie as the primary session mechanism.
8. Selected session JWTs for the separate Express API and Socket.IO boundaries when cross-origin cookies cannot be used directly.
9. Confirmed that Neon-managed authentication data belongs in `neon_auth`; Prisma remains responsible for application tables only.
10. Confirmed the documented Neon Auth user ID/JWT subject is UUID-shaped and compatible with the current Prisma `User.id` design, pending verification against the actual Neon project branch.
11. Selected fresh Neon development/auth data for initial implementation; retained Supabase-data migration is deferred.
12. Updated the Phase 0 task statuses and decision record.
13. Updated the authentication plan with the approved Phase 0 architecture.

### Verification and evidence

- Official references consulted: Neon Managed Better Auth overview, authentication flow, JavaScript SDK, React quickstart, JWT plugin, email verification, and password reset documentation.
- No application source code, package manifest, lockfile, Prisma schema, migration, or environment file was modified.
- Phase 0 is a planning gate; implementation begins in Phase 1/Phase 2 after the approved decisions.

### Next log entry guidance

For each future feature or maintenance session, add the date, request, files changed, decisions, verification performed, and any follow-up risks. Keep this log factual and concise.
