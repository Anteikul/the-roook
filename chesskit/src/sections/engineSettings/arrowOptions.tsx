import { showMoveBadgesAtom } from "@/components/board/states";
import { useAtom } from "jotai";
import {
  Checkbox,
  FormControl,
  FormControlLabel,
  FormLabel,
  Grid2 as Grid,
  Radio,
  RadioGroup,
} from "@mui/material";
import {
  arrowModeAtom,
  showBestMoveArrowAtom,
  showBestMovesAtom,
} from "../analysis/states";

export default function ArrowOptions() {
  const [showLines, setShowLines] = useAtom(showBestMovesAtom);
  const [showBestMove, setShowBestMove] = useAtom(showBestMoveArrowAtom);
  const [badges, setBadges] = useAtom(showMoveBadgesAtom);
  const [arrowMode, setArrowMode] = useAtom(arrowModeAtom);
  return (
    <Grid
      container
      justifyContent="space-evenly"
      alignItems="center"
      size={12}
      columnGap={3}
      rowGap={1}
    >
      <FormControlLabel
        control={
          <Checkbox
            checked={showLines}
            onChange={(_, checked) => setShowLines(checked)}
          />
        }
        label="Show best moves"
        sx={{ marginX: 0 }}
      />
      <FormControlLabel
        disabled={!showLines}
        control={
          <Checkbox
            checked={showBestMove}
            onChange={(_, checked) => setShowBestMove(checked)}
          />
        }
        label="Show engine arrows"
        sx={{ marginX: 0 }}
      />
      <FormControlLabel
        control={
          <Checkbox
            checked={badges}
            onChange={(_, checked) => setBadges(checked)}
          />
        }
        label="Show move badges on board"
        sx={{ marginX: 0 }}
      />
      <FormControl
        disabled={!showLines || !showBestMove}
        sx={{ width: "100%", alignItems: "center" }}
      >
        <FormLabel id="arrow-mode-label">Board arrows</FormLabel>
        <RadioGroup
          row
          aria-labelledby="arrow-mode-label"
          value={arrowMode}
          onChange={(_, value) => setArrowMode(value as typeof arrowMode)}
          sx={{
            flexDirection: { xs: "column", sm: "row" },
            justifyContent: "center",
          }}
        >
          <FormControlLabel
            value="both"
            control={<Radio size="small" />}
            label="Both sides"
          />
          <FormControlLabel
            value="turn"
            control={<Radio size="small" />}
            label="Side to move only"
          />
          <FormControlLabel
            value="review"
            control={<Radio size="small" />}
            label="Review last move"
          />
        </RadioGroup>
      </FormControl>
    </Grid>
  );
}
