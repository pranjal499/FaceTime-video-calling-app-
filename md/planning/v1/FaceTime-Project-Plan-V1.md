                                                                                                                                                                                        # FaceTime — Project Plan V1

**Document status:** Planning baseline

**Repository basis:** Current source code, Prisma schema, migrations, package manifests, and existing project-context notes

**Created:** 2026-12-02

**Audience:** Student developer, future maintainers, and collaborators

---

## 1. Purpose of this document

This document defines the first production-oriented plan for FaceTime, a web-based video-conferencing application. It is intentionally detailed so that each implementation step explains not only *what* to build, but also *why* it exists and how it fits into the rest of the system.

This is a plan, not an implementation record. The current repository remains the source of truth for what is actually implemented. A feature described here must not be described as complete until it has been implemented and verified.

The plan follows four principles:

1. Build the smallest reliable product slice first.
2. Keep persistent business state separate from temporary realtime and media state.
3. Establish trusted authentication before adding permissions or meeting access.
4. Add realtime media complexity gradually: HTTP → authenticated rooms → WebRTC → SFU.

---

## 2. Product vision and V1 boundary

### 2.1 Product vision

FaceTime should let an authenticated user create or schedule a meeting, share a meeting link or ID, join a room, and communicate through audio and video with other participants.

The initial product should feel dependable before it becomes feature-rich. A small number of participants with predictable permissions is more valuable than a large set of unfinished features.

### 2.2 V1 user journey

```mermaid
flowchart TD
    A[Visitor opens FaceTime] --> B{Authenticated?}
    B -- No --> C[Sign up or log in with the selected Neon-compatible auth provider]
    C --> D[Backend verifies session token]
    B -- Yes --> D
    D --> E[Application user is synchronized]
    E --> F[Dashboard]
    F --> G{Choose action}
    G --> H[Create instant meeting]
    G --> I[Schedule meeting]
    G --> J[Open existing meeting]
    H --> K[Meeting record created]
    I --> K
    J --> L[Meeting access checked]
    K --> M[Meeting link/ID displayed]
    M --> L
    L --> N{Authorized?}
    N -- No --> O[Show access denied]
    N -- Yes --> P[Request camera/microphone permissions]
    P --> Q[Connect authenticated Socket.IO session]
    Q --> R[Join realtime room]
    R --> S[Establish media transport]
    S --> T[Participant can publish/receive media]
    T --> U{Meeting action}
    U --> V[Toggle camera/microphone]
    U --> W[Leave meeting]
    U --> X[Host ends meeting]
    W --> Y[Realtime presence cleaned up]
    X --> Z[Meeting becomes ENDED]
    Y --> AA[Return to dashboard]
    Z --> AA
```

### 2.3 Included in V1

- A replacement authentication system independent of Supabase Auth.
- Sign-up, login, logout, and session restoration through the selected auth provider.
- Backend JWT/session verification.
- Application-user synchronization using the selected provider's stable user ID.
- Create instant meetings.
- Schedule meetings.
- Join by meeting ID or link.
- Host and participant permissions.
- Meeting listing for the current user.
- Meeting lifecycle: scheduled, live, ended, cancelled.
- Authenticated Socket.IO room membership.
- Participant presence.
- Camera and microphone permissions.
- Audio/video communication for a small participant count.
- Basic disconnect and reconnect handling.
- Targeted automated tests for authentication, authorization, and lifecycle rules.

### 2.4 Out of scope for V1

- Chat messages
- Screen sharing
- Recording
- Transcription
- Virtual backgrounds
- Breakout rooms
- Calendar integrations
- Billing
- Enterprise administration
- Large-scale multi-region deployment
- Advanced moderation
- Mobile applications
- Claims of guaranteed 4K quality, end-to-end encryption, or sub-50ms latency before those properties are measured and implemented

---

## 3. Current repository audit

### 3.1 Frontend

The frontend is under `app/web` and currently uses React, TypeScript, Vite, and Tailwind CSS.

The active component tree is:

```text
main.tsx
└── App.tsx
    └── Home
        ├── home/Navbar.tsx
        ├── home/Hero.tsx
        ├── home/FeaturesGrid.tsx
        └── Footer.tsx
```

The current page is a visual marketing landing page. Buttons do not yet authenticate users, create meetings, or navigate to a meeting room. Supabase browser dependencies and environment keys still exist in the current repository, but they are now transitional and must be removed or replaced as part of the migration. The source does not yet contain a complete authentication flow.

### 3.2 Backend

The backend is under `app/server` and uses Express, TypeScript, Prisma, PostgreSQL, Zod, and Socket.IO dependencies. The current code still contains Supabase-related dependencies and connection naming; these are migration leftovers, not the target architecture.

The current server mounts `/user` and `/meeting` routers. Meeting code is divided into controller, service, repository, schema, and type files. User controllers are empty. Socket.IO is not attached to the HTTP server yet, and the room/user managers are placeholders.

### 3.3 Database

The Prisma schema already contains:

- `User`
- `Meeting`
- `MeetingParticipant`
- `MeetingStatus`
- `ParticipantRole`

The database design is a usable foundation for V1. It should be extended only when a concrete requirement cannot be represented by the current model.

### 3.4 Current meeting flow limitations

The current implementation requires cleanup before authentication and realtime work:

- `TEST_USER_ID` is used as a temporary host identity.
- Several controller calls are not awaited.
- Async errors are not reliably forwarded by `WrapAsync`.
- There is no centralized error middleware.
- `/meeting/:id` and `/meeting/:hostId` are ambiguous.
- The cancel controller calls the end service.
- The user module is empty.

These are foundation issues, not reasons to redesign the technology stack.

---

## 4. Architecture overview

### 4.1 High-level component diagram

```mermaid
flowchart LR
    Browser[React browser]
    Auth[Selected authentication provider]
    API[Express API]
    Realtime[Socket.IO server]
    SFU[mediasoup SFU]
    Prisma[Prisma client]
    DB[(Neon PostgreSQL)]
    STUN[STUN server]
    TURN[TURN server]

    Browser -- sign up/login --> Auth
    Auth -- session/access token --> Browser
    Browser -- HTTPS + Bearer token --> API
    API -- verify token/session --> Auth
    API --> Prisma
    Prisma --> DB
    Browser -- authenticated WebSocket --> Realtime
    Realtime -- room authorization --> API
    Realtime -- transport/control messages --> SFU
    Browser -- WebRTC media --> SFU
    Browser -- ICE discovery --> STUN
    Browser -- fallback media relay --> TURN
```

### 4.2 Why this architecture

#### React

React is already the selected frontend framework and is appropriate for the application because the UI contains changing state: authentication state, meeting state, participant state, media device state, and connection state.

#### Express

Express is already used by the backend. It is suitable for the HTTP control plane because it provides simple routing and middleware for authentication, validation, authorization, and error handling.

#### Authentication provider

The project is moving away from Supabase Auth. Neon is the selected database provider, but Neon PostgreSQL is not itself a complete authentication system. The replacement must therefore be selected explicitly before implementation. It may be a Neon-compatible managed auth product or a dedicated auth library/service that issues verifiable sessions or JWTs.

The important architectural rule is that the application must not implement password storage or session cryptography from scratch. The chosen provider must support secure sign-in, session management, server-side verification, and stable user IDs.

#### Neon PostgreSQL and Prisma

Neon provides the target hosted PostgreSQL database. PostgreSQL is appropriate for relational meeting data: one host has many meetings, one meeting has many participant records, and uniqueness/foreign-key rules matter. Prisma provides typed access to that schema and keeps database operations organized in repositories. Neon branching and pooled connections may later help development and deployment workflows, but they are not required for the first migration.

#### Socket.IO

Socket.IO is useful for room presence and signaling because it provides connection lifecycle events, reconnection support, rooms, and event-based communication. It is not a replacement for WebRTC and should not carry the main audio/video stream.

#### WebRTC

WebRTC is the browser-standard technology for real-time audio/video and provides access to camera, microphone, ICE, and media transports.

#### mediasoup

mediasoup is the intended SFU because direct peer-to-peer mesh connections become expensive as participant count grows. An SFU receives and forwards media without requiring every participant to connect directly to every other participant.

---

## 5. Separation of responsibilities

### 5.1 Persistent control-plane data

Stored in PostgreSQL:

- User identity linkage and profile data
- Meeting ownership
- Meeting title and schedule
- Meeting lifecycle status
- Participant membership records
- Join and leave timestamps

This state must survive server restarts.

### 5.2 Temporary realtime state

Stored in memory or a shared realtime system:

- Active Socket.IO connections
- Socket IDs
- Current room membership
- Presence heartbeats
- Negotiation state
- WebRTC transports
- mediasoup routers, producers, and consumers

This state can be recreated after a restart. It should not be the only source of truth for ownership or permissions.

### 5.3 State ownership flow

```mermaid
flowchart TD
    A[User clicks Join] --> B[HTTP authorization request]
    B --> C{Backend checks database and JWT}
    C -- Denied --> D[No room access]
    C -- Allowed --> E[Socket handshake with same token]
    E --> F[Socket server verifies identity]
    F --> G[Room manager stores temporary membership]
    G --> H[Socket.IO presence events]
    H --> I[WebRTC/mediasoup transports]
    I --> J[Media flows temporarily]
    J --> K[User leaves or disconnects]
    K --> L[Remove temporary room/media state]
    L --> M[Persist leave timestamp when appropriate]
```

The HTTP authorization step protects the business boundary. The Socket.IO handshake repeats identity verification because a WebSocket connection is a separate security boundary.

---

## 6. Authentication and identity design

### 6.1 Identity mapping

The selected authentication provider's stable user ID should become the application `User.id` value. The plan intentionally does not call this a Supabase Auth ID because authentication is being migrated away from Supabase.

```mermaid
sequenceDiagram
    participant B as Browser
    participant SA as Selected Auth Provider
    participant API as Express API
    participant DB as PostgreSQL

    B->>SA: Sign up or log in
    SA-->>B: Access token + refresh/session data
    B->>API: Request with Bearer access token
    API->>SA: Verify token/session and resolve identity
    SA-->>API: Auth provider user ID
    API->>DB: Upsert User using provider user ID as id
    DB-->>API: Application user
    API-->>B: Authenticated application response
```

### 6.2 Why not create a second authentication table

The existing `User` model is an application profile and relationship model. The selected authentication provider should own authentication credentials and sessions. Creating a second password or auth identity table would introduce synchronization, security, and duplication problems.

### 6.3 Backend authentication rules

Every protected request should:

1. Read the `Authorization` header.
2. Extract the Bearer token.
3. Verify the token or session using the selected provider's supported server integration.
4. Extract the trusted provider subject/user ID.
5. Attach the identity to the Express request context.
6. Reject invalid, expired, or missing tokens.

The backend must never trust `userId`, `hostId`, or similar identity fields from a client request when determining who is making the request.

### 6.4 Environment-variable boundary

Browser-exposed values may include the selected auth provider's public client configuration. Server-only values must include the Neon database connection string and any secret verification material required by the selected auth provider.

Never place a Neon database connection string, database password, service-role key, private key, or auth secret in `app/web/.env`.

---

## 7. Meeting lifecycle design

### 7.1 State transition diagram

```mermaid
stateDiagram-v2
    [*] --> SCHEDULED: create scheduled meeting
    [*] --> LIVE: create instant meeting
    SCHEDULED --> LIVE: host starts
    SCHEDULED --> CANCELLED: host cancels
    LIVE --> ENDED: host ends
    LIVE --> LIVE: participant joins/leaves
    ENDED --> [*]
    CANCELLED --> [*]
```

### 7.2 Why lifecycle rules belong in the service

Controllers understand HTTP. Repositories understand Prisma. The service layer understands business rules such as:

- A non-existent meeting cannot be started.
- Only a scheduled meeting can be started.
- Only a live meeting can be ended.
- A cancelled meeting should not become live.
- Only the host can end or cancel a meeting.

Keeping these rules in the service layer prevents them from being duplicated across HTTP routes, Socket.IO handlers, and future background jobs.

### 7.3 Recommended V1 permissions

| Action | Host | Participant | Unauthenticated user |
|---|---:|---:|---:|
| View authorized meeting details | Yes | Yes | No |
| Start meeting | Yes | No | No |
| Join meeting | Yes | Yes, if allowed | No |
| Leave meeting | Yes | Yes | No |
| End meeting | Yes | No | No |
| Cancel scheduled meeting | Yes | No | No |
| Edit meeting title/time | Yes | No | No |

---

## 8. Data model and migration approach

### 8.1 Existing model relationship

```mermaid
erDiagram
    USER ||--o{ MEETING : hosts
    USER ||--o{ MEETING_PARTICIPANT : joins
    MEETING ||--o{ MEETING_PARTICIPANT : contains

    USER {
        uuid id PK
        string username UK
        string display_name
        string avatar_url
        datetime created_at
        datetime updated_at
    }

    MEETING {
        uuid id PK
        uuid host_id FK
        string title
        datetime scheduled_at
        enum status
        datetime started_at
        datetime ended_at
        datetime created_at
        datetime updated_at
    }

    MEETING_PARTICIPANT {
        uuid id PK
        uuid meeting_id FK
        uuid user_id FK
        enum role
        datetime joined_at
        datetime left_at
        datetime created_at
        datetime updated_at
    }
```

### 8.2 Necessary changes only

The existing schema is sufficient for the first authenticated meeting flow. Do not silently rename models, remove fields, or create duplicate user/auth tables.

Potential future additions should be justified by a concrete requirement:

- A unique short meeting code if UUID links are too difficult for users.
- An invitation/access model if link-only access is insufficient.
- A meeting audit model if moderation or compliance requires history.

### 8.3 Supabase-to-Neon migration strategy

The target database is Neon PostgreSQL. The current repository still contains Supabase-specific database naming and connection configuration, so the migration must be handled as an infrastructure/configuration change rather than hidden inside feature work.

Recommended database strategy:

1. Keep `users` application-owned.
2. Use the selected auth provider's stable user ID as `users.id`.
3. Point Prisma's PostgreSQL datasource at Neon using a server-only Neon connection string.
4. Validate the existing schema and migrations against a Neon development branch/database before production cutover.
5. Do not create a foreign key to a provider-owned auth schema unless that provider explicitly supports it and the migration workflow is tested.
6. Preserve existing application data through a deliberate migration/export/import plan if the current Supabase database contains data that must be retained.

The previous Supabase shadow-database problem is a warning against coupling Prisma migrations to an externally managed authentication schema. Neon should own the PostgreSQL database used by the application, while the selected auth provider owns credentials and sessions.

---

## 9. HTTP API contract

### 9.1 API conventions

- Base path: `/api` is recommended before frontend integration, even if the current server does not use it yet.
- JSON request and response bodies.
- Bearer authentication for protected endpoints.
- UUID validation with Zod.
- Consistent error shape.

Recommended error shape:

```json
{
  "error": {
    "code": "MEETING_NOT_FOUND",
    "message": "Meeting was not found",
    "details": null
  }
}
```

### 9.2 User endpoints

| Method | Path | Purpose | Input | Output | Auth |
|---|---|---|---|---|---|
| POST | `/api/user/sync` | Create/update app user after Auth login | Optional profile fields | Current app user | Required; self only |
| GET | `/api/user/me` | Read current profile | None | Current app user | Required |
| PATCH | `/api/user/me` | Edit current profile | `displayName`, `username`, `avatarUrl` | Updated user | Required |

### 9.3 Meeting endpoints

| Method | Path | Purpose | Input | Output | Auth |
|---|---|---|---|---|---|
| POST | `/api/meetings` | Create instant/scheduled meeting | `title`, `scheduledAt` | Meeting summary | Required; caller becomes host |
| GET | `/api/meetings` | List current user meetings | `page`, `limit`, `status` | Paginated meetings | Required |
| GET | `/api/meetings/:meetingId` | Read meeting detail | Path UUID | Meeting and permitted metadata | Required |
| POST | `/api/meetings/:meetingId/join` | Authorize/record participation | None or join metadata | Participant record | Required |
| POST | `/api/meetings/:meetingId/start` | Start meeting | None | Updated meeting | Host only |
| POST | `/api/meetings/:meetingId/leave` | Record leave | None | Updated participant state | Participant only |
| POST | `/api/meetings/:meetingId/end` | End meeting | None | Updated meeting | Host only |
| POST | `/api/meetings/:meetingId/cancel` | Cancel scheduled meeting | None | Updated meeting | Host only |

### 9.4 HTTP request flow

```mermaid
sequenceDiagram
    participant UI as React UI
    participant API as Express API
    participant Auth as Selected Auth Provider
    participant S as Meeting Service
    participant R as Meeting Repository
    participant DB as PostgreSQL

    UI->>API: POST /api/meetings + Bearer token
    API->>Auth: Verify access token/session
    Auth-->>API: Trusted provider user ID
    API->>API: Validate body with Zod
    API->>S: createMeeting(authUserId, validated input)
    S->>S: Check business rules
    S->>R: create(data)
    R->>DB: Prisma INSERT
    DB-->>R: Meeting row
    R-->>S: Meeting
    S-->>API: Meeting
    API-->>UI: 201 response
```

---

## 10. Socket.IO and room contract

### 10.1 Socket authentication flow

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Socket.IO server
    participant A as Auth provider verifier
    participant DB as PostgreSQL
    participant RM as Room Manager

    B->>S: Connect with access token
    S->>A: Verify token
    A-->>S: User UUID
    B->>S: meeting:join(meetingId)
    S->>DB: Check meeting access
    DB-->>S: Host/participant authorization result
    alt Authorized
        S->>RM: Add temporary socket membership
        S-->>B: meeting:joined
        S-->>B: participant:joined events
    else Denied
        S-->>B: meeting:error
    end
```

### 10.2 Event contract

Client events:

- `meeting:join` — `{ meetingId }`
- `meeting:leave` — `{ meetingId }`
- `presence:heartbeat` — `{ meetingId }`
- `signal:offer` — `{ targetUserId, payload }`
- `signal:answer` — `{ targetUserId, payload }`
- `signal:ice-candidate` — `{ targetUserId, candidate }`
- `media:produce` — mediasoup producer metadata
- `media:consume` — mediasoup consumer request

Server events:

- `meeting:joined`
- `participant:joined`
- `participant:left`
- `meeting:error`
- `signal:offer`
- `signal:answer`
- `signal:ice-candidate`
- `media:producer-added`
- `media:producer-removed`

### 10.3 Why Socket.IO must not own meeting permissions

Socket.IO can determine who is connected, but the database and verified identity must determine who is allowed to join. Otherwise a user could forge a client event with another user ID or join a room without meeting-level authorization.

---

## 11. WebRTC and mediasoup media flow

### 11.1 Media architecture

```mermaid
flowchart TD
    A[Participant browser] --> B[getUserMedia]
    B --> C[Local audio/video tracks]
    C --> D[mediasoup Device]
    D --> E[Send transport]
    E --> F[Producer]
    F --> G[mediasoup Router]
    G --> H[Consumer for participant 2]
    H --> I[Receive transport]
    I --> J[Remote audio/video element]

    K[Participant 2 browser] --> L[getUserMedia]
    L --> M[Local tracks]
    M --> N[Producer]
    N --> G
```

### 11.2 Why start with a small WebRTC prototype

WebRTC has several independent concepts: media permissions, tracks, SDP, ICE, NAT traversal, and transport state. A small two-browser prototype makes those concepts observable before mediasoup adds routers, transports, producers, and consumers.

The prototype should not become the final architecture if the application must support many participants. It is a learning and verification milestone.

### 11.3 STUN and TURN

- STUN helps a browser discover a reachable network address.
- TURN relays media when direct connectivity is impossible.
- Production deployments should expect to need TURN because corporate networks, firewalls, and symmetric NAT can block direct paths.

### 11.4 Media cleanup

When a participant leaves or disconnects:

1. Stop local media tracks when the user leaves the room.
2. Close or destroy transports.
3. Close producers and consumers.
4. Remove the participant from temporary room state.
5. Notify remaining clients.
6. Persist a leave timestamp if the participant was recorded in the database.

Resource cleanup is essential because abandoned media transports can consume CPU, memory, ports, and SFU capacity.

---

## 12. Security model

### 12.1 Threats to address in V1

- Forged user IDs
- Joining a meeting without permission
- Calling host-only endpoints as a participant
- Invalid or expired JWTs
- Malformed meeting IDs and payloads
- Leaking database or service-role credentials to the browser
- Stale Socket.IO room membership
- Unbounded meeting list queries
- Excessive connection or media resource consumption

### 12.2 Authorization decision flow

```mermaid
flowchart TD
    A[Incoming HTTP or Socket.IO request] --> B{Credential present?}
    B -- No --> C[401 Unauthorized]
    B -- Yes --> D[Verify provider token/session]
    D -- Invalid --> C
    D -- Valid --> E[Extract trusted provider user ID]
    E --> F[Load meeting and membership data]
    F --> G{Permission rule satisfied?}
    G -- No --> H[403 Forbidden]
    G -- Yes --> I[Perform operation]
    I --> J[Return result or emit event]
```

### 12.3 Required security rules

- Identity comes from the verified token, never from a client-provided identity field.
- Host-only operations require a database check.
- Socket.IO handshake authentication is mandatory.
- Socket event payloads are validated like HTTP payloads.
- Meeting list queries are scoped to the current user.
- Database credentials remain server-only.
- Rate limiting and participant limits should be introduced before public deployment.

---

## 13. Ordered implementation roadmap

### Milestone 1 — Backend foundation

**Build:** Correct TypeScript compilation, async error forwarding, centralized errors, health endpoint, consistent routes, and awaited repository calls.

**Reason:** Every later feature depends on predictable backend behavior.

**Likely files:**

- `app/server/tsconfig.json`
- `app/server/src/app.ts`
- `app/server/src/util/script/WrapAsync.ts`
- Meeting controller/routes

**Depends on:** Nothing.

**Completion criterion:** Server build succeeds, health endpoint works, malformed requests return controlled errors, and rejected async handlers reach error middleware.

**Learning:** Express lifecycle, middleware, async failures, HTTP contracts.

### Milestone 2 — Authentication provider integration

**Build:** Select and integrate the replacement auth provider, implement login/signup/logout, session restoration, backend token/session middleware, and environment separation.

**Reason:** Trusted identity is required before user-specific data or permissions.

**Important constraint:** Neon is the database provider. It does not automatically define the application's complete authentication choice. This milestone must begin with an explicit decision about the auth product/library that will issue and verify sessions or JWTs.

**Depends on:** Milestone 1.

**Completion criterion:** A browser session can authenticate and the backend can identify the user from a verified token or session issued by the approved provider.

**Learning:** Sessions, JWTs, authentication versus authorization.

### Milestone 3 — Application-user synchronization

**Build:** Auth-provider user to `User` upsert, `/user/me`, and profile updates.

**Reason:** Auth identity and application profile data must be connected without duplicating credentials.

**Depends on:** Milestone 2.

**Completion criterion:** Every authenticated user maps to exactly one application user row.

**Learning:** Upserts, identity mapping, ownership.

### Milestone 4 — Authenticated meeting API

**Build:** Create, list, read, join, start, leave, end, and cancel operations with authorization.

**Reason:** The existing meeting module must become a reliable control plane before realtime work.

**Depends on:** Milestone 3.

**Completion criterion:** Users can manage only meetings they are authorized to manage, and lifecycle transitions reject invalid states.

**Learning:** Service boundaries, REST design, authorization rules.

### Milestone 5 — Frontend meeting management

**Build:** Authenticated dashboard, meeting creation, scheduled meeting list, join-by-link, loading states, and errors using the Neon-backed API.

**Reason:** Connect the user experience to the verified backend.

**Depends on:** Milestone 4.

**Completion criterion:** A user can create a meeting, see it, copy its link, and open its meeting route.

**Learning:** React state, API clients, user-facing error handling.

### Milestone 6 — Authenticated Socket.IO rooms

**Build:** Socket handshake authentication, room manager, join/leave events, presence, disconnect cleanup.

**Reason:** Realtime membership must work before media signaling.

**Depends on:** Milestones 2 and 4.

**Completion criterion:** Two browser sessions can join one authorized meeting and see presence changes.

**Learning:** WebSocket lifecycle, temporary state, reconnection.

### Milestone 7 — Two-browser WebRTC prototype

**Build:** Camera/microphone permissions, local preview, direct audio/video, mute/camera controls, and basic signaling.

**Reason:** Understand browser media fundamentals before introducing SFU complexity.

**Depends on:** Milestone 6.

**Completion criterion:** Two authenticated users can communicate through camera and microphone in development.

**Learning:** Media streams, tracks, SDP, ICE, permissions.

### Milestone 8 — mediasoup SFU

**Build:** Router, workers, transports, producers, consumers, and media cleanup.

**Reason:** Move from a learning prototype to a scalable multi-user media architecture.

**Depends on:** Milestone 7.

**Completion criterion:** Multiple participants can publish and consume media through mediasoup.

**Learning:** SFU design, transport lifecycle, media routing.

### Milestone 9 — Targeted testing and deployment hardening

**Build:** Tests for auth, meeting permissions, lifecycle rules, API integration, and basic realtime behavior. Add TURN and deployment documentation.

**Reason:** Reliability must be demonstrated before public usage.

**Depends on:** Relevant previous milestones.

**Completion criterion:** Critical rules have repeatable automated tests and the two-browser manual verification process is documented.

**Learning:** Regression prevention, integration testing, deployment concerns.

---

## 14. Risks and decisions

### 14.1 Decisions needed early

- Are meetings accessible to anyone with a link, or only explicitly invited users?
- Are UUIDs acceptable as meeting IDs, or is a short code required?
- Can participants join before the host starts the meeting?
- Can the host remove participants?
- What is the initial maximum participant count?
- Which authentication providers are required?
- Is a direct WebRTC prototype acceptable as a temporary learning milestone?

### 14.2 Decisions that can wait

- Redis adapter for horizontal Socket.IO scaling
- Multi-region SFU deployment
- Recording architecture
- Moderation and audit logs
- Billing
- Calendar integrations
- Advanced analytics

### 14.3 Principal technical risks

| Risk | Impact | Mitigation |
|---|---|---|
| Prisma migration references a provider-owned auth schema | Migration replay fails | Keep auth linkage in application code; avoid unmanaged cross-schema foreign keys |
| Neon cutover is performed without a data plan | Existing users/meetings are lost or IDs diverge | Decide whether data is disposable; otherwise export, transform, import, and verify before cutover |
| Auth provider is not selected before implementation | Token/session integration is rewritten later | Make the auth-provider decision at the start of Milestone 2 |
| Temporary `TEST_USER_ID` remains | User spoofing and incorrect ownership | Remove it when JWT identity is available |
| Socket room state diverges from database | Incorrect presence or access | Re-authorize joins and clean up disconnects |
| WebRTC works locally but fails remotely | Users cannot connect | Configure STUN/TURN and test restrictive networks |
| mediasoup resource leaks | Server instability | Centralize transport/producer/consumer cleanup |
| No participant limit | Resource exhaustion | Enforce a V1 room limit and rate limits |
| Frontend trusts UI-only permissions | Unauthorized operations | Enforce every permission on the backend |

---

## 15. Immediate next task

The single recommended next task is:

> **Make the backend HTTP foundation compile and respond reliably.**

Scope it to:

1. Verify/fix the server TypeScript configuration.
2. Fix `WrapAsync` so rejected promises reach Express.
3. Add centralized error middleware.
4. Add a health endpoint.
5. Correct the most immediate meeting response and routing issues.
6. Do not implement the replacement authentication provider or Socket.IO in this task.

### Verification checklist

- `pnpm build` succeeds from `app/server`.
- The server starts successfully.
- The health endpoint returns a successful response.
- Invalid meeting input returns a controlled `400` response.
- Async failures reach centralized error middleware.
- No migration references a provider-managed authentication schema.
- Prisma can connect to a Neon development database using server-only configuration.
- No secrets are exposed to the frontend.

This task should be completed and reviewed before moving to the Neon database cutover and authentication-provider integration.

---

## 16. Working rules for future implementation

For every milestone:

1. Explain what is being built and why.
2. Inspect the relevant files before proposing edits.
3. Make only the changes required for that milestone.
4. Explain important architectural decisions.
5. Provide exact run and manual-verification commands.
6. Clearly separate verified results from expected results.
7. Preserve unrelated working code.
8. Never request secrets, passwords, tokens, or private keys.
9. Update the project-context work log.
10. Do not begin the next milestone until the current one is confirmed complete.

The purpose of this process is to keep the project understandable while it grows. Each milestone should leave the repository in a more verifiable state than before it began.
