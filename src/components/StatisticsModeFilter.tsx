import FilterListIcon from "@mui/icons-material/FilterList";
import { Box, Button, Checkbox, FormControlLabel, Stack, Typography } from "@mui/material";
import { timelineModeInfo } from "../hooks/Level1Stats";
import { InspectMenu } from "./InspectMenu";

type Props = {
  modes: string[];
  selected: string[] | null;
  onChange: (selection: string[] | null) => void;
};

const label = (mode: string) => mode === "null" ? timelineModeInfo(mode).label : `FM ${mode}`;

export default function StatisticsModeFilter({ modes, selected, onChange }: Props) {
  const active = selected ?? modes;
  const summary = selected === null ? "All modes" : selected.length === 0 ? "None selected"
    : selected.length <= 3 ? selected.map(label).join(", ") : `${selected.length} selected`;
  return <Stack direction="row" sx={{ alignItems: "center", gap: 1, flexWrap: "wrap", mt: 1 }}>
    <InspectMenu label="Frequency modes" disabled={!modes.length}
      buttonLabel={<><FilterListIcon fontSize="small" sx={{ mr: 1 }} />Frequency modes</>}>
      <Stack direction="row" spacing={1}>
        <Button size="small" variant="outlined" disabled={selected === null} onClick={() => onChange(null)}>Select all</Button>
        <Button size="small" disabled={!active.length} onClick={() => onChange([])}>Clear all</Button>
      </Stack>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(9rem,100%), 1fr))" }}>
        {modes.map(mode => <FormControlLabel key={mode} label={label(mode)} sx={{ m: 0 }}
          control={<Checkbox checked={active.includes(mode)} onChange={(_, checked) =>
            onChange(checked ? [...active, mode] : active.filter(key => key !== mode))} />} />)}
      </Box>
    </InspectMenu>
    <Typography variant="body2" color="text.secondary" aria-live="polite">{summary}</Typography>
  </Stack>;
}
