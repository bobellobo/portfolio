/**
 * The media library: upload images, see which ones the draft and the releases
 * use, and delete the ones nothing uses. Images in a release stay, so it can
 * be restored. To use one inside Markdown, copy its snippet.
 */
import { CopyText } from "#components/browser"
import { Icon } from "#components/Icon"
import { MediaId, mediaUrl } from "#domain/Media"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { PageHeader } from "./editors.ts"
import { iconButtonClass, RemoveButton } from "./fields.ts"
import { failureText, formatBytes, queryFailureText, Thumbnail, UploadButton } from "./MediaField.ts"
import { DeleteMedia, GetMediaUsage, ListMedia, UploadMedia } from "./requests.ts"

export const MediaLibraryMessage = UiSchema.TaggedEnum({
  ChoseFiles: { files: Schema.Array(Schema.instanceOf(File)) },
  UploadedMedia: {},
  FailedUpload: { reason: Schema.String },
  ClickedCopy: { id: MediaId, snippet: Schema.String },
  CopiedSnippet: { id: MediaId, ok: Schema.Boolean },
  ClickedDelete: { id: MediaId },
  DeletedMedia: {},
  FailedDelete: { reason: Schema.String }
})

const releaseList = (ids: ReadonlyArray<number>) => ids.map((id) => `#${id}`).join(", ")

export const MediaLibrary = Html.component({
  name: "MediaLibrary",
  /** What the draft uses now, unsaved edits included. */
  props: Schema.Struct({ used: Schema.Array(MediaId) }),
  model: Schema.Struct({
    uploads: Schema.Int,
    deleting: Schema.NullOr(MediaId),
    error: Schema.NullOr(Schema.String),
    copied: Schema.NullOr(MediaId)
  }),
  message: MediaLibraryMessage,
  queries: {
    media: { query: ListMedia, args: () => ({}) },
    usage: { query: GetMediaUsage, args: () => ({}) }
  }
}).make({
  init: () => ({ uploads: 0, deleting: null, error: null, copied: null }),
  update: {
    ChoseFiles: ($, { files }) =>
      files.length === 0 ? $.model : $.evolve({ uploads: (n) => n + files.length, error: () => null }).run(
        ...files.map((file) =>
          UploadMedia.make({ file }).pipe(Command.match({
            onSuccess: () => MediaLibraryMessage.UploadedMedia(),
            onFailure: (error) => MediaLibraryMessage.FailedUpload({ reason: failureText(error) })
          }))
        )
      ),
    UploadedMedia: ($) => $.evolve({ uploads: (n) => Math.max(0, n - 1) }),
    FailedUpload: ($, { reason }) => $.evolve({ uploads: (n) => Math.max(0, n - 1), error: () => reason }),
    ClickedCopy: ($, { id, snippet }) =>
      $.run(CopyText.make({ text: snippet }).pipe(Command.map((ok) => MediaLibraryMessage.CopiedSnippet({ id, ok })))),
    CopiedSnippet: ($, { id, ok }) => $.evolve({ copied: () => (ok ? id : null) }),
    ClickedDelete: ($, { id }) =>
      $.model.deleting !== null ? $.model : $.evolve({ deleting: () => id, error: () => null }).run(
        DeleteMedia.make({ id }).pipe(Command.match({
          onSuccess: () => MediaLibraryMessage.DeletedMedia(),
          onFailure: (error) =>
            MediaLibraryMessage.FailedDelete({
              reason: error._tag === "MediaInUse"
                ? error.inDraft
                  ? "The saved draft still uses this image."
                  : `Release ${releaseList(error.releases)} uses this image: it stays so the release can be restored.`
                : failureText(error)
            })
        }))
      ),
    DeletedMedia: ($) => $.evolve({ deleting: () => null }),
    FailedDelete: ($, { reason }) => $.evolve({ deleting: () => null, error: () => reason })
  },
  view: (h, model) => {
    const used = new Set(h.props.used)
    const usage = AsyncResult.isSuccess(h.queries.usage) ? h.queries.usage.value : {}
    const releasesOf = (id: MediaId) => usage[id]?.releases ?? []
    return h.div
      .class("flex flex-col gap-6")
      .children(
        h.div.class("flex flex-wrap items-end justify-between gap-4").children(
          PageHeader(h, {
            title: "Media",
            description: "Images are resized to 1920 px, converted to WebP and stored once, however often they're used."
          }),
          UploadButton(h, {
            label: model.uploads > 0 ? `Uploading ${model.uploads}…` : "Upload images",
            busy: model.uploads > 0,
            onFiles: (files) => MediaLibraryMessage.ChoseFiles({ files })
          })
        ),
        model.error === null ? null : h.p.attr("role", "alert").class("text-sm text-danger").children(model.error),
        AsyncResult.match(h.queries.media, {
          onInitial: () => h.p.class("text-sm text-subtle").children("Loading images…"),
          onFailure: () =>
            h.p.attr("role", "alert").class("text-sm text-danger").children(
              queryFailureText(h.queries.media, "The images couldn't be loaded.")
            ),
          onSuccess: ({ value: media }) =>
            media.length === 0
              ? h.p.class("rounded-tile border border-dashed border-border p-10 text-center text-sm text-subtle")
                .children(
                  "No images yet."
                )
              : h.ul
                .class("grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4")
                .children(media.map((item) => {
                  const snippet = `![${item.name.replace(/\.[^.]+$/, "")}](${mediaUrl(item.id)})`
                  return h.li
                    .key(item.id)
                    .class("overflow-hidden rounded-tile border border-border bg-surface shadow-tile")
                    .children(
                      h.a
                        .attr("href", mediaUrl(item.id))
                        .attr("target", "_blank")
                        .attr("rel", "noopener")
                        .class("block aspect-video bg-raised")
                        .children(Thumbnail(h, item.id, item.name)),
                      h.div.class("flex items-start gap-2 p-3").children(
                        h.div.class("flex min-w-0 flex-1 flex-col gap-0.5").children(
                          h.span.attr("title", item.name).class("truncate text-sm text-fg").children(item.name),
                          h.span.class("font-mono text-[0.7rem] text-subtle").children(
                            `${item.width}×${item.height} · ${formatBytes(item.bytes)}`
                          ),
                          used.has(item.id)
                            ? h.span.class("font-mono text-[0.7rem] text-success").children("In use")
                            : releasesOf(item.id).length > 0
                            ? h.span
                              .attr("title", "Kept so these releases can be restored")
                              .class("font-mono text-[0.7rem] text-muted")
                              .children(`In release ${releaseList(releasesOf(item.id))}`)
                            : h.span.class("font-mono text-[0.7rem] text-subtle").children("Unused")
                        ),
                        h.button
                          .attr("type", "button")
                          .attr("aria-label", `Copy Markdown for ${item.name}`)
                          .attr("title", model.copied === item.id ? "Copied" : "Copy Markdown")
                          .class(iconButtonClass)
                          .on("click", MediaLibraryMessage.ClickedCopy({ id: item.id, snippet }))
                          .children(Icon(h, model.copied === item.id ? "check" : "copy")),
                        // Only images nothing uses, once usage is known.
                        !AsyncResult.isSuccess(h.queries.usage) || used.has(item.id) ||
                          releasesOf(item.id).length > 0
                          ? null
                          : model.deleting === item.id
                          ? h.span.class(iconButtonClass).children(Icon(h, "loader-circle", "size-4 animate-spin"))
                          : RemoveButton(h, {
                            name: item.name,
                            onRemove: MediaLibraryMessage.ClickedDelete({ id: item.id })
                          })
                      )
                    )
                }))
        })
      )
  }
})
