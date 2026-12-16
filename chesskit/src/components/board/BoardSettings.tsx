import {
  Box,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  OutlinedInput,
  Select,
  Stack,
  Switch,
  useTheme,
} from "@mui/material";
import { useId } from "react";
import { useAtom, useAtomValue } from "jotai";
import Image from "next/image";
import { PIECE_SETS } from "@/constants";
import { boardPresets, squareColors } from "./presets";
import {
  pieceSetAtom,
  coordinatesAtom,
  showLegalMovesAtom,
  contrastAtom,
  boardPresetAtom,
} from "./states";

export function PiecePicker() {
  const labelId = useId();
  const isDarkMode = useTheme().palette.mode === "dark";
  const [pieceSet, setPieceSet] = useAtom(pieceSetAtom);
  return (
    <FormControl variant="outlined">
      <InputLabel id={labelId}>Piece set</InputLabel>
      <Select
        labelId={labelId}
        displayEmpty
        input={<OutlinedInput label="Piece set" />}
        value={pieceSet}
        onChange={(e) =>
          setPieceSet(e.target.value as (typeof PIECE_SETS)[number])
        }
        sx={{ width: 200, maxWidth: "100%" }}
      >
        {PIECE_SETS.map((name) => (
          <MenuItem key={name} value={name}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <Image
                loading="lazy"
                src={`/piece/${name}/${isDarkMode ? "w" : "b"}R.svg`}
                alt={`${name} rook`}
                width={24}
                height={24}
              />
              {name}
            </Box>
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}

export function PresetPicker() {
  const labelId = useId();
  const [selected, select] = useAtom(boardPresetAtom);
  const contrast = useAtomValue(contrastAtom);
  return (
    <FormControl variant="outlined">
      <InputLabel id={labelId}>Board theme</InputLabel>
      <Select
        labelId={labelId}
        input={<OutlinedInput label="Board theme" />}
        value={selected.id}
        onChange={(event) => select(event.target.value as typeof selected.id)}
        sx={{ width: 200, maxWidth: "100%" }}
      >
        {boardPresets.map((preset) => {
          const { light, dark } = squareColors(preset, contrast);
          return (
            <MenuItem key={preset.id} value={preset.id}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Box
                  aria-hidden="true"
                  sx={{
                    width: 24,
                    height: 24,
                    borderRadius: 1,
                    background: `conic-gradient(${dark} 25%, ${light} 0 50%, ${dark} 0 75%, ${light} 0) 0 0 / 12px 12px`,
                  }}
                />
                {preset.name}
              </Box>
            </MenuItem>
          );
        })}
      </Select>
    </FormControl>
  );
}

export default function BoardSettings({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [coordinates, setCoordinates] = useAtom(coordinatesAtom);
  const [legalMoves, setLegalMoves] = useAtom(showLegalMovesAtom);
  const [contrast, setContrast] = useAtom(contrastAtom);
  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Board settings</DialogTitle>
      <DialogContent>
        <Stack gap={1.5} sx={{ pt: 1 }}>
          <PresetPicker />
          <PiecePicker />
          <FormControlLabel
            label="Show coordinates"
            control={
              <Switch
                checked={coordinates}
                onChange={(_, checked) => setCoordinates(checked)}
              />
            }
          />
          <FormControlLabel
            label="Show legal moves"
            control={
              <Switch
                checked={legalMoves}
                onChange={(_, checked) => setLegalMoves(checked)}
              />
            }
          />
          <FormControlLabel
            label="High contrast squares"
            control={
              <Switch
                checked={contrast}
                onChange={(_, checked) => setContrast(checked)}
              />
            }
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ m: 1 }}>
        <Button variant="contained" onClick={onClose}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}
