import { Schema } from "effect"

export const locales = ["en", "fr"] as const

export const Locale = Schema.Literals(locales)
export type Locale = typeof Locale.Type

export const defaultLocale: Locale = "en"

/**
 * The site language a browser asks for with its `Accept-Language` header:
 * the supported one with the highest weight (the first, on a tie). Regions
 * count as their language (`fr-CA` is French). Anything else gets the default.
 */
export const preferredLocale = (acceptLanguage: string | undefined): Locale => {
  let best: { readonly locale: Locale; readonly weight: number } | undefined
  for (const entry of (acceptLanguage ?? "").split(",")) {
    const [tag = "", ...parameters] = entry.trim().toLowerCase().split(";")
    const locale = locales.find((l) => l === tag.trim().split("-")[0])
    if (locale === undefined) continue
    const q = parameters.map((p) => p.trim()).find((p) => p.startsWith("q="))
    const weight = q === undefined ? 1 : Number(q.slice(2))
    if (weight > (best?.weight ?? 0)) best = { locale, weight }
  }
  return best?.locale ?? defaultLocale
}

/** A value written once per locale, such as a title in English and French. */
export const Localized = <S extends Schema.Top>(schema: S) => Schema.Struct({ en: schema, fr: schema })
