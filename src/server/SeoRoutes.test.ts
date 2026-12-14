import { newPage, newProject } from "#admin/draft"
import { emptySiteContent, type SiteContent } from "#domain/Content"
import { preferredLocale } from "#domain/Locale"
import { describe, expect, it } from "@effect/vitest"
import { HttpRouter } from "effect/http"
import { robotsTxt, RootRedirect, sitemapXml } from "./SeoRoutes.ts"

const content: SiteContent = {
  ...emptySiteContent,
  projects: [{ ...newProject(emptySiteContent), slug: "engine" }],
  pages: [{ ...newPage(emptySiteContent), slug: "about", listed: false }]
}

describe("sitemap", () => {
  it("lists every public page in both languages with its alternates", () => {
    const xml = sitemapXml(content, "2026-12-14T10:00:00.000Z")
    expect(xml.match(/<loc>[^<]+<\/loc>/g)).toEqual([
      "<loc>https://portfolio.bobellobo.com/en</loc>",
      "<loc>https://portfolio.bobellobo.com/fr</loc>",
      "<loc>https://portfolio.bobellobo.com/en/projects/engine</loc>",
      "<loc>https://portfolio.bobellobo.com/fr/projects/engine</loc>",
      "<loc>https://portfolio.bobellobo.com/en/about</loc>",
      "<loc>https://portfolio.bobellobo.com/fr/about</loc>"
    ])
    expect(xml).toContain(
      `<xhtml:link rel="alternate" hreflang="x-default" href="https://portfolio.bobellobo.com/en"/>`
    )
    expect(xml).toContain("<lastmod>2026-12-14T10:00:00.000Z</lastmod>")
  })

  it("points crawlers at the sitemap and away from the admin", () => {
    expect(robotsTxt).toContain("Disallow: /admin")
    expect(robotsTxt).toContain("Sitemap: https://portfolio.bobellobo.com/sitemap.xml")
  })
})

describe("root redirect", () => {
  it("picks the language the browser prefers", () => {
    expect(preferredLocale(undefined)).toBe("en")
    expect(preferredLocale("*")).toBe("en")
    expect(preferredLocale("de-DE,de;q=0.9")).toBe("en")
    expect(preferredLocale("fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7")).toBe("fr")
    expect(preferredLocale("en;q=0.5, fr-CA;q=0.8")).toBe("fr")
    expect(preferredLocale("de, fr;q=0")).toBe("en")
    expect(preferredLocale("fr;q=nonsense")).toBe("en")
  })

  it("is temporary, uncached and keeps the query", async () => {
    const { dispose, handler } = HttpRouter.toWebHandler(RootRedirect, { disableLogger: true })
    const response = await handler(
      new Request("http://localhost/?utm_source=cv", { headers: { "accept-language": "fr-FR,en;q=0.5" } })
    )
    expect(response.status).toBe(302)
    expect(response.headers.get("location")).toBe("/fr?utm_source=cv")
    expect(response.headers.get("cache-control")).toBe("no-store")
    expect(response.headers.get("vary")).toBe("accept-language")
    await dispose()
  })
})
