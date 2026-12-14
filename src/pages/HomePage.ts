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
import { Locale } from "#domain/Locale"
import { AppRoute } from "#routes"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Head } from "effect/ui"
import { Html } from "effect/ui/html"

/** The home page: the published sections, in order. */
export const HomePage = Html.component({
  name: "HomePage",
  props: Schema.Struct({ locale: Locale }),
  model: Schema.Struct({}),
  message: Schema.Never,
  queries: { content: { query: GetContent, args: ({ props }) => ({ locale: props.locale }) } }
}).make({
  init: () => ({}),
  update: ($) => $.model,
  head: ({ queries, props }) =>
    AsyncResult.isSuccess(queries.content)
      ? [
        Head.title(queries.content.value.profile.headline[props.locale]),
        personJsonLd(queries.content.value, props.locale, AppRoute.Home.href({ params: { locale: props.locale } }))
      ]
      : [],
  view: (h) => {
    const { locale } = h.props
    return AsyncResult.match(h.queries.content, {
      onInitial: () => LoadingScreen(h, locale),
      onFailure: () => UnavailableScreen(h, locale),
      onSuccess: ({ value: content }) => {
        const visible = content.sections.filter((section) => section.visible)
        const projects = visible.find((section) => section._tag === "Projects")
        // Home keeps the restored position unless a #section is asked for.
        return Container(h)
          .class("flex flex-col gap-20 sm:gap-28")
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
                  media: content.media,
                  locale,
                  hrefOf: (project) => AppRoute.Project.href({ params: { locale, slug: project.slug } })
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
