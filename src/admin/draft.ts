/**
 * Pure helpers for editing the draft: list operations, new items with
 * unused ids, translation gaps and the problems that keep a draft from
 * being saved.
 */
import {
  type Experience,
  type Page,
  type Project,
  type ProjectCategory,
  type Section,
  SiteContent,
  type SkillGroup,
  type Text
} from "#domain/Content"
import { type AdminArea, AdminRoute } from "#routes"
import { Schema } from "effect"

export const emptyText: Text = { en: "", fr: "" }

// ---------------------------------------------------------------------------
// Lists
// ---------------------------------------------------------------------------

export const replaceAt = <A>(items: ReadonlyArray<A>, index: number, item: A): ReadonlyArray<A> =>
  items.map((current, i) => (i === index ? item : current))

export const removeAt = <A>(items: ReadonlyArray<A>, index: number): ReadonlyArray<A> =>
  items.filter((_, i) => i !== index)

/** Moves the item at `from` to `to`. Out-of-range moves change nothing. */
export const moveItem = <A>(items: ReadonlyArray<A>, from: number, to: number): ReadonlyArray<A> => {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items
  const next = [...items]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item!)
  return next
}

/** The first of `base`, `base-2`, `base-3`... not in `taken`. */
export const unusedId = (base: string, taken: Iterable<string>): string => {
  const used = new Set(taken)
  if (!used.has(base)) return base
  let n = 2
  while (used.has(`${base}-${n}`)) n++
  return `${base}-${n}`
}

/** `"Hello, World!"` → `"hello-world"`, for suggesting slugs from titles. */
export const slugify = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")

// ---------------------------------------------------------------------------
// New items
// ---------------------------------------------------------------------------

export const newExperience = (content: SiteContent, month: string): Experience => ({
  id: unusedId("new-experience", content.experiences.map((e) => e.id)),
  role: emptyText,
  company: "",
  location: emptyText,
  start: month,
  end: null,
  workLanguages: [],
  summary: emptyText,
  technologies: [],
  highlights: []
})

export const newProject = (content: SiteContent): Project => {
  const id = unusedId("new-project", content.projects.flatMap((p) => [p.id, p.slug]))
  return {
    id,
    slug: id,
    title: emptyText,
    summary: emptyText,
    body: emptyText,
    context: emptyText,
    icon: "folder-git-2",
    cover: null,
    gallery: [],
    technologies: [],
    tags: [],
    links: [],
    featured: false,
    categories: []
  }
}

export const newPage = (content: SiteContent): Page => {
  const id = unusedId("new-page", content.pages.flatMap((p) => [p.id, p.slug]))
  return { id, slug: id, title: emptyText, body: emptyText, listed: false }
}

export const newProjectCategory = (content: SiteContent): ProjectCategory => ({
  id: unusedId("new-category", content.projectCategories.map((c) => c.id)),
  title: emptyText
})

export const newSkillGroup = (content: SiteContent): SkillGroup => ({
  id: unusedId("new-group", content.skillGroups.map((g) => g.id)),
  title: emptyText,
  items: []
})

export const SectionKind = Schema.Literals(["Hero", "Experience", "Projects", "Skills", "Markdown"])
export type SectionKind = typeof SectionKind.Type

export const newSection = (content: SiteContent, kind: SectionKind): Section => {
  const base =
    { Hero: "home", Experience: "experience", Projects: "projects", Skills: "skills", Markdown: "about" }[kind]
  const id = unusedId(base, content.sections.map((s) => s.id))
  switch (kind) {
    case "Hero":
      return { _tag: "Hero", id, visible: true }
    case "Markdown":
      return { _tag: "Markdown", id, visible: true, title: emptyText, body: emptyText }
    default:
      return { _tag: kind, id, visible: true, title: emptyText }
  }
}

// ---------------------------------------------------------------------------
// Translations
// ---------------------------------------------------------------------------

/** The locale left empty when the other one has text, if any. */
export const missingLocale = (text: Text): "en" | "fr" | null => {
  const en = text.en.trim() !== ""
  const fr = text.fr.trim() !== ""
  return en === fr ? null : en ? "fr" : "en"
}

// ---------------------------------------------------------------------------
// Problems
// ---------------------------------------------------------------------------

/** Why the draft can't be saved: where, and what to fix. */
export interface Problem {
  /** Readable location, such as `Projects › Robot arm › slug`. */
  readonly where: string
  readonly message: string
  /** The page to fix it on. */
  readonly href: string
}

const standard = Schema.toStandardSchemaV1(SiteContent)

const areaOf: Record<string, AdminArea> = {
  profile: "profile",
  settings: "settings",
  sections: "sections",
  experiences: "experiences",
  projects: "projects",
  projectCategories: "projects",
  skillGroups: "skills",
  pages: "pages",
  cv: "cv"
}

const areaTitle: Record<AdminArea, string> = {
  profile: "Profile",
  settings: "Settings",
  sections: "Sections",
  experiences: "Experience",
  projects: "Projects",
  skills: "Skills",
  pages: "Pages",
  media: "Media",
  releases: "Releases",
  cv: "CV"
}

const itemName = (content: SiteContent, key: string, index: number): string => {
  const title = (text: Text) => text.en || text.fr
  switch (key) {
    case "experiences": {
      const e = content.experiences[index]
      return e === undefined ? `#${index + 1}` : title(e.role) || e.company || e.id
    }
    case "projects": {
      const p = content.projects[index]
      return p === undefined ? `#${index + 1}` : title(p.title) || p.id
    }
    case "pages": {
      const p = content.pages[index]
      return p === undefined ? `#${index + 1}` : title(p.title) || p.id
    }
    case "skillGroups": {
      const g = content.skillGroups[index]
      return g === undefined ? `#${index + 1}` : title(g.title) || g.id
    }
    case "sections": {
      const s = content.sections[index]
      return s === undefined ? `#${index + 1}` : s.id
    }
    default:
      return `#${index + 1}`
  }
}

/** Every reason the content model rejects the draft. Empty when it can be saved. */
export const problemsOf = (content: SiteContent): ReadonlyArray<Problem> => {
  const result = standard["~standard"].validate(content)
  if (result instanceof Promise || result.issues === undefined) return []
  return result.issues.map((issue) => {
    const path = (issue.path ?? []).map((segment) =>
      typeof segment === "object" && segment !== null && "key" in segment ? segment.key : segment
    )
    const [head, second, ...rest] = path
    const area = areaOf[String(head)] ?? "profile"
    // Only the collections themselves have item pages (categories don't).
    const index = typeof second === "number" && (head === "experiences" || head === "projects" || head === "pages")
      ? second
      : undefined
    const href = index !== undefined && (area === "experiences" || area === "projects" || area === "pages")
      ? AdminRoute.AdminItem.href({ params: { area, index } })
      : AdminRoute.AdminArea.href({ params: { area } })
    const where = [
      areaTitle[area],
      ...(index === undefined
        ? (second === undefined ? [] : [String(second)])
        : [itemName(content, String(head), index)]),
      ...rest.map(String)
    ].join(" › ")
    return { where, message: issue.message, href }
  })
}
