/**
 * The menu on phones: the site's sections and pages as large links, then the
 * language, theme, search and CV. A sheet from the top edge. Like the command
 * palette, it's mounted only while open and is a native modal <dialog>, which
 * handles focus and Escape.
 */
import type { Locale } from "#domain/Locale"
import { uiText } from "#domain/UiText"
import { Schema } from "effect"
import { Command, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { ToggleTheme } from "./browser.ts"
import { Icon } from "./Icon.ts"

export const MenuLink = Schema.Struct({ id: Schema.String, href: Schema.String, label: Schema.String })
export type MenuLink = typeof MenuLink.Type

export const MobileMenuMessage = UiSchema.TaggedEnum({
  ClickedLink: {},
  ClickedClose: {},
  CancelledDialog: {},
  ClickedTheme: {},
  ClickedSearch: {}
})

export const MobileMenuEvents = UiSchema.TaggedEnum({ RequestedClose: {}, RequestedSearch: {} })

export const MobileMenu = Html.component({
  name: "MobileMenu",
  props: Schema.Struct({
    locale: Schema.Literals(["en", "fr"]),
    homeHref: Schema.String,
    /** The current page in the other locale. */
    alternateHref: Schema.String,
    sections: Schema.Array(MenuLink),
    pages: Schema.Array(MenuLink),
    /** The CV to download, when this language has one. */
    cvHref: Schema.NullOr(Schema.String),
    /** The section in view, on the home page. */
    active: Schema.String
  }),
  model: Schema.Null,
  message: MobileMenuMessage,
  events: MobileMenuEvents
}).make({
  init: () => null,
  update: ($, message) =>
    MobileMenuMessage.match(message, {
      // The link's own click navigates; the menu just closes.
      ClickedLink: () => $.emit(MobileMenuEvents.RequestedClose()),
      ClickedClose: () => $.emit(MobileMenuEvents.RequestedClose()),
      CancelledDialog: () => $.emit(MobileMenuEvents.RequestedClose()),
      ClickedTheme: () => $.run(ToggleTheme.make({}).pipe(Command.asNoop)),
      ClickedSearch: () => $.emit(MobileMenuEvents.RequestedSearch())
    }),
  view: (h) => {
    const { locale, homeHref, alternateHref, sections, pages, cvHref, active } = h.props
    const t = uiText(locale)
    const other: Locale = locale === "en" ? "fr" : "en"
    const link = (item: MenuLink, index: number) => {
      const current = item.id === active
      const anchor = h.a
        .attr("href", item.href)
        .class(
          "headline flex min-h-14 items-baseline gap-3 py-3 text-4xl leading-none text-fg transition active:text-accent"
        )
        .on("click", MobileMenuMessage.ClickedLink())
      return h.li
        .class("enter border-b border-border")
        .attr("style", `--i: ${index}`)
        .children(
          (current ? anchor.attr("aria-current", "location") : anchor).children(
            h.span
              .attr("aria-hidden", "true")
              .class(`font-mono text-xs font-normal tracking-normal ${current ? "text-accent" : "text-subtle"}`)
              .children(String(index + 1).padStart(2, "0")),
            item.label
          )
        )
    }
    const action =
      "flex min-h-12 items-center justify-center gap-2 rounded-control border border-fg px-3 text-sm text-fg transition active:bg-fg active:text-bg"

    return h.dialog
      .attr("aria-label", t.menu)
      .class(
        "m-0 max-h-dvh w-full max-w-none overflow-y-auto border-b border-fg bg-bg p-0 text-fg"
      )
      .modal(true)
      .on("cancel", MobileMenuMessage.CancelledDialog())
      .children(
        h.div
          .class("flex h-16 items-center justify-between border-b border-fg pr-3 pl-5 sm:pr-8 sm:pl-10")
          .children(
            h.span.class("font-mono text-xs uppercase text-subtle").children(t.menu),
            h.button
              .attr("type", "button")
              .attr("aria-label", t.close)
              .class("inline-flex size-11 items-center justify-center text-fg active:text-accent")
              .on("click", MobileMenuMessage.ClickedClose())
              .children(Icon(h, "x", "size-5"))
          ),
        h.nav
          .attr("aria-label", t.nav)
          .class("px-5 py-2 sm:px-10")
          .children(
            h.ul.children([{ id: "/", href: homeHref, label: t.home }, ...sections].map(link)),
            pages.length === 0 ? null : h.ul
              .class("mt-6")
              .children(pages.map((item, index) => link(item, sections.length + 1 + index)))
          ),
        h.div
          .class("grid grid-cols-2 gap-2 px-5 py-6 sm:px-10")
          .children(
            h.button
              .attr("type", "button")
              .class(action)
              .on("click", MobileMenuMessage.ClickedSearch())
              .children(Icon(h, "search", "size-4"), t.search),
            h.button
              .attr("type", "button")
              .class(action)
              .on("click", MobileMenuMessage.ClickedTheme())
              .children(
                Icon(h, "sun", "size-4 in-data-[theme=light]:hidden"),
                Icon(h, "moon", "hidden size-4 in-data-[theme=light]:block"),
                t.switchTheme
              ),
            h.a
              .attr("href", alternateHref)
              .attr("hreflang", other)
              .attr("lang", other)
              .class(action)
              .on("click", MobileMenuMessage.ClickedLink())
              .children(Icon(h, "languages", "size-4"), uiText(other).languageName),
            cvHref === null ? null : h.a
              .attr("href", cvHref)
              .attr("download", "")
              .class(action)
              .on("click", MobileMenuMessage.ClickedLink())
              .children(Icon(h, "download", "size-4"), t.downloadCv)
          )
      )
  }
})
