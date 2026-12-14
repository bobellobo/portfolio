import { PlaceScroll } from "#components/browser"
import { Container, Prompt } from "#components/primitives"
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
            h.article
              .class("mx-auto max-w-3xl")
              .children(
                Prompt(h, { path: `~/${page.slug}`, command: `cat ${page.slug}.md` }),
                h.h1
                  .class("mt-3 mb-8 text-3xl font-semibold tracking-tight text-fg sm:text-4xl")
                  .children(page.title[locale]),
                Prose(h, page.body[locale], { locale, lead: true })
              )
          )
      }
    })
  }
})
