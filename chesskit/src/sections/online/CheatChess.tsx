import { ENGINE_PATHS } from "@/constants";
import { useAtomValue } from "jotai";
import EnginePicker from "../engineSettings/EnginePicker";
import { engineNameAtom } from "../analysis/states";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import { inset, Heading } from "@/components/Workspace";
import WorkspaceIcon from "@/components/WorkspaceIcon";

type Side = "w" | "b";
type Counts = Record<Side, number>;
export type Scorecard = {
  locked: Record<Side, boolean>;
  totals: Counts;
  reveal?: { used: Counts; guesses: Counts };
};
export type Advice = { room: string; ply: number; uci: string; san: string };
export function ModePicker({
  cheat,
  onChange,
}: {
  cheat: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <Stack gap={1.25}>
      <Box
        role="group"
        aria-label="Game mode"
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(2,minmax(0,1fr))",
          gap: 0.6,
          bgcolor: "action.hover",
          borderRadius: 2.5,
          p: 0.55,
        }}
      >
        {[false, true].map((value) => (
          <Button
            key={String(value)}
            aria-pressed={cheat === value}
            color={cheat === value ? "primary" : "inherit"}
            sx={{
              bgcolor: cheat === value ? "background.paper" : "transparent",
              boxShadow: cheat === value ? 1 : 0,
              px: 0.5,
              fontSize: { xs: ".79rem", sm: ".9rem" },
            }}
            onClick={() => onChange(value)}
          >
            {value ? "Cheat Chess" : "Standard"}
          </Button>
        ))}
      </Box>
      <Typography variant="body2" color="text.secondary">
        {cheat
          ? "Both players can ask Stockfish on every turn. After the game, guess how many moves your opponent used help on."
          : "Play without hints. Share a private invitation or list your game in the lobby."}
      </Typography>
    </Stack>
  );
}

export function HintBox({
  fen,
  room,
  ply,
  enabled,
  ourTurn,
  advice,
  onAdvice,
  record,
  play,
}: {
  fen: string;
  room: string;
  ply: number;
  enabled: boolean;
  ourTurn: boolean;
  advice?: Advice;
  onAdvice: (hint: Advice) => void;
  record: () => Promise<unknown>;
  play: (uci: string) => void;
}) {
  const engine = useAtomValue(engineNameAtom);
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState("");
  const task = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      task.current?.abort();
    },
    []
  );
  async function ask() {
    if (!enabled || !ourTurn || task.current) return;
    const controller = new AbortController();
    task.current = controller;
    const { signal } = controller;
    setThinking(true);
    setError("");
    try {
      const uci = await bestMove(fen, signal, ENGINE_PATHS[engine]);
      if (signal.aborted) return;
      const move = new Chess(fen).move(uci);
      await record();
      if (!signal.aborted)
        onAdvice({ room, ply, uci: move.lan, san: move.san });
    } catch (problem) {
      if (!signal.aborted)
        setError(
          problem instanceof Error
            ? problem.message
            : "Hint unavailable. Try again."
        );
    } finally {
      if (!signal.aborted) {
        setThinking(false);
        task.current = null;
      }
    }
  }
  return (
    <Stack sx={{ ...inset, bgcolor: "action.selected" }} gap={1}>
      <Stack
        direction="row"
        gap={1}
        alignItems="center"
        justifyContent="space-between"
        flexWrap="wrap"
      >
        <Heading sub icon="cheat">
          Cheat Chess
        </Heading>
        {!ourTurn ? (
          <Typography variant="body2">Opponent’s turn</Typography>
        ) : advice ? (
          <Button
            variant="contained"
            disabled={!enabled}
            onClick={() => play(advice.uci)}
          >
            Play {advice.san}
          </Button>
        ) : (
          <Button
            variant="contained"
            disabled={!enabled || thinking}
            onClick={ask}
            startIcon={
              thinking ? (
                <CircularProgress size={15} />
              ) : (
                <WorkspaceIcon name="hint" />
              )
            }
          >
            {thinking ? "Thinking…" : "Ask Stockfish"}
          </Button>
        )}
      </Stack>
      <EnginePicker disabled={thinking || Boolean(advice)} />
      {advice && ourTurn ? (
        <Typography role="status" data-advice={advice.uci} fontWeight={700}>
          Stockfish suggests {advice.san} · {advice.uci.slice(0, 2)} →{" "}
          {advice.uci.slice(2, 4)}
        </Typography>
      ) : (
        <Typography variant="body2" color="text.secondary">
          Each move with a hint counts once, even if you play something else.
        </Typography>
      )}
      {error && <Alert severity="error">{error}</Alert>}
    </Stack>
  );
}

// One bounded, single-thread search on demand. No position is sent to an engine service.
function bestMove(fen: string, signal: AbortSignal, path: string) {
  return new Promise<string>((resolve, reject) => {
    const worker = new Worker(path);
    const fail = () => finish();
    const timeout = setTimeout(fail, 15000);
    function finish(move?: string) {
      clearTimeout(timeout);
      signal.removeEventListener("abort", fail);
      worker.terminate();
      if (move) resolve(move);
      else reject(new Error("Stockfish couldn't finish. Try again."));
    }
    signal.addEventListener("abort", fail, { once: true });
    worker.onerror = fail;
    worker.onmessage = (event) => {
      const line = String(event.data).trim();
      if (line === "uciok") worker.postMessage("isready");
      else if (line === "readyok") {
        worker.postMessage("position fen " + fen);
        worker.postMessage("go depth 16 movetime 700");
      } else if (line.startsWith("bestmove ")) finish(line.split(/\s+/)[1]);
    };
    worker.postMessage("uci");
  });
}

export function GuessBox({
  score,
  error,
  side,
  pending,
  submit,
}: {
  score: Scorecard;
  error: string;
  side: Side;
  pending: boolean;
  submit: (count: number) => void;
}) {
  const [value, setValue] = useState("");
  const other = side === "w" ? "b" : "w";
  const max = score.totals[other];
  const result = score.reveal;
  const delta = (who: Side) =>
    result
      ? Math.abs(result.guesses[who] - result.used[who === "w" ? "b" : "w"])
      : 0;
  const [dismissed, setDismissed] = useState<boolean | null>(null);
  const revealed = Boolean(result);
  const locked = score.locked[side];
  const valid = /^\d+$/.test(value) && Number(value) <= max;
  const title = result
    ? "Guessing results"
    : locked
      ? "Guess locked"
      : "Guess the hints";
  return (
    <>
      <Button
        startIcon={<WorkspaceIcon name="cheat" />}
        variant="outlined"
        onClick={() => setDismissed(null)}
      >
        {result
          ? "View results"
          : locked
            ? "View guess status"
            : "Make a guess"}
      </Button>
      <Dialog
        open={dismissed !== revealed}
        onClose={() => setDismissed(revealed)}
        maxWidth="xs"
        fullWidth
        aria-labelledby="guess-heading"
      >
        <DialogTitle id="guess-heading" sx={{ textAlign: "center", pb: 1 }}>
          <Stack alignItems="center" spacing={0.75} component="span">
            <Box
              component="span"
              sx={{
                color: "primary.main",
                display: "flex",
                alignItems: "center",
                gap: 0.75,
                fontSize: ".85rem",
              }}
              aria-hidden="true"
            >
              <WorkspaceIcon name="cheat" /> Cheat Chess
            </Box>
            <span>{title}</span>
          </Stack>
        </DialogTitle>
        <DialogContent>
          <Stack gap={1.5} alignItems="stretch" textAlign="center">
            {result ? (
              <>
                <Typography role="status" fontWeight={700} color="primary.main">
                  {delta(side) === delta(other)
                    ? "Equally close!"
                    : delta(side) < delta(other)
                      ? "You won the guessing round!"
                      : "Your opponent guessed closer."}
                </Typography>
                {([other, side] as const).map((who) => (
                  <Box key={who} sx={{ ...inset, bgcolor: "action.selected" }}>
                    <Typography variant="body2" fontWeight={700}>
                      {who === side ? "You" : "Opponent"} · {result.used[who]}{" "}
                      of {score.totals[who]}{" "}
                      {score.totals[who] === 1 ? "move" : "moves"} assisted
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {who === side ? "Opponent guessed" : "You guessed"}{" "}
                      {result.guesses[who === side ? other : side]}
                    </Typography>
                  </Box>
                ))}
              </>
            ) : locked ? (
              <Typography role="status">Waiting for your opponent.</Typography>
            ) : (
              <Stack
                component="form"
                id="guess-form"
                gap={2}
                noValidate
                onSubmit={(event) => {
                  event.preventDefault();
                  if (valid && !pending) submit(Number(value));
                }}
              >
                <Typography>
                  {max === 1
                    ? "Did your opponent use a hint on their only move? Enter 0 or 1."
                    : `How many of your opponent’s ${max} moves used a hint?`}
                </Typography>
                <TextField
                  fullWidth
                  label="Your guess"
                  value={value}
                  error={!!value && !valid}
                  helperText={
                    !!value && !valid
                      ? `Enter a whole number from 0 to ${max}.`
                      : "Both guesses are revealed together."
                  }
                  slotProps={{
                    htmlInput: {
                      inputMode: "numeric",
                      style: {
                        textAlign: "center",
                        fontSize: "1.5rem",
                        fontWeight: 700,
                      },
                    },
                  }}
                  onChange={(event) => setValue(event.target.value)}
                />
                {error && <Alert severity="error">{error}</Alert>}
              </Stack>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ justifyContent: "center", pb: 2, px: 2 }}>
          <Button onClick={() => setDismissed(revealed)}>Close</Button>
          {!locked && !result && (
            <Button
              variant="contained"
              type="submit"
              form="guess-form"
              disabled={pending || !valid}
            >
              Lock guess
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </>
  );
}
