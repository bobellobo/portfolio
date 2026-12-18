import type { Locale } from "#domain/Locale"
import { uiText } from "#domain/UiText"
import type { Html } from "effect/ui/html"
import { ButtonLink, Container } from "./primitives.ts"

/**
 * Full-height message: loading, unavailable, not found. A big title, a
 * sentence in the reading serif. `status` is read by the server
 * (`entry.server.ts`) as the HTTP status, and shown above the title.
 */
export const StatusScreen = <M>(
  h: Html.H<M>,
  options: {
    readonly title: string
    readonly body: string
    readonly homeHref?: string
    readonly homeLabel?: string
    readonly status?: number
  }
) =>
  Container(h)
    .attr("data-http-status", String(options.status ?? 200))
    .class("flex min-h-[60dvh] flex-col justify-center gap-6 py-24")
    .children(
      options.status === undefined || options.status === 200
        ? null
        : h.p.class("font-mono text-xs text-subtle").children(String(options.status)),
      h.h1.class("headline text-5xl text-fg sm:text-7xl").children(options.title),
      options.body === "" ? null : h.p.class("reading max-w-md text-xl text-muted").children(options.body),
      options.homeHref === undefined
        ? null
        : h.div.class("mt-2").children(
          ButtonLink(h, options.homeHref, "secondary").children(
            h.span.attr("aria-hidden", "true").children("←"),
            options.homeLabel ?? ""
          )
        )
    )

export const NotFoundScreen = <M>(h: Html.H<M>, locale: Locale, homeHref: string) =>
  StatusScreen(h, {
    title: uiText(locale).notFoundTitle,
    body: uiText(locale).notFound,
    homeHref,
    homeLabel: uiText(locale).backHome,
    status: 404
  })

export const LoadingScreen = <M>(h: Html.H<M>, locale: Locale) =>
  StatusScreen(h, { title: uiText(locale).loading, body: "" })

export const UnavailableScreen = <M>(h: Html.H<M>, locale: Locale) =>
  StatusScreen(h, {
    title: uiText(locale).unavailableTitle,
    body: uiText(locale).unavailable,
    status: 503
  })
