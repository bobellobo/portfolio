/**
 * The hero, as a magazine's opening page: roles and availability on a mono
 * line, the name in large capitals on one line, a dimension line measuring the career,
 * then the bio in the reading serif beside a column of facts and the
 * portrait in black and white (in colour on hover).
 */
import type { PublishedContent } from "#domain/Content"
import type { Locale } from "#domain/Locale"
import { languageName, uiText } from "#domain/UiText"
import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import { Icon } from "../Icon.ts"
import { MediaImage } from "../MediaImage.ts"
import { ButtonLink, ExternalAware, hairline, Label, StatusDot } from "../primitives.ts"
import { localizeHref, Prose } from "../Prose.ts"
import { careerFacts } from "./experience/shared.ts"

/** The published CV in a language, served by the server (see `DocumentStore.ts`). */
export const cvHref = (locale: Locale) => `/cv/${locale}`

/** Contact links (mailto/tel) become buttons; the others become rows of links. */
export const isContact = (href: string) => href.startsWith("mailto:") || href.startsWith("tel:")

/** "Open to new opportunities": the accent dot. A link to the first contact when there is one. */
const Availability = <M>(h: Html.H<M>, label: string, href: string | undefined) =>
  (href === undefined ? h.span : h.a.attr("href", href))
    .class(`inline-flex items-center gap-2 text-fg ${href === undefined ? "" : "transition hover:text-accent"}`)
    .children(StatusDot(h), label)

/** A |← ——— text ——— →| measure, as on a technical drawing. */
const DimensionLine = <M>(h: Html.H<M>, text: string) =>
  h.p
    .class("flex items-center gap-3 font-mono text-[0.7rem] text-subtle")
    .children(
      h.span.attr("aria-hidden", "true").children("|←"),
      h.span.attr("aria-hidden", "true").class("h-px flex-1 bg-border-strong"),
      h.span.class("text-center").children(text),
      h.span.attr("aria-hidden", "true").class("h-px flex-1 bg-border-strong"),
      h.span.attr("aria-hidden", "true").children("→|")
    )

/** A fact in the side column: label left, value right, a hairline above. */
const Fact = <M>(h: Html.H<M>, label: string, value: View.Input<M>) =>
  h.div
    .class(`${hairline} flex items-baseline justify-between gap-4 pt-2.5`)
    .children(h.dt.class("text-subtle").children(label), h.dd.class("text-right text-fg").children(value))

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
  const current = content.experiences.find((experience) => experience.end === null)
  const facts = careerFacts(content.experiences, locale)

  return h.section
    .attr("id", options.id)
    .attr("aria-labelledby", `${options.id}-title`)
    .class("scroll-mt-20 border-b border-fg pt-10 pb-14 sm:pt-14 sm:pb-20")
    .children(
      // Roles and availability.
      h.div
        .attr("style", "--i: 0")
        .class("enter mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 font-mono text-xs text-subtle")
        .children(
          h.p.children(roles.join(" · ")),
          profile.availability.open
            ? Availability(h, profile.availability.label[locale], contacts[0]?.href)
            : null
        ),
      // The name: one line on wide screens, wrapping between words on phones.
      h.h1
        .attr("id", `${options.id}-title`)
        .attr("style", "--i: 1")
        .class("enter headline text-[clamp(2.75rem,8vw,7.5rem)] text-balance text-fg")
        .children(profile.name),
      facts.length === 0
        ? null
        : DimensionLine(h, facts.join(" · ")).attr("style", "--i: 2").class("enter mt-6 mb-10 sm:mb-14"),
      h.div
        .class("grid gap-10 sm:grid-cols-2 lg:grid-cols-12 lg:gap-8")
        .children(
          // Bio and actions.
          h.div
            .attr("style", "--i: 3")
            .class("enter flex flex-col gap-8 sm:col-span-2 lg:col-span-6")
            .children(
              Prose(h, profile.bio[locale], { locale, size: "large", tone: "fg" }),
              h.div
                .class("flex flex-wrap items-center gap-2")
                .children(
                  contacts.map((link, index) =>
                    ButtonLink(h, link.href, index === 0 ? "primary" : "secondary").children(
                      index === 0 ? t.contact : link.label[locale]
                    )
                  ),
                  // `download` keeps the Router off it: the server serves the PDF.
                  content.cv[locale]
                    ? ButtonLink(h, cvHref(locale), "secondary").attr("download", "").children(
                      t.downloadCv,
                      h.span.attr("aria-hidden", "true").children("↓")
                    )
                    : null,
                  options.projectsHref === undefined
                    ? null
                    : ButtonLink(h, options.projectsHref, "ghost").children(
                      t.viewProjects,
                      h.span.attr("aria-hidden", "true").children("→")
                    )
                )
            ),
          // Facts: current position, place, languages, links.
          h.div
            .attr("style", "--i: 4")
            .class("enter flex flex-col gap-8 lg:col-span-3")
            .children(
              h.dl
                .class("flex flex-col gap-2.5 text-sm")
                .children(
                  current === undefined ? null : Fact(h, t.currently, current.company),
                  profile.location[locale] === "" ? null : Fact(h, t.location, profile.location[locale]),
                  profile.languages.map((language) =>
                    Fact(
                      h,
                      languageName(language.code, locale),
                      h.span.class("font-mono text-xs text-subtle").children(language.level[locale])
                    )
                  )
                ),
              others.length === 0 ? null : h.div.children(
                Label(h).class("mb-2").children(t.links),
                h.ul
                  .class("flex flex-col text-sm")
                  .children(others.map((link) => {
                    const href = localizeHref(link.href, locale)
                    return h.li.class(hairline).children(
                      ExternalAware(h.a.attr("href", href), href)
                        .class(
                          "group/link flex items-center justify-between gap-3 py-2 text-fg transition hover:text-accent"
                        )
                        .children(
                          h.span.class("truncate").children(link.label[locale]),
                          Icon(
                            h,
                            "arrow-up-right",
                            "size-3.5 shrink-0 text-subtle transition group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5 group-hover/link:text-accent"
                          )
                        )
                    )
                  }))
              )
            ),
          // Portrait, in black and white until hovered.
          profile.photo === null ? null : h.figure
            .attr("style", "--i: 5")
            .class("enter lg:col-span-3")
            .children(
              MediaImage(h, { id: profile.photo, sizes: media, alt: profile.photoAlt[locale], eager: true })
                .class(
                  "aspect-[4/5] w-full object-cover grayscale transition duration-500 ease-standard hover:grayscale-0"
                )
            )
        )
    )
}
