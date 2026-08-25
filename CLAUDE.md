# NeedaFavor

TypeScript/Express REST API plus a static SPA for a favor-exchange app: users
trade favors, track them on a ledger, message each other, and rate outcomes.

This repo is also the **git-tracked, personal half** of a two-folder setup. See
`.claude/rules/privacy.md` for what must never be committed here.

## Commands

```bash
npm run dev     # ts-node-dev, watch mode
npm run build   # tsc -> dist/
npm start       # node dist/server.js
npm run seed    # seed the database
npm run lint    # placeholder, currently echoes "lint ok"
```

Run `npm run build` before claiming a change compiles — `strict` is on and
`lint` does not typecheck.

## Layout

- `src/server.ts` — entry point. Creates the schema, attaches WebSockets, listens on `PORT` (default 3001).
- `src/app.ts` — Express app, middleware, route mounting, SPA fallback.
- `src/routes/` — one router per resource, mounted at `/api/<name>`:
  auth, users, favors, connections, messages, ratings, ledger, skills.
- `src/db/` — `schema.ts` (DDL), `index.ts` (libsql client), `seed.ts`.
- `src/middleware/` — `auth.ts` (JWT), `validate.ts` (zod).
- `src/ws.ts` — WebSocket server at `/ws?token=<jwt>`.
- `public/index.html` — the entire SPA, single file.

## Conventions

- Validate every request body with zod via `middleware/validate.ts`. Do not
  hand-roll validation in a route.
- Auth goes through `middleware/auth.ts`. Never read or verify the JWT inline.
- API errors are `{ "error": "message" }`. Keep that shape — the SPA depends on it.
- Routes live under `/api/`; anything else falls through to the SPA. A new
  non-API top-level path will be swallowed by that fallback.
- `rootDir` is `./src`, so runtime code must stay under `src/`. Adding a
  top-level project folder does not break the build, but importing from it does.

## Gotchas

- `helmet` runs with `contentSecurityPolicy: false` because the SPA uses inline
  scripts and styles. Re-enabling CSP breaks the frontend unless the inline code
  moves out first.
- `cors` is wide open (`origin: '*'`) — demo posture, not production.
- `JWT_SECRET` in `config/.env.example` is a placeholder. Never commit a real one.
- The database is a libsql file at `DB_PATH`; `data/` and `*.db` are gitignored.
