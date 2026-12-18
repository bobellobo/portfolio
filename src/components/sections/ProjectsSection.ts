/**
 * Projects as an index of numbered rows, like a review's table of contents:
 * text on the left (number and context, title, summary, technologies), the
 * cover on the right, in black and white until the row is hovered. Each row
 * is one link to the project page; featured projects get a larger cover.
 */
import type { MediaSize, Published } from "#domain/Content"
import type { Locale } from "#domain/Locale"
import { uiText } from "#domain/UiText"
import type { Html } from "effect/ui/html"
import { MediaImage } from "../MediaImage.ts"
import { rule, SectionHeading, TagList, twoDigits } from "../primitives.ts"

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
  const { locale, projects } = options
  const t = uiText(locale)

  const row = (project: Published.Project, index: number) => {
    const columns = project.cover === null
      ? ""
      : project.featured
      ? "md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]"
      : "md:grid-cols-[minmax(0,1fr)_16rem] lg:grid-cols-[minmax(0,1fr)_22rem]"
    return h.li
      .class(`reveal ${rule}`)
      .children(
        h.a
          .attr("href", options.hrefOf(project))
          .attr("aria-label", `${project.title[locale]}: ${t.viewProject}`)
          .class(`group grid gap-x-10 gap-y-5 py-6 sm:py-8 ${columns}`)
          .children(
            h.div
              .class("flex flex-col gap-3")
              .children(
                h.p
                  .class("flex flex-wrap gap-x-3 font-mono text-xs text-subtle")
                  .children(
                    h.span.class("text-fg").children(twoDigits(index + 1)),
                    project.context[locale] === "" ? null : h.span.children(project.context[locale])
                  ),
                h.h3
                  .attr("style", `view-transition-name: title-${project.slug}; view-transition-class: title`)
                  .class(
                    `self-start font-medium tracking-tight text-fg underline decoration-transparent decoration-1 underline-offset-[0.2em] transition group-hover:decoration-fg ${
                      project.featured ? "text-4xl sm:text-5xl" : "text-3xl sm:text-4xl"
                    }`
                  )
                  .children(
                    project.title[locale],
                    h.span
                      .attr("aria-hidden", "true")
                      .class(
                        "ml-3 inline-block text-[0.6em] text-subtle no-underline transition group-hover:translate-x-1 group-hover:text-accent"
                      )
                      .children("→")
                  ),
                h.p.class("reading max-w-prose text-[1.0625rem] leading-[1.5] text-muted").children(
                  project.summary[locale]
                ),
                project.technologies.length === 0
                  ? null
                  : TagList(h, project.technologies.slice(0, 5)).class("mt-auto pt-1")
              ),
            project.cover === null
              ? null
              : h.div
                // Shared with the project page: the cover morphs into its hero.
                .attr("style", `view-transition-name: cover-${project.slug}; view-transition-class: cover`)
                .class("aspect-[4/3] overflow-hidden bg-raised")
                .children(
                  MediaImage(h, { id: project.cover, sizes: options.media, alt: "" })
                    .class(
                      "size-full object-cover grayscale transition duration-500 ease-standard group-hover:scale-[1.02] group-hover:grayscale-0"
                    )
                )
          )
      )
  }

  return h.section
    .attr("id", options.id)
    .attr("aria-labelledby", `${options.id}-title`)
    .class("scroll-mt-20")
    .children(
      SectionHeading(h, { id: options.id, title: options.title, meta: t.projects(projects.length) }),
      h.ol.class("border-b border-fg").children(projects.map(row))
    )
}
