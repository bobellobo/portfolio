/**
 * The admin's I/O: the API client, the queries it reads and the Commands it
 * runs. Commands return domain values; components map them to their own
 * messages with `Command.match`.
 *
 * Every failure the screens don't tell apart becomes `RequestFailed` with a
 * sentence to show; `Unauthorized` always passes through, so any screen can
 * ask to sign in again.
 */
import {
  AdminApi,
  AdminDraft,
  LoginUnavailable,
  MediaInUse,
  MediaUsage,
  TooManyAttempts,
  Unauthorized,
  WrongPassword
} from "#domain/AdminApi"
import { SiteContent } from "#domain/Content"
import { DocumentId, Media, MediaId } from "#domain/Media"
import { DraftInfo, ReleaseInfo, RevisionConflict } from "#domain/Release"
import { Context, Effect, Layer, Redacted, Schema } from "effect"
import { FetchHttpClient } from "effect/http"
import { HttpApiClient } from "effect/http-api"
import { Command, Query } from "effect/ui"
import { HtmlFiles } from "effect/ui/html"

export class AdminClient extends Context.Service<AdminClient, HttpApiClient.ForApi<typeof AdminApi>>()(
  "admin/AdminClient"
) {
  // Same origin: the browser sends the session cookie with every request.
  static readonly layer = Layer.effect(AdminClient, HttpApiClient.make(AdminApi)).pipe(
    Layer.provide(FetchHttpClient.layer)
  )
}

/** Anything else that went wrong, said in a sentence. */
export class RequestFailed extends Schema.TaggedError<RequestFailed>()("RequestFailed", {
  reason: Schema.String
}) {}

const describe = (error: { readonly _tag: string }): string => {
  switch (error._tag) {
    case "ContentStoreError":
      return "The server couldn't read or write the content. Details are in its log."
    case "ReleaseNotFound":
      return "That release no longer exists."
    case "MediaRejected":
      return "This file isn't an image the server can read."
    case "HttpClientError":
      return "The server can't be reached. Check your connection and try again."
    default:
      return "The server answered something unexpected. Try again."
  }
}

/**
 * Keeps the errors whose tags are listed (plus `Unauthorized`) and turns
 * every other failure into `RequestFailed`.
 */
const keeping =
  <const Tags extends ReadonlyArray<string>>(...tags: Tags) =>
  <A, E extends { readonly _tag: string }, R>(
    self: Effect.Effect<A, E, R>
  ): Effect.Effect<A, Extract<E, { readonly _tag: Tags[number] | "Unauthorized" }> | RequestFailed, R> =>
    Effect.mapError(
      self,
      (error): Extract<E, { readonly _tag: Tags[number] | "Unauthorized" }> | RequestFailed =>
        tags.includes(error._tag) || error._tag === "Unauthorized"
          ? error as Extract<E, { readonly _tag: Tags[number] | "Unauthorized" }>
          : new RequestFailed({ reason: describe(error) })
    )

const AdminError = Schema.Union([Unauthorized, RequestFailed])

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export class ListReleases extends Query.Service<ListReleases>()("admin/ListReleases", {
  args: {},
  success: Schema.Array(ReleaseInfo),
  error: AdminError,
  staleTime: "1 minute"
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const client = yield* AdminClient
    return () => client.admin.releases().pipe(keeping())
  }))
}

export class ListMedia extends Query.Service<ListMedia>()("admin/ListMedia", {
  args: {},
  success: Schema.Array(Media),
  error: AdminError,
  staleTime: "1 minute"
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const client = yield* AdminClient
    return () => client.admin.media().pipe(keeping())
  }))
}

/** Which releases use each image. Their images can't be deleted. */
export class GetMediaUsage extends Query.Service<GetMediaUsage>()("admin/GetMediaUsage", {
  args: {},
  success: MediaUsage,
  error: AdminError,
  staleTime: "1 minute"
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const client = yield* AdminClient
    return () => client.admin.mediaUsage().pipe(keeping())
  }))
}

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

export class SignIn extends Command.Service<SignIn>()("admin/SignIn", {
  args: { password: Schema.Redacted(Schema.String) },
  error: Schema.Union([WrongPassword, TooManyAttempts, LoginUnavailable, RequestFailed])
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const client = yield* AdminClient
    return ({ password }) =>
      client.session.login({ payload: { password: Redacted.value(password) } }).pipe(
        keeping("WrongPassword", "TooManyAttempts", "LoginUnavailable")
      )
  }))
}

export class SignOut extends Command.Service<SignOut>()("admin/SignOut", {}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const client = yield* AdminClient
    return () => client.session.logout().pipe(Effect.ignore)
  }))
}

export class LoadDraft extends Command.Service<LoadDraft>()("admin/LoadDraft", {
  success: AdminDraft,
  error: AdminError
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const client = yield* AdminClient
    return () => client.admin.draft().pipe(keeping())
  }))
}

/** Saves runs one after another, so each starts from the revision the previous one made. */
export class SaveDraft extends Command.Service<SaveDraft>()("admin/SaveDraft", {
  args: { revision: Schema.Int, content: SiteContent, edits: Schema.Int },
  success: Schema.Struct({ info: DraftInfo, edits: Schema.Int }),
  error: Schema.Union([Unauthorized, RevisionConflict, RequestFailed]),
  mode: "queue"
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const client = yield* AdminClient
    return ({ revision, content, edits }) =>
      client.admin.saveDraft({ payload: { revision, content } }).pipe(
        Effect.map((info) => ({ info, edits })),
        keeping("RevisionConflict")
      )
  }))
}

export class Publish extends Command.Service<Publish>()("admin/Publish", {
  args: { note: Schema.String },
  success: ReleaseInfo,
  error: AdminError,
  invalidates: () => [ListReleases, GetMediaUsage]
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const client = yield* AdminClient
    return ({ note }) =>
      client.admin.publish({ payload: { note: note.trim() === "" ? null : note.trim() } }).pipe(keeping())
  }))
}

/** Copies a release into the draft and reads the draft back. */
export class RestoreRelease extends Command.Service<RestoreRelease>()("admin/RestoreRelease", {
  args: { id: Schema.Int },
  success: AdminDraft,
  error: AdminError
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const client = yield* AdminClient
    return ({ id }) =>
      client.admin.restore({ params: { id } }).pipe(
        Effect.andThen(client.admin.draft()),
        keeping()
      )
  }))
}

/** Throws away every change since the last publish: the live release becomes the draft again. */
export class DiscardDraft extends Command.Service<DiscardDraft>()("admin/DiscardDraft", {
  success: AdminDraft,
  error: AdminError,
  invalidates: () => [GetMediaUsage]
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const client = yield* AdminClient
    return () =>
      Effect.gen(function*() {
        const [live] = yield* client.admin.releases()
        if (live === undefined) {
          return yield* new RequestFailed({
            reason: "Nothing is published yet: there's no live version to go back to."
          })
        }
        yield* client.admin.restore({ params: { id: live.id } })
        return yield* client.admin.draft()
      }).pipe(keeping("RequestFailed"))
  }))
}

/** Larger files are refused before upload. The server resizes to 1920 px anyway. */
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024

export class UploadMedia extends Command.Service<UploadMedia>()("admin/UploadMedia", {
  args: { file: Schema.instanceOf(File) },
  success: Media,
  error: AdminError,
  invalidates: () => [ListMedia]
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const client = yield* AdminClient
    return ({ file }) =>
      Effect.gen(function*() {
        if (file.size > MAX_UPLOAD_BYTES) {
          return yield* new RequestFailed({ reason: `${file.name} is larger than 25 MB.` })
        }
        const bytes = yield* HtmlFiles.readAsBytes(file).pipe(
          Effect.mapError(() => new RequestFailed({ reason: `${file.name} couldn't be read.` }))
        )
        return yield* client.admin.upload({ payload: bytes, query: { name: file.name } })
      }).pipe(keeping("RequestFailed"))
  }))
}

export class DeleteMedia extends Command.Service<DeleteMedia>()("admin/DeleteMedia", {
  args: { id: MediaId },
  error: Schema.Union([MediaInUse, Unauthorized, RequestFailed]),
  invalidates: () => [ListMedia, GetMediaUsage]
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const client = yield* AdminClient
    return ({ id }) => client.admin.deleteMedia({ params: { id } }).pipe(keeping("MediaInUse"))
  }))
}

/** Uploads a CV PDF and returns its id, for `cv.files`. */
export class UploadCv extends Command.Service<UploadCv>()("admin/UploadCv", {
  args: { file: Schema.instanceOf(File) },
  success: DocumentId,
  error: AdminError
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const client = yield* AdminClient
    return ({ file }) =>
      Effect.gen(function*() {
        const bytes = yield* HtmlFiles.readAsBytes(file).pipe(
          Effect.mapError(() => new RequestFailed({ reason: `${file.name} couldn't be read.` }))
        )
        const { id } = yield* client.admin.uploadCv({ payload: bytes }).pipe(
          Effect.catchTag("DocumentRejected", (error) => Effect.fail(new RequestFailed({ reason: error.reason })))
        )
        return id
      }).pipe(keeping("RequestFailed"))
  }))
}

/** Every service the admin's Commands and queries need, in the browser. */
export const AdminRequests = Layer.mergeAll(
  ListReleases.layer,
  ListMedia.layer,
  GetMediaUsage.layer,
  DeleteMedia.layer,
  SignIn.layer,
  SignOut.layer,
  LoadDraft.layer,
  SaveDraft.layer,
  Publish.layer,
  RestoreRelease.layer,
  DiscardDraft.layer,
  UploadCv.layer,
  UploadMedia.layer
).pipe(Layer.provide(AdminClient.layer))
