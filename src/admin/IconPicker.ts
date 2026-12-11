/**
 * Picks one of the bundled Lucide icons: a button showing the current icon
 * opens a dialog with a search box and every icon the site ships. Enter
 * picks the first match. Mounted only while open, like the media picker.
 */
import { Icon, iconNames } from "#components/Icon"
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { iconButtonClass, inputClass, labelClass } from "./fields.ts"

export const IconPickerEvents = UiSchema.TaggedEnum({ Picked: { name: Schema.NullOr(Schema.String) } })

export const IconPickerMessage = UiSchema.TaggedEnum({
  ClickedOpen: {},
  ClosedDialog: {},
  TypedFilter: { filter: Schema.String },
  PressedEnter: {},
  ClickedIcon: { name: Schema.NullOr(Schema.String) }
})

/** Icons whose name contains every word typed, in order of the bundled list. */
export const filterIcons = (filter: string): ReadonlyArray<string> => {
  const words = filter.toLowerCase().split(/[\s-]+/).filter((word) => word !== "")
  return iconNames.filter((name) => words.every((word) => name.includes(word)))
}

const isKnown = (name: string) => (iconNames as ReadonlyArray<string>).includes(name)

export const IconPicker = Html.component({
  name: "IconPicker",
  props: Schema.Struct({
    label: Schema.String,
    /** `null` for no icon, which only an optional field offers. */
    value: Schema.NullOr(Schema.String),
    optional: Schema.Boolean
  }),
  model: Schema.Struct({ open: Schema.Boolean, filter: Schema.String }),
  message: IconPickerMessage,
  events: IconPickerEvents
}).make({
  init: () => ({ open: false, filter: "" }),
  update: {
    ClickedOpen: ($) => $.set({ open: true, filter: "" }),
    ClosedDialog: ($) => $.set({ open: false, filter: "" }),
    TypedFilter: ($, { filter }) => $.set({ open: true, filter }),
    PressedEnter: ($) => {
      const first = filterIcons($.model.filter)[0]
      return first === undefined
        ? $.model
        : $.set({ open: false, filter: "" }).emit(IconPickerEvents.Picked({ name: first }))
    },
    ClickedIcon: ($, { name }) => $.set({ open: false, filter: "" }).emit(IconPickerEvents.Picked({ name }))
  },
  view: (h, model) => {
    const { label, value, optional } = h.props
    const matches = filterIcons(model.filter)
    const tile = (name: string | null, text: string) => {
      const current = name === value
      return h.li.key(name ?? "none").children(
        h.button
          .attr("type", "button")
          .attr("title", text)
          .attr("aria-label", text)
          .attr("aria-pressed", current ? "true" : "false")
          .class(
            `flex w-full flex-col items-center gap-1.5 rounded-control border px-1 py-2.5 transition hover:border-accent hover:text-accent ${
              current ? "border-accent bg-accent/10 text-accent" : "border-border text-muted"
            }`
          )
          .on("click", IconPickerMessage.ClickedIcon({ name }))
          .children(
            name === null ? Icon(h, "x", "size-5 text-subtle") : Icon(h, name, "size-5"),
            h.span.class("w-full truncate text-center font-mono text-[0.6rem]").children(text)
          )
      )
    }

    return h.div
      .class("flex flex-col gap-1.5")
      .children(
        h.span.class(labelClass).children(label),
        h.button
          .attr("type", "button")
          .attr("aria-label", `${label}: ${value ?? "none"}. Choose another`)
          .class(`${inputClass} flex items-center gap-2.5 text-left`)
          .on("click", IconPickerMessage.ClickedOpen())
          .children(
            h.span
              .class(
                "inline-flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-raised text-accent"
              )
              .children(value === null ? Icon(h, "x", "size-3.5 text-subtle") : Icon(h, value, "size-4")),
            h.span.class(`flex-1 truncate font-mono ${value === null ? "text-subtle" : "text-fg"}`).children(
              value ?? "No icon"
            ),
            Icon(h, "chevron-down", "size-4 text-subtle")
          ),
        value === null || isKnown(value)
          ? null
          : h.p.class("text-xs text-warning").children(
            `"${value}" isn't a bundled icon: the site shows a placeholder. Choose another.`
          ),
        model.open
          ? h.dialog
            .attr("aria-label", `Choose ${label}`)
            .class(
              "m-auto w-[min(40rem,calc(100vw-2rem))] overflow-hidden rounded-tile border border-border bg-surface p-0 text-fg shadow-glow backdrop:bg-bg/70"
            )
            .modal(true)
            .on("cancel", IconPickerMessage.ClosedDialog())
            .children(
              h.header
                .class("flex items-center gap-3 border-b border-border px-4 py-3")
                .children(
                  Icon(h, "search", "size-4 text-subtle"),
                  h.input
                    .attr("type", "text")
                    .attr("autofocus", "")
                    .attr("aria-label", "Search icons")
                    .attr("placeholder", `Search ${iconNames.length} icons…`)
                    .attr("autocomplete", "off")
                    .attr("spellcheck", "false")
                    .class("h-8 flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-subtle")
                    .value(model.filter)
                    .on("input", ({ value }) => IconPickerMessage.TypedFilter({ filter: value }))
                    .on(
                      "keydown",
                      ({ key, composing }) =>
                        key === "Enter" && !composing ? IconPickerMessage.PressedEnter() : undefined,
                      { preventDefault: true }
                    ),
                  h.button
                    .attr("type", "button")
                    .attr("aria-label", "Close")
                    .class(iconButtonClass)
                    .on("click", IconPickerMessage.ClosedDialog())
                    .children(Icon(h, "x"))
                ),
              h.div
                .class("max-h-[60vh] overflow-y-auto p-4")
                .children(
                  matches.length === 0
                    ? h.p.class("py-8 text-center text-sm text-subtle").children(
                      "No icon matches. Icons are added in src/components/Icon.ts."
                    )
                    : h.ul
                      .class("grid grid-cols-4 gap-2 sm:grid-cols-6")
                      .children(
                        optional && model.filter === "" ? tile(null, "none") : null,
                        matches.map((name) => tile(name, name))
                      )
                )
            )
          : null
      )
  }
})
