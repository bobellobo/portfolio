import type { Published } from "#domain/Content"
import type { Locale } from "#domain/Locale"
import { languageName } from "#domain/UiText"
import type { Html } from "effect/ui/html"
import { Icon } from "../../Icon.ts"
import { TagList } from "../../primitives.ts"
import { Prose } from "../../Prose.ts"

export interface ExperienceOptions {
  readonly id: string
  readonly title: string
  readonly experiences: ReadonlyArray<Published.Experience>
  readonly locale: Locale
}

/** A short, stable, git-like hash of an id (FNV-1a), for decoration only. */
export const commitHash = (id: string) => {
  let hash = 0x811c9dc5
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, "0").slice(0, 7)
}

/** "Catania, Italy" → "Catania". */
export const cityOf = (location: string) => location.split(",")[0]?.trim() ?? location

/** Working languages as small mono chips: "it · en · fr" with full names on hover. */
export const WorkLanguages = <M>(h: Html.H<M>, experience: Published.Experience, locale: Locale) =>
  experience.workLanguages.length === 0 ? null : h.ul
    .class("flex flex-wrap items-center gap-1")
    .children(experience.workLanguages.map((code) =>
      h.li
        .attr("title", languageName(code, locale))
        .class("rounded border border-border px-1.5 font-mono text-[0.65rem] uppercase text-subtle")
        .children(code)
    ))

/** A highlight: title, description, its technologies. */
export const Highlight = <M>(h: Html.H<M>, highlight: Published.Experience["highlights"][number], locale: Locale) =>
  h.li
    .class("rounded-control border border-border/70 bg-raised/50 p-4")
    .children(
      h.p.class("font-medium text-fg").children(highlight.title[locale]),
      h.div.class("mt-1").children(Prose(h, highlight.description[locale], { locale })),
      highlight.technologies.length === 0 ? null : h.div.class("mt-3").children(TagList(h, highlight.technologies))
    )

/**
 * Highlights: a single one shows inline (its description and technologies);
 * several sit behind a smoothly opening <details>, with a count.
 */
export const HighlightsDisclosure = <M>(
  h: Html.H<M>,
  experience: Published.Experience,
  locale: Locale,
  label: string
) => {
  const [only, ...rest] = experience.highlights
  if (only === undefined) return null
  if (rest.length === 0) {
    return h.div
      .class("flex flex-col gap-3")
      .children(
        only.description[locale].blocks.length === 0 ? null : Prose(h, only.description[locale], { locale }),
        only.technologies.length === 0 ? null : TagList(h, only.technologies)
      )
  }
  return h.details
    .class("expand group/details")
    .children(
      h.summary
        .class(
          "inline-flex items-center gap-1.5 rounded-control font-mono text-xs text-muted transition hover:text-accent"
        )
        .children(
          Icon(h, "chevron-right", "size-3.5 transition-transform group-open/details:rotate-90"),
          label
        ),
      h.ul.class("mt-3 flex flex-col gap-3").children(experience.highlights.map((hl) => Highlight(h, hl, locale)))
    )
}
