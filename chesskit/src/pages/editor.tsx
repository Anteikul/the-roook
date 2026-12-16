import WorkspaceIcon from "@/components/WorkspaceIcon";
import { PageTitle } from "@/components/pageTitle";

import {
  boardLayout,
  boardColumn,
  boardToolbar,
  boardPanel,
  Heading,
  panel,
} from "@/components/Workspace";
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  Checkbox,
  FormControlLabel,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { Chess, DEFAULT_POSITION, SQUARES } from "chess.js";
import { forwardRef, useEffect, useState } from "react";
import BoardControls from "@/components/BoardControls";
import BoardSurface from "@/components/board/BoardSurface";
import type { CustomSquareProps } from "react-chessboard/dist/chessboard/types";
import { useAtomValue } from "jotai";
import { pieceSetAtom } from "@/components/board/states";

const EditorSquare = forwardRef<HTMLDivElement, CustomSquareProps>(
  function EditorSquare({ children, style, square }, ref) {
    return (
      <div
        ref={ref}
        style={style}
        role="button"
        aria-label={square}
        tabIndex={0}
        data-cell={square}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            event.currentTarget.click();
          }
        }}
      >
        {children}
      </div>
    );
  }
);
const names: Record<string, string> = {
  k: "king",
  q: "queen",
  n: "knight",
  b: "bishop",
  r: "rook",
  p: "pawn",
};
const rights = ["K", "Q", "k", "q"];
const canCastle = (cells: string[], i: number) =>
  cells[i < 2 ? 60 : 4] === (i < 2 ? "K" : "k") &&
  cells[[63, 56, 7, 0][i]] === (i < 2 ? "R" : "r");
const decode = (fen: string) =>
  fen
    .split(" ")[0]
    .split("/")
    .join("")
    .replace(/\d/g, (count) => " ".repeat(Number(count)))
    .split("")
    .map((p) => p.trim());
const encode = (cells: string[]) =>
  Array.from({ length: 8 }, (_, i) =>
    cells
      .slice(i * 8, i * 8 + 8)
      .map((p) => p || " ")
      .join("")
      .replace(/ +/g, (row) => String(row.length))
  ).join("/");
const storage = "trevor-positions";
function inspect(fen: string) {
  try {
    const board = new Chess(fen);
    const enemy = board.findPiece({
      type: "k",
      color: board.turn() === "w" ? "b" : "w",
    })[0];
    if (!enemy || board.isAttacked(enemy, board.turn())) throw Error();
    const clauses = board.fen().split(" ");
    if (
      rights.some(
        (right, i) => clauses[2].includes(right) && !canCastle(decode(fen), i)
      )
    )
      throw Error();
    const over = board.isGameOver();
    return {
      valid: true,
      over,
    };
  } catch {
    return { valid: false, over: false };
  }
}

export default function EditorPage() {
  const pieceSet = useAtomValue(pieceSetAtom);
  const [positions, setPositions] = useState<string[]>([DEFAULT_POSITION]);
  const [cursor, setCursor] = useState(0);
  const fen = positions[cursor];
  const cells = decode(fen);
  const [placement, side, rightsField, ...tail] = fen.split(" ");
  const black = side === "b";
  const castling = rightsField === "-" ? "" : rightsField;
  const extra = tail.join(" ");
  const [piece, setPiece] = useState("");
  const [flip, setFlip] = useState(false);
  const [input, setInput] = useState("");
  const [feedback, setFeedback] = useState("");
  const [saved, setSaved] = useState<string[]>([]);
  function visit(index: number) {
    setCursor(index);
    setFeedback("");
    setInput("");
  }
  function record(value: string) {
    if (value === fen) return visit(cursor);
    const next = [...positions.slice(0, cursor + 1), value].slice(-256);
    setPositions(next);
    visit(next.length - 1);
  }
  function edit(next: string[]) {
    const allowed = rights
      .filter((r, i) => castling.includes(r) && canCastle(next, i))
      .join("");
    record([encode(next), side, allowed || "-", "- 0 1"].join(" "));
  }
  const state = inspect(fen);
  const query = "?fen=" + encodeURIComponent(fen);
  function load(value: string) {
    if (!inspect(value).valid) {
      setFeedback("Check the FEN, kings and castling rights.");
      return;
    }
    record(new Chess(value).fen());
  }
  useEffect(() => {
    const initial = new URLSearchParams(location.search).get("fen");
    if (initial) load(initial);
    try {
      const entries = JSON.parse(localStorage.getItem(storage) || "[]");
      if (Array.isArray(entries))
        setSaved(entries.filter((p) => typeof p === "string").slice(0, 40));
    } catch {
      /* Start without saved positions. */
    }
  }, []);
  const save = (items: string[]) => {
    localStorage.setItem(storage, JSON.stringify(items));
    setSaved(items);
  };
  return (
    <Box data-board-workspace="editor" sx={boardLayout}>
      <PageTitle title="Board editor" />
      <Box sx={boardColumn}>
        <BoardSurface
          id="EditorBoard"
          position={fen}
          customSquare={EditorSquare}
          boardOrientation={flip ? "black" : "white"}
          animationDuration={0}
          onPromotionCheck={() => false}
          onPieceDrop={(source, target) => {
            if (source === target) return false;
            const next = cells.slice();
            const from = SQUARES.indexOf(source);
            next[SQUARES.indexOf(target)] = cells[from];
            next[from] = "";
            edit(next);
            return true;
          }}
          onSquareClick={(square) => {
            const i = SQUARES.indexOf(square);
            edit(
              cells.map((p, n) =>
                n === i
                  ? piece === p
                    ? ""
                    : piece
                  : piece.toLowerCase() === "k" && p === piece
                    ? ""
                    : p
              )
            );
          }}
        />
        <Box sx={boardToolbar}>
          <BoardControls
            flip={() => setFlip((value) => !value)}
            first={cursor ? () => visit(0) : undefined}
            previous={cursor ? () => visit(cursor - 1) : undefined}
            next={
              cursor < positions.length - 1
                ? () => visit(cursor + 1)
                : undefined
            }
            last={
              cursor < positions.length - 1
                ? () => visit(positions.length - 1)
                : undefined
            }
            format="FEN"
            copy={() => navigator.clipboard?.writeText(fen)}
          />
        </Box>
      </Box>
      <Stack
        component="aside"
        aria-label="Editor"
        gap={2}
        sx={{ ...panel, ...boardPanel }}
      >
        <Heading icon="editor">Board editor</Heading>
        <Stack direction="row" gap={1} flexWrap="wrap" justifyContent="center">
          <Button
            startIcon={<WorkspaceIcon name="again" />}
            onClick={() => load(DEFAULT_POSITION)}
          >
            Start position
          </Button>
          <Button
            startIcon={<WorkspaceIcon name="erase" />}
            onClick={() => edit(Array(64).fill(""))}
          >
            Clear board
          </Button>
        </Stack>
        <Typography variant="body2">
          Drag a piece or select one below and tap a square. Tap it again to
          remove it.
        </Typography>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "repeat(6,1fr)",
            gap: 0.6,
          }}
        >
          {Array.from("KQRBNPkqrbnp", (p) => (
            <ButtonBase
              key={p}
              aria-label={
                (p.toUpperCase() === p ? "White " : "Black ") +
                names[p.toLowerCase()]
              }
              aria-pressed={piece === p}
              onClick={() => setPiece(p)}
              sx={{
                aspectRatio: 1,
                bgcolor: piece === p ? "#fff" : "#bdbdbd",
                boxShadow: piece === p ? "inset 0 0 0 3px #626262" : "none",
                borderRadius: 1,
              }}
            >
              <Box
                component="span"
                sx={{
                  width: "96%",
                  height: "96%",
                  background: `center / contain no-repeat url(/piece/${pieceSet}/${p.toLowerCase() === p ? "b" : "w"}${p.toUpperCase()}.svg)`,
                }}
              />
            </ButtonBase>
          ))}
        </Box>
        <Button
          startIcon={<WorkspaceIcon name="erase" />}
          variant={piece ? "outlined" : "contained"}
          onClick={() => setPiece("")}
        >
          Eraser
        </Button>
        <Stack direction="row" gap={1}>
          {["White", "Black"].map((side, i) => (
            <Button
              key={side}
              fullWidth
              variant={black === !!i ? "contained" : "outlined"}
              onClick={() => {
                record(
                  [placement, i ? "b" : "w", rightsField, "- 0 1"].join(" ")
                );
              }}
            >
              {side} to move
            </Button>
          ))}
        </Stack>
        <Typography variant="body2">Castling rights</Typography>
        <Stack direction="row" flexWrap="wrap">
          {rights.map((r, i) => (
            <FormControlLabel
              key={r}
              label={r}
              control={
                <Checkbox
                  size="small"
                  disabled={!canCastle(cells, i)}
                  checked={castling.includes(r)}
                  onChange={(_, checked) => {
                    const allowed = rights
                      .filter((q) => (q === r ? checked : castling.includes(q)))
                      .join("");
                    record([placement, side, allowed || "-", extra].join(" "));
                  }}
                />
              }
            />
          ))}
        </Stack>
        {!state.valid && (
          <Alert severity="info">
            Both kings must be present. Check pawn placement and the side to
            move.
          </Alert>
        )}
        <TextField
          label="FEN"
          multiline
          size="small"
          value={input || fen}
          onChange={(e) => setInput(e.target.value)}
          onFocus={(e) => e.target.select()}
        />
        {input && <Button onClick={() => load(input.trim())}>Apply FEN</Button>}
        {feedback && <Typography role="status">{feedback}</Typography>}
        <Stack direction="row" gap={1} flexWrap="wrap">
          <Button
            variant="contained"
            disabled={!state.valid || !!input}
            href={"/" + query}
          >
            Analyze position
          </Button>
          <Button
            disabled={!state.valid || state.over || !!input}
            href={"/online" + query}
          >
            Play online
          </Button>
          <Button
            startIcon={<WorkspaceIcon name="link" />}
            disabled={!state.valid || !!input}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(
                  location.origin + "/" + query
                );
                setFeedback("Link copied.");
              } catch {
                setFeedback("Clipboard unavailable. Copy the FEN above.");
              }
            }}
          >
            Share position
          </Button>
          <Button
            startIcon={<WorkspaceIcon name="library" />}
            disabled={!state.valid || !!input || saved.includes(fen)}
            onClick={() => save([fen, ...saved].slice(0, 40))}
          >
            Save position
          </Button>
        </Stack>
        {!!saved.length && (
          <Typography component="h2" fontWeight={700}>
            Saved on this device
          </Typography>
        )}
        {saved.map((entry, i) => (
          <Stack key={entry} direction="row" alignItems="center" gap={1}>
            <Button
              onClick={() => load(entry)}
              sx={{ flex: 1, minWidth: 0, textTransform: "none" }}
            >
              <Typography variant="caption" noWrap>
                {i + 1}. {entry}
              </Typography>
            </Button>
            <Button
              color="error"
              onClick={() => save(saved.filter((p) => p !== entry))}
            >
              Remove
            </Button>
          </Stack>
        ))}
      </Stack>
    </Box>
  );
}
