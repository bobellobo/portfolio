import type { MediaSize, Published } from "#domain/Content"
import type { Locale } from "#domain/Locale"
import { uiText } from "#domain/UiText"
import type { Html } from "effect/ui/html"
import { Icon } from "../Icon.ts"
import { MediaImage } from "../MediaImage.ts"
import { BentoGrid, LinkTile, SectionHeading, Tag } from "../primitives.ts"

/** Bento rhythm: the first card and every fourth one are wide. */
const spanOf = (index: number, featured: boolean) => featured || index % 4 === 0 ? "sm:col-span-4" : "sm:col-span-2"

export const ProjectsSection = <M>(
  h: Html.H<M>,
  options: {
    readonly id: string
    readonly title: string
    readonly projects: ReadonlyArray<Published.Project>
    readonly media: Readonly<Record<string, MediaSize>>
    readonly locale: Locale
    readonly hrefOf: (project: Published.Project) => string
  }
) => {
  const { locale } = options
  const t = uiText(locale)
  return h.section
    .attr("id", options.id)
    .attr("aria-labelledby", `${options.id}-title`)
    .class("scroll-mt-20")
    .children(
      SectionHeading(h, { id: options.id, title: options.title, command: "ls -la" }),
      BentoGrid(h).children(options.projects.map((project, index) => {
        const wide = spanOf(index, project.featured) === "sm:col-span-4"
        return LinkTile(h, options.hrefOf(project), { flush: true })
          .attr("aria-label", `${project.title[locale]}: ${t.viewProject}`)
          .class(`reveal flex flex-col ${spanOf(index, project.featured)}`)
          .children(
            project.cover === null
              ? null
              : h.div
                // Shared with the project page: the cover morphs into its hero.
                .attr("style", `view-transition-name: cover-${project.slug}; view-transition-class: cover`)
                .class(`relative overflow-hidden border-b border-border ${wide ? "aspect-[21/9]" : "aspect-video"}`)
                .children(
                  MediaImage(h, { id: project.cover, sizes: options.media, alt: "" })
                    .class("size-full object-cover transition duration-500 ease-standard group-hover:scale-[1.04]")
                ),
            h.div
              .class("flex flex-1 flex-col gap-3 p-5")
              .children(
                h.div
                  .class("flex items-start justify-between gap-3")
                  .children(
                    h.div
                      .class("flex items-center gap-2.5")
                      .children(
                        h.span
                          .class(
                            "flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-raised text-accent"
                          )
                          .children(Icon(h, project.icon)),
                        h.h3
                          .attr("style", `view-transition-name: title-${project.slug}; view-transition-class: title`)
                          .class("font-semibold leading-snug text-fg")
                          .children(project.title[locale])
                      ),
                    Icon(h, "arrow-up-right", "size-4 text-subtle transition group-hover:text-accent")
                  ),
                h.p.class("text-sm leading-relaxed text-muted").children(project.summary[locale]),
                h.ul
                  .class("mt-auto flex flex-wrap gap-1.5 pt-1")
                  .children(
                    project.technologies.slice(0, wide ? 5 : 3).map((tech) => h.li.children(Tag(h).children(tech)))
                  )
              )
          )
      }))
    )
}
