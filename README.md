# Portfolio

Personal portfolio built with [Effect](https://effect.website) v4 and `effect/ui`: server-rendered,
content stored in SQLite and edited from an admin dashboard, self-hosted with Docker behind Caddy.

## Getting started

Requires pnpm 11 (it fetches the pinned Node 24 runtime itself).

```sh
pnpm install   # also runs `effect-tsgo patch` to enable the Effect language service
pnpm dev       # http://localhost:5173 -> /en, DevTools workbench at /__workbench/
```

In VS Code, accept the recommended extensions and pick "Use Workspace Version" for TypeScript.

Production locally: `pnpm preview` (builds, then serves on `PORT`, default 3000).
Deployment: see [deploy/README.md](deploy/README.md).

See [AGENTS.md](AGENTS.md) for the architecture, commands and conventions.

## Vendored sources

`repos/effect` is a squashed `git subtree` of [Effect-TS/effect](https://github.com/Effect-TS/effect), kept as
read-only reference for coding agents
([why](https://effect.website/blog/the-one-weird-git-trick-that-makes-coding-agents-more-effect-ive)).

```sh
pnpm vendor:list
pnpm vendor:update                        # pull latest for all
node scripts/vendor.mjs add <name> <url>  # vendor another repo
```
