import { Effect, Layer } from "effect"
import { FetchHttpClient } from "effect/http"
import { Router } from "effect/ui"
import { BrowserRouter, HtmlHydrate } from "effect/ui/html"
import { App } from "./App.ts"
import { ContentSource } from "./content/ContentSource.ts"
import { AppRoute } from "./routes.ts"

// Adopt the server-rendered DOM, Models and query results.
const Main = Layer.suspend(() =>
  HtmlHydrate.hydrate(
    App,
    Router.props(AppRoute),
    document.getElementById("app")!,
    JSON.parse(document.getElementById("state")!.textContent!)
  )
).pipe(
  Layer.provide([
    BrowserRouter.layer({ routes: AppRoute }),
    ContentSource.layerHttp.pipe(Layer.provide(FetchHttpClient.layer))
  ])
)

Layer.launch(Main).pipe(Effect.runFork)
