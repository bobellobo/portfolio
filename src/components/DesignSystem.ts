/**
 * A living style guide: every token and primitive on one page. Rendered by
 * the DevTools workbench (`DesignSystem.cases.ts`, at /__workbench/ in dev).
 */
import { Schema } from "effect"
import { Html, Markdown } from "effect/ui/html"
import { Icon, iconNames } from "./Icon.ts"
import {
  buttonClasses,
  ButtonLink,
  ColumnLabels,
  Container,
  hairline,
  IconLink,
  Kbd,
  Label,
  Meta,
  rule,
  SectionHeading,
  StatusDot,
  Tag,
  TagList,
  TextLink
} from "./primitives.ts"
import { Prose } from "./Prose.ts"

const swatches = [
  "bg",
  "surface",
  "raised",
  "border",
  "border-strong",
  "fg",
  "muted",
  "subtle",
  "accent",
  "success",
  "warning",
  "danger"
] as const

const DesignSystemProps = Schema.Struct({
  theme: Schema.Literals(["dark", "light"]),
  sample: Markdown.Document
})

export const DesignSystem = Html.component({
  name: "DesignSystem",
  props: DesignSystemProps,
  model: DesignSystemProps,
  message: Schema.Never
}).make({
  init: ($) => $.props,
  update: ($) => $.model,
  view: (h, props) =>
    h.div
      .attr("data-theme", props.theme)
      .class("min-h-dvh bg-bg py-10 text-fg")
      .children(
        Container(h)
          .class("flex flex-col gap-20")
          .children(
            // Title
            h.header
              .class("flex flex-col gap-4 border-b border-fg pb-8")
              .children(
                Meta(h).children(`Theme: ${props.theme} · every value comes from src/theme.css`),
                h.h1.class("headline text-[clamp(3.5rem,11vw,9rem)]").children("Design system")
              ),
            // Colors
            h.section.children(
              SectionHeading(h, { id: "colors", title: "Colors", meta: `${swatches.length} tokens` }),
              h.ul
                .class("grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6")
                .children(swatches.map((name) =>
                  h.li
                    .class("flex flex-col gap-2")
                    .children(
                      h.div.class("h-16 border border-border").attr("style", `background-color: var(--color-${name})`),
                      h.code.class("font-mono text-xs text-subtle").children(name)
                    )
                ))
            ),
            // Typography
            h.section.children(
              SectionHeading(h, { id: "type", title: "Type", meta: "Geist · Newsreader · Geist Mono" }),
              h.div
                .class(`${rule} flex flex-col gap-6 pt-6`)
                .children(
                  h.p.class("headline text-7xl").children("Headline 800"),
                  h.p.class("text-4xl font-medium tracking-tight").children("Title / 4xl medium"),
                  h.p.class("reading max-w-prose text-2xl text-fg").children(
                    "Reading text in the serif. Je navigue entre les aspects techniques et fonctionnels d'un projet."
                  ),
                  h.p.class("text-sm text-muted").children(
                    "Interface text / sm. The quick brown fox jumps over the lazy dog."
                  ),
                  Meta(h).children("09.2022 — 08.2023 · /Bordeaux · mono metadata"),
                  Label(h).children("Label")
                )
            ),
            // Rows
            h.section.children(
              SectionHeading(h, { id: "rows", title: "Rows", meta: "rules, not cards" }),
              ColumnLabels(h, "grid-cols-[9rem_minmax(0,1fr)_minmax(0,2fr)] gap-x-8", ["Period", "Position", "Note"]),
              h.ol
                .class("border-b border-fg")
                .children([1, 2].map((n) =>
                  h.li
                    .class(`${rule} grid gap-4 py-6 md:grid-cols-[9rem_minmax(0,1fr)_minmax(0,2fr)] md:gap-x-8`)
                    .children(
                      Meta(h).class("text-fg").children(`0${n}.2024 — 0${n}.2026`),
                      h.div.children(
                        h.h3.class("text-xl font-medium tracking-tight").children("Company"),
                        h.p.class("text-sm text-subtle").children("Role")
                      ),
                      h.div.class("flex flex-col gap-3").children(
                        h.p.class("reading text-[1.0625rem] text-muted").children("A note in the serif, then tags."),
                        TagList(h, ["TypeScript", "Effect", "Node.js"]),
                        h.p.class(`${hairline} pt-2 text-sm text-muted`).children("A minor rule inside a row.")
                      )
                    )
                ))
            ),
            // Controls
            h.section.children(
              SectionHeading(h, { id: "controls", title: "Controls" }),
              h.div
                .class("flex flex-wrap items-center gap-3")
                .children(
                  ButtonLink(h, "#controls", "primary").children("Primary"),
                  ButtonLink(h, "#controls", "secondary").children("Secondary ↓"),
                  ButtonLink(h, "#controls", "ghost").children("Ghost →"),
                  h.button.attr("type", "button").attr("disabled", "").class(buttonClasses("secondary")).children(
                    "Disabled"
                  ),
                  IconLink(h, { href: "#controls", icon: "sun", label: "Toggle theme" }),
                  TextLink(h, "https://effect.website").children("External text link"),
                  h.span
                    .class("flex items-center gap-1 text-sm text-muted")
                    .children("Search", Kbd(h).children("Ctrl K"))
                ),
              h.div
                .class("mt-6 flex flex-wrap items-center gap-5")
                .children(
                  h.span.class("inline-flex items-center gap-2 text-sm").children(
                    StatusDot(h),
                    "Open to opportunities"
                  ),
                  Tag(h).children("neutral"),
                  Tag(h, "accent").children("accent"),
                  Tag(h, "success").children("success"),
                  Tag(h, "warning").children("warning"),
                  Tag(h, "danger").children("danger")
                )
            ),
            // Icons
            h.section.children(
              SectionHeading(h, { id: "icons", title: "Icons", meta: String(iconNames.length) }),
              h.ul
                .class("grid grid-cols-3 border-t border-l border-border sm:grid-cols-6 lg:grid-cols-8")
                .children(iconNames.map((name) =>
                  h.li
                    .class("flex flex-col items-center gap-2 border-r border-b border-border p-3 text-muted")
                    .children(
                      Icon(h, name, "size-5 text-fg"),
                      h.code.class("truncate font-mono text-[0.65rem]").children(name)
                    )
                ))
            ),
            // Prose
            h.section.children(
              SectionHeading(h, { id: "prose", title: "Prose", meta: "Markdown" }),
              h.div.class(`${rule} pt-8`).children(Prose(h, props.sample, { locale: "en", lead: true }))
            )
          )
      )
})
