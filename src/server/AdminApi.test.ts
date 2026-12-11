import { emptySiteContent } from "#domain/Content"
import { NodeCrypto, NodeServices } from "@effect/platform-node"
import { afterEach, assert, describe, it } from "@effect/vitest"
import { ConfigProvider, Effect, Layer, Option } from "effect"
import { Digest, Kdf, Password } from "effect/crypto"
import { HttpRouter } from "effect/http"
import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import sharp from "sharp"
import { AdminApiLive, AdminAuthServices } from "./AdminApiLive.ts"
import {
  MAX_FAILURES_OVERALL,
  MAX_FAILURES_PER_CLIENT,
  noAttempts,
  releaseAttempt,
  reserveAttempt
} from "./AdminAuth.ts"
import { ContentStore } from "./ContentStore.ts"
import { layerDatabase } from "./Database.ts"
import { DocumentRoutes, DocumentStore } from "./DocumentStore.ts"
import { MediaStore } from "./MediaStore.ts"

const PASSWORD = "correct horse battery staple"

// A cheap PBKDF2 hash keeps the tests fast; the server verifies whatever
// algorithm the stored hash names.
const testHash = await Effect.gen(function*() {
  const passwords = yield* Password.Password
  return yield* passwords.hash(PASSWORD)
}).pipe(
  Effect.provide(
    Password.layer({ algorithm: Kdf.pbkdf2({ hash: Digest.sha256, iterations: 1_000 }) }).pipe(
      Layer.provide([NodeCrypto.layerKdf, NodeCrypto.layerSecureRandom])
    )
  ),
  Effect.runPromise
)

const makeServer = (config: Record<string, string>) =>
  HttpRouter.toWebHandler(
    Layer.mergeAll(AdminApiLive, DocumentRoutes).pipe(
      Layer.provide([ContentStore.layer, MediaStore.layer, DocumentStore.layer, AdminAuthServices]),
      Layer.provide(layerDatabase(":memory:")),
      Layer.provide(NodeServices.layer),
      Layer.provide(ConfigProvider.layer(ConfigProvider.fromUnknown({
        MEDIA_DIR: mkdtempSync(join(tmpdir(), "portfolio-admin-")),
        ...config
      })))
    ),
    { disableLogger: true }
  )

let server: ReturnType<typeof makeServer> | undefined
afterEach(async () => {
  await server?.dispose()
  server = undefined
})

const start = (config: Record<string, string> = { ADMIN_PASSWORD_HASH: testHash }) => {
  server = makeServer(config)
  const call = (
    method: string,
    path: string,
    options: { body?: unknown; cookie?: string; ip?: string; bytes?: Uint8Array; type?: string } = {}
  ) =>
    server!.handler(
      new Request(`http://localhost${path}`, {
        method,
        headers: {
          "content-type": options.type ??
            (options.bytes === undefined ? "application/json" : "application/octet-stream"),
          "x-forwarded-for": options.ip ?? "203.0.113.1",
          ...(options.cookie === undefined ? {} : { cookie: options.cookie })
        },
        ...(options.bytes !== undefined
          ? { body: new Blob([options.bytes as Uint8Array<ArrayBuffer>]) }
          : options.body === undefined
          ? {}
          : { body: JSON.stringify(options.body) })
      })
    )
  const login = (password: string, ip?: string) =>
    call("POST", "/api/admin/login", { body: { password }, ...(ip === undefined ? {} : { ip }) })
  return { call, login }
}

/** `name=value` from a Set-Cookie header, for the next request. */
const cookieOf = (response: Response) => response.headers.get("set-cookie")?.split(";")[0] ?? ""

describe("admin API", () => {
  it("rejects requests without a session", async () => {
    const { call } = start()
    const response = await call("GET", "/api/admin/draft")
    assert.strictEqual(response.status, 401)
  })

  it("rejects a wrong password", async () => {
    const { login } = start()
    const response = await login("nope")
    assert.strictEqual(response.status, 401)
    assert.strictEqual((await response.json())._tag, "WrongPassword")
    assert.isNull(response.headers.get("set-cookie"))
  })

  it("signs in with a secure cookie that opens the admin endpoints", async () => {
    const { call, login } = start()
    const response = await login(PASSWORD)
    assert.strictEqual(response.status, 204)
    const setCookie = response.headers.get("set-cookie") ?? ""
    assert.match(setCookie, /^portfolio_admin=[\w-]{20,};/)
    assert.match(setCookie, /HttpOnly/)
    assert.match(setCookie, /Secure/)
    assert.match(setCookie, /SameSite=Strict/)
    assert.match(setCookie, /Path=\//)

    const draft = await call("GET", "/api/admin/draft", { cookie: cookieOf(response) })
    assert.strictEqual(draft.status, 200)
    const body = await draft.json()
    assert.strictEqual(body.info.revision, 0)
  })

  it("saves the draft, publishes and lists releases", async () => {
    const { call, login } = start()
    const cookie = cookieOf(await login(PASSWORD))
    const content = { ...emptySiteContent, profile: { ...emptySiteContent.profile, name: "Ada" } }

    const saved = await call("PUT", "/api/admin/draft", { cookie, body: { revision: 0, content } })
    assert.strictEqual(saved.status, 200)
    const info = await saved.json()
    assert.strictEqual(info.revision, 1)
    assert.isTrue(info.hasUnpublishedChanges)

    const conflict = await call("PUT", "/api/admin/draft", { cookie, body: { revision: 0, content } })
    assert.strictEqual(conflict.status, 409)
    assert.strictEqual((await conflict.json())._tag, "RevisionConflict")

    const invalid = await call("PUT", "/api/admin/draft", {
      cookie,
      body: { revision: 1, content: { ...content, sections: [{ _tag: "Hero", id: "Not A Slug", visible: true }] } }
    })
    assert.strictEqual(invalid.status, 400)

    const published = await call("POST", "/api/admin/publish", { cookie, body: { note: "First" } })
    assert.strictEqual(published.status, 200)
    assert.strictEqual((await published.json()).note, "First")

    const releases = await (await call("GET", "/api/admin/releases", { cookie })).json()
    assert.strictEqual(releases.length, 1)

    const restored = await call("POST", `/api/admin/releases/${releases[0].id}/restore`, { cookie })
    assert.strictEqual(restored.status, 200)
    const missing = await call("POST", "/api/admin/releases/99/restore", { cookie })
    assert.strictEqual(missing.status, 404)
  })

  it("signs out: the session stops working and the cookie is cleared", async () => {
    const { call, login } = start()
    const cookie = cookieOf(await login(PASSWORD))
    const response = await call("POST", "/api/admin/logout", { cookie })
    assert.strictEqual(response.status, 204)
    assert.match(response.headers.get("set-cookie") ?? "", /^portfolio_admin=;.*Max-Age=0/)
    assert.strictEqual((await call("GET", "/api/admin/draft", { cookie })).status, 401)
  })

  it("blocks a client after too many failed attempts, even with the right password", async () => {
    const { login } = start()
    for (let i = 0; i < MAX_FAILURES_PER_CLIENT; i++) {
      assert.strictEqual((await login("nope")).status, 401)
    }
    const blocked = await login(PASSWORD)
    assert.strictEqual(blocked.status, 429)
    assert.isAbove((await blocked.json()).retryAfterSeconds, 0)
    // Another address is unaffected.
    assert.strictEqual((await login(PASSWORD, "198.51.100.7")).status, 204)
  })

  it("deletes only images that neither the draft nor any release uses", async () => {
    const { call, login } = start()
    const cookie = cookieOf(await login(PASSWORD))
    const png = await sharp({ create: { width: 4, height: 4, channels: 3, background: "#f80" } }).png().toBuffer()
    const upload = async () =>
      (await (await call("POST", "/api/admin/media?name=a.png", { cookie, bytes: png })).json()).id
    const withPhoto = (photo: string | null) => ({
      ...emptySiteContent,
      profile: { ...emptySiteContent.profile, photo }
    })

    // Unused: deleted, and gone from the list.
    const unused = await upload()
    assert.strictEqual((await call("DELETE", `/api/admin/media/${unused}`, { cookie })).status, 204)
    assert.deepStrictEqual(await (await call("GET", "/api/admin/media", { cookie })).json(), [])

    // In the draft: refused.
    const id = await upload()
    await call("PUT", "/api/admin/draft", { cookie, body: { revision: 0, content: withPhoto(id) } })
    const inDraft = await call("DELETE", `/api/admin/media/${id}`, { cookie })
    assert.strictEqual(inDraft.status, 409)
    assert.deepStrictEqual(await inDraft.json(), { _tag: "MediaInUse", inDraft: true, releases: [] })

    // Only in a release: still refused, so the release stays restorable.
    await call("POST", "/api/admin/publish", { cookie, body: { note: null } })
    await call("PUT", "/api/admin/draft", { cookie, body: { revision: 1, content: withPhoto(null) } })
    const usage = await (await call("GET", "/api/admin/media/usage", { cookie })).json()
    assert.deepStrictEqual(usage, { [id]: { inDraft: false, releases: [1] } })
    const inRelease = await call("DELETE", `/api/admin/media/${id}`, { cookie })
    assert.strictEqual(inRelease.status, 409)
    assert.deepStrictEqual((await inRelease.json()).releases, [1])
  })

  it("stores CV PDFs and serves the published one per language", async () => {
    const { call, login } = start()
    const cookie = cookieOf(await login(PASSWORD))
    const upload = (text: string) =>
      call("POST", "/api/admin/cv", { cookie, bytes: new TextEncoder().encode(text), type: "application/pdf" })

    const rejected = await upload("not a pdf")
    assert.strictEqual(rejected.status, 422)
    assert.strictEqual((await rejected.json())._tag, "DocumentRejected")

    const { id } = await (await upload("%PDF-1.7 a tiny test file")).json()
    assert.match(id, /^[a-z0-9]{20}$/)
    const file = await call("GET", `/files/${id}.pdf`)
    assert.strictEqual(file.status, 200)
    assert.strictEqual(file.headers.get("content-type"), "application/pdf")

    // Not public until a release points to it.
    assert.strictEqual((await call("GET", "/cv/en")).status, 404)
    const content = {
      ...emptySiteContent,
      profile: { ...emptySiteContent.profile, name: "Ada Lovelace" },
      cv: { ...emptySiteContent.cv, files: { en: id, fr: null } }
    }
    await call("PUT", "/api/admin/draft", { cookie, body: { revision: 0, content } })
    await call("POST", "/api/admin/publish", { cookie, body: { note: null } })
    const cv = await call("GET", "/cv/en")
    assert.strictEqual(cv.status, 200)
    assert.match(cv.headers.get("content-disposition") ?? "", /filename="Ada-Lovelace-CV-EN\.pdf"/)
    assert.strictEqual(await cv.text(), "%PDF-1.7 a tiny test file")
    assert.strictEqual((await call("GET", "/cv/fr")).status, 404)
    assert.strictEqual((await call("GET", "/cv/de")).status, 404)
  })

  it("is unavailable when no password hash is configured", async () => {
    const { login } = start({})
    const response = await login(PASSWORD)
    assert.strictEqual(response.status, 503)
    assert.strictEqual((await response.json())._tag, "LoginUnavailable")
  })
})

describe("attempt limit", () => {
  it("counts attempts per client and overall, and resets after the window", () => {
    let state = noAttempts
    for (let i = 0; i < MAX_FAILURES_PER_CLIENT; i++) {
      const [wait, next] = reserveAttempt(state, "a", 0)
      assert.isTrue(Option.isNone(wait))
      state = next
    }
    assert.deepStrictEqual(reserveAttempt(state, "a", 60_000)[0], Option.some(840))
    // After the window, the client may try again.
    assert.isTrue(Option.isNone(reserveAttempt(state, "a", 15 * 60_000)[0]))
    // A success clears the client.
    assert.isTrue(Option.isNone(reserveAttempt(releaseAttempt(state, "a"), "a", 1)[0]))
  })

  it("blocks everyone once the overall limit is reached", () => {
    let state = noAttempts
    for (let i = 0; i < MAX_FAILURES_OVERALL; i++) {
      state = reserveAttempt(state, `client-${i}`, 0)[1]
    }
    assert.isTrue(Option.isSome(reserveAttempt(state, "fresh", 0)[0]))
  })
})
