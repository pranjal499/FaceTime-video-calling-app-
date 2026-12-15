# Server Test Suite

These tests cover the Neon Auth backend boundary, application-user synchronization, and meeting authorization implemented in Phases 3–5.

## Run the tests

From `app/server`:

```bash
pnpm test
```

The suite uses Node's built-in test runner through `tsx`. It does not require a real Neon Auth URL, database mutation, user account, or committed secret.

## Test files

- `auth-adapter.test.ts` — missing credentials, valid JWTs, expired JWTs, and cookie-session identity extraction.
- `auth-middleware.test.ts` — stable `401` responses and protection from client-provided identity fields.
- `auth-route.test.ts` — end-to-end HTTP checks for `GET /api/auth/me`.
- `user-service.test.ts` — idempotent synchronization, UUID compatibility, profile validation, and username conflict handling.
- `meeting-policy.test.ts` — pure V1 access-policy decisions for view, join, lifecycle, and leave operations.
- `meeting-service.test.ts` — host derivation, privacy-safe detail access, idempotent joins, self-scoped leave, and invalid lifecycle state behavior.
- `helpers.ts` — isolated EdDSA test-token and JWKS fixtures.

Live valid/revoked-token checks still belong to the environment verification checklist and require a configured Neon Auth branch.

Phase 6 realtime tests also cover `RoomManager`, Socket.IO handshake verification, server-derived identity, strict event payloads, authorization failures, logout, and disconnect cleanup.

Phase 7 media tests cover participant limits, media resource ownership, membership-gated transport creation, transport direction, same-room producer/consumer checks, and transitive disconnect cleanup.

Phase 8 security tests cover rate limiting, identity-spoofing schema rejection, browser-source secret markers, and the complete prior-phase security boundaries.
