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
import { isExternal } from "./primitives.ts"

/** `/projects/x` is printed under the current locale: `/fr/projects/x`. */
export const localizeHref = (href: string, locale: Locale) =>
  href.startsWith("/") && !href.startsWith("//") ? `/${locale}${href}` : href

const headingClass: Record<Markdown.HeadingLevel, string> = {
  1: "mt-10 mb-4 text-3xl font-semibold tracking-tight text-fg",
  2: "mt-10 mb-3 text-2xl font-semibold tracking-tight text-fg",
  3: "mt-8 mb-2 text-xl font-semibold text-fg",
  4: "mt-6 mb-2 text-lg font-semibold text-fg",
  5: "mt-6 mb-2 font-semibold text-fg",
  6: "mt-6 mb-2 font-mono text-sm uppercase tracking-wider text-subtle"
}

export interface ProseOptions {
  readonly locale: Locale
  /** `lead` enlarges the first paragraph, for intros. */
  readonly lead?: boolean
}

export const Prose = <M>(h: Html.H<M>, document: Markdown.Document, options: ProseOptions) =>
  Markdown.view(h, document, {
    views: {
      Heading: (h, heading, content) =>
        h.el(`h${heading.level}`).attr("class", headingClass[heading.level]).children(content),
      Paragraph: (h, _paragraph, content) => h.p.class("my-4 first:mt-0 last:mb-0").children(content),
      Link: (h, link, content) => {
        const href = localizeHref(link.url, options.locale)
        const a = h.a
          .attr("href", href)
          .class("text-accent underline decoration-accent/30 underline-offset-4 transition hover:decoration-accent")
        const titled = Option.isSome(link.title) ? a.attr("title", link.title.value) : a
        return (isExternal(href) ? titled.attr("target", "_blank").attr("rel", "noopener noreferrer") : titled)
          .children(content)
      },
      Strong: (h, _strong, content) => h.strong.class("font-semibold text-fg").children(content),
      Emphasis: (h, _emphasis, content) => h.em.children(content),
      Strikethrough: (h, _strike, content) => h.del.class("text-subtle").children(content),
      InlineCode: (h, code) =>
        h.code.class("rounded-md border border-border bg-raised px-1.5 py-0.5 font-mono text-[0.85em] text-fg")
          .children(code.value),
      CodeBlock: (h, block) =>
        h.pre
          .class(
            "my-6 overflow-x-auto rounded-tile border border-border bg-raised p-4 font-mono text-sm leading-relaxed"
          )
          .attr("data-language", Option.getOrElse(block.language, () => "text"))
          .children(h.code.children(block.value)),
      List: (h, list, items) =>
        (list.isOrdered ? h.ol.class("my-4 list-decimal space-y-1.5 pl-6") : h.ul.class(
          "my-4 space-y-1.5 pl-5 [&>li]:relative [&>li]:before:absolute [&>li]:before:-left-4 [&>li]:before:font-mono [&>li]:before:text-accent [&>li]:before:content-['›']"
        )).children(items),
      Blockquote: (h, _quote, blocks) =>
        h.blockquote.class("my-6 border-l-2 border-accent/50 pl-4 text-muted italic").children(blocks),
      ThematicBreak: (h) => h.hr.class("my-8 border-border"),
      Image: (h, image) =>
        h.img
          .attr("src", image.url)
          .attr("alt", image.alt)
          .attr("loading", "lazy")
          .class("my-6 rounded-tile border border-border")
    }
  }).class(
    `max-w-prose text-[0.975rem] leading-relaxed text-muted ${
      options.lead === true ? "[&>p:first-child]:text-lg [&>p:first-child]:text-fg" : ""
    }`
  )
