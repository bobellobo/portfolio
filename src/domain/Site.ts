import type { Locale } from "./Locale.ts"

/**
 * The public address of the site. Canonical URLs, `hreflang` alternates,
 * Open Graph tags and the sitemap need absolute URLs; they point here in
 * every environment, so a dev or preview page never claims to be canonical.
 */
export const siteOrigin = "https://portfolio.bobellobo.com"

/** `/en/projects/x` → `https://portfolio.bobellobo.com/en/projects/x`. */
export const absoluteUrl = (path: string): string => `${siteOrigin}${path}`

/** Open Graph locale names (`og:locale`). */
export const ogLocale: Record<Locale, string> = { en: "en_US", fr: "fr_FR" }
