import { Effect, Layer, Redacted } from "effect"
import { HttpServer, HttpServerRequest } from "effect/http"
import { HttpApiBuilder } from "effect/http-api"
import { AdminApi, adminSessionCookie, MediaRejected } from "../domain/AdminApi.ts"
import { AdminAuthLive, AdminLogin, AdminSessions, clientOf, SESSION_DAYS } from "./AdminAuth.ts"
import { ContentStore } from "./ContentStore.ts"
import { MediaStore } from "./MediaStore.ts"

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
    return handlers
      .handle("draft", () => store.draft)
      .handle("saveDraft", ({ payload }) => store.saveDraft(payload.revision, payload.content))
      .handle("publish", ({ payload }) => store.publish(payload.note === "" ? null : payload.note))
      .handle("releases", () => store.releases)
      .handle("restore", ({ params }) => store.restore(params.id))
      .handle("media", () => Effect.orDie(media.list))
      .handle("upload", ({ payload, query }) =>
        media.put(payload, query.name).pipe(
          Effect.mapError(() => new MediaRejected({ reason: "This file isn't an image the server can read." }))
        ))
  })
)

/** The admin API routes. Needs `ContentStore`, `MediaStore`, `AdminLogin` and `AdminSessions`. */
export const AdminApiLive = HttpApiBuilder.layer(AdminApi).pipe(
  Layer.provide([SessionHandlers, AdminHandlers]),
  Layer.provide([AdminAuthLive, HttpServer.layerServices])
)

/** The services behind the admin API, on top of the database. */
export const AdminAuthServices = AdminLogin.layer.pipe(Layer.provideMerge(AdminSessions.layer))
