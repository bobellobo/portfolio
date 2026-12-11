/**
 * Experience as a git graph with a journey: the main line runs down the
 * middle (left on mobile), each job is a commit, alternating sides; a job
 * with several roles branches off and merges back; moving city adds a ✈
 * marker on the line. The line draws itself as the section scrolls.
 */
import type { Published } from "#domain/Content"
import { formatPeriod, uiText } from "#domain/UiText"
import type { Html } from "effect/ui/html"
import { Icon } from "../../Icon.ts"
import { SectionHeading, TagList, Tile } from "../../primitives.ts"
import { Prose } from "../../Prose.ts"
import { cityOf, commitHash, type ExperienceOptions, HighlightsDisclosure, WorkLanguages } from "./shared.ts"

/** Row grid: [meta | graph | card] on desktop, [graph | content] on mobile. */
const ROW =
  "relative grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-4 md:grid-cols-[minmax(0,1fr)_4rem_minmax(0,1fr)] md:gap-x-0"

export const GitGraph = <M>(h: Html.H<M>, options: ExperienceOptions) => {
  const { locale, experiences } = options
  const t = uiText(locale)

  const commit = (experience: Published.Experience, index: number) => {
    const cardOnRight = index % 2 === 0
    const current = experience.end === null
    const roles = experience.highlights.length > 1 ? experience.highlights : []

    const node = h.div
      .class("relative col-start-1 row-span-2 md:col-start-2 md:row-span-1")
      .children(
        // Feature branch: out from the main line, along the card, back in.
        roles.length === 0 ? null : h.div
          .attr("aria-hidden", "true")
          .class(
            `absolute top-9 bottom-10 w-4 border-y-2 border-accent-2/50 left-1/2 border-r-2 rounded-r-xl ${
              cardOnRight
                ? ""
                : "md:right-1/2 md:left-auto md:border-r-0 md:border-l-2 md:rounded-r-none md:rounded-l-xl"
            }`
          )
          .children(roles.map((_, k) =>
            h.span
              .class(
                `absolute size-2 rounded-full bg-accent-2 -right-[5px] ${
                  cardOnRight ? "" : "md:right-auto md:-left-[5px]"
                }`
              )
              .attr("style", `top: calc(${((k + 1) / (roles.length + 1)) * 100}% - 4px)`)
          )),
        // The commit.
        h.span
          .attr("aria-hidden", "true")
          .class(
            "graph-commit absolute top-6 left-1/2 size-3.5 -translate-x-1/2 rounded-full border-2 border-accent bg-accent shadow-glow"
          ),
        current
          ? h.span
            .attr("aria-hidden", "true")
            .class("absolute top-6 left-1/2 size-3.5 -translate-x-1/2 animate-ping rounded-full bg-accent/50")
          : null
      )

    const meta = h.div
      .class(
        `col-start-2 flex flex-col gap-1.5 pt-4 pb-3 md:row-start-1 md:pb-0 ${
          cardOnRight ? "md:col-start-1 md:items-end md:pr-6 md:text-right" : "md:col-start-3 md:items-start md:pl-6"
        }`
      )
      .children(
        h.p
          .class("flex items-center gap-2 font-mono text-xs")
          .children(
            h.span.class("text-accent-2").children(commitHash(experience.id)),
            current
              ? h.span
                .class("rounded border border-accent/40 bg-accent/10 px-1.5 text-[0.65rem] text-accent")
                .children("HEAD → main")
              : null
          ),
        h.p.class("font-mono text-sm text-fg").children(formatPeriod(experience.start, experience.end, locale)),
        experience.location[locale] === "" ? null : h.p
          .class("flex items-center gap-1.5 text-sm text-muted")
          .children(Icon(h, "map-pin", "size-3.5 text-accent"), experience.location[locale]),
        WorkLanguages(h, experience, locale)
      )

    const card = h.div
      .class(`col-start-2 pb-2 md:row-start-1 ${cardOnRight ? "md:col-start-3 md:pl-6" : "md:col-start-1 md:pr-6"}`)
      .children(
        Tile(h)
          .class("flex flex-col gap-3")
          .children(
            h.div.children(
              h.h3.class("text-lg font-semibold text-fg").children(experience.role[locale]),
              h.p.class("text-sm text-accent").children(experience.company)
            ),
            experience.summary[locale].blocks.length === 0
              ? null
              : Prose(h, experience.summary[locale], { locale }),
            experience.technologies.length === 0 ? null : TagList(h, experience.technologies, "accent"),
            HighlightsDisclosure(h, experience, locale, `${roles.length} ${t.roles}`)
          )
      )

    return h.li.class(`reveal ${ROW}`).children(node, meta, card)
  }

  /** A ✈ marker where two consecutive jobs are in different cities. */
  const relocation = (newer: Published.Experience, older: Published.Experience) => {
    const from = cityOf(older.location[locale])
    const to = cityOf(newer.location[locale])
    if (from === "" || to === "" || from === to) return null
    return h.li
      .attr("aria-hidden", "true")
      .class("relative flex py-1 md:justify-center")
      .children(
        // One pill on the line: the plane and the move, on a solid background.
        h.span
          .class(
            "z-10 inline-flex items-center gap-2 rounded-full border border-border bg-bg py-1 pr-3 pl-1 font-mono text-xs text-subtle"
          )
          .children(
            h.span
              .class("flex size-5 items-center justify-center rounded-full bg-accent-2/15 text-accent-2")
              .children(Icon(h, "plane", "size-3 -rotate-45")),
            from,
            h.span.class("text-accent-2").children("→"),
            to
          )
      )
  }

  return h.section
    .attr("id", options.id)
    .attr("aria-labelledby", `${options.id}-title`)
    .class("scroll-mt-20")
    .children(
      SectionHeading(h, { id: options.id, title: options.title, command: "git log --graph" }),
      h.div
        .attr("style", "view-timeline-name: --graph")
        .class("relative")
        .children(
          // The main branch: a faint track, and the accent fill drawn by scrolling.
          h.div
            .attr("aria-hidden", "true")
            .class("absolute top-6 bottom-6 left-[0.875rem] w-0.5 -translate-x-1/2 bg-border md:left-1/2"),
          h.div
            .attr("aria-hidden", "true")
            .class(
              "graph-fill absolute top-6 bottom-6 left-[0.875rem] w-0.5 -translate-x-1/2 bg-gradient-to-b from-accent via-accent to-accent-2 shadow-glow md:left-1/2"
            ),
          h.ol
            .class("relative flex flex-col gap-6")
            .children(experiences.flatMap((experience, index) => {
              const older = experiences[index + 1]
              return [commit(experience, index), older === undefined ? null : relocation(experience, older)]
            }))
        )
    )
}
