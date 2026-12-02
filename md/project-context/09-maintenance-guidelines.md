# Maintenance Guidelines

## Before changing code

- Read the relevant feature module and its schema/model together.
- Check the migration history before changing a persisted field.
- Confirm whether a behavior is implemented, placeholder, or marketing-only.
- Preserve unrelated user changes and keep feature work narrowly scoped.

## Backend conventions

- Validate all external input with Zod at the controller boundary.
- Await repository calls before forming responses.
- Keep lifecycle rules in the service layer, not in route handlers.
- Use explicit HTTP verbs and unambiguous route paths.
- Add one centralized error middleware and ensure async failures reach it.
- Keep authentication-derived user IDs server-trusted; do not accept host identity blindly from request bodies.

## Database conventions

- Use Prisma migrations for schema changes.
- Keep camelCase TypeScript fields mapped to snake_case database columns.
- Preserve UUID compatibility with Supabase Auth before altering user identity fields.
- Add indexes only for demonstrated query paths and document them when they support a key feature.

## Frontend conventions

- Keep marketing copy separate from feature behavior and acceptance criteria.
- Centralize API and auth clients once integration begins.
- Give buttons real handlers or mark them as intentionally nonfunctional during design-only stages.
- Prefer reusable components for meeting UI instead of expanding the landing page component directly.

## Documentation conventions

- Update `08-current-state-and-known-issues.md` when implementation status changes.
- Add a dated entry to `11-work-log.md` for meaningful agent or developer work.
- Update `10-file-inventory.md` when files are added or removed.
- Record decisions and tradeoffs in the closest relevant document rather than relying on chat history.
