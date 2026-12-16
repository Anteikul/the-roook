import { Heading } from "@/components/Workspace";
import WorkspaceIcon from "@/components/WorkspaceIcon";
import { Box, Button, Stack, Typography } from "@mui/material";
import GamePanel from "./gamePanel";
import LoadGame from "./loadGame";
import LinearProgressBar from "@/components/LinearProgressBar";
import { useAtomValue } from "jotai";
import { evaluationProgressAtom } from "../states";

export default function PanelHeader() {
  const progress = useAtomValue(evaluationProgressAtom);
  return (
    <Box component="section">
      <Box sx={{ mb: 2 }}>
        <Heading icon="analysis">Analysis board</Heading>
      </Box>
      <Stack
        direction="row"
        flexWrap="wrap"
        alignItems="center"
        gap={1}
        sx={{ mb: 1 }}
      >
        <LoadGame />
        <Button
          size="small"
          variant="contained"
          startIcon={<WorkspaceIcon name="plus" />}
          onClick={() => window.location.assign("/")}
        >
          <Typography fontSize="0.9em" fontWeight="500" lineHeight="1.4em">
            New analysis
          </Typography>
        </Button>
      </Stack>
      <GamePanel />
      <LinearProgressBar value={progress} label="Analyzing game…" />
    </Box>
  );
}
