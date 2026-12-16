# The Roooook

[Open the chessboard](https://chess.luv.rip/) · [Česky](README.cs.md) · [Source and asset credits](chesskit/COPYING.md)

A browser chessboard for analyzing positions, setting up puzzles and playing friends without accounts. This repository contains the release 25 frontend, the Node.js game server and a local setup for both.

- **Analysis** accepts PGN, FEN, moves, and Chess.com or Lichess game links in one field. Stockfish runs in your browser. You can compare lines, replay a game and inspect move grades.
- **Free move** lets you move either color and rearrange pieces. Edits outside the rules get a separate history. **Return to analysis** restores the original line.
- **Online** supports public games and private invitations, clocks or untimed play, spectators, rematches and optional move grades. In **Cheat Chess**, both players opt into hints and guess how often their opponent used them.
- **Editor** lets you build a position, save it in the browser or open it in Analysis.

Right-drag to draw an arrow. Right-click while holding a piece to cancel. Press **F** to flip the board and use the arrow keys to navigate moves.

## Run locally

Use Node.js 22.16 or later in the 22.x series and npm. Run these commands from a terminal.

```sh
git clone https://github.com/Anteikul/the-roook.git
cd the-roook
npm --prefix chesskit ci
npm --prefix online ci
```

Start the API in one terminal and the frontend in a second terminal, both from the repository root.

```sh
npm --prefix online start
```

```sh
npm --prefix chesskit run dev
```

Open [127.0.0.1:3000](http://127.0.0.1:3000). Use this exact origin for the API checks. To try both sides of an invitation, open it in a separate browser profile or private window. The development server proxies the online API to port 3118. Local analysis and the editor work without the API.

## Preview the static build

With Bash and Caddy 2 installed, run the following from the root after installing both packages.

```sh
npm --prefix chesskit run build
bash scripts/preview.sh
```

Open [127.0.0.1:18419](http://127.0.0.1:18419). The script serves `chesskit/out`, proxies the game API on loopback port 18418, and stops both processes on Ctrl+C. The included Caddyfile is for local preview.

## Hosting and storage

Serve the exported files and `/api/online/*` on one HTTPS origin. Forward that API path to `online/server.mjs`, including its event streams. Set the following variables on the API process.

| Variable | Purpose | Development default |
| --- | --- | --- |
| `CHESS_ORIGIN` | Exact public origin without a trailing slash | `http://127.0.0.1:3000` |
| `CHESS_PORT` | API port on 127.0.0.1 | `3118` |
| `CHESS_DATABASE` | SQLite file in a writable directory outside the web root | `online/games.sqlite` with npm start |

The preview uses `.data/games.sqlite` by default. Keep the database, WAL and backups private. The server stores game records, nicknames and anonymous seat identifiers. The browser uses a 30-day guest cookie. Game records do not expire automatically.

## Tests

```sh
node tests/board-components.cjs
node tests/drag-backend.cjs
node tests/online.mjs
```

The API test uses a temporary database and port 8418. For the browser test, use a fresh local preview and run these commands in another terminal.

```sh
npm install --prefix tests --no-save --package-lock=false playwright
tests/node_modules/.bin/playwright install chromium
node tests/board-browser.cjs
```

## Credits and licensing

The Roooook is a modified version of [Chesskit by GuillaumeSD and contributors](https://github.com/GuillaumeSD/Chesskit/tree/9622d502ab9fc84fc1486e22310a7df229a37e93), distributed under [GNU AGPL v3](LICENSE). See [COPYING.md](chesskit/COPYING.md) for the upstream asset credits and exceptions. This checkout includes seven piece sets.

[Stockfish.js](https://github.com/nmrugg/stockfish.js) runs as a single-threaded WebAssembly worker. The five Lite builds include versions 19, 18, 17.1, 17 and 16.1. See the [GPL v3 text](chesskit/public/engines/stockfish-19/COPYING.txt) and [version-specific sources and build references](chesskit/public/sources/index.html).
