import type { Link } from "#domain/Content"
import type { Locale } from "#domain/Locale"
import { uiText } from "#domain/UiText"
import type { Html } from "effect/ui/html"
import { Container, IconLink, TextLink } from "./primitives.ts"
import { localizeHref } from "./Prose.ts"

export const SiteFooter = <M>(
  h: Html.H<M>,
  options: { readonly locale: Locale; readonly text: string; readonly links: ReadonlyArray<Link> }
) =>
  h.footer
    .class("mt-24 border-t border-border/60")
    .children(
      Container(h)
        .class("flex flex-col items-center justify-between gap-4 py-8 text-sm text-subtle sm:flex-row")
        .children(
          h.p.class("font-mono text-xs").children(options.text),
          h.div
            .class("flex items-center gap-1")
            .children(
              options.links
                .filter((link) => link.icon !== null)
                .map((link) =>
                  IconLink(h, {
                    href: localizeHref(link.href, options.locale),
                    icon: link.icon ?? "link",
                    label: link.label[options.locale]
                  })
                ),
              h.span.class("ml-3 font-mono text-xs").children(
                TextLink(h, "https://effect.website").children(uiText(options.locale).builtWith)
              )
            )
        )
    )
