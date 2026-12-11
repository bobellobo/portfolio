/**
 * The command palette (Ctrl/⌘ K): jump to a section, project or page, or run
 * an action. Also the mobile menu. Mounted only while open, so every opening
 * starts fresh; the native modal <dialog> handles focus and Escape.
 */
import type { Locale } from "#domain/Locale"
import { Schema } from "effect"
import { Command, UiSchema } from "effect/ui"
import { Html, HtmlSubscription } from "effect/ui/html"
import { ClickElement, CopyText, ScrollIntoView, ToggleTheme } from "./browser.ts"
import { Icon } from "./Icon.ts"
import { Kbd } from "./primitives.ts"

export const PaletteItem = Schema.Struct({
  id: Schema.String,
  group: Schema.String,
  label: Schema.String,
  /** Extra words that match the search but aren't shown. */
  keywords: Schema.String,
  icon: Schema.String,
  /** Where a link goes, or the action a button runs. */
  target: Schema.TaggedUnion({
    Link: { href: Schema.String },
    /** A file the server serves, such as the CV: downloaded, never routed. */
    Download: { href: Schema.String },
    ToggleTheme: {},
    Copy: { text: Schema.String, done: Schema.String }
  })
})
export type PaletteItem = typeof PaletteItem.Type

const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()

/** Every word of the query appears somewhere in the item. */
export const filterItems = (items: ReadonlyArray<PaletteItem>, query: string) => {
  const words = normalize(query).split(/\s+/).filter((word) => word !== "")
  if (words.length === 0) return items
  return items.filter((item) => {
    const haystack = normalize(`${item.label} ${item.group} ${item.keywords}`)
    return words.every((word) => haystack.includes(word))
  })
}

const text = {
  en: { label: "Command palette", placeholder: "Type a command or search…", empty: "No results.", close: "Close" },
  fr: {
    label: "Palette de commandes",
    placeholder: "Tapez une commande ou cherchez…",
    empty: "Aucun résultat.",
    close: "Fermer"
  }
}

export const CommandPaletteMessage = UiSchema.TaggedEnum({
  TypedQuery: { query: Schema.String },
  PressedDown: {},
  PressedUp: {},
  PressedEnter: {},
  HoveredItem: { index: Schema.Int },
  ClickedItem: { id: Schema.String },
  CancelledDialog: {},
  CopiedText: { ok: Schema.Boolean }
})

export const CommandPaletteEvents = UiSchema.TaggedEnum({ RequestedClose: {} })

export const CommandPalette = Html.component({
  name: "CommandPalette",
  props: Schema.Struct({
    locale: Schema.Literals(["en", "fr"]),
    items: Schema.Array(PaletteItem)
  }),
  model: Schema.Struct({
    query: Schema.String,
    highlighted: Schema.Int,
    /** Feedback shown after an action, such as "Email copied". */
    notice: Schema.NullOr(Schema.String)
  }),
  message: CommandPaletteMessage,
  events: CommandPaletteEvents
}).make({
  init: () => ({ query: "", highlighted: 0, notice: null }),
  update: ($, message) => {
    const results = filterItems($.props.items, $.model.query)
    // Moving the highlight also scrolls it into view in the results list.
    const move = (by: number) =>
      results.length === 0 ? $.model : $.evolve({
        highlighted: (i) => (i + by + results.length) % results.length,
        notice: () => null
      }).run(ScrollIntoView.make({ selector: "[data-palette-active=\"true\"]" }).pipe(Command.asNoop))
    const activate = (item: PaletteItem | undefined) => {
      if (item === undefined) return $.model
      switch (item.target._tag) {
        // The link's own click navigates; the palette just closes.
        case "Link":
        case "Download":
          return $.emit(CommandPaletteEvents.RequestedClose())
        case "ToggleTheme":
          return $.run(ToggleTheme.make({}).pipe(Command.asNoop))
        case "Copy": {
          const done = item.target.done
          return $.evolve({ notice: () => done }).run(
            CopyText.make({ text: item.target.text }).pipe(
              Command.map((ok) => CommandPaletteMessage.CopiedText({ ok }))
            )
          )
        }
      }
    }
    return CommandPaletteMessage.match(message, {
      TypedQuery: ({ query }) => $.set({ query, highlighted: 0, notice: null }),
      PressedDown: () => move(1),
      PressedUp: () => move(-1),
      // Enter clicks the highlighted entry, so a link navigates exactly as
      // a click would; its ClickedItem then closes the palette.
      PressedEnter: () =>
        results[$.model.highlighted] === undefined
          ? $.model
          : $.run(ClickElement.make({ selector: "[data-palette-active=\"true\"]" }).pipe(Command.asNoop)),
      HoveredItem: ({ index }) => $.evolve({ highlighted: () => index }),
      ClickedItem: ({ id }) => activate(results.find((item) => item.id === id)),
      CancelledDialog: () => $.emit(CommandPaletteEvents.RequestedClose()),
      CopiedText: ({ ok }) => ok ? $.model : $.evolve({ notice: () => null })
    })
  },
  subscriptions: () => [
    HtmlSubscription.shortcuts([
      { key: "ArrowDown", message: CommandPaletteMessage.PressedDown(), whileTyping: true, whileModal: true },
      { key: "ArrowUp", message: CommandPaletteMessage.PressedUp(), whileTyping: true, whileModal: true },
      { key: "Enter", message: CommandPaletteMessage.PressedEnter(), whileTyping: true, whileModal: true }
    ])
  ],
  view: (h, model) => {
    const t = text[h.props.locale as Locale]
    const results = filterItems(h.props.items, model.query)
    const groups = [...new Set(results.map((item) => item.group))]
    return h.dialog
      .attr("aria-label", t.label)
      .class(
        "m-auto mt-[12vh] w-[min(36rem,calc(100vw-2rem))] overflow-hidden rounded-tile border border-border bg-surface p-0 text-fg shadow-glow"
      )
      .modal(true)
      .on("cancel", CommandPaletteMessage.CancelledDialog())
      .children(
        h.div
          .class("flex items-center gap-3 border-b border-border px-4")
          .children(
            Icon(h, "search", "size-4 text-subtle"),
            h.input
              .attr("type", "text")
              .attr("autofocus", "")
              .attr("role", "combobox")
              .attr("aria-expanded", "true")
              .attr("aria-controls", "palette-results")
              .attr("aria-label", t.label)
              .attr("placeholder", t.placeholder)
              .attr("autocomplete", "off")
              .attr("spellcheck", "false")
              .class("h-12 flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-subtle")
              .value(model.query)
              .on("input", ({ value }) => CommandPaletteMessage.TypedQuery({ query: value })),
            Kbd(h).children("Esc")
          ),
        h.div
          .attr("id", "palette-results")
          .attr("role", "listbox")
          .class("max-h-[min(24rem,60vh)] overflow-y-auto p-2")
          .children(
            results.length === 0
              ? h.p.class("px-3 py-8 text-center text-sm text-subtle").children(t.empty)
              : groups.map((group) =>
                h.div
                  .class("mb-1")
                  .children(
                    h.p.class("px-3 pt-2 pb-1 font-mono text-[0.68rem] uppercase tracking-wider text-subtle")
                      .children(group),
                    results.filter((item) => item.group === group).map((item) => {
                      const index = results.indexOf(item)
                      const active = index === model.highlighted
                      // Every entry is an <a>: links carry an href (the Router
                      // handles the click), actions don't.
                      const anchor = item.target._tag === "Link"
                        ? h.a.attr("href", item.target.href)
                        : item.target._tag === "Download"
                        ? h.a.attr("href", item.target.href).attr("download", "")
                        : h.a
                      const base = anchor
                        .attr("role", "option")
                        .attr("aria-selected", active ? "true" : "false")
                        .attr("data-palette-active", String(active))
                        .class(
                          `flex w-full cursor-pointer items-center gap-3 rounded-control px-3 py-2 text-left text-sm transition-colors ${
                            active ? "bg-raised text-fg" : "text-muted"
                          }`
                        )
                        .on("pointerenter", CommandPaletteMessage.HoveredItem({ index }))
                        .on("click", CommandPaletteMessage.ClickedItem({ id: item.id }))
                      return base.children(
                        Icon(h, item.icon, `size-4 ${active ? "text-accent" : "text-subtle"}`),
                        h.span.class("flex-1 truncate").children(item.label),
                        active ? Icon(h, "arrow-right", "size-3.5 text-subtle") : null
                      )
                    })
                  )
              )
          ),
        h.div
          .class(
            "flex items-center justify-between gap-3 border-t border-border px-4 py-2 font-mono text-[0.68rem] text-subtle"
          )
          .children(
            h.span.attr("aria-live", "polite").class("text-accent").children(model.notice ?? ""),
            h.span
              .class("flex items-center gap-1.5")
              .children(Kbd(h).children("↑"), Kbd(h).children("↓"), Kbd(h).children("↵"))
          )
      )
  }
})
