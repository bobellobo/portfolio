/**
 * One-time import of the old Vue site's content (`resume/content/json`).
 * Decodes the legacy files with Schemas, then maps them onto `SiteContent`.
 * Run through `scripts/import-legacy.ts`.
 */
import { Effect, Schema } from "effect"
import type {
  Experience,
  Link,
  Page,
  Project,
  Section,
  SiteContent,
  SkillGroup,
  YearMonth
} from "../../domain/Content.ts"
import { defaultAvailability, emptyCv, SiteContent as SiteContentSchema } from "../../domain/Content.ts"
import type { MediaId } from "../../domain/Media.ts"

// ---------------------------------------------------------------------------
// Legacy shapes (only the fields the import reads)
// ---------------------------------------------------------------------------

const L = <S extends Schema.Top>(schema: S) => Schema.Struct({ en: schema, fr: schema })
const Strings = Schema.Array(Schema.String)

export const LegacyProfile = Schema.Struct({
  contact: Schema.Struct({
    email: Schema.String,
    phone: Schema.String,
    linkedin: Schema.String,
    github: Schema.String
  }),
  content: L(Schema.Struct({
    fullName: Schema.String,
    roles: Strings,
    universityLabel: Schema.String,
    skillsTitle: Schema.String,
    exportRole: Schema.String,
    photoAlt: Schema.String,
    footerCopyright: Schema.String,
    exportDescription: Schema.String,
    overview: Schema.Struct({
      currentLocation: Schema.String,
      phoneLabel: Schema.String,
      emailLabel: Schema.String,
      linkedinLabel: Schema.String,
      githubLabel: Schema.String,
      spokenLanguages: Schema.Array(Schema.Struct({ code: Schema.String, level: Schema.String }))
    })
  })),
  experiences: Schema.Array(Schema.Struct({
    content: L(Schema.Struct({
      period: Schema.String,
      role: Schema.String,
      company: Schema.String,
      location: Schema.optional(Schema.String),
      description: Schema.optional(Schema.String),
      technologies: Schema.optional(Strings),
      languages: Schema.optional(Strings),
      sections: Schema.optional(Schema.Array(Schema.Struct({
        title: Schema.String,
        description: Schema.String,
        technologies: Schema.optional(Strings)
      })))
    }))
  })),
  skills: Schema.Array(Schema.Struct({
    id: Schema.String,
    content: L(Schema.Struct({
      title: Schema.String,
      items: Schema.Array(Schema.Struct({ text: Schema.String, isJoke: Schema.optional(Schema.Boolean) }))
    }))
  }))
})

export const LegacyProjects = Schema.Array(Schema.Struct({
  slug: Schema.String,
  content: L(Schema.Struct({
    title: Schema.String,
    description: Schema.String,
    shortDescription: Schema.String,
    article: Schema.String
  })),
  location: L(Schema.String),
  icon: Schema.String,
  thumbnail: Schema.String,
  gallery: Strings,
  technologies: Strings,
  keywords: Strings,
  links: Schema.Array(Schema.Struct({ label: L(Schema.String), url: Schema.String }))
}))

export const LegacyEnsc = Schema.Struct({
  website: Schema.String,
  content: L(Schema.Struct({
    title: Schema.String,
    description: Schema.String,
    article: Schema.String,
    location: Schema.String,
    founded: Schema.String,
    programs: Strings
  }))
})

export const LegacyMessages = Schema.Struct({
  experience: Schema.Struct({ title: Schema.String }),
  projects: Schema.Struct({ title: Schema.String })
})

export interface Legacy {
  readonly profile: typeof LegacyProfile.Type
  readonly projects: typeof LegacyProjects.Type
  readonly ensc: typeof LegacyEnsc.Type
  readonly messages: { readonly en: typeof LegacyMessages.Type; readonly fr: typeof LegacyMessages.Type }
}

/** The legacy profile photo, imported by the old Hero component rather than listed in JSON. */
export const legacyPhoto = "images/bibi.jpeg"

export class LegacyImportError extends Schema.TaggedError<LegacyImportError>()("LegacyImportError", {
  reason: Schema.String
}) {}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const both = <A>(f: (locale: "en" | "fr") => A) => ({ en: f("en"), fr: f("fr") })

/** Old content stored line breaks as literal `\n`. */
const normalize = (text: string) => text.replace(/\r\n/g, "\n").replace(/\\n/g, "\n").trim()

const kebab = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")

const months: Record<string, string> = {
  jan: "01",
  feb: "02",
  mar: "03",
  apr: "04",
  may: "05",
  jun: "06",
  jul: "07",
  aug: "08",
  sep: "09",
  oct: "10",
  nov: "11",
  dec: "12"
}

/** "Sept 2022 — Aug 2023" → ["2022-09", "2023-08"]; "Now" → null. English periods only. */
export const parsePeriod = (period: string) =>
  Effect.gen(function*() {
    const parts = period.split(/\s*[-—–]\s*/)
    const month = (value: string) => {
      const match = /^([a-z]+)\.?\s+(\d{4})$/i.exec(value.trim())
      const mm = match === null ? undefined : months[match[1]!.slice(0, 3).toLowerCase()]
      return match === null || mm === undefined ? undefined : `${match[2]}-${mm}` as YearMonth
    }
    const start = parts[0] === undefined ? undefined : month(parts[0])
    const endText = parts[1]?.trim() ?? ""
    const end = /^(now|present|today)$/i.test(endText) ? null : month(endText)
    if (parts.length !== 2 || start === undefined || end === undefined) {
      return yield* new LegacyImportError({ reason: `Unreadable period "${period}"` })
    }
    return { start, end }
  })

/** Legacy spoken languages used flag (country) codes. */
const countryToLanguage: Record<string, string> = { gb: "en", us: "en", fr: "fr", it: "it", es: "es", de: "de" }
const toLanguage = (code: string) => {
  const lower = code.trim().toLowerCase()
  return countryToLanguage[lower] ?? lower
}

/** Lucide renamed some icons since the old site was built. */
const legacyIcons: Record<string, string> = { "music-2": "music" }

const basename = (path: string) => path.split("/").pop() ?? path

/** Every image the legacy content references, as file names under `content/images`. */
export const legacyImages = (legacy: Legacy): ReadonlyArray<string> => {
  const names = new Set<string>([basename(legacyPhoto)])
  for (const project of legacy.projects) {
    if (project.thumbnail !== "") names.add(basename(project.thumbnail))
    for (const image of project.gallery) if (image.trim() !== "") names.add(basename(image))
  }
  return [...names]
}

// ---------------------------------------------------------------------------
// Mapping
// ---------------------------------------------------------------------------

/**
 * Maps legacy content onto the new model. `media` maps each file name from
 * `legacyImages` to its stored id.
 */
export const fromLegacy = (legacy: Legacy, media: ReadonlyMap<string, MediaId>) =>
  Effect.gen(function*() {
    const image = (path: string) =>
      Effect.gen(function*() {
        const id = media.get(basename(path))
        if (id === undefined) return yield* new LegacyImportError({ reason: `Missing image "${path}"` })
        return id
      })
    const { profile: p, ensc } = legacy
    const t = p.content

    const schoolLink = (locale: "en" | "fr") => `[${t[locale].universityLabel}](${ensc.website})`

    const links: Array<Link> = [
      {
        label: both((l) => t[l].universityLabel),
        href: ensc.website,
        icon: "graduation-cap",
        profile: false
      },
      { label: both((l) => t[l].overview.emailLabel), href: `mailto:${p.contact.email}`, icon: "mail", profile: false },
      { label: both((l) => t[l].overview.phoneLabel), href: `tel:${p.contact.phone}`, icon: "phone", profile: false },
      {
        label: both((l) => t[l].overview.linkedinLabel),
        href: p.contact.linkedin,
        icon: "briefcase-business",
        profile: true
      },
      {
        label: both((l) => t[l].overview.githubLabel),
        href: p.contact.github,
        icon: "git-pull-request-draft",
        profile: true
      }
    ]

    const experiences: Array<Experience> = []
    for (const legacyExperience of p.experiences) {
      const { en, fr } = legacyExperience.content
      const { start, end } = yield* parsePeriod(en.period)
      const highlights = (en.sections ?? []).map((section, index) => {
        const frSection = fr.sections?.[index] ?? section
        return {
          title: { en: section.title, fr: frSection.title },
          description: { en: normalize(section.description), fr: normalize(frSection.description) },
          technologies: section.technologies ?? []
        }
      })
      experiences.push({
        id: `${kebab(en.company)}-${start}`,
        role: { en: en.role, fr: fr.role },
        company: en.company,
        location: { en: en.location ?? "", fr: fr.location ?? en.location ?? "" },
        start,
        end,
        workLanguages: (en.languages ?? []).map(toLanguage),
        summary: { en: normalize(en.description ?? ""), fr: normalize(fr.description ?? "") },
        technologies: en.technologies ?? [],
        highlights
      })
    }

    const projects: Array<Project> = []
    for (const legacyProject of legacy.projects) {
      const { en, fr } = legacyProject.content
      const gallery: Array<MediaId> = []
      for (const path of legacyProject.gallery) {
        if (path.trim() !== "") gallery.push(yield* image(path))
      }
      projects.push({
        id: legacyProject.slug,
        slug: legacyProject.slug,
        title: { en: en.title, fr: fr.title },
        summary: { en: normalize(en.shortDescription), fr: normalize(fr.shortDescription) },
        // The old project page showed `description` as an intro above the article.
        body: {
          en: `${normalize(en.description)}\n\n${normalize(en.article)}`,
          fr: `${normalize(fr.description)}\n\n${normalize(fr.article)}`
        },
        context: legacyProject.location,
        icon: legacyIcons[legacyProject.icon] ?? legacyProject.icon,
        cover: legacyProject.thumbnail === "" ? null : yield* image(legacyProject.thumbnail),
        gallery,
        technologies: legacyProject.technologies.map((s) => s.trim()).filter((s) => s !== ""),
        tags: legacyProject.keywords.map((s) => s.trim()).filter((s) => s !== ""),
        links: legacyProject.links
          .filter((link) => link.url.trim() !== "" && link.url.trim() !== "#")
          .map((link) => ({ label: link.label, href: link.url.trim(), icon: null, profile: false })),
        featured: false,
        categories: []
      })
    }

    const skillGroups: Array<SkillGroup> = p.skills.map((group) => ({
      id: kebab(group.id),
      title: { en: group.content.en.title, fr: group.content.fr.title },
      items: group.content.en.items.map((item, index) => ({
        text: { en: item.text, fr: group.content.fr.items[index]?.text ?? item.text },
        joke: item.isJoke === true
      }))
    }))

    const enscBody = (locale: "en" | "fr") => {
      const c = ensc.content[locale]
      const labels = locale === "en"
        ? { location: "Location", founded: "Founded", programs: "Focus areas", visit: "Visit the official website" }
        : { location: "Lieu", founded: "Fondée en", programs: "Domaines", visit: "Visiter le site officiel" }
      return [
        normalize(c.description),
        normalize(c.article),
        [
          `- **${labels.location}:** ${c.location}`,
          `- **${labels.founded}:** ${c.founded}`,
          `- **${labels.programs}:** ${c.programs.join(", ")}`
        ].join("\n"),
        `[${labels.visit}](${ensc.website})`
      ].join("\n\n")
    }
    const pages: Array<Page> = [{
      id: "ensc",
      slug: "ensc",
      title: { en: ensc.content.en.title, fr: ensc.content.fr.title },
      body: both(enscBody),
      listed: false
    }]

    const sections: Array<Section> = [
      { _tag: "Hero", id: "home", visible: true },
      { _tag: "Experience", id: "experience", visible: true, title: both((l) => legacy.messages[l].experience.title) },
      { _tag: "Projects", id: "projects", visible: true, title: both((l) => legacy.messages[l].projects.title) },
      { _tag: "Skills", id: "skills", visible: true, title: both((l) => t[l].skillsTitle) }
    ]

    const content: SiteContent = {
      settings: {
        description: both((l) => `${t[l].fullName} — ${t[l].exportRole}`),
        footer: both((l) => t[l].footerCopyright)
      },
      profile: {
        name: t.en.fullName,
        headline: both((l) => t[l].exportRole),
        roles: both((l) => t[l].roles),
        location: both((l) => t[l].overview.currentLocation),
        bio: both((l) => normalize(t[l].exportDescription).replace("{university}", schoolLink(l))),
        photo: yield* image(legacyPhoto),
        photoAlt: both((l) => t[l].photoAlt),
        languages: t.en.overview.spokenLanguages.map((language, index) => ({
          code: toLanguage(language.code),
          level: { en: language.level, fr: t.fr.overview.spokenLanguages[index]?.level ?? language.level }
        })),
        links,
        availability: defaultAvailability
      },
      sections,
      experiences,
      projects,
      projectCategories: [],
      skillGroups,
      pages,
      // The old CV text is the bio, which the CV shows when its own summary is empty.
      cv: emptyCv
    }

    // Runs the model's checks (patterns, unique ids) on the result.
    return yield* Schema.decodeEffect(SiteContentSchema)(content).pipe(
      Effect.mapError((error) => new LegacyImportError({ reason: `Imported content is invalid: ${error.message}` }))
    )
  })
