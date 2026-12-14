import type { SiteContent } from "#domain/Content"
import { defaultLocale, type Locale, locales, preferredLocale } from "#domain/Locale"
import { absoluteUrl } from "#domain/Site"
import { Effect, Layer, Option } from "effect"
import { HttpRouter, HttpServerResponse } from "effect/http"
import { ContentStore } from "./ContentStore.ts"

// Public paths, as `src/routes.ts` prints them (the server doesn't import the
// UI's routes): `/<locale>`, `/<locale>/projects/<slug>`, `/<locale>/<slug>`.
const pathsOf = (content: SiteContent): ReadonlyArray<(locale: Locale) => string> => [
  (locale) => `/${locale}`,
  ...content.projects.map((project) => (locale: Locale) => `/${locale}/projects/${project.slug}`),
  ...content.pages.map((page) => (locale: Locale) => `/${locale}/${page.slug}`)
]

const escapeXml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

/**
 * Every public page in every locale, each listing its language alternates
 * (and `x-default`), as Google asks for multilingual sites. `lastmod` is
 * when the release was published.
 */
export const sitemapXml = (content: SiteContent, lastmod: string): string => {
  const urls = pathsOf(content).flatMap((path) => {
    const alternates = [
      ...locales.map((l) => [l, path(l)] as const),
      ["x-default", path(defaultLocale)] as const
    ].map(([hreflang, href]) =>
      `    <xhtml:link rel="alternate" hreflang="${hreflang}" href="${escapeXml(absoluteUrl(href))}"/>`
    )
    return locales.map((locale) =>
      [
        "  <url>",
        `    <loc>${escapeXml(absoluteUrl(path(locale)))}</loc>`,
        `    <lastmod>${escapeXml(lastmod)}</lastmod>`,
        ...alternates,
        "  </url>"
      ].join("\n")
    )
  })
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">`,
    ...urls,
    "</urlset>",
    ""
  ].join("\n")
}

/** Everything public may be crawled; the admin, its API and raw files may not. */
export const robotsTxt = [
  "User-agent: *",
  "Disallow: /admin",
  "Disallow: /api/",
  "",
  `Sitemap: ${absoluteUrl("/sitemap.xml")}`,
  ""
].join("\n")

/**
 * `/` goes to the home page in the visitor's language. Temporary, and never
 * cached: the answer depends on who asks. (In the browser, `AppRoute`'s own
 * redirect covers links to `/`.)
 */
export const RootRedirect = HttpRouter.add(
  "GET",
  "/",
  (request) => {
    const query = request.url.indexOf("?")
    const search = query === -1 ? "" : request.url.slice(query)
    return Effect.succeed(
      HttpServerResponse.redirect(`/${preferredLocale(request.headers["accept-language"])}${search}`, {
        status: 302,
        headers: { "cache-control": "no-store", vary: "accept-language" }
      })
    )
  }
)

/** `/sitemap.xml` (from the published release) and `/robots.txt`. */
export const SeoRoutes = Layer.unwrap(Effect.gen(function*() {
  // Captured when the router is built: route handlers only see request services.
  const store = yield* ContentStore

  const sitemap = HttpRouter.add(
    "GET",
    "/sitemap.xml",
    Effect.gen(function*() {
      const release = yield* store.published
      if (Option.isNone(release)) return HttpServerResponse.empty({ status: 503 })
      const { info, content } = release.value
      return HttpServerResponse.text(sitemapXml(content, info.createdAt), {
        contentType: "application/xml",
        headers: { "cache-control": "public, max-age=3600" }
      })
    }).pipe(Effect.catchTag("ContentStoreError", () => Effect.succeed(HttpServerResponse.empty({ status: 503 }))))
  )

  const robots = HttpRouter.add(
    "GET",
    "/robots.txt",
    Effect.succeed(HttpServerResponse.text(robotsTxt, { headers: { "cache-control": "public, max-age=86400" } }))
  )

  return Layer.mergeAll(sitemap, robots)
}))
