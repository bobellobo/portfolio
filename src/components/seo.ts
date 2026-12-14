import type { PublishedContent } from "#domain/Content"
import { defaultLocale, type Locale, locales } from "#domain/Locale"
import { type MediaId, mediaUrl } from "#domain/Media"
import { absoluteUrl, ogLocale } from "#domain/Site"
import { HtmlHead } from "effect/ui/html"

// Search and social tags. `App` sets the site-wide ones (canonical URL,
// language alternates, Open Graph basics) and folds the page's title and
// description into `og:title` / `og:description` with `shareTags`; pages add
// what is theirs (`og:type`, their image, JSON-LD).

/** Keeps a page out of search results: status screens, a missing project. */
export const noindex = HtmlHead.meta({ name: "robots", content: "noindex" })

/**
 * A page's share image. `summary` suits a portrait (the profile photo),
 * `summary_large_image` a wide cover.
 */
export const socialImage = (
  content: PublishedContent,
  id: MediaId,
  alt: string,
  card: "summary" | "summary_large_image"
): ReadonlyArray<HtmlHead.Meta> => {
  const size = content.media[id]
  return [
    HtmlHead.meta({ property: "og:image", content: absoluteUrl(mediaUrl(id)) }),
    HtmlHead.meta({ property: "og:image:type", content: "image/webp" }),
    ...(size === undefined ? [] : [
      HtmlHead.meta({ property: "og:image:width", content: String(size.width) }),
      HtmlHead.meta({ property: "og:image:height", content: String(size.height) })
    ]),
    HtmlHead.meta({ property: "og:image:alt", content: alt }),
    HtmlHead.meta({ name: "twitter:card", content: card })
  ]
}

/**
 * The site-wide tags of a public page whose path in each locale is `paths`:
 * the canonical URL, `hreflang` alternates (with `x-default`), and the
 * Open Graph basics.
 */
export const siteTags = (
  content: PublishedContent,
  locale: Locale,
  paths: Record<Locale, string>
): ReadonlyArray<HtmlHead.Entry> => [
  HtmlHead.link({ rel: "canonical", href: absoluteUrl(paths[locale]) }),
  ...locales.map((l) =>
    HtmlHead.link({ rel: "alternate", hreflang: l, href: absoluteUrl(paths[l]), key: `hreflang-${l}` })
  ),
  HtmlHead.link({
    rel: "alternate",
    hreflang: "x-default",
    href: absoluteUrl(paths[defaultLocale]),
    key: "hreflang-x-default"
  }),
  HtmlHead.meta({ property: "og:site_name", content: content.profile.name }),
  HtmlHead.meta({ property: "og:type", content: "website" }),
  HtmlHead.meta({ property: "og:url", content: absoluteUrl(paths[locale]) }),
  HtmlHead.meta({ property: "og:locale", content: ogLocale[locale] }),
  ...locales.filter((l) => l !== locale).map((l) =>
    HtmlHead.meta({ property: "og:locale:alternate", content: ogLocale[l], key: `og:locale:alternate-${l}` })
  )
]

const isNoindex = (head: HtmlHead.HtmlHead) =>
  head.meta.some((meta) => meta.name === "robots" && meta.content.includes("noindex"))

const isShareTag = (meta: HtmlHead.Meta) => meta.property !== undefined || meta.name?.startsWith("twitter:") === true

/**
 * Runs on the folded head of the whole page. It sets `og:title` and
 * `og:description` from the title and description that won, falls back to
 * `fallbackImage` when the page gave no `og:image`, and strips the
 * canonical URL, alternates and share tags from a page that isn't indexed.
 */
export const shareTags = (fallbackImage: ReadonlyArray<HtmlHead.Meta>) =>
  HtmlHead.reduce((below) => {
    if (isNoindex(below)) {
      return {
        ...below,
        links: below.links.filter((link) => link.attributes.rel !== "canonical" && link.attributes.rel !== "alternate"),
        meta: below.meta.filter((meta) => !isShareTag(meta))
      }
    }
    const description = below.meta.find((meta) => meta.name === "description")?.content
    const hasImage = below.meta.some((meta) => meta.property === "og:image")
    const added = [
      ...(below.title === undefined ? [] : [HtmlHead.meta({ property: "og:title", content: below.title })]),
      ...(description === undefined ? [] : [HtmlHead.meta({ property: "og:description", content: description })]),
      ...(hasImage ? [] : fallbackImage.length > 0
        ? fallbackImage
        : [HtmlHead.meta({ name: "twitter:card", content: "summary" })])
    ]
    const replaced = new Set(added.map(HtmlHead.identity))
    return { ...below, meta: [...below.meta.filter((meta) => !replaced.has(HtmlHead.identity(meta))), ...added] }
  })

/** schema.org `Person` for the home page, from the profile. */
export const personJsonLd = (content: PublishedContent, locale: Locale, path: string) => {
  const { profile } = content
  return HtmlHead.jsonLd({
    "@context": "https://schema.org",
    "@type": "Person",
    name: profile.name,
    jobTitle: profile.headline[locale],
    url: absoluteUrl(path),
    image: profile.photo === null ? undefined : absoluteUrl(mediaUrl(profile.photo)),
    sameAs: profile.links.filter((link) => link.profile).map((link) => link.href)
  }, { key: "person" })
}
