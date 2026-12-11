# Roadmap

Rewrite of the Vue 3 portfolio (`../resume`, live at bobellobo.github.io/resume) onto Effect v4 and
`effect/ui`: server-rendered, content edited from an admin, self-hosted on a VPS at bobellobo.com.
Architecture and conventions: [AGENTS.md](AGENTS.md).

## Decisions

- Full visual refresh: minimal, terminal / bento look (in the spirit of effect.website). Warm amber
  accent. All tokens in `src/theme.css`, motion in `src/motion.css`.
- Content in SQLite, edited from an admin dashboard, **draft → publish** (immutable releases).
- Admin login: **single password**, secure session cookie.
- Locale in the URL: `/en/...`, `/fr/...`.
- Hosting: the VPS (Docker + existing Caddy), domain **bobellobo.com**. No GitHub Pages.
- Icons: bundled Lucide SVG, no brand icons.
- No "available as a template" notice.
- Experience section: **git graph + journey** layout.

## Phases

### ✅ 0. Foundations

SSR + hydration (`HtmlServerVite`), typed API, SQLite with migrations, production host
(`host/main.ts`), Dockerfile, compose + Caddy example, CI workflow (verify → GHCR image → SSH deploy),
tooling (TS 7 + Effect LSP, oxlint, dprint, Vitest), Effect vendored in `repos/effect`.

### ✅ 1. Content model and data

`SiteContent` Schema (settings, profile, ordered sections, experiences, projects, skill groups, pages),
`ContentStore` (draft with revisions, releases, publish, restore), `MediaStore` (WebP, content-hash ids,
`/media/<id>.webp`), legacy import (`pnpm content:import ../resume/content --publish`).

### ✅ 2. Design system

Tokens, dark/light theme with no-flash script, primitives (tiles, bento, tags, buttons, prompts),
icons, Markdown `Prose`, DevTools workbench style guide (`/__workbench/DesignSystem/dark`).

### ✅ 3. Public site

Routes `/:locale`, `/:locale/projects/:slug`, `/:locale/:slug`; header, footer, hero bento, experience,
projects bento, skills, Markdown sections; project and Markdown pages; Markdown parsed server-side;
404/503 statuses.

### ✅ Experience layer (polish, ongoing)

Scroll reveal and progress bar, hero entrance, typing prompt, pointer spotlight, view transitions with
cover/title morph, command palette (Ctrl/⌘ K, also the mobile menu), active section in nav, gallery
lightbox, git graph experience, gap-free project bento (`bento.ts`).

### 🟡 4. Admin — in progress

Done (`src/admin/`, lazy chunk ≈ 122 KB, browser-only):

- Login: one password, Argon2id hash in `ADMIN_PASSWORD_HASH` (`pnpm admin:hash`), session cookie
  (`HttpOnly; Secure; SameSite=Strict`, 14 days, token SHA-256 in `admin_sessions`), failed-attempt
  limit (5 per address, 30 overall, per 15 min). Admin API: `AdminApi` with the `AdminAuth` middleware.
- Draft editing for every area (settings, profile, sections, experiences, projects, skills, pages),
  EN/FR side by side with missing-translation warnings; tag inputs; icon field with suggestions.
- Autosave (pause in typing, or Ctrl/⌘ S), content-model problems listed with links, conflict
  handling (another tab), re-login in place when the session ends, warning before leaving unsaved.
- Markdown editor with live preview and per-line problems (parsed in the admin chunk).
- Media library and picker with upload (cover, gallery, photo), "in use" marks, copy Markdown.
- Publish with note, releases list, restore; unpublished-changes indicator.

Left:

- Preview the draft on the real public pages (idea: a keyed `Component.provide` with its own
  `Query.layer()` cache and a `GetContent` fed from the draft).
- Delete unused media (MediaStore has no delete yet).
- Dev-only: the DevTools message log warns "failed to encode" while a slug is invalid mid-edit
  (the editing Model uses the checked `SiteContent` schema). Harmless; an unchecked schema would silence it.
- Tests for the admin components (Stories/Scenes), beyond the API tests.

### ⬜ 5. CV export

Replaces the old `/export` view (A4 sheet, scale, overflow indicator, fit-to-one-page, print).

- Admin: CV editor with live A4 preview, scale / fit-to-page, per-locale choices (which projects and
  skills, headline), saved with the content.
- Public: "Download CV" button (hero + palette) serving a PDF per locale.
- Open decision: PDF generated server-side (headless Chromium in the image, ~+300 MB) **or** produced
  from the editor ("Save as PDF") and uploaded.

### ⬜ 6. Polish, SEO, operations

- SEO: per-page meta and Open Graph / social preview images, `hreflang` alternates, sitemap.xml,
  robots.txt, canonical URLs.
- Performance: send only the current locale in page state (home HTML ≈ 98 KB uncompressed today);
  trim the client bundle (≈ 516 KB / 177 KB gz: Effect runtime + HttpApi client; consider a plain
  `fetch` + Schema client); smaller Docker image (≈ 470 MB).
- `/` redirect is a permanent 301 to `/en`: switch to 302 if adding Accept-Language detection.
- Browser Back from a project page: the morph targets the pre-restore scroll position (in-page
  "All projects" link is fine).
- Database backups on the VPS (`sqlite3 .backup` cron) and the first deploy (see `deploy/README.md`).
- Mobile menu: the palette doubles as the menu; consider a dedicated sheet.

## Notes for the next session

- `pnpm install`, then `pnpm dev` (Node 24 is pinned through pnpm's runtime and Volta).
- The dev database is `data/portfolio.db`; re-import with `pnpm content:import ../resume/content --force --publish`.
- `effect/ui` is experimental: the vendored `repos/effect` is ahead of the installed 4.2.1; when they
  differ, trust `node_modules/effect/dist/**/*.d.ts`.
- Browser checks: the Claude in Chrome extension works on `http://localhost:5173`.
- Admin in dev: put `ADMIN_PASSWORD_HASH='…'` in `.env` (gitignored; `vite.config.ts` loads it), sign in at `/admin`.
