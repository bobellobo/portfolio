import type { PublishedContent } from "#domain/Content"
import type { Locale } from "#domain/Locale"
import { languageName, uiText } from "#domain/UiText"
import type { Html } from "effect/ui/html"
import { Icon } from "../Icon.ts"
import { MediaImage } from "../MediaImage.ts"
import { BentoGrid, ButtonLink, Label, Prompt, StatusDot, Tile } from "../primitives.ts"
import { localizeHref, Prose } from "../Prose.ts"
import { RoleTicker } from "../RoleTicker.ts"

/** The published CV in a language, served by the server (see `DocumentStore.ts`). */
export const cvHref = (locale: Locale) => `/cv/${locale}`

/** Contact links (mailto/tel) become buttons; the others become link tiles. */
const isContact = (href: string) => href.startsWith("mailto:") || href.startsWith("tel:")

/**
 * "Open to new opportunities": a pill with a pulsing green dot. A link to
 * the first contact (usually the email) when there is one.
 */
const Availability = <M>(h: Html.H<M>, label: string, href: string | undefined) => {
  const pill = href === undefined ? h.span : h.a.attr("href", href)
  return pill
    .attr("style", "--i: 1")
    .class(
      `enter inline-flex items-center gap-2 rounded-full border border-success/30 bg-success/10 px-3 py-1 text-xs font-medium text-success ${
        href === undefined ? "" : "transition hover:border-success/60 hover:bg-success/15"
      }`
    )
    .children(StatusDot(h, "success"), label)
}

export const Hero = <M>(
  h: Html.H<M>,
  options: {
    readonly id: string
    readonly content: PublishedContent
    readonly locale: Locale
    readonly projectsHref: string | undefined
  }
) => {
  const { content, locale } = options
  const { profile, media } = content
  const t = uiText(locale)
  const contacts = profile.links.filter((link) => isContact(link.href))
  const others = profile.links.filter((link) => !isContact(link.href))
  const roles = profile.roles[locale].length > 0 ? profile.roles[locale] : [profile.headline[locale]]

  return h.section
    .attr("id", options.id)
    .attr("aria-labelledby", `${options.id}-title`)
    .class("scroll-mt-20 pt-10 sm:pt-16")
    .children(
      BentoGrid(h).children(
        // Intro
        Tile(h)
          .attr("style", "--i: 0")
          .class("enter flex flex-col justify-between gap-8 p-6 sm:col-span-4 sm:row-span-2 sm:p-8")
          .children(
            h.div
              .class("flex flex-col gap-4")
              .children(
                h.div.class("flex flex-wrap items-center justify-between gap-3").children(
                  Prompt(h, { path: "~", command: "whoami", typing: true }),
                  profile.availability.open
                    ? Availability(h, profile.availability.label[locale], contacts[0]?.href)
                    : null
                ),
                h.h1
                  .attr("id", `${options.id}-title`)
                  // A blinking terminal cursor after the name.
                  .class("caret text-4xl font-semibold tracking-tight text-fg sm:text-5xl lg:text-6xl")
                  .children(profile.name),
                h.p
                  .class("font-mono text-lg text-gradient sm:text-xl")
                  .children(RoleTicker(h, { key: `roles-${locale}`, props: { roles } })),
                Prose(h, profile.bio[locale], { locale }).class("max-w-xl")
              ),
            h.div
              .class("flex flex-wrap gap-2")
              .children(
                contacts.map((link, index) =>
                  ButtonLink(h, link.href, index === 0 ? "primary" : "secondary").children(
                    link.icon === null ? null : Icon(h, link.icon),
                    index === 0 ? t.contact : link.label[locale]
                  )
                ),
                // `download` keeps the Router off it: the server serves the PDF.
                content.cv[locale]
                  ? ButtonLink(h, cvHref(locale), "secondary").attr("download", "").children(
                    Icon(h, "download"),
                    t.downloadCv
                  )
                  : null,
                options.projectsHref === undefined ? null : ButtonLink(h, options.projectsHref, "ghost").children(
                  t.viewProjects,
                  Icon(h, "arrow-right")
                )
              )
          ),
        // Photo
        profile.photo === null ? null : Tile(h, { flush: true })
          .attr("style", "--i: 1")
          .class("enter min-h-64 sm:col-span-2 sm:row-span-2")
          .children(
            MediaImage(h, { id: profile.photo, sizes: media, alt: profile.photoAlt[locale], eager: true })
              .class("absolute inset-0 size-full object-cover transition duration-700 group-hover:scale-[1.03]"),
            h.div.class("absolute inset-0 bg-gradient-to-t from-bg/70 via-transparent to-transparent"),
            h.p
              .class(
                "absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-border/60 bg-bg/60 px-3 py-1 font-mono text-xs text-fg backdrop-blur"
              )
              .children(Icon(h, "map-pin", "size-3.5 text-accent"), profile.location[locale])
          ),
        // Languages
        profile.languages.length === 0 ? null : Tile(h)
          .attr("style", "--i: 2")
          .class("enter sm:col-span-3")
          .children(
            Label(h).children(t.languages),
            h.ul
              .class("mt-3 flex flex-col gap-2")
              .children(profile.languages.map((language) =>
                h.li
                  .class("flex items-baseline justify-between gap-4 text-sm")
                  .children(
                    h.span.class("text-fg").children(languageName(language.code, locale)),
                    h.span.class("font-mono text-xs text-subtle").children(language.level[locale])
                  )
              ))
          ),
        // Other links (school, LinkedIn, GitHub...)
        others.length === 0 ? null : Tile(h)
          .attr("style", "--i: 3")
          .class("enter sm:col-span-3")
          .children(
            Label(h).children(t.links),
            h.ul
              .class("mt-2 flex flex-col")
              .children(others.map((link) => {
                const href = localizeHref(link.href, locale)
                const a = h.a.attr("href", href)
                return h.li.children(
                  (href.startsWith("http") ? a.attr("target", "_blank").attr("rel", "noopener noreferrer") : a)
                    .class(
                      "group/link -mx-2 flex items-center gap-3 rounded-control px-2 py-1.5 text-sm text-muted transition hover:bg-raised hover:text-fg"
                    )
                    .children(
                      Icon(h, link.icon ?? "link", "size-4 text-subtle group-hover/link:text-accent"),
                      h.span.class("flex-1 truncate").children(link.label[locale]),
                      Icon(h, "arrow-up-right", "size-3.5 opacity-0 transition group-hover/link:opacity-100")
                    )
                )
              }))
          )
      )
    )
}
