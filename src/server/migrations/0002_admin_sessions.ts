import { Effect } from "effect"
import { SqlClient } from "effect/sql"

// Admin sign-ins. The cookie holds a random token; only its SHA-256 is
// stored, so a leaked database can't be replayed as a session.
export default Effect.gen(function*() {
  const sql = yield* SqlClient.SqlClient
  yield* sql`
    CREATE TABLE admin_sessions (
      token_hash TEXT PRIMARY KEY,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    )
  `
})
