/**
 * Admin sign-in: one password, cookie sessions, and a limit on failed tries.
 *
 * The password is configured as an Argon2id hash in `ADMIN_PASSWORD_HASH`
 * (make one with `pnpm admin:hash`), so the server never holds it in clear.
 * A sign-in creates a random session token: the browser keeps it in an
 * `HttpOnly` cookie and the database keeps only its SHA-256.
 */
import { NodeCrypto } from "@effect/platform-node"
import { Clock, Config, Context, Effect, Layer, Option, Redacted, Ref } from "effect"
import { Kdf, Password } from "effect/crypto"
import { HttpServerRequest } from "effect/http"
import { SqlClient } from "effect/sql"
import { createHash, randomBytes } from "node:crypto"
import { AdminAuth, LoginUnavailable, TooManyAttempts, Unauthorized, WrongPassword } from "../domain/AdminApi.ts"

/** How long a sign-in lasts. */
export const SESSION_DAYS = 14
const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex")

// ---------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------

export class AdminSessions extends Context.Service<AdminSessions, {
  /** A new session. The token goes in the cookie and nowhere else. */
  readonly create: Effect.Effect<Redacted.Redacted<string>>
  isValid(token: Redacted.Redacted<string>): Effect.Effect<boolean>
  revoke(token: Redacted.Redacted<string>): Effect.Effect<void>
}>()("portfolio/AdminSessions") {
  static readonly layer = Layer.effect(
    AdminSessions,
    Effect.gen(function*() {
      const sql = yield* SqlClient.SqlClient

      const create = Effect.gen(function*() {
        const now = yield* Clock.currentTimeMillis
        const token = randomBytes(32).toString("base64url")
        yield* sql`DELETE FROM admin_sessions WHERE expires_at <= ${now}`
        yield* sql`INSERT INTO admin_sessions ${
          sql.insert({ token_hash: hashToken(token), created_at: now, expires_at: now + SESSION_MS })
        }`
        return Redacted.make(token)
      }).pipe(Effect.orDie, Effect.withSpan("AdminSessions.create"))

      const isValid = (token: Redacted.Redacted<string>) =>
        Effect.gen(function*() {
          const value = Redacted.value(token)
          if (value === "") return false
          const now = yield* Clock.currentTimeMillis
          const rows = yield* sql<{ n: number }>`
            SELECT 1 AS n FROM admin_sessions WHERE token_hash = ${hashToken(value)} AND expires_at > ${now}
          `
          return rows.length > 0
        }).pipe(Effect.orDie)

      const revoke = (token: Redacted.Redacted<string>) =>
        sql`DELETE FROM admin_sessions WHERE token_hash = ${hashToken(Redacted.value(token))}`.pipe(
          Effect.asVoid,
          Effect.orDie
        )

      return AdminSessions.of({ create, isValid, revoke })
    })
  )
}

// ---------------------------------------------------------------------------
// Failed attempts
// ---------------------------------------------------------------------------

const WINDOW_MS = 15 * 60 * 1000
/** Failed sign-ins allowed per client address in a window. */
export const MAX_FAILURES_PER_CLIENT = 5
/** Failed sign-ins allowed from all addresses together, so rotating addresses doesn't help. */
export const MAX_FAILURES_OVERALL = 30

interface Window {
  readonly attempts: number
  readonly resetAt: number
}

interface Attempts {
  readonly overall: Window
  readonly clients: ReadonlyMap<string, Window>
}

/**
 * Counts an attempt before the password is checked, so parallel requests
 * can't all slip under the limit. Returns the seconds to wait when over it.
 */
export const reserveAttempt = (
  state: Attempts,
  client: string,
  now: number
): readonly [Option.Option<number>, Attempts] => {
  const current = (window: Window | undefined): Window =>
    window === undefined || window.resetAt <= now ? { attempts: 0, resetAt: now + WINDOW_MS } : window
  const own = current(state.clients.get(client))
  const overall = current(state.overall)
  const blocked = own.attempts >= MAX_FAILURES_PER_CLIENT
    ? own
    : overall.attempts >= MAX_FAILURES_OVERALL
    ? overall
    : undefined
  if (blocked !== undefined) {
    return [Option.some(Math.ceil((blocked.resetAt - now) / 1000)), state]
  }
  const clients = new Map(state.clients)
  clients.set(client, { ...own, attempts: own.attempts + 1 })
  return [Option.none(), { overall: { ...overall, attempts: overall.attempts + 1 }, clients }]
}

/** A successful sign-in clears the client's count and gives back its overall slot. */
export const releaseAttempt = (state: Attempts, client: string): Attempts => {
  const clients = new Map(state.clients)
  clients.delete(client)
  return { overall: { ...state.overall, attempts: Math.max(0, state.overall.attempts - 1) }, clients }
}

export const noAttempts: Attempts = { overall: { attempts: 0, resetAt: 0 }, clients: new Map() }

// ---------------------------------------------------------------------------
// Sign-in
// ---------------------------------------------------------------------------

/** Argon2id with the recommended costs, from Node's crypto. */
export const PasswordLive = Password.layer({ algorithm: Kdf.argon2id() }).pipe(
  Layer.provide([NodeCrypto.layerKdf, NodeCrypto.layerSecureRandom])
)

export class AdminLogin extends Context.Service<AdminLogin, {
  /** Checks the password and opens a session. `client` identifies the caller for the attempt limit. */
  signIn(
    password: string,
    client: string
  ): Effect.Effect<Redacted.Redacted<string>, WrongPassword | TooManyAttempts | LoginUnavailable>
}>()("portfolio/AdminLogin") {
  static readonly layer = Layer.effect(
    AdminLogin,
    Effect.gen(function*() {
      const passwords = yield* Password.Password
      const sessions = yield* AdminSessions
      const configured = yield* Config.option(Config.Redacted("ADMIN_PASSWORD_HASH"))

      // A hash that doesn't parse is a deployment mistake: say so once, at startup.
      const hash = yield* Option.match(configured, {
        onNone: () =>
          Effect.logWarning("ADMIN_PASSWORD_HASH is not set: admin sign-in is disabled (see `pnpm admin:hash`)").pipe(
            Effect.as(Option.none<string>())
          ),
        onSome: (redacted) =>
          Password.decode(Redacted.value(redacted)).pipe(
            Effect.as(Option.some(Redacted.value(redacted))),
            Effect.catch(() =>
              Effect.logError("ADMIN_PASSWORD_HASH is not a valid Argon2id or PBKDF2 hash: admin sign-in is disabled")
                .pipe(Effect.as(Option.none<string>()))
            )
          )
      })

      const attempts = yield* Ref.make(noAttempts)

      const signIn = Effect.fn("AdminLogin.signIn")(function*(password: string, client: string) {
        if (Option.isNone(hash)) return yield* new LoginUnavailable()
        const now = yield* Clock.currentTimeMillis
        const wait = yield* Ref.modify(attempts, (state) => reserveAttempt(state, client, now))
        if (Option.isSome(wait)) return yield* new TooManyAttempts({ retryAfterSeconds: wait.value })
        const ok = yield* passwords.verify(password, hash.value).pipe(Effect.orDie)
        if (!ok) return yield* new WrongPassword()
        yield* Ref.update(attempts, (state) => releaseAttempt(state, client))
        return yield* sessions.create
      })

      return AdminLogin.of({ signIn })
    })
  ).pipe(Layer.provide(PasswordLive))
}

/**
 * Who is asking, for the attempt limit. Behind Caddy, `X-Forwarded-For` is
 * set by Caddy itself (it drops values from untrusted clients); its last
 * entry is the address Caddy saw.
 */
export const clientOf = (request: HttpServerRequest.HttpServerRequest): string => {
  const forwarded = request.headers["x-forwarded-for"]
  const last = forwarded?.split(",").at(-1)?.trim()
  if (last !== undefined && last !== "") return last
  return Option.getOrElse(request.remoteAddress, () => "local")
}

// ---------------------------------------------------------------------------
// Middleware
// ---------------------------------------------------------------------------

/** The `AdminAuth` middleware: a valid session cookie, or 401. */
export const AdminAuthLive = Layer.effect(
  AdminAuth,
  Effect.gen(function*() {
    const sessions = yield* AdminSessions
    return AdminAuth.of({
      session: Effect.fn(function*(httpEffect, { credential }) {
        if (!(yield* sessions.isValid(credential))) return yield* new Unauthorized()
        return yield* httpEffect
      })
    })
  })
)
