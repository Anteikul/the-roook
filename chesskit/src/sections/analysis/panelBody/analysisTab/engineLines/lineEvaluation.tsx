import { freeLineAtom, appendFreeMovesAtom } from "../../../freeMove";
import { LineEval } from "@/types/eval";
import { Box, ListItem, Skeleton, Typography } from "@mui/material";
import { useAtomValue, useSetAtom } from "jotai";
import { boardAtom } from "../../../states";
import { getLineEvalLabel, moveLineUciToSan } from "@/lib/chess";
import { useChessActions } from "@/hooks/useChessActions";
import PrettyMoveSan from "@/components/prettyMoveSan";
import { STUDY_ARROW_COLORS } from "@/constants";

interface Props {
  line: LineEval;
  showArrowRank: boolean;
}

export default function LineEvaluation({ line, showArrowRank }: Props) {
  const board = useAtomValue(boardAtom);
  const freeLine = useAtomValue(freeLineAtom);
  const append = useSetAtom(appendFreeMovesAtom);
  const { addMoves } = useChessActions(boardAtom);
  const lineLabel = getLineEvalLabel(line);

  const isBlackCp =
    (line.cp !== undefined && line.cp < 0) ||
    (line.mate !== undefined && line.mate < 0);

  const showSkeleton = line.depth < 6;
  const arrowColor =
    (showArrowRank || line.multiPv === 1) && !showSkeleton
      ? STUDY_ARROW_COLORS[line.multiPv - 1]
      : undefined;

  const uciToSan = moveLineUciToSan(board.fen());
  const turn = board.turn();

  const getColorFromMoveIdx = (moveIdx: number): "w" | "b" => {
    const moveColor = moveIdx % 2 === 0 ? turn : turn === "w" ? "b" : "w";
    return moveColor;
  };

  return (
    <ListItem
      disablePadding
      data-engine-line={showSkeleton ? undefined : line.multiPv}
      sx={{
        my: 0.4,
        px: 0.6,
        py: 0.35,
        bgcolor: "action.hover",
        borderRadius: 1.5,
      }}
    >
      {arrowColor && (
        <Box
          component="span"
          title={`Board arrow ${line.multiPv}`}
          aria-label={`Board arrow ${line.multiPv}`}
          data-arrow-rank={line.multiPv}
          sx={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            bgcolor: arrowColor,
            color: "white",
            height: "1.25rem",
            minWidth: "1.25rem",
            mr: 0.65,
            borderRadius: "5px",
            fontSize: ".8rem",
            fontWeight: 700,
          }}
        >
          <span aria-hidden="true">{line.multiPv}</span>
        </Box>
      )}
      <Typography
        marginRight={1}
        marginY={0.3}
        paddingY={0.2}
        noWrap
        overflow="visible"
        width="3.5em"
        minWidth="3.5em"
        textAlign="center"
        fontSize="0.8rem"
        sx={{
          backgroundColor: isBlackCp ? "black" : "white",
          color: isBlackCp ? "white" : "black",
        }}
        borderRadius="5px"
        border="1px solid #424242"
        fontWeight="500"
      >
        {showSkeleton ? (
          <Skeleton
            variant="rounded"
            animation="wave"
            sx={{ color: "transparent" }}
          >
            placeholder
          </Skeleton>
        ) : (
          lineLabel
        )}
      </Typography>

      <Typography
        noWrap
        fontSize="0.86rem"
        sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}
      >
        {showSkeleton ? (
          <Skeleton
            variant="rounded"
            animation="wave"
            width="min(45vw, 13em)"
          />
        ) : (
          line.pv.slice(0, 8).map((uci, i) => {
            const san = uciToSan(uci);
            const moveColor = getColorFromMoveIdx(i);

            return (
              <PrettyMoveSan
                key={i}
                san={san}
                color={moveColor}
                additionalText={i < Math.min(line.pv.length, 8) - 1 ? "," : ""}
                boxProps={{
                  onClick: () => {
                    const moves = line.pv.slice(0, i + 1);
                    if (freeLine)
                      append(
                        moves.map((move) => ({
                          from: move.slice(0, 2),
                          to: move.slice(2, 4),
                          promotion: move[4],
                        }))
                      );
                    else addMoves(moves);
                  },
                  sx: {
                    cursor: "pointer",
                    ml: i ? 0.5 : 0,
                    transition: "opacity 0.2s ease-in-out",
                    "&:hover": {
                      opacity: 0.5,
                    },
                  },
                }}
              />
            );
          })
        )}
      </Typography>
    </ListItem>
  );
}
