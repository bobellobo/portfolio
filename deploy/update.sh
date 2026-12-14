#!/bin/sh
# Pulls the image that compose.yml names and restarts the site if it changed.
# Run by cron on the VPS (see README.md). Prints only on a change or a failure.
set -eu
cd "$(dirname "$0")"

# One run at a time: a slow pull must not overlap the next cron tick.
exec 9>.update.lock
flock -n 9 || exit 0

log() { echo "$(date -u +%Y-%m-%dT%H:%M:%SZ) $*"; }
running() {
  id=$(docker compose ps -q portfolio)
  if [ -n "$id" ]; then docker inspect -f '{{.Image}}' "$id"; fi
}

before=$(running)
if ! out=$(docker compose pull -q 2>&1); then
  log "pull failed: $out"
  exit 1
fi
if ! out=$(docker compose up -d --wait 2>&1); then
  log "start failed: $out"
  exit 1
fi
after=$(running)

if [ "$before" != "$after" ]; then
  log "deployed $after"
  # Only this site's previous image; other services' images are left alone.
  if [ -n "$before" ]; then docker image rm "$before" >/dev/null 2>&1 || true; fi
fi
