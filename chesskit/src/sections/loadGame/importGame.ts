import type { LoadedGame } from "@/types/game";
import { Chess } from "chess.js";
import { getGameFromPgn } from "@/lib/chess";
import { getChessComUserRecentGames } from "@/lib/chessCom";
import { fetchLichessGame, getLichessUserRecentGames } from "@/lib/lichess";
import { loadChessComLink } from "./chessComLink";

type Site = "Chess.com" | "Lichess";
type Input =
  | {
      kind: "PGN" | "Moves" | "FEN" | "Chess.com game" | "Online game";
      value: string;
    }
  | { kind: "Lichess game"; value: string; white: boolean; ply: number }
  | { kind: "Player"; value: string; sites: Site[] };

const player = /^[a-z0-9_-]{1,50}$/i;
const both: Site[] = ["Chess.com", "Lichess"];
const unsupported =
  "Paste a game or profile link from Chess.com or Lichess, a finished online game, PGN, FEN, moves or a username.";

// Detect locally. A link inside a PGN header is part of the game, not a lookup.
export function detectInput(raw: string): Input {
  const value = raw.trim();
  if (!value) throw new Error(unsupported);
  if (/^\d+\./.test(value)) return { kind: "PGN", value };
  if (/^[\[{;]/.test(value)) return { kind: "PGN", value };
  if (/^(?:[prnbqk1-8]+\/){7}[prnbqk1-8]+(?:\s|$)/i.test(value))
    return { kind: "FEN", value };
  if (
    /^[1-9]\d{0,14}$|^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value)
  )
    return {
      kind: "Chess.com game",
      value: "https://www.chess.com/game/live/" + value,
    };

  const link = value.match(
    /(?:^|\s)((?:https?:\/\/|(?:www\.)?(?:chess\.com|lichess\.org|chess\.luv\.rip)\/)[^\s]+)/i
  )?.[1];
  if (link) {
    let url: URL;
    try {
      url = new URL(/^https?:\/\//i.test(link) ? link : "https://" + link);
    } catch {
      throw new Error(unsupported);
    }
    if (url.username || url.password || url.port) throw new Error(unsupported);
    const host = url.hostname.replace(/^www\./, "");
    const path = url.pathname;
    if (host === "chess.com") {
      const name = path.match(
        /^\/(?:[a-z]{2}\/)?member\/([\w-]{1,50})\/?$/i
      )?.[1];
      if (name) return { kind: "Player", value: name, sites: ["Chess.com"] };
      return { kind: "Chess.com game", value: url.href };
    }
    if (host === "lichess.org") {
      const name = path.match(/^\/@\/([\w-]{1,50})(?:\/|$)/)?.[1];
      if (name) return { kind: "Player", value: name, sites: ["Lichess"] };
      const fen = path.match(
        /^\/(?:analysis|editor)\/(?:standard\/)?(.+\/.+)$/
      )?.[1];
      if (fen)
        return {
          kind: "FEN",
          value: decodeURIComponent(fen).replace(/_/g, " "),
        };
      // Player links can contain a private suffix. Export only the public game ID.
      const game = path.match(
        /^\/(?:game\/|embed\/(?:game\/)?)?(\w{8})(?:\w{4})?(?:\/(white|black))?(?:\/analysis)?\/?$/i
      );
      const exported = path.match(/^\/game\/export\/(\w{8})(?:\.pgn)?\/?$/i);
      const id = game?.[1] ?? exported?.[1];
      if (id) {
        const color =
          game?.[2] ??
          url.searchParams.get("color") ??
          url.searchParams.get("orientation");
        const move = url.hash.slice(1) || url.searchParams.get("ply") || "0";
        return {
          kind: "Lichess game",
          value: id,
          white: color?.toLowerCase() !== "black",
          ply:
            move === "last"
              ? Number.MAX_SAFE_INTEGER
              : /^\d+$/.test(move)
                ? Number(move)
                : 0,
        };
      }
    }
    if (host === "chess.luv.rip") {
      const fen = url.searchParams.get("fen");
      if (fen) return { kind: "FEN", value: fen };
      const id = url.searchParams.get("game");
      if (path === "/online" && id && /^[a-f0-9]{32}$/.test(id))
        return { kind: "Online game", value: id };
    }
    throw new Error(unsupported);
  }
  if (
    /^(?:[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=?[qrbnQRBN])?|[O0]-[O0](?:-[O0])?)[+#?!]*(?:\s|$)/.test(
      value
    )
  )
    return { kind: "Moves", value };
  const username = value.replace(/^@/, "");
  if (player.test(username))
    return { kind: "Player", value: username, sites: both };
  throw new Error(unsupported);
}

export function parsePosition(value: string) {
  try {
    const text = value.trim().replace(/\s+/g, " ");
    const game = new Chess(text.includes(" ") ? text : text + " w - - 0 1");
    const other = game.turn() === "w" ? "b" : "w";
    const king = game.findPiece({ type: "k", color: other })[0];
    if (!king || game.isAttacked(king, game.turn())) throw Error();
    return game;
  } catch {
    throw new Error("Invalid FEN. Check the kings, board and side to move.");
  }
}

export function parseGame(pgn: string) {
  try {
    const game = getGameFromPgn(pgn);
    if (game.history().length) return game;
    if (game.getHeaders().FEN) return parsePosition(game.fen());
  } catch {
    throw new Error(
      "Could not read the moves. Check the notation and starting position."
    );
  }
  throw new Error("No moves or starting position found.");
}

export type ImportResult =
  | { game: Chess; white: boolean; ply?: number }
  | { groups: { site: Site; games: LoadedGame[] }[]; username: string };
export async function importGame(
  input: Input,
  signal: AbortSignal
): Promise<ImportResult> {
  const { value } = input;
  switch (input.kind) {
    case "FEN": {
      const game = parsePosition(value);
      return { game, white: game.turn() === "w" };
    }
    case "Chess.com game":
      return loadChessComLink(value, signal);
    case "Lichess game": {
      const pgn = await fetchLichessGame(value, signal);
      if (typeof pgn !== "string") throw new Error(pgn.error);
      const game = parseGame(pgn);
      return {
        game,
        white: input.white,
        ply: Math.min(input.ply, game.history().length),
      };
    }
    case "Online game": {
      const res = await fetch("/api/online/rooms/" + value, { signal });
      if (!res.ok) throw new Error("Online game not found.");
      const room = await res.json();
      if (!room.result || room.result === "aborted")
        throw new Error("Only finished online games can be loaded.");
      return { game: parseGame(room.pgn), white: room.side !== "b" };
    }
    case "Player": {
      const result = await Promise.allSettled(
        input.sites.map(async (site) => {
          const search =
            site === "Chess.com"
              ? getChessComUserRecentGames
              : getLichessUserRecentGames;
          const games = await search(value, signal);
          return { site, games: games.filter((game) => game.pgn) };
        })
      );
      const groups = result.flatMap((item) =>
        item.status === "fulfilled" && item.value.games.length
          ? [item.value]
          : []
      );
      if (!groups.length)
        throw new Error(
          "No recent games found. Check the username or paste a game link."
        );
      return { groups, username: value };
    }
    default: {
      const game = parseGame(value);
      return { game, white: game.history().length > 0 || game.turn() === "w" };
    }
  }
}
