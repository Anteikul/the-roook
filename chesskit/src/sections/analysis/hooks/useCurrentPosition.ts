import { freeLineAtom } from "../freeMove";
import { rankLines } from "@/lib/engine/helpers/parseResults";
import {
  boardAtom,
  currentPositionAtom,
  engineDepthAtom,
  engineMultiPvAtom,
  gameAtom,
  gameEvalAtom,
  savedEvalsAtom,
  studyGradesAtom,
  studyLineAtom,
} from "@/sections/analysis/states";
import { CurrentPosition, PositionEval } from "@/types/eval";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useEffect } from "react";
import { getMovesClassification } from "@/lib/engine/helpers/moveClassification";
import { UciEngine } from "@/lib/engine/uciEngine";

export const useCurrentPosition = (engine: UciEngine | null, refresh = 0) => {
  const [currentPosition, setCurrentPosition] = useAtom(currentPositionAtom);
  const [gameEval, setGameEval] = useAtom(gameEvalAtom);
  const game = useAtomValue(gameAtom);
  const board = useAtomValue(boardAtom);
  const freeLine = useAtomValue(freeLineAtom);
  const depth = useAtomValue(engineDepthAtom);
  const multiPv = useAtomValue(engineMultiPvAtom);
  const [savedEvals, setSavedEvals] = useAtom(savedEvalsAtom);
  const studyLine = useAtomValue(studyLineAtom);
  const setStudyLine = useSetAtom(studyLineAtom);
  const setStudyGrades = useSetAtom(studyGradesAtom);

  useEffect(() => {
    if (freeLine || game.history().length) return;
    const played = board.history({ verbose: true });
    const study = studyLine.history({ verbose: true });
    const root = played[0]?.before ?? board.fen();
    const studyRoot = study[0]?.before ?? studyLine.fen();
    const extendsLine =
      root !== studyRoot ||
      played.some((move, index) => move.lan !== study[index]?.lan);
    if (extendsLine) {
      setStudyLine(board);
      setGameEval(undefined);
    }
  }, [board, game, freeLine, studyLine, setStudyLine, setGameEval]);

  useEffect(() => {
    let active = true;
    const boardHistory = board.history({ verbose: true });
    const move = freeLine
      ? freeLine.steps[freeLine.index - 1]?.legal
      : boardHistory.at(-1);
    const previous = freeLine
      ? freeLine.steps[freeLine.index - 2]?.legal
      : boardHistory.at(-2);
    const position: CurrentPosition = {
      fen: board.fen(),
      lastMove: freeLine
        ? freeLine.steps[freeLine.index - 1]
        : boardHistory.at(-1),
    };

    const gameHistory = (game.history().length ? game : studyLine).history();

    if (
      !freeLine &&
      boardHistory.length <= gameHistory.length &&
      gameHistory.slice(0, boardHistory.length).join() ===
        boardHistory.map((m) => m.san).join()
    ) {
      position.currentMoveIdx = boardHistory.length;

      if (
        gameEval?.positions[boardHistory.length] &&
        gameEval.settings.engine === engine?.name
      ) {
        const evalIndex = boardHistory.length;

        position.eval = {
          ...gameEval.positions[evalIndex],
          lines: rankLines(
            gameEval.positions[evalIndex].lines,
            board.turn()
          ).slice(0, multiPv),
        };
        position.lastEval =
          evalIndex > 0
            ? {
                ...gameEval.positions[evalIndex - 1],
                lines: gameEval.positions[evalIndex - 1].lines.slice(
                  0,
                  multiPv
                ),
              }
            : undefined;
      }
    }

    setCurrentPosition(position);

    if (
      !position.eval &&
      engine?.getIsReady() &&
      engine.name &&
      (!board.isGameOver() || move)
    ) {
      const getFenEngineEval = async (
        fen: string,
        setPartialEval?: (positionEval: PositionEval) => void
      ) => {
        if (!engine.getIsReady()) {
          throw new Error("Engine not ready");
        }
        const savedEval = savedEvals[fen];
        if (
          savedEval &&
          savedEval.engine === engine.name &&
          (savedEval.lines?.length ?? 0) >= multiPv &&
          (savedEval.lines[0].depth ?? 0) >= depth
        ) {
          const positionEval: PositionEval = {
            ...savedEval,
            moveClassification: undefined,
            lines: rankLines(
              savedEval.lines,
              fen.split(" ")[1] === "b" ? "b" : "w"
            ).slice(0, multiPv),
          };
          setPartialEval?.(positionEval);
          return positionEval;
        }

        const rawPositionEval = await engine.evaluatePositionWithUpdate({
          fen,
          depth,
          multiPv,
          setPartialEval,
        });

        setSavedEvals((prev) => ({
          ...prev,
          [fen]: { ...rawPositionEval, engine: engine.name },
        }));

        return rawPositionEval;
      };

      const getPositionEval = async () => {
        const setPartialEval = (positionEval: PositionEval) => {
          if (active) setCurrentPosition({ ...position, eval: positionEval });
        };
        const rawPositionEval: PositionEval = board.isGameOver()
          ? {
              lines: [
                {
                  depth: 0,
                  pv: [],
                  multiPv: 1,
                  ...(board.isCheckmate()
                    ? { mate: board.turn() === "w" ? -1 : 1 }
                    : { cp: 0 }),
                },
              ],
            }
          : await getFenEngineEval(board.fen(), setPartialEval);

        // A manual relocation has no legal move to compare against the engine.
        if (!active || !move) return;
        const before = await getFenEngineEval(move.before);
        if (!active || !before.lines.length || !rawPositionEval.lines.length)
          return;
        const evaluation = getMovesClassification(
          [before, rawPositionEval],
          [move.lan],
          [move.before, move.after],
          previous?.after === move.before ? previous : undefined
        )[1];
        if (evaluation.moveClassification) {
          const key = move.before + move.lan;
          const grade = evaluation.moveClassification;
          setStudyGrades((grades) => ({ ...grades, [key]: grade }));
        }
        setCurrentPosition({
          ...position,
          eval: evaluation,
          lastEval: before,
        });
      };

      getPositionEval().catch((error) => {
        if (active && error?.name !== "AbortError") console.error(error);
      });
    }

    return () => {
      active = false;
      if (engine?.getIsReady()) {
        engine?.stopAllCurrentJobs();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    gameEval,
    board,
    game,
    freeLine,
    studyLine,
    engine,
    depth,
    multiPv,
    refresh,
  ]);

  return currentPosition;
};
