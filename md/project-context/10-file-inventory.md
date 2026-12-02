# File Inventory

This inventory records the repository files inspected for the initial context pass. Generated dependency directories were excluded because they are not present in the tracked project inventory.

## Root

- `package.json`
- `pnpm-lock.yaml`
- `.gitignore`

## App package

- `app/package.json`

## Server

- `app/server/package.json`
- `app/server/pnpm-lock.yaml`
- `app/server/skills-lock.json`
- `app/server/tsconfig.json`
- `app/server/tsconfig.tsbuildinfo`
- `app/server/prisma/schema.prisma`
- `app/server/prisma/seed.ts`
- `app/server/prisma7.config.ts`
- `app/server/prisma/migrations/migration_lock.toml`
- All five SQL migration files under `app/server/prisma/migrations/`
- `app/server/src/app.ts`
- `app/server/src/infrastructure/database/prisma.ts`
- `app/server/src/managers/RoomManager.ts`
- `app/server/src/managers/UserManager.ts`
- All meeting module files under `app/server/src/modules/meetings/`
- All user module files under `app/server/src/modules/user/`
- `app/server/src/util/script/WrapAsync.ts`

## Web

- `app/web/package.json`
- `app/web/pnpm-lock.yaml`
- `app/web/README.md`
- `app/web/eslint.config.js`
- `app/web/index.html`
- `app/web/vite.config.ts`
- `app/web/tailwind.config.js`
- `app/web/tsconfig.json`
- `app/web/tsconfig.app.json`
- `app/web/tsconfig.node.json`
- `app/web/src/App.tsx`
- `app/web/src/App.css`
- `app/web/src/index.css`
- `app/web/src/main.tsx`
- `app/web/src/style.css`
- `app/web/src/landings/Footer.tsx`
- `app/web/src/landings/Navbar.tsx`
- All files under `app/web/src/landings/home/`
- `app/web/public/favicon.svg`
- `app/web/public/icons.svg`
- `app/web/src/assets/hero.png`
- `app/web/src/assets/react.svg`
- `app/web/src/assets/vite.svg`

## Exclusions and limits

Binary image content was inventoried by path and metadata rather than represented in this Markdown. Dependency installation directories were not present in the file listing. No secrets were opened or copied into this documentation.
