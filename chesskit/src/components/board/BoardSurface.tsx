import { useId, useMemo, useState, useEffect } from "react";
import { Chessboard } from "react-chessboard";
import type {
  Arrow,
  ChessboardProps,
  CustomPieces,
  Piece,
  Square,
} from "react-chessboard/dist/chessboard/types";
import { useAtomValue } from "jotai";
import { squareColors } from "./presets";
import {
  pieceSetAtom,
  coordinatesAtom,
  contrastAtom,
  boardPresetAtom,
} from "./states";
import { boardDragBackend } from "./boardDragBackend";
import { arrowPath } from "./arrowPath";
import { STUDY_ARROW_COLORS } from "@/constants";
import type { LineEval } from "@/types/eval";

export const PIECE_CODES = [
  "wP",
  "wB",
  "wN",
  "wR",
  "wQ",
  "wK",
  "bP",
  "bB",
  "bN",
  "bR",
  "bQ",
  "bK",
] as const satisfies Piece[];

function squareOf(target: EventTarget) {
  return (target as Element).closest<HTMLElement>("[data-square]")?.dataset
    .square as Square | undefined;
}

export default function BoardSurface({
  customArrows = [],
  replies = [],
  ...props
}: Omit<ChessboardProps, "ref"> & { replies?: LineEval[] }) {
  const id = useId();
  const flipped = props.boardOrientation === "black";
  const set = useAtomValue(pieceSetAtom);
  const coordinates = useAtomValue(coordinatesAtom);
  const preset = useAtomValue(boardPresetAtom);
  const { light, dark } = squareColors(preset, useAtomValue(contrastAtom));
  const pieces = useMemo(
    () =>
      PIECE_CODES.reduce<CustomPieces>((result, piece) => {
        result[piece] = ({ squareWidth }) => (
          <div
            style={{
              width: squareWidth,
              height: squareWidth,
              background: `center / contain no-repeat url(/piece/${set}/${piece}.svg)`,
            }}
          />
        );
        return result;
      }, {}),
    [set]
  );

  const [manual, setManual] = useState<Arrow[]>([]);
  const [preview, setPreview] = useState<Arrow>();
  useEffect(() => {
    setManual([]);
    setPreview(undefined);
  }, [props.position]);

  const responses: Arrow[] = replies.flatMap(({ pv, multiPv }) => {
    const color = STUDY_ARROW_COLORS[multiPv - 1];
    return pv[1] && color
      ? [
          [
            pv[1].slice(0, 2) as Square,
            pv[1].slice(2, 4) as Square,
            color,
          ] as Arrow,
        ]
      : [];
  });
  const arrows = [...responses, ...customArrows, ...manual];
  if (preview) arrows.push(preview);

  return (
    <div
      style={{ position: "relative", width: "100%", aspectRatio: "1" }}
      onMouseDownCapture={(e) => {
        const square = squareOf(e.target);
        if (e.button === 2 && square) setPreview([square, square]);
        if (e.button === 0 && manual.length) setManual([]);
      }}
      onMouseOverCapture={(e) => {
        if (!preview) return;
        const square = squareOf(e.target);
        if (square && square !== preview[1]) setPreview([preview[0], square]);
      }}
      onMouseLeave={() => setPreview(undefined)}
      onMouseUpCapture={(e) => {
        if (e.button !== 2 || !preview) return;
        setPreview(undefined);
        const from = preview[0],
          to = squareOf(e.target);
        if (!to || to === from) return;
        setManual((old) => {
          const remaining = old.filter(([a, b]) => a !== from || b !== to);
          return remaining.length === old.length
            ? [...old, [from, to]]
            : remaining;
        });
      }}
    >
      <Chessboard
        {...props}
        customDndBackend={boardDragBackend}
        showBoardNotation={coordinates}
        customPieces={pieces}
        areArrowsAllowed={false}
        customLightSquareStyle={{
          backgroundColor: light,
        }}
        customDarkSquareStyle={{
          backgroundColor: dark,
        }}
        customBoardStyle={{ borderRadius: "8px" }}
      />
      <svg
        viewBox="0 0 800 800"
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          pointerEvents: "none",
          zIndex: 11,
        }}
      >
        {arrows.map(([from, to, color = "#f99c17"], i) => {
          if (from === to) return null;
          const reply = i < responses.length;
          const shared = reply
            ? responses.filter(([a, b]) => a === from && b === to)
            : [];
          const offset = reply
            ? (shared.indexOf(arrows[i]) - (shared.length - 1) / 2) * 23
            : 0;
          const marker = `arrowhead-${id}-${i}`;
          const size = reply ? 22 : 36;
          return (
            <g
              key={marker}
              opacity={reply || arrows[i] === preview ? 0.5 : 0.78}
            >
              <marker
                id={marker}
                markerUnits="userSpaceOnUse"
                markerWidth={size}
                markerHeight={size * 1.25}
                refX={size * 0.2}
                refY={size * 0.625}
                orient="auto"
              >
                <path
                  d={`M0 0 L${size} ${size * 0.625} L0 ${size * 1.25} Z`}
                  fill={color}
                />
              </marker>
              <path
                data-arrow={
                  reply
                    ? "reply"
                    : i < responses.length + customArrows.length
                      ? "engine"
                      : "manual"
                }
                d={arrowPath(from, to, flipped, offset, size)}
                fill="none"
                stroke={color}
                strokeLinejoin="round"
                strokeWidth={reply ? 7 : 18}
                strokeDasharray={reply ? "16 12" : undefined}
                markerEnd={`url(#${marker})`}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
