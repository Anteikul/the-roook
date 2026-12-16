import {
  Grid2 as Grid,
  Grid2Props as GridProps,
  List,
  Typography,
} from "@mui/material";
import LineEvaluation from "./lineEvaluation";
import {
  boardAtom,
  currentPositionAtom,
  engineMultiPvAtom,
  arrowModeAtom,
  showBestMoveArrowAtom,
  showBestMovesAtom,
} from "../../../states";
import { useAtomValue } from "jotai";
import { LineEval } from "@/types/eval";

export default function EngineLines(props: GridProps) {
  const board = useAtomValue(boardAtom);
  const linesNumber = useAtomValue(engineMultiPvAtom);
  const position = useAtomValue(currentPositionAtom);
  const arrowMode = useAtomValue(arrowModeAtom);
  const showBestMoves = useAtomValue(showBestMovesAtom);
  const showEngineArrows = useAtomValue(showBestMoveArrowAtom);

  const linesSkeleton: LineEval[] = Array.from({ length: linesNumber }).map(
    (_, i) => ({ pv: [`${i}`], depth: 0, multiPv: i + 1 })
  );

  const engineLines =
    position.fen === board.fen() && position.eval?.lines.length
      ? position.eval.lines.slice(0, linesNumber)
      : linesSkeleton;

  if (board.isGameOver())
    return (
      <Typography role="status" fontWeight={650}>
        {board.isCheckmate()
          ? "Checkmate · " +
            (board.turn() === "w" ? "Black" : "White") +
            " wins"
          : board.isStalemate()
            ? "Draw · stalemate"
            : "Draw"}
      </Typography>
    );

  if (!showBestMoves) return null;

  return (
    <Grid container justifyContent="center" alignItems="center" {...props}>
      {showEngineArrows && arrowMode === "both" && (
        <Typography variant="caption" color="text.secondary" sx={{ display: "flex", gap: 1.5, flexWrap: "wrap" }}>
          {[false, true].map((reply) => (
            <span key={String(reply)} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              <svg width="26" height="12" aria-hidden="true">
                <path d="M0 6H21" stroke="currentColor" strokeWidth="2.5" strokeDasharray={reply ? "4 3" : undefined} />
                <path d="M18 1L26 6L18 11Z" fill="currentColor" />
              </svg>
              {(board.turn() === "w") !== reply ? "White" : "Black"} {reply ? "reply" : "move"}
            </span>
          ))}
        </Typography>
      )}
      <List sx={{ width: "100%", padding: 0 }}>
        {engineLines.map((line) => (
          <LineEvaluation
            key={line.multiPv}
            line={line}
            showArrowRank={showEngineArrows && arrowMode !== "review"}
          />
        ))}
      </List>
    </Grid>
  );
}
