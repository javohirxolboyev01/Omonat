#!/usr/bin/env bash
# Local development with a real Telegram Mini App:
#   1. opens a free Cloudflare tunnel (https) to the web dev server,
#   2. writes the tunnel URL into .env and apps/api/.env (WEB_APP_URL, API_PUBLIC_URL, CORS_ORIGINS),
#   3. starts API, bot and web. Ctrl+C stops everything.
# Usage: pnpm dev   (or: bash infrastructure/scripts/dev-tunnel.sh)
# Logs: .dev/api.log, .dev/bot.log, .dev/web.log, .dev/tunnel.log
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
WEB_PORT="${WEB_PORT:-5174}"
LOGS="$ROOT/.dev"
mkdir -p "$LOGS"
# Dev processes of this project (watchers and the children they spawn).
PROCS="$ROOT/(apps/(api|bot|web)/node_modules|apps/api/dist/main|node_modules/\.pnpm/tsx)"

if command -v pnpm >/dev/null 2>&1; then PNPM=(pnpm); else PNPM=(corepack pnpm); fi
command -v cloudflared >/dev/null || { echo "cloudflared topilmadi: brew install cloudflared"; exit 1; }
redis-cli ping >/dev/null 2>&1 || { echo "Redis ishlamayapti: brew services start redis"; exit 1; }
pg_isready -q || { echo "Postgres ishlamayapti: brew services start postgresql"; exit 1; }

# Stop dev servers of THIS project left over from an earlier run.
pkill -f "$PROCS" 2>/dev/null || true
pkill -f "cloudflared tunnel --url http://localhost:$WEB_PORT" 2>/dev/null || true
sleep 1

PIDS=()
cleanup() {
  echo; echo "To'xtatilmoqda..."
  for pid in "${PIDS[@]}"; do kill "$pid" 2>/dev/null || true; done
  pkill -f "$PROCS" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "Tunnel ochilmoqda..."
cloudflared tunnel --url "http://localhost:$WEB_PORT" >"$LOGS/tunnel.log" 2>&1 &
PIDS+=($!)
URL=""
for _ in $(seq 1 60); do
  URL="$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$LOGS/tunnel.log" | head -1 || true)"
  [ -n "$URL" ] && break
  sleep 1
done
[ -n "$URL" ] || { echo "Tunnel manzili olinmadi, $LOGS/tunnel.log ni ko'ring"; exit 1; }

# apps/api/.env may be a symlink to the root .env: only edit real files.
for f in .env apps/api/.env; do
  [ -f "$f" ] && [ ! -L "$f" ] || continue
  sed -i '' -E \
    -e "s#^WEB_APP_URL=.*#WEB_APP_URL=$URL#" \
    -e "s#^API_PUBLIC_URL=.*#API_PUBLIC_URL=$URL#" \
    -e "s#^CORS_ORIGINS=.*#CORS_ORIGINS=http://localhost:$WEB_PORT,$URL#" \
    "$f"
done

"${PNPM[@]}" --filter @topdim/api dev >"$LOGS/api.log" 2>&1 & PIDS+=($!)
"${PNPM[@]}" --filter @topdim/web dev --port "$WEB_PORT" --strictPort >"$LOGS/web.log" 2>&1 & PIDS+=($!)

printf "API kutilmoqda"
for _ in $(seq 1 90); do
  curl -s "http://localhost:3000/api/v1/health" | grep -q ok && break
  printf "."; sleep 1
done
echo
# Bot starts after the API so its first /start never hits a cold API.
"${PNPM[@]}" --filter @topdim/bot dev >"$LOGS/bot.log" 2>&1 & PIDS+=($!)

echo "Tayyor."
echo "  Mini App: $URL"
echo "  Lokal:    http://localhost:$WEB_PORT"
echo "  Loglar:   $LOGS/{api,bot,web,tunnel}.log"
echo "To'xtatish: Ctrl+C"
wait
