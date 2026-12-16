import { Color } from "@/types/enums";
import { Player } from "@/types/game";
import PlayerIcon from "./PlayerIcon";
import { Box, Grid2 as Grid, Stack, Typography } from "@mui/material";
import CapturedPieces from "./capturedPieces";
import { PrimitiveAtom, useAtomValue } from "jotai";
import { Chess } from "chess.js";
import { useMemo } from "react";
import { getPaddedNumber } from "@/lib/helpers";

export interface Props {
  activeSide?: "w" | "b" | null;
  clocks?: Partial<Record<"w" | "b", React.ReactNode>>;
  player: Player;
  color: Color;
  gameAtom: PrimitiveAtom<Chess>;
}

export default function PlayerHeader({
  color,
  player,
  gameAtom,
  activeSide,
  clocks,
}: Props) {
  const game = useAtomValue(gameAtom);

  const gameFen = game.fen();
  const turn =
    activeSide === undefined
      ? game.isGameOver()
        ? null
        : game.turn()
      : activeSide;
  const active = turn === color;
  const dimmed = !!turn && !active;
  const white = color === Color.White;

  const clock = useMemo(() => {
    if (activeSide !== undefined) return;
    const turn = game.turn();

    if (turn === color) {
      const history = game.history({ verbose: true });
      const previousFen = history.at(-1)?.before;

      const comment = game
        .getComments()
        .find(({ fen }) => fen === previousFen)?.comment;

      return getClock(comment);
    }

    const comment = game.getComment();
    return getClock(comment);
  }, [game, color, activeSide]);

  return (
    <Grid
      container
      justifyContent="space-between"
      alignItems="center"
      size={12}
      wrap="nowrap"
      gap={1}
      data-player={color}
      data-active={active}
      role="group"
      aria-current={active ? "true" : undefined}
      aria-label={white ? "White" : "Black"}
      sx={{
        opacity: dimmed ? 0.58 : 1,
        filter: dimmed ? "grayscale(1)" : "none",
        "@media (prefers-reduced-motion: no-preference)": {
          transition: "opacity 150ms, filter 150ms",
        },
      }}
      minHeight={40}
    >
      <Stack direction="row" alignItems="center" minWidth={0}>
        <PlayerIcon
          key={player.avatarUrl}
          side={color}
          avatarUrl={player.avatarUrl}
          name={player.name}
        />

        <Stack marginLeft={1} minWidth={0}>
          <Stack direction="row">
            <Typography
              noWrap
              title={player.name}
              fontWeight={650}
              fontSize="0.9rem"
            >
              {player.name}
            </Typography>

            {player.rating && (
              <Typography marginLeft={0.5} fontSize="0.9rem" fontWeight="200">
                ({player.rating})
              </Typography>
            )}
          </Stack>

          <CapturedPieces fen={gameFen} color={color} />
        </Stack>
      </Stack>

      <Stack direction="row" gap={1} alignItems="center" flexShrink={0}>
        {(clocks?.[color] || clock) && (
          <Box
            data-clock={color}
            sx={{
              minWidth: { xs: 82, sm: 108 },
              height: 40,
              px: 1.15,
              display: "grid",
              placeItems: "center",
              borderRadius: 2,
              backgroundColor: white ? "#fff" : "#050505",
              color: white ? "#050505" : "#fff",
              border: "1px solid",
              borderColor: "divider",
              fontSize: { xs: "1.12rem", sm: "1.38rem" },
              letterSpacing: "-.025em",
              fontWeight: 700,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {clocks?.[color] ??
              (clock && (
                <>
                  {clock.hours ? `${clock.hours}:` : ""}
                  {getPaddedNumber(clock.minutes)}:
                  {getPaddedNumber(clock.seconds)}
                  {clock.hours || clock.minutes || clock.seconds > 20
                    ? ""
                    : `.${clock.tenths}`}
                </>
              ))}
          </Box>
        )}
      </Stack>
    </Grid>
  );
}

const getClock = (comment: string | undefined) => {
  if (!comment) return undefined;

  const match = comment.match(/\[%clk (\d+):(\d+):(\d+)(?:\.(\d*))?\]/);
  if (!match) return undefined;

  return {
    hours: parseInt(match[1]),
    minutes: parseInt(match[2]),
    seconds: parseInt(match[3]),
    tenths: match[4] ? Number(match[4][0]) : 0,
  };
};
