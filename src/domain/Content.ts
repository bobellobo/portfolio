/**
 * The site's content model.
 *
 * All editable content is one `SiteContent` document. The admin edits a
 * draft copy; publishing stores an immutable snapshot (a release) that the
 * public site reads. The same Schema validates the draft, every release, the
 * admin's writes and the legacy import, so content that doesn't decode can't
 * be saved, published or rendered.
 *
 * Text a visitor reads is `Localized` (one value per locale). Long-form text
 * is Markdown, so links can be written inline.
 *
 * The model is defined once by `contentModel`, parameterised by how Markdown
 * is held: source strings in `SiteContent` (stored, edited), parsed
 * documents in `PublishedContent` (served to the public site, so the
 * Markdown parser never ships to the browser).
 */
import { Effect, Predicate, Schema } from "effect"
import { Markdown as MarkdownDocument } from "effect/ui/html"
import { type Locale, locales, Localized } from "./Locale.ts"
import { DocumentId, MediaId } from "./Media.ts"

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------

/** Lowercase kebab-case identifier, used for ids, slugs and section anchors. */
export const Slug = Schema.String.check(
  Schema.isPattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, { message: "Use lowercase letters, digits and dashes" })
)
export type Slug = typeof Slug.Type

/** Plain text, one value per locale. */
export const Text = Localized(Schema.String)
export type Text = typeof Text.Type

/** Markdown source (CommonMark + GFM, no raw HTML). */
export const MarkdownSource = Schema.String.annotate({ description: "Markdown" })

/** A Lucide icon name, such as `map-pin`. Rendered from the bundled set. */
export const IconName = Slug.annotate({ description: "Lucide icon name" })
export type IconName = typeof IconName.Type

/** A month, `YYYY-MM`. Formatted per locale when rendered. */
export const YearMonth = Schema.String.check(
  Schema.isPattern(/^\d{4}-(0[1-9]|1[0-2])$/, { message: "Use YYYY-MM" })
)
export type YearMonth = typeof YearMonth.Type

/** An ISO 639-1 language code, such as `fr`. */
export const LanguageCode = Schema.String.check(
  Schema.isPattern(/^[a-z]{2}$/, { message: "Use a two-letter language code" })
)

/**
 * Where a link goes: an absolute URL (`https:`, `mailto:`, `tel:`), or a path
 * inside the site starting with `/`, printed under the current locale.
 */
export const Href = Schema.String.check(
  Schema.isPattern(/^(https?:\/\/|mailto:|tel:|\/)/, { message: "Use https://, mailto:, tel: or a /path" })
)
export type Href = typeof Href.Type

export const SkillItem = Schema.Struct({
  text: Text,
  /** Shown struck through on the site, left out of the export. */
  joke: Schema.Boolean
})

export const Settings = Schema.Struct({
  /** Page description for search engines and link previews. */
  description: Text,
  footer: Text
})
export type Settings = typeof Settings.Type

/** "Open to new opportunities": a pulsing badge in the hero while `open`. */
export const Availability = Schema.Struct({
  open: Schema.Boolean,
  label: Text
})
export type Availability = typeof Availability.Type

export const defaultAvailability: Availability = {
  open: false,
  label: { en: "Open to new opportunities", fr: "Ouvert à de nouvelles opportunités" }
}

/** Ids within one list must be unique. */
const uniqueBy = <A>(key: (a: A) => string, what: string) =>
  Schema.makeFilter<ReadonlyArray<A>>((items) => {
    const seen = new Set<string>()
    for (const item of items) {
      const k = key(item)
      if (seen.has(k)) return `Duplicate ${what} "${k}"`
      seen.add(k)
    }
    return undefined
  })

/**
 * The format rules of the model. `checked` is the real model; `unchecked`
 * has the same types without the rules, for the admin's working copy, which
 * passes through invalid states while being typed (it's checked before every
 * save).
 */
const checked = { Slug, IconName, YearMonth, LanguageCode, Href, unique: true }
const unchecked = {
  Slug: Schema.String,
  IconName: Schema.String,
  YearMonth: Schema.String,
  LanguageCode: Schema.String,
  Href: Schema.String,
  unique: false
}
type Rules = typeof checked | typeof unchecked

// ---------------------------------------------------------------------------
// The model, parameterised by its Markdown representation and its rules
// ---------------------------------------------------------------------------

const contentModel = <M extends Schema.Top>(markdown: M, rules: Rules = checked) => {
  const { Slug, IconName, YearMonth, LanguageCode, Href } = rules

  /** Markdown, one value per locale. */
  const Markdown = Localized(markdown)

  const Link = Schema.Struct({
    label: Text,
    href: Href,
    icon: Schema.NullOr(IconName),
    /**
     * A profile of yours on another site (LinkedIn, GitHub): search engines
     * get it as the same person (`sameAs`). Only read on the profile's links.
     * Links stored before this flag existed load with it off.
     */
    profile: Schema.Boolean.pipe(Schema.withDecodingDefaultKey(Effect.succeed(false)))
  })

  const SpokenLanguage = Schema.Struct({
    code: LanguageCode,
    level: Text
  })

  const SkillGroup = Schema.Struct({
    id: Slug,
    title: Text,
    items: Schema.Array(SkillItem)
  })

  const Profile = Schema.Struct({
    name: Schema.String,
    /** One-line title, used in the export and page metadata. */
    headline: Text,
    /** Rotating roles in the hero. */
    roles: Localized(Schema.Array(Schema.String)),
    location: Text,
    /** Short bio. Markdown, so the school or employers can be linked inline. */
    bio: Markdown,
    photo: Schema.NullOr(MediaId),
    photoAlt: Text,
    languages: Schema.Array(SpokenLanguage),
    /** Contact and external links (email, phone, LinkedIn, GitHub, school...). */
    links: Schema.Array(Link),
    // Profiles stored before this setting existed load with it off.
    availability: Availability.pipe(Schema.withDecodingDefaultKey(Effect.succeed(defaultAvailability)))
  })

  const ExperienceHighlight = Schema.Struct({
    title: Text,
    description: Markdown,
    technologies: Schema.Array(Schema.String)
  })

  const Experience = Schema.Struct({
    id: Slug,
    role: Text,
    company: Schema.String,
    location: Text,
    start: YearMonth,
    /** `null` while the position is current. */
    end: Schema.NullOr(YearMonth),
    /** Languages worked in, as language codes. */
    workLanguages: Schema.Array(LanguageCode),
    summary: Markdown,
    technologies: Schema.Array(Schema.String),
    highlights: Schema.Array(ExperienceHighlight)
  })

  /**
   * A broad kind of project, such as Work, Personal or Homelab: what the
   * projects' filter offers, in this order.
   */
  const ProjectCategory = Schema.Struct({
    id: Slug,
    title: Text
  })

  const Project = Schema.Struct({
    id: Slug,
    /** URL segment: `/en/projects/<slug>`. */
    slug: Slug,
    title: Text,
    /** One or two sentences for lists and cards. */
    summary: Text,
    /** The full write-up on the project page. */
    body: Markdown,
    /** Where or for whom, such as "STMicroelectronics | Catania, Italy". */
    context: Text,
    icon: IconName,
    cover: Schema.NullOr(MediaId),
    gallery: Schema.Array(MediaId),
    technologies: Schema.Array(Schema.String),
    tags: Schema.Array(Schema.String),
    links: Schema.Array(Link),
    featured: Schema.Boolean,
    /**
     * The ids of its `ProjectCategory`s. Ids no category has are ignored.
     * Projects stored before categories existed load with none.
     */
    categories: Schema.Array(Schema.String).pipe(Schema.withDecodingDefaultKey(Effect.succeed([])))
  })

  /** A free-form Markdown page at `/<locale>/<slug>`. */
  const Page = Schema.Struct({
    id: Slug,
    slug: Slug,
    title: Text,
    body: Markdown,
    /** Listed pages appear in navigation and the command palette. */
    listed: Schema.Boolean
  })

  const sectionFields = {
    /** Anchor on the home page, such as `#projects`. */
    id: Slug,
    visible: Schema.Boolean,
    title: Text
  }

  /**
   * The home page, top to bottom. Reordering, hiding or adding a section is
   * an edit to this list. A new kind of section is a new case here plus its
   * view.
   */
  const Section = Schema.TaggedUnion({
    Hero: { id: Slug, visible: Schema.Boolean },
    Experience: sectionFields,
    Projects: sectionFields,
    Skills: sectionFields,
    Markdown: { ...sectionFields, body: Markdown }
  })

  const unique = <A>(key: (a: A) => string, what: string) =>
    rules.unique ? uniqueBy(key, what) : Schema.makeFilter<ReadonlyArray<A>>(() => undefined)

  const fields = {
    settings: Settings,
    profile: Profile,
    sections: Schema.Array(Section).check(unique((s: typeof Section.Type) => s.id, "section id")),
    experiences: Schema.Array(Experience).check(unique((e: typeof Experience.Type) => e.id, "experience id")),
    projects: Schema.Array(Project).check(
      unique((p: typeof Project.Type) => p.id, "project id"),
      unique((p: typeof Project.Type) => p.slug, "project slug")
    ),
    // Content stored before categories existed loads with none.
    projectCategories: Schema.Array(ProjectCategory)
      .check(unique((c: { readonly id: string }) => c.id, "project category id"))
      .pipe(Schema.withDecodingDefaultKey(Effect.succeed([]))),
    skillGroups: Schema.Array(SkillGroup).check(unique((g: { readonly id: string }) => g.id, "skill group id")),
    pages: Schema.Array(Page).check(
      unique((p: typeof Page.Type) => p.id, "page id"),
      unique((p: typeof Page.Type) => p.slug, "page slug")
    )
  }

  /**
   * The printable CV: what it shows, at which scale, and the PDFs made from
   * it (printed from the admin, then uploaded). Ids refer to the content's
   * items; ids that no longer exist are ignored.
   */
  const Cv = Schema.Struct({
    /** The paragraph under the header. Markdown, so the school can be linked. Empty: the bio. */
    summary: Localized(MarkdownSource),
    /** The header's links, each shown as its icon and label. Empty: the profile's links. */
    links: Schema.Array(Link).pipe(Schema.withDecodingDefaultKey(Effect.succeed([]))),
    /** Experiences are on the CV unless listed here. */
    hiddenExperiences: Schema.Array(Schema.String),
    /** Projects are left out unless listed here, in content order. */
    projects: Schema.Array(Schema.String),
    /** Skill groups are on the CV unless listed here. */
    hiddenSkillGroups: Schema.Array(Schema.String),
    /** Text scale in percent, per language: French runs longer. */
    scale: Localized(Schema.Int.check(Schema.isBetween({ minimum: 50, maximum: 130 }))),
    /** The uploaded PDF per language, served at `/cv/<locale>`. */
    files: Localized(Schema.NullOr(DocumentId))
  })

  return {
    Markdown,
    Link,
    SpokenLanguage,
    SkillGroup,
    Profile,
    Experience,
    ProjectCategory,
    Project,
    Page,
    Section,
    Cv,
    fields
  }
}

// ---------------------------------------------------------------------------
// Source content: stored and edited
// ---------------------------------------------------------------------------

const source = contentModel(MarkdownSource)

export const Markdown = source.Markdown
export type Markdown = typeof Markdown.Type
export const Link = source.Link
export type Link = typeof Link.Type
export const SpokenLanguage = source.SpokenLanguage
export const SkillGroup = source.SkillGroup
export type SkillGroup = typeof SkillGroup.Type
export const Profile = source.Profile
export type Profile = typeof Profile.Type
export const Experience = source.Experience
export type Experience = typeof Experience.Type
export const ProjectCategory = source.ProjectCategory
export type ProjectCategory = typeof ProjectCategory.Type
export const Project = source.Project
export type Project = typeof Project.Type
export const Page = source.Page
export type Page = typeof Page.Type
export const Section = source.Section
export type Section = typeof Section.Type

export const Cv = source.Cv
export type Cv = typeof Cv.Type

/** A CV that shows everything except projects, with the profile's links. */
export const emptyCv: Cv = {
  summary: { en: "", fr: "" },
  links: [],
  hiddenExperiences: [],
  projects: [],
  hiddenSkillGroups: [],
  scale: { en: 100, fr: 100 },
  files: { en: null, fr: null }
}

// Content stored before the CV existed decodes with the empty CV.
// (Both CV schemas encode `emptyCv` the same way: it has no Markdown documents or brands to encode.)
const cvField = <S extends Schema.Top>(cv: S) =>
  cv.pipe(Schema.withDecodingDefaultKey(Effect.succeed(emptyCv as S["Encoded"])))

export const SiteContent = Schema.Struct({ ...source.fields, cv: cvField(source.Cv) })
export type SiteContent = typeof SiteContent.Type

/**
 * The same shapes without format rules: what the admin holds while editing.
 * Never store or publish through it; `SiteContent` checks every save.
 */
export const Editing = (() => {
  const model = contentModel(MarkdownSource, unchecked)
  return {
    SiteContent: Schema.Struct({ ...model.fields, cv: cvField(model.Cv) }),
    Cv: model.Cv,
    Profile: model.Profile,
    Experience: model.Experience,
    ProjectCategory: model.ProjectCategory,
    Project: model.Project,
    Page: model.Page,
    Section: model.Section,
    SkillGroup: model.SkillGroup
  }
})()

// ---------------------------------------------------------------------------
// Published content: what the public site renders
// ---------------------------------------------------------------------------

const published = contentModel(MarkdownDocument.Document)

/** Pixel size of a stored image, so pages reserve its space before it loads. */
export const MediaSize = Schema.Struct({ width: Schema.Int, height: Schema.Int })
export type MediaSize = typeof MediaSize.Type

export const PublishedContent = Schema.Struct({
  ...published.fields,
  /** Sizes of every image the content references. */
  media: Schema.Record(Schema.String, MediaSize),
  /** Whether each language has a CV to download (at `/cv/<locale>`). */
  cv: Localized(Schema.Boolean)
})
export type PublishedContent = typeof PublishedContent.Type

/**
 * Nothing has been published yet, or the published content can't be read.
 * Here, not in `ContentApi.ts`: the browser bundle reads it without pulling
 * in the HttpApi definitions.
 */
export class ContentUnavailable extends Schema.TaggedError<ContentUnavailable>()("ContentUnavailable", {}) {}

/** An emptied value of the same shape: no text, no items, a Markdown document with no blocks. */
const emptied = (value: unknown): unknown => {
  if (Predicate.isString(value)) return ""
  if (Array.isArray(value)) return []
  if (Predicate.isObject(value) && "blocks" in value) return { ...value, blocks: [] }
  return value
}

const isLocalized = (value: object): value is Record<Locale, unknown> => {
  const keys = Object.keys(value)
  return keys.length === locales.length && locales.every((locale) => keys.includes(locale))
}

/** Only plain objects are walked: decoded values such as `Option` keep their class. */
const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  Predicate.isObject(value) && Object.getPrototypeOf(value) === Object.prototype

const keepLocale = (value: unknown, locale: Locale): unknown => {
  if (Array.isArray(value)) return value.map((item) => keepLocale(item, locale))
  if (!isPlainObject(value)) return value
  if (isLocalized(value)) {
    return Object.fromEntries(locales.map((l) => [l, l === locale ? value[l] : emptied(value[l])]))
  }
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, keepLocale(item, locale)]))
}

/**
 * The content with only `locale`'s text: every other locale's value is
 * emptied (text, lists, Markdown); flags such as `cv` are kept. A page only
 * reads its own locale, so this is what a page and its state carry: about
 * half the size. Same type, so every component reads it as before.
 */
export const forLocale = (content: PublishedContent, locale: Locale): PublishedContent =>
  keepLocale(content, locale) as PublishedContent

export declare namespace Published {
  export type Markdown = typeof published.Markdown.Type
  export type Profile = typeof published.Profile.Type
  export type Experience = typeof published.Experience.Type
  export type Project = typeof published.Project.Type
  export type ProjectCategory = typeof published.ProjectCategory.Type
  export type Page = typeof published.Page.Type
  export type Section = typeof published.Section.Type
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const emptyText: Text = { en: "", fr: "" }

/** A valid, empty site: what a fresh database starts from. */
export const emptySiteContent: SiteContent = {
  settings: { description: emptyText, footer: emptyText },
  profile: {
    name: "",
    headline: emptyText,
    roles: { en: [], fr: [] },
    location: emptyText,
    bio: emptyText,
    photo: null,
    photoAlt: emptyText,
    languages: [],
    links: [],
    availability: defaultAvailability
  },
  sections: [{ _tag: "Hero", id: "home", visible: true }],
  experiences: [],
  projects: [],
  projectCategories: [],
  skillGroups: [],
  pages: [],
  cv: emptyCv
}

/** Every media id the content references. */
export const referencedMedia = (content: Pick<SiteContent, "profile" | "projects">): ReadonlySet<MediaId> => {
  const ids = new Set<MediaId>()
  if (content.profile.photo !== null) ids.add(content.profile.photo)
  for (const project of content.projects) {
    if (project.cover !== null) ids.add(project.cover)
    for (const id of project.gallery) ids.add(id)
  }
  return ids
}
