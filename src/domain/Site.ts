import { Schema } from "effect"

/** Site-wide settings, resolved for one locale. */
export const Site = Schema.Struct({
  name: Schema.String,
  tagline: Schema.String
})
export type Site = typeof Site.Type

export class ContentUnavailable extends Schema.TaggedError<ContentUnavailable>()("ContentUnavailable", {}) {}
