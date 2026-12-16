import { getGameFromPgn } from "@/lib/chess";

const invalid =
  "Paste a Chess.com game link such as https://www.chess.com/game/live/123456789.";

function parseLink(text: string) {
  let link: URL;
  try {
    const value = text.trim();
    link = new URL(/^https?:\/\//i.test(value) ? value : "https://" + value);
  } catch {
    throw new Error(invalid);
  }
  if (
    !["www.chess.com", "chess.com"].includes(link.hostname) ||
    link.username ||
    link.password ||
    link.port
  )
    throw new Error(invalid);
  const match = link.pathname.match(
    /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(?:analysis\/)?game\/(?:live\/)?([1-9]\d{0,14}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})(?:\/analysis)?\/?$/i
  );
  if (!match) throw new Error(invalid);
  const move = link.searchParams.get("move") ?? "0";
  return {
    id: match[1].toLowerCase(),
    username: link.searchParams.get("username")?.toLowerCase(),
    ply: /^\d{1,5}$/.test(move) ? Number(move) : 0,
  };
}

export async function loadChessComLink(text: string, signal: AbortSignal) {
  const { id, username, ply } = parseLink(text);
  const response = await fetch("/api/online/chesscom", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id }),
    signal,
  });
  const result = await response.json();
  if (!response.ok || !result.pgn)
    throw new Error(result.error || "Could not load this Chess.com game.");
  const game = getGameFromPgn(result.pgn);
  const length = game.history().length;
  if (!length) throw new Error("No moves found in this game.");
  return {
    game,
    ply: Math.min(ply, length),
    white: !username || username !== game.getHeaders().Black?.toLowerCase(),
  };
}
