# Roadmap

Rewrite of the Vue 3 portfolio (`../resume`, live at bobellobo.github.io/resume) onto Effect v4 and
`effect/ui`: server-rendered, content edited from an admin, self-hosted on a VPS at portfolio.bobellobo.com.
Architecture and conventions: [AGENTS.md](AGENTS.md).

## Decisions

- Full visual refresh: minimal, terminal / bento look (in the spirit of effect.website). Warm amber
  accent. All tokens in `src/theme.css`, motion in `src/motion.css`.
- Content in SQLite, edited from an admin dashboard, **draft → publish** (immutable releases).
- Admin login: **single password**, secure session cookie.
- Locale in the URL: `/en/...`, `/fr/...`.
- Hosting: the VPS (Docker + existing Caddy), domain **portfolio.bobellobo.com**. No GitHub Pages.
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

Done (2026-12-14):

- ✅ SEO: canonical URLs, `hreflang` alternates (with `x-default`), Open Graph / Twitter tags
  (`og:title`/`og:description` folded from the page's head; project cover, else the profile photo, as
  the image), `noindex` on 404s, JSON-LD `Person` on home, `/sitemap.xml` (from the published release,
  with alternates) and `/robots.txt`. Absolute URLs use `siteOrigin` in `src/domain/Site.ts`; tags in
  `src/components/seo.ts`, routes in `src/server/SeoRoutes.ts`.
- ✅ `sameAs` (JSON-LD): only links marked "Profile of mine" in the admin (`Link.profile`, default
  off). **Existing content has none marked**: tick LinkedIn and GitHub, then publish.
- ✅ Only the current locale in page state: `GetContent` takes `{ locale }` and the content comes
  through `forLocale` (other locale's text emptied, same type); `/api/content?locale=`. Home HTML
  109 → 91 KB (state 44 → 26 KB; 23 → 17 KB gzipped). `App` keeps the current page until the next
  one's content is cached (`Router.prefetch` on hover + `awaitPrefetch`/`unsettled`, 1 s timeout),
  so a language switch never shows a loading screen.
- ✅ Client bundle: the browser reads `/api/content` with a plain `fetch` + Schema decode
  (`ContentSource.layerFetch`) instead of the HttpApi client, and `ContentUnavailable` moved to
  `domain/Content.ts` so nothing public imports `ContentApi`. 536 → 488 KB (185 → 168 KB gz); the
  HttpApi client now lives in the admin chunk (149 → 200 KB). The rest is the effect/ui runtime
  (≈ 90 %): further cuts would need framework changes.
- ✅ Docker image: `vite.host.config.ts` bundles the host, server entry and every JS dependency into
  `dist/host/main.js` (≈ 2.9 MB, part of `pnpm build`; `pnpm start` runs it). The image holds Node
  (`node:24-alpine`), `dist/client`, `dist/host` and `sharp` (installed alone, for musl). Estimated
  ≈ 470 → ≈ 190 MB. The bundle was tested outside Docker (all routes); **the image itself is not
  tested yet** (no Docker on the dev machine).

- ✅ Favicon: a `>_` prompt in the accent color on the raised surface. `pnpm favicons`
  (`scripts/favicons.ts`) writes `src/assets/favicon.svg`, `src/assets/apple-touch-icon.png`
  (fingerprinted by Vite) and `public/favicon.ico` (16 + 32 px, at the root).

To do:

- First deploy (see "Notes for the next session"), then verify the image on the VPS: real size
  (`docker image ls`), healthcheck, an image upload in the admin (`sharp` on Alpine).
- Database backups on the VPS (`sqlite3 .backup` cron); the whole state is `data/` (database,
  images and CV PDFs, both in `data/media`).
- SEO follow-ups: submit the sitemap in Search Console after the deploy; generated social cards (1200×630, JPEG/PNG: some sites ignore WebP
  `og:image`).
- `/` redirect is a permanent 301 to `/en`: switch to 302 if adding Accept-Language detection.
- Browser Back from a project page: the morph targets the pre-restore scroll position (in-page
  "All projects" link is fine).
- Mobile menu: the palette doubles as the menu; consider a dedicated sheet.

## Notes for the next session

- **Where we are (2026-12-14):** phases 0–5 done; phase 6 performance and SEO work done (above,
  not yet committed at the time of writing: check `git status`). Next: **the first deploy**, as soon as
  the VPS is ready.
- **First deploy:** follow `deploy/README.md`:
  1. On the VPS: `~/portfolio` with `compose.yml`, `.env` (`GITHUB_REPOSITORY`,
     `ADMIN_PASSWORD_HASH` from `pnpm admin:hash`, single-quoted) and `data/` owned by uid 1000.
  2. Copy the content: the local database is in WAL mode, so copy a consistent file
     (`sqlite3 data/portfolio.db ".backup portfolio.db"` with the dev server stopped, or include the
     `-wal` file), plus `data/media/`.
  3. Caddy: add the site from `deploy/Caddyfile.example` (keep `encode zstd gzip`: the Node host
     doesn't compress); DNS for `portfolio.bobellobo.com`.
  4. GitHub: secrets `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`, then
     `gh variable set DEPLOY_ENABLED --body true`. Until then pushes only verify and build the image.
  5. `ghcr.io` login on the VPS if the package is private.
- **After the first deploy:** sign in at `/admin`, mark LinkedIn and GitHub as "Profile of mine",
  publish once, then upload the CV PDFs (CV page → print → upload) so "Download CV" appears. Check
  `/sitemap.xml`, `/robots.txt` and a link preview (Open Graph) on the live domain.

- `pnpm install`, then `pnpm dev` (Node 24 is pinned through pnpm's runtime and Volta; a bare
  `node` on this machine may be v22, which lacks `node:sqlite` `backup`: use `pnpm start` /
  `pnpm exec node`).
- The dev database is `data/portfolio.db`; re-import with `pnpm content:import ../resume/content --force --publish`.
- `effect/ui` is experimental: the vendored `repos/effect` is ahead of the installed 4.2.1; when they
  differ, trust `node_modules/effect/dist/**/*.d.ts`.
- Browser checks: the Claude in Chrome extension works on `http://localhost:5173`.
- Admin in dev: put `ADMIN_PASSWORD_HASH='…'` in `.env` (gitignored; `vite.config.ts` loads it), sign in at `/admin`.
