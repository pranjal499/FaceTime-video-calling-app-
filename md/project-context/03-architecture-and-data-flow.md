# Architecture and Data Flow

## Current logical architecture

```text
Browser
  └─ React/Vite landing page
       └─ (no active API or auth integration yet)

HTTP client (future/current manual callers)
  └─ Express server
       ├─ /user routes (placeholder handlers)
       └─ /meeting routes
            ├─ Zod request validation
            ├─ meeting controller
            ├─ meeting service for state rules
            └─ meeting repository
                 └─ Prisma client + PostgreSQL/Supabase

Future real-time path
  └─ Socket.IO server and room/user managers
       └─ currently imported as a dependency but not initialized in app.ts
```

## Server startup flow

1. `app/server/src/app.ts` loads environment variables.
2. Express JSON and URL-encoded middleware is registered.
3. `/user` and `/meeting` routers are mounted.
4. An HTTP server listens on `SERVER_PORT`.
5. Prisma is initialized lazily when repository/database code imports it, using `DIRECT_SUPABASE_URL`.

## Meeting request flow

- Create: request body → `createMeetingSchema` → temporary host ID from `TEST_USER_ID` → repository create.
- Read/list: route → schema → repository/service → JSON response.
- Start/end/cancel: route parameter → UUID validation → service state validation → repository update.

## State transitions intended by the service

```text
SCHEDULED ──start──> LIVE ──end──> ENDED
     └──────────────cancel────────> CANCELLED
```

The cancellation implementation currently checks for `LIVE`, which conflicts with the likely transition above and should be reviewed before relying on it.

## Architectural boundaries to preserve

- Controllers should translate HTTP concerns into service calls.
- Services should contain meeting lifecycle/business rules.
- Repositories should contain Prisma/database access.
- Schemas should validate external input before business logic.
- Real-time room membership should stay separate from persistence concerns.
