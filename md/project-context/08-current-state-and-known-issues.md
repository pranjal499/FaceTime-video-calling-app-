# Current State and Known Issues

## Implemented or materially present

- React/Vite landing page with responsive-intent Tailwind classes.
- Express server bootstrap and router mounting.
- Prisma PostgreSQL schema and migration history for users and meetings.
- Zod schemas for meeting creation, IDs, and list filters.
- Meeting repository methods for create, read, list, status update, and lifecycle updates.
- Service-level checks for starting and ending meetings.

## Partial or currently broken

- Authentication is not connected. Supabase dependencies exist, but no auth client/server flow is present.
- The frontend does not call the backend.
- Socket.IO is imported as a dependency but not attached to the HTTP server; room/user manager code is empty or placeholder.
- User controllers have empty bodies.
- Meeting controllers mix awaited and unawaited repository calls.
- Meeting routes contain ambiguous `/:id` and `/:hostId` patterns.
- Canceling a meeting calls `endMeeting` in the controller instead of `cancelMeeting`, and the service's cancellation guard only allows cancellation from `LIVE`.
- Error handling and async middleware propagation are incomplete.
- The server TypeScript configuration excludes `**/*`, which should be verified because it may prevent normal compilation.
- The generated Prisma client directory is referenced but not part of the tracked source inventory.
- There are no automated tests or meaningful root scripts.

## Recommended next sequence

1. Make the server compile cleanly and add centralized async/error handling.
2. Normalize and test meeting route names and lifecycle transitions.
3. Complete Supabase auth and replace `TEST_USER_ID` with authenticated identity.
4. Implement user repository/service/controller behavior.
5. Connect the web app to auth and meeting APIs.
6. Add Socket.IO room signaling and WebRTC media flow.
7. Add automated tests around schema validation, services, and API integration.

## Risk boundaries

Do not treat landing-page marketing claims as technical requirements already met. Do not expose database connection strings to the browser. Do not change migration history casually, because the second migration explicitly drops/recreates meeting data.
