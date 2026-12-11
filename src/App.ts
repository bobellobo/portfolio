import { Schema } from "effect"
import { Router, UiSchema } from "effect/ui"
import { Html, HtmlHead } from "effect/ui/html"
import { defaultLocale } from "./domain/Locale.ts"
import { HomePage } from "./pages/HomePage.ts"
import { AppRoute } from "./routes.ts"

export const AppMessage = UiSchema.TaggedEnum({
  ChangedRoute: { route: AppRoute }
})

const localeOf = (route: AppRoute) => route._tag === "NotFound" ? defaultLocale : route.params.locale

export const App = Html.component({
  name: "App",
  props: Schema.Struct({ route: AppRoute }),
  model: Schema.Struct({ route: AppRoute }),
  message: AppMessage
}).make({
  init: ($) => ({ route: $.props.route }),
  update: {
    ChangedRoute: (_, { route }) => ({ route })
  },
  subscriptions: ({ model }) => [
    Router.subscription(AppRoute, model.route, (route) => AppMessage.ChangedRoute({ route }))
  ],
  head: ({ model }) => [HtmlHead.lang(localeOf(model.route))],
  view: (h, { route }) =>
    AppRoute.match(route, {
      Home: (route) => HomePage(h, { key: AppRoute.printPath(route), props: { locale: route.params.locale } }),
      NotFound: () =>
        h.main
          .class("mx-auto flex min-h-dvh max-w-3xl flex-col justify-center gap-4 px-6 font-mono")
          .children(
            h.p.class("text-danger").children("404: no such file or directory"),
            h.a
              .class("text-accent hover:underline")
              .attr("href", AppRoute.Home.href({ params: { locale: defaultLocale } }))
              .children("cd ~")
          )
    })
})
