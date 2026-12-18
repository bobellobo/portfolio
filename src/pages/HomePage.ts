import { PlaceScroll } from "#components/browser"
import { Container } from "#components/primitives"
import { ExperienceSection } from "#components/sections/ExperienceSection"
import { Hero } from "#components/sections/Hero"
import { MarkdownSection } from "#components/sections/MarkdownSection"
import { ProjectsSection } from "#components/sections/ProjectsSection"
import { SkillsSection } from "#components/sections/SkillsSection"
import { personJsonLd } from "#components/seo"
import { LoadingScreen, UnavailableScreen } from "#components/states"
import { GetContent } from "#content/GetContent"
import { AppRoute, HomeRoute } from "#routes"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, Head, Router, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

export const HomePageMessage = UiSchema.TaggedEnum({
  ToggledProjectFilter: {},
  ChoseProjectCategory: { category: Schema.optional(Schema.String) },
  TypedProjectSearch: { query: Schema.String },
  ClearedProjectFilters: {},
  ToggledAllProjects: { all: Schema.Boolean }
})

/**
 * The home page: the published sections, in order. It takes its whole route
 * (the public one or the admin preview): the projects' filter is in its search.
 */
export const HomePage = Html.component({
  name: "HomePage",
  props: Schema.Struct({ route: HomeRoute }),
  /** Whether the projects' list of categories is open. */
  model: Schema.Struct({ filterOpen: Schema.Boolean }),
  message: HomePageMessage,
  queries: { content: { query: GetContent, args: ({ props }) => ({ locale: props.route.params.locale }) } }
}).make({
  init: () => ({ filterOpen: false }),
  update: ($, message) =>
    HomePageMessage.match(message, {
      ToggledProjectFilter: () => $.evolve({ filterOpen: (open) => !open }),
      // A new category starts collapsed. `undefined` removes a param.
      ChoseProjectCategory: ({ category }) =>
        $.set({ filterOpen: false }).run(
          Router.patchSearch(AppRoute, $.props.route, { category, projects: undefined }).pipe(Command.asNoop)
        ),
      // Replaces the history entry (the default): typing doesn't fill Back.
      TypedProjectSearch: ({ query }) =>
        $.run(
          Router.patchSearch(AppRoute, $.props.route, { q: query === "" ? undefined : query, projects: undefined })
            .pipe(Command.asNoop)
        ),
      ClearedProjectFilters: () =>
        $.set({ filterOpen: false }).run(
          Router.patchSearch(AppRoute, $.props.route, { category: undefined, q: undefined, projects: undefined })
            .pipe(Command.asNoop)
        ),
      ToggledAllProjects: ({ all }) =>
        $.run(
          Router.patchSearch(AppRoute, $.props.route, { projects: all ? "all" : undefined }).pipe(Command.asNoop)
        )
    }),
  head: ({ queries, props }) => {
    const locale = props.route.params.locale
    return AsyncResult.isSuccess(queries.content)
      ? [
        Head.title(queries.content.value.profile.headline[locale]),
        personJsonLd(queries.content.value, locale, AppRoute.Home.href({ params: { locale } }))
      ]
      : []
  },
  view: (h, model) => {
    const { route } = h.props
    const locale = route.params.locale
    return AsyncResult.match(h.queries.content, {
      onInitial: () => LoadingScreen(h, locale),
      onFailure: () => UnavailableScreen(h, locale),
      onSuccess: ({ value: content }) => {
        const visible = content.sections.filter((section) => section.visible)
        const projects = visible.find((section) => section._tag === "Projects")
        // Home keeps the restored position unless a #section is asked for.
        return Container(h)
          .class("flex flex-col gap-24 sm:gap-36")
          .onMount(PlaceScroll({ top: false }))
          .children(visible.map((section) => {
            switch (section._tag) {
              case "Hero":
                return Hero(h, {
                  id: section.id,
                  content,
                  locale,
                  projectsHref: projects === undefined ? undefined : `#${projects.id}`
                })
              case "Experience":
                return ExperienceSection(h, {
                  id: section.id,
                  title: section.title[locale],
                  experiences: content.experiences,
                  locale
                })
              case "Projects":
                return ProjectsSection(h, {
                  id: section.id,
                  title: section.title[locale],
                  projects: content.projects,
                  categories: content.projectCategories,
                  media: content.media,
                  locale,
                  hrefOf: (project) => AppRoute.Project.href({ params: { locale, slug: project.slug } }),
                  filter: {
                    category: route.search.category,
                    query: route.search.q ?? "",
                    all: route.search.projects === "all",
                    open: model.filterOpen
                  },
                  on: {
                    toggledFilter: HomePageMessage.ToggledProjectFilter(),
                    choseCategory: (category) => HomePageMessage.ChoseProjectCategory({ category }),
                    typedQuery: (query) => HomePageMessage.TypedProjectSearch({ query }),
                    clearedFilters: HomePageMessage.ClearedProjectFilters(),
                    toggledAll: (all) => HomePageMessage.ToggledAllProjects({ all })
                  }
                })
              case "Skills":
                return SkillsSection(h, {
                  id: section.id,
                  title: section.title[locale],
                  groups: content.skillGroups,
                  locale
                })
              case "Markdown":
                return MarkdownSection(h, {
                  id: section.id,
                  title: section.title[locale],
                  body: section.body,
                  locale
                })
            }
          }))
      }
    })
  }
})
