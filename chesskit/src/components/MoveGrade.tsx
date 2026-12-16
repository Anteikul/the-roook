import { Box, SxProps, Theme } from "@mui/material";
import { MoveClassification as Grade } from "@/types/enums";
import type { ReactNode } from "react";

const book = (
  <svg
    width="15"
    height="15"
    viewBox="0 0 16 16"
    aria-hidden="true"
    focusable="false"
  >
    <path
      fill="currentColor"
      d="M1.5 2.8c2.2-.5 4.2-.15 5.85.95V13c-1.65-1.1-3.65-1.45-5.85-.95ZM8.65 3.75c1.65-1.1 3.65-1.45 5.85-.95v9.25c-2.2-.5-4.2-.15-5.85.95Z"
    />
    <path
      d="M3.3 5.35q1.15-.08 2.4.47m-2.4 1.65q1.15-.08 2.4.47m4.6-2.12q1.25-.55 2.4-.47m-2.4 2.59q1.25-.55 2.4-.47"
      fill="none"
      stroke="var(--badge-background)"
      strokeWidth="1.05"
      strokeLinecap="round"
    />
  </svg>
);

const badges: Record<
  Grade,
  [symbol: ReactNode, label: string, background: string]
> = {
  [Grade.Brilliant]: ["!!", "Brilliant", "#087778"],
  [Grade.Perfect]: ["!", "Only good move", "#335ba5"],
  [Grade.Best]: ["★", "Best", "#308349"],
  [Grade.Excellent]: ["+", "Excellent", "#467048"],
  [Grade.Okay]: ["✓", "Okay", "#516d51"],
  [Grade.Opening]: [book, "Book move", "#765a44"],
  [Grade.Forced]: ["–", "Forced", "#5a5770"],
  [Grade.Inaccuracy]: ["?!", "Inaccuracy", "#84610c"],
  [Grade.Mistake]: ["?", "Mistake", "#bb5814"],
  [Grade.Blunder]: ["??", "Blunder", "#c83743"],
};

export default function MoveGrade({
  grade,
  sx,
}: {
  grade: Grade;
  sx?: SxProps<Theme>;
}) {
  const [symbol, label, background] = badges[grade];
  return (
    <Box
      component="span"
      role="img"
      title={label}
      aria-label={label}
      data-move-grade={grade}
      sx={[
        {
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          minWidth: "1.25rem",
          height: "1.25rem",
          px: 0.25,
          borderRadius: "50%",
          "--badge-background": background,
          bgcolor: background,
          color: "white",
          fontSize: ".69rem",
          fontWeight: 800,
          lineHeight: 1,
          flexShrink: 0,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {symbol}
    </Box>
  );
}
