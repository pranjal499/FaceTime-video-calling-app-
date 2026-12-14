# Server Test Suite

These tests cover the Neon Auth backend boundary implemented in Phase 3.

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
- `helpers.ts` — isolated EdDSA test-token and JWKS fixtures.

Live valid/revoked-token checks still belong to the environment verification checklist and require a configured Neon Auth branch.
