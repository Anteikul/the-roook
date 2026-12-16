import BoardControls from "@/components/BoardControls";
import { MoveList } from "@/sections/analysis/panelBody/classificationTab/movesPanel";
import { useOnlineGrades } from "@/sections/online/useOnlineGrades";
import { playIllegalMoveSound, playSoundFromMove } from "@/lib/sounds";
import {
  Heading,
  boardLayout,
  boardColumn,
  boardToolbar,
  boardPanel,
  panel,
  inset,
} from "@/components/Workspace";
import {
  ModePicker,
  HintBox,
  GuessBox,
  type Advice,
  type Scorecard,
} from "@/sections/online/CheatChess";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Divider,
  Dialog,
  DialogTitle,
  DialogActions,
  DialogContent,
  FormControlLabel,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { Chess } from "chess.js";
import { atom, useAtomValue } from "jotai";
import { useRouter } from "next/router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import WorkspaceIcon from "@/components/WorkspaceIcon";
import Board from "@/components/board";
import { PageTitle } from "@/components/pageTitle";
import { useChessActions } from "@/hooks/useChessActions";
import { useGameDatabase } from "@/hooks/useGameDatabase";
import { Color } from "@/types/enums";

type RatingMode = "off" | "mine" | "both";
const boardAtom = atom(new Chess());
const api = "/api/online/rooms";
type Side = "w" | "b";
type Room = {
  ratings: RatingMode;
  cheat: boolean;
  scorecard: Scorecard | null;
  id: string;
  revision: number;
  white: string | null;
  black: string | null;
  side: Side | null;
  fen: string;
  pgn: string;
  turn: Side;
  moves: string[];
  untimed: boolean;
  clocks: Record<Side, number>;
  incrementMs: number;
  active: boolean;
  result: string | null;
  reason: string | null;
  drawOffer: Side | null;
  rematchOffer: Side | null;
  canRematch: boolean;
  rematchId: string | null;
};
type RecentGames = {
  cheat: number;
  id: string;
  white: string | null;
  black: string | null;
  result: string | null;
  started: number | null;
  created: number;
}[];
type LobbyRoom = {
  cheat: number;
  id: string;
  opponent: string;
  white: string | null;
  black: string | null;
  active: number;
  initialMs: number;
  incrementMs: number;
};

async function request<T>(url: string, payload?: object): Promise<T> {
  const response = await fetch(
    url,
    payload
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      : undefined
  );
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Unable to connect.");
  return data;
}

function clockText(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

// Clock updates must not re-render the board or interrupt an in-flight drag.
function GameClock({
  side,
  receivedAt,
  current,
  endpoint,
  setSnapshot,
}: {
  side: Side;
  receivedAt: number;
  current: Room;
  endpoint: string;
  setSnapshot: (snapshot: Room) => void;
}) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    setElapsed(0);
    if (!current.active || current.turn !== side) return;
    let cancelled = false;
    let checking = false;
    let retryAt = 0;
    const began = receivedAt;
    const timer = setInterval(() => {
      const ms = performance.now() - began;
      setElapsed(ms);
      if (
        !current.side ||
        ms < current.clocks[current.turn] ||
        checking ||
        ms < retryAt
      )
        return;
      checking = true;
      request<Room>(endpoint + "/clock", {})
        .then((next) => {
          if (!cancelled) setSnapshot(next);
        })
        .catch(() => {
          checking = false;
          retryAt = ms + 2000;
        });
    }, 200);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [current, endpoint, setSnapshot, side, receivedAt]);
  const running = current.active && current.turn === side;
  return (
    <span
      role="timer"
      aria-label={side === "w" ? "White clock" : "Black clock"}
    >
      {clockText(current.clocks[side] - (running ? elapsed : 0))}
    </span>
  );
}

function GradePicker({
  mode,
  change,
  disabled = false,
}: {
  mode: RatingMode;
  change: (value: RatingMode) => void;
  disabled?: boolean;
}) {
  return (
    <TextField
      fullWidth
      size="small"
      label="Move ratings"
      select
      value={mode}
      disabled={disabled}
      helperText={
        mode === "mine"
          ? "Each player sees only their own move ratings."
          : "Applies to both players."
      }
      onChange={(event) => change(event.target.value as RatingMode)}
    >
      <MenuItem value="off">Off</MenuItem>
      <MenuItem value="mine">My moves</MenuItem>
      <MenuItem value="both">Both sides</MenuItem>
    </TextField>
  );
}

export default function OnlinePage() {
  const router = useRouter();
  const id =
    typeof router.query.game === "string" &&
    /^[a-f0-9]{32}$/.test(router.query.game)
      ? router.query.game
      : "";
  const endpoint = id ? `${api}/${id}` : api;
  const [room, setRoom] = useState<Room | null>(null);
  const [lobby, setLobby] = useState<LobbyRoom[]>([]);
  const [recent, setRecent] = useState<RecentGames>([]);
  const [filter, setFilter] = useState("");
  const [name, setName] = useState("");
  const [side, setSide] = useState("random");
  const [time, setTime] = useState("5+3");
  const [fen, setFen] = useState("");
  const [cheat, setCheat] = useState(false);
  const [hint, setHint] = useState<Advice>();
  const [published, setPublished] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const [confirmExit, setConfirmExit] = useState<string>();
  const [connected, setConnected] = useState(false);
  const receivedVersion = useRef<Pick<Room, "id" | "revision"> | null>(null);
  const priorRoom = useRef<Room | null>(null);
  const receivedPgn = useRef("");
  const dialogBusy = useRef(false);
  const { setPgn, reset: resetBoard } = useChessActions(boardAtom);
  const { addGame, isReady: libraryReady } = useGameDatabase();
  const current = room?.id === id ? room : null;
  const board = useAtomValue(boardAtom);
  const [receivedAt, setReceivedAt] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [reviewPly, setReviewPly] = useState<number | null>(null);
  const count = current?.moves.length ?? 0;
  const ply = reviewPly ?? count;
  const [ratings, setRatings] = useState<RatingMode>("off");
  const { moves, grades, position } = useOnlineGrades(
    board,
    current?.id,
    current?.ratings === "mine"
      ? (current.side ?? "off")
      : (current?.ratings ?? "off"),
    ply
  );
  const orientation =
    (current?.side === "b") !== flipped ? Color.Black : Color.White;
  const viewedBoard = useMemo(() => {
    if (reviewPly === null || !moves[reviewPly]) return boardAtom;
    return atom(new Chess(moves[reviewPly].before));
  }, [reviewPly, moves]);
  const viewMove = (index: number) => {
    if (index < 0 || index > count) return;
    if (index && index !== ply && moves[index - 1])
      playSoundFromMove(moves[index - 1].san);
    setReviewPly(index === count ? null : index);
  };

  useEffect(() => {
    setName(localStorage.getItem("online-player-name") ?? "");
    const initial = new URLSearchParams(location.search).get("fen");
    if (initial) setFen(initial);
  }, []);

  const setSnapshot = useCallback(
    (snapshot: Room) => {
      const previous = receivedVersion.current;
      if (previous?.id === snapshot.id && previous.revision > snapshot.revision)
        return;
      if (
        snapshot.side &&
        snapshot.rematchId &&
        priorRoom.current?.id === snapshot.id &&
        !priorRoom.current.rematchId
      ) {
        window.location.assign("/online?game=" + snapshot.rematchId);
      }
      // POST and the event stream can deliver the same move in either order.
      // Compare against the last applied position so duplicate events and reloads stay silent.
      const prior = priorRoom.current;
      if (
        prior?.id === snapshot.id &&
        snapshot.moves.length > prior.moves.length
      ) {
        playSoundFromMove(snapshot.moves[snapshot.moves.length - 1]);
      }
      if (prior?.id !== snapshot.id) {
        setFlipped(false);
        setReviewPly(null);
      }
      setReceivedAt(performance.now());
      priorRoom.current = snapshot;
      receivedVersion.current = {
        id: snapshot.id,
        revision: snapshot.revision,
      };
      if (receivedPgn.current !== snapshot.pgn) {
        receivedPgn.current = snapshot.pgn;
        if (snapshot.moves.length) setPgn(snapshot.pgn);
        else resetBoard({ fen: snapshot.fen, noHeaders: true });
      }
      setRoom(snapshot);
    },
    [setPgn, resetBoard]
  );

  const refreshLobby = useCallback(async () => {
    setError("");
    try {
      const [open, games] = await Promise.all([
        request<LobbyRoom[]>(api),
        request<RecentGames>("/api/online/recent"),
      ]);
      setLobby(open);
      setRecent(games);
    } catch (problem) {
      setError((problem as Error).message);
    }
  }, []);

  useEffect(() => {
    if (!router.isReady) return;
    if (!id) {
      void refreshLobby();
      return;
    }
    let ignore = false;
    const events = new EventSource(endpoint + "/events");
    events.onmessage = ({ data }) => {
      if (ignore) return;
      setConnected(true);
      setError("");
      setSnapshot(JSON.parse(data));
    };
    events.onerror = () => {
      if (ignore) return;
      setConnected(false);
      if (events.readyState === EventSource.CLOSED) {
        request<Room>(endpoint).catch((problem) => {
          if (!ignore) setError(problem.message);
        });
      }
    };
    return () => {
      ignore = true;
      events.close();
      setConnected(false);
    };
  }, [id, endpoint, refreshLobby, router.isReady, setSnapshot]);

  const submit = async (action: string, payload: object) => {
    if (dialogBusy.current) return false;
    dialogBusy.current = true;
    setPending(true);
    setError("");
    try {
      const updated = await request<Room>(endpoint + action, payload);
      setSnapshot(updated);
      if (!id)
        await router.push({ pathname: "/online", query: { game: updated.id } });
      if ("name" in payload)
        localStorage.setItem("online-player-name", name.trim());
      return true;
    } catch (problem) {
      setError((problem as Error).message);
      return false;
    } finally {
      dialogBusy.current = false;
      setPending(false);
    }
  };

  const copy = async (value: string, description: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setNotice(description);
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };

  const advice =
    current?.cheat &&
    current.active &&
    current.side === current.turn &&
    hint?.room === current.id &&
    hint.ply === current.moves.length
      ? hint
      : undefined;
  const offer = current?.result ? current.rematchOffer : current?.drawOffer;
  const actionName = current?.result ? "rematch" : "draw";
  const history = recent.filter((game) =>
    [game.white, game.black, game.result]
      .join(" ")
      .toLowerCase()
      .includes(filter.toLowerCase())
  );
  const nameInput = (
    <TextField
      fullWidth
      size={id ? "small" : "medium"}
      label="Your name"
      value={name}
      onChange={(event) => setName(event.target.value)}
      required
      slotProps={{ htmlInput: { maxLength: 28 } }}
    />
  );

  const messages = (
    <>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      {notice && (
        <Alert severity="success" onClose={() => setNotice("")} sx={{ mb: 2 }}>
          {notice}
        </Alert>
      )}
    </>
  );

  return (
    <Box sx={{ height: current ? "100%" : "auto" }}>
      <PageTitle title="Online" />
      {!current && messages}
      {!id && (
        <Box
          sx={{
            display: "grid",
            gap: 4,
            maxWidth: 1040,
            mx: "auto",
            alignItems: "start",
            gridTemplateColumns: { xs: "minmax(0,1fr)", md: "1fr 1fr" },
          }}
        >
          <Stack
            component="form"
            direction="column"
            gap={2}
            sx={panel}
            onSubmit={(event) => {
              event.preventDefault();
              const [minutes, increment] = time.split("+").map(Number);
              void submit("", {
                name,
                side,
                minutes,
                increment,
                public: published,
                ratings,
                cheat,
                fen,
              });
            }}
          >
            <Heading icon="online">Play online</Heading>
            <ModePicker cheat={cheat} onChange={setCheat} />
            {nameInput}
            <Box
              sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.5 }}
            >
              <TextField
                label="Play as"
                select
                value={side}
                onChange={(event) => setSide(event.target.value)}
              >
                <MenuItem value="random">Random</MenuItem>
                <MenuItem value="white">White</MenuItem>
                <MenuItem value="black">Black</MenuItem>
              </TextField>
              <TextField
                label="Time control"
                select
                value={time}
                onChange={(event) => setTime(event.target.value)}
              >
                <MenuItem value="0+0">Untimed</MenuItem>
                {["1+0", "3+2", "5+3", "10+5", "15+10", "30+0"].map((item) => (
                  <MenuItem key={item} value={item}>
                    {item}
                  </MenuItem>
                ))}
              </TextField>
            </Box>
            <GradePicker mode={ratings} change={setRatings} />
            <TextField
              label="Starting position (optional FEN)"
              value={fen}
              onChange={(event) => setFen(event.target.value)}
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={published}
                  onChange={(_, checked) => setPublished(checked)}
                />
              }
              label="List this game in the public lobby"
            />
            <Button type="submit" variant="contained" disabled={pending}>
              {cheat ? "Create Cheat Chess game" : "Create game"}
            </Button>
          </Stack>
          <Stack gap={1.5} sx={panel}>
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
            >
              <Heading sub icon="online">
                Open games
              </Heading>
              <Button
                startIcon={<WorkspaceIcon name="again" />}
                onClick={refreshLobby}
              >
                Refresh
              </Button>
            </Stack>
            {lobby.length ? (
              lobby.map((entry) => (
                <Button
                  key={entry.id}
                  sx={{
                    ...inset,
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 1,
                    overflowWrap: "anywhere",
                    textAlign: "left",
                  }}
                  onClick={() =>
                    router.push({
                      pathname: "/online",
                      query: { game: entry.id },
                    })
                  }
                >
                  <Chip
                    size="small"
                    label={entry.cheat ? "Cheat Chess" : "Standard"}
                  />
                  {entry.active
                    ? `Watch ${entry.white} vs ${entry.black}`
                    : `${entry.opponent} · ${entry.initialMs === 0 ? "Untimed" : `${entry.initialMs / 60_000}+${entry.incrementMs / 1000}`}`}
                </Button>
              ))
            ) : (
              <Stack sx={{ ...inset, py: 4 }} alignItems="center" gap={1}>
                <Box sx={{ color: "primary.main", "& svg": { fontSize: 32 } }}>
                  <WorkspaceIcon name="online" />
                </Box>
                <Typography fontWeight={700}>No open games yet</Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  textAlign="center"
                >
                  Create a public game to appear here or invite a friend with a
                  private link.
                </Typography>
              </Stack>
            )}
            {!!recent.length && (
              <>
                <Divider />
                <Heading sub icon="history">
                  Recent games on this browser
                </Heading>
                <TextField
                  size="small"
                  label="Filter by player or result"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                />
                <Box sx={{ maxHeight: 280, overflowY: "auto" }}>
                  {history.map((game) => (
                    <Button
                      key={game.id}
                      fullWidth
                      href={"/online?game=" + game.id}
                      sx={{
                        justifyContent: "space-between",
                        gap: 1,
                        textAlign: "left",
                        overflowWrap: "anywhere",
                      }}
                    >
                      <span>
                        {game.white ?? "?"} vs {game.black ?? "?"}
                        <br />
                        <small>
                          {game.cheat ? "Cheat Chess · " : ""}
                          {new Date(game.created).toLocaleDateString()}
                        </small>
                      </span>
                      <span>
                        {game.result ?? (game.started ? "Resume" : "Waiting")}
                      </span>
                    </Button>
                  ))}
                  {!history.length && (
                    <Typography>No matching games.</Typography>
                  )}
                </Box>
              </>
            )}
          </Stack>
        </Box>
      )}
      {id && !current && !error && <Typography>Connecting to game…</Typography>}
      {current && (
        <Box data-board-workspace="online" sx={boardLayout}>
          <Box sx={boardColumn}>
            <Board
              id="OnlineBoard"
              hintMove={reviewPly === null ? advice?.uci : undefined}
              activeSide={current.active ? current.turn : null}
              clocks={
                current.untimed
                  ? undefined
                  : {
                      w: (
                        <GameClock
                          side="w"
                          receivedAt={receivedAt}
                          current={current}
                          endpoint={endpoint}
                          setSnapshot={setSnapshot}
                        />
                      ),
                      b: (
                        <GameClock
                          side="b"
                          receivedAt={receivedAt}
                          current={current}
                          endpoint={endpoint}
                          setSnapshot={setSnapshot}
                        />
                      ),
                    }
              }
              canPlay={
                reviewPly === null &&
                !pending &&
                connected &&
                current.active &&
                current.side === current.turn
                  ? (current.side as Color)
                  : false
              }
              gameAtom={viewedBoard}
              currentPositionAtom={position}
              whitePlayer={{ name: current.white ?? "White" }}
              blackPlayer={{ name: current.black ?? "Black" }}
              boardOrientation={orientation}
              onMoveRequest={(move) => {
                if (
                  reviewPly !== null ||
                  dialogBusy.current ||
                  !current.active ||
                  current.side !== current.turn
                )
                  return false;
                try {
                  const trial = new Chess(current.fen).move(move);
                  void submit("/move", {
                    uci: trial.lan,
                    ply: current.moves.length,
                  });
                  return true;
                } catch {
                  playIllegalMoveSound();
                  return false;
                }
              }}
            />
            <Box sx={boardToolbar}>
              <BoardControls
                flip={() => setFlipped((value) => !value)}
                first={ply ? () => viewMove(0) : undefined}
                previous={ply ? () => viewMove(ply - 1) : undefined}
                next={ply < count ? () => viewMove(ply + 1) : undefined}
                last={ply < count ? () => viewMove(count) : undefined}
                copy={
                  count
                    ? () => void copy(current.pgn, "PGN copied.")
                    : undefined
                }
              />
            </Box>
          </Box>
          <Stack
            component="aside"
            aria-label="Online game"
            gap={1.5}
            sx={{ ...panel, ...boardPanel }}
          >
            {messages}
            {reviewPly !== null && (
              <Button
                fullWidth
                sx={{ position: "sticky", top: 0, zIndex: 2 }}
                variant="contained"
                onClick={() => viewMove(count)}
              >
                {current.active ? "Back to live game" : "Final position"} ·{" "}
                {ply}/{count}
              </Button>
            )}
            <Stack
              direction="row"
              gap={1}
              alignItems="center"
              justifyContent="space-between"
            >
              <Heading icon="online">Online game</Heading>
              <Chip
                size="small"
                label={connected ? "Connected" : "Reconnecting"}
              />
            </Stack>
            {current.untimed && (
              <Typography fontWeight={600}>Untimed</Typography>
            )}
            <GradePicker
              mode={current.ratings ?? "off"}
              disabled={
                !current.side || !!current.result || pending || !connected
              }
              change={(value) => void submit("/ratings", { ratings: value })}
            />
            <Typography variant="body2" color="text.secondary">
              {current.side
                ? `You play as ${current.side === "w" ? "White" : "Black"}`
                : current.active || current.result
                  ? "Spectating"
                  : "Choose a nickname to join"}
            </Typography>
            {!current.active && (
              <Typography role="status">
                {current.result
                  ? `${current.result === "aborted" ? "Game cancelled" : current.result}${current.reason ? " · " + current.reason : ""}`
                  : "Waiting for a second player"}
              </Typography>
            )}
            {current.cheat && !current.active && !current.result && (
              <Stack sx={{ ...inset, bgcolor: "action.selected" }} gap={1}>
                <Heading sub icon="cheat">
                  Cheat Chess
                </Heading>
                <Typography variant="body2">
                  Both players may ask Stockfish every turn. After the game,
                  guess how many moves your opponent used help on.
                </Typography>
              </Stack>
            )}
            {current.cheat &&
              !current.side &&
              (current.active || current.result) && (
                <Chip label="Cheat Chess" />
              )}
            {current.cheat &&
              current.side &&
              current.active &&
              reviewPly === null && (
                <HintBox
                  key={current.id + ":" + current.moves.length}
                  room={current.id}
                  ply={current.moves.length}
                  fen={current.fen}
                  enabled={reviewPly === null && connected && !pending}
                  ourTurn={current.side === current.turn}
                  advice={advice}
                  onAdvice={setHint}
                  record={() =>
                    request(endpoint + "/hint", { ply: current.moves.length })
                  }
                  play={(uci) =>
                    void submit("/move", { uci, ply: current.moves.length })
                  }
                />
              )}
            {current.scorecard && current.side && (
              <GuessBox
                key={current.id}
                score={current.scorecard}
                error={error}
                side={current.side}
                pending={pending}
                submit={(count) => void submit("/guess", { count })}
              />
            )}
            {!current.side && !current.active && !current.result && (
              <Stack
                component="form"
                direction="row"
                gap={1}
                onSubmit={(event) => {
                  event.preventDefault();
                  void submit("/join", { name, cheat: current.cheat });
                }}
              >
                {nameInput}
                <Button type="submit" variant="contained" disabled={pending}>
                  {current.cheat ? "Join Cheat Chess" : "Join game"}
                </Button>
              </Stack>
            )}
            {current.side &&
              current.result !== "aborted" &&
              (current.active || (current.result && current.canRematch)) && (
                <Stack
                  direction="row"
                  gap={1}
                  alignItems="center"
                  flexWrap="wrap"
                >
                  {current.rematchId ? (
                    <Button
                      variant="contained"
                      href={"/online?game=" + current.rematchId}
                    >
                      Open rematch
                    </Button>
                  ) : (
                    <>
                      {offer === current.side ? (
                        <Typography>
                          {current.result ? "Rematch" : "Draw"} offered
                        </Typography>
                      ) : (
                        <Button
                          disabled={pending}
                          startIcon={
                            <WorkspaceIcon
                              name={current.result ? "again" : "draw"}
                            />
                          }
                          variant={offer ? "contained" : "outlined"}
                          onClick={async () => {
                            if (
                              (await submit("/" + actionName, {})) &&
                              actionName === "rematch" &&
                              offer
                            )
                              setNotice("Rematch started. Open it to play.");
                          }}
                        >
                          {offer
                            ? "Accept " + actionName
                            : current.result
                              ? "Request rematch"
                              : "Offer draw"}
                        </Button>
                      )}
                      {offer && (
                        <Button
                          disabled={pending}
                          onClick={() => submit("/decline", {})}
                        >
                          {offer === current.side ? "Withdraw" : "Decline"}
                        </Button>
                      )}
                    </>
                  )}
                </Stack>
              )}
            <Stack direction="row" gap={1} flexWrap="wrap">
              <Button
                startIcon={<WorkspaceIcon name="link" />}
                onClick={() => copy(location.href, "Game link copied.")}
              >
                Copy game link
              </Button>
              <Button href="/online">Back to lobby</Button>
              {current.moves.length > 0 && !current.active && (
                <Button
                  startIcon={<WorkspaceIcon name="review" />}
                  disabled={!libraryReady || pending}
                  onClick={async () => {
                    setPending(true);
                    try {
                      const parsed = new Chess();
                      parsed.loadPgn(current.pgn);
                      const gameId = await addGame(parsed);
                      window.location.assign(
                        `/?gameId=${encodeURIComponent(gameId)}`
                      );
                    } catch (problem) {
                      setError((problem as Error).message);
                    } finally {
                      setPending(false);
                    }
                  }}
                >
                  Review game
                </Button>
              )}
              {current.side && !current.result && (
                <Button
                  color="error"
                  startIcon={<WorkspaceIcon name="flag" />}
                  disabled={pending}
                  onClick={() =>
                    setConfirmExit(current.id + ":" + current.active)
                  }
                >
                  {current.active ? "Resign" : "Cancel game"}
                </Button>
              )}
            </Stack>
            {current.side && !current.result && (
              <Dialog
                open={confirmExit === current.id + ":" + current.active}
                onClose={() => setConfirmExit(undefined)}
                fullWidth
                maxWidth="xs"
              >
                <DialogTitle>
                  {current.active
                    ? "Resign this game?"
                    : "Cancel this invitation?"}
                </DialogTitle>
                <DialogContent>
                  {current.active
                    ? "Your opponent will win the game."
                    : "The invitation will stop working."}
                </DialogContent>
                <DialogActions sx={{ p: 2 }}>
                  <Button onClick={() => setConfirmExit(undefined)}>
                    Go back
                  </Button>
                  <Button
                    variant="contained"
                    color="error"
                    disabled={pending}
                    onClick={() => {
                      setConfirmExit(undefined);
                      void submit("/resign", {});
                    }}
                  >
                    {current.active ? "Resign" : "Cancel game"}
                  </Button>
                </DialogActions>
              </Dialog>
            )}
            {current.moves.length > 0 && (
              <>
                <Divider />
                <Heading sub icon="history">
                  Moves
                </Heading>
                <MoveList
                  moves={moves}
                  grades={grades}
                  ply={ply}
                  onSelect={viewMove}
                />
              </>
            )}
          </Stack>
        </Box>
      )}
    </Box>
  );
}
