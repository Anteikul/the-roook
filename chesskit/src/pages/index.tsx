import {
  freeLineAtom,
  freeMoveAtom,
  navigateFreeAtom,
} from "@/sections/analysis/freeMove";
import { ENGINE_LABELS } from "@/constants";
import {
  boardLayout,
  analysisColumn,
  boardToolbar,
  boardPanel,
} from "@/components/Workspace";
import { Box, Button, Divider, Switch, Typography } from "@mui/material";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { PageTitle } from "@/components/pageTitle";
import Board from "@/sections/analysis/board";
import PanelHeader from "@/sections/analysis/panelHeader";
import PanelToolBar from "@/sections/analysis/panelToolbar";
import EngineLines from "@/sections/analysis/panelBody/analysisTab/engineLines";
import PlayersMetric from "@/sections/analysis/panelBody/analysisTab/playersMetric";
import MovesPanel from "@/sections/analysis/panelBody/classificationTab/movesPanel";
import MovesClassificationsRecap from "@/sections/analysis/panelBody/classificationTab/movesClassificationsRecap";
import GraphTab from "@/sections/analysis/panelBody/graphTab";
import {
  engineNameAtom,
  gameEvalAtom,
  navigationGameAtom,
  showBestMovesAtom,
} from "@/sections/analysis/states";
import RefreshStockfishButton from "@/sections/analysis/panelHeader/refreshStockfishButton";
import EngineSettingsButton from "@/sections/engineSettings/engineSettingsButton";
import WorkspaceIcon from "@/components/WorkspaceIcon";

export default function GameAnalysis() {
  const line = useAtomValue(navigationGameAtom);
  const [showBestMoves, setShowBestMoves] = useAtom(showBestMovesAtom);
  const engine = useAtomValue(engineNameAtom);
  const [free, setFree] = useAtom(freeMoveAtom);
  const freeLine = useAtomValue(freeLineAtom);
  const navigate = useSetAtom(navigateFreeAtom);
  const analysis = useAtomValue(gameEvalAtom);
  const review = freeLine ? undefined : analysis;
  const hasMoves = Boolean(line.history().length);

  return (
    <Box data-board-workspace="analysis" sx={boardLayout}>
      <PageTitle title="Analysis" />
      <Box sx={analysisColumn}>
        <Board />
        <Box sx={boardToolbar}>
          <PanelToolBar />
        </Box>
      </Box>

      <Box
        component="aside"
        aria-label="Analysis"
        sx={{
          ...boardPanel,
          "& > section": { py: 2 },
        }}
      >
        <PanelHeader />
        <Divider />
        <Box component="section" aria-labelledby="engine-lines-title">
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
            }}
          >
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                columnGap: 1.5,
                flexWrap: "wrap",
                "& label": {
                  display: "flex",
                  alignItems: "center",
                  gap: 0.5,
                  fontSize: ".93rem",
                  fontWeight: 700,
                  cursor: "pointer",
                },
              }}
            >
              <Typography
                component="label"
                id="engine-lines-title"
                variant="subtitle1"
              >
                <WorkspaceIcon name="lines" /> Best moves
                <Switch
                  size="small"
                  checked={showBestMoves}
                  onChange={(_, checked) => setShowBestMoves(checked)}
                  slotProps={{
                    input: { role: "switch", "aria-label": "Show best moves" },
                  }}
                />
              </Typography>
              <Typography component="label" variant="subtitle1">
                Free move
                <Switch
                  size="small"
                  checked={free}
                  onChange={(_, checked) => setFree(checked)}
                  slotProps={{
                    input: { role: "switch", "aria-label": "Free move" },
                  }}
                />
              </Typography>
            </Box>
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 0.5,
                ml: "auto",
              }}
            >
              <Typography variant="caption" color="text.secondary">
                {ENGINE_LABELS[engine].small}
              </Typography>
              <RefreshStockfishButton />
              <EngineSettingsButton />
            </Box>
          </Box>
          <EngineLines />
        </Box>
        <Divider />
        <Box component="section" aria-labelledby="moves-title">
          <Typography
            id="moves-title"
            variant="subtitle1"
            fontWeight={700}
            sx={{ display: "flex", alignItems: "center", gap: 1 }}
          >
            <WorkspaceIcon name="history" /> Moves
            {freeLine && (
              <Button
                size="small"
                sx={{ ml: "auto" }}
                onClick={() => navigate("return")}
              >
                Return to analysis
              </Button>
            )}
          </Typography>
          {freeLine || hasMoves ? (
            <MovesPanel />
          ) : (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              Play a move for either side or import a game.
            </Typography>
          )}
          {review && (
            <>
              <GraphTab sx={{ my: 2 }} />
              <PlayersMetric
                title="Accuracy"
                whiteValue={`${review.accuracy.white.toFixed(1)} %`}
                blackValue={`${review.accuracy.black.toFixed(1)} %`}
              />
              <Box component="details" sx={{ mt: 1.75 }}>
                <Typography
                  component="summary"
                  sx={{
                    cursor: "pointer",
                    color: "primary.main",
                    fontWeight: 650,
                  }}
                >
                  Move breakdown
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Select a count to jump to the next matching move.
                </Typography>
                <MovesClassificationsRecap />
              </Box>
            </>
          )}
        </Box>
      </Box>
    </Box>
  );
}
