/**
 * The footer: a huge call to write (to the first email link), then a rule
 * with the footer notice and the profile's links as words.
 */
import type { Link } from "#domain/Content"
import type { Locale } from "#domain/Locale"
import { uiText } from "#domain/UiText"
import type { Html } from "effect/ui/html"
import { Container, ExternalAware, textLinkClasses } from "./primitives.ts"
import { localizeHref } from "./Prose.ts"

export const SiteFooter = <M>(
  h: Html.H<M>,
  options: { readonly locale: Locale; readonly text: string; readonly links: ReadonlyArray<Link> }
) => {
  const { locale } = options
  const t = uiText(locale)
  const email = options.links.find((link) => link.href.startsWith("mailto:"))
  const others = options.links.filter((link) => link !== email)
  return h.footer
    .class("mt-28 sm:mt-40")
    .children(
      Container(h)
        .class("flex flex-col gap-10 pb-10")
        .children(
          email === undefined ? null : h.a
            .attr("href", email.href)
            .class(
              "group headline reveal self-start text-[clamp(3.25rem,11vw,9.5rem)] text-fg transition hover:text-accent"
            )
            .children(
              t.contactMe,
              h.span
                .attr("aria-hidden", "true")
                .class(
                  "ml-[0.12em] inline-block transition duration-300 group-hover:translate-x-[0.06em] group-hover:-translate-y-[0.06em]"
                )
                .children("↗")
            ),
          h.div
            .class(
              "flex flex-col gap-4 border-t border-fg pt-4 text-sm text-subtle sm:flex-row sm:items-baseline sm:justify-between"
            )
            .children(
              h.p.children(options.text),
              h.ul
                .class("flex flex-wrap items-baseline gap-x-5 gap-y-1")
                .children(
                  email === undefined ? null : h.li.children(
                    h.a.attr("href", email.href).class("text-fg transition hover:text-accent").children(
                      email.href.slice("mailto:".length)
                    )
                  ),
                  others.map((link) => {
                    const href = localizeHref(link.href, locale)
                    return h.li.children(
                      ExternalAware(h.a.attr("href", href), href)
                        .class("transition hover:text-fg")
                        .children(link.label[locale])
                    )
                  }),
                  h.li.class("font-mono text-xs").children(
                    ExternalAware(h.a.attr("href", "https://effect.website"), "https://effect.website")
                      .class(textLinkClasses)
                      .children(t.builtWith)
                  )
                )
            )
        )
    )
}
