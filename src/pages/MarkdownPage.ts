import { PlaceScroll } from "#components/browser"
import { Container, rule } from "#components/primitives"
import { Prose } from "#components/Prose"
import { noindex, socialImage } from "#components/seo"
import { LoadingScreen, NotFoundScreen, UnavailableScreen } from "#components/states"
import { GetContent } from "#content/GetContent"
import { Locale } from "#domain/Locale"
import { pageCard } from "#domain/SocialCard"
import { uiText } from "#domain/UiText"
import { AppRoute } from "#routes"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Head } from "effect/ui"
import { Html } from "effect/ui/html"

/** `/:locale/:slug`: a free-form Markdown page from the admin. */
export const MarkdownPage = Html.component({
  name: "MarkdownPage",
  props: Schema.Struct({ locale: Locale, slug: Schema.String }),
  model: Schema.Struct({}),
  message: Schema.Never,
  queries: { content: { query: GetContent, args: ({ props }) => ({ locale: props.locale }) } }
}).make({
  init: () => ({}),
  update: ($) => $.model,
  head: ({ queries, props }) => {
    if (!AsyncResult.isSuccess(queries.content)) return []
    const page = queries.content.value.pages.find((p) => p.slug === props.slug)
    return page === undefined
      ? [Head.title(uiText(props.locale).notFoundTitle), noindex]
      : [Head.title(page.title[props.locale]), ...socialImage(pageCard(queries.content.value, page, props.locale))]
  },
  view: (h) => {
    const { locale, slug } = h.props
    return AsyncResult.match(h.queries.content, {
      onInitial: () => LoadingScreen(h, locale),
      onFailure: () => UnavailableScreen(h, locale),
      onSuccess: ({ value: content }) => {
        const page = content.pages.find((p) => p.slug === slug)
        if (page === undefined) return NotFoundScreen(h, locale, AppRoute.Home.href({ params: { locale } }))
        return Container(h)
          .class("pt-10 sm:pt-16")
          .onMount(PlaceScroll({ top: true }))
          .children(
            h.article.children(
              h.h1
                .class("headline mb-8 text-5xl [overflow-wrap:anywhere] text-fg sm:mb-12 sm:text-7xl lg:text-8xl")
                .children(page.title[locale]),
              // The text in the right two thirds, as in the home's Markdown sections.
              h.div
                .class(`${rule} grid pt-8 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-x-10`)
                .children(Prose(h, page.body[locale], { locale, lead: true }).class("md:col-start-2"))
            )
          )
      }
    })
  }
})
