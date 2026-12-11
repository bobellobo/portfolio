/**
 * A list of short strings (technologies, tags, roles) typed as chips: Enter
 * or a comma adds what's typed, Backspace in an empty box removes the last.
 * Only the text being typed lives here; the list belongs to the caller.
 */
import { Icon } from "#components/Icon"
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { inputClass, labelClass } from "./fields.ts"

export const TagsFieldEvents = UiSchema.TaggedEnum({
  Changed: { values: Schema.Array(Schema.String) }
})

export const TagsFieldMessage = UiSchema.TaggedEnum({
  TypedText: { value: Schema.String },
  PressedEnter: {},
  PressedBackspaceOnEmpty: {},
  LeftField: {},
  ClickedRemove: { index: Schema.Int }
})

/** Adds the comma-separated `text` to `values`, skipping blanks and duplicates. */
export const addTags = (values: ReadonlyArray<string>, text: string): ReadonlyArray<string> => {
  const next = [...values]
  for (const part of text.split(",")) {
    const tag = part.trim()
    if (tag !== "" && !next.includes(tag)) next.push(tag)
  }
  return next
}

export const TagsField = Html.component({
  name: "TagsField",
  props: Schema.Struct({
    label: Schema.String,
    values: Schema.Array(Schema.String),
    placeholder: Schema.String
  }),
  model: Schema.Struct({ text: Schema.String }),
  message: TagsFieldMessage,
  events: TagsFieldEvents
}).make({
  init: () => ({ text: "" }),
  update: {
    // A typed or pasted comma commits everything before it.
    TypedText: ($, { value }) => {
      if (!value.includes(",")) return $.set({ text: value })
      const cut = value.lastIndexOf(",")
      return $.set({ text: value.slice(cut + 1).trimStart() })
        .emit(TagsFieldEvents.Changed({ values: addTags($.props.values, value.slice(0, cut)) }))
    },
    PressedEnter: ($) =>
      $.model.text.trim() === ""
        ? $.model
        : $.set({ text: "" }).emit(TagsFieldEvents.Changed({ values: addTags($.props.values, $.model.text) })),
    LeftField: ($) =>
      $.model.text.trim() === ""
        ? $.model
        : $.set({ text: "" }).emit(TagsFieldEvents.Changed({ values: addTags($.props.values, $.model.text) })),
    PressedBackspaceOnEmpty: ($) =>
      $.props.values.length === 0
        ? $.model
        : $.emit(TagsFieldEvents.Changed({ values: $.props.values.slice(0, -1) })),
    ClickedRemove: ($, { index }) =>
      $.emit(TagsFieldEvents.Changed({ values: $.props.values.filter((_, i) => i !== index) }))
  },
  view: (h, model) => {
    const { label, values, placeholder } = h.props
    return h.div
      .class("flex flex-col gap-1.5")
      .children(
        h.span.class(labelClass).children(label),
        h.div
          .class(
            `${inputClass} flex min-h-10 flex-wrap items-center gap-1.5 py-1.5 focus-within:border-accent/70 focus-within:ring-2 focus-within:ring-accent/15`
          )
          .children(
            values.map((value, index) =>
              h.span
                .key(`${index}-${value}`)
                .class(
                  "inline-flex items-center gap-1 rounded-md border border-border bg-raised py-0.5 pr-0.5 pl-2 font-mono text-xs text-fg"
                )
                .children(
                  value,
                  h.button
                    .attr("type", "button")
                    .attr("aria-label", `Remove ${value}`)
                    .class("inline-flex size-4 items-center justify-center rounded text-subtle hover:text-danger")
                    .on("click", TagsFieldMessage.ClickedRemove({ index }))
                    .children(Icon(h, "x", "size-3"))
                )
            ),
            h.input
              .attr("type", "text")
              .attr("aria-label", label)
              .attr("placeholder", values.length === 0 ? placeholder : "")
              .attr("autocomplete", "off")
              .class("min-w-24 flex-1 bg-transparent py-0.5 text-sm text-fg outline-none placeholder:text-subtle")
              .value(model.text)
              .on("input", ({ value }) => TagsFieldMessage.TypedText({ value }))
              .on("blur", TagsFieldMessage.LeftField())
              .on(
                "keydown",
                ({ key, composing }) =>
                  composing
                    ? undefined
                    : key === "Enter"
                    ? TagsFieldMessage.PressedEnter()
                    : key === "Backspace" && model.text === ""
                    ? TagsFieldMessage.PressedBackspaceOnEmpty()
                    : undefined,
                { preventDefault: true }
              )
          ),
        h.p.class("text-xs text-subtle").children("Enter or comma to add, Backspace to remove the last.")
      )
  }
})
