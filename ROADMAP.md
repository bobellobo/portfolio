# Roadmap

Rewrite of the Vue 3 portfolio (`../resume`, live at bobellobo.github.io/resume) onto Effect v4 and
`effect/ui`: server-rendered, content edited from an admin, self-hosted on a VPS at portfolio.bobellobo.com.
Architecture and conventions: [AGENTS.md](AGENTS.md).

## Decisions

- Visual direction (2026-12 redesign, replacing the terminal / bento look): editorial. Dark is
  "Revue d'atelier" (pure black, hairline rows, huge uppercase name, serif reading text), light is
  "Silence" (off-white paper), with touches of "Plan de travail" (mono column labels, numbered rows,
  the dimension line). Acid green accent, used rarely. Geist + Newsreader + Geist Mono. All tokens in
  `src/theme.css`, motion in `src/motion.css`.
- Content in SQLite, edited from an admin dashboard, **draft → publish** (immutable releases).
- Admin login: **single password**, secure session cookie.
- Locale in the URL: `/en/...`, `/fr/...`.
- Hosting: the VPS (Docker + existing Caddy), domain **portfolio.bobellobo.com**. No GitHub Pages.
- Icons: bundled Lucide SVG, no brand icons.
- No "available as a template" notice.
- Experience section: a table of rows (period, position, note, place); replaced the git graph.
- Projects: every project as a numbered row on the home page (cover right, grayscale until hover).

## Phases

### ✅ 0. Foundations

SSR + hydration (`HtmlServerVite`), typed API, SQLite with migrations, production host
(`host/main.ts`), Dockerfile, compose + Caddy example, CI workflow (verify → GHCR image; the VPS polls for it),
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
cover/title morph, command palette (Ctrl/⌘ K), mobile menu, active section in nav, gallery
lightbox, git graph experience, gap-free project bento (`bento.ts`), "open to new opportunities"
badge (toggled in Profile → Availability).

### 🚧 Editorial redesign (2026-12)

Brief: `REDESIGN_BRIEF.md`. The terminal theme is gone (prompts, typing, caret, dotted grid, bento
tiles, spotlight, git graph, role ticker); same features and content.

- Tokens: pure black / off-white, acid green accent, Newsreader added for reading text, no shadows.
- Home: hero with the huge name and a dimension line (`careerFacts`), experience as a table of rows,
  projects as numbered rows, skills label-left / list-right, huge "Write to me" footer.
- Header, mobile menu, palette, project and Markdown pages, status screens, workbench restyled.
- Admin restyled through the tokens and primitives (layout unchanged).
- Social cards redrawn (uppercase title, serif subtitle, grayscale picture); favicon is a "T." mark.
- Adjustments: light accent is international orange `#ff4f00`; the name in the hero is on one line;
  photos turn to colour on hover (`hover:` is plain `:hover`, see `src/styles.css`).
- Project categories (`projectCategories`, `Project.categories`, several per project, edited under
  Admin › Projects) and a filter bar above the projects, after positions-revue.fr: categories with
  counts and a search. The list shows 6 until "Show all" (a search shows every match). All of it is
  in the URL (`?category=<id>`, `?q=`, `?projects=all`).
- Next: review on real devices, tune spacing, decide on the printed CV's accent (now orange),
  rethink the huge footer.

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
  off).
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
  (`node:24-alpine`), `dist/client`, `dist/host` and `sharp` (installed alone, for musl). It runs
  in production.

- ✅ Favicon: a `>_` prompt in the accent color on the raised surface. `pnpm favicons`
  (`scripts/favicons.ts`) writes `src/assets/favicon.svg`, `src/assets/apple-touch-icon.png`
  (fingerprinted by Vite) and `public/favicon.ico` (16 + 32 px, at the root).

- ✅ Social cards: `og:image` is a 1200×630 JPEG per page and language (`/social/<locale>/….jpg`), drawn by
  the server with `sharp` from the published content (`src/server/SocialCards.ts`).
- ✅ `/` redirects (302) to the language in `Accept-Language`, English otherwise.
- ✅ Browser Back and Forward: the page is at its saved scroll position before the view transition
  captures it, so covers and titles morph to their real place (`PlaceScroll`, Navigation API).
- ✅ Mobile menu: its own sheet (`MobileMenu.ts`), with a button to the palette.
- ✅ Image upload checked in the live admin; LinkedIn and GitHub marked "Profile of mine"; CV PDFs uploaded.

To do:

- Database backups on the VPS (`sqlite3 .backup` cron); the whole state is `data/` (database,
  images and CV PDFs, both in `data/media`).
- Submit the sitemap in Search Console.

## Notes for the next session

- **Where we are (2026-12-14):** phases 0–5 done; phase 6 performance and SEO work done. **Live** at
  https://portfolio.bobellobo.com, with content copied from the dev machine (dev and live databases
  are now separate).
- **Deploys:** push to `main`; CI publishes the image and cron on the VPS picks it up within about
  2 minutes (`deploy/update.sh`, see `deploy/README.md`). No SSH access from GitHub: the VPS firewall
  blocks it, on purpose.

- `pnpm install`, then `pnpm dev` (Node 24 is pinned through pnpm's runtime and Volta; a bare
  `node` on this machine may be v22, which lacks `node:sqlite` `backup`: use `pnpm start` /
  `pnpm exec node`).
- The dev database is `data/portfolio.db`; re-import with `pnpm content:import ../resume/content --force --publish`.
- `effect/ui` is experimental: the vendored `repos/effect` is ahead of the installed 4.2.1; when they
  differ, trust `node_modules/effect/dist/**/*.d.ts`.
- Browser checks: the Claude in Chrome extension works on `http://localhost:5173`.
- Admin in dev: put `ADMIN_PASSWORD_HASH='…'` in `.env` (gitignored; `vite.config.ts` loads it), sign in at `/admin`.
