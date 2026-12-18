import type { Published } from "#domain/Content"
import type { Locale } from "#domain/Locale"
import { languageName, uiText } from "#domain/UiText"
import type { Html } from "effect/ui/html"
import { Icon } from "../../Icon.ts"
import { hairline, TagList } from "../../primitives.ts"
import { Prose } from "../../Prose.ts"

export interface ExperienceOptions {
  readonly id: string
  readonly title: string
  readonly experiences: ReadonlyArray<Published.Experience>
  readonly locale: Locale
}

/** "Catania, Italy" → "Catania". */
export const cityOf = (location: string) => location.split(",")[0]?.trim() ?? location

/** `2022-05` → a month count, to measure spans. */
const monthIndex = (yearMonth: string) => {
  const [year, month] = yearMonth.split("-")
  return Number(year) * 12 + Number(month) - 1
}

/**
 * The career in one line, for the hero's dimension line:
 * "Bordeaux ⇄ Catania", "4 years", "4 positions". Places in the order they
 * were first lived in. Years run from the first start to the latest known
 * date (an end, or the start of the current job): no clock, so the server
 * and the browser agree.
 */
export const careerFacts = (experiences: ReadonlyArray<Published.Experience>, locale: Locale) => {
  if (experiences.length === 0) return []
  const t = uiText(locale)
  const chronological = [...experiences].sort((a, b) => a.start.localeCompare(b.start))
  const cities = [...new Set(chronological.map((e) => cityOf(e.location[locale])).filter((city) => city !== ""))]
  const first = Math.min(...experiences.map((e) => monthIndex(e.start)))
  const last = Math.max(...experiences.map((e) => monthIndex(e.end ?? e.start)))
  const years = Math.max(1, Math.round((last - first) / 12))
  return [
    ...(cities.length === 0 ? [] : [cities.join(cities.length === 2 ? " ⇄ " : " → ")]),
    t.years(years),
    t.positions(experiences.length)
  ]
}

/** Working languages as mono codes: "IT · EN · FR", full names on hover. */
export const WorkLanguages = <M>(h: Html.H<M>, experience: Published.Experience, locale: Locale) =>
  experience.workLanguages.length === 0 ? null : h.ul
    .attr("aria-label", uiText(locale).workLanguages)
    .class("flex flex-wrap gap-x-1.5 font-mono text-[0.7rem] uppercase text-subtle")
    .children(experience.workLanguages.map((code, index) =>
      h.li
        .attr("title", languageName(code, locale))
        .children(index === 0 ? null : h.span.attr("aria-hidden", "true").class("mr-1.5").children("·"), code)
    ))

/** A highlight: title, description, its technologies. A sub-row under a hairline. */
export const Highlight = <M>(h: Html.H<M>, highlight: Published.Experience["highlights"][number], locale: Locale) =>
  h.li
    .class(`${hairline} flex flex-col gap-2 pt-4`)
    .children(
      h.p.class("font-medium text-fg").children(highlight.title[locale]),
      highlight.description[locale].blocks.length === 0
        ? null
        : Prose(h, highlight.description[locale], { locale, size: "small" }),
      highlight.technologies.length === 0 ? null : TagList(h, highlight.technologies)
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
        only.description[locale].blocks.length === 0
          ? null
          : Prose(h, only.description[locale], { locale, size: "small" }),
        only.technologies.length === 0 ? null : TagList(h, only.technologies)
      )
  }
  return h.details
    .class("expand group/details")
    .children(
      h.summary
        .class("flex flex-col gap-3 text-subtle transition hover:text-fg")
        .children(
          // The roles by name while closed; open, the list below repeats them with details.
          h.ul
            .class("reading flex flex-col text-[1.0625rem] leading-[1.5] text-muted group-open/details:hidden")
            .children(experience.highlights.map((hl) => h.li.children(hl.title[locale]))),
          h.span.class("inline-flex items-center gap-1.5 font-mono text-xs").children(
            Icon(h, "plus", "size-3.5 transition-transform duration-300 group-open/details:rotate-45"),
            label
          )
        ),
      h.ul.class("mt-4 flex flex-col gap-4").children(experience.highlights.map((hl) => Highlight(h, hl, locale)))
    )
}
