import { Schema } from "effect"

/** The admin's working copy. `revision` increases on every save. */
export const DraftInfo = Schema.Struct({
  revision: Schema.Int,
  updatedAt: Schema.String,
  /** True when the draft differs from the latest release. */
  hasUnpublishedChanges: Schema.Boolean
})
export type DraftInfo = typeof DraftInfo.Type

/** A published, immutable snapshot of the whole site. */
export const ReleaseInfo = Schema.Struct({
  id: Schema.Int,
  note: Schema.NullOr(Schema.String),
  createdAt: Schema.String
})
export type ReleaseInfo = typeof ReleaseInfo.Type

/** The draft changed since it was read: reload before saving again. */
export class RevisionConflict extends Schema.TaggedError<RevisionConflict>()("RevisionConflict", {
  expected: Schema.Int,
  actual: Schema.Int
}) {}

export class ReleaseNotFound extends Schema.TaggedError<ReleaseNotFound>()("ReleaseNotFound", {
  id: Schema.Int
}) {}

/** Storage failed or stored content no longer decodes. Details go to the server log. */
export class ContentStoreError extends Schema.TaggedError<ContentStoreError>()("ContentStoreError", {
  reason: Schema.String
}) {}
