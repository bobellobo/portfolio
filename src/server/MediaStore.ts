import { Config, Context, DateTime, Effect, FileSystem, Layer, Option, Path, Schema } from "effect"
import { HttpRouter, HttpServerResponse } from "effect/http"
import { SqlClient } from "effect/sql"
import { createHash } from "node:crypto"
import sharp from "sharp"
import { type Media, MediaId } from "../domain/Media.ts"

/** Longest side after resizing. Larger images are scaled down, smaller ones kept. */
const MAX_SIZE = 1920
const QUALITY = 80

export class MediaError extends Schema.TaggedError<MediaError>()("MediaError", {
  reason: Schema.String
}) {}

/**
 * Stored images. Every upload is normalised (EXIF rotation applied, resized,
 * converted to WebP) and named by a hash of the result, so the same image
 * uploaded twice is stored once.
 */
export class MediaStore extends Context.Service<MediaStore, {
  put(bytes: Uint8Array, name: string): Effect.Effect<Media, MediaError>
  /** The WebP bytes of a stored image. */
  read(id: MediaId): Effect.Effect<Option.Option<Uint8Array>, MediaError>
  readonly list: Effect.Effect<ReadonlyArray<Media>, MediaError>
  /** Deletes an image and its file. Deleting a missing image does nothing. */
  remove(id: MediaId): Effect.Effect<void, MediaError>
}>()("portfolio/MediaStore") {
  static readonly layer = Layer.effect(
    MediaStore,
    Effect.gen(function*() {
      const sql = yield* SqlClient.SqlClient
      const fs = yield* FileSystem.FileSystem
      const path = yield* Path.Path
      const dir = yield* Config.String("MEDIA_DIR").pipe(Config.withDefault("data/media"))
      yield* fs.makeDirectory(dir, { recursive: true })

      const fileOf = (id: MediaId) => path.join(dir, `${id}.webp`)
      const fail = (reason: string) => (cause: unknown) =>
        Effect.logError(reason, cause).pipe(Effect.andThen(Effect.fail(new MediaError({ reason }))))

      interface MediaRow {
        readonly id: string
        readonly name: string
        readonly width: number
        readonly height: number
        readonly bytes: number
        readonly created_at: string
      }
      const toMedia = (row: MediaRow): Media => ({
        id: MediaId.make(row.id),
        name: row.name,
        width: row.width,
        height: row.height,
        bytes: row.bytes,
        createdAt: row.created_at
      })

      const put = Effect.fn("MediaStore.put")(
        function*(bytes: Uint8Array, name: string) {
          const { data, info } = yield* Effect.tryPromise(() =>
            sharp(bytes, { failOn: "none" })
              .rotate()
              .resize({ width: MAX_SIZE, height: MAX_SIZE, fit: "inside", withoutEnlargement: true })
              .webp({ quality: QUALITY, effort: 5 })
              .toBuffer({ resolveWithObject: true })
          )
          const id = MediaId.make(createHash("sha256").update(data).digest("hex").slice(0, 20))
          const existing = yield* sql<MediaRow>`SELECT * FROM media WHERE id = ${id}`
          if (existing[0] !== undefined) return toMedia(existing[0])
          yield* fs.writeFile(fileOf(id), data)
          const createdAt = DateTime.formatIso(yield* DateTime.now)
          const media: Media = { id, name, width: info.width, height: info.height, bytes: info.size, createdAt }
          yield* sql`INSERT INTO media ${
            sql.insert({
              id,
              name,
              width: media.width,
              height: media.height,
              bytes: media.bytes,
              created_at: createdAt
            })
          }`
          return media
        },
        Effect.catch(fail("Could not store the image"))
      )

      const read = Effect.fn("MediaStore.read")(
        function*(id: MediaId) {
          const file = fileOf(id)
          if (!(yield* fs.exists(file))) return Option.none<Uint8Array>()
          return Option.some(yield* fs.readFile(file))
        },
        Effect.catch(fail("Could not read the image"))
      )

      const list = Effect.map(sql<MediaRow>`SELECT * FROM media ORDER BY created_at DESC`, (rows) => rows.map(toMedia))
        .pipe(Effect.catch(fail("Could not list images")))

      const remove = Effect.fn("MediaStore.remove")(
        function*(id: MediaId) {
          yield* sql`DELETE FROM media WHERE id = ${id}`
          const file = fileOf(id)
          if (yield* fs.exists(file)) yield* fs.remove(file)
        },
        Effect.catch(fail("Could not delete the image"))
      )

      return MediaStore.of({ put, read, list, remove })
    })
  )
}

const decodeMediaFile = Schema.decodeUnknownOption(MediaId)

/** `GET /media/<id>.webp`. Files never change, so they are cached for a year. */
export const MediaRoutes = Layer.unwrap(Effect.gen(function*() {
  // Captured when the router is built: route handlers only see request services.
  const media = yield* MediaStore
  return HttpRouter.add(
    "GET",
    "/media/:file",
    Effect.gen(function*() {
      const params = yield* HttpRouter.params
      const id = decodeMediaFile(params["file"]?.replace(/\.webp$/, ""))
      if (Option.isNone(id)) return HttpServerResponse.empty({ status: 404 })
      const bytes = yield* media.read(id.value)
      return Option.match(bytes, {
        onNone: () => HttpServerResponse.empty({ status: 404 }),
        onSome: (body) =>
          HttpServerResponse.uint8Array(body, {
            contentType: "image/webp",
            headers: { "cache-control": "public, max-age=31536000, immutable" }
          })
      })
    }).pipe(Effect.catchTag("MediaError", () => Effect.succeed(HttpServerResponse.empty({ status: 500 }))))
  )
}))
