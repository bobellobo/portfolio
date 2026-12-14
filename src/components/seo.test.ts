import { newProject } from "#admin/draft"
import { emptySiteContent, type SiteContent } from "#domain/Content"
import type { MediaId } from "#domain/Media"
import { publishContent } from "#server/publishContent"
import { describe, expect, it } from "@effect/vitest"
import { Head } from "effect/ui"
import { HtmlHead } from "effect/ui/html"
import { noindex, personJsonLd, shareTags, siteTags, socialImage } from "./seo.ts"

const photo = "a".repeat(64) as MediaId
const cover = "b".repeat(64) as MediaId
const site: SiteContent = {
  ...emptySiteContent,
  profile: {
    ...emptySiteContent.profile,
    name: "Ada",
    photo,
    links: [
      { label: { en: "GitHub", fr: "GitHub" }, href: "https://github.com/ada", icon: null, profile: true },
      { label: { en: "School", fr: "École" }, href: "https://school.example", icon: null, profile: false }
    ]
  },
  projects: [{ ...newProject(emptySiteContent), slug: "engine", cover }]
}
const content = publishContent(
  site,
  new Map([[photo, { width: 400, height: 400 }], [cover, { width: 1600, height: 900 }]])
)

/** The head of App (site tags) around one page's own entries. */
const headOf = (page: ReadonlyArray<HtmlHead.Entry>) =>
  HtmlHead.merge({
    entries: [
      Head.titleTemplate((title) => `${title} · Ada`),
      HtmlHead.meta({ name: "description", content: "Site" }),
      ...siteTags(content, "fr", { en: "/en/projects/engine", fr: "/fr/projects/engine" }),
      shareTags(socialImage(content, photo, "Ada", "summary"))
    ],
    children: [{ path: "page", entries: page, children: [] }]
  })

const metaOf = (head: HtmlHead.HtmlHead) =>
  Object.fromEntries(head.meta.map((meta) => [meta.property ?? meta.name, meta.content]))

describe("seo head", () => {
  it("gives a canonical URL and every language alternate", () => {
    const head = headOf([Head.title("Engine")])
    expect(head.links.map((link) => [link.attributes.rel, link.attributes.hreflang, link.attributes.href])).toEqual([
      ["canonical", undefined, "https://portfolio.bobellobo.com/fr/projects/engine"],
      ["alternate", "en", "https://portfolio.bobellobo.com/en/projects/engine"],
      ["alternate", "fr", "https://portfolio.bobellobo.com/fr/projects/engine"],
      ["alternate", "x-default", "https://portfolio.bobellobo.com/en/projects/engine"]
    ])
  })

  it("shares the page's title and description, with the profile photo by default", () => {
    const meta = metaOf(headOf([Head.title("Engine")]))
    expect(meta).toMatchObject({
      "og:title": "Engine · Ada",
      "og:description": "Site",
      "og:url": "https://portfolio.bobellobo.com/fr/projects/engine",
      "og:locale": "fr_FR",
      "og:locale:alternate": "en_US",
      "og:image": `https://portfolio.bobellobo.com/media/${photo}.webp`,
      "og:image:width": "400",
      "twitter:card": "summary"
    })
  })

  it("lets a page bring its own description and image", () => {
    const meta = metaOf(headOf([
      Head.title("Engine"),
      HtmlHead.meta({ name: "description", content: "A game engine" }),
      ...socialImage(content, cover, "Engine", "summary_large_image")
    ]))
    expect(meta).toMatchObject({
      "og:description": "A game engine",
      "og:image": `https://portfolio.bobellobo.com/media/${cover}.webp`,
      "og:image:width": "1600",
      "og:image:height": "900",
      "twitter:card": "summary_large_image"
    })
  })

  it("drops the canonical URL and share tags from a page that isn't indexed", () => {
    const head = headOf([Head.title("Not found"), noindex])
    expect(head.links).toEqual([])
    expect(Object.keys(metaOf(head)).sort()).toEqual(["description", "robots"])
  })

  it("lists only the profile's own accounts as the same person", () => {
    expect(personJsonLd(content, "en", "/en").value).toMatchObject({
      "@type": "Person",
      name: "Ada",
      url: "https://portfolio.bobellobo.com/en",
      sameAs: ["https://github.com/ada"]
    })
  })
})
