/**
 * The admin: sign-in, then every editor around one copy of the draft.
 *
 * Loaded on demand (`Component.lazy` in `App.ts`), so none of it ships with
 * the public site, and browser-only (`server: false`): the server renders the
 * placeholder and the browser signs in and loads the draft.
 *
 * Saving: every edit bumps `edits` and restarts a short timer; when it runs
 * out, the draft is checked against the content model and saved with the
 * revision it started from. `savedEdits` is the edit count the server has,
 * so "unsaved" is `edits > savedEdits` and edits made during a save trigger
 * another one. A newer revision on the server (another tab) is a conflict
 * the user resolves; an expired session asks for the password in place.
 */
import { Icon } from "#components/Icon"
import { buttonClasses, StatusDot } from "#components/primitives"
import { AdminDraft } from "#domain/AdminApi"
import { Cv, Editing as Draft, referencedMedia, Settings, type SiteContent } from "#domain/Content"
import { DraftInfo, ReleaseInfo } from "#domain/Release"
import { type AdminArea, AdminRoute, AppRoute, isPreviewRoute, type PreviewRoute } from "#routes"
import { Effect, Schema } from "effect"
import { Command, Component, Head, Mount, Router, UiSchema } from "effect/ui"
import { Html, HtmlSubscription } from "effect/ui/html"
import { CvEditor } from "./CvEditor.ts"
import {
  newExperience,
  newPage,
  newProject,
  newProjectCategory,
  newSection,
  newSkillGroup,
  type Problem,
  problemsOf,
  SectionKind
} from "./draft.ts"
import {
  CollectionList,
  ExperienceEditor,
  PageEditor,
  PageHeader,
  ProfileEditor,
  ProjectCategoriesEditor,
  ProjectEditor,
  SectionsEditor,
  SettingsEditor,
  SkillsEditor,
  titleOf
} from "./editors.ts"
import { iconButtonClass, inputClass, labelClass } from "./fields.ts"
import { LoginScreen } from "./LoginScreen.ts"
import { failureText } from "./MediaField.ts"
import { MediaLibrary } from "./MediaLibrary.ts"
import { PreviewBar, PreviewPane } from "./PreviewPane.ts"
import { formatDateTime, ReleasesPage } from "./ReleasesPage.ts"
import { AdminRequests, DiscardDraft, LoadDraft, Publish, SaveDraft, SignOut } from "./requests.ts"

// ---------------------------------------------------------------------------
// Model
// ---------------------------------------------------------------------------

const ProblemSchema = Schema.Struct({ where: Schema.String, message: Schema.String, href: Schema.String })

const PublishState = Schema.TaggedUnion({
  Closed: {},
  Open: { note: Schema.String, error: Schema.NullOr(Schema.String) },
  Publishing: { note: Schema.String }
})
type PublishState = typeof PublishState.Type

const Notice = Schema.Struct({ text: Schema.String, tone: Schema.Literals(["success", "danger"]) })

const Editing = Schema.Struct({
  /** Unchecked: it may be invalid while typing. `problemsOf` checks it before each save. */
  content: Draft.SiteContent,
  revision: Schema.Int,
  updatedAt: Schema.String,
  hasUnpublishedChanges: Schema.Boolean,
  /** Edits made in this tab. */
  edits: Schema.Int,
  /** How many of them the server has. */
  savedEdits: Schema.Int,
  saving: Schema.Boolean,
  saveError: Schema.NullOr(Schema.String),
  /** The server has a newer revision than the one these edits started from. */
  conflict: Schema.Boolean,
  /** Why the content model rejects the draft, found when saving. */
  problems: Schema.Array(ProblemSchema),
  sessionExpired: Schema.Boolean,
  /** Going back to the live release is in progress. */
  discarding: Schema.Boolean,
  publish: PublishState,
  notice: Schema.NullOr(Notice)
})
type Editing = typeof Editing.Type

export const AdminModel = UiSchema.TaggedEnum({
  Loading: {},
  SignedOut: {},
  Failed: { reason: Schema.String },
  Ready: Editing.fields
})
export type AdminModel = typeof AdminModel.Type

const ready = (draft: AdminDraft, edits = 0): AdminModel =>
  AdminModel.Ready({
    content: draft.content,
    revision: draft.info.revision,
    updatedAt: draft.info.updatedAt,
    hasUnpublishedChanges: draft.info.hasUnpublishedChanges,
    edits,
    savedEdits: edits,
    saving: false,
    saveError: null,
    conflict: false,
    problems: [],
    sessionExpired: false,
    discarding: false,
    publish: { _tag: "Closed" },
    notice: null
  })

const isDirty = (model: Editing) => model.edits > model.savedEdits

// ---------------------------------------------------------------------------
// Messages and Commands
// ---------------------------------------------------------------------------

export const AdminMessage = UiSchema.TaggedEnum({
  LoadedDraft: { draft: AdminDraft },
  FailedLoadDraft: { reason: Schema.String, signedOut: Schema.Boolean },
  SignedIn: {},
  ClickedSignOut: {},
  ClickedRetry: {},

  EditedSettings: { settings: Settings },
  EditedProfile: { profile: Draft.Profile },
  EditedSections: { sections: Schema.Array(Draft.Section) },
  AddedSection: { kind: SectionKind },
  EditedExperiences: { experiences: Schema.Array(Draft.Experience) },
  EditedExperience: { index: Schema.Int, experience: Draft.Experience },
  ClickedAddExperience: {},
  EditedProjects: { projects: Schema.Array(Draft.Project) },
  EditedProject: { index: Schema.Int, project: Draft.Project },
  ClickedAddProject: {},
  EditedProjectCategories: { projectCategories: Schema.Array(Draft.ProjectCategory) },
  EditedPages: { pages: Schema.Array(Draft.Page) },
  EditedPage: { index: Schema.Int, page: Draft.Page },
  ClickedAddPage: {},
  EditedSkillGroups: { skillGroups: Schema.Array(Draft.SkillGroup) },
  EditedCv: { cv: Cv },

  ElapsedSaveDelay: {},
  PressedSave: {},
  SucceededSave: { info: DraftInfo, edits: Schema.Int },
  FailedSave: { reason: Schema.String },
  ConflictedSave: {},
  ExpiredSession: {},
  ClickedReloadDraft: {},
  ClickedKeepMine: {},
  FetchedLatestRevision: { revision: Schema.Int },

  ClickedPublish: {},
  TypedPublishNote: { note: Schema.String },
  ClosedPublish: {},
  SubmittedPublish: {},
  SucceededPublish: { release: ReleaseInfo },
  FailedPublish: { reason: Schema.String },
  RestoredRelease: { draft: AdminDraft, id: Schema.Int },
  ClickedDiscard: {},
  SucceededDiscard: { draft: AdminDraft },
  FailedDiscard: { reason: Schema.String },

  ElapsedNotice: {},
  ClickedDismissNotice: {}
})
export type AdminMessage = typeof AdminMessage.Type

/** Restarted by every edit: the save happens once typing pauses. */
export const WaitBeforeSave = Command.make("admin/WaitBeforeSave", { mode: "switch" }, () => Effect.sleep("800 millis"))
export const WaitBeforeHidingNotice = Command.make(
  "admin/WaitBeforeHidingNotice",
  { mode: "switch" },
  () => Effect.sleep("6 seconds")
)

const loadDraft = LoadDraft.make().pipe(Command.match({
  onSuccess: (draft) => AdminMessage.LoadedDraft({ draft }),
  onFailure: (error) =>
    AdminMessage.FailedLoadDraft({ reason: failureText(error), signedOut: error._tag === "Unauthorized" })
}))

const scheduleSave = WaitBeforeSave.make().pipe(Command.map(() => AdminMessage.ElapsedSaveDelay()))

/**
 * Warns before closing or reloading the tab while edits aren't saved. Reads
 * the root's `data-dirty`, so it needs no args to stay current.
 */
const WarnBeforeLeaving = Mount.make("admin/WarnBeforeLeaving", {}, (node: HTMLElement) =>
  Effect.acquireRelease(
    Effect.sync(() => {
      const onBeforeUnload = (event: BeforeUnloadEvent) => {
        if (node.dataset["dirty"] === "true") event.preventDefault()
      }
      window.addEventListener("beforeunload", onBeforeUnload)
      return onBeforeUnload
    }),
    (listener) => Effect.sync(() => window.removeEventListener("beforeunload", listener))
  ).pipe(Effect.andThen(Effect.never)))

/**
 * Closes the admin's `<details data-popup>` popups the way a menu closes: on
 * a click outside it, on Escape, and after a click on one of its
 * `[data-popup-close]` buttons. Native `<details>` only closes from its summary.
 */
const DismissPopups = Mount.make("admin/DismissPopups", {}, (node: HTMLElement) =>
  Effect.acquireRelease(
    Effect.sync(() => {
      const open = () => node.querySelectorAll<HTMLDetailsElement>("details[data-popup][open]")
      const onClick = (event: MouseEvent) => {
        const target = event.target instanceof Element ? event.target : null
        for (const popup of open()) {
          const inside = target !== null && popup.contains(target)
          if (!inside || target?.closest("[data-popup-close]") !== null) popup.open = false
        }
      }
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key !== "Escape") return
        for (const popup of open()) popup.open = false
      }
      document.addEventListener("click", onClick)
      document.addEventListener("keydown", onKeyDown)
      return { onClick, onKeyDown }
    }),
    ({ onClick, onKeyDown }) =>
      Effect.sync(() => {
        document.removeEventListener("click", onClick)
        document.removeEventListener("keydown", onKeyDown)
      })
  ).pipe(Effect.andThen(Effect.never)))

// ---------------------------------------------------------------------------
// Navigation
// ---------------------------------------------------------------------------

const nav: ReadonlyArray<{ readonly area: AdminArea | null; readonly label: string; readonly icon: string }> = [
  { area: null, label: "Overview", icon: "layout-dashboard" },
  { area: "profile", label: "Profile", icon: "contact-round" },
  { area: "sections", label: "Sections", icon: "layers" },
  { area: "experiences", label: "Experience", icon: "briefcase" },
  { area: "projects", label: "Projects", icon: "folder-git-2" },
  { area: "skills", label: "Skills", icon: "sparkles" },
  { area: "pages", label: "Pages", icon: "file-text" },
  { area: "cv", label: "CV", icon: "printer" },
  { area: "media", label: "Media", icon: "image" },
  { area: "releases", label: "Releases", icon: "history" },
  { area: "settings", label: "Settings", icon: "settings" }
]

const areaOf = (route: AdminRoute): AdminArea | null =>
  route._tag === "AdminArea" || route._tag === "AdminItem" ? route.params.area : null

const hrefOf = (area: AdminArea | null) =>
  area === null ? AdminRoute.Admin.href() : AdminRoute.AdminArea.href({ params: { area } })

const itemHref = (area: "experiences" | "projects" | "pages", index: number) =>
  AdminRoute.AdminItem.href({ params: { area, index } })

const openItem = (area: "experiences" | "projects" | "pages", index: number) =>
  Router.push(AppRoute, { _tag: "AdminItem", params: { area, index }, search: {} }).pipe(Command.asNoop)

// ---------------------------------------------------------------------------
// The component
// ---------------------------------------------------------------------------

export const AdminAppNoDeps = Html.component({
  name: "AdminApp",
  props: Schema.Struct({ route: AdminRoute }),
  model: AdminModel,
  message: AdminMessage,
  // The draft can be large, and the session state is never worth bringing back.
  restore: false
}).make({
  init: ($) => $.set(AdminModel.Loading()).run(loadDraft),

  update: ($, message) => {
    const model = $.model
    if (message._tag === "LoadedDraft") {
      return model._tag === "Ready" && model.sessionExpired ? $.model : $.set(ready(message.draft))
    }
    if (message._tag === "FailedLoadDraft") {
      return $.set(message.signedOut ? AdminModel.SignedOut() : AdminModel.Failed({ reason: message.reason }))
    }
    if (message._tag === "ClickedRetry") return $.set(AdminModel.Loading()).run(loadDraft)
    if (message._tag === "SignedIn") {
      if (model._tag !== "Ready") return $.set(AdminModel.Loading()).run(loadDraft)
      const next = { ...model, sessionExpired: false }
      return isDirty(next) ? $.set(AdminModel.Ready(next)).run(scheduleSave) : $.set(AdminModel.Ready(next))
    }
    if (message._tag === "ClickedSignOut") return $.set(AdminModel.SignedOut()).run(SignOut.make())
    if (model._tag !== "Ready") return $.model

    const set = (patch: Partial<Editing>) => $.set(AdminModel.Ready({ ...model, ...patch }))

    /** Applies an edit and restarts the save timer. */
    const edit = (change: (content: SiteContent) => SiteContent) =>
      set({ content: change(model.content), edits: model.edits + 1, saveError: null }).run(scheduleSave)

    /** Saves now, if there is anything to save and nothing in the way. */
    const save = (current: Editing) => {
      const next = (patch: Partial<Editing>) => $.set(AdminModel.Ready({ ...current, ...patch }))
      if (current.saving || current.conflict || current.sessionExpired || !isDirty(current)) return next({})
      const problems = problemsOf(current.content)
      if (problems.length > 0) return next({ problems })
      return next({ problems: [], saving: true, saveError: null }).run(
        SaveDraft.make({ revision: current.revision, content: current.content, edits: current.edits }).pipe(
          Command.match({
            onSuccess: ({ info, edits }) => AdminMessage.SucceededSave({ info, edits }),
            onFailure: (error) =>
              error._tag === "RevisionConflict"
                ? AdminMessage.ConflictedSave()
                : error._tag === "Unauthorized"
                ? AdminMessage.ExpiredSession()
                : AdminMessage.FailedSave({ reason: error.reason })
          })
        )
      )
    }

    const notify = (patch: Partial<Editing>, notice: typeof Notice.Type) =>
      set({ ...patch, notice }).run(
        WaitBeforeHidingNotice.make().pipe(Command.map(() => AdminMessage.ElapsedNotice()))
      )

    return AdminMessage.match(message, {
      LoadedDraft: () => $.model,
      FailedLoadDraft: () => $.model,
      SignedIn: () => $.model,
      ClickedSignOut: () => $.model,
      ClickedRetry: () => $.model,

      EditedSettings: ({ settings }) => edit((c) => ({ ...c, settings })),
      EditedProfile: ({ profile }) => edit((c) => ({ ...c, profile })),
      EditedSections: ({ sections }) => edit((c) => ({ ...c, sections })),
      AddedSection: ({ kind }) => edit((c) => ({ ...c, sections: [...c.sections, newSection(c, kind)] })),
      EditedExperiences: ({ experiences }) => edit((c) => ({ ...c, experiences })),
      EditedExperience: ({ index, experience }) =>
        edit((c) => ({ ...c, experiences: c.experiences.map((e, i) => (i === index ? experience : e)) })),
      ClickedAddExperience: () => {
        const month = model.content.experiences[0]?.start ?? "2025-01"
        return edit((c) => ({ ...c, experiences: [newExperience(c, month), ...c.experiences] })).run(
          openItem("experiences", 0)
        )
      },
      EditedProjects: ({ projects }) => edit((c) => ({ ...c, projects })),
      EditedProject: ({ index, project }) =>
        edit((c) => ({ ...c, projects: c.projects.map((p, i) => (i === index ? project : p)) })),
      ClickedAddProject: () =>
        edit((c) => ({ ...c, projects: [newProject(c), ...c.projects] })).run(openItem("projects", 0)),
      EditedProjectCategories: ({ projectCategories }) => edit((c) => ({ ...c, projectCategories })),
      EditedPages: ({ pages }) => edit((c) => ({ ...c, pages })),
      EditedPage: ({ index, page }) => edit((c) => ({ ...c, pages: c.pages.map((p, i) => (i === index ? page : p)) })),
      ClickedAddPage: () => {
        const index = model.content.pages.length
        return edit((c) => ({ ...c, pages: [...c.pages, newPage(c)] })).run(openItem("pages", index))
      },
      EditedSkillGroups: ({ skillGroups }) => edit((c) => ({ ...c, skillGroups })),
      EditedCv: ({ cv }) => edit((c) => ({ ...c, cv })),

      ElapsedSaveDelay: () => save(model),
      PressedSave: () => save(model).run(Command.interrupt(WaitBeforeSave)),
      SucceededSave: ({ info, edits }) => {
        const next: Editing = {
          ...model,
          revision: info.revision,
          updatedAt: info.updatedAt,
          hasUnpublishedChanges: info.hasUnpublishedChanges,
          savedEdits: edits,
          saving: false
        }
        // Edits made while saving: their timer fired during the save, so save again.
        return isDirty(next) ? $.set(AdminModel.Ready(next)).run(scheduleSave) : $.set(AdminModel.Ready(next))
      },
      FailedSave: ({ reason }) => set({ saving: false, saveError: reason }),
      ConflictedSave: () => set({ saving: false, conflict: true }),
      ExpiredSession: () => set({ saving: false, sessionExpired: true }),
      ClickedReloadDraft: () => $.set(AdminModel.Loading()).run(loadDraft),
      // Read the server's revision, then save these edits over it.
      ClickedKeepMine: () =>
        $.run(
          LoadDraft.make().pipe(Command.match({
            onSuccess: (draft) => AdminMessage.FetchedLatestRevision({ revision: draft.info.revision }),
            onFailure: (error) => AdminMessage.FailedSave({ reason: failureText(error) })
          }))
        ),
      FetchedLatestRevision: ({ revision }) => save({ ...model, revision, conflict: false }),

      ClickedPublish: () => set({ publish: { _tag: "Open", note: "", error: null } }),
      TypedPublishNote: ({ note }) =>
        model.publish._tag === "Open" ? set({ publish: { ...model.publish, note } }) : $.model,
      ClosedPublish: () => model.publish._tag === "Publishing" ? $.model : set({ publish: { _tag: "Closed" } }),
      SubmittedPublish: () =>
        model.publish._tag !== "Open" || isDirty(model) || model.saving
          ? $.model
          : set({ publish: { _tag: "Publishing", note: model.publish.note } }).run(
            Publish.make({ note: model.publish.note }).pipe(Command.match({
              onSuccess: (release) => AdminMessage.SucceededPublish({ release }),
              onFailure: (error) => AdminMessage.FailedPublish({ reason: failureText(error) })
            }))
          ),
      SucceededPublish: ({ release }) =>
        notify({ publish: { _tag: "Closed" }, hasUnpublishedChanges: false }, {
          tone: "success",
          text: `Published release #${release.id}. The site is up to date.`
        }),
      FailedPublish: ({ reason }) =>
        set({
          publish: { _tag: "Open", note: model.publish._tag === "Publishing" ? model.publish.note : "", error: reason }
        }),
      RestoredRelease: ({ draft, id }) => {
        const next = ready(draft, model.edits)
        return next._tag === "Ready"
          ? $.set(AdminModel.Ready({ ...next, notice: { tone: "success", text: `Release #${id} is now the draft.` } }))
            .run(WaitBeforeHidingNotice.make().pipe(Command.map(() => AdminMessage.ElapsedNotice())))
          : $.model
      },

      // A pending save would write the discarded edits back: stop its timer.
      ClickedDiscard: () =>
        model.saving || model.discarding ? $.model : set({ discarding: true }).run(
          Command.interrupt(WaitBeforeSave),
          DiscardDraft.make().pipe(Command.match({
            onSuccess: (draft) => AdminMessage.SucceededDiscard({ draft }),
            onFailure: (error) => AdminMessage.FailedDiscard({ reason: failureText(error) })
          }))
        ),
      SucceededDiscard: ({ draft }) => {
        const next = ready(draft, model.edits)
        return next._tag === "Ready"
          ? $.set(AdminModel.Ready({
            ...next,
            notice: { tone: "success", text: "Changes discarded: the draft matches the live site again." }
          })).run(WaitBeforeHidingNotice.make().pipe(Command.map(() => AdminMessage.ElapsedNotice())))
          : $.model
      },
      FailedDiscard: ({ reason }) =>
        notify({ discarding: false }, { tone: "danger", text: `Couldn't discard: ${reason}` }),

      ElapsedNotice: () => set({ notice: null }),
      ClickedDismissNotice: () => set({ notice: null })
    })
  },

  subscriptions: ({ model }) =>
    model._tag === "Ready"
      ? [HtmlSubscription.shortcuts([{ key: "s", mod: true, message: AdminMessage.PressedSave(), whileTyping: true }])]
      : [],

  head: ({ props }) => {
    const area = areaOf(props.route)
    const label = nav.find((item) => item.area === area)?.label ?? "Admin"
    if (isPreviewRoute(props.route)) return [Head.title("Preview · Admin")]
    return [Head.title(area === null ? "Admin" : `${label} · Admin`)]
  },

  view: (h, model) =>
    AdminModel.match(model, {
      Loading: () => AdminLoading(h),
      SignedOut: () =>
        LoginScreen(h, {
          key: "login",
          props: { expired: false },
          onEmit: { SignedIn: () => AdminMessage.SignedIn() }
        }),
      Failed: ({ reason }) =>
        h.div.class("flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center").children(
          Icon(h, "circle-alert", "size-6 text-danger"),
          h.p.class("max-w-sm text-sm text-muted").children(reason),
          h.button
            .attr("type", "button")
            .class(buttonClasses("secondary"))
            .on("click", AdminMessage.ClickedRetry())
            .children("Try again")
        ),
      Ready: (editing) => {
        const route = h.props.route
        return isPreviewRoute(route) ? Preview(h, editing, route) : Layout(h, editing, route)
      }
    })
})

export const AdminApp = AdminAppNoDeps.pipe(Component.provide(AdminRequests, { server: false }))

/** What shows while the admin's code or the draft loads, and on the server. */
export const AdminLoading = <M>(h: Html.H<M>) =>
  h.div
    .class("flex min-h-dvh items-center justify-center gap-2 font-mono text-sm text-subtle")
    .children(Icon(h, "loader-circle", "size-4 animate-spin"), "Loading the admin…")

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

type H = Html.H<AdminMessage>

const Layout = (h: H, model: Editing, route: Exclude<AdminRoute, PreviewRoute>) => {
  const area = areaOf(route)
  return h.div
    .attr("data-dirty", isDirty(model) ? "true" : "false")
    .onMount(WarnBeforeLeaving({}))
    .class("flex min-h-dvh flex-col bg-bg md:flex-row")
    .children(
      Sidebar(h, area),
      // Holds every popup: the problems list and the pages' confirmations.
      h.div.onMount(DismissPopups({})).class("flex min-w-0 flex-1 flex-col").children(
        TopBar(h, model, route),
        model.conflict ? ConflictBanner(h) : null,
        h.main
          .attr("id", "main")
          // The CV shows an A4 page beside its controls: it needs the width.
          .class(`mx-auto w-full flex-1 px-4 py-8 sm:px-8 ${area === "cv" ? "max-w-[96rem]" : "max-w-4xl"}`)
          .children(AreaView(h, model, route))
      ),
      model.publish._tag === "Closed" ? null : PublishDialog(h, model, model.publish),
      model.sessionExpired
        ? h.div.class("fixed inset-0 z-50 bg-bg/90 backdrop-blur-sm").children(
          LoginScreen(h, {
            key: "relogin",
            props: { expired: true },
            onEmit: { SignedIn: () => AdminMessage.SignedIn() }
          })
        )
        : null,
      model.notice === null ? null : NoticeToast(h, model.notice)
    )
}

const Sidebar = (h: H, area: AdminArea | null) =>
  h.aside
    .class(
      "flex shrink-0 flex-col gap-1 border-b border-border bg-surface md:sticky md:top-0 md:h-dvh md:w-56 md:border-r md:border-b-0"
    )
    .children(
      h.div.class("flex items-baseline gap-2 px-4 py-4").children(
        h.span.class("headline text-base text-fg").children("Admin"),
        h.span.attr("aria-hidden", "true").class("size-1.5 self-center rounded-full bg-accent")
      ),
      h.nav
        .attr("aria-label", "Admin")
        .class("flex gap-1 overflow-x-auto px-2 pb-2 md:flex-1 md:flex-col md:overflow-visible md:pb-0")
        .children(nav.map((item) => {
          const active = item.area === area
          return h.a
            .key(item.area ?? "overview")
            .attr("href", hrefOf(item.area))
            .attr("aria-current", active ? "page" : undefined)
            .class(
              `flex shrink-0 items-center gap-2.5 rounded-control px-3 py-1.5 text-sm transition ${
                active ? "bg-raised text-fg" : "text-muted hover:bg-raised/60 hover:text-fg"
              }`
            )
            .children(Icon(h, item.icon, `size-4 ${active ? "text-fg" : ""}`), item.label)
        })),
      h.div.class("hidden flex-col gap-1 border-t border-border p-2 md:flex").children(
        h.a
          .attr("href", "/en")
          .attr("target", "_blank")
          .attr("rel", "noopener")
          .class(
            "flex items-center gap-2.5 rounded-control px-3 py-1.5 text-sm text-muted hover:bg-raised/60 hover:text-fg"
          )
          .children(Icon(h, "external-link"), "View site"),
        h.button
          .attr("type", "button")
          .class(
            "flex items-center gap-2.5 rounded-control px-3 py-1.5 text-left text-sm text-muted hover:bg-raised/60 hover:text-fg"
          )
          .on("click", AdminMessage.ClickedSignOut())
          .children(Icon(h, "log-out"), "Sign out")
      )
    )

const SaveStatus = (h: H, model: Editing) => {
  const pill = (tone: string, icon: string, text: string, spin = false) =>
    h.span
      .attr("role", "status")
      .class(`inline-flex items-center gap-1.5 font-mono text-xs ${tone}`)
      .children(Icon(h, icon, `size-3.5 ${spin ? "animate-spin" : ""}`), text)
  if (model.sessionExpired) return pill("text-danger", "lock", "Signed out")
  if (model.conflict) return pill("text-danger", "circle-alert", "Conflict")
  if (model.problems.length > 0) {
    return h.details.attr("data-popup", "").class("relative").children(
      h.summary
        .class(
          "inline-flex cursor-pointer list-none items-center gap-1.5 font-mono text-xs text-warning [&::-webkit-details-marker]:hidden"
        )
        .children(
          Icon(h, "circle-alert", "size-3.5"),
          `Not saved: ${model.problems.length} problem${model.problems.length === 1 ? "" : "s"}`
        ),
      ProblemList(h, model.problems)
    )
  }
  if (model.saving) return pill("text-muted", "loader-circle", "Saving…", true)
  if (model.saveError !== null) {
    return h.span.class("inline-flex items-center gap-2").children(
      pill("text-danger", "circle-alert", "Not saved"),
      h.span.class("hidden text-xs text-subtle lg:inline").children(model.saveError),
      h.button
        .attr("type", "button")
        .class("text-xs text-accent hover:underline")
        .on("click", AdminMessage.PressedSave())
        .children("Retry")
    )
  }
  if (isDirty(model)) return pill("text-muted", "pencil", "Editing…")
  return h.span
    .attr("role", "status")
    .attr("title", model.updatedAt === "" ? "" : `Saved ${formatDateTime(model.updatedAt)}`)
    .class("inline-flex items-center gap-1.5 font-mono text-xs text-subtle")
    .children(Icon(h, "check", "size-3.5 text-success"), "Saved")
}

const ProblemList = (h: H, problems: ReadonlyArray<Problem>) =>
  h.ul
    .class(
      "absolute top-full left-0 z-30 mt-2 flex w-80 flex-col gap-2 rounded-control border border-fg bg-bg p-3"
    )
    .children(
      problems.slice(0, 12).map((problem, i) =>
        h.li.key(String(i)).children(
          h.a.attr("href", problem.href).attr("data-popup-close", "").class("group flex flex-col").children(
            h.span.class("text-xs text-fg group-hover:text-accent").children(problem.where),
            h.span.class("text-xs text-subtle").children(problem.message)
          )
        )
      )
    )

/** The preview of what's being edited: the project or page open, else the home page. */
const previewHref = (model: Editing, route: AdminRoute): string => {
  if (route._tag === "AdminItem") {
    const { area, index } = route.params
    const slug = area === "projects"
      ? model.content.projects[index]?.slug
      : area === "pages"
      ? model.content.pages[index]?.slug
      : undefined
    if (slug !== undefined && slug !== "") {
      return area === "projects"
        ? AppRoute.PreviewProject.href({ params: { locale: "en", slug } })
        : AppRoute.PreviewPage.href({ params: { locale: "en", slug } })
    }
  }
  return AppRoute.PreviewHome.href({ params: { locale: "en" } })
}

const TopBar = (h: H, model: Editing, route: AdminRoute) => {
  const dirty = isDirty(model) || model.saving
  const canPublish = model.hasUnpublishedChanges && !dirty && model.problems.length === 0 && !model.conflict
  return h.header
    .class(
      "sticky top-0 z-20 flex items-center gap-3 border-b border-border bg-bg/80 px-4 py-2.5 backdrop-blur-md sm:px-8"
    )
    .children(
      SaveStatus(h, model),
      h.div.class("ml-auto flex items-center gap-3").children(
        h.a
          .attr("href", previewHref(model, route))
          .attr("title", "See the saved draft as the site will show it")
          .class(buttonClasses("ghost"))
          .children(Icon(h, "eye"), h.span.class("hidden sm:inline").children("Preview")),
        model.hasUnpublishedChanges
          ? h.span.class("hidden items-center gap-2 text-xs text-muted sm:inline-flex").children(
            StatusDot(h, "warning"),
            "Unpublished changes"
          )
          : h.span.class("hidden items-center gap-2 text-xs text-subtle sm:inline-flex").children(
            StatusDot(h, "success"),
            "Live"
          ),
        model.hasUnpublishedChanges || isDirty(model) ? DiscardButton(h, model) : null,
        h.button
          .attr("type", "button")
          .attr(
            "title",
            canPublish
              ? "Publish the draft"
              : model.hasUnpublishedChanges
              ? "Wait for the draft to save"
              : "Nothing new to publish"
          )
          .class(buttonClasses("primary"))
          .disabled(!canPublish)
          .on("click", AdminMessage.ClickedPublish())
          .children(Icon(h, "rocket"), "Publish")
      )
    )
}

/** Back to the live release, behind a confirmation. */
const DiscardButton = (h: H, model: Editing) =>
  h.details.attr("data-popup", "").class("relative").children(
    h.summary
      .class(
        `${buttonClasses("ghost")} list-none [&::-webkit-details-marker]:hidden ${
          model.discarding || model.saving ? "pointer-events-none opacity-50" : ""
        }`
      )
      .attr("title", model.saving ? "Wait for the draft to save" : "Throw away every change since the last publish")
      .children(
        Icon(h, model.discarding ? "loader-circle" : "history", `size-4 ${model.discarding ? "animate-spin" : ""}`),
        h.span.class("hidden sm:inline").children(model.discarding ? "Discarding…" : "Discard")
      ),
    h.div
      .class(
        "absolute top-full right-0 z-30 mt-2 flex w-72 flex-col gap-2 rounded-control border border-fg bg-bg p-3"
      )
      .children(
        h.p.class("text-sm text-fg").children("Discard all changes?"),
        h.p.class("text-xs text-muted").children(
          "The draft goes back to what the site shows now. Changes since the last publish are lost: they're in no release."
        ),
        h.button
          .attr("type", "button")
          .attr("data-popup-close", "")
          .class("self-end rounded-md bg-danger px-2.5 py-1 text-xs font-medium text-bg hover:brightness-110")
          .disabled(model.discarding || model.saving)
          .on("click", AdminMessage.ClickedDiscard())
          .children("Discard changes")
      )
  )

const ConflictBanner = (h: H) =>
  h.div
    .attr("role", "alert")
    .class("flex flex-wrap items-center gap-3 border-b border-danger/30 bg-danger/10 px-4 py-3 text-sm sm:px-8")
    .children(
      Icon(h, "circle-alert", "size-4 text-danger"),
      h.span.class("flex-1 text-fg").children(
        "The draft was saved from somewhere else (another tab?) since this page loaded."
      ),
      h.button
        .attr("type", "button")
        .class(buttonClasses("secondary"))
        .on("click", AdminMessage.ClickedReloadDraft())
        .children("Load theirs (drop mine)"),
      h.button
        .attr("type", "button")
        .class(buttonClasses("primary"))
        .on("click", AdminMessage.ClickedKeepMine())
        .children("Keep mine")
    )

const PublishDialog = (h: H, model: Editing, publish: Exclude<PublishState, { readonly _tag: "Closed" }>) =>
  h.dialog
    .attr("aria-label", "Publish")
    .class(
      "m-auto w-[min(28rem,calc(100vw-2rem))] border border-fg bg-bg p-0 text-fg backdrop:bg-bg/70"
    )
    .modal(true)
    .on("cancel", AdminMessage.ClosedPublish())
    .children(
      h.form
        .class("flex flex-col gap-4 p-5")
        .on("submit", AdminMessage.SubmittedPublish())
        .children(
          h.div.class("flex items-start gap-3").children(
            h.div.class("flex flex-1 flex-col gap-1").children(
              h.h2.class("text-base font-semibold").children("Publish the draft"),
              h.p.class("text-sm text-muted").children(
                "The site switches to the draft at once. Earlier releases stay available to restore."
              )
            ),
            h.button
              .attr("type", "button")
              .attr("aria-label", "Close")
              .class(iconButtonClass)
              .on("click", AdminMessage.ClosedPublish())
              .children(Icon(h, "x"))
          ),
          h.label.class("flex flex-col gap-1.5").children(
            h.span.class(labelClass).children("Note (optional)"),
            h.input
              .attr("type", "text")
              .attr("autofocus", "")
              .attr("placeholder", "What changed?")
              .class(inputClass)
              .disabled(publish._tag === "Publishing")
              .value(publish.note)
              .on("input", ({ value }) => AdminMessage.TypedPublishNote({ note: value }))
          ),
          publish._tag === "Open" && publish.error !== null
            ? h.p.attr("role", "alert").class("text-sm text-danger").children(publish.error)
            : null,
          h.div.class("flex justify-end gap-2").children(
            h.button
              .attr("type", "button")
              .class(buttonClasses("ghost"))
              .on("click", AdminMessage.ClosedPublish())
              .children("Cancel"),
            h.button
              .attr("type", "submit")
              .class(buttonClasses("primary"))
              .disabled(publish._tag === "Publishing" || isDirty(model) || model.saving)
              .children(
                Icon(
                  h,
                  publish._tag === "Publishing" ? "loader-circle" : "rocket",
                  `size-4 ${publish._tag === "Publishing" ? "animate-spin" : ""}`
                ),
                publish._tag === "Publishing" ? "Publishing…" : "Publish"
              )
          )
        )
    )

const NoticeToast = (h: H, notice: typeof Notice.Type) =>
  h.div
    .attr("role", "status")
    .class(
      `enter fixed right-4 bottom-4 z-40 flex max-w-sm items-center gap-3 rounded-control border bg-surface px-4 py-3 text-sm ${
        notice.tone === "success" ? "border-success/30" : "border-danger/30"
      }`
    )
    .children(
      Icon(
        h,
        notice.tone === "success" ? "check" : "circle-alert",
        `size-4 ${notice.tone === "success" ? "text-success" : "text-danger"}`
      ),
      h.span.class("flex-1 text-fg").children(notice.text),
      h.button
        .attr("type", "button")
        .attr("aria-label", "Dismiss")
        .class(iconButtonClass)
        .on("click", AdminMessage.ClickedDismissNotice())
        .children(Icon(h, "x"))
    )

// ---------------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------------

const Missing = (h: H, back: string, label: string) =>
  h.div.class("flex flex-col items-start gap-3").children(
    h.p.class("text-sm text-muted").children("This item doesn't exist (any more)."),
    h.a.attr("href", back).class("text-sm text-accent hover:underline").children(label)
  )

/** The saved draft as the site, full width, under a bar back to the admin. */
const Preview = (h: H, model: Editing, route: PreviewRoute) =>
  h.div.children(
    PreviewBar(h, { route, back: AdminRoute.Admin.href(), dirty: isDirty(model) || model.saving }),
    // A new revision mounts a new pane, which fetches the new draft.
    PreviewPane(h, { key: `preview-${model.revision}`, props: { route } })
  )

const AreaView = (h: H, model: Editing, route: Exclude<AdminRoute, PreviewRoute>) => {
  const { content } = model
  if (route._tag === "Admin") return Overview(h, model)
  if (route._tag === "AdminItem") {
    const { area, index } = route.params
    const back = hrefOf(area)
    const key = `${area}-${index}`
    switch (area) {
      case "experiences": {
        const experience = content.experiences[index]
        return experience === undefined ? Missing(h, back, "All experience") : ExperienceEditor(h, experience, {
          key,
          back,
          onChange: (experience) => AdminMessage.EditedExperience({ index, experience })
        })
      }
      case "projects": {
        const project = content.projects[index]
        return project === undefined ? Missing(h, back, "All projects") : ProjectEditor(h, project, {
          key,
          back,
          categories: content.projectCategories,
          onChange: (project) => AdminMessage.EditedProject({ index, project })
        })
      }
      case "pages": {
        const page = content.pages[index]
        return page === undefined ? Missing(h, back, "All pages") : PageEditor(h, page, {
          key,
          back,
          onChange: (page) => AdminMessage.EditedPage({ index, page })
        })
      }
    }
  }
  switch (route.params.area) {
    case "profile":
      return ProfileEditor(h, content.profile, (profile) => AdminMessage.EditedProfile({ profile }))
    case "settings":
      return SettingsEditor(h, content.settings, (settings) => AdminMessage.EditedSettings({ settings }))
    case "sections":
      return SectionsEditor(h, content.sections, {
        onChange: (sections) => AdminMessage.EditedSections({ sections }),
        onAdd: (kind) => AdminMessage.AddedSection({ kind })
      })
    case "experiences":
      return CollectionList(h, {
        title: "Experience",
        description: "Positions, newest first. Each one is a branch on the git graph.",
        items: content.experiences,
        onChange: (experiences) => AdminMessage.EditedExperiences({ experiences }),
        onAdd: AdminMessage.ClickedAddExperience(),
        addLabel: "New experience",
        hrefOf: (index) => itemHref("experiences", index),
        titleOf: (e) => titleOf(e.role, "New experience"),
        metaOf: (e) => `${e.company || "—"} · ${e.start} → ${e.end ?? "now"}`,
        icon: () => "briefcase",
        badges: (e) => e.end === null ? ["current"] : []
      })
    case "projects": {
      return h.div.class("flex flex-col gap-6").children(
        CollectionList(h, {
          title: "Projects",
          description: "In the order of the projects grid. Featured projects get a larger tile.",
          items: content.projects,
          onChange: (projects) => AdminMessage.EditedProjects({ projects }),
          onAdd: AdminMessage.ClickedAddProject(),
          addLabel: "New project",
          hrefOf: (index) => itemHref("projects", index),
          titleOf: (p) => titleOf(p.title, "New project"),
          metaOf: (p) =>
            [
              `/projects/${p.slug}`,
              ...content.projectCategories
                .filter((c) => p.categories.includes(c.id))
                .map((c) => titleOf(c.title, c.id))
            ].join(" · "),
          icon: (p) => p.icon,
          badges: (p) => [...(p.featured ? ["featured"] : []), ...(p.cover === null ? ["no cover"] : [])]
        }),
        ProjectCategoriesEditor(h, content.projectCategories, {
          onChange: (projectCategories) => AdminMessage.EditedProjectCategories({ projectCategories }),
          create: () => newProjectCategory(content)
        })
      )
    }
    case "pages":
      return CollectionList(h, {
        title: "Pages",
        description: "Free-form Markdown pages at /<language>/<url>.",
        items: content.pages,
        onChange: (pages) => AdminMessage.EditedPages({ pages }),
        onAdd: AdminMessage.ClickedAddPage(),
        addLabel: "New page",
        hrefOf: (index) => itemHref("pages", index),
        titleOf: (p) => titleOf(p.title, "New page"),
        metaOf: (p) => `/${p.slug}`,
        icon: () => "file-text",
        badges: (p) => p.listed ? ["listed"] : []
      })
    case "skills":
      return SkillsEditor(h, content.skillGroups, {
        onChange: (skillGroups) => AdminMessage.EditedSkillGroups({ skillGroups }),
        create: () => newSkillGroup(content)
      })
    case "cv":
      return CvEditor(h, {
        key: "cv",
        props: { content },
        onEmit: { Changed: ({ cv }) => AdminMessage.EditedCv({ cv }) }
      })
    case "media":
      return MediaLibrary(h, { key: "media", props: { used: [...referencedMedia(content)] } })
    case "releases":
      return ReleasesPage(h, {
        key: "releases",
        props: { hasUnpublishedChanges: model.hasUnpublishedChanges },
        onEmit: { Restored: ({ draft, id }) => AdminMessage.RestoredRelease({ draft, id }) }
      })
  }
}

const Overview = (h: H, model: Editing) => {
  const { content } = model
  const card = (area: AdminArea, label: string, icon: string, detail: string) =>
    h.a
      .key(area)
      .attr("href", hrefOf(area))
      .class(
        "group flex items-center gap-3 rounded-tile border border-border bg-surface p-4 transition hover:border-fg"
      )
      .children(
        h.span
          .class(
            "inline-flex size-10 items-center justify-center rounded-control border border-border text-fg"
          )
          .children(Icon(h, icon, "size-5")),
        h.span.class("flex flex-col").children(
          h.span.class("text-sm font-medium text-fg group-hover:text-accent").children(label),
          h.span.class("font-mono text-xs text-subtle").children(detail)
        )
      )
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`
  return h.div.class("flex flex-col gap-8").children(
    PageHeader(h, {
      title: content.profile.name === "" ? "Admin" : `Hi, ${content.profile.name.split(" ")[0]}`,
      description: model.hasUnpublishedChanges
        ? "The draft has changes the site doesn't show yet. Publish when ready."
        : "The site shows the latest draft."
    }),
    h.div.class("grid gap-3 sm:grid-cols-2").children(
      card("profile", "Profile", "contact-round", content.profile.headline.en || "Name, bio, links"),
      card(
        "sections",
        "Sections",
        "layers",
        plural(content.sections.filter((s) => s.visible).length, "visible section")
      ),
      card("experiences", "Experience", "briefcase", plural(content.experiences.length, "position")),
      card("projects", "Projects", "folder-git-2", plural(content.projects.length, "project")),
      card("skills", "Skills", "sparkles", plural(content.skillGroups.length, "group")),
      card("pages", "Pages", "file-text", plural(content.pages.length, "page")),
      card(
        "cv",
        "CV",
        "printer",
        (["en", "fr"] as const).filter((locale) => content.cv.files[locale] !== null).map((l) => l.toUpperCase())
          .join(" + ") || "No PDF uploaded yet"
      ),
      card("media", "Media", "image", plural(referencedMedia(content).size, "image") + " in use"),
      card("releases", "Releases", "history", "Publish history and rollback")
    ),
    h.p.class("text-xs text-subtle").children(
      "Changes save on their own as you type (",
      h.kbd.class("font-mono").children("Ctrl S"),
      " saves at once). The site changes only when you publish."
    )
  )
}
