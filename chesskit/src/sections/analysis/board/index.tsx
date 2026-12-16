import { appendFreeMovesAtom, freeLineAtom, freeMoveAtom } from "../freeMove";
import { useChessActions } from "@/hooks/useChessActions";
import { useAtomValue, useSetAtom } from "jotai";
import {
  arrowModeAtom,
  boardAtom,
  boardOrientationAtom,
  currentPositionAtom,
  gameAtom,
  showBestMoveArrowAtom,
  showBestMovesAtom,
} from "../states";
import { Color } from "@/types/enums";
import Board from "@/components/board";
import { usePlayersData } from "@/hooks/usePlayersData";

export default function BoardContainer() {
  const free = useAtomValue(freeMoveAtom);
  const line = useAtomValue(freeLineAtom);
  const append = useSetAtom(appendFreeMovesAtom);
  const board = useAtomValue(boardAtom);
  const { playMove } = useChessActions(boardAtom);
  const boardOrientation = useAtomValue(boardOrientationAtom);
  const showBestMoves = useAtomValue(showBestMovesAtom);
  const showBestMoveArrow = useAtomValue(showBestMoveArrowAtom);
  const arrowMode = useAtomValue(arrowModeAtom);
  const { white, black } = usePlayersData(gameAtom);
  return (
    <Board
      id="AnalysisBoard"
      canPlay
      freeMove={free}
      activeSide={free ? null : undefined}
      onMoveRequest={(move) => {
        if (line) return append([move]);
        if (
          free &&
          !board
            .moves({ verbose: true })
            .some((m) => m.from === move.from && m.to === move.to)
        ) {
          return append([move]);
        }
        return Boolean(playMove(move));
      }}
      gameAtom={boardAtom}
      whitePlayer={white}
      blackPlayer={black}
      boardOrientation={boardOrientation ? Color.White : Color.Black}
      currentPositionAtom={currentPositionAtom}
      showBestMoveArrow={showBestMoves && showBestMoveArrow}
      showStudyArrows={arrowMode !== "review"}
      showReplies={arrowMode === "both"}
      showEvaluationBar
    />
  );
}
