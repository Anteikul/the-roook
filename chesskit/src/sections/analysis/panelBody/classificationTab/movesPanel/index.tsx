import { freeLineAtom, navigateFreeAtom } from "../../../freeMove";
import { Box, Typography } from "@mui/material";
import { useAtomValue, useSetAtom } from "jotai";
import { Move } from "chess.js";
import { MoveClassification } from "@/types/enums";
import { useChessActions } from "@/hooks/useChessActions";
import {
  boardAtom,
  currentPositionAtom,
  gameEvalAtom,
  navigationGameAtom,
  studyGradesAtom,
} from "../../../states";
import MoveItem from "./moveItem";

export default function MovesPanel() {
  const line = useAtomValue(navigationGameAtom);
  const review = useAtomValue(gameEvalAtom);
  const grades = useAtomValue(studyGradesAtom);
  const freeLine = useAtomValue(freeLineAtom);
  const navigate = useSetAtom(navigateFreeAtom);
  const position = useAtomValue(currentPositionAtom);
  const { goToMove } = useChessActions(boardAtom);
  if (freeLine)
    return (
      <MoveList
        moves={freeLine.steps}
        ply={freeLine.index}
        grades={freeLine.steps.map(({ legal }) =>
          legal ? grades[legal.before + legal.lan] : undefined
        )}
        onSelect={navigate}
        free
      />
    );
  const moves = line.history({ verbose: true });
  return (
    <MoveList
      moves={moves}
      ply={position.currentMoveIdx}
      onSelect={(index) => goToMove(index, line)}
      grades={moves.map(
        (move, index) =>
          review?.positions[index + 1]?.moveClassification ??
          grades[move.before + move.lan]
      )}
    />
  );
}

export function MoveList({
  moves,
  grades,
  ply,
  onSelect,
  free = false,
}: {
  free?: boolean;
  moves: Pick<Move, "color" | "before" | "san">[];
  grades: (MoveClassification | undefined)[];
  ply?: number;
  onSelect: (index: number) => void;
}) {
  const rows = new Map<number, { w?: number; b?: number }>();
  moves.forEach((move, index) => {
    const number = free
      ? rows.size +
        (move.color === "b" && moves[index - 1]?.color === "w" ? 0 : 1)
      : Number(move.before.split(" ")[5]);
    const row = rows.get(number) ?? {};
    row[move.color] = index;
    rows.set(number, row);
  });

  if (!moves.length) return null;
  return (
    <Box
      id="moves-panel"
      aria-label="Played moves"
      sx={{ overflowY: "auto", maxHeight: 250, mt: 1, scrollbarWidth: "thin" }}
    >
      {[...rows].map(([number, row]) => (
        <Box
          key={number}
          sx={{
            display: "grid",
            gridTemplateColumns: "2.5rem minmax(0, 1fr) minmax(0, 1fr)",
            gap: 0.5,
            alignItems: "center",
            bgcolor: number % 2 ? "action.hover" : undefined,
          }}
        >
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ textAlign: "center" }}
          >
            {number}.
          </Typography>
          {(["w", "b"] as const).map((side) => {
            const index = row[side];
            if (index === undefined) return <Box key={side} />;
            const move = moves[index];
            return (
              <MoveItem
                key={side}
                onSelect={() => onSelect(index + 1)}
                selected={ply === index + 1}
                san={move.san}
                moveColor={move.color}
                moveClassification={grades[index]}
              />
            );
          })}
        </Box>
      ))}
    </Box>
  );
}
