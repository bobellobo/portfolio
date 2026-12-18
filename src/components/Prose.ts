/**
 * Renders a parsed Markdown document with the site's typography.
 *
 * Markdown is parsed on the server (`markdown.ts`) and reaches the browser as
 * a `Markdown.Document`, so the parser never ships to the client. Only safe
 * URL schemes survive parsing (http, https, mailto, tel, relative).
 */
import type { Locale } from "#domain/Locale"
import { Option } from "effect"
import { Html, Markdown } from "effect/ui/html"
import { isExternal, textLinkClasses } from "./primitives.ts"

/** `/projects/x` is printed under the current locale: `/fr/projects/x`. */
export const localizeHref = (href: string, locale: Locale) =>
  href.startsWith("/") && !href.startsWith("//") ? `/${locale}${href}` : href

const headingClass: Record<Markdown.HeadingLevel, string> = {
  1: "mt-12 mb-4 font-sans text-3xl font-semibold tracking-tight text-fg",
  2: "mt-12 mb-3 font-sans text-2xl font-semibold tracking-tight text-fg",
  3: "mt-8 mb-2 font-sans text-xl font-semibold tracking-tight text-fg",
  4: "mt-6 mb-2 font-sans text-lg font-semibold text-fg",
  5: "mt-6 mb-2 font-sans font-semibold text-fg",
  6: "mt-6 mb-2 font-mono text-xs uppercase tracking-wider text-subtle"
}

const sizeClass = {
  /** Body text of pages and sections. */
  default: "text-[1.1875rem] leading-[1.55]",
  /** Notes inside rows (experience, highlights). */
  small: "text-[1.0625rem] leading-[1.5]",
  /** The hero's bio. */
  large: "text-[1.375rem] leading-[1.45] sm:text-[1.5rem]"
} as const

export interface ProseOptions {
  readonly locale: Locale
  /** `lead` enlarges the first paragraph, for intros. */
  readonly lead?: boolean
  readonly size?: keyof typeof sizeClass
  /** `fg` for text that leads (the hero's bio); `muted` by default. */
  readonly tone?: "muted" | "fg"
}

/** Markdown in the reading serif. Headings, code and lists keep the sans and the mono. */
export const Prose = <M>(h: Html.H<M>, document: Markdown.Document, options: ProseOptions) =>
  Markdown.view(h, document, {
    views: {
      Heading: (h, heading, content) =>
        h.el(`h${heading.level}`).attr("class", headingClass[heading.level]).children(content),
      Paragraph: (h, _paragraph, content) => h.p.class("my-4 first:mt-0 last:mb-0").children(content),
      Link: (h, link, content) => {
        const href = localizeHref(link.url, options.locale)
        const a = h.a.attr("href", href).class(`text-fg ${textLinkClasses}`)
        const titled = Option.isSome(link.title) ? a.attr("title", link.title.value) : a
        return (isExternal(href) ? titled.attr("target", "_blank").attr("rel", "noopener noreferrer") : titled)
          .children(content)
      },
      Strong: (h, _strong, content) => h.strong.class("font-semibold text-fg").children(content),
      Emphasis: (h, _emphasis, content) => h.em.children(content),
      Strikethrough: (h, _strike, content) => h.del.class("text-subtle").children(content),
      InlineCode: (h, code) =>
        h.code.class("bg-raised px-1 py-0.5 font-mono text-[0.8em] text-fg").children(code.value),
      CodeBlock: (h, block) =>
        h.pre
          .class("my-6 overflow-x-auto border-y border-border py-4 font-mono text-sm leading-relaxed text-fg")
          .attr("data-language", Option.getOrElse(block.language, () => "text"))
          .children(h.code.children(block.value)),
      List: (h, list, items) =>
        (list.isOrdered ?
          h.ol.class("my-4 list-decimal space-y-1.5 pl-6 marker:font-mono marker:text-sm marker:text-subtle") :
          h.ul.class(
            "my-4 space-y-1.5 pl-6 [&>li]:relative [&>li]:before:absolute [&>li]:before:-left-6 [&>li]:before:text-subtle [&>li]:before:content-['—']"
          )).children(items),
      Blockquote: (h, _quote, blocks) =>
        h.blockquote.class("my-8 border-l border-fg pl-6 text-[1.2em] text-fg italic").children(blocks),
      ThematicBreak: (h) => h.hr.class("my-10 border-border"),
      Image: (h, image) =>
        h.img
          .attr("src", image.url)
          .attr("alt", image.alt)
          .attr("loading", "lazy")
          .class("my-8 w-full")
    }
  }).class(
    `reading max-w-prose ${options.tone === "fg" ? "text-fg" : "text-muted"} ${sizeClass[options.size ?? "default"]} ${
      options.lead === true
        ? "[&>p:first-child]:text-[1.2em] [&>p:first-child]:leading-[1.45] [&>p:first-child]:text-fg"
        : ""
    }`
  )
