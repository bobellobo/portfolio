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
4. Point `portfolio.bobellobo.com` (A/AAAA) at the VPS.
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

## Automatic deploys

Every push to `main` verifies, builds and pushes `ghcr.io/<owner>/<repo>` (`latest` and `<sha>`).
The VPS polls for it: cron runs `update.sh`, which pulls the image and restarts the site only when
it changed. GitHub has no access to the VPS, and SSH can stay closed to the internet.

```sh
# copy deploy/update.sh -> ~/portfolio/update.sh, then `crontab -e` and add:
*/2 * * * * $HOME/portfolio/update.sh >> $HOME/portfolio/update.log 2>&1
```

`update.log` gets a line per deploy or failure. To deploy without waiting: `~/portfolio/update.sh`.
`update.sh` and `compose.yml` are copies: after changing them here, copy them to the VPS again.

## Rollback

Set `TAG=<commit-sha>` in `~/portfolio/.env` and run `~/portfolio/update.sh`. The site stays on that
version until `TAG=latest` is restored. (A `TAG` given only on the command line is undone by cron.)

## Backups

The whole site state is `~/portfolio/data/`: `portfolio.db` (+ `-wal`) and the `media/` folder (images and CV PDFs). Back it up with
`sqlite3 data/portfolio.db ".backup backup.db"`, or copy the folder while the container is stopped.
