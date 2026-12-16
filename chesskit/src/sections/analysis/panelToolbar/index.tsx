import { freeLineAtom, navigateFreeAtom } from "../freeMove";
import { useAtomValue, useSetAtom } from "jotai";
import { boardAtom, boardOrientationAtom, navigationGameAtom } from "../states";
import { useChessActions } from "@/hooks/useChessActions";
import BoardControls from "@/components/BoardControls";

export default function PanelToolBar() {
  const board = useAtomValue(boardAtom);
  const game = useAtomValue(navigationGameAtom);
  const flip = useSetAtom(boardOrientationAtom);
  const { resetToStartingPosition, undoMove, goToMove } =
    useChessActions(boardAtom);
  const line = useAtomValue(freeLineAtom);
  const navigate = useSetAtom(navigateFreeAtom);
  if (line) {
    const { index, steps } = line;
    return (
      <BoardControls
        flip={() => flip((value) => !value)}
        first={index ? () => navigate(0) : undefined}
        previous={index ? () => navigate(index - 1) : undefined}
        next={index < steps.length ? () => navigate(index + 1) : undefined}
        last={index < steps.length ? () => navigate(steps.length) : undefined}
        format="FEN"
        copy={() => navigator.clipboard?.writeText(board.fen())}
      />
    );
  }
  const history = game.history();
  const played = board.history();
  const inLine = played.every((move, i) => move === history[i]);
  return (
    <BoardControls
      flip={() => flip((value) => !value)}
      first={played.length ? () => resetToStartingPosition() : undefined}
      previous={played.length ? undoMove : undefined}
      next={
        inLine && played.length < history.length
          ? () => goToMove(played.length + 1, game)
          : undefined
      }
      last={
        history.length && (!inLine || played.length !== history.length)
          ? () => goToMove(history.length, game)
          : undefined
      }
      copy={
        history.length
          ? () => navigator.clipboard?.writeText(game.pgn())
          : undefined
      }
    />
  );
}
