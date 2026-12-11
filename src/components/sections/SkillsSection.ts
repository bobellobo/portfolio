import type { SkillGroup } from "#domain/Content"
import type { Locale } from "#domain/Locale"
import type { Html } from "effect/ui/html"
import { SectionHeading, Tile } from "../primitives.ts"

export const SkillsSection = <M>(
  h: Html.H<M>,
  options: {
    readonly id: string
    readonly title: string
    readonly groups: ReadonlyArray<SkillGroup>
    readonly locale: Locale
  }
) =>
  h.section
    .attr("id", options.id)
    .attr("aria-labelledby", `${options.id}-title`)
    .class("scroll-mt-20")
    .children(
      SectionHeading(h, { id: options.id, title: options.title, command: "cat skills.txt" }),
      h.div
        .class("grid grid-cols-1 gap-3 sm:grid-cols-2")
        .children(options.groups.map((group) =>
          Tile(h).class("reveal").children(
            h.h3.class("mb-3 font-semibold text-fg").children(group.title[options.locale]),
            h.ul
              .class("flex flex-col gap-2 text-sm")
              .children(group.items.map((item) =>
                h.li
                  .class("flex gap-2.5")
                  .children(
                    h.span.attr("aria-hidden", "true").class("font-mono text-accent").children("›"),
                    item.joke
                      ? h.s.class("text-subtle decoration-accent/60").children(item.text[options.locale])
                      : h.span.class("text-muted").children(item.text[options.locale])
                  )
              ))
          )
        ))
    )
