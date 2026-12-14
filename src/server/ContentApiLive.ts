import { Effect, Layer } from "effect"
import { HttpServer } from "effect/http"
import { HttpApiBuilder } from "effect/http-api"
import { ContentSource } from "../content/ContentSource.ts"
import { ContentApi } from "../domain/ContentApi.ts"

const PublicHandlers = HttpApiBuilder.group(
  ContentApi,
  "public",
  Effect.fn(function*(handlers) {
    const source = yield* ContentSource
    return handlers
      .handle("health", () => Effect.succeed({ status: "ok" as const }))
      .handle("content", ({ query }) => source.published(query.locale))
  })
)

export const ContentApiLive = HttpApiBuilder.layer(ContentApi).pipe(
  Layer.provide([PublicHandlers, HttpServer.layerServices])
)
