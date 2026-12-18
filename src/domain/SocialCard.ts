/**
 * The images link previews show (`og:image`): one 1200 × 630 JPEG per public
 * page and language. This module says what each card holds and where it
 * lives; the server draws it (`src/server/SocialCards.ts`).
 */
import { Hash } from "effect"
import type { Text } from "./Content.ts"
import type { Locale } from "./Locale.ts"
import type { MediaId } from "./Media.ts"
import { uiText } from "./UiText.ts"

export const socialCardSize = { width: 1200, height: 630 }

export interface SocialCard {
  /** Where the image is served, without its version. */
  readonly path: string
  /** The small mono line above the title: "Project", "Portfolio". */
  readonly kicker: string
  readonly title: string
  readonly subtitle: string
  /** The site owner's name, at the bottom. */
  readonly name: string
  readonly image: MediaId | null
}

/** What cards read: both the stored and the published content have it. */
export interface CardContent {
  readonly profile: { readonly name: string; readonly headline: Text; readonly photo: MediaId | null }
  readonly projects: ReadonlyArray<CardProject>
  readonly pages: ReadonlyArray<CardPage>
}
export interface CardProject {
  readonly slug: string
  readonly title: Text
  readonly summary: Text
  readonly cover: MediaId | null
}
export interface CardPage {
  readonly slug: string
  readonly title: Text
}

export const homeCard = ({ profile }: CardContent, locale: Locale): SocialCard => ({
  path: `/social/${locale}/home.jpg`,
  kicker: "Portfolio",
  title: profile.name,
  subtitle: profile.headline[locale],
  name: profile.name,
  image: profile.photo
})

export const projectCard = ({ profile }: CardContent, project: CardProject, locale: Locale): SocialCard => ({
  path: `/social/${locale}/projects/${project.slug}.jpg`,
  kicker: uiText(locale).project,
  title: project.title[locale],
  subtitle: project.summary[locale],
  name: profile.name,
  image: project.cover
})

export const pageCard = ({ profile }: CardContent, page: CardPage, locale: Locale): SocialCard => ({
  path: `/social/${locale}/pages/${page.slug}.jpg`,
  kicker: "Page",
  title: page.title[locale],
  subtitle: profile.headline[locale],
  name: profile.name,
  image: null
})

/** Every card of the content in one language. */
export const socialCards = (content: CardContent, locale: Locale): ReadonlyArray<SocialCard> => [
  homeCard(content, locale),
  ...content.projects.map((project) => projectCard(content, project, locale)),
  ...content.pages.map((page) => pageCard(content, page, locale))
]

/**
 * The card's URL path with a version made from what it shows: sites keep a
 * preview image per URL, so an edited title or cover needs a new one.
 */
export const socialCardHref = (card: SocialCard): string => {
  const version = Hash.string(JSON.stringify([card.kicker, card.title, card.subtitle, card.name, card.image]))
  return `${card.path}?v=${(version >>> 0).toString(36)}`
}
