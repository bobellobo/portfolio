import type { Published } from "#domain/Content"
import type { Locale } from "#domain/Locale"
import type { Html } from "effect/ui/html"
import { SectionHeading, Tile } from "../primitives.ts"
import { Prose } from "../Prose.ts"

export const MarkdownSection = <M>(
  h: Html.H<M>,
  options: { readonly id: string; readonly title: string; readonly body: Published.Markdown; readonly locale: Locale }
) =>
  h.section
    .attr("id", options.id)
    .attr("aria-labelledby", `${options.id}-title`)
    .class("scroll-mt-20")
    .children(
      SectionHeading(h, { id: options.id, title: options.title, command: `cat ${options.id}.md` }),
      Tile(h).class("reveal p-6 sm:p-8").children(Prose(h, options.body[options.locale], { locale: options.locale }))
    )
