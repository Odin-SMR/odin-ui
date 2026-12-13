import { stringifyPilotJson } from "../odinApi/pilot";
import { saveJson } from "./plots/scientificValues";
import { formatCount } from "./plots/displayNumbers";
import { Alert, Box, Button } from "@mui/material";
import type { GroupedRow, TimelineRequest } from "../hooks/Level1Stats";
import { FrequencyTimelinePlot } from "./StackedBarPlot";

type Props = { timeline: TimelineRequest; level2: GroupedRow[]; selectedModes?: string[] | null };

export default function StackedBarPlotCompare({ timeline, level2, selectedModes }: Props) {
  const { year, series, loading, error } = timeline;
  if (error && level2.some(row => Object.entries(row).some(([key, value]) => key !== "group" && value !== null))) {
    const modes = Array.from(new Set(level2.flatMap(row => Object.keys(row).filter(key => key !== "group"))))
      .filter(mode => selectedModes?.includes(mode) ?? true);
    return <><Alert severity="warning">Level 1 statistics unavailable: {error}</Alert>
      {modes.length ? <Box sx={{ overflowX: "auto", mt: 2 }}><table>
        <caption>Available monthly Level 2 scan counts · {year}</caption>
        <thead><tr><th scope="col">Month</th>{modes.map(mode => <th scope="col" key={mode}>FM {mode}</th>)}</tr></thead>
        <tbody>{level2.map(row => <tr key={row.group}><th scope="row">{row.group}</th>{modes.map(mode => <td key={mode}>{formatCount(row[mode])}</td>)}</tr>)}</tbody>
      </table></Box> : <Box role="status">No Level 2 counts match the frequency-mode selection.</Box>}
      <Button onClick={() => saveJson({ year, level2 }, `odin-level2-scan-counts-${year}.json`, stringifyPilotJson)}>Download Level 2 counts JSON{selectedModes && " (all modes)"}</Button></>;
  }
  return <FrequencyTimelinePlot data={series} loading={loading} error={error} level2={level2} selectedModes={selectedModes} />;
}
