import { IconButton, Stack, Tooltip } from "@mui/material";
import BoardSettings from "./board/BoardSettings";
import { useEffect, useState } from "react";
import WorkspaceIcon from "./WorkspaceIcon";

type Action = () => void;
type Props = {
  flip: Action;
  first?: Action;
  previous?: Action;
  next?: Action;
  last?: Action;
  copy?: Action;
  format?: "FEN" | "PGN";
};

export default function BoardControls({
  flip,
  first,
  previous,
  next,
  last,
  copy,
  format = "PGN",
}: Props) {
  const [settings, setSettings] = useState(false);
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        e.defaultPrevented
      )
        return;
      if (
        e.target instanceof HTMLElement &&
        e.target.closest(
          "input,textarea,select,[contenteditable],[role=dialog],[role=listbox],[role=combobox]"
        )
      )
        return;
      const commands: Record<string, Action | undefined> = {
        f: flip,
        ArrowDown: first,
        ArrowLeft: previous,
        ArrowRight: next,
        ArrowUp: last,
      };
      const run = commands[e.key];
      if (run) {
        e.preventDefault();
        run();
      }
    }
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [flip, first, previous, next, last]);

  const buttons = [
    ["Flip board", "flip", flip],
    ["Reset board", "first", first],
    ["Go to previous move", "previous", previous],
    ["Go to next move", "next", next],
    ["Go to final position", "last", last],
    [`Copy ${format}`, "copy", copy],
    ["Board settings", "settings", () => setSettings(true)],
  ] as const;
  return (
    <Stack
      direction="row"
      role="group"
      aria-label="Board controls"
      justifyContent="space-between"
      sx={{
        width: "100%",
        "& > span": { minWidth: 0, maxWidth: "14.2857%" },
      }}
    >
      {buttons.map(([label, icon, run]) => (
        <Tooltip title={label} key={label}>
          <span>
            <IconButton
              aria-label={label}
              disabled={!run}
              onClick={run}
              sx={{
                width: "clamp(40px, 12vw, 58px)",
                height: 42,
                maxWidth: "100%",
                px: 0,
                "@media (max-height: 540px)": { "& svg": { fontSize: 19 } },
                borderRadius: 2,
                "& svg": { fontSize: 24 },
              }}
            >
              <WorkspaceIcon name={icon} />
            </IconButton>
          </span>
        </Tooltip>
      ))}
      <BoardSettings open={settings} onClose={() => setSettings(false)} />
    </Stack>
  );
}
