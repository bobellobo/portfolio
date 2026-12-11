/**
 * Picks an image from the media library, or uploads one, for a photo, a
 * cover or a gallery. The library opens in a modal dialog, mounted only
 * while open; the list loads when it opens.
 */
import { Icon } from "#components/Icon"
import { type Media, MediaId, mediaUrl } from "#domain/Media"
import { Option, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { iconButtonClass, labelClass } from "./fields.ts"
import { ListMedia, type RequestFailed, UploadMedia } from "./requests.ts"

/** What to tell the user when a request failed. */
export const failureText = (error: { readonly _tag: string } | RequestFailed): string =>
  "reason" in error && typeof error.reason === "string"
    ? error.reason
    : error._tag === "Unauthorized"
    ? "Your session has ended. Reload the page to sign in again."
    : "Something went wrong. Try again."

/** The failure of a query result, said in a sentence. */
export const queryFailureText = (
  result: AsyncResult.AsyncResult<unknown, { readonly _tag: string }>,
  otherwise: string
): string => Option.match(AsyncResult.error(result), { onNone: () => otherwise, onSome: failureText })

export const formatBytes = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`

/** A square thumbnail of a stored image. */
export const Thumbnail = <M>(h: Html.H<M>, id: MediaId, alt = "") =>
  h.img
    .attr("src", mediaUrl(id))
    .attr("alt", alt)
    .attr("loading", "lazy")
    .attr("decoding", "async")
    .class("size-full object-cover")

/** A file input that looks like a button. Each choice is reported once. */
export const UploadButton = <M>(
  h: Html.H<M>,
  options: { readonly label: string; readonly busy: boolean; readonly onFiles: (files: ReadonlyArray<File>) => M }
) =>
  h.label
    .class(
      "inline-flex cursor-pointer items-center gap-2 rounded-control border border-border bg-raised px-3 py-1.5 text-sm text-fg transition hover:border-border-strong has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent"
    )
    .children(
      Icon(h, options.busy ? "loader-circle" : "upload", `size-4 ${options.busy ? "animate-spin" : ""}`),
      options.label,
      h.input
        .attr("type", "file")
        .attr("accept", "image/*")
        .attr("multiple", "")
        .class("sr-only")
        .value("")
        .on("change", ({ files }) => options.onFiles(files))
    )

export const MediaFieldEvents = UiSchema.TaggedEnum({ Picked: { id: Schema.NullOr(MediaId) } })

const Files = Schema.Array(Schema.instanceOf(File))

export const MediaFieldMessage = UiSchema.TaggedEnum({
  ClickedChoose: {},
  ClosedDialog: {},
  ClickedMedia: { id: MediaId },
  ClickedClear: {},
  ChoseFiles: { files: Files },
  UploadedMedia: { id: MediaId },
  FailedUpload: { reason: Schema.String }
})

export const MediaField = Html.component({
  name: "MediaField",
  props: Schema.Struct({
    label: Schema.String,
    value: Schema.NullOr(MediaId),
    /** `add` is an "Add image" button for a list, such as a gallery. */
    mode: Schema.Literals(["single", "add"])
  }),
  model: Schema.Struct({
    open: Schema.Boolean,
    uploads: Schema.Int,
    error: Schema.NullOr(Schema.String)
  }),
  message: MediaFieldMessage,
  events: MediaFieldEvents,
  queries: {
    media: { query: ListMedia, args: ({ model }) => (model.open ? {} : undefined) }
  }
}).make({
  init: () => ({ open: false, uploads: 0, error: null }),
  update: {
    ClickedChoose: ($) => $.set({ open: true, uploads: 0, error: null }),
    ClosedDialog: ($) => $.evolve({ open: false }),
    ClickedMedia: ($, { id }) => $.evolve({ open: false }).emit(MediaFieldEvents.Picked({ id })),
    ClickedClear: ($) => $.emit(MediaFieldEvents.Picked({ id: null })),
    ChoseFiles: ($, { files }) =>
      files.length === 0 ? $.model : $.evolve({ uploads: (n) => n + files.length, error: null }).run(
        ...files.map((file) =>
          UploadMedia.make({ file }).pipe(Command.match({
            onSuccess: (media) => MediaFieldMessage.UploadedMedia({ id: media.id }),
            onFailure: (error) => MediaFieldMessage.FailedUpload({ reason: failureText(error) })
          }))
        )
      ),
    // One upload in "single" mode is the choice; otherwise the list refreshes.
    UploadedMedia: ($, { id }) => {
      const uploads = Math.max(0, $.model.uploads - 1)
      return $.props.mode === "single" || ($.props.mode === "add" && $.model.uploads === 1)
        ? $.set({ open: false, uploads, error: null }).emit(MediaFieldEvents.Picked({ id }))
        : $.evolve({ uploads })
    },
    FailedUpload: ($, { reason }) => $.evolve({ uploads: (n) => Math.max(0, n - 1), error: reason })
  },
  view: (h, model) => {
    const { label, value, mode } = h.props
    const trigger = mode === "add"
      ? h.button
        .attr("type", "button")
        .class(
          "flex aspect-square w-24 flex-col items-center justify-center gap-1 rounded-control border border-dashed border-border text-xs text-muted transition hover:border-accent/60 hover:text-accent"
        )
        .on("click", MediaFieldMessage.ClickedChoose())
        .children(Icon(h, "plus", "size-4"), label)
      : h.div
        .class("flex flex-col gap-1.5")
        .children(
          h.span.class(labelClass).children(label),
          h.div
            .class("flex items-center gap-3")
            .children(
              h.button
                .attr("type", "button")
                .attr("aria-label", value === null ? `Choose ${label}` : `Change ${label}`)
                .class(
                  "flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-control border border-border bg-raised text-subtle transition hover:border-accent/60"
                )
                .on("click", MediaFieldMessage.ClickedChoose())
                .children(value === null ? Icon(h, "image", "size-6") : Thumbnail(h, value)),
              h.div
                .class("flex flex-col items-start gap-1")
                .children(
                  h.button
                    .attr("type", "button")
                    .class("text-sm text-accent hover:underline")
                    .on("click", MediaFieldMessage.ClickedChoose())
                    .children(value === null ? "Choose an image…" : "Change…"),
                  value === null ? null : h.button
                    .attr("type", "button")
                    .class("text-xs text-subtle hover:text-danger")
                    .on("click", MediaFieldMessage.ClickedClear())
                    .children("Remove")
                )
            )
        )

    return h.div.children(
      trigger,
      model.open
        ? h.dialog
          .attr("aria-label", `Choose ${label}`)
          .class(
            "m-auto w-[min(48rem,calc(100vw-2rem))] overflow-hidden rounded-tile border border-border bg-surface p-0 text-fg shadow-glow backdrop:bg-bg/70"
          )
          .modal(true)
          .on("cancel", MediaFieldMessage.ClosedDialog())
          .children(
            h.header
              .class("flex items-center gap-3 border-b border-border px-4 py-3")
              .children(
                h.h2.class("flex-1 text-sm font-semibold").children(`Choose ${label}`),
                UploadButton(h, {
                  label: "Upload",
                  busy: model.uploads > 0,
                  onFiles: (files) => MediaFieldMessage.ChoseFiles({ files })
                }),
                h.button
                  .attr("type", "button")
                  .attr("aria-label", "Close")
                  .class(iconButtonClass)
                  .on("click", MediaFieldMessage.ClosedDialog())
                  .children(Icon(h, "x"))
              ),
            model.error === null
              ? null
              : h.p.attr("role", "alert").class("border-b border-border px-4 py-2 text-sm text-danger").children(
                model.error
              ),
            h.div
              .class("max-h-[60vh] overflow-y-auto p-4")
              .children(
                AsyncResult.match(h.queries.media, {
                  onInitial: () => h.p.class("py-8 text-center text-sm text-subtle").children("Loading images…"),
                  onFailure: () =>
                    h.p.attr("role", "alert").class("py-8 text-center text-sm text-danger").children(
                      queryFailureText(h.queries.media, "The images couldn't be loaded.")
                    ),
                  onSuccess: ({ value: media }) =>
                    media.length === 0
                      ? h.p.class("py-8 text-center text-sm text-subtle").children("No images yet. Upload one.")
                      : MediaGrid(h, media, {
                        selected: value,
                        onPick: (id) => MediaFieldMessage.ClickedMedia({ id })
                      })
                })
              )
          )
        : null
    )
  }
})

/** Thumbnails as buttons, newest first. */
export const MediaGrid = <M>(
  h: Html.H<M>,
  media: ReadonlyArray<Media>,
  options: { readonly selected: MediaId | null; readonly onPick: (id: MediaId) => M }
) =>
  h.ul
    .class("grid grid-cols-3 gap-2 sm:grid-cols-5")
    .children(media.map((item) =>
      h.li.key(item.id).children(
        h.button
          .attr("type", "button")
          .attr("aria-label", item.name)
          .attr("title", `${item.name} · ${item.width}×${item.height}`)
          .class(
            `block aspect-square w-full overflow-hidden rounded-control border bg-raised transition hover:border-accent ${
              item.id === options.selected ? "border-accent ring-2 ring-accent/40" : "border-border"
            }`
          )
          .on("click", options.onPick(item.id))
          .children(Thumbnail(h, item.id, item.name))
      )
    ))
