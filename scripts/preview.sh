#!/usr/bin/env bash
# Run from a checkout with a built frontend and the API dependencies installed.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ ! -s chesskit/out/index.html ]]; then
    echo "Build the frontend with npm --prefix chesskit run build first." >&2
    exit 1
fi
command -v caddy >/dev/null || { echo "Install Caddy 2 first." >&2; exit 1; }
mkdir -p .data
export CHESS_ORIGIN=http://127.0.0.1:18419
export CHESS_PORT=18418
export CHESS_DATABASE="${CHESS_DATABASE:-$PWD/.data/games.sqlite}"
node online/server.mjs &
api=$!
cleanup() {
    kill "$api" ${web:+"$web"} 2>/dev/null || true
    wait || true
}
trap cleanup EXIT
trap 'exit 130' INT TERM
caddy run --config Caddyfile &
web=$!
echo "Local preview at $CHESS_ORIGIN"
wait -n "$api" "$web"
