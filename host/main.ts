// Production host. Serves the built client (`dist/client`) and passes every
// other request to the server entry built by Vite (`dist/server/index.js`):
// the API and the server-rendered pages.
//
//   NODE_ENV=production node host/main.ts
import { NodeHttpServer, NodeRuntime, NodeServices } from "@effect/platform-node"
import { Config, Effect, Layer } from "effect"
import { HttpServer, HttpServerRequest, HttpServerResponse, HttpStaticServer } from "effect/http"
import { createServer } from "node:http"
// @ts-ignore: emitted by `vite build`
import { dispose, handler } from "../dist/server/index.js"

const ssr = Effect.gen(function*() {
  const request = yield* HttpServerRequest.HttpServerRequest
  const web = yield* HttpServerRequest.toWeb(request)
  const response = yield* Effect.promise(() => (handler as (r: Request) => Promise<Response>)(web))
  return HttpServerResponse.fromWeb(response)
})

// Files from the client build first; anything that isn't a file is rendered.
const App = Effect.map(
  HttpStaticServer.make({
    root: "dist/client",
    index: undefined,
    // Vite fingerprints everything under /assets.
    cacheControl: "public, max-age=31536000, immutable"
  }),
  (assets) => assets.pipe(Effect.catchTag("HttpServerError", () => ssr))
)

const Main = Layer.unwrap(Effect.map(App, (app) => HttpServer.serve(app))).pipe(
  Layer.provide(Layer.unwrap(
    Effect.map(
      Config.Port("PORT").pipe(Config.withDefault(3000)),
      (port) => NodeHttpServer.layer(createServer, { port, host: "0.0.0.0" })
    )
  )),
  Layer.provide(NodeServices.layer),
  Layer.provide(Layer.effectDiscard(Effect.addFinalizer(() => Effect.promise(() => dispose() as Promise<void>))))
)

Layer.launch(Main).pipe(NodeRuntime.runMain)
