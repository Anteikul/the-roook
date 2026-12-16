import { PIECE_SETS } from "@/constants";
import { boardPresets, type BoardPreset } from "./presets";
import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";

type PieceSet = (typeof PIECE_SETS)[number];
const storedPieceSet = atomWithStorage<PieceSet>("pieceSet", "cburnett");
// Older settings may name a set that is not shipped with the site.
export const pieceSetAtom = atom(
  (get) => {
    const set = get(storedPieceSet);
    return PIECE_SETS.includes(set) ? set : "cburnett";
  },
  (_, set, value: PieceSet) => set(storedPieceSet, value)
);

export const showMoveBadgesAtom = atomWithStorage(
  "show-board-move-badges",
  true
);
export const showLegalMovesAtom = atomWithStorage("board-legal-moves", true);
export const coordinatesAtom = atomWithStorage("board-coordinates", true);
export const contrastAtom = atomWithStorage("board-contrast", false);

const savedPreset = atomWithStorage<string>("board-preset", boardPresets[0].id);
export const boardPresetAtom = atom(
  (get) => {
    const id = get(savedPreset);
    return boardPresets.find((preset) => preset.id === id) ?? boardPresets[0];
  },
  (_, set, id: BoardPreset["id"]) => set(savedPreset, id)
);
