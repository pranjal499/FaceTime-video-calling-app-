# FaceTime — Neon Authentication and Authorization Plan

**Status:** Planning only

**Scope:** Authentication and authorization architecture for the FaceTime application

**Target platform:** Neon PostgreSQL with Neon Auth / Better Auth-compatible session infrastructure

**Created:** 2026-12-10

---

## 1. Purpose

This document defines how FaceTime should authenticate users and authorize access to users, meetings, participants, realtime rooms, and media resources while moving away from Supabase.

This is a design document only. It does not change application code, Prisma files, package files, environment files, migrations, or lockfiles.

The objective is to establish a security foundation that is:

- Understandable for a student developer.
- Compatible with the current Express, Prisma, PostgreSQL, React, and Socket.IO architecture.
- Suitable for Neon PostgreSQL.
- Safe against user-ID spoofing.
- Consistent across HTTP, Socket.IO, and future WebRTC/mediasoup flows.
- Small enough to implement incrementally.

---

## 2. Important platform boundary

Neon is the PostgreSQL database platform. Neon database connectivity does not automatically replace every authentication concern.

The repository currently includes `@neon/neon-js`, and its resolved dependency graph includes Neon authentication-related packages. Before implementation, verify the exact Neon Auth API and deployment model selected for this project. The authentication system must provide:

- User registration and login.
- Secure session creation and renewal.
- Password reset or the selected identity-provider flow.
- Server-side session/token verification.
- A stable user identifier.
- Browser-safe client integration.
- Logout and session revocation.

If the selected Neon Auth capability does not provide one of these requirements, use a dedicated authentication library/provider that stores its application data in Neon PostgreSQL. Do not implement password hashing, refresh tokens, or session cryptography manually inside FaceTime.

### 2.1 Decisions that must be confirmed before coding

1. Is the project using Neon Auth directly, or Better Auth configured with Neon as its database?
2. Which authentication methods are required for V1: email/password, magic link, OAuth, or a combination?
3. Does the selected auth integration manage its own tables in the same Neon database?
4. Will authentication tables be managed by the auth tool, Prisma, or a separate SQL migration process?
5. What is the production session strategy: secure cookie, bearer access token, or both?

The rest of this document uses **Neon Auth** as the working name for the selected authentication layer. This avoids silently choosing a different provider while keeping the architecture concrete.

### 2.2 Phase 0 decision record — approved 2026-12-12

FaceTime will use **Neon Managed Better Auth**, powered by Better Auth, with Neon PostgreSQL as the database. Neon manages authentication users, sessions, and configuration in the `neon_auth` schema. Prisma remains responsible for application-owned tables only: `users`, `meetings`, and `meeting_participants`.

V1 authentication is limited to:

- Email/password sign-up.
- Email/password sign-in.
- Session restoration and refresh.
- Logout/session revocation.
- Email verification for production readiness.
- Password reset.

OAuth, magic links as a primary login method, email OTP sign-in, phone auth, organizations, and anonymous meetings are deferred.

The session mechanism is:

1. Neon Managed Better Auth provides the browser session through its provider-managed HTTP-only cookie.
2. The React client uses `credentials: 'include'` when talking to the Auth service.
3. Because FaceTime has a separate Express API and Socket.IO server, the client retrieves the session JWT when needed and sends it as a Bearer token to those services.
4. The Express and Socket.IO boundaries verify that token and derive the user ID from the trusted `sub` claim.

Neon’s documented email/password flow returns a UUID-shaped user ID, and the JWT `sub` claim represents the ID from `neon_auth.user.id`. This matches the current Prisma `User.id` UUID design, but the actual Neon project/branch must still be checked before implementation.

Existing Supabase development users and records are not part of the initial Neon implementation. The project will use fresh Neon development/auth data. Any future retained-data migration requires a separate export/import and identity-mapping plan; passwords and auth secrets must never be copied manually.

Official references used for this decision:

- [About Managed Better Auth](https://neon.com/docs/auth/about)
- [Authentication flow](https://neon.com/docs/auth/authentication-flow)
- [Managed Better Auth and Data API SDK](https://neon.com/docs/reference/javascript-sdk)
- [React quickstart](https://neon.com/docs/auth/quick-start/react)
- [JWT plugin](https://neon.com/docs/auth/guides/plugins/jwt)
- [Email verification](https://neon.com/docs/auth/guides/email-verification)
- [Password reset](https://neon.com/docs/auth/guides/password-reset)

---

## 3. Security goals

### 3.1 Required goals

- Every protected request must identify the caller through a verified session or token.
- The server must derive the caller identity from the verified credential.
- Client-provided `userId`, `hostId`, or `ownerId` values must never establish caller identity.
- Meeting ownership must be checked server-side.
- Host-only actions must be separate from participant actions.
- Socket.IO connections must be authenticated independently from HTTP requests.
- Passwords and authentication secrets must never be stored in the application `users` table.
- Database credentials must remain server-only.
- Authorization failures must not reveal unnecessary private meeting information.
- Session cookies, if used, must be protected against common browser attacks.

### 3.2 Non-goals for the first version

- Building a custom identity provider.
- Implementing custom password hashing.
- Creating a complete enterprise role/permission management system.
- Supporting organization-wide single sign-on.
- Designing anonymous public meetings before private access rules are stable.

---

## 4. Target architecture

```mermaid
flowchart LR
    Browser[React browser]
    AuthClient[Neon Auth client]
    AuthServer[Neon Auth server/session layer]
    API[Express API]
    AuthMiddleware[Auth middleware]
    Authz[Authorization policies]
    Prisma[Prisma client]
    DB[(Neon PostgreSQL)]
    Socket[Socket.IO server]
    Room[Room manager]
    Media[WebRTC/mediasoup]

    Browser --> AuthClient
    AuthClient --> AuthServer
    AuthServer --> Browser
    Browser -- HTTPS with session/token --> API
    API --> AuthMiddleware
    AuthMiddleware --> AuthServer
    AuthMiddleware --> Authz
    Authz --> Prisma
    Prisma --> DB
    Browser -- authenticated WebSocket --> Socket
    Socket --> AuthMiddleware
    Socket --> Authz
    Socket --> Room
    Room --> Media
```

### 4.1 Responsibility of each component

#### Browser

The browser displays authentication forms, stores only browser-safe session state, sends authenticated requests, and reacts to authorization results.

The browser is not trusted. Hiding a button is a usability feature, not a security control.

#### Neon Auth

Neon Auth owns authentication concerns:

- Credential verification.
- Session creation.
- Session renewal.
- Logout/revocation.
- Identity-provider integration if configured.
- Stable authenticated user identity.

#### Express authentication middleware

The API middleware validates the request credential, resolves the authenticated user, and attaches a trusted identity to the request context.

#### Authorization policy layer

Authorization decides whether the authenticated identity may perform a specific action on a specific resource. It must be separate from token verification because a valid user is not automatically allowed to access every meeting.

#### Prisma and Neon PostgreSQL

The application database stores product data such as profiles, meetings, and participant records. It should not store raw passwords or duplicate authentication secrets.

#### Socket.IO

Socket.IO authenticates the connection and enforces room access. It manages temporary realtime state, not durable ownership.

---

## 5. Identity model

### 5.1 Single application identity

The stable ID issued by Neon Auth should be used as the application user identity.

The existing Prisma `User.id` field is a UUID. Before implementation, verify that the selected Neon Auth system produces UUID-compatible IDs. If it produces another stable format, the data model change must be planned explicitly rather than silently coercing values.

### 5.2 Application user versus auth user

The authentication system owns:

- Login credentials.
- Password hashes, if email/password is enabled.
- Sessions and refresh mechanisms.
- Identity-provider accounts.
- Account verification state.

The application `User` model owns:

- Display name.
- Username, if retained.
- Avatar URL.
- FaceTime-specific profile data.
- Relationships to meetings and participant records.

```mermaid
flowchart TD
    A[Neon Auth identity] --> B[Stable auth user ID]
    B --> C{Application User row exists?}
    C -- No --> D[Create application User row]
    C -- Yes --> E[Load application User row]
    D --> F[Use identity for authorization]
    E --> F
    F --> G[Access profile and meeting relationships]
```

### 5.3 User synchronization rule

After a successful authentication event, the backend should create or update the application `User` row using the verified identity.

Recommended behavior:

1. Verify the session/token.
2. Read the provider user ID.
3. Upsert `User` using that ID.
4. Apply only approved profile fields.
5. Return the application user.

The backend must not create a user row based solely on a user ID submitted by the browser.

---

## 6. Authentication flows

### 6.1 Sign-up flow

```mermaid
sequenceDiagram
    participant B as Browser
    participant AC as Neon Auth client
    participant AS as Neon Auth server
    participant API as Express API
    participant DB as Neon PostgreSQL

    B->>AC: Submit sign-up form
    AC->>AS: Create account request
    AS-->>AC: Session or verification-required result
    AC-->>B: Auth state update
    B->>API: Request application-user sync
    API->>AS: Verify session/token
    AS-->>API: Trusted auth user ID
    API->>DB: Upsert application User
    DB-->>API: User row
    API-->>B: Application profile
```

If email verification is required, the application must not treat an unverified account as fully active unless that is an explicit product decision.

### 6.2 Login flow

```mermaid
sequenceDiagram
    participant B as Browser
    participant AC as Neon Auth client
    participant AS as Neon Auth server
    participant API as Express API

    B->>AC: Submit login credentials
    AC->>AS: Authenticate
    AS-->>AC: Session/access credential
    AC-->>B: Authenticated state
    B->>API: GET /api/user/me
    API->>AS: Verify session/token
    AS-->>API: Auth user ID
    API-->>B: Current application user
```

### 6.3 Session restoration

When the browser reloads:

1. The auth client restores or checks the session.
2. The UI enters a loading state rather than assuming logged-out state.
3. The client requests `/api/user/me` after authentication is confirmed.
4. The server verifies the session again.
5. The UI renders the dashboard or login screen based on the response.

Never trust a locally cached user object without a valid session.

### 6.4 Logout flow

```mermaid
flowchart TD
    A[User selects logout] --> B[Close active Socket.IO connection]
    B --> C[Stop local media tracks]
    C --> D[Neon Auth logout/revoke session]
    D --> E[Clear client auth state]
    E --> F[Redirect to public landing page]
```

Closing the socket and media tracks before or during logout prevents a user from remaining visibly present in a meeting after their application session has ended.

### 6.5 Failed authentication

| Condition | Expected result |
|---|---|
| Missing credential | `401 Unauthorized` |
| Malformed credential | `401 Unauthorized` |
| Expired credential | `401 Unauthorized`; client may refresh/re-authenticate |
| Revoked session | `401 Unauthorized` |
| Auth provider unavailable | Controlled `503` or equivalent operational error |
| Valid user but missing application row | Synchronize or return a controlled server error |

---

## 7. Credential transport decision

### 7.1 Preferred browser strategy

Use the mechanism recommended by the selected Neon Auth integration. The two valid architectural patterns are:

#### Secure cookie session

- Auth server sets an `HttpOnly` cookie.
- Browser sends it automatically to the API when configured for the same site.
- JavaScript cannot directly read the session secret.
- Requires CSRF protection for state-changing requests.

#### Bearer token

- Browser receives a short-lived access token.
- Browser sends `Authorization: Bearer <token>`.
- API verifies the token.
- Token storage and XSS exposure must be handled carefully.

Do not invent a hybrid flow until the provider's documented behavior is understood.

### 7.2 Recommended initial decision

Prefer secure, `HttpOnly`, same-site cookies if the frontend and backend deployment model allows it. If the selected Neon Auth SDK is designed around bearer tokens, use its documented token lifecycle and avoid persisting long-lived tokens in localStorage.

### 7.3 CSRF and CORS

If cookies are used:

- Configure `SameSite` appropriately.
- Configure `Secure` in production.
- Use a deliberate CORS allowlist.
- Add CSRF protection for state-changing requests when cross-site cookies are possible.

If bearer tokens are used:

- Configure a strict CORS allowlist.
- Never allow arbitrary origins with credentials.
- Keep access tokens short-lived when possible.
- Use the provider's refresh mechanism rather than writing one manually.

---

## 8. Express authentication middleware plan

### 8.1 Request lifecycle

```mermaid
flowchart TD
    A[Incoming request] --> B[Read cookie or Authorization header]
    B --> C{Credential present?}
    C -- No --> D[401 Unauthorized]
    C -- Yes --> E[Verify with Neon Auth server/API]
    E -- Invalid/expired --> D
    E -- Valid --> F[Extract stable auth user ID]
    F --> G[Attach trusted identity to request context]
    G --> H[Route validation with Zod]
    H --> I[Authorization policy check]
    I -- Denied --> J[403 Forbidden]
    I -- Allowed --> K[Controller/service/repository]
```

### 8.2 Request context

The authenticated request context should contain only trusted identity data, for example:

```text
authUserId
authSessionId (if available and needed)
authClaims (only required claims)
applicationUser
```

Avoid copying the entire token payload into logs or request objects. Store only the fields necessary for authorization and auditing.

### 8.3 Middleware rules

- Authentication middleware should not decide meeting ownership by itself.
- It should not accept `userId` from query parameters as the caller.
- It should return consistent errors.
- It should avoid leaking whether a private account exists.
- It should be reusable by HTTP routes and Socket.IO handshake verification.

---

## 9. Authorization model

### 9.1 Authentication versus authorization

Authentication answers:

> Who is this caller?

Authorization answers:

> Is this authenticated caller allowed to perform this action on this resource?

A valid session proves identity. It does not grant access to every meeting.

### 9.2 V1 roles

Use the existing meeting participant roles initially:

- `HOST`
- `PARTICIPANT`

Do not introduce a global role system until the product requires administrators or moderators.

### 9.3 Resource authorization

```mermaid
flowchart TD
    A[Authenticated request] --> B[Load meeting by ID]
    B --> C{Meeting exists?}
    C -- No --> D[404 or privacy-safe not-found response]
    C -- Yes --> E[Load host/participant relationship]
    E --> F{Required permission?}
    F -- Host only and caller is host --> G[Allow]
    F -- Participant and caller is participant --> G
    F -- Join allowed by meeting policy --> G
    F -- No matching rule --> H[403 Forbidden]
    G --> I[Execute service operation]
```

### 9.4 Permission matrix

| Action | Unauthenticated | Authenticated non-member | Participant | Host |
|---|---:|---:|---:|---:|
| View public landing page | Yes | Yes | Yes | Yes |
| Create meeting | No | Yes | Yes | Yes |
| List own meetings | No | Yes | Yes | Yes |
| View private meeting | No | No, unless link policy allows | Yes | Yes |
| Join meeting | No | Policy-dependent | Yes | Yes |
| Start meeting | No | No | No | Yes |
| Leave meeting | No | No | Yes | Yes |
| End meeting | No | No | No | Yes |
| Cancel scheduled meeting | No | No | No | Yes |
| Edit profile | No | Self only | Self only | Self only |

### 9.5 Meeting access policy

The first implementation should choose one policy explicitly:

#### Option A — Membership-first

Only users with a `MeetingParticipant` row can join.

Advantages:

- Stronger access control.
- Easier auditing.
- Predictable participant list.

Tradeoff:

- The host must invite or add participants before they can join.

#### Option B — Authenticated link access

Any authenticated user with a valid meeting link may request access, and the backend creates a participant record on join.

Advantages:

- Simple Google Meet-style initial experience.
- Easy to share.

Tradeoff:

- A leaked link grants access unless additional controls are added.

For a student-friendly V1, authenticated link access with a participant record created during authorized join is a reasonable starting point. The host must still control whether a meeting is joinable.

---

## 10. HTTP authorization contract

### 10.1 User endpoints

| Method | Path | Authentication | Authorization |
|---|---|---|---|
| POST | `/api/user/sync` | Required | Sync only the verified caller |
| GET | `/api/user/me` | Required | Current user only |
| PATCH | `/api/user/me` | Required | Current user only |

### 10.2 Meeting endpoints

| Method | Path | Authentication | Authorization |
|---|---|---|---|
| POST | `/api/meetings` | Required | Caller becomes host |
| GET | `/api/meetings` | Required | Return only caller-owned or caller-participant meetings |
| GET | `/api/meetings/:meetingId` | Required | Host or authorized participant/access policy |
| POST | `/api/meetings/:meetingId/join` | Required | Meeting access policy |
| POST | `/api/meetings/:meetingId/start` | Required | Host only |
| POST | `/api/meetings/:meetingId/leave` | Required | Current participant only |
| POST | `/api/meetings/:meetingId/end` | Required | Host only |
| POST | `/api/meetings/:meetingId/cancel` | Required | Host only |

### 10.3 Anti-spoofing request rule

Bad pattern:

```json
{
  "hostId": "some-user-id"
}
```

The caller must not choose the host identity. The server should derive it:

```text
hostId = request.authUserId
```

Any client-provided host ID should be ignored or rejected, depending on the endpoint.

---

## 11. Socket.IO authorization

### 11.1 Handshake flow

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Socket.IO server
    participant A as Neon Auth verifier
    participant P as Authorization policy
    participant DB as Neon PostgreSQL
    participant R as Room manager

    B->>S: Connect with provider session/token
    S->>A: Verify credential
    A-->>S: Stable auth user ID
    B->>S: meeting:join(meetingId)
    S->>DB: Load meeting and membership
    S->>P: Check join permission
    alt Allowed
        S->>R: Add temporary socket membership
        S-->>B: meeting:joined
        S-->>B: participant:joined
    else Denied
        S-->>B: meeting:error
    end
```

### 11.2 Socket rules

- Authenticate during the handshake.
- Never accept a user ID as proof of identity.
- Validate every event payload.
- Check meeting access when joining a room.
- Re-check authorization for sensitive events such as ending a meeting or creating media resources.
- Remove temporary state on explicit leave, disconnect, timeout, and server cleanup.
- Do not assume that an HTTP authorization result remains valid forever.

### 11.3 Realtime event permissions

| Event | Allowed caller |
|---|---|
| `meeting:join` | Authorized host/participant/access-policy user |
| `meeting:leave` | Current socket's authenticated participant |
| `presence:heartbeat` | Current room member |
| `signal:*` | Authenticated member of the same room |
| `media:produce` | Authorized member with active room membership |
| `media:consume` | Authorized member with access to the producer's room |
| `meeting:end` | Host only |

---

## 12. Neon database and auth-data ownership

### 12.1 Recommended ownership split

```text
Neon Auth-managed data
├── Auth identities
├── Credentials or identity-provider links
├── Sessions
└── Auth verification metadata

Application Prisma-managed data
├── users
├── meetings
└── meeting_participants
```

The exact auth table names and ownership process must be confirmed before migrations are written.

### 12.2 Migration safety

- Do not manually edit auth-managed tables unless the auth tool explicitly requires it.
- Do not add a Prisma foreign key to an auth-managed schema without verifying migration and shadow-database behavior.
- Prefer using the stable auth user ID in application-owned `users.id`.
- If the auth provider and application tables share Neon, document which migration tool owns each table.
- Test migrations on a Neon development branch before production.
- Decide whether existing Supabase users/data are being migrated or discarded.

### 12.3 Data migration options

#### Fresh V1 database

Use when the project contains only development data.

1. Create a Neon database/branch.
2. Apply the application schema.
3. Configure the auth integration.
4. Create new test users.
5. Verify user IDs and meeting ownership.

#### Retained data migration

Use when existing users or meetings must be preserved.

1. Export application-owned Supabase data.
2. Decide how old auth identities map to new auth identities.
3. Create/import auth accounts through the approved provider process.
4. Transform IDs only if required.
5. Import users, meetings, and participant records.
6. Verify foreign keys and ownership.
7. Run application-level integrity checks.

Do not copy passwords or private auth secrets manually between providers.

---

## 13. Environment and secret plan

### 13.1 Server-only variables

Names should be finalized with the selected Neon Auth integration, but the server will likely need values equivalent to:

```text
DATABASE_URL=server-only Neon pooled connection string
DIRECT_DATABASE_URL=server-only Neon direct connection string, if migrations require it
AUTH_SERVER_URL=server-only auth verification endpoint, if required
AUTH_SECRET=server-only provider secret, if required
SERVER_PORT=server port
```

Do not copy these values into the frontend environment file.

### 13.2 Browser-safe variables

Only publish values explicitly documented as safe by the chosen auth/database integration. A browser-safe project identifier is not the same thing as a database password or server secret.

### 13.3 Secret handling rules

- Never commit `.env` files containing real secrets.
- Never log access tokens, cookies, passwords, or database URLs.
- Redact authorization headers from request logs.
- Use separate development and production credentials.
- Rotate credentials if they are exposed.
- Use deployment-platform secret storage in production.

---

## 14. Error and response behavior

### 14.1 Recommended status codes

| Condition | Status |
|---|---:|
| Missing/invalid session | `401` |
| Valid user without permission | `403` |
| Meeting does not exist | `404` |
| Invalid request body or ID | `400` |
| Conflict with lifecycle/state rule | `409` |
| Auth/provider/database unavailable | `5xx` controlled error |

### 14.2 Privacy-safe errors

For private meetings, consider returning a consistent not-found response instead of revealing that a meeting exists but the caller is unauthorized. The final decision depends on the meeting access model.

### 14.3 Error flow

```mermaid
flowchart TD
    A[Request] --> B{Authenticated?}
    B -- No --> C[401]
    B -- Yes --> D{Input valid?}
    D -- No --> E[400]
    D -- Yes --> F{Authorized?}
    F -- No --> G[403 or privacy-safe 404]
    F -- Yes --> H{Business state valid?}
    H -- No --> I[409]
    H -- Yes --> J[Execute operation]
    J --> K{Unexpected failure?}
    K -- Yes --> L[Centralized error handler]
    K -- No --> M[Success response]
```

---

## 15. Implementation phases

### Phase 0 — Confirm Neon Auth architecture

**Build:** No code. Confirm the exact Neon Auth/Better Auth integration, supported session mechanism, user ID type, auth table ownership, and required providers.

**Reason:** Authentication APIs differ. Coding before this decision can create a large rewrite.

**Completion criterion:** The chosen auth product/library, session transport, user ID format, and migration ownership are documented.

### Phase 1 — Neon database foundation

**Build:** Neon development database/branch, server-only connection configuration, Prisma connectivity, and migration verification.

**Reason:** The application must have a known database target before identity synchronization.

**Completion criterion:** Prisma can connect and the existing application schema can be applied or verified against Neon.

**Learning:** PostgreSQL environments, connection strings, pooled versus direct connections, migrations.

### Phase 2 — Auth client and session flow

**Build:** Browser auth client, signup/login/logout, session restoration, and auth error states.

**Reason:** The frontend needs a real session before protected API calls exist.

**Completion criterion:** A user can create/log into an account and restore or end the session safely.

**Learning:** Authentication sessions and browser security.

### Phase 3 — Backend verification middleware

**Build:** Express middleware that verifies Neon Auth sessions/tokens and attaches trusted identity context.

**Reason:** The backend cannot authorize users based on browser state alone.

**Completion criterion:** Protected routes reject missing/invalid credentials and expose only verified identity data to services.

**Learning:** Middleware, token verification, trust boundaries.

### Phase 4 — Application-user synchronization

**Build:** `/api/user/sync`, `/api/user/me`, and safe profile updates.

**Reason:** Auth identity must connect to the existing Prisma `User` model.

**Completion criterion:** Each authenticated provider identity maps to one application user row without copying credentials.

**Learning:** Upserts, ownership, relational identity.

### Phase 5 — Meeting authorization

**Build:** Meeting creation, listing, access checks, host-only lifecycle actions, participant join/leave persistence.

**Reason:** Authentication is only useful when resource permissions are enforced.

**Completion criterion:** Users cannot read or modify meetings outside their allowed role.

**Learning:** RBAC-like resource authorization and service-layer rules.

### Phase 6 — Socket.IO authentication and room authorization

**Build:** Authenticated Socket.IO handshake, room membership checks, presence cleanup, and event authorization.

**Reason:** Realtime connections are a separate security boundary from HTTP.

**Completion criterion:** Only authorized users can join rooms, and disconnects remove temporary state.

**Learning:** WebSocket security and ephemeral state.

### Phase 7 — Media authorization

**Build:** Permission checks before creating WebRTC or mediasoup resources, participant limits, and cleanup.

**Reason:** Media resources consume server/browser capacity and must not be freely allocated.

**Completion criterion:** Authorized participants can publish/consume media, while unauthorized users cannot create transports or consume streams.

**Learning:** Media resource security and lifecycle management.

### Phase 8 — Security verification

**Build:** Focused tests and manual checks for auth, authorization, session expiry, role boundaries, and disconnect behavior.

**Reason:** Security behavior must be repeatable, not inferred from a successful happy path.

**Completion criterion:** Critical security rules are tested and documented.

**Learning:** Threat modeling, negative testing, regression prevention.

---

## 16. Verification checklist

### Authentication

- [ ] User can sign up using the approved auth method.
- [ ] User can log in.
- [ ] User can log out.
- [ ] Session restoration works after refresh.
- [ ] Expired sessions are rejected.
- [ ] Revoked sessions are rejected.
- [ ] Passwords/secrets are not stored in the application `users` table.

### HTTP authorization

- [ ] Missing credential returns `401`.
- [ ] Invalid credential returns `401`.
- [ ] Valid user can access `/api/user/me`.
- [ ] User cannot edit another user’s profile.
- [ ] Meeting creation derives host ID from verified identity.
- [ ] Non-host cannot end or cancel a meeting.
- [ ] User cannot access unauthorized meeting data.
- [ ] Invalid IDs and payloads return controlled `400` errors.

### Socket.IO authorization

- [ ] Socket handshake requires a valid credential.
- [ ] Invalid socket credentials are rejected.
- [ ] Unauthorized users cannot join a room.
- [ ] Socket event payloads are validated.
- [ ] Disconnection removes temporary membership.
- [ ] Room membership does not grant host privileges.

### Neon and migrations

- [ ] Application database connection points to Neon.
- [ ] Database secrets are server-only.
- [ ] Prisma migrations work against a Neon development branch.
- [ ] Auth-managed tables are not accidentally modified by application migrations.
- [ ] User ID type is compatible with `User.id`.
- [ ] Data migration decision is documented.

---

## 17. Risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Neon Auth API is assumed without verification | Implementation rewrite | Confirm exact SDK, session, and server-verification APIs first |
| Auth provider user ID is not UUID-compatible | Prisma model mismatch | Verify ID format before coding; plan a controlled schema change if needed |
| Auth-managed tables and Prisma migrations conflict | Migration failure or data loss | Define migration ownership explicitly |
| Browser trusts cached auth state | Unauthorized UI assumptions | Backend verifies every protected request |
| Client sends a forged host/user ID | Ownership spoofing | Derive identity from verified request context |
| Cookie configuration is unsafe | CSRF/session theft risk | Use secure cookie attributes, CORS allowlist, and CSRF protection |
| Bearer token is stored unsafely | XSS token theft | Follow provider token guidance; avoid long-lived localStorage tokens |
| Socket remains connected after logout | Stale presence/media | Close socket and media on logout; validate socket credentials |
| Old Supabase data is migrated incorrectly | Lost ownership/history | Decide fresh versus retained data before cutover and verify records |
| Media resources are allocated without authorization | Resource abuse | Authorize before transport/producer creation and enforce limits |

---

## 18. Immediate next task

The single next task for this authentication plan is:

> **Confirm the exact Neon Auth integration and document its session, user-ID, and migration behavior before writing authentication code.**

The task is complete when the project has clear answers for:

1. Which Neon Auth/Better Auth package and version are being used?
2. How does the browser authenticate?
3. Does the server verify cookies, JWTs, or both?
4. What stable user ID is returned?
5. Is that ID compatible with the current Prisma `User.id` UUID field?
6. Which tables are managed by the auth system?
7. Which tool owns migrations for those tables?
8. Are existing Supabase users/data being migrated or discarded?
9. Which development and production environment variables are required?

No authentication implementation should begin until these answers are recorded and approved.

---

## 19. Maintenance rules

- Update this document when the auth provider or session strategy changes.
- Record all changes to identity mapping before modifying the Prisma schema.
- Never document a security behavior as complete without testing both success and failure paths.
- Keep auth credentials separate from application profile data.
- Keep authorization decisions in backend services/policies, not only in React components.
- Reuse the same identity-verification logic for HTTP and Socket.IO where technically safe.
- Update the project work log after each authentication milestone.
