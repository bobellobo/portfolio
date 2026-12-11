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

Scroll reveal and progress bar, hero entrance, typing prompt (hero on load, section prompts when
scrolled into view), blinking cursor after the hero name, pointer spotlight, view transitions with
cover/title morph, command palette (Ctrl/⌘ K, also the mobile menu), active section in nav, gallery
lightbox, git graph experience, gap-free project bento (`bento.ts`), "open to new opportunities"
badge (toggled in Profile → Availability).

### ✅ 4. Admin

`src/admin/`, a lazy chunk (≈ 132 KB) that runs only in the browser.

- Login: one password, Argon2id hash in `ADMIN_PASSWORD_HASH` (`pnpm admin:hash`), session cookie
  (`HttpOnly; Secure; SameSite=Strict`, 14 days, token SHA-256 in `admin_sessions`), failed-attempt
  limit (5 per address, 30 overall, per 15 min). Admin API: `AdminApi` with the `AdminAuth` middleware.
- Draft editing for every area (settings, profile, sections, experiences, projects, skills, pages),
  EN/FR side by side with missing-translation warnings; tag inputs; icon picker (searchable grid
  of the bundled icons). The working copy uses the unchecked model (`Editing` in `Content.ts`).
- Autosave (pause in typing, or Ctrl/⌘ S), content-model problems listed with links, conflict
  handling (another tab), re-login in place when the session ends, warning before leaving unsaved.
- Markdown editor with live preview and per-line problems (parsed in the admin chunk).
- Media library and picker with upload (cover, gallery, photo); usage per image (draft, releases);
  delete for images nothing uses (images in a release stay, so it can be restored).
- Publish with note, releases list, restore ("In draft" badge and banner); unpublished-changes
  indicator. Confirmation popups close on outside click and Escape (`DismissPopups`).
- Draft preview at `/admin/preview/<locale>/...`: the real public pages from the saved draft
  (`/api/admin/preview`), with their own query cache; site links stay in the preview.
- Tests: API end to end (auth, limits, draft, releases, media rules), autosave flow (Story),
  helpers, routes.

### ✅ 5. CV export

Decision: the PDF is printed from the editor ("Save as PDF") and uploaded; no headless browser on
the server.

- Model: `cv` in `SiteContent` (summary, header links with label and icon, hidden experiences and
  skill groups, chosen projects, scale and uploaded PDF per language), with decoding defaults so
  older drafts and releases load.
- Admin `/admin/cv`: A4 preview per language (`CvSheet`), text size with "Fit to one page" and an
  overflow indicator, print stylesheet (`src/print.css`) that prints the sheet alone, PDF upload.
- Server: `DocumentStore` keeps PDFs by content hash next to the media; `/files/<id>.pdf` (exact
  file), `/cv/<locale>` (the published CV, with a readable file name).
- Public: "Download CV" in the hero and the command palette when the language has a PDF.

### ⬜ 6. Polish, SEO, operations

- SEO: per-page meta and Open Graph / social preview images, `hreflang` alternates, sitemap.xml,
  robots.txt, canonical URLs.
- Performance: send only the current locale in page state (home HTML ≈ 98 KB uncompressed today);
  trim the client bundle (≈ 527 KB / 182 KB gz: Effect runtime + HttpApi client; consider a plain
  `fetch` + Schema client); smaller Docker image (≈ 470 MB).
- `/` redirect is a permanent 301 to `/en`: switch to 302 if adding Accept-Language detection.
- Browser Back from a project page: the morph targets the pre-restore scroll position (in-page
  "All projects" link is fine).
- Database backups on the VPS (`sqlite3 .backup` cron) and the first deploy (see `deploy/README.md`).
- Mobile menu: the palette doubles as the menu; consider a dedicated sheet.

## Notes for the next session

- **Where we are (2026-12-11):** phases 0–5 done; code on GitHub (`bobellobo/portfolio`, CI green).
  Next: the first deploy, then phase 6.
- **First deploy is waiting on the VPS** (being cleaned up). Then follow `deploy/README.md`: copy
  `compose.yml` and `.env` (with `ADMIN_PASSWORD_HASH`), import or copy the data, set the
  `VPS_HOST` / `VPS_USER` / `VPS_SSH_KEY` secrets, and turn deploys on with
  `gh variable set DEPLOY_ENABLED --body true`. Until then pushes only verify and build the image.
- **After the first deploy:** publish once from the admin, then upload the CV PDFs (CV page →
  print → upload) so "Download CV" appears.

- `pnpm install`, then `pnpm dev` (Node 24 is pinned through pnpm's runtime and Volta).
- The dev database is `data/portfolio.db`; re-import with `pnpm content:import ../resume/content --force --publish`.
- `effect/ui` is experimental: the vendored `repos/effect` is ahead of the installed 4.2.1; when they
  differ, trust `node_modules/effect/dist/**/*.d.ts`.
- Browser checks: the Claude in Chrome extension works on `http://localhost:5173`.
- Admin in dev: put `ADMIN_PASSWORD_HASH='…'` in `.env` (gitignored; `vite.config.ts` loads it), sign in at `/admin`.
