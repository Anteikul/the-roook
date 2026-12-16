import { freeLineAtom, freeMoveAtom } from "../freeMove";
import LoadGameButton from "../../loadGame/loadGameButton";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useChessActions } from "@/hooks/useChessActions";
import {
  boardAtom,
  boardOrientationAtom,
  evaluationProgressAtom,
  gameAtom,
  gameEvalAtom,
  studyLineAtom,
  studyGradesAtom,
} from "../states";
import { useGameDatabase } from "@/hooks/useGameDatabase";
import { useAtomValue, useSetAtom } from "jotai";
import { Chess } from "chess.js";
import { useRouter } from "next/router";
import { GameEval } from "@/types/eval";
import { fetchLichessGame } from "@/lib/lichess";

export default function LoadGame() {
  const router = useRouter();
  const game = useAtomValue(gameAtom);
  const { setPgn: setGamePgn, reset: resetGame } = useChessActions(gameAtom);
  const { resetToStartingPosition: resetBoard, reset: setBoardPosition } =
    useChessActions(boardAtom);
  const { gameFromUrl } = useGameDatabase();
  const setImported = useSetAtom(gameAtom);
  const setStudyLine = useSetAtom(studyLineAtom);
  const setStudyGrades = useSetAtom(studyGradesAtom);
  const setBoard = useSetAtom(boardAtom);
  const setLine = useSetAtom(freeLineAtom);
  const setFree = useSetAtom(freeMoveAtom);
  const resetFree = useCallback(() => {
    setLine(null);
    setFree(false);
  }, [setFree, setLine]);
  const setEval = useSetAtom(gameEvalAtom);
  const setBoardOrientation = useSetAtom(boardOrientationAtom);
  const evaluationProgress = useAtomValue(evaluationProgressAtom);

  const joinedGameHistory = useMemo(() => game.pgn(), [game]);

  const resetAndSetGamePgn = useCallback(
    (pgn: string, orientation?: boolean, gameEval?: GameEval) => {
      const gameFromPgn = new Chess();
      gameFromPgn.loadPgn(pgn);
      if (joinedGameHistory === gameFromPgn.pgn()) return;

      resetFree();
      resetBoard(pgn);
      setEval(gameEval);
      setGamePgn(pgn);
      setBoardOrientation(orientation ?? true);
    },
    [
      joinedGameHistory,
      resetFree,
      resetBoard,
      setGamePgn,
      setEval,
      setBoardOrientation,
    ]
  );

  const {
    lichessGameId,
    orientation: orientationParam,
    fen: fenParam,
  } = router.query;
  const lastFen = useRef<string | null>(null);

  useEffect(() => {
    if (typeof fenParam !== "string" || fenParam.length > 150) {
      lastFen.current = null;
      return;
    }
    if (lastFen.current === fenParam) return;
    try {
      const position = new Chess(fenParam);
      const waitingKing = position.findPiece({
        type: "k",
        color: position.turn() === "w" ? "b" : "w",
      })[0];
      if (!waitingKing || position.isAttacked(waitingKing, position.turn()))
        return;
      lastFen.current = fenParam;
      const params = { fen: position.fen(), noHeaders: true };
      resetFree();
      resetGame(params);
      setBoardPosition(params);
      setEval(undefined);
      setBoardOrientation(position.turn() === "w");
    } catch {
      /* Leave the board unchanged for malformed links. */
    }
  }, [
    fenParam,
    resetFree,
    resetGame,
    setBoardPosition,
    setEval,
    setBoardOrientation,
  ]);

  useEffect(() => {
    const handleLichess = async (id: string) => {
      const res = await fetchLichessGame(id);
      if (typeof res === "string") {
        resetAndSetGamePgn(res, orientationParam !== "black");
      }
    };

    if (fenParam) return;
    if (gameFromUrl) {
      const orientation = !(
        (gameFromUrl.site === "Chesskit.org" ||
          gameFromUrl.site === "chess.luv.rip") &&
        gameFromUrl.black.name === "You"
      );
      resetAndSetGamePgn(gameFromUrl.pgn, orientation, gameFromUrl.eval);
    } else if (typeof lichessGameId === "string" && !!lichessGameId) {
      handleLichess(lichessGameId);
    }
  }, [
    gameFromUrl,
    lichessGameId,
    orientationParam,
    resetAndSetGamePgn,
    fenParam,
  ]);

  useEffect(() => {
    const eventHandler = (event: MessageEvent) => {
      try {
        if (event.origin !== window.location.origin || !event?.data?.pgn)
          return;
        const { pgn, orientation } = event.data as {
          pgn: string;
          orientation?: "white" | "black";
        };
        resetAndSetGamePgn(pgn, orientation !== "black");
      } catch (error) {
        console.error("Error processing message event:", error);
      }
    };
    window.addEventListener("message", eventHandler);

    return () => {
      window.removeEventListener("message", eventHandler);
    };
  }, [resetAndSetGamePgn]);

  const isGameLoaded =
    gameFromUrl !== undefined ||
    (!!game.getHeaders().White && game.getHeaders().White !== "?") ||
    game.history().length > 0;

  if (evaluationProgress) return null;

  return (
    <LoadGameButton
      label={isGameLoaded ? "Load another game" : "Load game"}
      size="small"
      setGame={async (game, ply) => {
        await router.replace(
          {
            query: {},
            pathname: router.pathname,
          },
          undefined,
          { shallow: true, scroll: false }
        );
        const length = game.history().length;
        const board = new Chess(game.fen());
        if (length) {
          board.loadPgn(game.pgn());
          for (let i = length; i > (ply ?? 0); i--) board.undo();
        }
        setEval(undefined);
        setStudyGrades({});
        resetFree();
        setImported(game);
        setStudyLine(length ? new Chess() : game);
        setBoard(board);
      }}
    />
  );
}
