import { SqliteClient, SqliteMigrator } from "@effect/sql-sqlite-node"
import { Config, Effect, Layer } from "effect"
import { mkdirSync } from "node:fs"
import { dirname } from "node:path"
import { migrations } from "./migrations/index.ts"

/** SQLite at `filename` with every migration applied before the first query. */
export const layerDatabase = (filename: string) => {
  if (filename !== ":memory:") mkdirSync(dirname(filename), { recursive: true })
  const migrate = Layer.effectDiscard(SqliteMigrator.run({ loader: SqliteMigrator.fromRecord(migrations) }))
  return migrate.pipe(Layer.provideMerge(SqliteClient.layer({ filename })))
}

/** The database at `DATABASE_PATH`. Mount its directory as a volume in production. */
export const DatabaseLive = Layer.unwrap(
  Effect.map(
    Config.String("DATABASE_PATH").pipe(Config.withDefault("data/portfolio.db")),
    layerDatabase
  )
)
