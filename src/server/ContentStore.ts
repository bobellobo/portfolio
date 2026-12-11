import { Context, DateTime, Effect, Layer, Option, Ref, Schema } from "effect"
import { SqlClient } from "effect/sql"
import { emptySiteContent, referencedMedia, SiteContent } from "../domain/Content.ts"
import type { MediaId } from "../domain/Media.ts"
import { ContentStoreError, type DraftInfo, ReleaseInfo, ReleaseNotFound, RevisionConflict } from "../domain/Release.ts"

const ContentJson = Schema.fromJsonString(SiteContent)
const decodeContent = Schema.decodeUnknownEffect(ContentJson)
const encodeContent = Schema.encodeEffect(ContentJson)

export interface Draft {
  readonly info: DraftInfo
  readonly content: SiteContent
}

/** Which images the draft and each release use. Images in a release must stay, so it can be restored. */
export interface MediaUsage {
  readonly draft: ReadonlySet<MediaId>
  readonly releases: ReadonlyMap<MediaId, ReadonlyArray<number>>
}

export interface Release {
  readonly info: ReleaseInfo
  readonly content: SiteContent
}

/**
 * Draft and releases of the site content.
 *
 * The admin edits the draft; `publish` snapshots it as a new release, which
 * the public site serves. Releases are never modified, so `restore` (copy a
 * release back into the draft) plus `publish` is a rollback.
 */
export class ContentStore extends Context.Service<ContentStore, {
  readonly draft: Effect.Effect<Draft, ContentStoreError>
  /** Replaces the draft. Fails if it changed since `expectedRevision` was read. */
  saveDraft(
    expectedRevision: number,
    content: SiteContent
  ): Effect.Effect<DraftInfo, ContentStoreError | RevisionConflict>
  publish(note: string | null): Effect.Effect<ReleaseInfo, ContentStoreError>
  /** The latest release, cached in memory. `None` until the first publish. */
  readonly published: Effect.Effect<Option.Option<Release>, ContentStoreError>
  /** Every release, newest first. */
  readonly releases: Effect.Effect<ReadonlyArray<ReleaseInfo>, ContentStoreError>
  /** Copies a release into the draft. */
  restore(releaseId: number): Effect.Effect<DraftInfo, ContentStoreError | ReleaseNotFound>
  readonly mediaUsage: Effect.Effect<MediaUsage, ContentStoreError>
}>()("portfolio/ContentStore") {
  static readonly layer = Layer.effect(
    ContentStore,
    Effect.gen(function*() {
      const sql = yield* SqlClient.SqlClient
      const now = Effect.map(DateTime.now, DateTime.formatIso)

      const fail = (reason: string) => (cause: unknown) =>
        Effect.logError(reason, cause).pipe(Effect.andThen(Effect.fail(new ContentStoreError({ reason }))))

      interface DraftRow {
        readonly revision: number
        readonly content: string
        readonly updated_at: string
      }
      interface ReleaseRow {
        readonly id: number
        readonly content: string
        readonly note: string | null
        readonly created_at: string
      }

      const latestReleaseRow = Effect.map(
        sql<ReleaseRow>`SELECT id, content, note, created_at FROM releases ORDER BY id DESC LIMIT 1`,
        (rows) => Option.fromNullishOr(rows[0])
      )

      const toRelease = (row: ReleaseRow) =>
        Effect.map(decodeContent(row.content), (content): Release => ({
          info: { id: row.id, note: row.note, createdAt: row.created_at },
          content
        }))

      // Content stored under an older model can spell the same content
      // differently (a field added since, with its default, is missing from the
      // JSON). Compare both through the current model; a stored string is
      // re-encoded at most once.
      const canonicalCache = new Map<string, string>()
      const canonical = (json: string) => {
        const cached = canonicalCache.get(json)
        if (cached !== undefined) return Effect.succeed(cached)
        return decodeContent(json).pipe(
          Effect.flatMap(encodeContent),
          Effect.tap((encoded) =>
            Effect.sync(() => {
              if (canonicalCache.size > 8) canonicalCache.clear()
              canonicalCache.set(json, encoded)
            })
          ),
          // Content that doesn't decode is compared as stored.
          Effect.orElseSucceed(() => json)
        )
      }

      const draftInfo = Effect.fnUntraced(function*(draft: DraftRow | undefined, latest: Option.Option<ReleaseRow>) {
        const changed = Option.isNone(latest)
          ? draft !== undefined
          : draft !== undefined && draft.content !== latest.value.content &&
            (yield* canonical(draft.content)) !== (yield* canonical(latest.value.content))
        return {
          revision: draft?.revision ?? 0,
          updatedAt: draft?.updated_at ?? "",
          hasUnpublishedChanges: changed
        } satisfies DraftInfo
      })

      const readDraftRow = Effect.map(
        sql<DraftRow>`SELECT revision, content, updated_at FROM draft WHERE id = 1`,
        (rows) => rows[0]
      )

      const draft = Effect.gen(function*() {
        const row = yield* readDraftRow
        const latest = yield* latestReleaseRow
        const content = row === undefined ? emptySiteContent : yield* decodeContent(row.content)
        return { info: yield* draftInfo(row, latest), content }
      }).pipe(Effect.catch(fail("Could not read the draft")))

      const writeDraft = Effect.fnUntraced(function*(expectedRevision: number, encoded: string) {
        const row = yield* readDraftRow
        const actual = row?.revision ?? 0
        if (actual !== expectedRevision) {
          return yield* new RevisionConflict({ expected: expectedRevision, actual })
        }
        const updatedAt = yield* now
        const revision = actual + 1
        yield* sql`
          INSERT INTO draft (id, revision, content, updated_at)
          VALUES (1, ${revision}, ${encoded}, ${updatedAt})
          ON CONFLICT (id) DO UPDATE SET
            revision = excluded.revision,
            content = excluded.content,
            updated_at = excluded.updated_at
        `
        const latest = yield* latestReleaseRow
        return yield* draftInfo({ revision, content: encoded, updated_at: updatedAt }, latest)
      })

      const saveDraft = Effect.fn("ContentStore.saveDraft")(
        function*(expectedRevision: number, content: SiteContent) {
          const encoded = yield* encodeContent(content)
          return yield* sql.withTransaction(writeDraft(expectedRevision, encoded))
        },
        Effect.catchTags({
          SchemaError: fail("The draft does not match the content model"),
          SqlError: fail("Could not save the draft")
        })
      )

      // Cache of the latest release. Only this process writes releases.
      const cache = yield* Ref.make<Option.Option<Release> | undefined>(undefined)

      const published = Effect.gen(function*() {
        const cached = yield* Ref.get(cache)
        if (cached !== undefined) return cached
        const row = yield* latestReleaseRow
        const release = Option.isSome(row) ? Option.some(yield* toRelease(row.value)) : Option.none<Release>()
        yield* Ref.set(cache, release)
        return release
      }).pipe(Effect.catch(fail("Could not read the published content")))

      const publish = Effect.fn("ContentStore.publish")(
        function*(note: string | null) {
          const row = yield* readDraftRow
          const content = row?.content ?? (yield* encodeContent(emptySiteContent))
          // Never publish a draft the current model rejects.
          yield* decodeContent(content)
          const createdAt = yield* now
          const inserted = yield* sql<{ id: number }>`
            INSERT INTO releases (content, note, created_at)
            VALUES (${content}, ${note}, ${createdAt})
            RETURNING id
          `
          const info: ReleaseInfo = { id: inserted[0]!.id, note, createdAt }
          yield* Ref.set(cache, undefined)
          return info
        },
        Effect.catch(fail("Could not publish"))
      )

      const releases = Effect.map(
        sql<Omit<ReleaseRow, "content">>`SELECT id, note, created_at FROM releases ORDER BY id DESC`,
        (rows) => rows.map((row): ReleaseInfo => ({ id: row.id, note: row.note, createdAt: row.created_at }))
      ).pipe(Effect.catch(fail("Could not list releases")))

      const restore = Effect.fn("ContentStore.restore")(
        function*(releaseId: number) {
          const rows = yield* sql<{ content: string }>`SELECT content FROM releases WHERE id = ${releaseId}`
          const release = rows[0]
          if (release === undefined) return yield* new ReleaseNotFound({ id: releaseId })
          return yield* sql.withTransaction(Effect.gen(function*() {
            const row = yield* readDraftRow
            return yield* writeDraft(row?.revision ?? 0, release.content)
          }))
        },
        Effect.catchTags({
          SqlError: fail("Could not restore the release"),
          // Restore writes the revision it just read, so this can't happen.
          RevisionConflict: fail("The draft changed during restore")
        })
      )

      const mediaUsage = Effect.gen(function*() {
        const current = yield* draft
        const rows = yield* sql<{ id: number; content: string }>`SELECT id, content FROM releases ORDER BY id`
        const used = new Map<MediaId, Array<number>>()
        for (const row of rows) {
          for (const id of referencedMedia(yield* decodeContent(row.content))) {
            used.set(id, [...(used.get(id) ?? []), row.id])
          }
        }
        return { draft: referencedMedia(current.content), releases: used }
      }).pipe(Effect.catchTags({
        SqlError: fail("Could not read which images are used"),
        SchemaError: fail("A release no longer matches the content model")
      }))

      return ContentStore.of({ draft, saveDraft, publish, published, releases, restore, mediaUsage })
    })
  )
}
