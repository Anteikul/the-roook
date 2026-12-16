import { Box, Typography } from "@mui/material";
import type { ComponentProps, ReactNode } from "react";
import WorkspaceIcon from "./WorkspaceIcon";

export const workspaceWidth = 1360;
export const wideBoard =
  "@media (min-width: 920px) and (min-aspect-ratio: 3/2), (min-width: 540px) and (max-height: 540px) and (min-aspect-ratio: 3/2)";
const shortBoard = "@media (max-height: 540px)";

// main is a size container. Its content height excludes the wrapping header.
// Reserve two 40px player rows, two gaps, the toolbar and a little clearance.
export const boardLayout = {
  "--board-space": "calc(100cqh - 166px)",
  "--board-width": "calc(var(--board-space) - clamp(84px, 16cqh, 160px))",
  [shortBoard]: { "--board-space": "calc(100cqh - 138px)" },
  height: "100%",
  display: "grid",
  alignItems: "start",
  gap: 1,
  mx: "auto",
  gridTemplateColumns: "minmax(0,1fr)",
  gridTemplateRows: "auto minmax(0,1fr)",
  maxWidth: "clamp(520px, var(--board-width), 900px)",
  [wideBoard]: {
    "--board-width": "var(--board-space)",
    "--panel-width": "clamp(300px, 35vw, 490px)",
    gap: "32px",
    gridTemplateColumns: "minmax(0,1fr) var(--panel-width)",
    gridTemplateRows: "minmax(0,1fr)",
    maxWidth:
      "calc(min(var(--board-width), 838px) + 32px + var(--panel-width))",
  },
} as const;

export const boardColumn = {
  width: "100%",
  maxWidth: "var(--board-width)",
  mx: "auto",
  minWidth: 0,
} as const;

// Only the square board consumes the vertical space budget. Its evaluation
// bar needs extra horizontal room when the panel is below the board.
export const analysisColumn = {
  ...boardColumn,
  "--eval-gutter": { xs: "30px", sm: "42px" },
  [wideBoard]: { "--eval-gutter": "0px" },
  maxWidth: "calc(var(--board-width) + var(--eval-gutter))",
} as const;

export const boardToolbar = { py: 1, [shortBoard]: { py: 0.25 } } as const;

export const boardPanel = {
  minWidth: 0,
  minHeight: 0,
  height: "100%",
  overflowY: "auto",
  overflowX: "hidden",
  overscrollBehavior: "contain",
  scrollbarWidth: "thin",
  "& > *": { flexShrink: 0 },
} as const;

export const surface = { minWidth: 0 } as const;
export const panel = { ...surface, py: 1 } as const;
export const inset = {
  bgcolor: "action.hover",
  border: 1,
  borderColor: "divider",
  borderRadius: 2.5,
  p: 1.5,
} as const;

export function Heading({
  icon,
  children,
  sub = false,
}: {
  icon: ComponentProps<typeof WorkspaceIcon>["name"];
  children: ReactNode;
  sub?: boolean;
}) {
  return (
    <Typography
      component={sub ? "h2" : "h1"}
      variant={sub ? "subtitle1" : "h5"}
      sx={{
        display: "flex",
        alignItems: "center",
        gap: sub ? 1 : 1.35,
        fontWeight: 700,
        lineHeight: 1.25,
        letterSpacing: sub ? "-.015em" : "-.035em",
        fontSize: sub ? "1rem" : { xs: "1.18rem", sm: "1.36rem" },
      }}
    >
      {sub && icon !== "cheat" && icon !== "online" && (
        <Box
          component="span"
          sx={{
            display: "inline-grid",
            placeItems: "center",
            flexShrink: 0,
            width: 20,
            height: 20,
            borderRadius: 2,
            color: "primary.main",
            "& svg": { fontSize: 19 },
          }}
        >
          <WorkspaceIcon name={icon} />
        </Box>
      )}
      {children}
    </Typography>
  );
}
