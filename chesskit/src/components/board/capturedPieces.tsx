import { getCapturedPieces, getMaterialDifference } from "@/lib/chess";
import { Color } from "@/types/enums";
import { Box, Grid2 as Grid, Stack, Typography } from "@mui/material";
import { useMemo } from "react";
import { useAtomValue } from "jotai";
import { pieceSetAtom } from "./states";

export interface Props {
  fen: string;
  color: Color;
}

const PIECE_SCALE = 0.55;
const names: Record<string, string> = {
  P: "pawn",
  B: "bishop",
  N: "knight",
  R: "rook",
  Q: "queen",
};

export default function CapturedPieces({ fen, color }: Props) {
  const pieceSet = useAtomValue(pieceSetAtom);
  const captured = useMemo(() => getCapturedPieces(fen, color), [fen, color]);

  const materialDiff = useMemo(() => {
    const materialDiff = getMaterialDifference(fen);
    return color === Color.White ? materialDiff : -materialDiff;
  }, [fen, color]);

  return (
    <Grid
      container
      alignItems="end"
      spacing={0.7}
      size="auto"
      marginLeft={`-${0.3 * PIECE_SCALE}rem`}
    >
      <Stack direction="row" spacing={0.1} data-captured-by={color}>
        {captured.map(
          ({ piece, count }) =>
            count > 0 && (
              <Stack
                key={piece}
                direction="row"
                spacing={`-${1.2 * PIECE_SCALE}rem`}
              >
                {Array.from({ length: count }, (_, index) => (
                  <Box
                    key={index}
                    component="img"
                    src={`/piece/${pieceSet}/${piece}.svg`}
                    alt={`${piece[0] === "w" ? "White" : "Black"} ${names[piece[1]]}`}
                    draggable={false}
                    sx={{
                      width: "1.1rem",
                      height: "1.1rem",
                      objectFit: "contain",
                      filter: (theme) => {
                        const dark = theme.palette.mode === "dark";
                        if (dark !== (piece[0] === "b")) return "none";
                        const outline = dark ? "#fff" : "#333";
                        return `drop-shadow(0 0 .7px ${outline}) drop-shadow(0 0 .5px ${outline})`;
                      },
                    }}
                  />
                ))}
              </Stack>
            )
        )}
      </Stack>

      {materialDiff > 0 && (
        <Typography
          lineHeight={`${PIECE_SCALE * 1.5}rem`}
          fontSize={`${PIECE_SCALE * 1.5}rem`}
          marginLeft={0.3}
        >
          +{materialDiff}
        </Typography>
      )}
    </Grid>
  );
}
