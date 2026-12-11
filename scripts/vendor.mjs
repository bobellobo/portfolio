// Manage vendored source repositories under `repos/` with `git subtree`.
// Agents read them as reference; application code never imports them.
//
//   node scripts/vendor.mjs list
//   node scripts/vendor.mjs update [name...]      (default: all)
//   node scripts/vendor.mjs add <name> <url> [branch]
//
// Subtrees need a clean working tree: commit or stash first.
import { execFileSync } from "node:child_process"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const manifestPath = resolve(root, "scripts/vendor.json")
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"))

const git = (...args) => execFileSync("git", args, { cwd: root, stdio: "inherit" })

const ensureClean = () => {
  const status = execFileSync("git", ["status", "--porcelain"], { cwd: root, encoding: "utf8" })
  if (status.trim() !== "") {
    console.error("Working tree is not clean. Commit or stash your changes first.")
    process.exit(1)
  }
}

const [command = "list", ...args] = process.argv.slice(2)

switch (command) {
  case "list": {
    for (const [name, { url, branch }] of Object.entries(manifest)) {
      const present = existsSync(resolve(root, "repos", name)) ? "" : " (missing)"
      console.log(`repos/${name}  ${url}#${branch}${present}`)
    }
    break
  }
  case "update": {
    ensureClean()
    const names = args.length > 0 ? args : Object.keys(manifest)
    for (const name of names) {
      const entry = manifest[name]
      if (entry === undefined) {
        console.error(`Unknown vendored repo: ${name}`)
        process.exit(1)
      }
      console.log(`\nUpdating repos/${name} from ${entry.url}#${entry.branch}`)
      git(
        "subtree",
        "pull",
        `--prefix=repos/${name}`,
        entry.url,
        entry.branch,
        "--squash",
        "-m",
        `chore(vendor): update repos/${name}`
      )
    }
    break
  }
  case "add": {
    const [name, url, branch = "main"] = args
    if (name === undefined || url === undefined) {
      console.error("Usage: node scripts/vendor.mjs add <name> <url> [branch]")
      process.exit(1)
    }
    ensureClean()
    git("subtree", "add", `--prefix=repos/${name}`, url, branch, "--squash", "-m", `chore(vendor): add repos/${name}`)
    manifest[name] = { url, branch }
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n")
    console.log(`Added repos/${name}. Commit scripts/vendor.json to record it.`)
    break
  }
  default:
    console.error(`Unknown command: ${command}`)
    process.exit(1)
}
