import { Icon } from "#components/Icon"
import { MediaImage } from "#components/MediaImage"
import { Container, Label, Prompt, TagList, TextLink, Tile } from "#components/primitives"
import { localizeHref, Prose } from "#components/Prose"
import { LoadingScreen, NotFoundScreen, UnavailableScreen } from "#components/states"
import { GetContent } from "#content/GetContent"
import { Locale } from "#domain/Locale"
import { uiText } from "#domain/UiText"
import { AppRoute, homeSection } from "#routes"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Head } from "effect/ui"
import { Html, HtmlHead } from "effect/ui/html"

/** `/:locale/projects/:slug`: one project's case study. */
export const ProjectPage = Html.component({
  name: "ProjectPage",
  props: Schema.Struct({ locale: Locale, slug: Schema.String }),
  model: Schema.Struct({}),
  message: Schema.Never,
  queries: { content: { query: GetContent, args: () => ({}) } }
}).make({
  init: () => ({}),
  update: ($) => $.model,
  head: ({ queries, props }) => {
    if (!AsyncResult.isSuccess(queries.content)) return []
    const project = queries.content.value.projects.find((p) => p.slug === props.slug)
    return project === undefined
      ? [Head.title(uiText(props.locale).notFoundTitle)]
      : [
        Head.title(project.title[props.locale]),
        HtmlHead.meta({ name: "description", content: project.summary[props.locale] })
      ]
  },
  view: (h) => {
    const { locale, slug } = h.props
    const t = uiText(locale)
    const home = AppRoute.Home.href({ params: { locale } })
    return AsyncResult.match(h.queries.content, {
      onInitial: () => LoadingScreen(h, locale),
      onFailure: () => UnavailableScreen(h, locale),
      onSuccess: ({ value: content }) => {
        const project = content.projects.find((p) => p.slug === slug)
        if (project === undefined) return NotFoundScreen(h, locale, home)
        const projectsSection = content.sections.find((s) => s._tag === "Projects")
        const back = projectsSection === undefined ? home : homeSection(locale, projectsSection.id)
        return Container(h)
          .class("pt-10 sm:pt-16")
          .children(
            h.a
              .attr("href", back)
              .class("group inline-flex items-center gap-2 font-mono text-xs text-subtle transition hover:text-accent")
              .children(Icon(h, "arrow-left", "size-3.5 transition group-hover:-translate-x-0.5"), t.backToProjects),
            h.header
              .class("mt-6 flex flex-col gap-4")
              .children(
                Prompt(h, { path: `~/projects/${project.slug}`, command: "cat README.md" }),
                h.div
                  .class("flex items-center gap-3")
                  .children(
                    h.span
                      .class(
                        "flex size-11 shrink-0 items-center justify-center rounded-control border border-border bg-raised text-accent"
                      )
                      .children(Icon(h, project.icon, "size-5")),
                    h.h1
                      .class("text-3xl font-semibold tracking-tight text-fg sm:text-4xl")
                      .children(project.title[locale])
                  ),
                project.context[locale] === ""
                  ? null
                  : h.p.class("font-mono text-sm text-muted").children(project.context[locale])
              ),
            project.cover === null ? null : h.div
              .class("mt-8 overflow-hidden rounded-tile border border-border")
              .children(
                MediaImage(h, { id: project.cover, sizes: content.media, alt: "", eager: true })
                  .class("max-h-[28rem] w-full object-cover")
              ),
            h.div
              .class("mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_18rem]")
              .children(
                h.article.children(Prose(h, project.body[locale], { locale, lead: true })),
                h.aside
                  .class("flex flex-col gap-3 lg:sticky lg:top-20 lg:self-start")
                  .children(
                    project.technologies.length === 0 ? null : Tile(h).children(
                      Label(h).children(t.technologies),
                      h.div.class("mt-3").children(TagList(h, project.technologies, "accent"))
                    ),
                    project.tags.length === 0 ? null : Tile(h).children(
                      Label(h).children(t.keywords),
                      h.div.class("mt-3").children(TagList(h, project.tags))
                    ),
                    project.links.length === 0 ? null : Tile(h).children(
                      Label(h).children(t.externalLinks),
                      h.ul
                        .class("mt-3 flex flex-col gap-2 text-sm")
                        .children(project.links.map((link) =>
                          h.li.children(
                            TextLink(h, localizeHref(link.href, locale)).children(link.label[locale])
                          )
                        ))
                    )
                  )
              ),
            project.gallery.length === 0 ? null : h.section
              .class("mt-16")
              .attr("aria-label", t.gallery)
              .children(
                Label(h).children(t.gallery),
                h.ul
                  .class("mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2")
                  .children(project.gallery.map((id) =>
                    h.li
                      .class("overflow-hidden rounded-tile border border-border bg-surface")
                      .children(
                        MediaImage(h, { id, sizes: content.media, alt: "" }).class("size-full object-cover")
                      )
                  ))
              )
          )
      }
    })
  }
})
