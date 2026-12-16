import { ENGINE_PATHS } from "@/constants";
import { openings } from "@/data/openings";
import { getMovesClassification } from "@/lib/engine/helpers/moveClassification";
import { parseEvaluationResults } from "@/lib/engine/helpers/parseResults";
import { getEngineWorker, sendCommandsToWorker } from "@/lib/engine/worker";
import { EngineWorker } from "@/types/engine";
import { MoveClassification as Grade } from "@/types/enums";
import { CurrentPosition, PositionEval } from "@/types/eval";
import { Chess } from "chess.js";
import { atom, useAtomValue, useSetAtom } from "jotai";
import { useEffect, useMemo, useState } from "react";
import { engineNameAtom } from "../analysis/states";

const book = new Set(openings.map(({ fen }) => fen));

// Only return grades for completed moves. No variations, scores or suggested
// replies from these short local searches are exposed to the online board.
export function useOnlineGrades(
  game: Chess,
  room: string | undefined,
  scope: "w" | "b" | "both" | "off",
  ply: number
) {
  const engine = useAtomValue(engineNameAtom);
  const position = useMemo(() => atom<CurrentPosition>({}), []);
  const setPosition = useSetAtom(position);
  const moves = useMemo(
    () => (room ? game.history({ verbose: true }) : []),
    [game, room]
  );
  const cache = useMemo(
    () => ({
      room,
      engine,
      evaluations: new Map<string, PositionEval>(),
      grades: new Map<string, Grade>(),
    }),
    [room, engine]
  );
  const [scores, setScores] = useState({
    cache,
    grades: new Map<string, Grade>(),
  });
  const grades = moves.map((move) =>
    scope !== "both" && move.color !== scope
      ? undefined
      : book.has(move.after.split(" ")[0])
        ? Grade.Opening
        : scores.cache === cache
          ? scores.grades.get(move.after)
          : undefined
  );
  const last = moves[ply - 1];
  const grade = grades[ply - 1];

  useEffect(() => {
    setPosition({
      lastMove: last,
      fen: last?.after,
      eval: grade ? { lines: [], moveClassification: grade } : undefined,
    });
  }, [setPosition, last, grade]);

  useEffect(() => {
    if (scope === "off" || !moves.length) return;
    let cancelled = false;
    let worker: EngineWorker | undefined;
    const stop = () => {
      cancelled = true;
      worker?.terminate();
      worker = undefined;
    };
    async function evaluate(fen: string) {
      const known = cache.evaluations.get(fen);
      if (known) return known;
      const board = new Chess(fen);
      if (board.isGameOver()) {
        return {
          lines: [
            {
              pv: [],
              depth: 0,
              multiPv: 1,
              ...(board.isCheckmate()
                ? { mate: board.turn() === "w" ? -1 : 1 }
                : { cp: 0 }),
            },
          ],
        };
      }
      if (!worker) {
        worker = getEngineWorker(ENGINE_PATHS[engine]);
        await sendCommandsToWorker(worker, ["uci"], "uciok");
        await sendCommandsToWorker(
          worker,
          ["setoption name MultiPV value 3", "isready"],
          "readyok"
        );
      }
      const result = await sendCommandsToWorker(
        worker,
        ["position fen " + fen, "go depth 12 movetime 160"],
        "bestmove"
      );
      const evaluation = parseEvaluationResults(result, fen);
      if (evaluation.lines.length) cache.evaluations.set(fen, evaluation);
      return evaluation;
    }

    async function gradeHistory() {
      const next = cache.grades;
      let dirty = false;
      const publish = () => {
        if (dirty && !cancelled) setScores({ cache, grades: new Map(next) });
        dirty = false;
      };
      // The newest badge takes priority when rejoining a long game.
      for (let i = moves.length - 1; i >= 0 && !cancelled; i--) {
        const move = moves[i];
        if (scope !== "both" && move.color !== scope) continue;
        if (next.has(move.after) || book.has(move.after.split(" ")[0]))
          continue;
        const before = await evaluate(move.before);
        if (cancelled) return;
        const after = await evaluate(move.after);
        if (cancelled) return;
        if (!before.lines.length || !after.lines.length) continue;
        const mark = getMovesClassification(
          [before, after],
          [move.lan],
          [move.before, move.after],
          moves[i - 1]
        )[1].moveClassification;
        if (mark) {
          next.set(move.after, mark);
          dirty = true;
          if (i >= moves.length - 2 || i % 8 <= 1) publish();
        }
      }
      publish();
    }
    void gradeHistory()
      .catch(() => {
        // A failed worker must never block playing the next move.
      })
      .finally(stop);
    return stop;
  }, [moves, cache, engine, scope]);

  return { moves, grades, position };
}
