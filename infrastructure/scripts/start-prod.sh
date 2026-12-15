#!/usr/bin/env bash
# Production entrypoint (Railway): migrate + seed the database, then run the API (which also
# serves the Mini App) and the bot side by side. If either process dies, the container exits
# and the platform restarts it.
set -euo pipefail
cd "$(dirname "$0")/../.."

export NODE_ENV="${NODE_ENV:-production}"
export API_PORT="${PORT:-${API_PORT:-3000}}"
export API_INTERNAL_URL="${API_INTERNAL_URL:-http://127.0.0.1:${API_PORT}/api/v1}"
export BOT_MODE="${BOT_MODE:-polling}"

(cd apps/api && npx prisma migrate deploy && npx ts-node --transpile-only src/database/seed/seed.ts)

node apps/api/dist/main.js &
api=$!
node apps/bot/dist/main.js &
bot=$!

stopping=0
trap 'stopping=1; kill -TERM "$api" "$bot" 2>/dev/null || true' TERM INT
wait -n "$api" "$bot" || true
kill -TERM "$api" "$bot" 2>/dev/null || true
wait || true
# Shut down on request: clean exit. One process died on its own: fail so Railway restarts us.
[ "$stopping" = 1 ] && exit 0
exit 1
