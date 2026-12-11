/**
 * The CV editor: an A4 preview per language, the choices of what goes on it,
 * and the way out to a PDF: print it ("Save as PDF" in the print dialog),
 * then upload the file as that language's CV. The site serves the uploaded
 * PDF at `/cv/<locale>` once the draft is published.
 *
 * The CV's settings live in the draft (`content.cv`): every change is an
 * event for the admin root, which saves it like any other edit.
 */
import { Icon } from "#components/Icon"
import { buttonClasses } from "#components/primitives"
import { Cv, Editing as Draft } from "#domain/Content"
import { Locale } from "#domain/Locale"
import { DocumentId, documentUrl } from "#domain/Media"
import { Effect, Queue, Schema, Stream } from "effect"
import { Command, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { CvSheet } from "./CvSheet.ts"
import { LinksField, PageHeader, titleOf } from "./editors.ts"
import { iconButtonClass, labelClass, Panel, Toggle } from "./fields.ts"
import { MarkdownField } from "./MarkdownField.ts"
import { failureText } from "./MediaField.ts"
import { UploadCv } from "./requests.ts"

export const MIN_SCALE = 50
export const MAX_SCALE = 130

// The text block's room on the page: A4 height minus the top and bottom margins (11 + 10 mm).
const ROOM = (297 - 21) / 297

const parts = (node: ParentNode) => {
  const sheet = node.querySelector<HTMLElement>("[data-cv-sheet]")
  const body = sheet?.querySelector<HTMLElement>("[data-cv-content]")
  return sheet === null || sheet === undefined || body === null || body === undefined ? undefined : { sheet, body }
}

/** Whether the text runs past the page at a scale (in percent). Measures the layout, so browser-only. */
const overflowsAt = (sheet: HTMLElement, body: HTMLElement, scale: number) => {
  sheet.style.setProperty("--cv-scale", String(scale / 100))
  return body.offsetHeight * (scale / 100) > sheet.clientHeight * ROOM
}

/** The largest scale at which the CV fits on one page. */
export const FitCvToPage = Command.make("admin/FitCvToPage", {}, () =>
  Effect.sync(() => {
    const found = parts(document)
    if (found === undefined) return 100
    const { sheet, body } = found
    const current = sheet.style.getPropertyValue("--cv-scale")
    let low = MIN_SCALE
    let high = MAX_SCALE
    // Larger text never fits better, so the answer is the last scale that fits.
    while (low < high) {
      const middle = Math.ceil((low + high) / 2)
      if (overflowsAt(sheet, body, middle)) high = middle - 1
      else low = middle
    }
    sheet.style.setProperty("--cv-scale", current)
    return low
  }))

export const PrintCv = Command.make("admin/PrintCv", {}, () => Effect.sync(() => window.print()))

/** Reports whether the CV runs past the page, whenever its text block changes size. */
const TrackOverflow = Mount.makeStream(
  "admin/TrackOverflow",
  {},
  (node: HTMLElement) =>
    Stream.callback<boolean>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const check = () => {
            const found = parts(node)
            if (found === undefined) return
            const scale = Number(found.sheet.style.getPropertyValue("--cv-scale")) * 100 || 100
            Queue.offerUnsafe(queue, found.body.offsetHeight * (scale / 100) > found.sheet.clientHeight * ROOM)
          }
          const observer = new ResizeObserver(check)
          const found = parts(node)
          if (found !== undefined) observer.observe(found.body)
          // A new scale changes the style, not always the size.
          const styles = new MutationObserver(check)
          if (found !== undefined) styles.observe(found.sheet, { attributes: true, attributeFilter: ["style"] })
          check()
          return { observer, styles }
        }),
        ({ observer, styles }) =>
          Effect.sync(() => {
            observer.disconnect()
            styles.disconnect()
          })
      )
    ).pipe(Stream.changes)
)

export const CvEditorEvents = UiSchema.TaggedEnum({ Changed: { cv: Cv } })

export const CvEditorMessage = UiSchema.TaggedEnum({
  ClickedLocale: { locale: Locale },
  MeasuredOverflow: { overflow: Schema.Boolean },
  ClickedScale: { scale: Schema.Int },
  ClickedFit: {},
  FittedScale: { scale: Schema.Int },
  ClickedPrint: {},
  EditedSummary: { summary: Cv.fields.summary },
  EditedLinks: { links: Draft.Profile.fields.links },
  ToggledExperience: { id: Schema.String, shown: Schema.Boolean },
  ToggledProject: { id: Schema.String, shown: Schema.Boolean },
  ToggledSkillGroup: { id: Schema.String, shown: Schema.Boolean },
  ChoseFile: { files: Schema.Array(Schema.instanceOf(File)) },
  UploadedCv: { locale: Locale, id: DocumentId },
  FailedUpload: { reason: Schema.String },
  ClickedRemoveFile: {}
})

const toggle = (ids: ReadonlyArray<string>, id: string, member: boolean) =>
  member ? (ids.includes(id) ? ids : [...ids, id]) : ids.filter((x) => x !== id)

const clampScale = (scale: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, Math.round(scale)))

export const CvEditor = Html.component({
  name: "CvEditor",
  props: Schema.Struct({ content: Draft.SiteContent }),
  model: Schema.Struct({
    locale: Locale,
    overflow: Schema.Boolean,
    uploading: Schema.Boolean,
    error: Schema.NullOr(Schema.String)
  }),
  message: CvEditorMessage,
  events: CvEditorEvents
}).make({
  init: () => ({ locale: "en" as const, overflow: false, uploading: false, error: null }),
  update: ($, message) => {
    const { cv } = $.props.content
    const { locale } = $.model
    const change = (next: Cv) => $.emit(CvEditorEvents.Changed({ cv: next }))
    const setScale = (scale: number) => change({ ...cv, scale: { ...cv.scale, [locale]: clampScale(scale) } })
    return CvEditorMessage.match(message, {
      ClickedLocale: ({ locale }) => $.evolve({ locale: () => locale, error: () => null }),
      MeasuredOverflow: ({ overflow }) => $.evolve({ overflow: () => overflow }),
      ClickedScale: ({ scale }) => setScale(scale),
      ClickedFit: () => $.run(FitCvToPage.make().pipe(Command.map((scale) => CvEditorMessage.FittedScale({ scale })))),
      FittedScale: ({ scale }) => setScale(scale),
      ClickedPrint: () => $.run(PrintCv.make().pipe(Command.asNoop)),
      EditedSummary: ({ summary }) => change({ ...cv, summary }),
      EditedLinks: ({ links }) => change({ ...cv, links }),
      ToggledExperience: ({ id, shown }) =>
        change({ ...cv, hiddenExperiences: toggle(cv.hiddenExperiences, id, !shown) }),
      ToggledProject: ({ id, shown }) => change({ ...cv, projects: toggle(cv.projects, id, shown) }),
      ToggledSkillGroup: ({ id, shown }) =>
        change({ ...cv, hiddenSkillGroups: toggle(cv.hiddenSkillGroups, id, !shown) }),
      ChoseFile: ({ files: [file] }) =>
        file === undefined ? $.model : $.evolve({ uploading: () => true, error: () => null }).run(
          UploadCv.make({ file }).pipe(Command.match({
            onSuccess: (id) => CvEditorMessage.UploadedCv({ locale, id }),
            onFailure: (error) => CvEditorMessage.FailedUpload({ reason: failureText(error) })
          }))
        ),
      // The file belongs to the language that was showing when it was chosen.
      UploadedCv: ({ locale, id }) =>
        $.evolve({ uploading: () => false }).emit(CvEditorEvents.Changed({
          cv: { ...cv, files: { ...cv.files, [locale]: id } }
        })),
      FailedUpload: ({ reason }) => $.evolve({ uploading: () => false, error: () => reason }),
      ClickedRemoveFile: () => change({ ...cv, files: { ...cv.files, [locale]: null } })
    })
  },
  view: (h, model) => {
    const { content } = h.props
    const { cv } = content
    const { locale } = model
    const scale = cv.scale[locale]
    const file = cv.files[locale]

    const tab = (target: Locale) =>
      h.button
        .attr("type", "button")
        .attr("aria-pressed", target === locale ? "true" : "false")
        .class(
          `rounded-md px-3 py-1 font-mono text-xs uppercase transition ${
            target === locale ? "bg-raised text-fg" : "text-subtle hover:text-fg"
          }`
        )
        .on("click", CvEditorMessage.ClickedLocale({ locale: target }))
        .children(target)

    const checklist = (
      label: string,
      items: ReadonlyArray<{ readonly id: string; readonly name: string; readonly shown: boolean }>,
      message: (id: string, shown: boolean) => typeof CvEditorMessage.Type
    ) =>
      h.fieldset.class("flex flex-col gap-2").children(
        h.legend.class(`${labelClass} mb-1`).children(label),
        items.length === 0
          ? h.p.class("text-xs text-subtle").children("None yet.")
          : items.map((item) =>
            h.div.key(item.id).children(
              Toggle(h, { label: item.name, checked: item.shown, onChange: (shown) => message(item.id, shown) })
            )
          )
      )

    return h.div.class("flex flex-col gap-6").children(
      PageHeader(h, {
        title: "CV",
        description:
          "A one-page CV made from the content. Print it to PDF, upload the file, and the site offers it once published."
      }),
      h.div.class("flex flex-col gap-6 2xl:flex-row 2xl:items-start").children(
        // Controls
        h.div.class("grid gap-6 lg:grid-cols-2 2xl:flex 2xl:w-96 2xl:shrink-0 2xl:flex-col").children(
          Panel(h, "Page").children(
            h.div.class("flex items-center justify-between gap-3").children(
              h.span.class(labelClass).children("Language"),
              h.span.class("flex items-center gap-0.5 rounded-control border border-border p-0.5").children(
                tab("en"),
                tab("fr")
              )
            ),
            h.div.class("flex flex-col gap-2").children(
              h.span.class(labelClass).children("Text size"),
              h.div.class("flex items-center gap-2").children(
                h.button
                  .attr("type", "button")
                  .attr("aria-label", "Smaller")
                  .class(iconButtonClass)
                  .disabled(scale <= MIN_SCALE)
                  .on("click", CvEditorMessage.ClickedScale({ scale: scale - 2 }))
                  .children("−"),
                h.span.attr("aria-live", "polite").class("w-12 text-center font-mono text-sm text-fg").children(
                  `${scale}%`
                ),
                h.button
                  .attr("type", "button")
                  .attr("aria-label", "Larger")
                  .class(iconButtonClass)
                  .disabled(scale >= MAX_SCALE)
                  .on("click", CvEditorMessage.ClickedScale({ scale: scale + 2 }))
                  .children("+"),
                h.button
                  .attr("type", "button")
                  .class(`${buttonClasses("secondary")} ml-auto`)
                  .on("click", CvEditorMessage.ClickedFit())
                  .children("Fit to one page")
              ),
              h.p
                .attr("role", "status")
                .class(`inline-flex items-center gap-1.5 text-xs ${model.overflow ? "text-danger" : "text-success"}`)
                .children(
                  Icon(h, model.overflow ? "circle-alert" : "check", "size-3.5"),
                  model.overflow
                    ? "Runs past the page: make the text smaller or leave something out."
                    : "Fits on one page."
                )
            ),
            h.div.class("flex flex-col gap-2 border-t border-border pt-4").children(
              h.button
                .attr("type", "button")
                .class(buttonClasses("primary"))
                .on("click", CvEditorMessage.ClickedPrint())
                .children(Icon(h, "printer"), `Print ${locale.toUpperCase()} / Save as PDF`),
              h.p.class("text-xs text-subtle").children(
                "In the print dialog: destination \"Save as PDF\", paper A4, margins None, background graphics on."
              )
            ),
            h.div.class("flex flex-col gap-2 border-t border-border pt-4").children(
              h.span.class(labelClass).children(`PDF on the site (${locale.toUpperCase()})`),
              file === null
                ? h.p.class("text-xs text-subtle").children("None yet: the site shows no download in this language.")
                : h.div.class("flex items-center gap-2 text-sm").children(
                  Icon(h, "file-text", "size-4 text-accent"),
                  h.a
                    .attr("href", documentUrl(file))
                    .attr("target", "_blank")
                    .attr("rel", "noopener")
                    .class("text-accent hover:underline")
                    .children("View the uploaded PDF"),
                  h.button
                    .attr("type", "button")
                    .class("ml-auto text-xs text-subtle hover:text-danger")
                    .on("click", CvEditorMessage.ClickedRemoveFile())
                    .children("Remove")
                ),
              h.label
                .class(
                  `${
                    buttonClasses("secondary")
                  } cursor-pointer self-start has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent`
                )
                .children(
                  Icon(
                    h,
                    model.uploading ? "loader-circle" : "upload",
                    `size-4 ${model.uploading ? "animate-spin" : ""}`
                  ),
                  model.uploading ? "Uploading…" : file === null ? "Upload the PDF" : "Replace the PDF",
                  h.input
                    .attr("type", "file")
                    .attr("accept", "application/pdf,.pdf")
                    .class("sr-only")
                    .value("")
                    .on("change", ({ files }) => CvEditorMessage.ChoseFile({ files }))
                ),
              model.error === null
                ? null
                : h.p.attr("role", "alert").class("text-xs text-danger").children(model.error),
              h.p.class("text-xs text-subtle").children(
                "Served at /cv/" + locale + " after you publish. Re-export it when the content changes."
              )
            )
          ),
          Panel(h, "Header links", "Shown as icon and label; the PDF keeps each address clickable.").children(
            cv.links.length === 0
              ? h.div.class("flex flex-col items-start gap-3").children(
                h.p.class("text-xs text-subtle").children("The CV uses the profile's links."),
                h.button
                  .attr("type", "button")
                  .class(buttonClasses("secondary"))
                  .on("click", CvEditorMessage.EditedLinks({ links: content.profile.links }))
                  .children(Icon(h, "pencil"), "Customise them for the CV")
              )
              : h.div.class("flex flex-col gap-3").children(
                LinksField(h, "cv-links", cv.links, (links) => CvEditorMessage.EditedLinks({ links })),
                h.button
                  .attr("type", "button")
                  .class("self-start text-xs text-subtle hover:text-fg")
                  .on("click", CvEditorMessage.EditedLinks({ links: [] }))
                  .children("Back to the profile's links")
              )
          ),
          Panel(h, "Content").children(
            MarkdownField(h, {
              key: "cv-summary",
              props: {
                label: "Summary",
                value: cv.summary,
                rows: 5,
                hint: "Left empty, the CV uses the profile's bio."
              },
              onEmit: { Changed: ({ value }) => CvEditorMessage.EditedSummary({ summary: value }) }
            }),
            checklist(
              "Experience",
              content.experiences.map((e) => ({
                id: e.id,
                name: `${titleOf(e.role, e.id)}${e.company === "" ? "" : ` · ${e.company}`}`,
                shown: !cv.hiddenExperiences.includes(e.id)
              })),
              (id, shown) => CvEditorMessage.ToggledExperience({ id, shown })
            ),
            checklist(
              "Projects",
              content.projects.map((p) => ({
                id: p.id,
                name: titleOf(p.title, p.id),
                shown: cv.projects.includes(p.id)
              })),
              (id, shown) => CvEditorMessage.ToggledProject({ id, shown })
            ),
            checklist(
              "Skills",
              content.skillGroups.map((g) => ({
                id: g.id,
                name: titleOf(g.title, g.id),
                shown: !cv.hiddenSkillGroups.includes(g.id)
              })),
              (id, shown) => CvEditorMessage.ToggledSkillGroup({ id, shown })
            )
          )
        ),
        // Preview
        h.div
          .class("min-w-0 flex-1 overflow-x-auto rounded-tile border border-border bg-raised/40 p-4")
          .onMount(TrackOverflow({}).pipe(Mount.map((overflow) => CvEditorMessage.MeasuredOverflow({ overflow }))))
          .children(h.div.class("mx-auto w-[210mm]").children(CvSheet(h, content, cv, locale)))
      )
    )
  }
})
