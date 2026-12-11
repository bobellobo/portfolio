/**
 * Releases: every published version of the site, newest first. Restoring one
 * copies it into the draft; publishing the draft then rolls the site back.
 */
import { Icon } from "#components/Icon"
import { AdminDraft } from "#domain/AdminApi"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { PageHeader } from "./editors.ts"
import { failureText, queryFailureText } from "./MediaField.ts"
import { ListReleases, RestoreRelease } from "./requests.ts"

export const ReleasesPageEvents = UiSchema.TaggedEnum({ Restored: { draft: AdminDraft, id: Schema.Int } })

export const ReleasesPageMessage = UiSchema.TaggedEnum({
  ClickedRestore: { id: Schema.Int },
  SucceededRestore: { draft: AdminDraft, id: Schema.Int },
  FailedRestore: { reason: Schema.String }
})

const dateTime = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" })

/** A stored ISO timestamp in the browser's time zone. */
export const formatDateTime = (iso: string) => {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? iso : dateTime.format(date)
}

export const ReleasesPage = Html.component({
  name: "ReleasesPage",
  props: Schema.Struct({ hasUnpublishedChanges: Schema.Boolean }),
  model: Schema.Struct({
    restoring: Schema.NullOr(Schema.Int),
    /** The release just copied into the draft, until it's published. */
    restored: Schema.NullOr(Schema.Int),
    error: Schema.NullOr(Schema.String)
  }),
  message: ReleasesPageMessage,
  events: ReleasesPageEvents,
  queries: { releases: { query: ListReleases, args: () => ({}) } }
}).make({
  init: () => ({ restoring: null, restored: null, error: null }),
  update: {
    ClickedRestore: ($, { id }) =>
      $.model.restoring !== null ? $.model : $.evolve({ restoring: () => id, error: () => null }).run(
        RestoreRelease.make({ id }).pipe(Command.match({
          onSuccess: (draft) => ReleasesPageMessage.SucceededRestore({ draft, id }),
          onFailure: (error) => ReleasesPageMessage.FailedRestore({ reason: failureText(error) })
        }))
      ),
    SucceededRestore: ($, { draft, id }) =>
      $.set({ restoring: null, restored: id, error: null }).emit(ReleasesPageEvents.Restored({ draft, id })),
    FailedRestore: ($, { reason }) => $.evolve({ restoring: () => null, error: () => reason })
  },
  view: (h, model) => {
    // Publishing makes the draft a release of its own: the note no longer applies.
    const inDraft = h.props.hasUnpublishedChanges ? model.restored : null
    return h.div
      .class("flex flex-col gap-6")
      .children(
        PageHeader(h, {
          title: "Releases",
          description:
            "Every published version. Restore one to copy it into the draft, then publish to put it back online."
        }),
        model.error === null ? null : h.p.attr("role", "alert").class("text-sm text-danger").children(model.error),
        inDraft === null ? null : h.div
          .attr("role", "status")
          .class("flex items-start gap-3 rounded-tile border border-accent/30 bg-accent/10 px-4 py-3 text-sm")
          .children(
            Icon(h, "check", "mt-0.5 size-4 shrink-0 text-accent"),
            h.p.class("text-fg").children(
              `Release #${inDraft} is now the draft. The site still shows the live release: `,
              h.strong.class("font-semibold").children("Publish"),
              " (top right) to put it back online, or keep editing first."
            )
          ),
        AsyncResult.match(h.queries.releases, {
          onInitial: () => h.p.class("text-sm text-subtle").children("Loading releases…"),
          onFailure: () =>
            h.p.attr("role", "alert").class("text-sm text-danger").children(
              queryFailureText(h.queries.releases, "The releases couldn't be loaded.")
            ),
          onSuccess: ({ value: releases }) =>
            releases.length === 0
              ? h.p.class("rounded-tile border border-dashed border-border p-10 text-center text-sm text-subtle")
                .children(
                  "Nothing published yet."
                )
              : h.ol
                .class("divide-y divide-border rounded-tile border border-border bg-surface shadow-tile")
                .children(releases.map((release, index) =>
                  h.li
                    .key(String(release.id))
                    .class("flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3")
                    .children(
                      h.span.class("font-mono text-sm text-accent").children(`#${release.id}`),
                      h.div.class("flex min-w-0 flex-1 flex-col").children(
                        h.span.class("truncate text-sm text-fg").children(release.note ?? "No note"),
                        h.span.class("font-mono text-xs text-subtle").children(formatDateTime(release.createdAt))
                      ),
                      index === 0
                        ? h.span
                          .class(
                            "inline-flex items-center gap-1.5 rounded-md border border-success/30 bg-success/10 px-2 py-0.5 font-mono text-xs text-success"
                          )
                          .children(h.span.class("size-1.5 rounded-full bg-success"), "Live")
                        : null,
                      release.id === inDraft
                        ? h.span
                          .class(
                            "inline-flex items-center gap-1.5 rounded-md border border-accent/30 bg-accent/10 px-2 py-0.5 font-mono text-xs text-accent"
                          )
                          .children(Icon(h, "pencil", "size-3"), "In draft")
                        : null,
                      h.details.attr("data-popup", "").class("relative").children(
                        h.summary
                          .class(
                            "inline-flex cursor-pointer list-none items-center gap-1.5 rounded-control px-2.5 py-1.5 text-xs text-muted transition hover:bg-raised hover:text-fg [&::-webkit-details-marker]:hidden"
                          )
                          .children(
                            Icon(
                              h,
                              model.restoring === release.id ? "loader-circle" : "history",
                              `size-3.5 ${model.restoring === release.id ? "animate-spin" : ""}`
                            ),
                            model.restoring === release.id ? "Restoring…" : "Restore…"
                          ),
                        h.div
                          .class(
                            "absolute top-full right-0 z-20 mt-1 flex w-72 flex-col gap-2 rounded-control border border-border bg-surface p-3 shadow-tile"
                          )
                          .children(
                            h.p.class("text-xs text-muted").children(
                              h.props.hasUnpublishedChanges
                                ? `Replace the draft with release #${release.id}? Its unpublished changes will be lost (they stay in no release).`
                                : `Replace the draft with release #${release.id}? The site changes only when you publish.`
                            ),
                            h.button
                              .attr("type", "button")
                              .class(
                                "self-end rounded-md bg-accent px-2.5 py-1 text-xs font-medium text-accent-fg hover:brightness-110"
                              )
                              .attr("data-popup-close", "")
                              .disabled(model.restoring !== null)
                              .on("click", ReleasesPageMessage.ClickedRestore({ id: release.id }))
                              .children("Restore to draft")
                          )
                      )
                    )
                ))
        })
      )
  }
})
