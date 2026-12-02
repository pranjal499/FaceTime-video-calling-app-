# Backend API Reference

Base URL is determined by the server host and port. The application currently mounts the routers without a version prefix.

## Meeting endpoints observed

| Method | Path | Intended behavior | Status |
|---|---|---|---|
| POST | `/meeting/create` | Create a meeting using `title` and optional ISO `scheduledAt` | Partial |
| GET | `/meeting/:id` | Find one meeting by UUID | Partial |
| GET | `/meeting/:hostId` | Find meetings by host UUID | Defective route definition; conflicts with `/:id` |
| GET | `/meeting/` | Paginated list, optional status filter | Partial |
| PATCH | `/meeting/:id/start` | Move a scheduled meeting to live | Partial |
| PATCH | `/meeting/:id/end` | Move a live meeting to ended | Partial |
| PATCH | `/meeting/:id/cancel` | Cancel a meeting | Partial; controller calls end service |

## User endpoints observed

| Method | Path | Intended behavior | Status |
|---|---|---|---|
| POST | `/user/create` | Create a user | Placeholder/empty handler |
| POST | `/user/:id` | Get a user | Placeholder; likely should be GET |
| POST | `/user/:id/edit` | Edit a user | Placeholder; likely should be PATCH/PUT |

## Request validation

- Meeting creation accepts a trimmed title from 1–120 characters and an ISO datetime.
- Meeting IDs are validated as UUIDs.
- List parameters default to page 1 and limit 10; limit is capped at 100.
- Status filters are limited to `SCHEDULED`, `LIVE`, `ENDED`, and `CANCELLED`.

## Known API implementation concerns

- Several controller repository calls are not awaited, so responses can contain unresolved promises or race with the request lifecycle.
- `createMeet` returns without a response when `TEST_USER_ID` is missing.
- `getMeet` uses `res.send(400)` instead of `res.status(400)` on invalid input.
- Create/get/host responses use HTTP 201 where 200 is more appropriate for reads.
- Error middleware is not registered; `WrapAsync` invokes the async handler without forwarding rejected promises to `next`.
- Dynamic route order and duplicate parameter shapes make `/meeting/:id` and `/meeting/:hostId` ambiguous.
- The controller imports unused or questionable symbols (`parse`, `Param`) and uses `.ts` imports in places where the project generally emits `.js` imports.
