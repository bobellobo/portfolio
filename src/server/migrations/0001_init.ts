import { Effect } from "effect"
import { SqlClient } from "effect/sql"

// Phase 0: settings only. Content tables (sections, projects, ...) with
// draft/published copies arrive with the content model.
export default Effect.gen(function*() {
  const sql = yield* SqlClient.SqlClient
  yield* sql`
    CREATE TABLE settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )
  `
  const site = {
    name: "Titouan Guedon",
    tagline: { en: "Full-stack Engineer", fr: "Développeur Full-stack" }
  }
  yield* sql`INSERT INTO settings ${sql.insert({ key: "site", value: JSON.stringify(site) })}`
})
