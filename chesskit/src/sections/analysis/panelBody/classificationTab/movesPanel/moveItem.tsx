import { Box, ButtonBase } from "@mui/material";
import { useEffect, useRef } from "react";
import { MoveClassification } from "@/types/enums";
import PrettyMoveSan from "@/components/prettyMoveSan";
import MoveGrade from "@/components/MoveGrade";

interface Props {
  san: string;
  moveClassification?: MoveClassification;
  selected: boolean;
  onSelect: () => void;
  moveColor: "w" | "b";
}

export default function MoveItem({
  san,
  moveClassification,
  selected,
  onSelect,
  moveColor,
}: Props) {
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const move = button.current;
    const panel = move?.closest("#moves-panel");
    if (!selected || !move || !panel) return;
    const bounds = panel.getBoundingClientRect();
    const item = move.getBoundingClientRect();
    if (item.top < bounds.top || item.bottom > bounds.bottom) {
      panel.scrollTop += item.top - bounds.top - panel.clientHeight / 2;
    }
  }, [selected]);

  return (
    <ButtonBase
      ref={button}
      onClick={onSelect}
      aria-current={selected ? "step" : undefined}
      title={san}
      sx={{
        minHeight: 34,
        width: "100%",
        justifyContent: "flex-start",
        borderRadius: 1,
        px: 1,
        gap: 0.75,
        bgcolor: selected ? "action.selected" : undefined,
        "&:hover": { bgcolor: "action.hover" },
        "&.Mui-focusVisible": {
          outline: "2px solid",
          outlineColor: "primary.main",
        },
      }}
    >
      <Box component="span">
        <PrettyMoveSan
          san={san}
          color={moveColor}
          typographyProps={{ fontSize: ".88rem" }}
        />
      </Box>
      {moveClassification && <MoveGrade grade={moveClassification} />}
    </ButtonBase>
  );
}
