/**
 * Skills, label left and list right: one row per group, its items in the
 * reading serif under hairlines, two columns on wide screens.
 */
import type { SkillGroup } from "#domain/Content"
import type { Locale } from "#domain/Locale"
import { uiText } from "#domain/UiText"
import type { Html } from "effect/ui/html"
import { hairline, rule, SectionHeading, twoDigits } from "../primitives.ts"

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
      SectionHeading(h, {
        id: options.id,
        title: options.title,
        meta: uiText(options.locale).groups(options.groups.length)
      }),
      h.div
        .class("border-b border-fg")
        .children(options.groups.map((group, index) =>
          h.div
            .class(`reveal ${rule} grid gap-x-10 gap-y-4 py-6 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]`)
            .children(
              h.h3
                .class("flex items-baseline gap-3 text-xl font-medium tracking-tight text-fg")
                .children(
                  h.span.class("font-mono text-xs font-normal text-subtle").children(twoDigits(index + 1)),
                  group.title[options.locale]
                ),
              h.ul
                .class("grid gap-x-8 sm:grid-cols-2")
                .children(group.items.map((item) =>
                  h.li
                    // No hairline on the first line: the row's rule is above it.
                    .class(
                      `${hairline} reading py-2.5 text-[1.0625rem] leading-snug first:border-t-0 first:pt-0 sm:nth-2:border-t-0 sm:nth-2:pt-0`
                    )
                    .children(
                      item.joke
                        ? h.s.class("text-subtle decoration-accent").children(item.text[options.locale])
                        : h.span.class("text-muted").children(item.text[options.locale])
                    )
                ))
            )
        ))
    )
