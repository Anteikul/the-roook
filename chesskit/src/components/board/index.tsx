import {
  Box,
  Grid2 as Grid,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
} from "@mui/material";
import { wideBoard } from "../Workspace";
import BoardSurface from "./BoardSurface";
import { PrimitiveAtom, atom, useAtomValue, useSetAtom } from "jotai";
import {
  Arrow,
  CustomSquareRenderer,
  Square,
} from "react-chessboard/dist/chessboard/types";
import { useChessActions } from "@/hooks/useChessActions";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Color, MoveClassification } from "@/types/enums";
import { Chess } from "chess.js";
import { getSquareRenderer } from "./squareRenderer";
import { CurrentPosition } from "@/types/eval";
import EvaluationBar from "./evaluationBar";
import { CLASSIFICATION_COLORS, STUDY_ARROW_COLORS } from "@/constants";
import { Player } from "@/types/game";
import PlayerHeader from "./playerHeader";
import { pieceSetAtom } from "./states";

// Keep the square renderer mounted during a drag, even on boards without analysis.
const emptyPosition = atom<CurrentPosition>({});

export interface Props {
  id: string;
  freeMove?: boolean;
  canPlay?: Color | boolean;
  gameAtom: PrimitiveAtom<Chess>;
  activeSide?: "w" | "b" | null;
  clocks?: Partial<Record<"w" | "b", React.ReactNode>>;
  whitePlayer: Player;
  blackPlayer: Player;
  boardOrientation?: Color;
  currentPositionAtom?: PrimitiveAtom<CurrentPosition>;
  showBestMoveArrow?: boolean;
  showStudyArrows?: boolean;
  showReplies?: boolean;
  hintMove?: string;
  showEvaluationBar?: boolean;
  onMoveRequest?: (move: {
    from: string;
    to: string;
    promotion?: string;
  }) => boolean;
}

export default function Board({
  id: boardId,
  canPlay,
  freeMove = false,
  gameAtom,
  whitePlayer,
  activeSide,
  clocks,
  blackPlayer,
  boardOrientation = Color.White,
  currentPositionAtom = emptyPosition,
  showBestMoveArrow = false,
  showStudyArrows = false,
  showReplies = false,
  hintMove,
  showEvaluationBar = false,
  onMoveRequest,
}: Props) {
  const game = useAtomValue(gameAtom);
  const { playMove } = useChessActions(gameAtom);
  const submitMove = useCallback(
    (move: { from: string; to: string; promotion?: string }) =>
      onMoveRequest ? onMoveRequest(move) : Boolean(playMove(move)),
    [onMoveRequest, playMove]
  );
  const clickedSquaresAtom = useMemo(() => atom<Square[]>([]), []);
  const setClickedSquares = useSetAtom(clickedSquaresAtom);
  const playableSquaresAtom = useMemo(() => atom<Square[]>([]), []);
  const setPlayableSquares = useSetAtom(playableSquaresAtom);
  const position = useAtomValue(currentPositionAtom);
  const [promotion, setPromotion] = useState<{
    from: Square;
    to: Square;
  } | null>(null);
  const [moveClickFrom, setMoveClickFrom] = useState<Square | null>(null);
  const pieceSet = useAtomValue(pieceSetAtom);

  const gameFen = game.fen();

  useEffect(() => {
    setClickedSquares([]);
    setPlayableSquares([]);
    setMoveClickFrom(null);
    setPromotion(null);
  }, [gameFen, canPlay, freeMove, setClickedSquares, setPlayableSquares]);

  const isPiecePlayable = useCallback(
    ({ piece }: { piece: string }): boolean => {
      if (!canPlay || (!freeMove && game.isGameOver())) return false;
      if (canPlay === true || canPlay === piece[0]) return true;
      return false;
    },
    [canPlay, game, freeMove]
  );

  const onPieceDrop = useCallback(
    (source: Square, target: Square, piece: string): boolean => {
      if (source === target || !isPiecePlayable({ piece })) return false;

      if (
        piece[1] === "P" &&
        (target[1] === "8" || target[1] === "1") &&
        (freeMove ||
          game
            .moves({ square: source, verbose: true })
            .some((move) => move.to === target && move.promotion))
      ) {
        setPromotion({ from: source, to: target });
        return false;
      }
      const result = submitMove({
        from: source,
        to: target,
        promotion: piece[1]?.toLowerCase() ?? "q",
      });

      return !!result;
    },
    [game, freeMove, isPiecePlayable, submitMove]
  );

  const resetMoveClick = useCallback(
    (square?: Square | null) => {
      setMoveClickFrom(square ?? null);
      if (freeMove) setClickedSquares(square ? [square] : []);
      if (square && !freeMove) {
        const moves = game.moves({ square, verbose: true });
        setPlayableSquares(moves.map((m) => m.to));
      } else {
        setPlayableSquares([]);
      }
    },
    [setMoveClickFrom, setPlayableSquares, game, freeMove, setClickedSquares]
  );

  const handleSquareLeftClick = useCallback(
    (square: Square, piece?: string) => {
      setClickedSquares([]);

      if (!canPlay || (!freeMove && game.isGameOver())) return;
      if (!moveClickFrom) {
        if (!piece || !isPiecePlayable({ piece })) return;
        resetMoveClick(square);
        return;
      }

      if (freeMove) {
        const source = game.get(moveClickFrom);
        if (!source || game.get(square)?.color === source.color) {
          resetMoveClick(square === moveClickFrom ? null : square);
        } else {
          onPieceDrop(
            moveClickFrom,
            square,
            source.color + source.type.toUpperCase()
          );
          resetMoveClick();
        }
        return;
      }

      const validMoves = game.moves({ square: moveClickFrom, verbose: true });
      const move = validMoves.find((m) => m.to === square);

      if (!move) {
        resetMoveClick(
          piece && isPiecePlayable({ piece }) && square !== moveClickFrom
            ? square
            : null
        );
        return;
      }

      if (
        move.piece === "p" &&
        ((move.color === "w" && square[1] === "8") ||
          (move.color === "b" && square[1] === "1"))
      ) {
        setPromotion({ from: moveClickFrom, to: square });
        return;
      }

      const result = submitMove({
        from: moveClickFrom,
        to: square,
      });

      resetMoveClick(result ? undefined : square);
    },
    [
      game,
      canPlay,
      isPiecePlayable,
      moveClickFrom,
      freeMove,
      onPieceDrop,
      submitMove,
      resetMoveClick,
      setClickedSquares,
    ]
  );

  const handleSquareRightClick = useCallback(
    (square: Square) => {
      setClickedSquares((prev) =>
        prev.includes(square)
          ? prev.filter((s) => s !== square)
          : [...prev, square]
      );
    },
    [setClickedSquares]
  );

  const handlePieceDragBegin = useCallback(
    (_: string, square: Square) => {
      resetMoveClick(square);
    },
    [resetMoveClick]
  );

  const handlePieceDragEnd = useCallback(() => {
    resetMoveClick();
  }, [resetMoveClick]);

  const closePromotion = () => {
    setPromotion(null);
    resetMoveClick();
  };

  const customArrows: Arrow[] = useMemo(() => {
    if (hintMove)
      return [
        [
          hintMove.slice(0, 2) as Square,
          hintMove.slice(2, 4) as Square,
          "#007451",
        ],
      ];
    if (!showBestMoveArrow || position.fen !== gameFen) return [];

    if (showStudyArrows) {
      const arrows = new Map<string, Arrow>();
      for (const {
        pv: [move],
        multiPv,
      } of position.eval?.lines ?? []) {
        const color = STUDY_ARROW_COLORS[multiPv - 1];
        if (!move || !color) continue;
        const squarePair = move.slice(0, 4);
        if (arrows.has(squarePair)) continue;
        arrows.set(squarePair, [
          move.slice(0, 2) as Square,
          move.slice(2, 4) as Square,
          color,
        ]);
      }
      return [...arrows.values()].reverse();
    }

    const bestMove = position?.lastEval?.bestMove;
    const moveClassification = position?.eval?.moveClassification;

    if (
      bestMove &&
      moveClassification !== MoveClassification.Best &&
      moveClassification !== MoveClassification.Opening &&
      moveClassification !== MoveClassification.Forced &&
      moveClassification !== MoveClassification.Perfect
    ) {
      const bestMoveArrow = [
        bestMove.slice(0, 2),
        bestMove.slice(2, 4),
        CLASSIFICATION_COLORS[MoveClassification.Best],
      ] as Arrow;

      return [bestMoveArrow];
    }

    return [];
  }, [hintMove, position, showBestMoveArrow, showStudyArrows, gameFen]);

  const SquareRenderer: CustomSquareRenderer = useMemo(() => {
    return getSquareRenderer({
      currentPositionAtom: currentPositionAtom,
      clickedSquaresAtom,
      playableSquaresAtom,
    });
  }, [currentPositionAtom, clickedSquaresAtom, playableSquaresAtom]);

  return (
    <Grid
      container
      rowGap={1.5}
      sx={{
        width: "100%",
        pl: showEvaluationBar ? { xs: "30px", sm: "42px" } : 0,
        [wideBoard]: { pl: 0 },
        "@media (max-height: 540px)": { rowGap: 0.5 },
      }}
    >
      <PlayerHeader
        activeSide={activeSide}
        clocks={clocks}
        color={boardOrientation === Color.White ? Color.Black : Color.White}
        gameAtom={gameAtom}
        player={boardOrientation === Color.White ? blackPlayer : whitePlayer}
      />

      <Grid
        container
        justifyContent="center"
        alignItems="center"
        position="relative"
        size={12}
      >
        {showEvaluationBar && (
          <Box
            sx={{
              position: "absolute",
              top: 0,
              bottom: 0,
              right: { xs: "calc(100% + 4px)", sm: "calc(100% + 10px)" },
            }}
          >
            <EvaluationBar
              boardOrientation={boardOrientation}
              currentPositionAtom={currentPositionAtom}
            />
          </Box>
        )}
        <BoardSurface
          key={`${boardId}-${canPlay}-${freeMove}`}
          id={`${boardId}-${canPlay}`}
          position={gameFen}
          onPieceDrop={onPieceDrop}
          boardOrientation={
            boardOrientation === Color.White ? "white" : "black"
          }
          replies={
            showBestMoveArrow &&
            showStudyArrows &&
            showReplies &&
            position.fen === gameFen
              ? position.eval?.lines
              : undefined
          }
          customArrows={customArrows}
          isDraggablePiece={isPiecePlayable}
          customSquare={SquareRenderer}
          onSquareClick={handleSquareLeftClick}
          onSquareRightClick={handleSquareRightClick}
          onPieceDragBegin={handlePieceDragBegin}
          onPieceDragEnd={handlePieceDragEnd}
          onPromotionCheck={() => false}
          animationDuration={200}
        />
        <Dialog
          open={!!promotion}
          onClose={closePromotion}
          fullWidth
          maxWidth="xs"
        >
          <DialogTitle>Promote pawn</DialogTitle>
          <DialogContent
            sx={{
              display: "grid",
              gridTemplateColumns: "repeat(4, 1fr)",
              gap: 1,
            }}
          >
            {["Queen", "Rook", "Bishop", "Knight"].map((name) => {
              const code = name === "Knight" ? "N" : name[0];
              return (
                <Button
                  key={name}
                  aria-label={name}
                  title={name}
                  sx={{ bgcolor: "action.selected", minWidth: 0, p: 0.5 }}
                  onClick={() => {
                    if (promotion)
                      submitMove({
                        ...promotion,
                        promotion: code.toLowerCase(),
                      });
                    closePromotion();
                  }}
                >
                  <Box
                    sx={{
                      width: "100%",
                      aspectRatio: "1",
                      background: `center / contain no-repeat url(/piece/${pieceSet}/${(promotion && game.get(promotion.from)?.color) || game.turn()}${code}.svg)`,
                    }}
                  />
                </Button>
              );
            })}
          </DialogContent>
          <DialogActions>
            <Button onClick={closePromotion}>Cancel</Button>
          </DialogActions>
        </Dialog>
      </Grid>

      <PlayerHeader
        activeSide={activeSide}
        clocks={clocks}
        color={boardOrientation}
        gameAtom={gameAtom}
        player={boardOrientation === Color.White ? whitePlayer : blackPlayer}
      />
    </Grid>
  );
}
