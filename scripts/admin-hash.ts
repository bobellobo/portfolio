// Hashes the admin password for `ADMIN_PASSWORD_HASH`.
//
//   pnpm admin:hash                      asks twice, without echo
//   echo "secret" | pnpm admin:hash      reads one line from stdin
//
// Prints a line to paste into `.env` (dev: read by vite.config.ts) or into
// `deploy/.env` on the VPS. Keep the single quotes: the hash contains `$`.
import { NodeCrypto, NodeRuntime } from "@effect/platform-node"
import { Console, Effect, Layer, Schema } from "effect"
import { Kdf, Password } from "effect/crypto"

class HashError extends Schema.TaggedError<HashError>()("HashError", { message: Schema.String }) {}

/** Reads a line from the terminal without echoing it, or one line of piped input. */
const readSecret = (prompt: string) =>
  Effect.callback<string, HashError>((resume) => {
    const stdin = process.stdin
    stdin.setEncoding("utf8")
    if (!stdin.isTTY) {
      let data = ""
      stdin.on("data", (chunk: string) => (data += chunk))
      stdin.on("end", () => resume(Effect.succeed(data.split(/\r?\n/)[0] ?? "")))
      return
    }
    process.stdout.write(prompt)
    stdin.setRawMode(true)
    stdin.resume()
    let value = ""
    const finish = (result: Effect.Effect<string, HashError>) => {
      stdin.off("data", onData)
      stdin.setRawMode(false)
      stdin.pause()
      process.stdout.write("\n")
      resume(result)
    }
    const onData = (chunk: string) => {
      for (const char of chunk) {
        if (char === "\r" || char === "\n") return finish(Effect.succeed(value))
        if (char === "\u0003") return finish(Effect.fail(new HashError({ message: "Cancelled." })))
        if (char === "\u007f" || char === "\b") value = value.slice(0, -1)
        else value += char
      }
    }
    stdin.on("data", onData)
  })

const program = Effect.gen(function*() {
  const password = yield* readSecret("Admin password: ")
  if (process.stdin.isTTY) {
    const again = yield* readSecret("Again: ")
    if (again !== password) return yield* new HashError({ message: "The passwords don't match." })
  }
  if (password.length < 12) return yield* new HashError({ message: "Use at least 12 characters." })
  const hash = yield* Effect.flatMap(Password.Password, (passwords) => passwords.hash(password))
  yield* Console.log(`\nADMIN_PASSWORD_HASH='${hash}'`)
}).pipe(
  Effect.provide(
    Password.layer({ algorithm: Kdf.argon2id() }).pipe(
      Layer.provide([NodeCrypto.layerKdf, NodeCrypto.layerSecureRandom])
    )
  )
)

NodeRuntime.runMain(program)
