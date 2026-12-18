/**
 * The editors: one view function per area of the content. Each draws its
 * slice of the draft and turns every edit into the caller's message through
 * `onChange`, so the admin root owns the only copy of the draft.
 */
import { Icon } from "#components/Icon"
import type {
  Experience,
  Link,
  Page,
  Profile,
  Project,
  ProjectCategory,
  Section,
  Settings,
  SkillGroup,
  Text
} from "#domain/Content"
import type { MediaId } from "#domain/Media"
import type { Html } from "effect/ui/html"
import { emptyText, type SectionKind, slugify } from "./draft.ts"
import {
  ItemActions,
  labelClass,
  ListField,
  LocalizedField,
  Panel,
  Row,
  TextField,
  Toggle,
  TranslationWarning
} from "./fields.ts"
import { IconPicker } from "./IconPicker.ts"
import { MarkdownField } from "./MarkdownField.ts"
import { MediaField, Thumbnail } from "./MediaField.ts"
import { TagsField } from "./TagsField.ts"

/** A Text's English, else its French, else `fallback`. */
export const titleOf = (text: Text, fallback = "Untitled") => text.en.trim() || text.fr.trim() || fallback

const Markdown = <M>(
  h: Html.H<M>,
  key: string,
  options: { readonly label: string; readonly value: Text; readonly rows: number; readonly hint?: string },
  onChange: (value: Text) => M
) =>
  MarkdownField(h, {
    key,
    props: { label: options.label, value: options.value, rows: options.rows, hint: options.hint ?? "" },
    onEmit: { Changed: ({ value }) => onChange(value) }
  })

const Tags = <M>(
  h: Html.H<M>,
  key: string,
  options: { readonly label: string; readonly values: ReadonlyArray<string>; readonly placeholder?: string },
  onChange: (values: ReadonlyArray<string>) => M
) =>
  TagsField(h, {
    key,
    props: { label: options.label, values: options.values, placeholder: options.placeholder ?? "" },
    onEmit: { Changed: ({ values }) => onChange(values) }
  })

const Image = <M>(
  h: Html.H<M>,
  key: string,
  options: { readonly label: string; readonly value: MediaId | null },
  onChange: (id: MediaId | null) => M
) =>
  MediaField(h, {
    key,
    props: { label: options.label, value: options.value, mode: "single" },
    onEmit: { Picked: ({ id }) => onChange(id) }
  })

/** A slug field with a button that derives it from a title. */
const SlugField = <M>(
  h: Html.H<M>,
  options: { readonly label: string; readonly value: string; readonly from: Text; readonly hint: string },
  onChange: (value: string) => M
) =>
  h.div
    .class("flex flex-col gap-1.5")
    .children(
      TextField(h, { label: options.label, value: options.value, onChange, mono: true, hint: options.hint }),
      slugify(options.from.en) === "" || slugify(options.from.en) === options.value
        ? null
        : h.button
          .attr("type", "button")
          .class("self-start text-xs text-accent hover:underline")
          .on("click", onChange(slugify(options.from.en)))
          .children(`Use "${slugify(options.from.en)}"`)
    )

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------

const newLink = (): Link => ({ label: emptyText, href: "https://", icon: null, profile: false })

/** `profiles`: offer the "profile of yours" toggle (the profile's own links). */
export const LinksField = <M>(
  h: Html.H<M>,
  key: string,
  links: ReadonlyArray<Link>,
  onChange: (links: ReadonlyArray<Link>) => M,
  options: { readonly profiles?: boolean } = {}
) =>
  ListField(h, {
    label: "Links",
    items: links,
    onChange,
    create: newLink,
    addLabel: "Add a link",
    itemName: (link) => titleOf(link.label, link.href),
    hint: "https://, mailto:, tel:, or a /path inside the site (printed under the current language).",
    render: (link, index, set) =>
      h.div
        .class("flex flex-col gap-3")
        .children(
          LocalizedField(h, { label: "Label", value: link.label, onChange: (label) => set({ ...link, label }) }),
          Row(h).children(
            TextField(h, {
              label: "Address",
              value: link.href,
              mono: true,
              onChange: (href) => set({ ...link, href })
            }),
            IconPicker(h, {
              key: `${key}-${index}-icon`,
              props: { label: "Icon (optional)", value: link.icon, optional: true },
              onEmit: { Picked: ({ name }) => set({ ...link, icon: name }) }
            })
          ),
          options.profiles === true
            ? Toggle(h, {
              label: "Profile of mine",
              hint: "Your page on this site (LinkedIn, GitHub…), not a page about something else. "
                + "Search engines are told it is the same person.",
              checked: link.profile,
              onChange: (profile) => set({ ...link, profile })
            })
            : null
        )
  })

/** A page header with a title and an optional action on the right. */
export const PageHeader = <M>(
  h: Html.H<M>,
  options: {
    readonly title: string
    readonly description?: string
    readonly back?: { readonly href: string; readonly label: string }
  }
) =>
  h.header
    .class("flex flex-col gap-1")
    .children(
      options.back === undefined ? null : h.a
        .attr("href", options.back.href)
        .class("mb-2 inline-flex items-center gap-1 self-start text-xs text-subtle hover:text-fg")
        .children(Icon(h, "arrow-left", "size-3.5"), options.back.label),
      h.h1.class("text-2xl font-semibold tracking-tight text-fg").children(options.title),
      options.description === undefined ? null : h.p.class("text-sm text-muted").children(options.description)
    )

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export const SettingsEditor = <M>(h: Html.H<M>, settings: Settings, onChange: (settings: Settings) => M) =>
  h.div
    .class("flex flex-col gap-6")
    .children(
      PageHeader(h, { title: "Settings", description: "Site-wide text." }),
      Panel(h, "Metadata").children(
        LocalizedField(h, {
          label: "Description",
          value: settings.description,
          rows: 3,
          hint: "Shown by search engines and link previews. One or two sentences.",
          onChange: (description) => onChange({ ...settings, description })
        }),
        LocalizedField(h, {
          label: "Footer",
          value: settings.footer,
          onChange: (footer) => onChange({ ...settings, footer })
        })
      )
    )

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

export const ProfileEditor = <M>(h: Html.H<M>, profile: Profile, onChange: (profile: Profile) => M) =>
  h.div
    .class("flex flex-col gap-6")
    .children(
      PageHeader(h, { title: "Profile", description: "Who you are: the hero, the page title and contact links." }),
      Panel(h, "Identity").children(
        TextField(h, { label: "Name", value: profile.name, onChange: (name) => onChange({ ...profile, name }) }),
        LocalizedField(h, {
          label: "Headline",
          value: profile.headline,
          hint: "One line, used in page metadata and the CV.",
          onChange: (headline) => onChange({ ...profile, headline })
        }),
        h.div.class("flex flex-col gap-1.5").children(
          h.span.class(`${labelClass} flex items-center gap-2`).children(
            "Rotating roles",
            TranslationWarning(h, { en: profile.roles.en.join(""), fr: profile.roles.fr.join("") })
          ),
          Row(h).children(
            Tags(h, "profile-roles-en", { label: "English", values: profile.roles.en }, (en) =>
              onChange({ ...profile, roles: { ...profile.roles, en } })),
            Tags(h, "profile-roles-fr", { label: "French", values: profile.roles.fr }, (fr) =>
              onChange({ ...profile, roles: { ...profile.roles, fr } }))
          )
        ),
        LocalizedField(h, {
          label: "Location",
          value: profile.location,
          onChange: (location) =>
            onChange({ ...profile, location })
        }),
        Markdown(h, "profile-bio", { label: "Bio", value: profile.bio, rows: 6 }, (bio) =>
          onChange({ ...profile, bio }))
      ),
      Panel(h, "Availability", "A pulsing badge at the top of the hero, linking to your first contact.").children(
        Toggle(h, {
          label: "Open to new opportunities",
          checked: profile.availability.open,
          hint: "Shown on the site once published.",
          onChange: (open) =>
            onChange({ ...profile, availability: { ...profile.availability, open } })
        }),
        LocalizedField(h, {
          label: "Badge text",
          value: profile.availability.label,
          onChange: (label) =>
            onChange({ ...profile, availability: { ...profile.availability, label } })
        })
      ),
      Panel(h, "Photo").children(
        Image(h, "profile-photo", { label: "Photo", value: profile.photo }, (photo) =>
          onChange({ ...profile, photo })),
        LocalizedField(h, {
          label: "Description of the photo",
          value: profile.photoAlt,
          hint: "Read aloud by screen readers in place of the image.",
          onChange: (photoAlt) =>
            onChange({ ...profile, photoAlt })
        })
      ),
      Panel(h, "Languages", "Spoken languages and their level.").children(
        ListField(h, {
          label: "Languages",
          items: profile.languages,
          onChange: (languages) =>
            onChange({ ...profile, languages }),
          create: () => ({ code: "", level: emptyText }),
          addLabel: "Add a language",
          itemName: (language) => language.code || "language",
          render: (language, _index, set) =>
            h.div.class("grid gap-3 sm:grid-cols-[8rem_1fr]").children(
              TextField(h, {
                label: "Code",
                value: language.code,
                mono: true,
                placeholder: "fr",
                onChange: (code) => set({ ...language, code: code.trim().toLowerCase() })
              }),
              LocalizedField(h, {
                label: "Level",
                value: language.level,
                onChange: (level) => set({ ...language, level })
              })
            )
        })
      ),
      Panel(h, "Links", "Email, phone, profiles... Shown in the hero and the footer.").children(
        LinksField(h, "profile-links", profile.links, (links) => onChange({ ...profile, links }), { profiles: true })
      )
    )

// ---------------------------------------------------------------------------
// Sections
// ---------------------------------------------------------------------------

const sectionKinds: ReadonlyArray<{ readonly kind: SectionKind; readonly label: string; readonly icon: string }> = [
  { kind: "Markdown", label: "Text", icon: "file-text" },
  { kind: "Experience", label: "Experience", icon: "briefcase" },
  { kind: "Projects", label: "Projects", icon: "folder-git-2" },
  { kind: "Skills", label: "Skills", icon: "sparkles" },
  { kind: "Hero", label: "Hero", icon: "house" }
]

export const SectionsEditor = <M>(
  h: Html.H<M>,
  sections: ReadonlyArray<Section>,
  options: { readonly onChange: (sections: ReadonlyArray<Section>) => M; readonly onAdd: (kind: SectionKind) => M }
) => {
  const set = (index: number) => (section: Section) =>
    options.onChange(sections.map((s, i) => (i === index ? section : s)))
  const move = (from: number) => (to: number) => {
    const next = [...sections]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item!)
    return options.onChange(next)
  }
  return h.div
    .class("flex flex-col gap-6")
    .children(
      PageHeader(h, {
        title: "Sections",
        description: "The home page, top to bottom. Hidden sections stay here but aren't shown."
      }),
      h.ol.class("flex flex-col gap-3").children(sections.map((section, index) => {
        const kind = sectionKinds.find((k) => k.kind === section._tag)!
        return h.li
          .key(`${index}`)
          .class(
            `rounded-tile border border-border bg-surface transition ${section.visible ? "" : "opacity-60"}`
          )
          .children(
            h.header
              .class("flex items-center gap-3 border-b border-border px-4 py-2.5")
              .children(
                h.span.class("font-mono text-xs text-subtle").children(String(index + 1).padStart(2, "0")),
                Icon(h, kind.icon, "size-4 text-fg"),
                h.span.class("text-sm font-medium text-fg").children(
                  section._tag === "Hero" ? "Hero" : titleOf(section.title, kind.label)
                ),
                h.span.class("font-mono text-xs text-subtle").children(`#${section.id}`),
                h.div.class("ml-auto flex items-center gap-3").children(
                  Toggle(h, {
                    label: "Visible",
                    checked: section.visible,
                    onChange: (visible) => set(index)({ ...section, visible })
                  }),
                  ItemActions(h, {
                    index,
                    count: sections.length,
                    name: `section ${section.id}`,
                    onMove: move(index),
                    onRemove: options.onChange(sections.filter((_, i) => i !== index))
                  })
                )
              ),
            h.div.class("flex flex-col gap-4 p-4").children(
              Row(h).children(
                TextField(h, {
                  label: "Anchor",
                  value: section.id,
                  mono: true,
                  hint: `Link to it with /#${section.id || "anchor"}.`,
                  onChange: (id) => set(index)({ ...section, id })
                }),
                section._tag === "Hero" ? null : LocalizedField(h, {
                  label: "Title",
                  value: section.title,
                  onChange: (title) => set(index)({ ...section, title })
                })
              ),
              section._tag === "Markdown"
                ? Markdown(
                  h,
                  `section-${index}-body`,
                  { label: "Text", value: section.body, rows: 8 },
                  (body) => set(index)({ ...section, body })
                )
                : section._tag === "Hero"
                ? h.p.class("text-xs text-subtle").children(
                  "The hero shows the profile: name, roles, bio, photo, links."
                )
                : h.p.class("text-xs text-subtle").children(
                  `Lists the ${kind.label.toLowerCase()} from its own page in the admin.`
                )
            )
          )
      })),
      h.div.class("flex flex-wrap items-center gap-2").children(
        h.span.class(labelClass).children("Add a section"),
        sectionKinds.map((kind) =>
          h.button
            .attr("type", "button")
            .class(
              "inline-flex items-center gap-1.5 rounded-control border border-dashed border-border px-3 py-1.5 text-xs text-muted transition hover:border-accent/60 hover:text-accent"
            )
            .on("click", options.onAdd(kind.kind))
            .children(Icon(h, kind.icon, "size-3.5"), kind.label)
        )
      )
    )
}

// ---------------------------------------------------------------------------
// Collections: experiences, projects, pages
// ---------------------------------------------------------------------------

/** A list of items that open on pages of their own, with reorder, remove and add. */
export const CollectionList = <M, A>(
  h: Html.H<M>,
  options: {
    readonly title: string
    readonly description: string
    readonly items: ReadonlyArray<A>
    readonly onChange: (items: ReadonlyArray<A>) => M
    readonly onAdd: M
    readonly addLabel: string
    readonly hrefOf: (index: number) => string
    readonly titleOf: (item: A) => string
    readonly metaOf: (item: A) => string
    readonly icon: (item: A) => string
    readonly badges: (item: A) => ReadonlyArray<string>
  }
) => {
  const { items } = options
  const move = (from: number) => (to: number) => {
    const next = [...items]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item!)
    return options.onChange(next)
  }
  return h.div
    .class("flex flex-col gap-6")
    .children(
      h.div.class("flex flex-wrap items-end justify-between gap-4").children(
        PageHeader(h, { title: options.title, description: options.description }),
        h.button
          .attr("type", "button")
          .class(
            "inline-flex items-center gap-2 rounded-control border border-fg bg-fg px-3.5 py-2 text-sm font-medium text-bg transition hover:border-accent hover:bg-accent hover:text-accent-fg"
          )
          .on("click", options.onAdd)
          .children(Icon(h, "plus"), options.addLabel)
      ),
      items.length === 0
        ? h.p.class("rounded-tile border border-dashed border-border p-10 text-center text-sm text-subtle").children(
          "Nothing here yet."
        )
        : h.ol
          .class("divide-y divide-border overflow-visible rounded-tile border border-border bg-surface")
          .children(items.map((item, index) =>
            h.li
              .key(String(index))
              .class(
                "flex items-center gap-3 px-4 py-3 transition first:rounded-t-tile last:rounded-b-tile hover:bg-raised/50"
              )
              .children(
                h.span
                  .class(
                    "inline-flex size-9 shrink-0 items-center justify-center rounded-control border border-border text-fg"
                  )
                  .children(Icon(h, options.icon(item), "size-4")),
                h.a
                  .attr("href", options.hrefOf(index))
                  .class("flex min-w-0 flex-1 flex-col")
                  .children(
                    h.span.class("truncate text-sm font-medium text-fg hover:text-accent").children(
                      options.titleOf(item)
                    ),
                    h.span.class("truncate font-mono text-xs text-subtle").children(options.metaOf(item))
                  ),
                h.span.class("hidden gap-1.5 sm:flex").children(
                  options.badges(item).map((badge) =>
                    h.span
                      .key(badge)
                      .class("rounded-md border border-border px-1.5 py-0.5 font-mono text-[0.65rem] text-muted")
                      .children(badge)
                  )
                ),
                ItemActions(h, {
                  index,
                  count: items.length,
                  name: options.titleOf(item),
                  onMove: move(index),
                  onRemove: options.onChange(items.filter((_, i) => i !== index))
                }),
                h.a
                  .attr("href", options.hrefOf(index))
                  .attr("aria-label", `Edit ${options.titleOf(item)}`)
                  .class(
                    "inline-flex size-8 items-center justify-center rounded-control text-muted hover:bg-raised hover:text-fg"
                  )
                  .children(Icon(h, "chevron-right"))
              )
          ))
    )
}

const newHighlight = () => ({ title: emptyText, description: emptyText, technologies: [] })

export const ExperienceEditor = <M>(
  h: Html.H<M>,
  experience: Experience,
  options: { readonly key: string; readonly back: string; readonly onChange: (experience: Experience) => M }
) => {
  const { key, onChange } = options
  const set = (patch: Partial<Experience>) => onChange({ ...experience, ...patch })
  return h.div
    .class("flex flex-col gap-6")
    .children(
      PageHeader(h, {
        title: titleOf(experience.role, "New experience"),
        description: experience.company,
        back: { href: options.back, label: "All experience" }
      }),
      Panel(h, "Position").children(
        Row(h).children(
          LocalizedField(h, { label: "Role", value: experience.role, onChange: (role) => set({ role }) }),
          TextField(h, { label: "Company", value: experience.company, onChange: (company) => set({ company }) })
        ),
        LocalizedField(h, { label: "Location", value: experience.location, onChange: (location) => set({ location }) }),
        Row(h).children(
          TextField(h, {
            label: "Start",
            type: "month",
            value: experience.start,
            mono: true,
            onChange: (start) => set({ start })
          }),
          h.div.class("flex flex-col gap-3").children(
            experience.end === null
              ? null
              : TextField(h, {
                label: "End",
                type: "month",
                value: experience.end,
                mono: true,
                onChange: (end) => set({ end })
              }),
            Toggle(h, {
              label: "Current position",
              checked: experience.end === null,
              onChange: (current) => set({ end: current ? null : experience.start })
            })
          )
        ),
        Row(h).children(
          TextField(h, {
            label: "Id",
            value: experience.id,
            mono: true,
            hint: "Lowercase letters, digits and dashes.",
            onChange: (id) => set({ id })
          }),
          Tags(h, `${key}-languages`, {
            label: "Working languages",
            values: experience.workLanguages,
            placeholder: "en, fr…"
          }, (workLanguages) => set({ workLanguages: workLanguages.map((code) => code.toLowerCase()) }))
        )
      ),
      Panel(h, "Description").children(
        Markdown(
          h,
          `${key}-summary`,
          { label: "Summary", value: experience.summary, rows: 5 },
          (summary) => set({ summary })
        ),
        Tags(
          h,
          `${key}-technologies`,
          { label: "Technologies", values: experience.technologies },
          (technologies) => set({ technologies })
        )
      ),
      Panel(h, "Highlights", "The commits on the git graph: what you shipped there.").children(
        ListField(h, {
          label: "Highlights",
          items: experience.highlights,
          onChange: (highlights) => set({ highlights }),
          create: newHighlight,
          addLabel: "Add a highlight",
          itemName: (highlight) => titleOf(highlight.title, "highlight"),
          render: (highlight, index, setHighlight) =>
            h.div.class("flex flex-col gap-4").children(
              LocalizedField(h, {
                label: "Title",
                value: highlight.title,
                onChange: (title) => setHighlight({ ...highlight, title })
              }),
              Markdown(
                h,
                `${key}-highlight-${index}`,
                { label: "Description", value: highlight.description, rows: 4 },
                (description) => setHighlight({ ...highlight, description })
              ),
              Tags(
                h,
                `${key}-highlight-${index}-technologies`,
                { label: "Technologies", values: highlight.technologies },
                (technologies) => setHighlight({ ...highlight, technologies })
              )
            )
        })
      )
    )
}

export const ProjectEditor = <M>(
  h: Html.H<M>,
  project: Project,
  options: {
    readonly key: string
    readonly back: string
    readonly categories: ReadonlyArray<ProjectCategory>
    readonly onChange: (project: Project) => M
  }
) => {
  const { key, onChange } = options
  const set = (patch: Partial<Project>) => onChange({ ...project, ...patch })
  const moveImage = (from: number, to: number) => {
    const gallery = [...project.gallery]
    const [id] = gallery.splice(from, 1)
    gallery.splice(to, 0, id!)
    return set({ gallery })
  }
  return h.div
    .class("flex flex-col gap-6")
    .children(
      PageHeader(h, {
        title: titleOf(project.title, "New project"),
        description: `/projects/${project.slug}`,
        back: { href: options.back, label: "All projects" }
      }),
      Panel(h, "Card", "What the projects grid shows.").children(
        LocalizedField(h, { label: "Title", value: project.title, onChange: (title) => set({ title }) }),
        LocalizedField(h, {
          label: "Summary",
          value: project.summary,
          rows: 2,
          hint: "One or two sentences.",
          onChange: (summary) => set({ summary })
        }),
        LocalizedField(h, {
          label: "Context",
          value: project.context,
          hint: "Where or for whom, such as \"STMicroelectronics | Catania, Italy\".",
          onChange: (context) => set({ context })
        }),
        CategoriesField(h, options.categories, project.categories, (categories) => set({ categories })),
        Row(h).children(
          IconPicker(h, {
            key: `${key}-icon`,
            props: { label: "Icon", value: project.icon, optional: false },
            onEmit: { Picked: ({ name }) => (name === null ? undefined : set({ icon: name })) }
          }),
          Toggle(h, {
            label: "Featured",
            checked: project.featured,
            hint: "Featured projects get a larger tile.",
            onChange: (featured) => set({ featured })
          })
        ),
        Row(h).children(
          SlugField(h, {
            label: "URL",
            value: project.slug,
            from: project.title,
            hint: "/projects/<this>. Changing it breaks old links."
          }, (slug) => set({ slug })),
          TextField(h, {
            label: "Id",
            value: project.id,
            mono: true,
            hint: "Internal, stable name.",
            onChange: (id) => set({ id })
          })
        ),
        Tags(
          h,
          `${key}-technologies`,
          { label: "Technologies", values: project.technologies },
          (technologies) => set({ technologies })
        ),
        Tags(h, `${key}-tags`, { label: "Tags", values: project.tags }, (tags) => set({ tags }))
      ),
      Panel(h, "Images").children(
        Image(h, `${key}-cover`, { label: "Cover", value: project.cover }, (cover) => set({ cover })),
        h.div.class("flex flex-col gap-1.5").children(
          h.span.class(labelClass).children("Gallery"),
          h.ul.class("flex flex-wrap gap-2").children(
            project.gallery.map((id, index) =>
              h.li
                .key(`${index}-${id}`)
                .class("group relative size-24 overflow-hidden rounded-control border border-border bg-raised")
                .children(
                  Thumbnail(h, id),
                  h.div
                    .class(
                      "absolute inset-x-0 bottom-0 flex justify-between bg-bg/80 p-0.5 opacity-0 transition group-focus-within:opacity-100 group-hover:opacity-100"
                    )
                    .children(
                      h.button
                        .attr("type", "button")
                        .attr("aria-label", "Move image left")
                        .class(
                          "inline-flex size-6 items-center justify-center rounded text-muted hover:text-fg disabled:opacity-30"
                        )
                        .disabled(index === 0)
                        .on("click", moveImage(index, index - 1))
                        .children(Icon(h, "arrow-left", "size-3.5")),
                      h.button
                        .attr("type", "button")
                        .attr("aria-label", "Remove image")
                        .class("inline-flex size-6 items-center justify-center rounded text-muted hover:text-danger")
                        .on("click", set({ gallery: project.gallery.filter((_, i) => i !== index) }))
                        .children(Icon(h, "x", "size-3.5")),
                      h.button
                        .attr("type", "button")
                        .attr("aria-label", "Move image right")
                        .class(
                          "inline-flex size-6 items-center justify-center rounded text-muted hover:text-fg disabled:opacity-30"
                        )
                        .disabled(index === project.gallery.length - 1)
                        .on("click", moveImage(index, index + 1))
                        .children(Icon(h, "arrow-right", "size-3.5"))
                    )
                )
            ),
            h.li.children(
              MediaField(h, {
                key: `${key}-gallery-add`,
                props: { label: "Add", value: null, mode: "add" },
                onEmit: {
                  Picked: ({ id }) =>
                    id === null || project.gallery.includes(id) ? undefined : set({ gallery: [...project.gallery, id] })
                }
              })
            )
          )
        )
      ),
      Panel(h, "Links").children(LinksField(h, `${key}-links`, project.links, (links) => set({ links }))),
      Panel(h, "Write-up", "The project page.").children(
        Markdown(h, `${key}-body`, { label: "Body", value: project.body, rows: 16 }, (body) => set({ body }))
      )
    )
}

export const PageEditor = <M>(
  h: Html.H<M>,
  page: Page,
  options: { readonly key: string; readonly back: string; readonly onChange: (page: Page) => M }
) => {
  const set = (patch: Partial<Page>) => options.onChange({ ...page, ...patch })
  return h.div
    .class("flex flex-col gap-6")
    .children(
      PageHeader(h, {
        title: titleOf(page.title, "New page"),
        description: `/${page.slug}`,
        back: { href: options.back, label: "All pages" }
      }),
      Panel(h, "Page").children(
        LocalizedField(h, { label: "Title", value: page.title, onChange: (title) => set({ title }) }),
        Row(h).children(
          SlugField(h, {
            label: "URL",
            value: page.slug,
            from: page.title,
            hint: "/<this>, under each language."
          }, (slug) => set({ slug })),
          TextField(h, { label: "Id", value: page.id, mono: true, onChange: (id) => set({ id }) })
        ),
        Toggle(h, {
          label: "Listed",
          checked: page.listed,
          hint: "Listed pages appear in the command palette.",
          onChange: (listed) => set({ listed })
        }),
        Markdown(h, `${options.key}-body`, { label: "Body", value: page.body, rows: 18 }, (body) => set({ body }))
      )
    )
}

/**
 * A project's categories: every category as a toggle, in the categories'
 * order. Ids no category has (a deleted one) are dropped on the next change.
 */
const CategoriesField = <M>(
  h: Html.H<M>,
  categories: ReadonlyArray<ProjectCategory>,
  selected: ReadonlyArray<string>,
  onChange: (ids: ReadonlyArray<string>) => M
) =>
  h.div.class("flex flex-col gap-1.5").children(
    h.span.class(labelClass).children("Categories"),
    categories.length === 0
      ? h.p.class("text-xs text-subtle").children("No categories yet: add them under the projects list.")
      : h.div.attr("role", "group").attr("aria-label", "Categories").class("flex flex-wrap gap-2").children(
        categories.map((category) => {
          const on = selected.includes(category.id)
          const next = categories
            .map((c) => c.id)
            .filter((id) => id === category.id ? !on : selected.includes(id))
          return h.button
            .key(category.id)
            .attr("type", "button")
            .attr("aria-pressed", on ? "true" : "false")
            .class(
              `inline-flex items-center gap-1.5 rounded-control border px-3 py-1.5 text-sm transition hover:border-accent hover:text-accent ${
                on ? "border-accent bg-accent/10 text-accent" : "border-border text-muted"
              }`
            )
            .on("click", onChange(next))
            .children(on ? Icon(h, "check", "size-3.5") : null, titleOf(category.title, category.id))
        })
      )
  )

/** The categories of the projects' filter, under the projects list. */
export const ProjectCategoriesEditor = <M>(
  h: Html.H<M>,
  categories: ReadonlyArray<ProjectCategory>,
  options: {
    readonly onChange: (categories: ReadonlyArray<ProjectCategory>) => M
    readonly create: () => ProjectCategory
  }
) =>
  Panel(
    h,
    "Categories",
    "Broad kinds of project, such as Work, Personal or Homelab. Visitors filter the projects by them, in this order; a category no project uses isn't offered."
  ).children(
    ListField(h, {
      label: "Categories",
      items: categories,
      onChange: options.onChange,
      create: options.create,
      addLabel: "Add a category",
      itemName: (category) => titleOf(category.title, category.id),
      render: (category, _index, set) =>
        Row(h).children(
          LocalizedField(h, {
            label: "Name",
            value: category.title,
            onChange: (title) => set({ ...category, title })
          }),
          TextField(h, {
            label: "Id",
            value: category.id,
            mono: true,
            hint: "In the address: ?category=<this>.",
            onChange: (id) => set({ ...category, id })
          })
        )
    })
  )

// ---------------------------------------------------------------------------
// Skills
// ---------------------------------------------------------------------------

export const SkillsEditor = <M>(
  h: Html.H<M>,
  groups: ReadonlyArray<SkillGroup>,
  options: { readonly onChange: (groups: ReadonlyArray<SkillGroup>) => M; readonly create: () => SkillGroup }
) =>
  h.div
    .class("flex flex-col gap-6")
    .children(
      PageHeader(h, { title: "Skills", description: "Groups of skills, in order." }),
      ListField(h, {
        label: "Groups",
        items: groups,
        onChange: options.onChange,
        create: options.create,
        addLabel: "Add a group",
        itemName: (group) => titleOf(group.title, group.id),
        render: (group, _index, set) =>
          h.div.class("flex flex-col gap-4").children(
            Row(h).children(
              LocalizedField(h, { label: "Title", value: group.title, onChange: (title) => set({ ...group, title }) }),
              TextField(h, { label: "Id", value: group.id, mono: true, onChange: (id) => set({ ...group, id }) })
            ),
            ListField(h, {
              label: "Skills",
              items: group.items,
              onChange: (items) => set({ ...group, items }),
              create: () => ({ text: emptyText, joke: false }),
              addLabel: "Add a skill",
              itemName: (item) => titleOf(item.text, "skill"),
              render: (item, _i, setItem) =>
                h.div.class("flex flex-col gap-2").children(
                  LocalizedField(h, {
                    label: "Skill",
                    value: item.text,
                    onChange: (text) => setItem({ ...item, text })
                  }),
                  Toggle(h, {
                    label: "Joke",
                    checked: item.joke,
                    hint: "Struck through on the site, left out of the CV.",
                    onChange: (joke) => setItem({ ...item, joke })
                  })
                )
            })
          )
      })
    )
