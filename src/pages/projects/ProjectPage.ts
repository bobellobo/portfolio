import { PlaceScroll } from "#components/browser"
import { Icon } from "#components/Icon"
import { MediaImage } from "#components/MediaImage"
import { Container, hairline, Label, rule, TagList, TextLink, twoDigits } from "#components/primitives"
import { localizeHref, Prose } from "#components/Prose"
import { noindex, socialImage } from "#components/seo"
import { LoadingScreen, NotFoundScreen, UnavailableScreen } from "#components/states"
import { GetContent } from "#content/GetContent"
import { Locale } from "#domain/Locale"
import { mediaUrl } from "#domain/Media"
import { projectCard } from "#domain/SocialCard"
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
      ...socialImage(projectCard(queries.content.value, project, props.locale))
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
        const lightboxButton =
          "inline-flex size-10 items-center justify-center rounded-control border border-border bg-bg text-muted transition hover:border-fg hover:text-fg"
        return Container(h)
          .class("pt-8 sm:pt-12")
          .onMount(PlaceScroll({ top: true }))
          .children(
            h.a
              .attr("href", back)
              .class("group inline-flex items-center gap-2 font-mono text-xs text-subtle transition hover:text-fg")
              .children(
                h.span.attr("aria-hidden", "true").class("transition group-hover:-translate-x-0.5").children("←"),
                t.backToProjects
              ),
            h.header
              .class("mt-8 flex flex-col gap-6 sm:mt-12")
              .children(
                project.context[locale] === ""
                  ? null
                  : h.p.class("font-mono text-xs text-subtle").children(project.context[locale]),
                h.h1
                  .attr("style", `view-transition-name: title-${project.slug}; view-transition-class: title`)
                  .class("headline self-start text-[clamp(2.75rem,7vw,6.5rem)] [overflow-wrap:anywhere] text-fg")
                  .children(project.title[locale]),
                project.summary[locale] === "" ? null : h.p
                  .class("reading max-w-3xl text-[1.375rem] leading-[1.4] text-muted sm:text-[1.625rem]")
                  .children(project.summary[locale])
              ),
            project.cover === null ? null : h.div
              .attr("style", `view-transition-name: cover-${project.slug}; view-transition-class: cover`)
              .class("mt-10 overflow-hidden bg-raised sm:mt-14")
              .children(
                MediaImage(h, { id: project.cover, sizes: content.media, alt: "", eager: true })
                  .class("max-h-[36rem] w-full object-cover")
              ),
            h.div
              .class(`${rule} mt-10 grid grid-cols-1 gap-10 pt-8 sm:mt-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]`)
              .children(
                h.article.class("lg:col-start-2").children(Prose(h, project.body[locale], { locale, lead: true })),
                // Metadata, label left: under the text on phones, beside it on wide screens.
                h.aside
                  .class("flex flex-col gap-8 lg:sticky lg:top-24 lg:col-start-1 lg:row-start-1 lg:self-start")
                  .children(
                    project.technologies.length === 0 ? null : h.div.children(
                      Label(h).class("mb-3").children(t.technologies),
                      h.ul
                        .class("flex flex-col")
                        .children(
                          project.technologies.map((tech) =>
                            h.li.class(`${hairline} py-1.5 font-mono text-[0.8rem] text-fg`).children(tech)
                          )
                        )
                    ),
                    project.tags.length === 0 ? null : h.div.children(
                      Label(h).class("mb-3").children(t.keywords),
                      TagList(h, project.tags)
                    ),
                    project.links.length === 0 ? null : h.div.children(
                      Label(h).class("mb-3").children(t.externalLinks),
                      h.ul
                        .class("flex flex-col gap-1.5 text-sm")
                        .children(project.links.map((link) =>
                          h.li.children(
                            TextLink(h, localizeHref(link.href, locale)).children(link.label[locale], " ↗")
                          )
                        ))
                    )
                  )
              ),
            project.gallery.length === 0 ? null : h.section
              .class("mt-20 sm:mt-28")
              .attr("aria-label", t.gallery)
              .children(
                h.div
                  .class(`${rule} flex items-baseline justify-between pt-3`)
                  .children(
                    Label(h).children(t.gallery),
                    h.p.class("font-mono text-xs text-subtle").children(twoDigits(project.gallery.length))
                  ),
                h.ul
                  .class("mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2")
                  .children(project.gallery.map((id, index) =>
                    h.li
                      .class("reveal")
                      .children(
                        h.button
                          .attr("type", "button")
                          .attr("aria-label", `${t.openImage} ${index + 1}`)
                          .class("group block w-full cursor-zoom-in overflow-hidden bg-raised")
                          .on("click", ProjectPageMessage.OpenedImage({ index }))
                          .children(
                            MediaImage(h, { id, sizes: content.media, alt: "" })
                              .class("size-full object-cover transition duration-500 group-hover:scale-[1.02]")
                          ),
                        h.p
                          .attr("aria-hidden", "true")
                          .class("mt-2 font-mono text-[0.7rem] text-subtle")
                          .children(`Fig. ${twoDigits(index + 1)}`)
                      )
                  ))
              ),
            // Lightbox: a native modal dialog, mounted while an image is open.
            open === undefined || model.lightbox === null ? null : h.dialog
              .attr("aria-label", t.gallery)
              .class(
                "m-auto size-full max-h-none max-w-none bg-transparent p-4 text-fg backdrop:bg-bg/90 sm:p-10"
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
                      .class("animate-swap-in max-h-[80vh] max-w-full object-contain"),
                    h.div
                      .class("flex items-center gap-2")
                      .children(
                        h.button
                          .attr("type", "button")
                          .attr("aria-label", t.previous)
                          .class(lightboxButton)
                          .on("click", ProjectPageMessage.PressedPrevious())
                          .children(Icon(h, "chevron-left")),
                        h.span
                          .class("min-w-16 text-center font-mono text-xs text-subtle")
                          .children(`${twoDigits(model.lightbox + 1)} / ${twoDigits(project.gallery.length)}`),
                        h.button
                          .attr("type", "button")
                          .attr("aria-label", t.next)
                          .class(lightboxButton)
                          .on("click", ProjectPageMessage.PressedNext())
                          .children(Icon(h, "chevron-right")),
                        h.button
                          .attr("type", "button")
                          .attr("aria-label", t.close)
                          .attr("autofocus", "")
                          .class(`ml-4 ${lightboxButton}`)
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
