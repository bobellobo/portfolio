/**
 * Experience as a table of rows, newest first: period, position, a note in
 * the reading serif, and the place. Rules separate the rows; column labels
 * sit above them on wide screens. On phones each row stacks, the period and
 * the place sharing its first line.
 */
import type { Published } from "#domain/Content"
import { formatPeriodNumeric, uiText } from "#domain/UiText"
import type { Html } from "effect/ui/html"
import { ColumnLabels, rule, SectionHeading, TagList } from "../primitives.ts"
import { Prose } from "../Prose.ts"
import { cityOf, type ExperienceOptions, HighlightsDisclosure, WorkLanguages } from "./experience/shared.ts"

/** The rows' columns: two on phones, four on wide screens. */
const GRID = "grid-cols-[minmax(0,1fr)_auto] gap-x-6 md:grid-cols-[9rem_minmax(0,1.1fr)_minmax(0,2fr)_8rem] md:gap-x-8"

export const ExperienceSection = <M>(h: Html.H<M>, options: ExperienceOptions) => {
  const { locale, experiences } = options
  const t = uiText(locale)

  const row = (experience: Published.Experience) => {
    const roles = experience.highlights.length > 1 ? experience.highlights : []
    const city = cityOf(experience.location[locale])
    return h.li
      .class(`reveal ${rule} grid ${GRID} gap-y-3 py-6`)
      .children(
        h.p
          .class("font-mono text-xs leading-6 text-fg md:text-[0.8rem]")
          .children(formatPeriodNumeric(experience.start, experience.end, locale)),
        h.div
          .class("flex flex-col items-end gap-1 text-right md:col-start-4 md:row-start-1")
          .children(
            city === "" ? null : h.p.attr("title", experience.location[locale]).class("text-sm text-fg").children(
              h.span.attr("aria-hidden", "true").class("text-subtle").children("/"),
              city
            ),
            WorkLanguages(h, experience, locale)
          ),
        h.div
          .class("col-span-2 md:col-span-1 md:col-start-2 md:row-start-1")
          .children(
            h.h3.class("text-xl font-medium tracking-tight text-fg").children(experience.company),
            h.p.class("mt-1 text-sm text-subtle").children(experience.role[locale])
          ),
        h.div
          .class("col-span-2 flex flex-col gap-4 md:col-span-1 md:col-start-3 md:row-start-1")
          .children(
            experience.summary[locale].blocks.length === 0
              ? null
              : Prose(h, experience.summary[locale], { locale, size: "small" }),
            experience.technologies.length === 0 ? null : TagList(h, experience.technologies),
            HighlightsDisclosure(h, experience, locale, `${roles.length} ${t.roles}`)
          )
      )
  }

  return h.section
    .attr("id", options.id)
    .attr("aria-labelledby", `${options.id}-title`)
    .class("scroll-mt-20")
    .children(
      SectionHeading(h, { id: options.id, title: options.title, meta: t.positions(experiences.length) }),
      ColumnLabels(h, GRID, [t.period, t.position, t.note, t.place]).class("[&>span:last-child]:text-right"),
      h.ol.class("border-b border-fg").children(experiences.map(row))
    )
}
