import { MarkdownParser } from "effect/ui/html"
import type { MediaSize, PublishedContent, SiteContent } from "../domain/Content.ts"

type Localized<A> = { readonly en: A; readonly fr: A }

/**
 * Prepares a release for the public site: parses every Markdown field once,
 * on the server, and attaches image sizes. Lenient parsing keeps content
 * that has a problem (such as an unsupported link scheme) renderable; the
 * admin preview is where problems are reported.
 */
export const publishContent = (
  content: SiteContent,
  sizes: ReadonlyMap<string, MediaSize>
): PublishedContent => {
  const md = (value: Localized<string>) => ({
    en: MarkdownParser.parseMarkdownLenient(value.en).document,
    fr: MarkdownParser.parseMarkdownLenient(value.fr).document
  })

  const media: Record<string, MediaSize> = {}
  const ids = [
    content.profile.photo,
    ...content.projects.flatMap((project) => [project.cover, ...project.gallery])
  ]
  for (const id of ids) {
    const size = id === null ? undefined : sizes.get(id)
    if (id !== null && size !== undefined) media[id] = size
  }

  return {
    settings: content.settings,
    profile: { ...content.profile, bio: md(content.profile.bio) },
    sections: content.sections.map((section) =>
      section._tag === "Markdown" ? { ...section, body: md(section.body) } : section
    ),
    experiences: content.experiences.map((experience) => ({
      ...experience,
      summary: md(experience.summary),
      highlights: experience.highlights.map((highlight) => ({
        ...highlight,
        description: md(highlight.description)
      }))
    })),
    projects: content.projects.map((project) => ({ ...project, body: md(project.body) })),
    projectCategories: content.projectCategories,
    skillGroups: content.skillGroups,
    pages: content.pages.map((page) => ({ ...page, body: md(page.body) })),
    media,
    cv: { en: content.cv.files.en !== null, fr: content.cv.files.fr !== null }
  }
}
