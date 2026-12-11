/**
 * The admin API: sign-in and the draft, releases and media behind it.
 *
 * Kept apart from the public `ContentApi` so its schemas only ship in the
 * admin's chunk. Every `admin` endpoint needs the session cookie set by
 * `login`; the cookie is `HttpOnly`, so the browser sends it and scripts
 * never see it.
 */
import { Schema } from "effect"
import {
  HttpApi,
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiMiddleware,
  HttpApiSchema,
  HttpApiSecurity
} from "effect/http-api"
import { PublishedContent, SiteContent } from "./Content.ts"
import { DocumentId, Media, MediaId } from "./Media.ts"
import { ContentStoreError, DraftInfo, ReleaseInfo, ReleaseNotFound, RevisionConflict } from "./Release.ts"

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

/** No session, or it expired: sign in again. */
export class Unauthorized extends Schema.TaggedError<Unauthorized>()("Unauthorized", {}, { httpApiStatus: 401 }) {}

export class WrongPassword extends Schema.TaggedError<WrongPassword>()("WrongPassword", {}, { httpApiStatus: 401 }) {}

/** Too many failed sign-ins from this address (or overall): wait and retry. */
export class TooManyAttempts extends Schema.TaggedError<TooManyAttempts>()("TooManyAttempts", {
  retryAfterSeconds: Schema.Int
}, { httpApiStatus: 429 }) {}

/** The server has no admin password (`ADMIN_PASSWORD_HASH` is unset). */
export class LoginUnavailable extends Schema.TaggedError<LoginUnavailable>()("LoginUnavailable", {}, {
  httpApiStatus: 503
}) {}

/** The upload isn't an image the server can read. */
export class MediaRejected extends Schema.TaggedError<MediaRejected>()("MediaRejected", {
  reason: Schema.String
}, { httpApiStatus: 422 }) {}

/** The upload isn't a PDF the server accepts (the CV). */
export class DocumentRejected extends Schema.TaggedError<DocumentRejected>()("DocumentRejected", {
  reason: Schema.String
}, { httpApiStatus: 422 }) {}

/** The image is used by the draft or by a release (which must stay restorable). */
export class MediaInUse extends Schema.TaggedError<MediaInUse>()("MediaInUse", {
  inDraft: Schema.Boolean,
  releases: Schema.Array(Schema.Int)
}, { httpApiStatus: 409 }) {}

/** Per image id: whether the draft uses it, and the releases that do. */
export const MediaUsage = Schema.Record(
  Schema.String,
  Schema.Struct({ inDraft: Schema.Boolean, releases: Schema.Array(Schema.Int) })
)
export type MediaUsage = typeof MediaUsage.Type

const StoreError = ContentStoreError.pipe(HttpApiSchema.status(500))

// ---------------------------------------------------------------------------
// Session
// ---------------------------------------------------------------------------

/** The session cookie. `HttpOnly`, `Secure`, `SameSite=Strict`. */
export const adminSessionCookie = HttpApiSecurity.apiKey({ key: "portfolio_admin", in: "cookie" })

/** Rejects requests without a valid session cookie. */
export class AdminAuth extends HttpApiMiddleware.Service<AdminAuth>()("portfolio/AdminAuth", {
  security: { session: adminSessionCookie },
  error: Unauthorized
}) {}

// ---------------------------------------------------------------------------
// Payloads
// ---------------------------------------------------------------------------

export const AdminDraft = Schema.Struct({ info: DraftInfo, content: SiteContent })
export type AdminDraft = typeof AdminDraft.Type

export const SaveDraftPayload = Schema.Struct({
  /** The revision the edit started from: a newer one on the server is a conflict. */
  revision: Schema.Int,
  content: SiteContent
})

// ---------------------------------------------------------------------------
// The API
// ---------------------------------------------------------------------------

export class AdminApi extends HttpApi.make("admin").add(
  HttpApiGroup.make("session").add(
    HttpApiEndpoint.post("login", "/api/admin/login", {
      payload: Schema.Struct({ password: Schema.String }),
      success: HttpApiSchema.NoContent,
      error: [WrongPassword, TooManyAttempts, LoginUnavailable]
    }),
    HttpApiEndpoint.post("logout", "/api/admin/logout", {
      success: HttpApiSchema.NoContent
    })
  ),
  HttpApiGroup.make("admin").add(
    HttpApiEndpoint.get("draft", "/api/admin/draft", {
      success: AdminDraft,
      error: StoreError
    }),
    /** The saved draft, prepared like a release for the public pages: the preview. */
    HttpApiEndpoint.get("preview", "/api/admin/preview", {
      success: PublishedContent,
      error: StoreError
    }),
    HttpApiEndpoint.put("saveDraft", "/api/admin/draft", {
      payload: SaveDraftPayload,
      success: DraftInfo,
      error: [RevisionConflict.pipe(HttpApiSchema.status(409)), StoreError]
    }),
    HttpApiEndpoint.post("publish", "/api/admin/publish", {
      payload: Schema.Struct({ note: Schema.NullOr(Schema.String) }),
      success: ReleaseInfo,
      error: StoreError
    }),
    HttpApiEndpoint.get("releases", "/api/admin/releases", {
      success: Schema.Array(ReleaseInfo),
      error: StoreError
    }),
    HttpApiEndpoint.post("restore", "/api/admin/releases/:id/restore", {
      params: { id: Schema.Int },
      success: DraftInfo,
      error: [ReleaseNotFound.pipe(HttpApiSchema.status(404)), StoreError]
    }),
    HttpApiEndpoint.get("media", "/api/admin/media", {
      success: Schema.Array(Media)
    }),
    HttpApiEndpoint.get("mediaUsage", "/api/admin/media/usage", {
      success: MediaUsage,
      error: StoreError
    }),
    HttpApiEndpoint.delete("deleteMedia", "/api/admin/media/:id", {
      params: { id: MediaId },
      success: HttpApiSchema.NoContent,
      error: [MediaInUse, StoreError]
    }),
    /** Stores a CV PDF; the draft then refers to it in `cv.files`. */
    HttpApiEndpoint.post("uploadCv", "/api/admin/cv", {
      payload: Schema.Uint8Array.pipe(HttpApiSchema.asUint8Array({ contentType: "application/pdf" })),
      success: Schema.Struct({ id: DocumentId }),
      error: DocumentRejected
    }),
    HttpApiEndpoint.post("upload", "/api/admin/media", {
      query: { name: Schema.String },
      payload: Schema.Uint8Array.pipe(HttpApiSchema.asUint8Array({ contentType: "application/octet-stream" })),
      success: Media,
      error: MediaRejected
    })
  ).middleware(AdminAuth)
) {}
