import { Chess, type Move, type Square } from "chess.js";
import { atom } from "jotai";
import {
  playIllegalMoveSound,
  playMoveSound,
  playSoundFromMove,
} from "@/lib/sounds";
import { boardAtom } from "./states";

export const freeMoveAtom = atom(false);
type Request = { from: string; to: string; promotion?: string };
type Step = Pick<Move, "from" | "to" | "color" | "before" | "after" | "san"> & {
  legal?: Move;
};

// A PGN cannot represent arbitrary edits or two moves by the same side.
export const freeLineAtom = atom<{
  original: Chess;
  steps: Step[];
  index: number;
} | null>(null);

export function freeStep(
  board: Chess,
  request: Request,
  allowEdits: boolean
): Step | null {
  const from = request.from as Square,
    to = request.to as Square;
  const piece = board.get(from),
    target = board.get(to);
  if (
    !piece ||
    from === to ||
    target?.type === "k" ||
    target?.color === piece.color
  )
    return null;
  const { color, type } = piece;
  const before = board.fen();
  const fields = before.split(" ");
  if (color !== board.turn()) {
    if (!allowEdits) return null;
    fields[1] = color;
    fields[3] = "-";
  }
  const position = new Chess(fields.join(" "));
  // Keep the normal handling of castling, en passant and promotion when possible.
  if (!board.inCheck() || board.turn() === color) {
    const move = position
      .moves({ square: from, verbose: true })
      .find(
        (m) =>
          m.to === to && (!m.promotion || m.promotion === request.promotion)
      );
    if (move)
      return {
        from,
        to,
        color,
        before,
        after: move.after,
        san: move.san,
        legal: move,
      };
  }
  if (!allowEdits) return null;
  let moved = type;
  if (type === "p" && /[18]$/.test(to)) {
    const choice = request.promotion;
    if (choice !== "q" && choice !== "r" && choice !== "b" && choice !== "n")
      return null;
    moved = choice;
  }
  position.remove(from);
  if (!position.put({ color, type: moved }, to)) return null;
  const [placement, , castling] = position.fen().split(" ");
  const other = color === "w" ? "b" : "w";
  const attacked = (side: "w" | "b") =>
    position.isAttacked(
      position.findPiece({ color: side, type: "k" })[0],
      side === "w" ? "b" : "w"
    );
  // Stockfish requires the side in check to be the side to move.
  const turn = attacked(color) ? color : other;
  if (turn === color && attacked(other)) return null;
  const number = Number(fields[5]) + (color === "b" ? 1 : 0);
  const after = [placement, turn, castling, "-", 0, number].join(" ");
  const san =
    from +
    (target ? "x" : "–") +
    to +
    (moved !== type ? "=" + moved.toUpperCase() : "");
  return { from, to, color, before, after, san };
}

export const appendFreeMovesAtom = atom(
  null,
  (get, set, requests: Request[]) => {
    if (!requests.length) return false;
    const original = get(boardAtom);
    const line = get(freeLineAtom);
    const steps: Step[] = line
      ? line.steps.slice(0, line.index)
      : original
          .history({ verbose: true })
          .map((legal) => ({ ...legal, legal }));
    let board = original;
    for (const request of requests) {
      const step = freeStep(board, request, get(freeMoveAtom));
      if (!step) {
        playIllegalMoveSound();
        return false;
      }
      steps.push(step);
      board = new Chess(step.after);
    }
    set(freeLineAtom, {
      original: line?.original ?? original,
      steps,
      index: steps.length,
    });
    set(boardAtom, board);
    playSoundFromMove(steps[steps.length - 1].san);
    return true;
  }
);

export const navigateFreeAtom = atom(
  null,
  (get, set, index: number | "return") => {
    const line = get(freeLineAtom);
    if (!line) return;
    if (index === "return") {
      set(boardAtom, line.original);
      set(freeLineAtom, null);
      set(freeMoveAtom, false);
      return;
    }
    if (index < 0 || index > line.steps.length) return;
    set(freeLineAtom, { ...line, index });
    set(
      boardAtom,
      new Chess(index ? line.steps[index - 1].after : line.steps[0].before)
    );
    playMoveSound();
  }
);
