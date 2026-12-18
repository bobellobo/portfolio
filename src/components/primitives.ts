/**
 * Design-system primitives: stateless view functions of `h`.
 *
 * Each returns the root element's builder, so callers chain more classes,
 * attributes and children: `SectionHeading(h, ...).class("mb-8")`.
 * Styling uses only the semantic tokens from `src/theme.css`.
 *
 * The look is editorial: lists are full-width rows separated by rules
 * (`rule`), not cards; metadata is small mono text; one accent, rarely.
 */
import type { Html } from "effect/ui/html"
import { Icon } from "./Icon.ts"

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

/** Page-width container with horizontal padding. */
export const Container = <M>(h: Html.H<M>) => h.div.class("mx-auto w-full max-w-7xl px-5 sm:px-10")

/** A major rule above a row: full strength, the page's main separator. */
export const rule = "border-t border-fg"

/** A minor rule, between items inside a row. */
export const hairline = "border-t border-border"

/**
 * Column labels above a table of rows: small mono words, hidden on phones
 * where the rows stack. `columns` is the rows' own grid template and gap
 * classes (without `grid`), so the labels line up with their columns.
 */
export const ColumnLabels = <M>(h: Html.H<M>, columns: string, labels: ReadonlyArray<string>) =>
  h.div
    .attr("aria-hidden", "true")
    .class(`hidden pb-2 font-mono text-[0.7rem] text-subtle md:grid ${columns}`)
    .children(labels.map((label) => h.span.children(label)))

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

/**
 * A section title: huge uppercase words on the left, a small mono note on
 * the right (such as a count: "08 projects").
 */
export const SectionHeading = <M>(
  h: Html.H<M>,
  options: { readonly id: string; readonly title: string; readonly meta?: string }
) =>
  h.header
    .class("reveal mb-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 sm:mb-8")
    .children(
      h.h2
        .attr("id", `${options.id}-title`)
        .class("headline text-5xl text-fg sm:text-6xl lg:text-7xl")
        .children(options.title),
      options.meta === undefined ? null : Meta(h).children(options.meta)
    )

/** Small mono metadata: dates, counts, places. */
export const Meta = <M>(h: Html.H<M>) => h.p.class("font-mono text-xs text-subtle")

/** Small uppercase label above a value. */
export const Label = <M>(h: Html.H<M>) => h.p.class("font-mono text-[0.7rem] uppercase tracking-wider text-subtle")

/** Two-digit numbering for rows and sheets: 1 → "01". */
export const twoDigits = (n: number) => String(n).padStart(2, "0")

// ---------------------------------------------------------------------------
// Tags, keys, status
// ---------------------------------------------------------------------------

export type Tone = "neutral" | "accent" | "success" | "warning" | "danger"

const toneClass: Record<Tone, string> = {
  neutral: "text-subtle",
  accent: "text-accent",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger"
}

/** A small mono word, such as a technology name or a status. */
export const Tag = <M>(h: Html.H<M>, tone: Tone = "neutral") =>
  h.span.class(`inline-flex items-center gap-1 font-mono text-xs ${toneClass[tone]}`)

/** Tags as one line of mono words separated by dots: "Docker · Caddy · Jitsi". */
export const TagList = <M>(h: Html.H<M>, tags: ReadonlyArray<string>, tone: Tone = "neutral") =>
  h.ul
    .class(`flex flex-wrap gap-x-2 font-mono text-xs leading-relaxed ${toneClass[tone]}`)
    .children(tags.map((tag, index) =>
      h.li.children(
        index === 0 ? null : h.span.attr("aria-hidden", "true").class("mr-2 text-border-strong").children("·"),
        tag
      )
    ))

/** A keyboard key, such as the Ctrl K hint. */
export const Kbd = <M>(h: Html.H<M>) =>
  h.kbd.class(
    "inline-flex min-w-5 items-center justify-center rounded-control border border-border px-1 font-mono text-[0.7rem] text-subtle"
  )

/** A status dot, such as "open to work". The accent, by default. */
export const StatusDot = <M>(h: Html.H<M>, tone: Exclude<Tone, "neutral"> = "accent") => {
  const color = { accent: "bg-accent", success: "bg-success", warning: "bg-warning", danger: "bg-danger" }[tone]
  return h.span.attr("aria-hidden", "true").class(`inline-flex size-2 shrink-0 rounded-full ${color}`)
}

// ---------------------------------------------------------------------------
// Buttons and links
// ---------------------------------------------------------------------------

export type ButtonVariant = "primary" | "secondary" | "ghost"

const buttonClass = (variant: ButtonVariant) =>
  [
    "inline-flex items-center justify-center gap-2 rounded-control px-4 py-2.5 text-sm font-medium",
    "transition duration-150 ease-standard disabled:pointer-events-none disabled:opacity-40",
    {
      primary: "border border-fg bg-fg text-bg hover:border-accent hover:bg-accent hover:text-accent-fg",
      secondary: "border border-fg text-fg hover:bg-fg hover:text-bg",
      ghost: "text-muted hover:text-fg"
    }[variant]
  ].join(" ")

/** Classes for buttons, so `kit` Buttons and plain elements share the look. */
export const buttonClasses = buttonClass

/** A link styled as a button. External links open in a new tab. */
export const ButtonLink = <M>(h: Html.H<M>, href: string, variant: ButtonVariant = "secondary") =>
  ExternalAware(h.a.attr("href", href), href).class(buttonClass(variant))

/** An icon-only button link. `label` is announced to screen readers. */
export const IconLink = <M>(
  h: Html.H<M>,
  options: { readonly href: string; readonly icon: string; readonly label: string }
) =>
  ExternalAware(h.a.attr("href", options.href), options.href)
    .attr("aria-label", options.label)
    .attr("title", options.label)
    .class("inline-flex size-9 items-center justify-center rounded-control text-muted transition hover:text-fg")
    .children(Icon(h, options.icon))

/** Underline classes shared by text links and Markdown links. */
export const textLinkClasses =
  "underline decoration-border-strong decoration-1 underline-offset-4 transition hover:text-accent hover:decoration-accent"

/** An inline text link: underlined, the accent on hover. */
export const TextLink = <M>(h: Html.H<M>, href: string) =>
  ExternalAware(h.a.attr("href", href), href).class(`text-fg ${textLinkClasses}`)

/** Whether a URL leaves the site (and should open in a new tab). */
export const isExternal = (href: string) => /^https?:\/\//.test(href)

/** Adds `target=_blank rel=noopener noreferrer` to external links. */
export const ExternalAware = <B extends { attr(name: string, value: string): B }>(builder: B, href: string): B =>
  isExternal(href) ? builder.attr("target", "_blank").attr("rel", "noopener noreferrer") : builder
