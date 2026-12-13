import { Alert, Link, Typography } from "@mui/material";
import { monthDays, type TimelineRequest, type TimelineResponse } from "../hooks/Level1Stats";
import type { DistributionState } from "../hooks/Level2Stats";
import { FrequencyTimelinePlot } from "./StackedBarPlot";

type Props = {
  timeline: TimelineRequest; distribution: DistributionState; selectedModes?: string[] | null;
  updateYear?: (year: number) => void; updateMonth?: (month: number) => void;
};

export default function StackedBarPlotCompare({ timeline, distribution, selectedModes, updateYear, updateMonth }: Props) {
  const { year, month, series, loading, error } = timeline;
  let axes: TimelineResponse = series;
  if (error || loading) {
    if (year === null) axes = { Years: [], Data: {} };
    else if (!month) axes = { Year: year, Months: Array.from({ length: 12 }, (_, i) => i + 1), Data: {} };
    else axes = { Year: year, Month: month, Days: monthDays(year, month), Data: {} };
  }
  return <>
    {loading && <Typography role="status">Loading Level 1 statistics…</Typography>}
    {distribution.loading && <Typography role="status">Loading Level 2 comparison statistics…</Typography>}
    {error && <Alert severity="warning">Level 1 statistics unavailable: {error}</Alert>}
    {distribution.error && <Alert severity="warning">Level 2 statistics unavailable: {distribution.error}</Alert>}
    {timeline.manifestUrl && <Link href={timeline.manifestUrl} variant="body2">Level 1 statistics manifest</Link>}
    {distribution.data && <Typography variant="caption" sx={{ display: "block", overflowWrap: "anywhere" }}>Level 2 snapshot · {distribution.data.snapshot_id}</Typography>}
    {((!loading && !error) || distribution.data) && <FrequencyTimelinePlot data={axes} loading={false} error={null}
      timeline={timeline} distribution={distribution} level2={distribution.rows} selectedModes={selectedModes} updateYear={updateYear} updateMonth={updateMonth} />}
  </>;
}
