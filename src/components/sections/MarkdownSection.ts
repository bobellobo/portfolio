import type { Published } from "#domain/Content"
import type { Locale } from "#domain/Locale"
import type { Html } from "effect/ui/html"
import { rule, SectionHeading } from "../primitives.ts"
import { Prose } from "../Prose.ts"

/** A free Markdown section: the text in the reading serif, set in the right two thirds. */
export const MarkdownSection = <M>(
  h: Html.H<M>,
  options: { readonly id: string; readonly title: string; readonly body: Published.Markdown; readonly locale: Locale }
) =>
  h.section
    .attr("id", options.id)
    .attr("aria-labelledby", `${options.id}-title`)
    .class("scroll-mt-20")
    .children(
      SectionHeading(h, { id: options.id, title: options.title }),
      h.div
        .class(`reveal ${rule} grid py-8 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-x-10`)
        .children(Prose(h, options.body[options.locale], { locale: options.locale }).class("md:col-start-2"))
    )
