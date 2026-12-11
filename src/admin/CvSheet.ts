/**
 * The CV: one A4 page drawn from the content, in one language. The admin
 * shows it as a preview and prints it ("Save as PDF"); the resulting file is
 * uploaded as that language's CV.
 *
 * Sized in millimetres and points so the screen and the printout match. The
 * text block is scaled by `cv.scale` (CSS `--cv-scale`) to fit the page.
 * Always light, whatever the admin's theme.
 */
import { Icon } from "#components/Icon"
import type { Cv, Link, SiteContent, Text } from "#domain/Content"
import type { Locale } from "#domain/Locale"
import { mediaUrl } from "#domain/Media"
import { formatPeriod, languageName } from "#domain/UiText"
import type { Html } from "effect/ui/html"
import { Markdown, MarkdownParser } from "effect/ui/html"

const words = {
  en: { experience: "Experience", projects: "Projects", skills: "Skills", online: "Interactive version" },
  fr: { experience: "Expérience", projects: "Projets", skills: "Compétences", online: "Version interactive" }
}

/** What goes on the CV in this language, from the content and the CV's choices. */
export const cvContent = (content: SiteContent, cv: Cv) => ({
  experiences: content.experiences.filter((e) => !cv.hiddenExperiences.includes(e.id)),
  projects: content.projects.filter((p) => cv.projects.includes(p.id)),
  skillGroups: content.skillGroups
    .filter((g) => !cv.hiddenSkillGroups.includes(g.id))
    .map((g) => ({ ...g, items: g.items.filter((item) => !item.joke) }))
    .filter((g) => g.items.length > 0)
})

/** The header's links: the CV's own, else the profile's. */
export const cvLinks = (content: SiteContent, cv: Cv): ReadonlyArray<Link> =>
  cv.links.length > 0 ? cv.links : content.profile.links

/** A link's address without its scheme: what shows when it has no label. */
export const printedHref = (href: string) => href.replace(/^(mailto:|tel:|https?:\/\/(www\.)?)/, "").replace(/\/$/, "")

const sectionTitle = (content: SiteContent, tag: "Experience" | "Projects" | "Skills", locale: Locale) => {
  const section = content.sections.find((s) => s._tag === tag)
  const title = section !== undefined && "title" in section ? section.title[locale].trim() : ""
  return title !== ""
    ? title
    : words[locale][tag === "Experience" ? "experience" : tag === "Projects" ? "projects" : "skills"]
}

/** Compact Markdown: paragraphs, emphasis, links and lists at the sheet's size. */
const CvMarkdown = <M>(h: Html.H<M>, source: string) =>
  Markdown.view(h, MarkdownParser.parseMarkdownLenient(source).document, {
    views: {
      Paragraph: (h, _p, content) => h.p.class("my-[1.2mm] first:mt-0 last:mb-0").children(content),
      Link: (h, link, content) => h.a.attr("href", link.url).class("text-accent underline-offset-2").children(content),
      Strong: (h, _s, content) => h.strong.class("font-semibold text-fg").children(content),
      List: (h, list, items) =>
        (list.isOrdered ? h.ol.class("my-[1mm] list-decimal pl-[4mm]") : h.ul.class("my-[1mm] list-disc pl-[4mm]"))
          .children(items),
      Heading: (h, _heading, content) => h.p.class("font-semibold text-fg").children(content)
    }
  })

const Tags = <M>(h: Html.H<M>, tags: ReadonlyArray<string>) =>
  tags.length === 0 ?
    null :
    h.ul.class("flex flex-wrap gap-[1mm]").children(tags.map((tag) =>
      h.li.key(tag).class("rounded-[0.8mm] bg-raised px-[1.4mm] py-[0.2mm] font-mono text-[6.6pt] text-muted")
        .children(tag)
    ))

const SectionTitle = <M>(h: Html.H<M>, title: string) =>
  h.h2
    .class(
      "mt-[4.5mm] mb-[2mm] flex items-center gap-[2mm] font-mono text-[7.5pt] font-semibold uppercase tracking-[0.14em] text-accent after:h-px after:flex-1 after:bg-border"
    )
    .children(title)

const text = (value: Text, locale: Locale) => value[locale].trim() || value[locale === "en" ? "fr" : "en"].trim()

export const CvSheet = <M>(h: Html.H<M>, content: SiteContent, cv: Cv, locale: Locale) => {
  const { profile } = content
  const { experiences, projects, skillGroups } = cvContent(content, cv)
  const summary = cv.summary[locale].trim() !== "" ? cv.summary[locale] : profile.bio[locale]
  const spoken = profile.languages
    .map((language) => `${languageName(language.code, locale)} (${text(language.level, locale)})`)
    .join(" · ")

  return h.article
    .attr("data-cv-sheet", "")
    .attr("data-theme", "light")
    .attr("lang", locale)
    .attr("aria-label", `CV (${locale.toUpperCase()})`)
    .attr("style", `--cv-scale: ${cv.scale[locale] / 100}`)
    .class(
      "relative h-[297mm] w-[210mm] shrink-0 overflow-hidden bg-surface text-fg shadow-tile [print-color-adjust:exact]"
    )
    .children(
      h.div
        .attr("data-cv-content", "")
        // Laid out wider and scaled down (or narrower and up): the page stays A4.
        .class(
          "w-[calc((210mm-24mm)/var(--cv-scale))] origin-top-left translate-x-[12mm] translate-y-[11mm] scale-(--cv-scale) font-sans text-[8.6pt] leading-[1.42]"
        )
        .children(
          h.header.class("flex items-start gap-[5mm]").children(
            profile.photo === null ? null : h.img
              .attr("src", mediaUrl(profile.photo))
              .attr("alt", text(profile.photoAlt, locale))
              .class("size-[24mm] shrink-0 rounded-full object-cover"),
            h.div.class("flex min-w-0 flex-1 flex-col gap-[0.8mm]").children(
              h.h1.class("text-[21pt] leading-tight font-semibold tracking-tight text-fg").children(profile.name),
              h.p.class("text-[10.5pt] text-accent").children(text(profile.headline, locale)),
              h.p.class("text-[8pt] text-muted").children(
                [text(profile.location, locale), spoken].filter((part) => part !== "").join(" · ")
              )
            ),
            // Icon and label; the PDF keeps the address behind it, clickable.
            h.ul.class("flex shrink-0 flex-col items-end gap-[0.8mm] text-[7.8pt]").children(
              cvLinks(content, cv).map((link, i) =>
                h.li.key(`${i}-${link.href}`).class("max-w-[58mm]").children(
                  h.a
                    .attr("href", link.href)
                    .class("flex items-center gap-[1.4mm] text-fg no-underline")
                    .children(
                      h.span.class("truncate").children(text(link.label, locale) || printedHref(link.href)),
                      link.icon === null ? null : Icon(h, link.icon, "size-[3.2mm] shrink-0 text-accent")
                    )
                )
              )
            )
          ),
          summary.trim() === "" ? null : h.section.class("mt-[4mm] text-[8.8pt] text-fg").children(
            CvMarkdown(h, summary)
          ),
          experiences.length === 0 ? null : h.section.children(
            SectionTitle(h, sectionTitle(content, "Experience", locale)),
            h.div.class("flex flex-col gap-[3.2mm]").children(
              experiences.map((experience) =>
                h.article.key(experience.id).class("break-inside-avoid").children(
                  h.div.class("flex items-baseline justify-between gap-[3mm]").children(
                    h.h3.class("text-[9.6pt] font-semibold text-fg").children(text(experience.role, locale)),
                    h.p.class("shrink-0 font-mono text-[7.2pt] text-muted").children(
                      formatPeriod(experience.start, experience.end, locale)
                    )
                  ),
                  h.p.class("mb-[1mm] text-[8pt] text-muted").children(
                    [experience.company, text(experience.location, locale)].filter((part) => part !== "").join(" · ")
                  ),
                  Tags(h, experience.technologies),
                  experience.summary[locale].trim() === ""
                    ? null
                    : h.div.class("mt-[1mm]").children(CvMarkdown(h, experience.summary[locale])),
                  experience.highlights.length === 0 ?
                    null :
                    h.ul.class("mt-[1.2mm] flex flex-col gap-[1.2mm]").children(
                      experience.highlights.map((highlight, i) =>
                        h.li.key(String(i)).class("border-l-2 border-border pl-[2.4mm]").children(
                          h.p.class("font-semibold text-fg").children(text(highlight.title, locale)),
                          highlight.description[locale].trim() === ""
                            ? null
                            : CvMarkdown(h, highlight.description[locale]),
                          highlight.technologies.length === 0 ? null : h.div.class("mt-[0.8mm]").children(
                            Tags(h, highlight.technologies)
                          )
                        )
                      )
                    )
                )
              )
            )
          ),
          projects.length === 0 ? null : h.section.children(
            SectionTitle(h, sectionTitle(content, "Projects", locale)),
            h.div.class("grid grid-cols-2 gap-x-[5mm] gap-y-[2.4mm]").children(
              projects.map((project) =>
                h.article.key(project.id).class("break-inside-avoid").children(
                  h.h3.class("text-[9pt] font-semibold text-fg").children(text(project.title, locale)),
                  text(project.context, locale) === ""
                    ? null
                    : h.p.class("text-[7.6pt] text-muted").children(text(project.context, locale)),
                  h.p.class("my-[0.8mm]").children(text(project.summary, locale)),
                  Tags(h, project.technologies)
                )
              )
            )
          ),
          skillGroups.length === 0 ? null : h.section.children(
            SectionTitle(h, sectionTitle(content, "Skills", locale)),
            h.div.class("grid grid-cols-3 gap-x-[5mm] gap-y-[2mm]").children(
              skillGroups.map((group) =>
                h.article.key(group.id).class("break-inside-avoid").children(
                  h.h3.class("mb-[0.6mm] text-[8.4pt] font-semibold text-fg").children(text(group.title, locale)),
                  h.p.class("text-[8pt]").children(group.items.map((item) => text(item.text, locale)).join(" · "))
                )
              )
            )
          ),
          h.p.class("mt-[5mm] font-mono text-[6.8pt] text-subtle").children(
            `${words[locale].online}: ${typeof location === "undefined" ? "" : location.host}`
          )
        )
    )
}
