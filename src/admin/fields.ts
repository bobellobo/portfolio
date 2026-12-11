/**
 * Form controls for the editors: stateless view functions of `h`. Each takes
 * the current value and an `onChange` that turns the next value into the
 * caller's message, so an editor is a tree of these over one slice of the
 * draft.
 */
import { Icon, iconNames } from "#components/Icon"
import type { Text } from "#domain/Content"
import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import { missingLocale } from "./draft.ts"

export const inputClass =
  "w-full rounded-control border border-border bg-bg px-3 py-2 text-sm text-fg outline-none transition placeholder:text-subtle focus:border-accent/70 focus:ring-2 focus:ring-accent/15"

export const labelClass = "font-mono text-[0.7rem] uppercase tracking-wider text-subtle"

/** Small square icon button, such as move up or remove. */
export const iconButtonClass =
  "inline-flex size-8 shrink-0 items-center justify-center rounded-control text-muted transition hover:bg-raised hover:text-fg disabled:pointer-events-none disabled:opacity-30"

const Hint = <M>(h: Html.H<M>, hint: string | undefined) =>
  hint === undefined ? null : h.p.class("text-xs text-subtle").children(hint)

/** A titled group of fields. */
export const Panel = <M>(h: Html.H<M>, title: string, description?: string) =>
  h.section
    .class("rounded-tile border border-border bg-surface p-5 shadow-tile")
    .forward((body) =>
      h.section
        .class("rounded-tile border border-border bg-surface shadow-tile")
        .children(
          h.header
            .class("border-b border-border px-5 py-3")
            .children(
              h.h2.class("text-sm font-semibold text-fg").children(title),
              description === undefined ? null : h.p.class("mt-0.5 text-xs text-subtle").children(description)
            ),
          body.class("flex flex-col gap-5 rounded-none border-0 bg-transparent p-5 shadow-none")
        )
    )

/** Fields side by side on wide screens. */
export const Row = <M>(h: Html.H<M>) => h.div.class("grid gap-5 sm:grid-cols-2")

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

export interface TextFieldOptions<M> {
  readonly label: string
  readonly value: string
  readonly onChange: (value: string) => M
  readonly hint?: string
  readonly placeholder?: string
  readonly mono?: boolean
  readonly type?: "text" | "url" | "email" | "month"
}

export const TextField = <M>(h: Html.H<M>, options: TextFieldOptions<M>) =>
  h.label
    .class("flex flex-col gap-1.5")
    .children(
      h.span.class(labelClass).children(options.label),
      h.input
        .attr("type", options.type ?? "text")
        .attr("placeholder", options.placeholder ?? "")
        .attr("spellcheck", options.mono === true ? "false" : "true")
        .class(`${inputClass} ${options.mono === true ? "font-mono" : ""}`)
        .value(options.value)
        .on("input", ({ value }) => options.onChange(value)),
      Hint(h, options.hint)
    )

export const TextArea = <M>(h: Html.H<M>, options: TextFieldOptions<M> & { readonly rows?: number }) =>
  h.label
    .class("flex flex-col gap-1.5")
    .children(
      h.span.class(labelClass).children(options.label),
      h.textarea
        .attr("rows", String(options.rows ?? 4))
        .attr("placeholder", options.placeholder ?? "")
        .class(`${inputClass} resize-y leading-relaxed ${options.mono === true ? "font-mono" : ""}`)
        .value(options.value)
        .on("input", ({ value }) => options.onChange(value)),
      Hint(h, options.hint)
    )

/** "FR missing" next to a label, when only one locale has text. */
export const TranslationWarning = <M>(h: Html.H<M>, text: Text) => {
  const missing = missingLocale(text)
  return missing === null ? null : h.span
    .attr("title", `The ${missing === "en" ? "English" : "French"} text is empty`)
    .class(
      "inline-flex items-center gap-1 rounded-md border border-warning/30 bg-warning/10 px-1.5 py-px font-mono text-[0.65rem] text-warning normal-case tracking-normal"
    )
    .children(Icon(h, "circle-alert", "size-3"), `${missing.toUpperCase()} missing`)
}

const LocaleTag = <M>(h: Html.H<M>, locale: string) =>
  h.span
    .attr("aria-hidden", "true")
    .class("pointer-events-none absolute top-2 right-2 font-mono text-[0.65rem] uppercase text-subtle")
    .children(locale)

/** One text per locale, English and French side by side. */
export const LocalizedField = <M>(
  h: Html.H<M>,
  options: {
    readonly label: string
    readonly value: Text
    readonly onChange: (value: Text) => M
    readonly hint?: string
    readonly rows?: number
  }
) => {
  const control = (locale: "en" | "fr") => {
    const name = `${options.label} (${locale === "en" ? "English" : "French"})`
    const changed = ({ value }: { readonly value: string }) => options.onChange({ ...options.value, [locale]: value })
    const control = options.rows === undefined
      ? h.input.attr("type", "text").attr("aria-label", name).attr("lang", locale)
        .class(`${inputClass} pr-9`).value(options.value[locale]).on("input", changed)
      : h.textarea.attr("rows", String(options.rows)).attr("aria-label", name).attr("lang", locale)
        .class(`${inputClass} resize-y pr-9 leading-relaxed`).value(options.value[locale]).on("input", changed)
    return h.div
      .class("relative")
      .children(
        control,
        LocaleTag(h, locale)
      )
  }
  return h.fieldset
    .class("flex min-w-0 flex-col gap-1.5")
    .children(
      h.legend
        .class(`${labelClass} mb-1.5 flex items-center gap-2`)
        .children(options.label, TranslationWarning(h, options.value)),
      h.div.class("grid gap-2 sm:grid-cols-2").children(control("en"), control("fr")),
      Hint(h, options.hint)
    )
}

// ---------------------------------------------------------------------------
// Choices
// ---------------------------------------------------------------------------

export const Toggle = <M>(
  h: Html.H<M>,
  options: {
    readonly label: string
    readonly checked: boolean
    readonly onChange: (checked: boolean) => M
    readonly hint?: string
  }
) =>
  h.label
    .class("flex cursor-pointer items-start gap-3")
    .children(
      h.input
        .attr("type", "checkbox")
        .class("peer sr-only")
        .checked(options.checked)
        .on("change", ({ checked }) => options.onChange(checked)),
      h.span
        .attr("aria-hidden", "true")
        .class(
          "relative mt-0.5 inline-flex h-5 w-9 shrink-0 rounded-full border border-border bg-raised transition peer-checked:border-accent/50 peer-checked:bg-accent/80 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent after:absolute after:top-0.5 after:left-0.5 after:size-3.5 after:rounded-full after:bg-fg after:transition peer-checked:after:translate-x-4 peer-checked:after:bg-accent-fg"
        ),
      h.span
        .class("flex flex-col")
        .children(
          h.span.class("text-sm text-fg").children(options.label),
          Hint(h, options.hint)
        )
    )

export const SelectField = <M, A extends string>(
  h: Html.H<M>,
  options: {
    readonly label: string
    readonly value: A
    readonly choices: ReadonlyArray<{ readonly value: A; readonly label: string }>
    readonly onChange: (value: A) => M
  }
) =>
  h.label
    .class("flex flex-col gap-1.5")
    .children(
      h.span.class(labelClass).children(options.label),
      h.select
        .class(inputClass)
        .value(options.value)
        .on("change", ({ value }) => {
          const choice = options.choices.find((c) => c.value === value)
          return choice === undefined ? undefined : options.onChange(choice.value)
        })
        .children(options.choices.map((choice) => h.option.attr("value", choice.value).children(choice.label)))
    )

/** A Lucide icon name, with the bundled names as suggestions and a live preview. */
export const IconField = <M>(
  h: Html.H<M>,
  options: {
    readonly label: string
    readonly value: string
    readonly onChange: (value: string) => M
    readonly id: string
  }
) =>
  h.label
    .class("flex flex-col gap-1.5")
    .children(
      h.span.class(labelClass).children(options.label),
      h.div
        .class("flex items-center gap-2")
        .children(
          h.span
            .class(
              "inline-flex size-9 shrink-0 items-center justify-center rounded-control border border-border bg-raised text-accent"
            )
            .children(Icon(h, options.value, "size-4")),
          h.input
            .attr("type", "text")
            .attr("list", `${options.id}-icons`)
            .attr("spellcheck", "false")
            .attr("autocomplete", "off")
            .class(`${inputClass} font-mono`)
            .value(options.value)
            .on("input", ({ value }) => options.onChange(value.trim())),
          h.datalist
            .attr("id", `${options.id}-icons`)
            .children(iconNames.map((name) => h.option.attr("value", name)))
        ),
      options.value === "" || iconNames.includes(options.value as (typeof iconNames)[number])
        ? null
        : h.p.class("text-xs text-warning").children("Not a bundled icon: it shows as a placeholder.")
    )

// ---------------------------------------------------------------------------
// Lists
// ---------------------------------------------------------------------------

/** Move up, move down and a two-step remove for one item of a list. */
export const ItemActions = <M>(
  h: Html.H<M>,
  options: {
    readonly index: number
    readonly count: number
    readonly onMove: (to: number) => M
    readonly onRemove: M
    readonly name: string
  }
) =>
  h.div
    .class("flex items-center gap-0.5")
    .children(
      h.button
        .attr("type", "button")
        .attr("aria-label", `Move ${options.name} up`)
        .attr("title", "Move up")
        .class(iconButtonClass)
        .disabled(options.index === 0)
        .on("click", options.onMove(options.index - 1))
        .children(Icon(h, "arrow-up")),
      h.button
        .attr("type", "button")
        .attr("aria-label", `Move ${options.name} down`)
        .attr("title", "Move down")
        .class(iconButtonClass)
        .disabled(options.index === options.count - 1)
        .on("click", options.onMove(options.index + 1))
        .children(Icon(h, "arrow-down")),
      RemoveButton(h, { name: options.name, onRemove: options.onRemove })
    )

/**
 * Remove behind a confirmation, without a dialog or any state: the first
 * click opens a `<details>` holding the real button.
 */
export const RemoveButton = <M>(h: Html.H<M>, options: { readonly name: string; readonly onRemove: M }) =>
  h.details
    .class("group relative")
    .children(
      h.summary
        .attr("aria-label", `Remove ${options.name}`)
        .attr("title", "Remove")
        .class(`${iconButtonClass} cursor-pointer list-none hover:text-danger [&::-webkit-details-marker]:hidden`)
        .children(Icon(h, "trash-2")),
      h.div
        .class(
          "absolute top-full right-0 z-20 mt-1 flex w-max items-center gap-2 rounded-control border border-border bg-surface p-2 shadow-tile"
        )
        .children(
          h.span.class("text-xs text-muted").children(`Remove ${options.name}?`),
          h.button
            .attr("type", "button")
            .class("rounded-md bg-danger px-2 py-1 text-xs font-medium text-bg hover:brightness-110")
            .on("click", options.onRemove)
            .children("Remove")
        )
    )

/**
 * An editable list: one card per item with move and remove, and an add
 * button. `render` draws an item's fields; `set` replaces it.
 */
export const ListField = <M, A, R = never>(
  h: Html.H<M>,
  options: {
    readonly label: string
    readonly items: ReadonlyArray<A>
    readonly onChange: (items: ReadonlyArray<A>) => M
    readonly create: () => A
    readonly addLabel: string
    readonly itemName: (item: A, index: number) => string
    readonly render: (item: A, index: number, set: (item: A) => M) => View.Content<M, R>
    readonly hint?: string
  }
) => {
  const { items, onChange } = options
  const move = (from: number) => (to: number) => {
    const next = [...items]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item!)
    return onChange(next)
  }
  return h.fieldset
    .class("flex min-w-0 flex-col gap-2")
    .children(
      h.legend.class(`${labelClass} mb-1.5`).children(options.label),
      Hint(h, options.hint),
      items.map((item, index) =>
        h.div
          .key(String(index))
          .class("flex gap-2 rounded-control border border-border bg-bg/50 p-3")
          .children(
            h.div.class("min-w-0 flex-1").children(
              options.render(item, index, (next) => onChange(items.map((x, i) => (i === index ? next : x))))
            ),
            ItemActions(h, {
              index,
              count: items.length,
              name: options.itemName(item, index),
              onMove: move(index),
              onRemove: onChange(items.filter((_, i) => i !== index))
            }).class("flex-col self-start")
          )
      ),
      h.button
        .attr("type", "button")
        .class(
          "inline-flex items-center gap-1.5 self-start rounded-control border border-dashed border-border px-3 py-1.5 text-xs text-muted transition hover:border-accent/60 hover:text-accent"
        )
        .on("click", onChange([...items, options.create()]))
        .children(Icon(h, "plus", "size-3.5"), options.addLabel)
    )
}
