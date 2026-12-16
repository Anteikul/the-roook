import { AVAILABLE_ENGINES, ENGINE_LABELS } from "@/constants";
import { FormControl, InputLabel, MenuItem, Select } from "@mui/material";
import { useAtom } from "jotai";
import { useId } from "react";
import { engineNameAtom } from "../analysis/states";

export default function EnginePicker({
  disabled = false,
}: {
  disabled?: boolean;
}) {
  const [engine, setEngine] = useAtom(engineNameAtom);
  const labelId = useId();
  return (
    <FormControl size="small" fullWidth disabled={disabled}>
      <InputLabel id={labelId}>Engine</InputLabel>
      <Select
        labelId={labelId}
        label="Engine"
        value={engine}
        renderValue={(value) => ENGINE_LABELS[value].small}
        onChange={(event) => {
          const selected = AVAILABLE_ENGINES.find(
            (name) => name === event.target.value
          );
          if (selected) setEngine(selected);
        }}
      >
        {AVAILABLE_ENGINES.map((name) => (
          <MenuItem key={name} value={name}>
            {ENGINE_LABELS[name].full}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}
