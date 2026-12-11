import { Effect, Layer, Redacted } from "effect"
import { HttpServer, HttpServerRequest } from "effect/http"
import { HttpApiBuilder } from "effect/http-api"
import {
  AdminApi,
  adminSessionCookie,
  DocumentRejected,
  MediaInUse,
  MediaRejected,
  type MediaUsage
} from "../domain/AdminApi.ts"
import { AdminAuthLive, AdminLogin, AdminSessions, clientOf, SESSION_DAYS } from "./AdminAuth.ts"
import { ContentStore } from "./ContentStore.ts"
import { DocumentStore } from "./DocumentStore.ts"
import { MediaStore } from "./MediaStore.ts"
import { publishContent } from "./publishContent.ts"

/** Same-site only, never readable by scripts, sent to every path (pages and API). */
const cookieOptions = { sameSite: "strict", path: "/" } as const

const SessionHandlers = HttpApiBuilder.group(
  AdminApi,
  "session",
  Effect.fn(function*(handlers) {
    const login = yield* AdminLogin
    const sessions = yield* AdminSessions
    return handlers
      .handle("login", ({ payload }) =>
        Effect.gen(function*() {
          const request = yield* HttpServerRequest.HttpServerRequest
          const token = yield* login.signIn(payload.password, clientOf(request))
          yield* HttpApiBuilder.securitySetCookie(adminSessionCookie, token, {
            ...cookieOptions,
            maxAge: `${SESSION_DAYS} days`
          })
        }))
      .handle("logout", () =>
        Effect.gen(function*() {
          const token = yield* HttpApiBuilder.securityDecode(adminSessionCookie)
          if (Redacted.value(token) !== "") yield* sessions.revoke(token)
          yield* HttpApiBuilder.securitySetCookie(adminSessionCookie, "", { ...cookieOptions, maxAge: 0 })
        }))
  })
)

const AdminHandlers = HttpApiBuilder.group(
  AdminApi,
  "admin",
  Effect.fn(function*(handlers) {
    const store = yield* ContentStore
    const media = yield* MediaStore
    const documents = yield* DocumentStore
    return handlers
      .handle("draft", () => store.draft)
      .handle("preview", () =>
        Effect.gen(function*() {
          const { content } = yield* store.draft
          const sizes = (yield* Effect.orDie(media.list)).map((m) =>
            [m.id, { width: m.width, height: m.height }] as const
          )
          return publishContent(content, new Map(sizes))
        }))
      .handle("saveDraft", ({ payload }) => store.saveDraft(payload.revision, payload.content))
      .handle("publish", ({ payload }) => store.publish(payload.note === "" ? null : payload.note))
      .handle("releases", () => store.releases)
      .handle("restore", ({ params }) => store.restore(params.id))
      .handle("media", () => Effect.orDie(media.list))
      .handle("mediaUsage", () =>
        Effect.map(store.mediaUsage, (usage) => {
          const result: Record<string, MediaUsage[string]> = {}
          for (const id of usage.draft) result[id] = { inDraft: true, releases: [] }
          for (const [id, releases] of usage.releases) {
            result[id] = { inDraft: usage.draft.has(id), releases }
          }
          return result
        }))
      .handle("deleteMedia", ({ params }) =>
        Effect.gen(function*() {
          const usage = yield* store.mediaUsage
          const releases = usage.releases.get(params.id) ?? []
          if (usage.draft.has(params.id) || releases.length > 0) {
            return yield* new MediaInUse({ inDraft: usage.draft.has(params.id), releases })
          }
          yield* Effect.orDie(media.remove(params.id))
        }))
      .handle("uploadCv", ({ payload }) =>
        documents.put(payload).pipe(
          Effect.map((id) => ({ id })),
          Effect.mapError((error) => new DocumentRejected({ reason: error.reason }))
        ))
      .handle("upload", ({ payload, query }) =>
        media.put(payload, query.name).pipe(
          Effect.mapError(() => new MediaRejected({ reason: "This file isn't an image the server can read." }))
        ))
  })
)

/** The admin API routes. Needs `ContentStore`, `MediaStore`, `DocumentStore`, `AdminLogin` and `AdminSessions`. */
export const AdminApiLive = HttpApiBuilder.layer(AdminApi).pipe(
  Layer.provide([SessionHandlers, AdminHandlers]),
  Layer.provide([AdminAuthLive, HttpServer.layerServices])
)

/** The services behind the admin API, on top of the database. */
export const AdminAuthServices = AdminLogin.layer.pipe(Layer.provideMerge(AdminSessions.layer))
