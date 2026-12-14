# Deploying to the VPS

One container (Node 24) serves the pages, the API and the static assets.
SQLite lives in `./data` on the VPS. Your existing Caddy terminates HTTPS.

## One-time setup on the VPS

1. Create the folder and copy the files from this directory:
   ```sh
   mkdir -p ~/portfolio/data && cd ~/portfolio
   # copy deploy/compose.yml -> ~/portfolio/compose.yml
   # copy deploy/.env.example -> ~/portfolio/.env and edit it
   sudo chown 1000:1000 data   # the container runs as user `node` (uid 1000)
   ```
2. Let Docker pull from GitHub Container Registry. If the package is private,
   log in once with a token that has `read:packages`:
   ```sh
   echo <token> | docker login ghcr.io -u <github-user> --password-stdin
   ```
3. Add the site to Caddy (see `Caddyfile.example`) and reload Caddy.
4. Point `bobellobo.com` (A/AAAA) and `www` (CNAME) at the VPS.
5. Set the admin password: on your machine run `pnpm admin:hash`, then paste the
   `ADMIN_PASSWORD_HASH='…'` line it prints into `~/portfolio/.env` (keep the single quotes)
   and `docker compose up -d`. The admin is at `/admin`; the session cookie is `Secure`, so
   it only works over HTTPS (Caddy) or on localhost.

## First content

The runtime image has no import tooling. Import locally, then copy the data folder before the
first start:

```sh
# on your machine (dev server stopped)
pnpm content:import ../resume/content --publish
# The database is in WAL mode: copy a consistent snapshot, not the bare .db file.
sqlite3 data/portfolio.db ".backup portfolio.db"
scp portfolio.db <vps>:~/portfolio/data/
scp -r data/media <vps>:~/portfolio/data/
# on the VPS
sudo chown -R 1000:1000 ~/portfolio/data
```

## Turning on deploys

Pushes to `main` always verify and push the image to GHCR. The deploy job is skipped until the
repository variable `DEPLOY_ENABLED` is `true` (Settings → Secrets and variables → Actions →
Variables, or `gh variable set DEPLOY_ENABLED --body true`). Set the secrets below first.

## GitHub repository secrets

| Secret        | Value                                                      |
| ------------- | ---------------------------------------------------------- |
| `VPS_HOST`    | VPS hostname or IP                                         |
| `VPS_USER`    | SSH user that can run `docker compose` in `~/portfolio`    |
| `VPS_SSH_KEY` | Private key of a deploy key whose public key is on the VPS |

Every push to `main` then: verifies, builds `ghcr.io/<owner>/<repo>:<sha>`,
and runs `docker compose pull && up -d` on the VPS with that tag.

## Manual deploy / rollback

```sh
cd ~/portfolio
TAG=<commit-sha> docker compose pull && TAG=<commit-sha> docker compose up -d
```

## Backups

The whole site state is `~/portfolio/data/`: `portfolio.db` (+ `-wal`) and the `media/` folder (images and CV PDFs). Back it up with
`sqlite3 data/portfolio.db ".backup backup.db"`, or copy the folder while the container is stopped.
