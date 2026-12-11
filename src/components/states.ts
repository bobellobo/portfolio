import type { Locale } from "#domain/Locale"
import { uiText } from "#domain/UiText"
import type { Html } from "effect/ui/html"
import { ButtonLink, Container, Prompt } from "./primitives.ts"

/**
 * Full-height terminal-style message: loading, unavailable, not found.
 * `status` is read by the server (`entry.server.ts`) as the HTTP status.
 */
export const StatusScreen = <M>(
  h: Html.H<M>,
  options: {
    readonly command: string
    readonly title: string
    readonly body: string
    readonly homeHref?: string
    readonly status?: number
  }
) =>
  Container(h)
    .attr("data-http-status", String(options.status ?? 200))
    .class("flex min-h-[60dvh] flex-col justify-center gap-4 py-24")
    .children(
      Prompt(h, { path: "~", command: options.command }),
      h.h1.class("caret text-3xl font-semibold tracking-tight text-fg").children(options.title),
      h.p.class("max-w-md text-muted").children(options.body),
      options.homeHref === undefined
        ? null
        : h.div.class("mt-2").children(ButtonLink(h, options.homeHref, "secondary").children("cd ~"))
    )

export const NotFoundScreen = <M>(h: Html.H<M>, locale: Locale, homeHref: string) =>
  StatusScreen(h, {
    command: "cd ./missing",
    title: uiText(locale).notFoundTitle,
    body: uiText(locale).notFound,
    homeHref,
    status: 404
  })

export const LoadingScreen = <M>(h: Html.H<M>, locale: Locale) =>
  StatusScreen(h, { command: "fetch content", title: uiText(locale).loading, body: "" })

export const UnavailableScreen = <M>(h: Html.H<M>, locale: Locale) =>
  StatusScreen(h, {
    command: "cat content.json",
    title: uiText(locale).unavailableTitle,
    body: uiText(locale).unavailable,
    status: 503
  })
