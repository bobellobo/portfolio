import { Unauthorized } from "#domain/AdminApi"
import { emptySiteContent, type SiteContent } from "#domain/Content"
import { RevisionConflict } from "#domain/Release"
import { AdminRoute } from "#routes"
import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { Story } from "effect/ui/testing"
import { AdminAppNoDeps, AdminMessage, type AdminModel, WaitBeforeHidingNotice, WaitBeforeSave } from "./AdminApp.ts"
import { DiscardDraft, LoadDraft, SaveDraft } from "./requests.ts"

const route = AdminRoute.Admin()
const content: SiteContent = { ...emptySiteContent, profile: { ...emptySiteContent.profile, name: "Ada" } }
const draft = { info: { revision: 3, updatedAt: "2026-12-11T10:00:00.000Z", hasUnpublishedChanges: false }, content }
const saved = (revision: number) => ({ revision, updatedAt: "2026-12-11T10:01:00.000Z", hasUnpublishedChanges: true })

const ready = (model: AdminModel) => {
  assert.strictEqual(model._tag, "Ready")
  return model as Extract<AdminModel, { readonly _tag: "Ready" }>
}

/** The admin after loading `draft`. */
const loaded = Effect.gen(function*() {
  const s = yield* Story.make(AdminAppNoDeps, { route })
  assert.strictEqual(s.model._tag, "Loading")
  s.resolve(LoadDraft, draft)
  return s
})

describe("AdminApp", () => {
  it.effect("asks for the password when there is no session", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(AdminAppNoDeps, { route })
      s.fail(LoadDraft, new Unauthorized())
      assert.strictEqual(s.model._tag, "SignedOut")
    }))

  it.effect("saves an edit once typing pauses, from the revision it started at", () =>
    Effect.gen(function*() {
      const s = yield* loaded
      const settings = { ...content.settings, footer: { en: "Hi", fr: "Salut" } }
      s.send(AdminMessage.EditedSettings({ settings }))
      assert.strictEqual(ready(s.model).edits, 1)
      s.resolve(WaitBeforeSave, undefined)
      assert.isTrue(ready(s.model).saving)
      assert.deepStrictEqual(s.pending[0]!.command.args, {
        revision: 3,
        content: { ...content, settings },
        edits: 1
      })
      s.resolve(SaveDraft, { info: saved(4), edits: 1 })
      const model = ready(s.model)
      assert.strictEqual(model.revision, 4)
      assert.strictEqual(model.savedEdits, 1)
      assert.isFalse(model.saving)
      assert.isTrue(model.hasUnpublishedChanges)
    }))

  it.effect("saves again when edits arrive during a save", () =>
    Effect.gen(function*() {
      const s = yield* loaded
      s.send(AdminMessage.EditedProfile({ profile: { ...content.profile, name: "A" } }))
      s.resolve(WaitBeforeSave, undefined)
      s.send(AdminMessage.EditedProfile({ profile: { ...content.profile, name: "Ad" } }))
      // That edit's save timer runs out while the first save is still going: nothing happens yet.
      s.resolve(WaitBeforeSave, undefined)
      s.resolve(SaveDraft, { info: saved(4), edits: 1 })
      // The second edit isn't saved: a new timer starts, then a save from revision 4.
      s.resolve(WaitBeforeSave, undefined)
      assert.deepStrictEqual(s.pending[0]!.command.args, {
        revision: 4,
        content: { ...content, profile: { ...content.profile, name: "Ad" } },
        edits: 2
      })
      s.resolve(SaveDraft, { info: saved(5), edits: 2 })
      assert.strictEqual(ready(s.model).savedEdits, 2)
    }))

  it.effect("doesn't save a draft the content model rejects, and says where", () =>
    Effect.gen(function*() {
      const s = yield* loaded
      s.send(AdminMessage.EditedSections({ sections: [{ _tag: "Hero", id: "Not A Slug", visible: true }] }))
      s.resolve(WaitBeforeSave, undefined)
      const model = ready(s.model)
      assert.isFalse(model.saving)
      assert.strictEqual(model.problems.length, 1)
      assert.strictEqual(model.problems[0]!.href, "/admin/sections")
      s.expectNone()
    }))

  it.effect("stops on a conflict until the user picks a side", () =>
    Effect.gen(function*() {
      const s = yield* loaded
      s.send(AdminMessage.EditedProfile({ profile: { ...content.profile, name: "Bo" } }))
      s.resolve(WaitBeforeSave, undefined)
      s.fail(SaveDraft, new RevisionConflict({ expected: 3, actual: 5 }))
      assert.isTrue(ready(s.model).conflict)
      // "Keep mine": read the latest revision, then save over it.
      s.send(AdminMessage.ClickedKeepMine())
      s.resolve(LoadDraft, { ...draft, info: { ...draft.info, revision: 5 } })
      assert.isFalse(ready(s.model).conflict)
      assert.strictEqual((s.pending[0]!.command.args as { readonly revision: number }).revision, 5)
      s.resolve(SaveDraft, { info: saved(6), edits: 1 })
    }))

  it.effect("keeps the edits when the session ends, and saves them after signing in", () =>
    Effect.gen(function*() {
      const s = yield* loaded
      s.send(AdminMessage.EditedProfile({ profile: { ...content.profile, name: "Cy" } }))
      s.resolve(WaitBeforeSave, undefined)
      s.fail(SaveDraft, new Unauthorized())
      assert.isTrue(ready(s.model).sessionExpired)
      assert.strictEqual(ready(s.model).content.profile.name, "Cy")
      s.send(AdminMessage.SignedIn())
      assert.isFalse(ready(s.model).sessionExpired)
      s.resolve(WaitBeforeSave, undefined)
      s.resolve(SaveDraft, { info: saved(4), edits: 1 })
      assert.strictEqual(ready(s.model).savedEdits, 1)
    }))

  it.effect("discards every change: the draft goes back to the live release", () =>
    Effect.gen(function*() {
      const s = yield* loaded
      s.send(AdminMessage.EditedProfile({ profile: { ...content.profile, name: "Discard me" } }))
      s.send(AdminMessage.ClickedDiscard())
      // The save timer is stopped, so the edit can't be written back after the discard.
      assert.deepStrictEqual(s.interrupted.map((command) => command.name), ["admin/WaitBeforeSave"])
      assert.isTrue(ready(s.model).discarding)
      s.resolve(DiscardDraft, { ...draft, info: { ...draft.info, revision: 7 } })
      const model = ready(s.model)
      assert.strictEqual(model.content.profile.name, "Ada")
      assert.strictEqual(model.revision, 7)
      assert.isFalse(model.discarding)
      assert.strictEqual(model.edits, model.savedEdits)
      assert.isFalse(model.hasUnpublishedChanges)
      assert.match(model.notice?.text ?? "", /discarded/)
      s.resolve(WaitBeforeHidingNotice, undefined)
      assert.isNull(ready(s.model).notice)
    }))
})
