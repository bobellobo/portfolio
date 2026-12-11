import type { Locale } from "#domain/Locale"
import { uiText } from "#domain/UiText"
import { Effect, Schema } from "effect"
import { Command, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { Icon } from "./Icon.ts"
import { Container } from "./primitives.ts"

/** Flips `data-theme` on <html> and remembers the choice (read by index.html). */
const ToggleTheme = Command.make("ToggleTheme", {}, () =>
  Effect.sync(() => {
    const root = document.documentElement
    const next = root.dataset["theme"] === "light" ? "dark" : "light"
    root.dataset["theme"] = next
    try {
      localStorage.setItem("theme", next)
    } catch {
      // Private mode: the choice lasts for this page only.
    }
  }))

export const SiteHeaderMessage = UiSchema.TaggedEnum({ ClickedThemeToggle: {} })

const initials = (name: string) =>
  name.split(/\s+/).filter((part) => part !== "").map((part) => part[0]!.toUpperCase()).slice(0, 2).join("")

export const SiteHeader = Html.component({
  name: "SiteHeader",
  props: Schema.Struct({
    locale: Schema.Literals(["en", "fr"]),
    name: Schema.String,
    homeHref: Schema.String,
    /** The current page in the other locale. */
    alternateHref: Schema.String,
    nav: Schema.Array(Schema.Struct({ href: Schema.String, label: Schema.String }))
  }),
  model: Schema.Struct({}),
  message: SiteHeaderMessage
}).make({
  init: () => ({}),
  update: {
    ClickedThemeToggle: ($) => $.run(ToggleTheme.make({}).pipe(Command.asNoop))
  },
  view: (h) => {
    const { locale, name, homeHref, alternateHref, nav } = h.props
    const t = uiText(locale)
    const other: Locale = locale === "en" ? "fr" : "en"
    return h.header
      .class("sticky top-0 z-40 border-b border-border/60 bg-bg/75 backdrop-blur-md")
      .children(
        h.a
          .attr("href", "#main")
          .class(
            "sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:rounded-control focus:bg-accent focus:px-3 focus:py-1.5 focus:text-accent-fg"
          )
          .children(t.skipToContent),
        Container(h)
          .class("flex h-14 items-center gap-4")
          .children(
            h.a
              .attr("href", homeHref)
              .class("group flex items-center gap-2.5 font-mono text-sm")
              .children(
                h.span
                  .class(
                    "flex size-7 items-center justify-center rounded-md border border-border bg-raised text-xs font-semibold text-fg transition group-hover:border-accent group-hover:text-accent"
                  )
                  .children(initials(name)),
                h.span
                  .class("hidden text-muted sm:inline")
                  .children(h.span.class("text-accent").children("~"), `/${locale}`)
              ),
            h.nav
              .attr("aria-label", t.nav)
              .class("ml-auto hidden md:block")
              .children(
                h.ul
                  .class("flex items-center gap-1")
                  .children(nav.map((item) =>
                    h.li.children(
                      h.a
                        .attr("href", item.href)
                        .class(
                          "rounded-control px-3 py-1.5 text-sm text-muted transition hover:bg-raised hover:text-fg"
                        )
                        .children(item.label)
                    )
                  ))
              ),
            h.div
              .class("ml-auto flex items-center gap-1 md:ml-2")
              .children(
                h.a
                  .attr("href", alternateHref)
                  .attr("hreflang", other)
                  .attr("lang", other)
                  .attr("title", t.switchLanguage)
                  .attr("aria-label", t.switchLanguage)
                  .class(
                    "inline-flex h-9 items-center rounded-control px-2.5 font-mono text-xs uppercase text-muted transition hover:bg-raised hover:text-fg"
                  )
                  .children(other),
                h.button
                  .attr("type", "button")
                  .attr("aria-label", t.toggleTheme)
                  .attr("title", t.toggleTheme)
                  .class(
                    "inline-flex size-9 items-center justify-center rounded-control text-muted transition hover:bg-raised hover:text-fg"
                  )
                  .on("click", SiteHeaderMessage.ClickedThemeToggle())
                  .children(
                    // Both icons render; CSS shows the one for the current theme, so the
                    // server and the browser agree without knowing the theme.
                    Icon(h, "sun", "size-4 in-data-[theme=light]:hidden"),
                    Icon(h, "moon", "hidden size-4 in-data-[theme=light]:block")
                  )
              )
          )
      )
  }
})
