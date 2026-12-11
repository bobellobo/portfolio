/**
 * A living style guide: every token and primitive on one page. Rendered by
 * the DevTools workbench (`DesignSystem.cases.ts`, at /__workbench/ in dev).
 */
import { Schema } from "effect"
import { Html, Markdown } from "effect/ui/html"
import { Icon, iconNames } from "./Icon.ts"
import {
  BentoGrid,
  buttonClasses,
  ButtonLink,
  IconLink,
  Kbd,
  Label,
  LinkTile,
  Prompt,
  SectionHeading,
  StatusDot,
  Tag,
  TagList,
  TextLink,
  Tile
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
  "accent-2",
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
      .class("bg-grid min-h-dvh bg-bg p-6 text-fg sm:p-10")
      .children(
        h.div
          .class("mx-auto flex max-w-6xl flex-col gap-12")
          .children(
            // Title
            h.header
              .class("flex flex-col gap-2")
              .children(
                Prompt(h, { path: "~/design", command: "cat tokens.css" }),
                h.h1
                  .class("caret text-4xl font-semibold tracking-tight sm:text-5xl")
                  .children("Design system"),
                h.p.class("text-muted").children(`Theme: ${props.theme}. Every value comes from src/theme.css.`)
              ),
            // Colors
            h.section.children(
              SectionHeading(h, { id: "colors", title: "Colors" }),
              h.ul
                .class("grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7")
                .children(swatches.map((name) =>
                  h.li
                    .class("flex flex-col gap-2")
                    .children(
                      h.div.class("h-14 rounded-control border border-border").attr(
                        "style",
                        `background-color: var(--color-${name})`
                      ),
                      h.code.class("font-mono text-xs text-muted").children(name)
                    )
                ))
            ),
            // Typography
            h.section.children(
              SectionHeading(h, { id: "type", title: "Typography" }),
              h.div
                .class("flex flex-col gap-3")
                .children(
                  h.p.class("text-5xl font-semibold tracking-tight").children("Display / 5xl semibold"),
                  h.p.class("text-gradient text-3xl font-semibold tracking-tight").children("Gradient headline"),
                  h.p.class("text-xl text-fg").children("Lead text / xl"),
                  h.p.class("text-muted").children("Body text in muted. The quick brown fox jumps over the lazy dog."),
                  h.p.class("font-mono text-sm text-subtle").children("const mono = \"Geist Mono\" // subtle"),
                  Label(h).children("Label")
                )
            ),
            // Bento
            h.section.children(
              SectionHeading(h, { id: "bento", title: "Bento tiles" }),
              BentoGrid(h).children(
                Tile(h)
                  .class("sm:col-span-4 sm:row-span-2")
                  .children(
                    Prompt(h, { path: "~", command: "whoami" }),
                    h.p.class("mt-3 text-3xl font-semibold tracking-tight").children("A wide tile"),
                    h.p.class("mt-2 max-w-md text-muted").children(
                      "Tiles span columns and rows of a 6-column grid. This one spans 4 columns and 2 rows."
                    )
                  ),
                Tile(h)
                  .class("sm:col-span-2")
                  .children(
                    Label(h).children("Location"),
                    h.p.class("mt-2 flex items-center gap-2 text-fg").children(Icon(h, "map-pin"), "Catania, Italy")
                  ),
                LinkTile(h, "#bento")
                  .class("sm:col-span-2")
                  .children(
                    h.div
                      .class("flex items-start justify-between")
                      .children(
                        Label(h).children("Interactive"),
                        Icon(h, "arrow-up-right", "size-4 text-subtle transition group-hover:text-accent")
                      ),
                    h.p.class("mt-2 text-fg").children("Hover me")
                  ),
                Tile(h)
                  .class("sm:col-span-3")
                  .children(
                    h.div
                      .class("flex items-center gap-2")
                      .children(StatusDot(h), h.span.class("text-sm text-muted").children("Open to opportunities"))
                  ),
                Tile(h)
                  .class("sm:col-span-3")
                  .children(TagList(h, ["TypeScript", "Effect", "Node.js", "SQLite", "Tailwind"]))
              )
            ),
            // Controls
            h.section.children(
              SectionHeading(h, { id: "controls", title: "Controls" }),
              h.div
                .class("flex flex-wrap items-center gap-3")
                .children(
                  ButtonLink(h, "#controls", "primary").children(Icon(h, "download"), "Primary"),
                  ButtonLink(h, "#controls", "secondary").children("Secondary"),
                  ButtonLink(h, "#controls", "ghost").children("Ghost"),
                  h.button.attr("type", "button").attr("disabled", "").class(buttonClasses("secondary")).children(
                    "Disabled"
                  ),
                  IconLink(h, { href: "#controls", icon: "sun", label: "Toggle theme" }),
                  TextLink(h, "https://effect.website").children("External text link"),
                  h.span
                    .class("flex items-center gap-1 text-sm text-muted")
                    .children("Search", Kbd(h).children("Ctrl"), Kbd(h).children("K"))
                ),
              h.div
                .class("mt-4 flex flex-wrap gap-2")
                .children(
                  Tag(h).children("neutral"),
                  Tag(h, "accent").children("accent"),
                  Tag(h, "success").children("success"),
                  Tag(h, "warning").children("warning"),
                  Tag(h, "danger").children("danger")
                )
            ),
            // Icons
            h.section.children(
              SectionHeading(h, { id: "icons", title: `Icons (${iconNames.length})` }),
              h.ul
                .class("grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-8")
                .children(iconNames.map((name) =>
                  h.li
                    .class(
                      "flex flex-col items-center gap-2 rounded-control border border-border bg-surface p-3 text-muted"
                    )
                    .children(
                      Icon(h, name, "size-5 text-fg"),
                      h.code.class("truncate font-mono text-[0.65rem]").children(name)
                    )
                ))
            ),
            // Prose
            h.section.children(
              SectionHeading(h, { id: "prose", title: "Prose (Markdown)", command: "cat README.md" }),
              Tile(h).children(Prose(h, props.sample, { locale: "en", lead: true }))
            )
          )
      )
})
