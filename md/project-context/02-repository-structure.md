# Repository Structure

```text
.
├── package.json                 # Root package metadata and postinstall hook
├── pnpm-lock.yaml               # Root lockfile
├── app/
│   ├── package.json             # App-level placeholder package
│   ├── server/                  # Express + Prisma backend
│   │   ├── package.json
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   ├── seed.ts
│   │   │   └── migrations/
│   │   └── src/
│   │       ├── app.ts
│   │       ├── infrastructure/database/prisma.ts
│   │       ├── managers/
│   │       ├── modules/meetings/
│   │       ├── modules/user/
│   │       └── util/script/WrapAsync.ts
│   └── web/                     # React + Vite frontend
│       ├── package.json
│       ├── public/
│       └── src/
│           ├── App.tsx
│           ├── main.tsx
│           ├── landings/
│           ├── assets/
│           └── styles/config
└── md/project-context/          # Maintainer documentation and work memory
```

## Backend organization

The server is organized by infrastructure, managers, and feature modules. Meetings have a controller/repository/service/schema/types split. Users currently have only empty controller methods and routes. `RoomManager.ts` is empty and `UserManager.ts` is a placeholder for future Socket.IO room membership behavior.

## Frontend organization

The web client is currently organized around a single `Home` landing page. `Home` composes a navbar, hero, feature grid, and footer. The application entrypoint renders `App` inside React Strict Mode. There are no meeting-room, authentication, or application-state modules yet.

## Generated or machine-managed files

- `app/server/src/generated/prisma/` is referenced by source code but is not present in the tracked file inventory; it is expected to be produced by Prisma generation.
- Lockfiles and `app/server/tsconfig.tsbuildinfo` are generated/build metadata and should not be manually edited unless the package/tool workflow requires it.
- SVG and PNG assets are part of the frontend's static resources.
