import { Alert, Button, Grid, Link, Paper, Stack, TextField, Typography } from "@mui/material";
import { useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useLevel2Stats } from "../hooks/Level2Stats";
import { monthId, useFrequencyModeData, type TimelineRequest } from "../hooks/Level1Stats";
import StackedBarPlotCompare from "./StackedBarPlottCompare";
import StatisticsModeFilter, { type FrequencyModeSelection } from "./StatisticsModeFilter";

export function Level1({ selectedModes, onModeChange }: FrequencyModeSelection) {
  const params = useParams<{ year: string; month: string }>();
  const navigate = useNavigate();
  const validYear = /^\d{1,4}$/.test(params.year ?? "") && Number(params.year) >= 1;
  const validMonth = /^\d{1,2}$/.test(params.month ?? "") && Number(params.month) >= 1 && Number(params.month) <= 12;
  const year = validYear ? Number(params.year) : null;
  const month = year !== null && validMonth ? Number(params.month) : null;
  const l1Pin = useRef<NonNullable<TimelineRequest["snapshot"]> | null>(null);
  const l2Pin = useRef<string | null>(null);
  const annual = useFrequencyModeData(null, true, null, l1Pin);
  const annualL2 = useLevel2Stats(null, null, true, l2Pin);
  const monthly = useFrequencyModeData(year, year !== null, null, l1Pin);
  const monthlyL2 = useLevel2Stats(year, null, year !== null, l2Pin);
  // Even on a deep link, pin the calendar request to the first verified statistics manifest.
  const waitingForSnapshot = !annual.snapshot && !monthly.snapshot && (annual.loading || monthly.loading);
  const daily = useFrequencyModeData(year, month !== null && !waitingForSnapshot, month, l1Pin);
  const dailyL2 = useLevel2Stats(year, month, month !== null, l2Pin);
  const chooseYear = (next: number) => navigate(`/level1/statistics/${next}`, { state: { focusTarget: "statistics-monthly" } });
  const chooseMonth = (next: number) => navigate(`/level1/statistics/${year}/${next}`, { state: { focusTarget: "statistics-daily" } });
  const panels = [
    { id: "statistics-annual", title: "Annual distribution", timeline: annual, distribution: annualL2, updateYear: chooseYear },
    ...(year !== null ? [{ id: "statistics-monthly", title: `${year} monthly distribution vs. L2`, timeline: monthly, distribution: monthlyL2, updateMonth: chooseMonth }] : []),
    ...(month !== null && year !== null ? [{ id: "statistics-daily", title: `${monthId(year, month)} daily distribution vs. L2`, timeline: waitingForSnapshot ? { ...daily, loading: true } : daily, distribution: dailyL2 }] : []),
  ];
  const firstLoadingPanel = panels.findIndex(panel => panel.timeline.loading || panel.distribution.loading);
  return <Grid container sx={{ p: { xs: 2, sm: 3, xl: 4 }, maxWidth: 1920, mx: "auto" }} spacing={2}>
    <Grid size={12}>
      <Typography component="h1" variant="h3">Measurement statistics</Typography>
      <Typography color="text.secondary" sx={{ mt: 1 }}>Compare stored Level 1 scan counts with distinct Level 2 scans that have a published retrieval, grouped by UTC date and frequency mode. Select a year to see months, then a month to see days.</Typography>
      <PeriodPicker key={`${year}/${month}`} year={year} month={month} chooseYear={chooseYear} chooseMonth={chooseMonth} clear={() => navigate("/level1/statistics")} />
      <StatisticsModeFilter panels={panels} selectedModes={selectedModes} onModeChange={onModeChange} />
    </Grid>
    {params.year && !validYear && <Grid size={12}><Alert severity="warning">The requested comparison year is invalid. Enter a calendar year from 1 to 9999.</Alert></Grid>}
    {params.month && !validMonth && <Grid size={12}><Alert severity="warning">The requested comparison month is invalid. Choose a month from 1 to 12.</Alert></Grid>}
    {panels.map(({ id, title, timeline, distribution, ...drill }, index) => <Grid key={title} size={{ xs: 12, lg: panels.length === 1 || "Month" in timeline.series ? 12 : 6 }}>
      <Paper variant="outlined" sx={{ p: 2 }}><Stack spacing={1}>
        <Typography component="h2" id={id} tabIndex={-1} data-focus-pending={firstLoadingPanel >= 0 && firstLoadingPanel <= index ? "" : undefined} variant="h6">{title}</Typography>
        {"Month" in timeline.series && <Stack direction="row" sx={{ gap: 2, flexWrap: "wrap" }}>
          <Link href={`/level1/calendar?month=${monthId(timeline.series.Year, timeline.series.Month)}`}>Level 1 calendar for this month</Link>
          <Link href={`/level2/calendar/${timeline.series.Year}/${timeline.series.Month}`}>Level 2 calendar for this month</Link>
        </Stack>}
        <StackedBarPlotCompare timeline={timeline} distribution={distribution} selectedModes={selectedModes} {...drill} />
      </Stack></Paper>
    </Grid>)}
  </Grid>;
}

function PeriodPicker({ year, month, chooseYear, chooseMonth, clear }: {
  year: number | null; month: number | null; chooseYear: (year: number) => void; chooseMonth: (month: number) => void; clear: () => void;
}) {
  const [draftYear, setDraftYear] = useState(String(year ?? ""));
  const valid = /^\d{1,4}$/.test(draftYear) && Number(draftYear) >= 1;
  return <Stack direction="row" sx={{ my: 2, gap: 1, flexWrap: "wrap", alignItems: "center" }}>
    <Stack component="form" direction="row" sx={{ gap: 1, flexWrap: "wrap", maxWidth: "100%" }} onSubmit={event => { event.preventDefault(); if (valid) chooseYear(Number(draftYear)); }}>
      <TextField label="Comparison year" value={draftYear} onChange={event => setDraftYear(event.target.value)} size="small"
        placeholder="2015" sx={{ width: "9rem", maxWidth: "100%" }} slotProps={{ htmlInput: { inputMode: "numeric", pattern: "[0-9]{1,4}", maxLength: 4 } }} />
      <Button variant="outlined" type="submit" disabled={!valid}>View monthly</Button>
    </Stack>
    {year !== null && <TextField select size="small" label="Comparison month" value={month ?? ""} slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
      onChange={event => event.target.value ? chooseMonth(Number(event.target.value)) : chooseYear(year)}>
      <option value="">All months</option>
      {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{new Intl.DateTimeFormat("en", { month: "long", timeZone: "UTC" }).format(Date.UTC(2000, i))}</option>)}
    </TextField>}
    {year !== null && <Button onClick={clear}>Clear comparison</Button>}
  </Stack>;
}
