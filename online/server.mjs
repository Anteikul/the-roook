import { createServer } from "node:http";
import { randomBytes, randomInt } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { Chess } from "chess.js";

const prefix = "/api/online";
const origin = process.env.CHESS_ORIGIN || "http://127.0.0.1:3000";
const database = new DatabaseSync(
  process.env.CHESS_DATABASE || "games.sqlite",
);
database.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS rooms (
    id TEXT PRIMARY KEY, white_token TEXT, black_token TEXT, white_name TEXT, black_name TEXT,
    public INTEGER NOT NULL, fen TEXT NOT NULL, moves TEXT NOT NULL DEFAULT '[]',
    white_ms INTEGER NOT NULL, black_ms INTEGER NOT NULL, increment_ms INTEGER NOT NULL,
    clock_at INTEGER, result TEXT, reason TEXT, created_at INTEGER NOT NULL, revision INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS public_rooms ON rooms(public, result, created_at);
  CREATE INDEX IF NOT EXISTS live_clock ON rooms(clock_at) WHERE result IS NULL AND clock_at IS NOT NULL;
  CREATE INDEX IF NOT EXISTS white_games ON rooms(white_token,created_at);
  CREATE INDEX IF NOT EXISTS black_games ON rooms(black_token,created_at);
  CREATE TABLE IF NOT EXISTS offers (
    room TEXT PRIMARY KEY REFERENCES rooms(id), draw TEXT, rematch TEXT, next_game TEXT REFERENCES rooms(id)
  );
  CREATE TABLE IF NOT EXISTS cheat_games (
    room TEXT PRIMARY KEY REFERENCES rooms(id), white_guess INTEGER, black_guess INTEGER
  );
  CREATE TABLE IF NOT EXISTS hints (
    room TEXT REFERENCES cheat_games(room), ply INTEGER NOT NULL, side TEXT NOT NULL,
    PRIMARY KEY (room, ply)
  );
  CREATE TABLE IF NOT EXISTS controls (
    room TEXT PRIMARY KEY REFERENCES rooms(id), initial INTEGER NOT NULL
  );
`);

// Existing games predate shared rating preferences.
if (!database.prepare("PRAGMA table_info(rooms)").all().some(column => column.name === "ratings")) {
  database.exec("ALTER TABLE rooms ADD COLUMN ratings TEXT NOT NULL DEFAULT 'off' CHECK (ratings IN ('off','mine','both'))");
}

function ratingMode(value) {
  if (!["off","mine","both"].includes(value))
    throw new HttpError(400,"Choose a valid move rating mode.");
  return value;
}

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const roomFor = database.prepare("SELECT * FROM rooms WHERE id = ?");
const openRooms = database.prepare(`
  SELECT id, EXISTS(SELECT 1 FROM cheat_games WHERE room=rooms.id) AS cheat, coalesce(white_name, black_name) AS opponent, white_name AS white, black_name AS black,
         clock_at IS NOT NULL AS active, coalesce((SELECT initial FROM controls WHERE room=rooms.id), white_ms) AS initialMs, increment_ms AS incrementMs
  FROM rooms WHERE public = 1 AND result IS NULL
    AND ((clock_at IS NULL AND created_at >= ?) OR clock_at >= ?)
  ORDER BY clock_at IS NOT NULL, created_at DESC LIMIT 25
`);
const updatePosition = database.prepare(`
  UPDATE rooms SET moves = ?, white_ms = ?, black_ms = ?, clock_at = ?, result = ?, reason = ?, revision = revision + 1
  WHERE id = ?
`);
const listeners = new Map();
const rate = new Map();
let streamCount = 0;

// Only replay expired games. An abandoned tab cannot leave an active game in the lobby.
const expired = database.prepare(`
  SELECT id FROM rooms WHERE result IS NULL AND clock_at IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM controls WHERE room=rooms.id AND initial=0)
    AND clock_at + CASE WHEN (instr(fen,' w ') > 0) != (json_array_length(moves) % 2)
      THEN white_ms ELSE black_ms END <= ? LIMIT 12
`);
const cleanup = setInterval(() => {
  const cutoff = Date.now() - 60_000;
  for (const [key, state] of rate) if (state.started < cutoff) rate.delete(key);
  for (const { id } of expired.all(Date.now())) {
    const room = readRoom(id);
    broadcast(settled(room, loadBoard(room), Date.now()));
  }
  for (const clients of listeners.values()) {
    for (const { response } of clients) response.write(": heartbeat\n\n");
  }
}, 20_000);
cleanup.unref();

function limit(key, maximum) {
  const now = Date.now();
  let state = rate.get(key);
  if (!state || now - state.started >= 60_000) {
    if (rate.size >= 3000 && !rate.has(key))
      throw new HttpError(503, "Online games are busy. Try again shortly.");
    state = { started: now, count: 0 };
    rate.set(key, state);
  }
  if (++state.count > maximum)
    throw new HttpError(429, "Too many requests. Try again shortly.");
}

function cookie(req) {
  return req.headers.cookie?.match(
    /(?:^|;\s*)__Host-trevor-chess=([a-f0-9]{64})(?=;|$)/,
  )?.[1];
}

const gamesFor = database.prepare(`
  SELECT id, EXISTS(SELECT 1 FROM cheat_games WHERE room=rooms.id) AS cheat,white_name AS white,black_name AS black,result,created_at AS created,clock_at AS started
  FROM rooms WHERE (white_token=? OR black_token=?) AND result IS NOT 'aborted'
  ORDER BY created_at DESC LIMIT 25
`);
const getOffers = database.prepare(
  "SELECT draw,rematch,next_game FROM offers WHERE room=?",
);
const getControl = database.prepare(
  "SELECT initial FROM controls WHERE room=?",
);
function identity(req, res) {
  const token = cookie(req);
  if (token) return token;
  const fresh = randomBytes(32).toString("hex");
  res.setHeader(
    "Set-Cookie",
    `__Host-trevor-chess=${fresh}; Path=/; Max-Age=2592000; Secure; HttpOnly; SameSite=Strict`,
  );
  return fresh;
}

function readRoom(id) {
  const room = roomFor.get(id);
  if (!room) throw new HttpError(404, "Game not found.");
  return room;
}

function role(room, token) {
  if (token && room.white_token === token) return "w";
  if (token && room.black_token === token) return "b";
  return null;
}

function loadBoard(room) {
  const board = new Chess(room.fen);
  for (const uci of JSON.parse(room.moves)) board.move(uci);
  return board;
}

// clock_at also records when play started or the last move was made.
// A zero initial control identifies untimed games, including rematches.
function untimed(room) {
  return getControl.get(room.id)?.initial === 0;
}

function clocks(room, side, now) {
  const elapsed =
    room.clock_at && !room.result && !untimed(room) ? Math.max(0, now - room.clock_at) : 0;
  return {
    w: Math.max(0, room.white_ms - (side === "w" ? elapsed : 0)),
    b: Math.max(0, room.black_ms - (side === "b" ? elapsed : 0)),
  };
}

function save(room, moves, time, now, result, reason) {
  updatePosition.run(
    JSON.stringify(moves),
    time.w,
    time.b,
    now,
    result,
    reason,
    room.id,
  );
}

function settled(room, board, now) {
  const time = clocks(room, board.turn(), now);
  if (room.clock_at && !room.result && time[board.turn()] === 0 && !untimed(room)) {
    const winner = board.turn() === "w" ? "0-1" : "1-0";
    // A lone king cannot give mate. Other uncommon dead positions are covered by chess.js.
    const hasMaterial = board
      .board()
      .flat()
      .some(
        (piece) => piece && piece.color !== board.turn() && piece.type !== "k",
      );
    save(
      room,
      board.history({ verbose: true }).map((move) => move.lan),
      time,
      now,
      hasMaterial ? winner : "1/2-1/2",
      "time",
    );
    return readRoom(room.id);
  }
  return room;
}

const cheatFor = database.prepare(
  "SELECT white_guess,black_guess FROM cheat_games WHERE room=?",
);
const recordHint = database.prepare(
  "INSERT OR IGNORE INTO hints(room,ply,side) VALUES (?,?,?)",
);
const hintsUsed = database.prepare(
  "SELECT side,count(*) AS used FROM hints WHERE room=? AND ply<? GROUP BY side",
);
const enableCheat = database.prepare("INSERT INTO cheat_games(room) VALUES(?)");

function moveCounts(room, plies) {
  const startsWhite = room.fen.split(" ")[1] === "w";
  const w = startsWhite ? Math.ceil(plies / 2) : Math.floor(plies / 2);
  return { w, b: plies - w };
}

// No hint data is published during play, including in the event stream.
// A requested hint counts only once the player actually completes that ply.
function scorecard(room, game, plies) {
  if (!game || !room.result || room.result === "aborted") return null;
  const locked = { w: game.white_guess !== null, b: game.black_guess !== null };
  const totals = moveCounts(room, plies);
  if (!locked.w || !locked.b) return { locked, totals };
  const used = { w: 0, b: 0 };
  for (const row of hintsUsed.all(room.id, plies)) used[row.side] = row.used;
  return {
    locked,
    totals,
    reveal: { used, guesses: { w: game.white_guess, b: game.black_guess } },
  };
}

function guess(room, side, count, plies) {
  const game = cheatFor.get(room.id);
  if (!game || !room.result || room.result === "aborted")
    throw new HttpError(409, "Finish a Cheat Chess game before guessing.");
  const opponent = side === "w" ? "b" : "w";
  if (
    !Number.isInteger(count) ||
    count < 0 ||
    count > moveCounts(room, plies)[opponent]
  )
    throw new HttpError(
      400,
      "Choose a whole number within your opponent's move count.",
    );
  const setGuess =
    side === "w"
      ? "UPDATE cheat_games SET white_guess=? WHERE room=? AND white_guess IS NULL"
      : "UPDATE cheat_games SET black_guess=? WHERE room=? AND black_guess IS NULL";
  if (!database.prepare(setGuess).run(count, room.id).changes)
    throw new HttpError(409, "Your guess is already locked.");
  database
    .prepare("UPDATE rooms SET revision=revision+1 WHERE id=?")
    .run(room.id);
  return readRoom(room.id);
}

function snapshot(original, token) {
  const board = loadBoard(original);
  const now = Date.now();
  const room = settled(original, board, now);
  const offers = getOffers.get(room.id);
  const cheat = cheatFor.get(room.id);
  const moves = board.history();
  if (untimed(room)) board.setHeader("TimeControl", "-");
  if (cheat) board.setHeader("Event", "Cheat Chess");
  board.setHeader(
    "Date",
    new Date(room.created_at).toISOString().slice(0, 10).replaceAll("-", "."),
  );
  board.setHeader("Site", "chess.luv.rip");
  board.setHeader("White", room.white_name || "?");
  board.setHeader("Black", room.black_name || "?");
  board.setHeader(
    "Result",
    room.result && room.result !== "aborted" ? room.result : "*",
  );
  return {
    drawOffer: room.result ? null : (offers?.draw ?? null),
    rematchOffer: offers?.rematch ?? null,
    rematchId: offers?.next_game ?? null,
    canRematch: Boolean(getControl.get(room.id)),
    id: room.id,
    revision: room.revision,
    ratings: room.ratings,
    white: room.white_name,
    black: room.black_name,
    side: role(room, token),
    fen: board.fen(),
    pgn: board.pgn(),
    turn: board.turn(),
    moves,
    cheat: Boolean(cheat),
    scorecard: role(room, token) ? scorecard(room, cheat, moves.length) : null,
    untimed: untimed(room),
    clocks: clocks(room, board.turn(), now),
    incrementMs: room.increment_ms,
    active: Boolean(room.clock_at && !room.result),
    result: room.result,
    reason: room.reason,
  };
}

function data(res, status, value) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(value));
}

function stream(res, room, token) {
  if (streamCount >= 100)
    throw new HttpError(503, "Online games are busy. Try again shortly.");
  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-store",
  });
  const listener = { response: res, token };
  const clients = listeners.get(room.id) || new Set();
  clients.add(listener);
  listeners.set(room.id, clients);
  streamCount++;
  res.once("close", () => {
    clients.delete(listener);
    streamCount--;
    if (!clients.size) listeners.delete(room.id);
  });
  res.write(`retry: 2000\ndata: ${JSON.stringify(snapshot(room, token))}\n\n`);
}

function broadcast(room) {
  const clients = listeners.get(room.id);
  if (!clients?.size) return;
  // Replay one game per update, independent of the number of spectators.
  const state = snapshot(room, room.white_token || room.black_token);
  for (const { response, token } of clients) {
    const side = role(room, token);
    if (response.writableLength > 120_000) response.end();
    else
      response.write(
        `data: ${JSON.stringify({ ...state, side, scorecard: side ? state.scorecard : null })}\n\n`,
      );
  }
}

async function body(req) {
  if (
    req.headers.origin !== origin ||
    !/^application\/json(?:;|$)/i.test(req.headers["content-type"] || "")
  ) {
    throw new HttpError(
      403,
      "Use the online chess page to submit this request.",
    );
  }
  if (Number(req.headers["content-length"]) > 4096)
    throw new HttpError(413, "Request is too large.");
  const chunks = [];
  let length = 0;
  for await (const chunk of req) {
    length += chunk.length;
    if (length > 4096) throw new HttpError(413, "Request is too large.");
    chunks.push(chunk);
  }
  try {
    const payload = JSON.parse(Buffer.concat(chunks).toString());
    if (!payload || Array.isArray(payload) || typeof payload !== "object")
      throw new Error();
    return payload;
  } catch {
    throw new HttpError(400, "Invalid request.");
  }
}

function nameFor(value) {
  const name = typeof value === "string" ? value.trim() : "";
  if (!name || name.length > 28 || /[\u0000-\u001f\u007f<>"\\]/u.test(name)) {
    throw new HttpError(400, "Enter a player name up to 28 characters.");
  }
  return name;
}

function createRoom(payload, token) {
  const name = nameFor(payload.name);
  const time = Number(payload.minutes) * 60_000;
  const increment = Number(payload.increment) * 1000;
  if (
    !Number.isSafeInteger(time) ||
    (time < 60_000 && !(payload.minutes === 0 && payload.increment === 0)) ||
    time > 10_800_000 ||
    !Number.isSafeInteger(increment) ||
    increment < 0 ||
    increment > 60_000
  ) {
    throw new HttpError(400, "Choose a valid time control.");
  }
  let board;
  try {
    board = new Chess(
      typeof payload.fen === "string" && payload.fen.trim()
        ? payload.fen.trim()
        : undefined,
    );
    const waitingKing = board.findPiece({
      type: "k",
      color: board.turn() === "w" ? "b" : "w",
    })[0];
    if (
      !waitingKing ||
      board.isAttacked(waitingKing, board.turn()) ||
      board.isGameOver()
    )
      throw new Error();
  } catch {
    throw new HttpError(400, "Enter a playable starting position.");
  }
  const white =
    payload.side === "white" ||
    (payload.side !== "black" && randomInt(2) === 0);
  const id = randomBytes(16).toString("hex");
  database
    .prepare(
      `
    INSERT INTO rooms (id, white_token, black_token, white_name, black_name, public, fen,
                      white_ms, black_ms, increment_ms, created_at, ratings)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `,
    )
    .run(
      id,
      white ? token : null,
      white ? null : token,
      white ? name : null,
      white ? null : name,
      payload.public === true ? 1 : 0,
      board.fen(),
      time,
      time,
      increment,
      Date.now(),
      ratingMode(payload.ratings ?? "off"),
    );
  database.prepare("INSERT INTO controls VALUES(?,?)").run(id, time);
  if (payload.cheat === true) enableCheat.run(id);
  return readRoom(id);
}

function joinRoom(room, token, payload) {
  if (role(room, token)) return room;
  if (Boolean(cheatFor.get(room.id)) !== (payload.cheat === true))
    throw new HttpError(409, "Check the game mode and join again.");
  if (room.result || room.clock_at)
    throw new HttpError(409, "Both player seats are already taken.");
  const name = nameFor(payload.name);
  const now = Date.now();
  if (room.white_token) {
    database
      .prepare(
        "UPDATE rooms SET black_token = ?, black_name = ?, clock_at = ?, revision = revision + 1 WHERE id = ?",
      )
      .run(token, name, now, room.id);
  } else {
    database
      .prepare(
        "UPDATE rooms SET white_token = ?, white_name = ?, clock_at = ?, revision = revision + 1 WHERE id = ?",
      )
      .run(token, name, now, room.id);
  }
  return readRoom(room.id);
}

function negotiate(room, board, side, action, now) {
  if (!room.clock_at || room.result === "aborted")
    throw new HttpError(409, "No opponent yet.");
  const offer = getOffers.get(room.id);
  if (action === "rematch") {
    const control = getControl.get(room.id);
    if (!room.result || !control || offer?.next_game)
      throw new HttpError(409, "Rematch unavailable.");
    if (offer?.rematch && offer.rematch !== side) {
      const id = randomBytes(16).toString("hex");
      database.exec("BEGIN IMMEDIATE");
      try {
        database
          .prepare(
            `INSERT INTO rooms (id,white_token,black_token,white_name,black_name,public,fen,
          white_ms,black_ms,increment_ms,clock_at,created_at,ratings) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          )
          .run(
            id,
            room.black_token,
            room.white_token,
            room.black_name,
            room.white_name,
            room.public,
            room.fen,
            control.initial,
            control.initial,
            room.increment_ms,
            now,
            now,
            room.ratings,
          );
        database
          .prepare("INSERT INTO controls VALUES(?,?)")
          .run(id, control.initial);
        database
          .prepare("UPDATE offers SET next_game=?, rematch=NULL WHERE room=?")
          .run(id, room.id);
        if (cheatFor.get(room.id)) enableCheat.run(id);
        database.exec("COMMIT");
      } catch (error) {
        database.exec("ROLLBACK");
        throw error;
      }
    } else {
      database
        .prepare(
          "INSERT INTO offers(room,rematch) VALUES(?,?) ON CONFLICT(room) DO UPDATE SET rematch=excluded.rematch",
        )
        .run(room.id, side);
    }
  } else if (action === "decline") {
    database
      .prepare("UPDATE offers SET draw=NULL, rematch=NULL WHERE room=?")
      .run(room.id);
  } else {
    if (room.result) throw new HttpError(409, "This game has ended.");
    if (offer?.draw && offer.draw !== side) {
      save(
        room,
        JSON.parse(room.moves),
        clocks(room, board.turn(), now),
        now,
        "1/2-1/2",
        "agreement",
      );
      return readRoom(room.id);
    }
    database
      .prepare(
        "INSERT INTO offers(room,draw) VALUES(?,?) ON CONFLICT(room) DO UPDATE SET draw=excluded.draw",
      )
      .run(room.id, side);
  }
  database
    .prepare("UPDATE rooms SET revision=revision+1 WHERE id=?")
    .run(room.id);
  return readRoom(room.id);
}

function updateRoom(original, token, action, payload) {
  const board = loadBoard(original);
  const now = Date.now();
  const room = settled(original, board, now);
  const side = role(room, token);
  if (!side) throw new HttpError(403, "Join the game as a player first.");
  if (action === "clock") return room;
  if (action === "ratings") {
    if (room.result) throw new HttpError(409, "This game has ended.");
    const ratings = ratingMode(payload.ratings);
    if (room.ratings === ratings) return room;
    database.prepare("UPDATE rooms SET ratings=?, revision=revision+1 WHERE id=?")
      .run(ratings,room.id);
    return readRoom(room.id);
  }
  if (action === "guess")
    return guess(room, side, payload.count, board.history().length);
  if (action === "rematch" || action === "draw" || action === "decline") {
    return negotiate(room, board, side, action, now);
  }
  if (room.result) throw new HttpError(409, "This game has ended.");
  const time = clocks(room, board.turn(), now);

  if (action === "move" || action === "hint") {
    if (!room.clock_at || board.turn() !== side)
      throw new HttpError(409, "It is not your turn.");
    if (
      !Number.isInteger(payload.ply) ||
      payload.ply !== board.history().length
    ) {
      throw new HttpError(409, "The board has changed. Try the move again.");
    }
    if (action === "hint") {
      if (!cheatFor.get(room.id))
        throw new HttpError(403, "Hints are disabled for standard games.");
      recordHint.run(room.id, payload.ply, side);
      return room;
    }
    const uci = payload.uci;
    if (typeof uci !== "string" || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci))
      throw new HttpError(400, "Invalid move.");
    try {
      board.move(uci);
    } catch {
      throw new HttpError(400, "That move is not legal.");
    }
    const result = board.isCheckmate()
      ? side === "w"
        ? "1-0"
        : "0-1"
      : board.isDraw()
        ? "1/2-1/2"
        : null;
    const reason = board.isCheckmate() ? "checkmate" : result ? "draw" : null;
    database
      .prepare("UPDATE offers SET draw=NULL WHERE room=? AND draw!=?")
      .run(room.id, side);
    time[side] += room.increment_ms;
    save(
      room,
      board.history({ verbose: true }).map((move) => move.lan),
      time,
      now,
      result,
      reason,
    );
  } else if (action === "resign") {
    const result = room.clock_at ? (side === "w" ? "0-1" : "1-0") : "aborted";
    save(
      room,
      JSON.parse(room.moves),
      time,
      now,
      result,
      room.clock_at ? "resignation" : "cancelled",
    );
  } else {
    throw new HttpError(404, "Unknown action.");
  }
  return readRoom(room.id);
}

// Look up only a public, finished game. The client never supplies an upstream
// URL. Stream one monthly PGN archive and stop as soon as the exact game matches.
const importedGames = new Map();
let activeImports = 0;
async function chessComResponse(url, signal) {
  const response = await fetch(url, {
    headers: { "User-Agent": `The Roooook (${origin}/)` },
    redirect: "error", signal,
  });
  if (!response.ok) {
    await response.body?.cancel();
    if (response.status === 404)
      throw new HttpError(404, "Game not found. Check the Chess.com link.");
    throw new HttpError(503, "Chess.com is unavailable. Try again later or upload the PGN.");
  }
  return response;
}

async function findGamePgn(body, ids) {
  let total = 0;
  let buffer = "";
  const matches = (entry) => {
    const link = entry.match(/^\[Link "https:\/\/(?:www\.)?chess\.com\/game\/(?:live\/)?([a-f0-9-]+)"]/im);
    return link && ids.includes(link[1].toLowerCase());
  };
  const decoder = new TextDecoder();
  for await (const chunk of body) {
    total += chunk.byteLength;
    if (total > 16 * 1024 * 1024) break;
    buffer += decoder.decode(chunk, { stream: true });
    const entries = buffer.split(/\r?\n(?=\[Event ")/);
    buffer = entries.pop();
    for (const entry of entries) {
      if (matches(entry)) return entry.trim();
    }
    if (buffer.length > 128 * 1024) break;
  }
  if (total <= 16 * 1024 * 1024 && buffer.length <= 128 * 1024 && matches(buffer))
    return buffer.trim();
  throw new HttpError(404, "Game not in the public archive yet. Try again later or import its PGN.");
}

// Links already return the players' pictures with the game metadata.
// Only PGNs without cached players require a separate profile lookup.
const chessComAvatars = new Map();
const chessComName = /^[a-z0-9_-]{1,50}$/i;
let profileQueue = Promise.resolve();
function rememberAvatar(username, url) {
  // Chess.com also returns generic placeholders outside the uploads directory.
  const avatar = typeof url === "string" && url.length < 512 &&
    /^https:\/\/images\.chesscomfiles\.com\/uploads\/v1\/user\/[a-z0-9._-]+$/i.test(url)
    ? url : null;
  if (chessComAvatars.size >= 256)
    chessComAvatars.delete(chessComAvatars.keys().next().value);
  chessComAvatars.set(username, { avatar, until: Date.now() + 15 * 60_000 });
  return avatar;
}

async function chessComAvatar(req, res, ip) {
  const { username } = await body(req);
  if (typeof username !== "string" || !chessComName.test(username))
    throw new HttpError(400, "Invalid player name.");
  const name = username.toLowerCase();
  limit("avatar:" + ip, 40);
  const cached = chessComAvatars.get(name);
  if (cached?.until > Date.now()) return data(res, 200, { avatar: cached.avatar });

  limit("profile-lookups", 30);
  const signal = AbortSignal.timeout(5000);
  // Serialize public API calls. Photo errors must never interrupt a game.
  const result = profileQueue.then(async () => {
    const known = chessComAvatars.get(name);
    if (known?.until > Date.now()) return known.avatar;
    const profile = await chessComResponse("https://api.chess.com/pub/player/" + name, signal);
    const player = await profile.json();
    return rememberAvatar(name, player.avatar);
  }).catch(() => null);
  profileQueue = result;
  return data(res, 200, { avatar: await result });
}

async function chessComPgn(id) {
  const signal = AbortSignal.timeout(12000);
  try {
    const meta = await chessComResponse("https://www.chess.com/callback/live/game/" + id, signal);
    const { game, players } = await meta.json();
    const ids = [String(game?.id), String(game?.uuid).toLowerCase()];
    if (!game || !ids.includes(id)) throw new HttpError(404, "Chess.com game not found.");
    if (!game.isFinished || !game.plyCount || !game.endTime)
      throw new HttpError(422, "Choose a finished game with moves.");
    if (game.type !== "chess")
      throw new HttpError(422, "Only standard chess games are supported.");
    for (const player of Object.values(players ?? {})) {
      if (typeof player?.username === "string" && chessComName.test(player.username) && player.avatarUrl)
        rememberAvatar(player.username.toLowerCase(), player.avatarUrl);
    }
    const username = [game.pgnHeaders?.White, game.pgnHeaders?.Black]
      .find(name => typeof name === "string" && chessComName.test(name));
    if (!username) throw new HttpError(422, "Missing player information. Import the PGN instead.");
    const date = new Date(game.endTime * 1000).toISOString().slice(0, 7).replace("-", "/");
    const archive = await chessComResponse(
      `https://api.chess.com/pub/player/${username.toLowerCase()}/games/${date}/pgn`, signal);
    return await findGamePgn(archive.body, ids);
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(502, "Could not reach Chess.com. Try again or import the PGN instead.");
  }
}

async function importChessCom(req, res, ip) {
  const { id } = await body(req);
  if (typeof id !== "string" || !/^(?:[1-9]\d{0,14}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/.test(id))
    throw new HttpError(400, "Invalid Chess.com game ID.");
  limit("import:" + ip, 10);
  const cached = importedGames.get(id);
  if (cached && cached.until > Date.now()) return data(res, 200, { pgn: cached.pgn });
  if (activeImports >= 2) throw new HttpError(429, "Please try again in a moment.");
  limit("chesscom", 30);
  activeImports++;
  try {
    const pgn = await chessComPgn(id);
    if (importedGames.size >= 32) importedGames.delete(importedGames.keys().next().value);
    importedGames.set(id, { pgn, until: Date.now() + 15 * 60_000 });
    return data(res, 200, { pgn });
  } finally {
    activeImports--;
  }
}

async function route(req, res) {
  const pathname = new URL(req.url, origin).pathname;
  const method = req.method;
  if (pathname === prefix + "/health" && method === "GET")
    return data(res, 200, { ok: true });

  const ip =
    req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
    req.socket.remoteAddress;
  limit("ip:" + ip, 120);
  if (pathname === prefix + "/chesscom/avatar" && method === "POST")
    return chessComAvatar(req, res, ip);
  if (pathname === prefix + "/chesscom" && method === "POST")
    return importChessCom(req, res, ip);
  if (pathname === prefix + "/recent" && method === "GET") {
    const token = cookie(req);
    return data(res, 200, token ? gamesFor.all(token, token) : []);
  }
  if (pathname === prefix + "/rooms" && method === "GET") {
    return data(
      res,
      200,
      openRooms.all(Date.now() - 3_600_000, Date.now() - 86_400_000),
    );
  }
  if (pathname === prefix + "/rooms" && method === "POST") {
    const payload = await body(req);
    limit("create:" + ip, 8);
    const token = identity(req, res);
    return data(res, 201, snapshot(createRoom(payload, token), token));
  }
  const match = pathname.match(
    /^\/api\/online\/rooms\/([a-f0-9]{32})(?:\/(events|join|move|clock|resign|rematch|draw|decline|hint|guess|ratings))?$/,
  );
  if (!match) throw new HttpError(404, "Not found.");
  const [, id, action] = match;
  if (method === "GET") {
    if (action === "events")
      return stream(res, readRoom(id), identity(req, res));
    if (!action) return data(res, 200, snapshot(readRoom(id), cookie(req)));
  }
  if (method === "POST" && action && action !== "events") {
    const payload = await body(req);
    const room = readRoom(id);
    const token = action === "join" ? identity(req, res) : cookie(req);
    const next =
      action === "join"
        ? joinRoom(room, token, payload)
        : updateRoom(room, token, action, payload);
    if (action === "hint") return data(res, 200, { ok: true });
    broadcast(next);
    return data(res, 200, snapshot(next, token));
  }
  throw new HttpError(405, "Method not allowed.");
}

const server = createServer(
  { headersTimeout: 10_000, requestTimeout: 15_000 },
  (req, res) => {
    route(req, res).catch((error) => {
      if (!(error instanceof HttpError)) console.error(error);
      if (res.headersSent) res.end();
      else
        data(res, error.status || 500, {
          error: error.status
            ? error.message
            : "Online chess is temporarily unavailable.",
        });
    });
  },
);
server.maxConnections = 160;
server.listen(Number(process.env.CHESS_PORT || 3118), "127.0.0.1");
