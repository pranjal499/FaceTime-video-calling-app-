# Phase 8 Security Verification Record

Date: 2026-12-14

## Automated verification

Run from `app/server`:

```bash
pnpm.cmd exec tsc --noEmit
pnpm.cmd build
pnpm.cmd test
```

Observed result: TypeScript check passed, production build passed, and 38 server tests passed.

Covered cases include missing, malformed, expired, and valid credentials; identity spoofing; meeting and Socket.IO authorization; media ownership and cleanup; HTTP rate limiting; per-socket media limits; and browser-source secret-marker scanning.

## V1 limits

| Boundary | Default limit | Enforcement |
| --- | ---: | --- |
| HTTP API | 120 requests / 60 seconds / process-local client IP | Express API middleware |
| Socket.IO handshakes | 20 / 60 seconds / process-local address | Socket.IO middleware |
| Active meeting participants | 8 | Meeting service before durable join |
| Media transports | 4 / socket | Media resource manager |
| Media producers | 4 / socket | Media resource manager |
| Media consumers | 16 / socket | Media resource manager |

Password-login throttling remains owned by Neon Auth because credentials are submitted to the provider, not this server. For multiple server instances, move process-local counters to the gateway or a shared store before production.

## Manual two-browser checklist

This checklist is prepared but requires a configured Neon Auth branch, database, and two development accounts.

1. Browser A signs in as User A; Browser B signs in as User B; an incognito browser remains unauthenticated.
2. Confirm unauthenticated HTTP calls receive `401` and cannot create or list meetings.
3. User A creates a meeting. Confirm User B can join only while the meeting is scheduled/live.
4. Confirm User B cannot start, end, or cancel User A's meeting.
5. Confirm each authenticated browser establishes Socket.IO only with its own Neon credential.
6. Attempt forged `userId` event data and confirm it is rejected.
7. Confirm a non-member cannot create a media transport, producer, or consumer.
8. Confirm User B's leave removes presence and media resources without affecting another meeting.
9. Log out from a connected browser and confirm the socket disconnects and presence disappears.
10. Revoke/expire a session through Neon Auth and confirm subsequent HTTP and Socket.IO authentication fail safely.

## Pending external verification

- Provider-side revoked-token behavior requires Neon Auth session/revocation control.
- The two-browser checklist requires live Neon Auth URLs/JWKS, database connectivity, and development accounts.
- Native WebRTC/mediasoup worker behavior remains a future integration layer; current tests verify the authorization/resource boundary that must wrap that worker.
