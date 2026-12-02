# Project Overview

## Product intent

The repository is for a FaceTime-style video calling application. The intended product language in the current UI is secure, high-quality, low-latency communication. The current implementation is an early-stage foundation rather than a complete calling product.

## Current maturity

The project has three meaningful layers:

1. A React/Vite web client with a dark marketing landing page.
2. An Express/TypeScript server with early meeting and user route modules.
3. A PostgreSQL database modeled through Prisma for users, meetings, and meeting participants.

The database model is more advanced than the active UI. Authentication, actual WebRTC media, Socket.IO room behavior, and most user operations are not yet implemented end to end.

## Technology choices observed

- Frontend: React 19, TypeScript, Vite, Tailwind CSS 4, Supabase JS dependency.
- Backend: Node.js, TypeScript, Express 5, Socket.IO dependency, Zod validation.
- Data: PostgreSQL through Supabase, Prisma 7 with the PostgreSQL adapter.
- Package manager: pnpm 10.33.3 is declared at the repository and app package levels.
- Module system: ESM on the server and web application.

## Product concepts already represented

- Users have UUID identities, optional usernames/display names, and optional avatars.
- Meetings can be scheduled and transition through `SCHEDULED`, `LIVE`, `ENDED`, and `CANCELLED` states.
- A meeting has one host and many participants.
- Participants have a role and join/leave timestamps.

## Important interpretation

Marketing copy in the landing page mentions end-to-end privacy, 4K video, adaptive bitrate, and sub-50ms global latency. These are product aspirations in the current codebase, not verified capabilities. Future documentation should keep aspirational copy separate from shipped behavior.
