import { Effect } from "effect"
import { SqlClient } from "effect/sql"

// Content is one JSON document (see src/domain/Content.ts). `draft` holds the
// admin's working copy (a single row); `releases` holds every published
// snapshot, newest last. `media` lists the images stored under MEDIA_DIR.
export default Effect.gen(function*() {
  const sql = yield* SqlClient.SqlClient
  yield* sql`
    CREATE TABLE draft (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      revision INTEGER NOT NULL,
      content TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `
  yield* sql`
    CREATE TABLE releases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      content TEXT NOT NULL,
      note TEXT,
      created_at TEXT NOT NULL
    )
  `
  yield* sql`
    CREATE TABLE media (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      width INTEGER NOT NULL,
      height INTEGER NOT NULL,
      bytes INTEGER NOT NULL,
      created_at TEXT NOT NULL
    )
  `
})
