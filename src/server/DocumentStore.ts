import { Config, Context, Effect, FileSystem, Layer, Option, Path, Schema } from "effect"
import { HttpRouter, HttpServerResponse } from "effect/http"
import { createHash } from "node:crypto"
import { DocumentId } from "../domain/Media.ts"
import { ContentStore } from "./ContentStore.ts"

/** Larger uploads are refused: a one-page CV is well under this. */
export const MAX_DOCUMENT_BYTES = 15 * 1024 * 1024

export class DocumentError extends Schema.TaggedError<DocumentError>()("DocumentError", {
  reason: Schema.String
}) {}

/**
 * Uploaded PDFs (the CV). Stored next to the media as `<id>.pdf`, named by a
 * hash of their bytes, so the same file uploaded twice is stored once and a
 * stored file never changes.
 */
export class DocumentStore extends Context.Service<DocumentStore, {
  /** Fails with a reason the admin can show when the bytes aren't a PDF. */
  put(bytes: Uint8Array): Effect.Effect<DocumentId, DocumentError>
  read(id: DocumentId): Effect.Effect<Option.Option<Uint8Array>, DocumentError>
}>()("portfolio/DocumentStore") {
  static readonly layer = Layer.effect(
    DocumentStore,
    Effect.gen(function*() {
      const fs = yield* FileSystem.FileSystem
      const path = yield* Path.Path
      const dir = yield* Config.String("MEDIA_DIR").pipe(Config.withDefault("data/media"))
      yield* fs.makeDirectory(dir, { recursive: true })
      const fileOf = (id: DocumentId) => path.join(dir, `${id}.pdf`)
      const fail = (reason: string) => (cause: unknown) =>
        Effect.logError(reason, cause).pipe(Effect.andThen(Effect.fail(new DocumentError({ reason }))))

      const put = Effect.fn("DocumentStore.put")(function*(bytes: Uint8Array) {
        if (bytes.byteLength > MAX_DOCUMENT_BYTES) {
          return yield* new DocumentError({ reason: "The file is larger than 15 MB." })
        }
        // Every PDF starts with `%PDF-`.
        if (new TextDecoder().decode(bytes.subarray(0, 5)) !== "%PDF-") {
          return yield* new DocumentError({ reason: "This file isn't a PDF." })
        }
        const id = DocumentId.make(createHash("sha256").update(bytes).digest("hex").slice(0, 20))
        const file = fileOf(id)
        if (!(yield* fs.exists(file).pipe(Effect.catch(fail("Could not store the file"))))) {
          yield* fs.writeFile(file, bytes).pipe(Effect.catch(fail("Could not store the file")))
        }
        return id
      })

      const read = Effect.fn("DocumentStore.read")(
        function*(id: DocumentId) {
          const file = fileOf(id)
          if (!(yield* fs.exists(file))) return Option.none<Uint8Array>()
          return Option.some(yield* fs.readFile(file))
        },
        Effect.catch(fail("Could not read the file"))
      )

      return DocumentStore.of({ put, read })
    })
  )
}

const decodeDocumentId = Schema.decodeUnknownOption(DocumentId)

const pdf = (body: Uint8Array, headers: Record<string, string>) =>
  HttpServerResponse.uint8Array(body, { contentType: "application/pdf", headers })

/** `Titouan Guedon` → `Titouan-Guedon-CV-EN.pdf`, safe in a header. */
export const cvFileName = (name: string, locale: string) => {
  const ascii = name.normalize("NFD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-")
  return `${ascii === "" ? "" : `${ascii}-`}CV-${locale.toUpperCase()}.pdf`
}

/**
 * `GET /files/<id>.pdf`: an exact stored file, cached for a year (the admin's
 * view of an upload). `GET /cv/<locale>`: the published CV in that language,
 * with a readable file name; it changes on publish, so it's cached briefly.
 */
export const DocumentRoutes = Layer.unwrap(Effect.gen(function*() {
  // Captured when the router is built: route handlers only see request services.
  const documents = yield* DocumentStore
  const store = yield* ContentStore
  const notFound = HttpServerResponse.empty({ status: 404 })

  const file = HttpRouter.add(
    "GET",
    "/files/:file",
    Effect.gen(function*() {
      const params = yield* HttpRouter.params
      const id = decodeDocumentId(params["file"]?.replace(/\.pdf$/, ""))
      if (Option.isNone(id)) return notFound
      const bytes = yield* documents.read(id.value)
      return Option.match(bytes, {
        onNone: () => notFound,
        onSome: (body) => pdf(body, { "cache-control": "public, max-age=31536000, immutable" })
      })
    }).pipe(Effect.catchTag("DocumentError", () => Effect.succeed(HttpServerResponse.empty({ status: 500 }))))
  )

  const cv = HttpRouter.add(
    "GET",
    "/cv/:locale",
    Effect.gen(function*() {
      const params = yield* HttpRouter.params
      const locale = params["locale"]
      if (locale !== "en" && locale !== "fr") return notFound
      const release = yield* store.published
      if (Option.isNone(release)) return notFound
      const { content } = release.value
      const id = content.cv.files[locale]
      if (id === null) return notFound
      const bytes = yield* documents.read(id)
      return Option.match(bytes, {
        onNone: () => notFound,
        onSome: (body) =>
          pdf(body, {
            "cache-control": "public, max-age=300",
            "content-disposition": `inline; filename="${cvFileName(content.profile.name, locale)}"`
          })
      })
    }).pipe(Effect.catchTags({
      DocumentError: () => Effect.succeed(HttpServerResponse.empty({ status: 500 })),
      ContentStoreError: () => Effect.succeed(HttpServerResponse.empty({ status: 503 }))
    }))
  )

  return Layer.mergeAll(file, cv)
}))
