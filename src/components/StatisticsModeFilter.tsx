import FilterListIcon from "@mui/icons-material/FilterList";
import { Box, Button, Checkbox, FormControlLabel, Link, Stack, TextField, Typography } from "@mui/material";
import { timelineModeInfo, type TimelineRequest } from "../hooks/Level1Stats";
import type { DistributionState } from "../hooks/Level2Stats";
import { InspectMenu } from "./InspectMenu";

export type FrequencyModeSelection = {
  selectedModes: string[] | null;
  onModeChange: (selection: string[] | null) => void;
};

const handbook = { title: "Level 1 ATBD, Tables A.1–A.2", href: "/documents/L1_ATBD.pdf#page=32" };
const presetGroups = [
  {
    name: "Observing modes",
    presets: [
      { name: "Summer mesosphere", modes: ["13", "14", "113"], source: handbook },
      { name: "Stratospheric", modes: ["1", "2", "102"], source: handbook },
      { name: "Water isotope", modes: ["8", "17", "19", "21", "119", "121"], source: handbook },
      { name: "Transport", modes: ["22", "23", "24", "25"], source: handbook },
    ],
  },
  {
    name: "Mesospheric studies",
    presets: [
      {
        name: "Water vapour and temperature study", modes: ["13", "19"],
        source: { title: "Grieco et al. (2021), Fig. 3", href: "https://doi.org/10.5194/amt-14-5823-2021" },
      },
      {
        name: "Carbon monoxide study", modes: ["14", "22", "24"],
        source: { title: "Grieco et al. (2020), Fig. 7", href: "https://doi.org/10.5194/amt-13-5013-2020" },
      },
    ],
  },
];
const presets = presetGroups.flatMap(group => group.presets);
const label = (mode: string) => mode === "null" ? timelineModeInfo(mode).label : `FM ${mode}`;

type Props = FrequencyModeSelection & { panels: { timeline: TimelineRequest; distribution: DistributionState }[] };

export default function StatisticsModeFilter({ panels, selectedModes: selected, onModeChange: onChange }: Props) {
  const modes = Array.from(new Set([
    ...panels.flatMap(({ timeline, distribution }) => [...Object.keys(timeline.series.Data), ...(distribution.data?.modes.map(String) ?? [])]),
    ...(selected ?? []),
  ])).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const active = selected ?? modes;
  const preset = selected && presets.find(({ modes }) =>
    modes.length === selected.length && modes.every(mode => selected.includes(mode)));
  const summary = selected === null ? "All modes" : selected.length === 0 ? "None selected"
    : selected.length <= 3 ? selected.map(label).join(", ") : `${selected.length} selected`;
  return <Stack direction="row" sx={{ alignItems: "center", gap: 1, flexWrap: "wrap", mt: 1 }}>
    <InspectMenu label="Frequency modes" disabled={!modes.length}
      buttonLabel={<><FilterListIcon fontSize="small" sx={{ mr: 1 }} />Frequency modes</>}>
      <TextField select fullWidth size="small" label="Preset" value={preset?.name ?? ""}
        slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
        onChange={event => {
          const choice = presets.find(item => item.name === event.target.value);
          if (choice) onChange(choice.modes);
        }}
        helperText={preset && <>
          FM {preset.modes.join(", ")} · <Link href={preset.source.href} target="_blank" rel="noopener noreferrer">{preset.source.title}</Link>
        </>}>
        <option value="" disabled>{selected?.length ? "Custom selection" : "Choose a preset"}</option>
        {presetGroups.map(group => <optgroup key={group.name} label={group.name}>
          {group.presets.map(item => <option key={item.name} value={item.name}>{item.name}</option>)}
        </optgroup>)}
      </TextField>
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
    <Typography variant="body2" color="text.secondary" aria-live="polite">
      {preset ? `${preset.name} · FM ${preset.modes.join(", ")}` : summary}
    </Typography>
  </Stack>;
}
