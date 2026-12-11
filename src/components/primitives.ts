/**
 * Design-system primitives: stateless view functions of `h`.
 *
 * Each returns the root element's builder, so callers chain more classes,
 * attributes and children: `Tile(h).class("md:col-span-2").children(...)`.
 * Styling uses only the semantic tokens from `src/theme.css`.
 */
import type { Html } from "effect/ui/html"
import { TypeOnView } from "./browser.ts"
import { Icon } from "./Icon.ts"

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

/** Page-width container with horizontal padding. */
export const Container = <M>(h: Html.H<M>) => h.div.class("mx-auto w-full max-w-6xl px-4 sm:px-6")

/**
 * A bento grid: 1 column on phones, 6 on wide screens. Tiles choose their
 * span with `col-span-*` / `row-span-*` classes.
 */
export const BentoGrid = <M>(h: Html.H<M>) =>
  h.div.class("grid auto-rows-[minmax(7rem,auto)] grid-cols-1 gap-3 sm:grid-cols-6")

export interface TileOptions {
  /** Hover lift and accent border, for tiles that are links or buttons. */
  readonly interactive?: boolean
  /** Remove the default padding, for media that bleeds to the edges. */
  readonly flush?: boolean
}

const tileClass = (options: TileOptions) =>
  [
    "spotlight group relative overflow-hidden rounded-tile border border-border bg-surface shadow-tile",
    options.flush === true ? "" : "p-5",
    options.interactive === true
      ? "transition duration-200 ease-standard hover:-translate-y-0.5 hover:border-border-strong hover:shadow-glow"
      : ""
  ].join(" ")

/** A bento tile. */
export const Tile = <M>(h: Html.H<M>, options: TileOptions = {}) =>
  h.div.attr("data-spotlight", "").class(tileClass(options))

/** A bento tile that is a link: the whole tile is clickable. */
export const LinkTile = <M>(h: Html.H<M>, href: string, options: Omit<TileOptions, "interactive"> = {}) =>
  h.a.attr("href", href).attr("data-spotlight", "").class(`block ${tileClass({ ...options, interactive: true })}`)

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

/**
 * A terminal prompt line: `~/projects $ ls`. `path` is the working directory,
 * `command` what was typed. Decorative, so hidden from screen readers; pair
 * it with a real heading. `typing` types the command out: `true` on load
 * (above the fold), `"on-view"` when it scrolls into view.
 */
export const Prompt = <M>(
  h: Html.H<M>,
  options: { readonly path: string; readonly command?: string; readonly typing?: boolean | "on-view" }
) =>
  h.p
    .attr("aria-hidden", "true")
    .class("font-mono text-xs text-subtle select-none")
    .children(
      h.span.class("text-accent").children(options.path),
      " $ ",
      options.command === undefined
        ? ""
        : options.typing === true
        ? h.span
          .attr("style", `--chars: ${options.command.length}`)
          .class("typing text-muted")
          .children(options.command)
        : options.typing === "on-view"
        ? h.span
          .attr("style", `--chars: ${options.command.length}`)
          .class("typing-on-view text-muted")
          .onMount(TypeOnView({}))
          .children(options.command)
        : h.span.class("text-muted").children(options.command)
    )

/** A section heading with its prompt line above. */
export const SectionHeading = <M>(
  h: Html.H<M>,
  options: { readonly id: string; readonly title: string; readonly command?: string }
) =>
  h.header
    .class("reveal mb-4 flex flex-col gap-1")
    .children(
      Prompt(h, { path: `~/${options.id}`, command: options.command ?? "ls", typing: "on-view" }),
      h.h2
        .attr("id", `${options.id}-title`)
        .class("text-2xl font-semibold tracking-tight text-fg")
        .children(options.title)
    )

/** Small uppercase label above a value. */
export const Label = <M>(h: Html.H<M>) => h.p.class("font-mono text-[0.7rem] uppercase tracking-wider text-subtle")

// ---------------------------------------------------------------------------
// Tags, keys, status
// ---------------------------------------------------------------------------

export type Tone = "neutral" | "accent" | "success" | "warning" | "danger"

const toneClass: Record<Tone, string> = {
  neutral: "border-border bg-raised text-muted",
  accent: "border-accent/30 bg-accent/10 text-accent",
  success: "border-success/30 bg-success/10 text-success",
  warning: "border-warning/30 bg-warning/10 text-warning",
  danger: "border-danger/30 bg-danger/10 text-danger"
}

/** A small monospace tag, such as a technology name. */
export const Tag = <M>(h: Html.H<M>, tone: Tone = "neutral") =>
  h.span.class(`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-xs ${toneClass[tone]}`)

/** A list of tags that wraps. */
export const TagList = <M>(h: Html.H<M>, tags: ReadonlyArray<string>, tone: Tone = "neutral") =>
  h.ul.class("flex flex-wrap gap-1.5").children(tags.map((tag) => h.li.children(Tag(h, tone).children(tag))))

/** A keyboard key, such as the Ctrl K hint. */
export const Kbd = <M>(h: Html.H<M>) =>
  h.kbd.class(
    "inline-flex min-w-5 items-center justify-center rounded border border-border bg-raised px-1.5 font-mono text-[0.7rem] text-muted"
  )

/** A pulsing status dot, such as "open to work". */
export const StatusDot = <M>(h: Html.H<M>, tone: Exclude<Tone, "neutral"> = "success") => {
  const color = { accent: "bg-accent", success: "bg-success", warning: "bg-warning", danger: "bg-danger" }[tone]
  return h.span
    .attr("aria-hidden", "true")
    .class("relative inline-flex size-2")
    .children(
      h.span.class(`absolute inline-flex size-full animate-ping rounded-full opacity-60 ${color}`),
      h.span.class(`relative inline-flex size-2 rounded-full ${color}`)
    )
}

// ---------------------------------------------------------------------------
// Buttons and links
// ---------------------------------------------------------------------------

export type ButtonVariant = "primary" | "secondary" | "ghost"

const buttonClass = (variant: ButtonVariant) =>
  [
    "inline-flex items-center justify-center gap-2 rounded-control px-3.5 py-2 text-sm font-medium",
    "transition duration-150 ease-standard disabled:pointer-events-none disabled:opacity-50",
    {
      primary: "bg-accent text-accent-fg hover:brightness-110",
      secondary: "border border-border bg-raised text-fg hover:border-border-strong",
      ghost: "text-muted hover:bg-raised hover:text-fg"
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
    .class(
      "inline-flex size-9 items-center justify-center rounded-control text-muted transition hover:bg-raised hover:text-fg"
    )
    .children(Icon(h, options.icon))

/** An inline text link in the accent color. */
export const TextLink = <M>(h: Html.H<M>, href: string) =>
  ExternalAware(h.a.attr("href", href), href).class(
    "text-accent underline decoration-accent/30 underline-offset-4 transition hover:decoration-accent"
  )

/** Whether a URL leaves the site (and should open in a new tab). */
export const isExternal = (href: string) => /^https?:\/\//.test(href)

/** Adds `target=_blank rel=noopener noreferrer` to external links. */
const ExternalAware = <B extends { attr(name: string, value: string): B }>(builder: B, href: string): B =>
  isExternal(href) ? builder.attr("target", "_blank").attr("rel", "noopener noreferrer") : builder
