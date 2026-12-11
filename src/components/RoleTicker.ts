import { Schema, Stream } from "effect"
import { Subscription, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

const INTERVAL_MS = 2800

export const RoleTickerMessage = UiSchema.TaggedEnum({ Ticked: {} })

/**
 * Cycles through roles, one at a time. The server renders the first; the
 * clock only runs in the browser. Each role is a freshly keyed element, so
 * its entrance animation replays (and is skipped under reduced motion).
 */
export const RoleTicker = Html.component({
  name: "RoleTicker",
  props: Schema.Struct({ roles: Schema.Array(Schema.String) }),
  model: Schema.Struct({ index: Schema.Int }),
  message: RoleTickerMessage
}).make({
  init: () => ({ index: 0 }),
  update: {
    Ticked: ($) => $.evolve({ index: (index) => (index + 1) % Math.max($.props.roles.length, 1) })
  },
  subscriptions: ({ props }) => [
    props.roles.length > 1 &&
    Subscription.make(
      "roleClock",
      props.roles.length,
      () => Stream.tick(`${INTERVAL_MS} millis`).pipe(Stream.drop(1), Stream.as(RoleTickerMessage.Ticked()))
    )
  ],
  view: (h, { index }) => {
    const role = h.props.roles[index] ?? ""
    return h.span
      .attr("aria-live", "polite")
      .class("relative inline-flex overflow-hidden")
      .children(h.span.key(`${index}`).class("animate-role-in inline-block").children(role))
  }
})
