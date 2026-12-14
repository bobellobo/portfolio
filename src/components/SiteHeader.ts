import type { Locale } from "#domain/Locale"
import { uiText } from "#domain/UiText"
import { Schema } from "effect"
import { Command, Mount, UiSchema } from "effect/ui"
import { Html, HtmlSubscription } from "effect/ui/html"
import { ToggleTheme, TrackSections } from "./browser.ts"
import { CommandPalette, PaletteItem } from "./CommandPalette.ts"
import { Icon } from "./Icon.ts"
import { MenuLink, MobileMenu } from "./MobileMenu.ts"
import { Container, Kbd } from "./primitives.ts"

export const SiteHeaderMessage = UiSchema.TaggedEnum({
  ClickedThemeToggle: {},
  RequestedPalette: {},
  ClosedPalette: {},
  RequestedMenu: {},
  ClosedMenu: {},
  ScrolledToSection: { id: Schema.String }
})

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
    nav: Schema.Array(MenuLink),
    /** Listed Markdown pages, in the mobile menu. */
    pages: Schema.Array(MenuLink),
    cvHref: Schema.NullOr(Schema.String),
    /** True on the home page: the nav highlights the section in view. */
    trackSections: Schema.Boolean,
    palette: Schema.Array(PaletteItem)
  }),
  model: Schema.Struct({ paletteOpen: Schema.Boolean, menuOpen: Schema.Boolean, active: Schema.String }),
  message: SiteHeaderMessage
}).make({
  init: () => ({ paletteOpen: false, menuOpen: false, active: "" }),
  update: {
    ClickedThemeToggle: ($) => $.run(ToggleTheme.make({}).pipe(Command.asNoop)),
    // One dialog at a time: the palette replaces the menu.
    RequestedPalette: ($) => $.evolve({ paletteOpen: (open) => !open, menuOpen: () => false }),
    ClosedPalette: ($) => $.evolve({ paletteOpen: () => false }),
    RequestedMenu: ($) => $.evolve({ menuOpen: () => true }),
    ClosedMenu: ($) => $.evolve({ menuOpen: () => false }),
    ScrolledToSection: ($, { id }) => $.evolve({ active: () => id })
  },
  subscriptions: () => [
    HtmlSubscription.shortcuts([
      { key: "k", mod: true, message: SiteHeaderMessage.RequestedPalette(), whileTyping: true, whileModal: true }
    ])
  ],
  view: (h, model) => {
    const { locale, name, homeHref, alternateHref, nav, pages, cvHref, trackSections, palette } = h.props
    const t = uiText(locale)
    const other: Locale = locale === "en" ? "fr" : "en"
    const navList = h.ul.class("flex items-center gap-1")
    return h.header
      .attr("style", "view-transition-name: site-header")
      .class("sticky top-0 z-40 border-b border-border/60 bg-bg/75 backdrop-blur-md")
      .children(
        h.a
          .attr("href", "#main")
          .class(
            "sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:rounded-control focus:bg-accent focus:px-3 focus:py-1.5 focus:text-accent-fg"
          )
          .children(t.skipToContent),
        // Reading progress along the header's bottom edge (scroll-driven CSS).
        h.div
          .attr("aria-hidden", "true")
          .class(
            "scroll-progress pointer-events-none absolute inset-x-0 -bottom-px h-[3px] bg-gradient-to-r from-accent via-accent to-accent-2 shadow-[0_0_12px_var(--color-accent)]"
          ),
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
                (trackSections
                  ? navList.onMount(
                    TrackSections({ ids: nav.map((item) => item.id) }).pipe(
                      Mount.map((id) => SiteHeaderMessage.ScrolledToSection({ id }))
                    )
                  )
                  : navList).children(nav.map((item) => {
                    const active = trackSections && item.id === model.active
                    const link = h.a
                      .attr("href", item.href)
                      .class(
                        `relative rounded-control px-3 py-1.5 text-sm transition hover:bg-raised hover:text-fg ${
                          active ? "text-fg" : "text-muted"
                        }`
                      )
                    return h.li.children(
                      (active ? link.attr("aria-current", "location") : link).children(
                        item.label,
                        // Underline that slides between links as sections change.
                        active
                          ? h.span
                            .attr("aria-hidden", "true")
                            .attr("style", "view-transition-name: nav-indicator")
                            .class("absolute inset-x-3 -bottom-[0.6rem] h-px bg-accent shadow-glow")
                          : null
                      )
                    )
                  }))
              ),
            h.div
              .class("ml-auto flex items-center gap-1 md:ml-2")
              .children(
                // The palette: a search pill on wide screens, an icon on tablets.
                // Phones get the menu, which links to it.
                h.button
                  .attr("type", "button")
                  .attr("aria-label", t.openPalette)
                  .attr("aria-haspopup", "dialog")
                  .class(
                    "hidden h-9 items-center gap-2 rounded-control border border-border bg-surface/60 pr-1.5 pl-3 text-sm text-subtle transition hover:border-border-strong hover:text-muted lg:inline-flex"
                  )
                  .on("click", SiteHeaderMessage.RequestedPalette())
                  .children(
                    Icon(h, "search", "size-3.5"),
                    t.search,
                    h.span.class("ml-3").children(Kbd(h).children("Ctrl K"))
                  ),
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
                  ),
                h.button
                  .attr("type", "button")
                  .attr("aria-label", t.openPalette)
                  .attr("aria-haspopup", "dialog")
                  .class(
                    "hidden size-9 items-center justify-center rounded-control text-muted transition hover:bg-raised hover:text-fg md:inline-flex lg:hidden"
                  )
                  .on("click", SiteHeaderMessage.RequestedPalette())
                  .children(Icon(h, "search", "size-4")),
                h.button
                  .attr("type", "button")
                  .attr("aria-label", t.openMenu)
                  .attr("aria-haspopup", "dialog")
                  .class(
                    "inline-flex size-9 items-center justify-center rounded-control text-muted transition hover:bg-raised hover:text-fg md:hidden"
                  )
                  .on("click", SiteHeaderMessage.RequestedMenu())
                  .children(Icon(h, "menu", "size-4"))
              )
          ),
        model.paletteOpen
          ? CommandPalette(h, {
            props: { locale, items: palette },
            onEmit: { RequestedClose: () => SiteHeaderMessage.ClosedPalette() }
          })
          : null,
        model.menuOpen
          ? MobileMenu(h, {
            props: {
              locale,
              homeHref,
              alternateHref,
              sections: nav,
              pages,
              cvHref,
              active: trackSections ? model.active : ""
            },
            onEmit: {
              RequestedClose: () => SiteHeaderMessage.ClosedMenu(),
              RequestedSearch: () => SiteHeaderMessage.RequestedPalette()
            }
          })
          : null
      )
  }
})
