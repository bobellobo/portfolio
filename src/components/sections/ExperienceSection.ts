import type { Published } from "#domain/Content"
import type { Locale } from "#domain/Locale"
import { formatPeriod, languageName, uiText } from "#domain/UiText"
import type { Html } from "effect/ui/html"
import { Icon } from "../Icon.ts"
import { SectionHeading, TagList, Tile } from "../primitives.ts"
import { Prose } from "../Prose.ts"

export const ExperienceSection = <M>(
  h: Html.H<M>,
  options: {
    readonly id: string
    readonly title: string
    readonly experiences: ReadonlyArray<Published.Experience>
    readonly locale: Locale
  }
) => {
  const { locale } = options
  const t = uiText(locale)
  return h.section
    .attr("id", options.id)
    .attr("aria-labelledby", `${options.id}-title`)
    .class("scroll-mt-20")
    .children(
      SectionHeading(h, { id: options.id, title: options.title, command: "git log --oneline" }),
      h.ol
        .class("relative flex flex-col gap-3 border-l border-border pl-6 sm:pl-8")
        .children(options.experiences.map((experience) =>
          h.li
            .class("reveal relative")
            .children(
              // Timeline node
              h.span
                .attr("aria-hidden", "true")
                .class(
                  `absolute top-6 -left-[calc(1.5rem+5px)] size-2.5 rounded-full border-2 sm:-left-[calc(2rem+5px)] ${
                    experience.end === null ? "border-accent bg-accent shadow-glow" : "border-border-strong bg-bg"
                  }`
                ),
              Tile(h)
                .class("flex flex-col gap-4")
                .children(
                  h.div
                    .class("flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4")
                    .children(
                      h.div.children(
                        h.h3.class("text-lg font-semibold text-fg").children(experience.role[locale]),
                        h.p
                          .class("text-sm text-muted")
                          .children(
                            h.span.class("text-fg").children(experience.company),
                            experience.location[locale] === "" ? "" : ` · ${experience.location[locale]}`
                          )
                      ),
                      h.p
                        .class("shrink-0 font-mono text-xs text-subtle")
                        .children(formatPeriod(experience.start, experience.end, locale))
                    ),
                  experience.summary[locale].blocks.length === 0 ? null : Prose(h, experience.summary[locale], {
                    locale
                  }),
                  experience.highlights.length === 0 ? null : h.ul
                    .class("flex flex-col gap-3")
                    .children(experience.highlights.map((highlight) =>
                      h.li
                        .class("rounded-control border border-border/70 bg-raised/50 p-4")
                        .children(
                          h.p.class("font-medium text-fg").children(highlight.title[locale]),
                          h.div.class("mt-1").children(Prose(h, highlight.description[locale], { locale })),
                          highlight.technologies.length === 0
                            ? null
                            : h.div.class("mt-3").children(TagList(h, highlight.technologies))
                        )
                    )),
                  h.div
                    .class("flex flex-wrap items-center justify-between gap-3")
                    .children(
                      experience.technologies.length === 0 ? h.span : TagList(h, experience.technologies, "accent"),
                      experience.workLanguages.length === 0 ? null : h.p
                        .attr("title", t.workLanguages)
                        .class("flex items-center gap-1.5 font-mono text-xs text-subtle")
                        .children(
                          Icon(h, "languages", "size-3.5"),
                          experience.workLanguages.map((code) => languageName(code, locale)).join(" · ")
                        )
                    )
                )
            )
        ))
    )
}
