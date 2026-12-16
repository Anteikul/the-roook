import { AVAILABLE_ENGINES, DEFAULT_ENGINE, LocalEngine } from "@/constants";
import { MoveClassification } from "@/types/enums";
import { CurrentPosition, GameEval, SavedEvals } from "@/types/eval";
import { Chess } from "chess.js";
import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";

export const gameEvalAtom = atom<GameEval | undefined>(undefined);
export const gameAtom = atom(new Chess());
export const boardAtom = atom(new Chess());
export const studyLineAtom = atom(new Chess());
export const studyGradesAtom = atom<Record<string, MoveClassification>>({});
export const navigationGameAtom = atom((get) =>
  get(gameAtom).history().length ? get(gameAtom) : get(studyLineAtom)
);
export const currentPositionAtom = atom<CurrentPosition>({});

export const boardOrientationAtom = atom(true);
export const showBestMovesAtom = atomWithStorage("show-best-moves", true);
export const showBestMoveArrowAtom = atomWithStorage(
  "show-arrow-best-move",
  true
);
export const arrowModeAtom = atomWithStorage<"both" | "turn" | "review">(
  "analysis-arrow-mode",
  "both"
);

const preferredEngine = atomWithStorage<LocalEngine>(
  "engine-name",
  DEFAULT_ENGINE,
  undefined,
  { getOnInit: true }
);
export const engineNameAtom = atom(
  (get) =>
    AVAILABLE_ENGINES.includes(get(preferredEngine))
      ? get(preferredEngine)
      : DEFAULT_ENGINE,
  (get, set, engine: LocalEngine) => {
    if (get(preferredEngine) === engine) return;
    set(preferredEngine, engine);
    set(gameEvalAtom, undefined);
    set(studyGradesAtom, {});
  }
);
export const engineDepthAtom = atom(14);
export const engineMultiPvAtom = atom(3);
export const engineWorkersNbAtom = atomWithStorage("engineWorkersNb", 1);
export const evaluationProgressAtom = atom(0);

export const savedEvalsAtom = atom<SavedEvals>({});
