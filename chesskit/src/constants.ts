import { EngineName, MoveClassification } from "./types/enums";

export const MAIN_THEME_COLOR = "#f5f5f5";
export const LINEAR_PROGRESS_BAR_COLOR = "#888888";
export const STUDY_ARROW_COLORS = ["#258750", "#2f6dbe", "#8d54b1"];

export const CLASSIFICATION_COLORS: Record<MoveClassification, string> = {
  [MoveClassification.Opening]: "#dbac86",
  [MoveClassification.Forced]: "#dbac86",
  [MoveClassification.Brilliant]: "#19d4af",
  [MoveClassification.Perfect]: "#3894eb",
  [MoveClassification.Best]: "#22ac38",
  [MoveClassification.Excellent]: "#22ac38",
  [MoveClassification.Okay]: "#74b038",
  [MoveClassification.Inaccuracy]: "#f2be1f",
  [MoveClassification.Mistake]: "#e69f00",
  [MoveClassification.Blunder]: "#df5353",
};

export const DEFAULT_ENGINE = EngineName.Stockfish19Lite;
export const ENGINE_PATHS = {
  [EngineName.Stockfish19Lite]: "/engines/stockfish-19/stockfish-19-lite-single.js",
  [EngineName.Stockfish18Lite]: "/engines/stockfish-18/stockfish-18-lite-single.js",
  [EngineName.Stockfish17_1Lite]: "/engines/stockfish-17.1/stockfish-17.1-lite-single.js",
  [EngineName.Stockfish17Lite]: "/engines/stockfish-17/stockfish-17-lite-single.js",
  [EngineName.Stockfish16_1Lite]: "/engines/stockfish-16.1/stockfish-16.1-lite-single.js",
};
export type LocalEngine = keyof typeof ENGINE_PATHS;
export const AVAILABLE_ENGINES = Object.keys(ENGINE_PATHS) as LocalEngine[];

export const ENGINE_LABELS: Record<
  EngineName,
  { small: string; full: string; sizeMb: number }
> = {
  [EngineName.Stockfish19Lite]: {
    full: "Stockfish 19 Lite (1.8 MB)",
    small: "Stockfish 19 Lite",
    sizeMb: 1.8,
  },
  [EngineName.Stockfish18]: {
    full: "Stockfish 18 (108MB)",
    small: "Stockfish 18",
    sizeMb: 108,
  },
  [EngineName.Stockfish18Lite]: {
    full: "Stockfish 18 Lite (7.3 MB)",
    small: "Stockfish 18 Lite",
    sizeMb: 7.3,
  },
  [EngineName.Stockfish17_1]: {
    full: "Stockfish 17.1 (77MB)",
    small: "Stockfish 17.1",
    sizeMb: 77,
  },
  [EngineName.Stockfish17_1Lite]: {
    full: "Stockfish 17.1 Lite (7.3 MB)",
    small: "Stockfish 17.1 Lite",
    sizeMb: 7.3,
  },
  [EngineName.Stockfish17]: {
    full: "Stockfish 17 (75MB)",
    small: "Stockfish 17",
    sizeMb: 75,
  },
  [EngineName.Stockfish17Lite]: {
    full: "Stockfish 17 Lite (7.2 MB)",
    small: "Stockfish 17 Lite",
    sizeMb: 7.2,
  },
  [EngineName.Stockfish16_1]: {
    full: "Stockfish 16.1 (64MB)",
    small: "Stockfish 16.1",
    sizeMb: 64,
  },
  [EngineName.Stockfish16_1Lite]: {
    full: "Stockfish 16.1 Lite (7.2 MB)",
    small: "Stockfish 16.1 Lite",
    sizeMb: 7.2,
  },
  [EngineName.Stockfish16NNUE]: {
    full: "Stockfish 16 (40MB)",
    small: "Stockfish 16",
    sizeMb: 40,
  },
  [EngineName.Stockfish16]: {
    full: "Stockfish 16 Lite (HCE)",
    small: "Stockfish 16 Lite",
    sizeMb: 2,
  },
  [EngineName.Stockfish11]: {
    full: "Stockfish 11 (HCE)",
    small: "Stockfish 11",
    sizeMb: 2,
  },
};

export const PIECE_SETS = ["cburnett", "chessnut", "fantasy", "firi", "merida", "pixel", "spatial"] as const;
