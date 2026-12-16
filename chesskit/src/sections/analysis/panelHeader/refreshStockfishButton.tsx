import { freeLineAtom } from "../freeMove";
import WorkspaceIcon from "@/components/WorkspaceIcon";
import {
  engineDepthAtom,
  engineMultiPvAtom,
  engineNameAtom,
  engineWorkersNbAtom,
  evaluationProgressAtom,
  gameAtom,
  navigationGameAtom,
  gameEvalAtom,
  savedEvalsAtom,
} from "../states";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { getEvaluateGameParams } from "@/lib/chess";
import { useGameDatabase } from "@/hooks/useGameDatabase";
import { CircularProgress, IconButton } from "@mui/material";
import { useEngine } from "@/hooks/useEngine";
import { logAnalyticsEvent } from "@/lib/firebase";
import { SavedEvals } from "@/types/eval";
import { useEffect, useCallback, useState } from "react";
import { usePlayersData } from "@/hooks/usePlayersData";
import { useCurrentPosition } from "../hooks/useCurrentPosition";

export default function RefreshStockfishButton() {
  const engineName = useAtomValue(engineNameAtom);
  const engine = useEngine(engineName);
  const [refresh, setRefresh] = useState(0);
  useCurrentPosition(engine, refresh);
  const engineWorkersNb = useAtomValue(engineWorkersNbAtom);
  const [evaluationProgress, setEvaluationProgress] = useAtom(
    evaluationProgressAtom
  );
  const engineDepth = useAtomValue(engineDepthAtom);
  const engineMultiPv = useAtomValue(engineMultiPvAtom);
  const { setGameEval, gameFromUrl } = useGameDatabase();
  const [gameEval, setEval] = useAtom(gameEvalAtom);
  const freeLine = useAtomValue(freeLineAtom);
  const imported = useAtomValue(gameAtom);
  const game = useAtomValue(navigationGameAtom);
  const setSavedEvals = useSetAtom(savedEvalsAtom);
  const { white, black } = usePlayersData(gameAtom);

  const readyToAnalyse =
    !freeLine &&
    engine?.getIsReady() &&
    game.history().length > 0 &&
    !evaluationProgress;

  const handleAnalyze = useCallback(async () => {
    const params = getEvaluateGameParams(game);
    if (
      !engine?.getIsReady() ||
      params.fens.length === 0 ||
      evaluationProgress
    ) {
      return;
    }

    const newGameEval = await engine.evaluateGame({
      ...params,
      depth: engineDepth,
      multiPv: engineMultiPv,
      setEvaluationProgress,
      playersRatings: {
        white: white?.rating,
        black: black?.rating,
      },
      workersNb: engineWorkersNb,
    });

    setEval(newGameEval);
    setEvaluationProgress(0);

    if (gameFromUrl) {
      setGameEval(gameFromUrl.id, newGameEval);
    }

    const gameSavedEvals: SavedEvals = params.fens.reduce((acc, fen, idx) => {
      acc[fen] = { ...newGameEval.positions[idx], engine: engineName };
      return acc;
    }, {} as SavedEvals);
    setSavedEvals((prev) => ({
      ...prev,
      ...gameSavedEvals,
    }));

    logAnalyticsEvent("analyze_game", {
      engine: engineName,
      depth: engineDepth,
      multiPv: engineMultiPv,
      nbPositions: params.fens.length,
    });
  }, [
    engine,
    engineName,
    engineWorkersNb,
    game,
    engineDepth,
    engineMultiPv,
    evaluationProgress,
    setEvaluationProgress,
    setEval,
    gameFromUrl,
    setGameEval,
    setSavedEvals,
    white.rating,
    black.rating,
  ]);

  useEffect(() => {
    setEvaluationProgress(0);
  }, [engine, setEvaluationProgress]);

  // Automatically analyze when a new game is loaded and ready to analyze
  useEffect(() => {
    if (
      imported.history().length &&
      gameEval?.settings.engine !== engineName &&
      readyToAnalyse
    ) {
      handleAnalyze();
    }
  }, [imported, gameEval, engineName, readyToAnalyse, handleAnalyze]);

  function refreshStockfish() {
    if (!freeLine && game.history().length) {
      void handleAnalyze();
    } else {
      // A standalone FEN has no move history to evaluate as a game.
      setSavedEvals({});
      setRefresh((value) => value + 1);
    }
  }

  return (
    <IconButton
      title="Refresh Stockfish"
      aria-label="Refresh Stockfish"
      size="small"
      color="primary"
      onClick={refreshStockfish}
      disabled={!engine?.getIsReady() || !!evaluationProgress}
    >
      {evaluationProgress ? (
        <CircularProgress size={20} color="inherit" />
      ) : (
        <WorkspaceIcon name="again" />
      )}
    </IconButton>
  );
}
