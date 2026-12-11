# AGENTS

Personal portfolio (bobellobo.com), rewritten from Vue 3 to [Effect](https://effect.website) v4 and `effect/ui`.
Server-rendered and hydrated, content in SQLite edited from an admin dashboard, self-hosted on a VPS
(Docker behind Caddy). Bilingual: every public URL starts with its locale (`/en`, `/fr`).

## Before writing Effect code

1. Read `repos/effect/LLMS.md` (general Effect v4 guide) before writing any Effect code.
2. For UI work, read `repos/effect/ai-docs/src/90_ui/index.md` and the relevant chapter under
   `repos/effect/ai-docs/src/90_ui/` (basics, composition, routing, forms, testing, kit...).
3. Look for a working example in `repos/effect/examples/ui/` before inventing a pattern.
   `examples/ui/counter` is the shape this project started from.
4. When an API is unclear, read its source and tests under `repos/effect/packages/effect/src/ui/`
   and `repos/effect/packages/effect/test/ui/`. Do not guess APIs or use web search results first.

`effect/ui` is experimental: APIs move between minor versions. The vendored copy can be ahead of the
installed `effect` version; if they disagree, the installed version's types in `node_modules/effect` win.

## Vendored Repositories

This project vendors external repositories under `repos/` with `git subtree` (see `scripts/vendor.json`).

- Use vendored repositories as read-only reference material when working with related libraries.
- Prefer examples and patterns from the vendored source over generated guesses or web search results.
- Do not edit files under `repos/` unless explicitly asked.
- Do not import from `repos/`: application code imports from normal package dependencies.
- Update with `pnpm vendor:update` (needs a clean working tree), never by editing files.

When writing Effect code, inspect `repos/effect/` for examples of idiomatic usage, tests, module
structure, and API design. Treat it as the source of truth for Effect patterns.

## Architecture

One Node process serves everything. In dev, Vite runs `src/entry.server.ts` per request
(`HtmlServerVite` plugin). In production, `vite build` emits `dist/client` and `dist/server/index.js`,
and `host/main.ts` serves the static files and passes everything else to the server entry.

- `src/domain/`: Schemas and the `HttpApi` definition, shared by server and browser. No I/O.
- `src/content/`: `ContentSource` (the data gateway) and the `Query.Service`s components use.
  Server provides `ContentSource` from SQLite, the browser from the HTTP API: same components both sides.
- `src/pages/`, `src/App.ts`, `src/routes.ts`: UI. Routes are a typed `Route.union`, locale in the path.
- `src/server/`: server-only code (SQLite, migrations, API handlers). Never imported by browser code.
- `src/entry.server.ts` / `src/entry.client.ts`: provide platform Layers only.
- `src/theme.css`: design tokens. Restyle here; components use semantic Tailwind colors
  (`bg`, `surface`, `border`, `fg`, `muted`, `accent`, `danger`), never raw colors.
- `host/main.ts`: production HTTP host. `deploy/`: compose file, Caddy example, VPS guide.
- `*.cases.ts`: DevTools workbench cases at `/__workbench/`. `*.test.ts`: Vitest (`@effect/vitest`).

Only `queries` run during server rendering; Commands and Subscriptions wait for the browser.
Data a page needs in its first HTML must come from a component query.

## Database

SQLite via `@effect/sql-sqlite-node` (`node:sqlite`, Node 24+). Migrations live in
`src/server/migrations/` and are registered in its `index.ts`; append new ones, never edit applied ones.
`DATABASE_PATH` (default `data/portfolio.db`, gitignored) selects the file.

## Commands

Node 24 is pinned for pnpm with `devEngines.runtime` (and for Volta users in `volta`).

| Command              | What it does                                                   |
| -------------------- | -------------------------------------------------------------- |
| `pnpm dev`           | Vite dev server with server rendering and the DevTools overlay |
| `pnpm check`         | Type check with TypeScript 7 + Effect language service         |
| `pnpm lint`          | oxlint (Effect preset) + dprint format check                   |
| `pnpm lint:fix`      | Auto-fix lint issues and format                                |
| `pnpm test:run`      | Run the Vitest suite once                                      |
| `pnpm verify`        | check + lint + tests: run this before reporting work as done   |
| `pnpm build`         | Type check, then build `dist/client` and `dist/server`         |
| `pnpm start`         | Run the production host (`PORT`, `DATABASE_PATH`)              |
| `pnpm preview`       | `build` then `start`                                           |
| `pnpm vendor:update` | `git subtree pull` every vendored repo                         |

## Rules

1. Keep changes scoped to the request; prefer small targeted edits.
2. Components follow the effect/ui shape: Schemas for props/model/messages, pure `init`/`update`/`view`,
   side effects in `Command.Service`s. Messages are past-tense facts (`ClickedX`, `SucceededY`).
3. Use `Schema` for validation of untrusted data (request bodies, stored JSON), never hand-written predicates.
4. Pin `effect` and `@effect/*` to exact versions; upgrade deliberately (effect/ui is experimental).
5. Run `pnpm verify` for non-trivial edits and report the result.
