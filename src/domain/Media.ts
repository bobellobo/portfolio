import { Schema } from "effect"

/**
 * An uploaded image. The file is stored once, resized and converted to WebP,
 * under the media directory as `<id>.webp`, and served at `/media/<id>.webp`.
 */
export const MediaId = Schema.String.check(
  Schema.isPattern(/^[a-z0-9]{8,32}$/, { message: "Invalid media id" })
).pipe(Schema.brand("MediaId"))
export type MediaId = typeof MediaId.Type

export const Media = Schema.Struct({
  id: MediaId,
  /** The uploaded file's name, for the admin library. */
  name: Schema.String,
  width: Schema.Int,
  height: Schema.Int,
  bytes: Schema.Int,
  createdAt: Schema.String
})
export type Media = typeof Media.Type

/** URL of a media file, the same on the server and in the browser. */
export const mediaUrl = (id: MediaId): string => `/media/${id}.webp`
