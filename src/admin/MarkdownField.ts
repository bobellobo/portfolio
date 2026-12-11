/**
 * Markdown in both locales, side by side: write in a textarea, or preview
 * it rendered with the site's typography. Parsing runs in the browser (the
 * parser ships only in the admin's chunk) and reports what the site can't
 * render, by line, while typing.
 */
import { Prose } from "#components/Prose"
import { Text } from "#domain/Content"
import type { Locale } from "#domain/Locale"
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html, MarkdownParser } from "effect/ui/html"
import { inputClass, labelClass, TranslationWarning } from "./fields.ts"

export const MarkdownFieldEvents = UiSchema.TaggedEnum({ Changed: { value: Text } })

export const MarkdownFieldMessage = UiSchema.TaggedEnum({
  ClickedMode: { preview: Schema.Boolean },
  EditedLocale: { locale: Schema.Literals(["en", "fr"]), value: Schema.String }
})

const locales: ReadonlyArray<Locale> = ["en", "fr"]

export const MarkdownField = Html.component({
  name: "MarkdownField",
  props: Schema.Struct({
    label: Schema.String,
    value: Text,
    rows: Schema.Int,
    hint: Schema.String
  }),
  model: Schema.Struct({ preview: Schema.Boolean }),
  message: MarkdownFieldMessage,
  events: MarkdownFieldEvents
}).make({
  init: () => ({ preview: false }),
  update: {
    ClickedMode: ($, { preview }) => $.set({ preview }),
    EditedLocale: ($, { locale, value }) =>
      $.emit(MarkdownFieldEvents.Changed({ value: { ...$.props.value, [locale]: value } }))
  },
  view: (h, model) => {
    const { label, value, rows, hint } = h.props
    const tab = (preview: boolean, text: string) =>
      h.button
        .attr("type", "button")
        .attr("aria-pressed", model.preview === preview ? "true" : "false")
        .class(
          `rounded-md px-2 py-0.5 font-mono text-[0.7rem] transition ${
            model.preview === preview ? "bg-raised text-fg" : "text-subtle hover:text-fg"
          }`
        )
        .on("click", MarkdownFieldMessage.ClickedMode({ preview }))
        .children(text)

    const column = (locale: Locale) => {
      const source = value[locale]
      const parsed = MarkdownParser.parseMarkdownLenient(source)
      const name = `${label} (${locale === "en" ? "English" : "French"})`
      return h.div
        .class("flex min-w-0 flex-col gap-1.5")
        .children(
          h.span.class("font-mono text-[0.65rem] uppercase text-subtle").children(locale),
          model.preview
            ? h.div
              .attr("aria-label", `${name}, preview`)
              .class("min-h-24 overflow-auto rounded-control border border-border bg-bg p-4")
              .children(
                source.trim() === ""
                  ? h.p.class("text-sm text-subtle italic").children("Empty")
                  : Prose(h, parsed.document, { locale })
              )
            : h.textarea
              .attr("aria-label", name)
              .attr("lang", locale)
              .attr("rows", String(rows))
              .attr("spellcheck", "true")
              .class(`${inputClass} resize-y font-mono text-[0.8rem] leading-relaxed`)
              .value(source)
              .on("input", ({ value }) => MarkdownFieldMessage.EditedLocale({ locale, value })),
          parsed.problems.length === 0 ? null : h.ul
            .attr("role", "status")
            .class("flex flex-col gap-0.5 text-xs text-warning")
            .children(parsed.problems.map((problem, i) => h.li.key(String(i)).children(problem.message)))
        )
    }

    return h.fieldset
      .class("flex min-w-0 flex-col gap-1.5")
      .children(
        h.legend
          .class("mb-1.5 flex w-full items-center gap-2")
          .children(
            h.span.class(`${labelClass} flex items-center gap-2`).children(label, TranslationWarning(h, value)),
            h.span
              .class("ml-auto flex items-center gap-0.5 rounded-control border border-border p-0.5")
              .children(tab(false, "Write"), tab(true, "Preview"))
          ),
        h.div.class("grid gap-3 lg:grid-cols-2").children(locales.map(column)),
        hint === "" ? null : h.p.class("text-xs text-subtle").children(hint)
      )
  }
})
