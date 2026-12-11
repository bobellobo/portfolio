import { Schema } from "effect"

export const locales = ["en", "fr"] as const

export const Locale = Schema.Literals(locales)
export type Locale = typeof Locale.Type

export const defaultLocale: Locale = "en"

/** A value written once per locale, such as a title in English and French. */
export const Localized = <S extends Schema.Top>(schema: S) => Schema.Struct({ en: schema, fr: schema })
