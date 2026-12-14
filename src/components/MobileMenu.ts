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
          `flex min-h-12 items-center gap-3 rounded-control px-3 text-lg transition active:bg-raised ${
            current ? "text-accent" : "text-fg"
          }`
        )
        .on("click", MobileMenuMessage.ClickedLink())
      return h.li
        .class("enter")
        .attr("style", `--i: ${index}`)
        .children(
          (current ? anchor.attr("aria-current", "location") : anchor).children(
            h.span.attr("aria-hidden", "true").class("font-mono text-xs text-subtle").children("./"),
            item.label
          )
        )
    }
    const action =
      "flex min-h-12 items-center justify-center gap-2 rounded-control border border-border bg-raised px-3 text-sm text-muted transition active:border-accent active:text-fg"

    return h.dialog
      .attr("aria-label", t.menu)
      .class(
        "m-0 max-h-dvh w-full max-w-none overflow-y-auto border-b border-border bg-surface p-0 text-fg shadow-glow"
      )
      .modal(true)
      .on("cancel", MobileMenuMessage.CancelledDialog())
      .children(
        h.div
          .class("flex h-14 items-center justify-between border-b border-border/60 pr-4 pl-7 sm:pr-6 sm:pl-9")
          .children(
            h.span.class("font-mono text-sm text-muted").children(
              h.span.class("text-accent").children("~"),
              `/${locale} $ ls`
            ),
            h.button
              .attr("type", "button")
              .attr("aria-label", t.close)
              .class("inline-flex size-11 items-center justify-center rounded-control text-muted active:bg-raised")
              .on("click", MobileMenuMessage.ClickedClose())
              .children(Icon(h, "x", "size-5"))
          ),
        h.nav
          .attr("aria-label", t.nav)
          .class("px-4 py-3 sm:px-6")
          .children(
            h.ul.children([{ id: "/", href: homeHref, label: t.home }, ...sections].map(link)),
            pages.length === 0 ? null : h.ul
              .class("mt-2 border-t border-border/60 pt-2")
              .children(pages.map((item, index) => link(item, sections.length + 1 + index)))
          ),
        h.div
          .class("grid grid-cols-2 gap-2 border-t border-border/60 px-4 py-4 sm:px-6")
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
