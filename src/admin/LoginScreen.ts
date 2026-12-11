/**
 * The admin's sign-in: one password. The password stays `Redacted` in the
 * Model, messages and Command args, so logs and devtools never show it, and
 * `restore: false` keeps it out of history.
 */
import { Icon } from "#components/Icon"
import { buttonClasses, Prompt } from "#components/primitives"
import { Redacted, Schema } from "effect"
import { Command, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { inputClass, labelClass } from "./fields.ts"
import { SignIn } from "./requests.ts"

export const LoginScreenEvents = UiSchema.TaggedEnum({ SignedIn: {} })

export const LoginScreenMessage = UiSchema.TaggedEnum({
  TypedPassword: { value: Schema.Redacted(Schema.String) },
  SubmittedForm: {},
  SucceededSignIn: {},
  FailedSignIn: { reason: Schema.String }
})

const minutes = (seconds: number) => {
  const n = Math.max(1, Math.ceil(seconds / 60))
  return n === 1 ? "a minute" : `${n} minutes`
}

export const LoginScreen = Html.component({
  name: "LoginScreen",
  props: Schema.Struct({
    /** Shown when an expired session interrupted work, instead of the welcome. */
    expired: Schema.Boolean
  }),
  model: Schema.Struct({
    password: Schema.Redacted(Schema.String),
    submitting: Schema.Boolean,
    error: Schema.NullOr(Schema.String)
  }),
  message: LoginScreenMessage,
  events: LoginScreenEvents,
  restore: false
}).make({
  init: () => ({ password: Redacted.make(""), submitting: false, error: null }),
  update: {
    TypedPassword: ($, { value }) => $.evolve({ password: () => value, error: () => null }),
    SubmittedForm: ($) =>
      $.model.submitting || Redacted.value($.model.password) === ""
        ? $.model
        : $.evolve({ submitting: () => true, error: () => null }).run(
          SignIn.make({ password: $.model.password }).pipe(Command.match({
            onSuccess: () => LoginScreenMessage.SucceededSignIn(),
            onFailure: (error) =>
              LoginScreenMessage.FailedSignIn({
                reason: error._tag === "WrongPassword"
                  ? "Wrong password."
                  : error._tag === "TooManyAttempts"
                  ? `Too many attempts. Try again in ${minutes(error.retryAfterSeconds)}.`
                  : error._tag === "LoginUnavailable"
                  ? "Sign-in is disabled on this server: set ADMIN_PASSWORD_HASH (see `pnpm admin:hash`)."
                  : error.reason
              })
          }))
        ),
    SucceededSignIn: ($) =>
      $.evolve({ submitting: () => false, password: () => Redacted.make("") }).emit(LoginScreenEvents.SignedIn()),
    FailedSignIn: ($, { reason }) =>
      $.evolve({ submitting: () => false, error: () => reason, password: () => Redacted.make("") })
  },
  view: (h, model) =>
    h.div
      .class("flex min-h-dvh items-center justify-center bg-grid px-4")
      .children(
        h.form
          .attr("aria-label", "Sign in")
          .class(
            "enter flex w-full max-w-sm flex-col gap-5 rounded-tile border border-border bg-surface p-7 shadow-tile"
          )
          .on("submit", LoginScreenMessage.SubmittedForm())
          .children(
            h.div.class("flex flex-col gap-2").children(
              Prompt(h, { path: "~/admin", command: "login", typing: true }),
              h.h1.class("text-xl font-semibold tracking-tight text-fg").children(
                h.props.expired ? "Session ended" : "Admin"
              ),
              h.p.class("text-sm text-muted").children(
                h.props.expired
                  ? "Sign in again to keep editing. Your unsaved changes are still here."
                  : "Sign in to edit the site."
              )
            ),
            h.label.class("flex flex-col gap-1.5").children(
              h.span.class(labelClass).children("Password"),
              h.input
                .attr("type", "password")
                .attr("name", "password")
                .attr("autocomplete", "current-password")
                .attr("autofocus", "")
                .attr("required", "")
                .attr("aria-invalid", model.error === null ? "false" : "true")
                .attr("aria-describedby", "login-error")
                .class(inputClass)
                .disabled(model.submitting)
                .value(Redacted.value(model.password))
                .on("input", ({ value }) => LoginScreenMessage.TypedPassword({ value: Redacted.make(value) }))
            ),
            h.p
              .attr("id", "login-error")
              .attr("role", "alert")
              .class("-mt-2 min-h-5 text-sm text-danger empty:hidden")
              .children(model.error ?? ""),
            h.button
              .attr("type", "submit")
              .class(buttonClasses("primary"))
              .disabled(model.submitting)
              .children(
                Icon(
                  h,
                  model.submitting ? "loader-circle" : "lock",
                  `size-4 ${model.submitting ? "animate-spin" : ""}`
                ),
                model.submitting ? "Signing in…" : "Sign in"
              ),
            h.a
              .attr("href", "/")
              .class("self-center text-xs text-subtle hover:text-fg")
              .children("Back to the site")
          )
      )
})
