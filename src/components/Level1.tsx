import Alert from "@mui/material/Alert";
import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useLevel2Stats } from "../hooks/Level2Stats";
import { timelineModeKeys, useFrequencyModeData, type TimelineRequest } from "../hooks/Level1Stats";
import StackedBarPlot from "./StackedBarPlot";
import StackedBarPlotCompare from "./StackedBarPlottCompare";
import StatisticsModeFilter from "./StatisticsModeFilter";

export const Level1 = () => {
  const { year } = useParams<{ year: string }>();
  const annual = useFrequencyModeData(null);
  const [selectedModes, setSelectedModes] = useState<string[] | null>(null);
  const validYear = year !== undefined && /^\d{1,4}$/.test(year) && Number(year) >= 1 && Number(year) <= 9999;
  return <StatisticsView key={year ?? "annual"} focusYear={validYear ? Number(year) : null} invalidYear={year !== undefined && !validYear}
    annual={annual} selectedModes={selectedModes} onModeChange={setSelectedModes} />;
};

type ViewProps = {
  focusYear: number | null; invalidYear: boolean; annual: TimelineRequest;
  selectedModes: string[] | null; onModeChange: (selection: string[] | null) => void;
};
function StatisticsView({ focusYear, invalidYear, annual, selectedModes, onModeChange }: ViewProps) {
  const navigate = useNavigate();
  const [draftYear, setDraftYear] = useState(focusYear === null ? "" : String(focusYear));
  const validDraft = /^\d{1,4}$/.test(draftYear) && Number(draftYear) >= 1 && Number(draftYear) <= 9999;
  const level2 = useLevel2Stats(focusYear);
  const monthly = useFrequencyModeData(focusYear, focusYear !== null);
  const modes = Array.from(new Set([
    ...timelineModeKeys(annual.series),
    ...(focusYear === null ? [] : timelineModeKeys(monthly.series, level2.rows)),
    ...(selectedModes ?? []),
  ])).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const failedModes = level2.failedModes.filter(mode => selectedModes?.includes(String(mode)) ?? true);
  const chooseYear = (selected: number) => navigate(`/level1/statistics/${selected}`);
  return <Grid container sx={{ p: { xs: 2, sm: 3, xl: 4 }, maxWidth: 1920, mx: "auto" }} spacing={2}>
    <Grid size={12}>
      <Typography component="h1" variant="h3">Measurement statistics</Typography>
      <Typography color="text.secondary" sx={{ mt: 1 }}>Select a year on the chart or enter one to compare monthly scan counts.</Typography>
      <Stack component="form" direction="row" sx={{ mt: 2, gap: 1, flexWrap: "wrap", alignItems: "center" }}
        onSubmit={(event) => { event.preventDefault(); if (validDraft) chooseYear(Number(draftYear)); }}>
        <TextField label="Comparison year" value={draftYear} onChange={(event) => setDraftYear(event.target.value)} size="small"
          placeholder="2015" sx={{ width: "10rem", maxWidth: "100%" }}
          slotProps={{ htmlInput: { inputMode: "numeric", pattern: "[0-9]{1,4}", maxLength: 4 } }} />
        <Button variant="outlined" type="submit" disabled={!validDraft}>View monthly</Button>
        {focusYear !== null && <Button onClick={() => navigate("/level1/statistics")}>Clear comparison</Button>}
      </Stack>
      <StatisticsModeFilter modes={modes} selected={selectedModes} onChange={onModeChange} />
    </Grid>
    {invalidYear && <Grid size={12}><Alert severity="warning">The requested comparison year is invalid. Enter a calendar year from 1 to 9999.</Alert></Grid>}
    {focusYear !== null && <Grid size={{ xs: 12, lg: 6 }}>
      <Paper variant="outlined" sx={{ p: 2 }}><Stack spacing={1}>
        <Typography component="h2" variant="h6">{focusYear} monthly distribution vs. L2</Typography>
        <Typography variant="body2" color="text.secondary">Each month: Level 1 on the left · Level 2 on the right. Colors identify frequency modes. Missing counts stay missing.</Typography>
        {level2.loading && <Typography role="status">Loading Level 2 comparison statistics…</Typography>}
        {level2.error && <Alert severity="warning">{level2.error}</Alert>}
        {!level2.error && !!failedModes.length && <Alert severity="warning">Level 2 statistics are unavailable for frequency modes {failedModes.join(", ")}. Their counts remain missing and have not been replaced with zero.</Alert>}
        {!level2.loading && <StackedBarPlotCompare timeline={monthly} level2={level2.rows} selectedModes={selectedModes} />}
      </Stack></Paper>
    </Grid>}
    <Grid size={{ xs: 12, lg: focusYear === null ? 12 : 6 }}>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography component="h2" variant="h6">Annual distribution</Typography>
        <Typography variant="body2" color="text.secondary">Level 1 scan counts from the mission snapshot in S3, summed by calendar year.</Typography>
        <StackedBarPlot timeline={annual} updateYear={chooseYear} selectedModes={selectedModes} />
      </Paper>
    </Grid>
  </Grid>;
}
