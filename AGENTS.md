# AGENTS

Personal portfolio (portfolio.bobellobo.com), rewritten from Vue 3 to [Effect](https://effect.website) v4 and `effect/ui`.
Server-rendered and hydrated, content in SQLite edited from an admin dashboard, self-hosted on a VPS
(Docker behind Caddy). Bilingual: every public URL starts with its locale (`/en`, `/fr`).

Progress, decisions and what's next: [ROADMAP.md](ROADMAP.md). Update it when a phase or item is done.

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
and `host/main.ts` serves the static files and passes everything else to the server entry. A second
build (`vite.host.config.ts`) bundles the host, the server entry and every JS dependency into
`dist/host/main.js`; only `sharp` (native) stays in `node_modules`, so the image ships no other package.

Layout follows the effect/ui project-structure guide
(`repos/effect/ai-docs/src/90_ui/02_composition/70_project-structure.ts`):

- `src/domain/`: Schemas, the `HttpApi`, pure helpers (`UiText.ts`: interface strings and date/language
  formatting). Imports only `domain/` and packages. No I/O.
- `src/content/`: the content slice: `ContentSource` (data gateway) and the `GetContent` query.
  Server provides `ContentSource` from SQLite, the browser from the HTTP API: same components both sides.
  The browser side is a plain `fetch` + Schema decode (`layerFetch`): public code never imports
  `ContentApi`/`AdminApi` (`effect/http-api` would add ≈ 50 KB); only the server and the admin chunk do.
- `src/components/`: components and view functions that use no slice: design-system primitives,
  `SiteHeader`, `SiteFooter`, status screens, and the home `sections/`.
- `src/pages/`: one file per route, folders mirror the URL (`pages/projects/ProjectPage.ts`).
- `src/App.ts`, `src/routes.ts`, entries: the root. Routes are a typed `Route.union`, locale first.
- `src/admin/`: the admin, loaded with `Component.lazy` from `App.ts` (its own chunk; never import
  `#admin/AdminApp` statically) and browser-only (`Component.provide(..., { server: false })`).
  `AdminApp` owns the only copy of the draft; editors are view functions with an `onChange`.
- `src/server/`: server-only code (SQLite, stores, migrations, API handlers, admin auth, `publishContent`).
- `host/main.ts`: production HTTP host. `deploy/`: compose file, Caddy example,
  `update.sh` (cron on the VPS deploys new images), VPS guide.

Imports: inside a top-level folder, relative with `.ts`; across folders, the `#` alias without
extension (`#domain/Content`, `#components/Icon`, `#routes`), declared in `package.json` `imports`.
Arrows point one way: domain ← content ← components ← pages ← App/entries; server imports domain and content.

Only `queries` run during server rendering; Commands and Subscriptions wait for the browser.
Data a page needs in its first HTML must come from a component query. `GetContent` is provided once,
on `App`; pages read it through their own `queries` entry with `{ locale }` (one shared cache entry
per locale). It holds only that locale's text (`forLocale`: the other locale is emptied), so a view
must never read another locale's value. `App` declares `Router.prefetch` for every public route and
waits (`awaitPrefetch`) before switching route, so the next page's content is cached when it mounts.

Rendering rules:

- Read props in `view` with `h.props`; don't copy props into the Model.
- Output must be identical on server and browser (hydration): no `Date.now`, `Math.random`, `Intl`
  date formatting or theme-dependent markup in views. Theme-dependent UI is done in CSS
  (`in-data-[theme=light]:`), dates with `formatMonth`.
- Status screens set `data-http-status`; `entry.server.ts` turns it into the HTTP status (404, 503).

## Design system

- **Look**: editorial, not terminal. Black and white, full-width rows separated by rules (no cards,
  shadows or gradients, radius 0–2px), Geist for titles and interface, Newsreader (serif) for reading
  text, Geist Mono only for small metadata. One accent, acid green in dark and international orange in light, used
  rarely: availability dot, focus, link hover. Dark is hybrid A of the redesign, light is C's palette.
- **Tokens** live only in `src/theme.css` (colors, fonts, radii, light overrides). Components
  use semantic Tailwind names (`bg-surface`, `text-muted`, `border-border`, `border-fg`, `font-serif`...),
  never raw colors or hex values. Major rules are `border-fg`, minor ones `border-border`.
  Custom utilities: `headline` (huge uppercase display type), `reading` (the serif).
- **Theme**: dark default; the inline script in `index.html` sets `data-theme` on `<html>` before
  paint (saved `localStorage.theme`, else system preference). `data-theme="light"` on any element
  scopes the light theme to it.
- **Primitives** (`src/components/primitives.ts`): view functions returning builders: `Container`,
  `SectionHeading`, `ColumnLabels`, `Meta`, `Label`, `Tag`, `TagList`, `Kbd`, `StatusDot`, `ButtonLink`,
  `IconLink`, `TextLink`, `ExternalAware`; class strings `rule`, `hairline`, `textLinkClasses`,
  `buttonClasses`. External links get `target=_blank rel=noopener noreferrer` automatically.
- **Icons** (`src/components/Icon.ts`): bundled Lucide subset, inline SVG. Add one by importing it from
  `lucide` and listing it in `icons`. No brand icons (Lucide removed them); unknown names render a
  placeholder.
- **Markdown** (`src/components/Prose.ts`): renders a parsed `Markdown.Document` in the serif (`size`,
  `tone`, `lead` options). Parse on the server so the parser never ships to the browser. Internal links
  (`/path`) are printed under the current locale.
- **Workbench**: `src/components/DesignSystem.ts` shows every token and primitive; open
  `/__workbench/DesignSystem/dark` (or `/light`) during `pnpm dev`. Add `*.cases.ts` for new components.
- **Favicon**: a "T." mark drawn in `scripts/favicons.ts` (theme colors in hex); `pnpm favicons` regenerates
  `src/assets/favicon.svg`, `src/assets/apple-touch-icon.png` and `public/favicon.ico`.
- Tailwind scans only `src/` and `index.html` (`src/styles.css`); never let it scan `repos/`.

## Motion and interactions

- **CSS first** (`src/motion.css`): `reveal` (scroll-driven, on view), `enter` (load entrance,
  stagger with `style="--i: n"`), `scroll-progress`, `expand` (smooth `<details>`). Quiet on purpose:
  fades and small rises, no blur, glow or typing. All are progressive enhancement and disabled under
  `prefers-reduced-motion`. Prefer them over JS: they can't break hydration.
- **Page transitions**: `App` calls `.viewTransition(types)` on route changes (`transitionOf`:
  `forward` into detail pages, `back` home). Shared elements morph when both pages give them the same
  `view-transition-name` (project covers and titles: `cover-<slug>`, `title-<slug>`). Names must be
  unique on screen.
- **Browser effects** (`src/components/browser.ts`): Commands (`ToggleTheme`, `CopyText`,
  `ClickElement`, `ScrollIntoView`) and Mounts (`PlaceScroll`, `TrackSections`). Mounts and Commands
  never run on the server.
- **Mobile menu** (`MobileMenu.ts`): a sheet below the `md` breakpoint; `SiteHeader` opens it, or the palette, never both.
- **Command palette** (`CommandPalette.ts`, Ctrl/⌘ K): items are built in
  `App.paletteItems` from the content. Entries are `<a>`; Enter clicks the highlighted one so the
  Router handles navigation.
- Dialogs use native `<dialog>` with `.modal(true)`, mounted only while open.
- The Router scrolls _after_ a view transition, so pages mount with `PlaceScroll` (the
  position saved for that history entry, the `#hash` target, or the top) to be in place when the browser captures them; otherwise shared elements morph
  to off-screen positions and the page jumps afterwards.
- Debug transitions in the browser by slowing them (inject `::view-transition-group(*){animation-duration:4s!important}`)
  and reading `document.getAnimations()`: screenshots are blocked while a transition runs.

## Content model

All editable content is one `SiteContent` document (`src/domain/Content.ts`): settings, profile, the
ordered home `sections` (a tagged union: Hero, Experience, Projects, Skills, Markdown), and the
experiences, projects, skill groups and pages collections. Visitor-facing text is `Localized`
(`{ en, fr }`); long text is Markdown. Images are referenced by `MediaId`.

- **Draft / publish**: `ContentStore` keeps one draft (optimistic `revision`) and immutable releases.
  `publish` snapshots the draft; the public site reads the latest release (cached in memory).
  Rollback = `restore(releaseId)` then `publish`.
- **Changing the model**: stored drafts and releases are decoded with the current Schema. A breaking
  change (renamed or required field) needs a data migration in `src/server/migrations/` that rewrites
  the JSON in `draft` and `releases`, or a Schema default for the new field.
  "Unpublished changes" compares draft and release re-encoded through the current model, so a
  new field with a default doesn't count as a change.
- **Project categories**: `projectCategories` (id + localized name, ordered) and `categories` (ids)
  on each project, which can be in several. The home's filter bar offers the used ones and a search;
  its state is the Home route's search (`?category=`, `?q=`, `?projects=all`), read and written by
  `HomePage` with `Router.patchSearch`.
- **Media**: `MediaStore` converts uploads to WebP (max 1920px), names them by content hash, stores
  them in `MEDIA_DIR` (default `data/media`), and serves them at `/media/<id>.webp`.
- **Social cards**: `src/domain/SocialCard.ts` says what each page's `og:image` shows,
  `src/server/SocialCards.ts` draws it. Text needs the TTF files in `src/server/fonts/` (inlined in the
  bundle): the Docker image has no fonts, and `sharp` silently ignores woff/woff2. Use static instances
  (Geist ExtraBold, Newsreader 36pt Regular), not variable fonts, so the weight is the one you asked for.
- **Legacy import**: `pnpm content:import ../resume/content --publish` (read-only on the old repo).

## Admin

- `/admin` routes are part of `AppRoute`; `App` renders them without the site chrome and with `noindex`.
- Auth: `ADMIN_PASSWORD_HASH` (make it with `pnpm admin:hash`; single-quote it in `.env`, the hash
  contains `$`). `vite.config.ts` loads `.env` with Node's loader because Vite's expands `$`.
- The admin's working copy uses `Editing.SiteContent` (same types, no format rules), so a slug can be
  invalid while typed; `problemsOf` checks the real `SiteContent` before every save.
- Preview (`src/admin/PreviewPane.ts`) re-provides `GetContent` with `Layer.fresh` and its own
  `Query.layer()`: a provide reuses what an ancestor built from the same Layer value, so without
  `fresh` the public instance (and its cache) would be used.
- Media referenced by any release can't be deleted (`MediaInUse`), so every release stays restorable.
- CV: settings in `content.cv`; the sheet (`src/admin/CvSheet.ts`) is sized in mm/pt and forced
  light; `src/print.css` prints only `[data-cv-sheet]`. Uploaded PDFs live in `DocumentStore`;
  links to `/cv/<locale>` carry `download` so the Router leaves them to the server.
- `AdminApi` (`src/domain/AdminApi.ts`) is separate from `ContentApi` so its schemas stay out of the
  public bundle. Its `admin` group is behind the `AdminAuth` cookie middleware.

## Database

SQLite via `@effect/sql-sqlite-node` (`node:sqlite`, Node 24+). Migrations live in
`src/server/migrations/` and are registered in its `index.ts`; append new ones, never edit applied ones.
`DATABASE_PATH` (default `data/portfolio.db`, gitignored) selects the file.

## Gotchas

- `HttpRouter` route handlers only receive request-scoped services. Resolve app services (stores,
  sources) when the route Layer is built (`Layer.unwrap` / `HttpApiBuilder.group`'s generator) and
  close over them; `Layer.provide` on a route layer does not reach the handler at request time.
- The dev server disables request logging; reproduce server errors in a test instead.

## Commands

Node 24 is pinned for pnpm with `devEngines.runtime` (and for Volta users in `volta`).

| Command              | What it does                                                     |
| -------------------- | ---------------------------------------------------------------- |
| `pnpm dev`           | Vite dev server with server rendering and the DevTools overlay   |
| `pnpm check`         | Type check with TypeScript 7 + Effect language service           |
| `pnpm lint`          | oxlint (Effect preset) + dprint format check                     |
| `pnpm lint:fix`      | Auto-fix lint issues and format                                  |
| `pnpm test:run`      | Run the Vitest suite once                                        |
| `pnpm verify`        | check + lint + tests: run this before reporting work as done     |
| `pnpm build`         | Type check, then build `dist/client`, `dist/server`, `dist/host` |
| `pnpm start`         | Run the bundled production host (`PORT`, `DATABASE_PATH`)        |
| `pnpm preview`       | `build` then `start`                                             |
| `pnpm admin:hash`    | Hash an admin password for `ADMIN_PASSWORD_HASH`                 |
| `pnpm vendor:update` | `git subtree pull` every vendored repo                           |

## Rules

1. Keep changes scoped to the request; prefer small targeted edits.
2. Components follow the effect/ui shape: Schemas for props/model/messages, pure `init`/`update`/`view`,
   side effects in `Command.Service`s. Messages are past-tense facts (`ClickedX`, `SucceededY`).
3. Use `Schema` for validation of untrusted data (request bodies, stored JSON), never hand-written predicates.
4. Pin `effect` and `@effect/*` to exact versions; upgrade deliberately (effect/ui is experimental).
5. Run `pnpm verify` for non-trivial edits and report the result.
