import { PlaceScroll } from "#components/browser"
import { Icon } from "#components/Icon"
import { MediaImage } from "#components/MediaImage"
import { Container, Label, Prompt, TagList, TextLink, Tile } from "#components/primitives"
import { localizeHref, Prose } from "#components/Prose"
import { noindex, socialImage } from "#components/seo"
import { LoadingScreen, NotFoundScreen, UnavailableScreen } from "#components/states"
import { GetContent } from "#content/GetContent"
import { Locale } from "#domain/Locale"
import { mediaUrl } from "#domain/Media"
import { uiText } from "#domain/UiText"
import { AppRoute, homeSection } from "#routes"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Head, UiSchema } from "effect/ui"
import { Html, HtmlHead, HtmlSubscription } from "effect/ui/html"

export const ProjectPageMessage = UiSchema.TaggedEnum({
  OpenedImage: { index: Schema.Int },
  ClosedLightbox: {},
  PressedPrevious: {},
  PressedNext: {}
})

/** `/:locale/projects/:slug`: one project's case study. */
export const ProjectPage = Html.component({
  name: "ProjectPage",
  props: Schema.Struct({ locale: Locale, slug: Schema.String }),
  /** The gallery image open in the lightbox, if any. */
  model: Schema.Struct({ lightbox: Schema.NullOr(Schema.Int) }),
  message: ProjectPageMessage,
  queries: { content: { query: GetContent, args: ({ props }) => ({ locale: props.locale }) } }
}).make({
  init: () => ({ lightbox: null }),
  update: ($, message) => {
    const count = AsyncResult.isSuccess($.queries.content)
      ? $.queries.content.value.projects.find((p) => p.slug === $.props.slug)?.gallery.length ?? 0
      : 0
    const step = (by: number) =>
      $.model.lightbox === null || count === 0 ? $.model : { lightbox: ($.model.lightbox + by + count) % count }
    return ProjectPageMessage.match(message, {
      OpenedImage: ({ index }) => ({ lightbox: index }),
      ClosedLightbox: () => ({ lightbox: null }),
      PressedPrevious: () => step(-1),
      PressedNext: () => step(1)
    })
  },
  subscriptions: ({ model }) => [
    model.lightbox !== null && HtmlSubscription.shortcuts([
      { key: "ArrowLeft", message: ProjectPageMessage.PressedPrevious(), whileModal: true },
      { key: "ArrowRight", message: ProjectPageMessage.PressedNext(), whileModal: true }
    ])
  ],
  head: ({ queries, props }) => {
    if (!AsyncResult.isSuccess(queries.content)) return []
    const project = queries.content.value.projects.find((p) => p.slug === props.slug)
    if (project === undefined) return [Head.title(uiText(props.locale).notFoundTitle), noindex]
    return [
      Head.title(project.title[props.locale]),
      HtmlHead.meta({ name: "description", content: project.summary[props.locale] }),
      HtmlHead.meta({ property: "og:type", content: "article" }),
      ...(project.cover === null
        ? []
        : socialImage(queries.content.value, project.cover, project.title[props.locale], "summary_large_image"))
    ]
  },
  view: (h, model) => {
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
        const open = model.lightbox === null ? undefined : project.gallery[model.lightbox]
        return Container(h)
          .class("pt-10 sm:pt-16")
          .onMount(PlaceScroll({ top: true }))
          .children(
            h.a
              .attr("href", back)
              .class("group inline-flex items-center gap-2 font-mono text-xs text-subtle transition hover:text-accent")
              .children(Icon(h, "arrow-left", "size-3.5 transition group-hover:-translate-x-0.5"), t.backToProjects),
            h.header
              .class("mt-6 flex flex-col gap-4")
              .children(
                Prompt(h, { path: `~/projects/${project.slug}`, command: "cat README.md", typing: true }),
                h.div
                  .class("flex items-center gap-3")
                  .children(
                    h.span
                      .class(
                        "flex size-11 shrink-0 items-center justify-center rounded-control border border-border bg-raised text-accent"
                      )
                      .children(Icon(h, project.icon, "size-5")),
                    h.h1
                      .attr("style", `view-transition-name: title-${project.slug}; view-transition-class: title`)
                      .class("text-3xl font-semibold tracking-tight text-fg sm:text-4xl")
                      .children(project.title[locale])
                  ),
                project.context[locale] === ""
                  ? null
                  : h.p.class("font-mono text-sm text-muted").children(project.context[locale])
              ),
            project.cover === null ? null : h.div
              .attr("style", `view-transition-name: cover-${project.slug}; view-transition-class: cover`)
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
                  .children(project.gallery.map((id, index) =>
                    h.li
                      .class("reveal")
                      .children(
                        h.button
                          .attr("type", "button")
                          .attr("aria-label", `${t.openImage} ${index + 1}`)
                          .class(
                            "group block w-full cursor-zoom-in overflow-hidden rounded-tile border border-border bg-surface transition hover:border-border-strong hover:shadow-glow"
                          )
                          .on("click", ProjectPageMessage.OpenedImage({ index }))
                          .children(
                            MediaImage(h, { id, sizes: content.media, alt: "" })
                              .class("size-full object-cover transition duration-500 group-hover:scale-[1.02]")
                          )
                      )
                  ))
              ),
            // Lightbox: a native modal dialog, mounted while an image is open.
            open === undefined || model.lightbox === null ? null : h.dialog
              .attr("aria-label", t.gallery)
              .class(
                "m-auto size-full max-h-none max-w-none bg-transparent p-4 text-fg backdrop:bg-bg/85 sm:p-10"
              )
              .modal(true)
              .on("cancel", ProjectPageMessage.ClosedLightbox())
              .children(
                h.div
                  .class("flex size-full flex-col items-center justify-center gap-4")
                  .children(
                    h.img
                      .key(open)
                      .attr("src", mediaUrl(open))
                      .attr("alt", "")
                      .class(
                        "animate-role-in max-h-[80vh] max-w-full rounded-tile border border-border object-contain shadow-glow"
                      ),
                    h.div
                      .class("flex items-center gap-2")
                      .children(
                        h.button
                          .attr("type", "button")
                          .attr("aria-label", t.previous)
                          .class(
                            "inline-flex size-10 items-center justify-center rounded-full border border-border bg-surface text-muted transition hover:text-fg"
                          )
                          .on("click", ProjectPageMessage.PressedPrevious())
                          .children(Icon(h, "chevron-left")),
                        h.span
                          .class("min-w-16 text-center font-mono text-xs text-subtle")
                          .children(`${model.lightbox + 1} / ${project.gallery.length}`),
                        h.button
                          .attr("type", "button")
                          .attr("aria-label", t.next)
                          .class(
                            "inline-flex size-10 items-center justify-center rounded-full border border-border bg-surface text-muted transition hover:text-fg"
                          )
                          .on("click", ProjectPageMessage.PressedNext())
                          .children(Icon(h, "chevron-right")),
                        h.button
                          .attr("type", "button")
                          .attr("aria-label", t.close)
                          .attr("autofocus", "")
                          .class(
                            "ml-4 inline-flex size-10 items-center justify-center rounded-full border border-border bg-surface text-muted transition hover:text-fg"
                          )
                          .on("click", ProjectPageMessage.ClosedLightbox())
                          .children(Icon(h, "x"))
                      )
                  )
              )
          )
      }
    })
  }
})
