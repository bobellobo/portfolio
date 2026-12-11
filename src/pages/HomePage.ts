import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Component, Head } from "effect/ui"
import { Html } from "effect/ui/html"
import { GetSite } from "../content/GetSite.ts"
import { Locale } from "../domain/Locale.ts"
import { AppRoute } from "../routes.ts"

export const HomePage = Html.component({
  name: "HomePage",
  props: Schema.Struct({ locale: Locale }),
  model: Schema.Struct({ locale: Locale }),
  message: Schema.Never,
  queries: { site: { query: GetSite, args: ({ model }) => ({ locale: model.locale }) } }
}).make({
  init: ($) => ({ locale: $.props.locale }),
  update: ($) => $.model,
  head: ({ queries }) =>
    AsyncResult.isSuccess(queries.site) ? [Head.title(queries.site.value.name)] : [Head.title("Loading")],
  view: (h, model) =>
    h.main
      .class("mx-auto flex min-h-dvh max-w-3xl flex-col justify-center gap-6 px-6")
      .children(
        h.p
          .class("font-mono text-sm text-accent")
          .children(`~/${model.locale} $ whoami`),
        AsyncResult.match(h.queries.site, {
          onInitial: () => h.p.class("font-mono text-muted").children("loading…"),
          onFailure: () => h.p.class("font-mono text-danger").children("error: content unavailable"),
          onSuccess: ({ value }) =>
            h.div
              .class("flex flex-col gap-2")
              .children(
                h.h1
                  .class("text-5xl font-semibold tracking-tight text-fg")
                  .children(value.name),
                h.p.class("text-xl text-muted").children(value.tagline)
              )
        }),
        h.nav
          .class("flex gap-3 font-mono text-sm")
          .children(
            h.a
              .class("text-muted hover:text-fg")
              .attr("href", AppRoute.Home.href({ params: { locale: "en" } }))
              .children("[en]"),
            h.a
              .class("text-muted hover:text-fg")
              .attr("href", AppRoute.Home.href({ params: { locale: "fr" } }))
              .children("[fr]")
          )
      )
}).pipe(Component.provide(GetSite.layer))
