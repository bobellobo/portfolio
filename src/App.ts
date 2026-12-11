import { SiteFooter } from "#components/SiteFooter"
import { SiteHeader } from "#components/SiteHeader"
import { NotFoundScreen } from "#components/states"
import { GetContent } from "#content/GetContent"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Component, Head, Router, UiSchema } from "effect/ui"
import { Html, HtmlHead } from "effect/ui/html"
import { HomePage } from "./pages/HomePage.ts"
import { MarkdownPage } from "./pages/MarkdownPage.ts"
import { ProjectPage } from "./pages/projects/ProjectPage.ts"
import { AppRoute, homeSection, localeOf, withLocale } from "./routes.ts"

export const AppMessage = UiSchema.TaggedEnum({
  ChangedRoute: { route: AppRoute }
})

/** The root: site chrome around the page for the current route. */
export const App = Html.component({
  name: "App",
  props: Schema.Struct({ route: AppRoute }),
  model: Schema.Struct({ route: AppRoute }),
  message: AppMessage,
  queries: { content: { query: GetContent, args: () => ({}) } }
}).make({
  init: ($) => ({ route: $.props.route }),
  update: {
    ChangedRoute: (_, { route }) => ({ route })
  },
  subscriptions: ({ model }) => [
    Router.subscription(AppRoute, model.route, (route) => AppMessage.ChangedRoute({ route }))
  ],
  head: ({ model, queries }) => {
    const locale = localeOf(model.route)
    if (!AsyncResult.isSuccess(queries.content)) return [HtmlHead.lang(locale)]
    const { profile, settings } = queries.content.value
    return [
      HtmlHead.lang(locale),
      Head.titleTemplate((title) => title === profile.name ? title : `${title} · ${profile.name}`),
      Head.title(profile.name),
      HtmlHead.meta({ name: "description", content: settings.description[locale] })
    ]
  },
  view: (h, { route }) => {
    const locale = localeOf(route)
    const home = AppRoute.Home.href({ params: { locale } })
    const content = AsyncResult.isSuccess(h.queries.content) ? h.queries.content.value : undefined
    const nav = (content?.sections ?? [])
      .filter((section) => section.visible && section._tag !== "Hero")
      .map((section) => ({
        href: homeSection(locale, section.id),
        label: "title" in section ? section.title[locale] : section.id
      }))

    return h.div
      .class("bg-grid flex min-h-dvh flex-col")
      .children(
        SiteHeader(h, {
          props: {
            locale,
            name: content?.profile.name ?? "",
            homeHref: home,
            alternateHref: withLocale(route, locale === "en" ? "fr" : "en"),
            nav
          }
        }),
        h.main
          .attr("id", "main")
          .attr("tabindex", "-1")
          .class("flex-1 outline-none")
          .children(
            // Keyed by path: a new page mounts fresh, a hash change doesn't.
            AppRoute.match(route, {
              Home: (r) => HomePage(h, { key: AppRoute.printPath(r), props: { locale } }),
              Project: (r) => ProjectPage(h, { key: AppRoute.printPath(r), props: { locale, slug: r.params.slug } }),
              Page: (r) => MarkdownPage(h, { key: AppRoute.printPath(r), props: { locale, slug: r.params.slug } }),
              NotFound: () => NotFoundScreen(h, locale, home)
            })
          ),
        content === undefined
          ? null
          : SiteFooter(h, { locale, text: content.settings.footer[locale], links: content.profile.links })
      )
  }
}).pipe(Component.provide(GetContent.layer))
