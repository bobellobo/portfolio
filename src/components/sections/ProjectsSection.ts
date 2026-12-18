/**
 * Projects as an index of numbered rows, like a review's table of contents:
 * text on the left (number and context, title, summary, technologies), the
 * cover on the right, in black and white until the row is hovered. Each row
 * is one link to the project page; featured projects get a larger cover.
 *
 * Above the rows, a filter bar in the manner of a review's index: a
 * "Category" column that opens the project categories as rows with their
 * counts, and a search field. Only the first few projects show until "Show
 * all" (a search shows every match). The filter, the search and the expanded
 * list live in the URL; the page owns them and passes them here with the
 * messages to change them.
 */
import type { MediaSize, Published } from "#domain/Content"
import type { Locale } from "#domain/Locale"
import { uiText } from "#domain/UiText"
import type { Html } from "effect/ui/html"
import { Icon } from "../Icon.ts"
import { MediaImage } from "../MediaImage.ts"
import { rule, SectionHeading, TagList, twoDigits } from "../primitives.ts"

/** How many projects show before "Show all". */
export const collapsedCount = 6

export interface CategoryCount {
  readonly id: string
  readonly title: string
  readonly count: number
}

/** The categories at least one project is in, in their own order, with how many projects each has. */
export const usedCategories = (
  projects: ReadonlyArray<Published.Project>,
  categories: ReadonlyArray<Published.ProjectCategory>,
  locale: Locale
): ReadonlyArray<CategoryCount> =>
  categories
    .map((category) => ({
      id: category.id,
      title: category.title[locale] || category.id,
      count: projects.filter((project) => project.categories.includes(category.id)).length
    }))
    .filter((category) => category.count > 0)

/** Lower case, without accents: "Évaluation" → "evaluation". */
const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()

/** The words of a search, normalized. */
export const searchWords = (query: string) => normalize(query).split(/\s+/).filter((word) => word !== "")

/** Whether every word appears in the project's title, summary, context, technologies or keywords. */
const matchesSearch = (project: Published.Project, words: ReadonlyArray<string>, locale: Locale) => {
  if (words.length === 0) return true
  const haystack = normalize(
    [
      project.title[locale],
      project.summary[locale],
      project.context[locale],
      ...project.technologies,
      ...project.tags
    ].join(" ")
  )
  return words.every((word) => haystack.includes(word))
}

/**
 * The projects to list: those in `category` (all of them when it's
 * `undefined` or no project is in it) that match the search, then the first
 * few unless `all` or searching. `category` is the one actually applied.
 */
export const visibleProjects = (
  projects: ReadonlyArray<Published.Project>,
  filter: { readonly category: string | undefined; readonly query: string; readonly all: boolean },
  locale: Locale
) => {
  const category = filter.category !== undefined &&
      projects.some((project) => project.categories.includes(filter.category!))
    ? filter.category
    : undefined
  const words = searchWords(filter.query)
  const matching = projects.filter((project) =>
    (category === undefined || project.categories.includes(category)) && matchesSearch(project, words, locale)
  )
  const searching = words.length > 0
  return {
    category,
    searching,
    matching,
    shown: filter.all || searching ? matching : matching.slice(0, collapsedCount)
  }
}

export const ProjectsSection = <M>(
  h: Html.H<M>,
  options: {
    readonly id: string
    readonly title: string
    readonly projects: ReadonlyArray<Published.Project>
    readonly categories: ReadonlyArray<Published.ProjectCategory>
    readonly media: Readonly<Record<string, MediaSize>>
    readonly locale: Locale
    readonly hrefOf: (project: Published.Project) => string
    readonly filter: {
      readonly category: string | undefined
      readonly query: string
      readonly all: boolean
      /** Whether the list of categories is open. */
      readonly open: boolean
    }
    readonly on: {
      readonly toggledFilter: M
      readonly choseCategory: (category: string | undefined) => M
      readonly typedQuery: (query: string) => M
      readonly clearedFilters: M
      readonly toggledAll: (all: boolean) => M
    }
  }
) => {
  const { locale, projects, filter, on } = options
  const t = uiText(locale)
  const categories = usedCategories(projects, options.categories, locale)
  const { category: current, searching, matching, shown } = visibleProjects(projects, filter, locale)
  const filtered = current !== undefined || searching
  const currentTitle = categories.find((category) => category.id === current)?.title
  const panelId = `${options.id}-categories`

  const row = (project: Published.Project, index: number) => {
    const columns = project.cover === null
      ? ""
      : project.featured
      ? "md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]"
      : "md:grid-cols-[minmax(0,1fr)_16rem] lg:grid-cols-[minmax(0,1fr)_22rem]"
    return h.li
      .key(project.id)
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

  // One category of the open list: the name, then how many projects carry it.
  const choice = (value: string | undefined, label: string, count: number) => {
    const chosen = value === current
    return h.li.class("border-t border-border first:border-t-0").children(
      h.button
        .attr("type", "button")
        .attr("aria-pressed", chosen ? "true" : "false")
        .class(
          `flex w-full items-baseline justify-between gap-6 px-3 py-2.5 text-left transition hover:bg-raised ${
            chosen ? "text-accent" : "text-fg"
          }`
        )
        .on("click", on.choseCategory(value))
        .children(
          h.span.class("flex items-baseline gap-2 font-medium").children(
            label,
            chosen ? Icon(h, "check", "size-3.5 shrink-0 self-center") : null
          ),
          h.span.class("shrink-0 font-mono text-xs text-subtle").children(t.projects(count))
        )
    )
  }

  // The bar: the Category column (inverted while open) with a way out of
  // the category, the search, and how many projects match.
  const filterBar = projects.length <= 1 ? null : h.div
    .class("reveal border-t border-fg")
    .children(
      h.div
        .class("flex flex-wrap items-stretch font-mono text-xs")
        .children(
          categories.length === 0 ? null : h.div.class("flex items-stretch border-r border-border").children(
            h.button
              .attr("type", "button")
              .attr("aria-expanded", filter.open ? "true" : "false")
              .attr("aria-controls", panelId)
              .class(
                `flex min-h-10 items-center gap-2 px-3 transition ${
                  filter.open ? "bg-fg text-bg" : "text-fg hover:bg-raised"
                }`
              )
              .on("click", on.toggledFilter)
              .children(
                h.span.class(filter.open ? "" : "text-subtle").children(t.category),
                h.span.class("font-sans text-sm font-medium").children(currentTitle ?? t.allProjects),
                Icon(h, "chevron-down", `size-3.5 transition ${filter.open ? "rotate-180" : ""}`)
              ),
            current === undefined ? null : h.button
              .attr("type", "button")
              .attr("aria-label", t.clearFilter)
              .attr("title", t.clearFilter)
              .class("flex min-h-10 items-center px-2 text-subtle transition hover:text-accent")
              .on("click", on.choseCategory(undefined))
              .children(Icon(h, "x", "size-4"))
          ),
          // The field's value is the URL's: typing writes it there.
          h.label
            .class(
              "group/search flex min-h-10 min-w-0 flex-1 basis-48 items-center gap-2 px-3 text-subtle focus-within:text-fg"
            )
            .children(
              Icon(h, "search", "size-3.5 shrink-0"),
              h.input
                .attrs({
                  type: "search",
                  "aria-label": t.searchProjects,
                  placeholder: t.searchProjects,
                  autocomplete: "off",
                  spellcheck: "false"
                })
                .class(
                  "min-w-0 flex-1 bg-transparent font-sans text-sm text-fg outline-none placeholder:text-subtle [&::-webkit-search-cancel-button]:hidden"
                )
                .value(filter.query)
                .on("input", ({ value }) => on.typedQuery(value)),
              filter.query === "" ? null : h.button
                .attr("type", "button")
                .attr("aria-label", t.clearSearch)
                .attr("title", t.clearSearch)
                .class("flex items-center text-subtle transition hover:text-accent")
                .on("click", on.typedQuery(""))
                .children(Icon(h, "x", "size-4"))
            ),
          // The heading already gives the total: the bar gives the matches.
          h.p
            .attr("aria-live", "polite")
            .class("self-center px-3 text-subtle")
            .children(filtered ? t.shownOf(matching.length, projects.length) : null)
        ),
      filter.open && categories.length > 0
        ? h.ul
          .attr("id", panelId)
          .class("animate-swap-in border-t border-fg bg-surface")
          .children(
            choice(undefined, t.allProjects, projects.length),
            categories.map((category) => choice(category.id, category.title, category.count))
          )
        : null
    )

  // "Show all" under a collapsed list, "Show fewer" under an expanded one.
  // A search shows every match.
  const more = searching || matching.length <= collapsedCount ? null : h.button
    .attr("type", "button")
    .class(
      "group/more flex w-full items-baseline justify-between gap-6 border-b border-fg py-5 text-left text-fg transition hover:text-accent"
    )
    .on("click", on.toggledAll(!filter.all))
    .children(
      h.span.class("text-lg font-medium tracking-tight").children(
        filter.all ? t.showFewerProjects : t.showAllProjects(matching.length)
      ),
      h.span.class("flex items-center gap-3 font-mono text-xs text-subtle").children(
        t.shownOf(shown.length, matching.length),
        Icon(
          h,
          filter.all ? "arrow-up" : "arrow-down",
          `size-4 text-fg transition group-hover/more:text-accent ${
            filter.all ? "group-hover/more:-translate-y-0.5" : "group-hover/more:translate-y-0.5"
          }`
        )
      )
    )

  // Nothing matches: say so, with a way back to every project.
  const empty = matching.length > 0 ? null : h.div
    .class(`${rule} flex flex-wrap items-baseline justify-between gap-4 border-b border-fg py-10`)
    .children(
      h.p.class("reading text-xl text-muted").children(t.noProjectMatches),
      h.button
        .attr("type", "button")
        .class(
          "font-mono text-xs text-fg underline decoration-border-strong underline-offset-4 transition hover:text-accent hover:decoration-accent"
        )
        .on("click", on.clearedFilters)
        .children(t.showAllProjectsAgain)
    )

  return h.section
    .attr("id", options.id)
    .attr("aria-labelledby", `${options.id}-title`)
    .class("scroll-mt-20")
    .children(
      SectionHeading(h, { id: options.id, title: options.title, meta: t.projects(projects.length) }),
      filterBar,
      shown.length === 0 ? empty : h.ol.class("border-b border-fg").children(shown.map(row)),
      more
    )
}
