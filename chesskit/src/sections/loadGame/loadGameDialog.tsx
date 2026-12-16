import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  List,
  TextField,
  Typography,
} from "@mui/material";
import { Chess } from "chess.js";
import { useEffect, useRef, useState } from "react";
import { useSetAtom } from "jotai";
import { boardOrientationAtom } from "../analysis/states";
import {
  detectInput,
  importGame,
  parseGame,
  type ImportResult,
} from "./importGame";
import { GameItem } from "./gameItem";

interface Props {
  open: boolean;
  onClose: () => void;
  setGame: (game: Chess, ply?: number) => Promise<void>;
}
type Results = Extract<ImportResult, { groups: unknown }>;

function hint(value: string) {
  if (value.trim()) {
    try {
      const input = detectInput(value);
      if (input.kind === "Player")
        return "Recent games on " + input.sites.join(" and ");
      return input.kind;
    } catch {
      /* Wait for the complete input before showing an error. */
    }
  }
  return "Chess.com, Lichess, finished online games, PGN, FEN or moves";
}

export default function NewGameDialog({ open, onClose, setGame }: Props) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [results, setResults] = useState<Results>();
  const [loading, setLoading] = useState(false);
  const orient = useSetAtom(boardOrientationAtom);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  function change(value: string) {
    setText(value);
    setResults(undefined);
    setError("");
  }
  function close() {
    request.current?.abort();
    request.current = null;
    setLoading(false);
    change("");
    onClose();
  }
  async function load(selected?: { pgn: string; white: boolean }) {
    if (request.current || !text.trim()) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError("");
    try {
      const result: ImportResult = selected
        ? { game: parseGame(selected.pgn), white: selected.white }
        : await importGame(detectInput(text), controller.signal);
      if (controller.signal.aborted) return;
      if ("groups" in result) {
        setResults(result);
        return;
      }
      await setGame(result.game, result.ply);
      if (controller.signal.aborted) return;
      orient(result.white);
      close();
    } catch (err) {
      if (!controller.signal.aborted)
        setError(err instanceof Error ? err.message : "Could not load game.");
    } finally {
      if (request.current === controller) {
        request.current = null;
        setLoading(false);
      }
    }
  }
  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth="sm">
      <DialogTitle>Load a game</DialogTitle>
      <DialogContent>
        <TextField
          autoFocus
          fullWidth
          multiline
          minRows={4}
          maxRows={9}
          margin="dense"
          label="Link, username, PGN, FEN or moves"
          placeholder="Paste a game or position, or enter a player name"
          value={text}
          disabled={loading}
          error={!!error}
          helperText={hint(text)}
          slotProps={{ htmlInput: { spellCheck: false } }}
          onChange={(event) => change(event.target.value)}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              void load();
            }
          }}
        />
        {error && (
          <Alert severity="error" sx={{ mt: 1 }}>
            {error}
          </Alert>
        )}
        {results?.groups.map(({ site, games }) => (
          <Box key={site} sx={{ mt: 2 }}>
            <Typography fontWeight={700}>
              {site} · {results.username}
            </Typography>
            <List>
              {games.map((game) => {
                const white =
                  game.black.name.toLowerCase() !==
                  results.username.toLowerCase();
                return (
                  <GameItem
                    key={game.id}
                    game={game}
                    perspectiveUserColor={white ? "white" : "black"}
                    onClick={() => void load({ pgn: game.pgn, white })}
                  />
                );
              })}
            </List>
          </Box>
        ))}
      </DialogContent>
      <DialogActions sx={{ px: 2, pb: 2, flexWrap: "wrap" }}>
        <Button component="label" disabled={loading} sx={{ mr: "auto" }}>
          Open file
          <input
            hidden
            type="file"
            accept=".pgn,.fen,.txt"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              try {
                change(await file.text());
              } catch {
                setError("Could not read this file.");
              }
            }}
          />
        </Button>
        <Button onClick={close}>Cancel</Button>
        <Button
          variant="contained"
          disabled={loading || !text.trim()}
          onClick={() => void load()}
        >
          {loading ? "Loading…" : "Load"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
