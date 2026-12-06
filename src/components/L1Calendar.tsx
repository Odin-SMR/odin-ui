import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Chip, Grid, LinearProgress, Paper, Stack, Tab, Tabs, Typography, useMediaQuery, useTheme } from "@mui/material";
import dayjs, { type Dayjs } from "dayjs";
import utc from "dayjs/plugin/utc";
import { useRef, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { usePublicL1Calendar, usePublicL1Dataset, type L1Release } from "../hooks/PublicL1";
import { canonicalMigrationBackend, migrationScansSchema } from "../odinApi/migration";
import { FREQMODE_COLOURS } from "../definitions";
import { L1ScanInfoPlot } from "./L1ScanInfoPlot";
import { OdinCalendar, type ObservationEvent } from "./OdinCalendar";
import { ScanTable } from "./ScanTable";
import { L1BPlots } from "./plots/L1b";
import { OdinTrack } from "./plots/OdinTrack";

dayjs.extend(utc);
export default function CalendarView() {
  const phone = useMediaQuery(useTheme().breakpoints.down("sm"));
  const [currentMonth, setCurrentMonth] = useState<Dayjs>(() => dayjs.utc("2015-01-01"));
  const [selected, setSelected] = useState<{ day: string; fm: number; backend: string; id?: string }>();
  const [scanId, setScanId] = useState<number>();
  const [retry, setRetry] = useState(0);
  const [view, setView] = useState("map");
  const [pickerOpen, setPickerOpen] = useState(true);

  const calendar = usePublicL1Calendar(currentMonth, retry);
  const release = useRef<L1Release | null>(null);
  const scansPath = selected ? `/rest_api/v5/freqmode_info/${selected.day}/${selected.fm}/?${new URLSearchParams({ backend: selected.backend })}` : null;
  const scans = usePublicL1Dataset(scansPath, migrationScansSchema, release, retry, "science");
  const log = scans.data?.Data;
  const events: ObservationEvent[] = (calendar.data?.Data ?? []).map((entry, index) => ({
    id: String(index), start: entry.Date, title: `${entry.Backend ?? "Unspecified backend"} · ${entry.FreqMode === null ? "Unspecified mode" : `FM ${entry.FreqMode}`} · ${entry.NumScan ?? "Missing"} scans`,
    color: entry.FreqMode === null ? undefined : FREQMODE_COLOURS[entry.FreqMode], extendedProps: { fm: entry.FreqMode, backend: entry.Backend },
  }));
  const choose = (event: ObservationEvent) => {
    if (typeof event.extendedProps?.fm !== "number" || typeof event.extendedProps.backend !== "string") return;
    setSelected({ day: event.start.slice(0, 10), fm: event.extendedProps.fm, backend: canonicalMigrationBackend(event.extendedProps.backend), id: event.id });
    setScanId(undefined); setView("map"); setPickerOpen(false);
  };
  const chooseMonth = (month: Dayjs) => { setCurrentMonth(month.startOf("month")); setSelected(undefined); setScanId(undefined); setPickerOpen(true); };
  const rows = (log ?? []).flatMap((row) => row.ScanID === undefined ? [] : [{ scanid: row.ScanID, time: row.DateTime ?? undefined, lat: row.LatStart, lon: row.LonStart, quality: row.Quality, sza: row.SunZD }]);
  const track = rows.map((row) => ({ lat: row.lat, lon: row.lon, scanid: row.scanid }));

  const spectraSupported = selected?.backend === "AC1" || selected?.backend === "AC2";
  const spectrumPath = selected && scanId !== undefined && spectraSupported && scans.release
    ? `/rest_api/v5/level1/${selected.fm}/${scanId}/L1b/?${new URLSearchParams({ backend: selected.backend, release_id: scans.release })}` : null;
  return <Box sx={{ p: { xs: 2, sm: 3, xl: 4 }, maxWidth: 1920, mx: "auto" }}><Stack spacing={2}>
    <Box><Button component={RouterLink} to="/explore">← Explore observations</Button></Box>
    <Typography component="h1" variant="h3">Level 1 observations</Typography>
    {!selected && <Typography color="text.secondary">Choose a day and frequency mode, then explore a scan on the map.</Typography>}
    <Typography variant="body2" color="text.secondary">
      Daily counts come from the verified S3 calendar. Scan lists and spectra come from the exported mission data.
      {" "}<Button component={RouterLink} to="/migration" size="small">Check full-mission validation</Button>
    </Typography>
    <Accordion expanded={pickerOpen} onChange={(_, expanded) => setPickerOpen(expanded)} disableGutters variant="outlined">
      <AccordionSummary expandIcon={<ExpandMoreIcon />} aria-controls="l1-period" id="l1-period-heading"><Typography component="h2" variant="subtitle1">{selected ? `Change observation · ${selected.day} UTC · FM ${selected.fm}` : "Choose a day & frequency mode"}</Typography></AccordionSummary>
      <AccordionDetails id="l1-period" sx={{ p: 0 }}>
        {calendar.error && <Alert severity="error" action={<Button onClick={() => setRetry(retry + 1)}>Retry</Button>} sx={{ m: 2 }}>Observation records could not be loaded. {calendar.error}</Alert>}
        <OdinCalendar loading={calendar.loading} events={events} month={currentMonth} setMonth={chooseMonth} onSelect={choose} selectedId={selected?.id} unavailable={!!calendar.error} />
      </AccordionDetails>
    </Accordion>
    <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1, alignItems: "center" }} aria-live="polite">
      <Chip label={selected ? `${selected.backend}` : "1. Choose a day and frequency mode"} variant="outlined" />
      <Chip label={scanId === undefined ? "2. Select a scan" : `Scan ${scanId}`} color={scanId === undefined ? "default" : "primary"} />
      {scanId !== undefined && scans.release && selected && <Button component="a" target="_blank" rel="noopener" href={`/rest_api/v5/level1/${selected.fm}/${scanId}/Log/?${new URLSearchParams({ backend: selected.backend, release_id: scans.release })}`}>Open scan log JSON</Button>}
      {scanId !== undefined && (!phone || view !== "spectrum") && <Button onClick={() => { if (phone) { setView("spectrum"); requestAnimationFrame(() => document.getElementById("l1-panel-spectrum")?.scrollIntoView({ behavior: "smooth", block: "start" })); } else document.getElementById("l1-panel-spectrum")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>View spectrum</Button>}
    </Stack>
    {scans.release && <Alert severity={scans.validated ? "info" : "warning"} sx={{ overflowWrap: "anywhere" }}>
      {scans.validated ? "Validated S3 release" : "Exported S3 release awaiting full-mission validation"} · {scans.release}
    </Alert>}
    {scans.loading && <Box role="status"><LinearProgress /><Typography sx={{ mt: 1 }}>Loading scans…</Typography></Box>}
    {scans.error && <Alert severity="error" action={<Button onClick={() => setRetry(retry + 1)}>Retry</Button>}>Scans could not be loaded. {scans.error}</Alert>}
    {log && !log.length && <Alert severity="info">No scans are stored for this day and frequency mode.</Alert>}
    {phone && <Tabs value={view} onChange={(_, next: string) => setView(next)} variant="scrollable" scrollButtons="auto" aria-label="Observation view">
      {["map", "geometry", "spectrum"].map((value) => <Tab key={value} label={value} value={value} id={`l1-tab-${value}`} aria-controls={`l1-panel-${value}`} />)}
    </Tabs>}
    <Grid container spacing={2}>
      {(!phone || view === "map") && <Grid size={{ xs: 12, md: 7 }}><Paper variant="outlined" role={phone ? "tabpanel" : undefined} id="l1-panel-map" aria-labelledby={phone ? "l1-tab-map" : undefined} sx={{ p: 2, minHeight: { xs: 440, md: 480 }, display: "flex", flexDirection: "column" }}>
        <Typography component="h2" variant="h6" sx={{ mb: 1 }}>Scan start locations</Typography>
        <OdinTrack key={`${selected?.day}/${selected?.fm}`} data={log === undefined ? undefined : track} scanid={scanId} selectedScanid={setScanId} loading={scans.loading} />
      </Paper></Grid>}
      {(!phone || view === "geometry") && <Grid size={{ xs: 12, md: 5 }}><Paper variant="outlined" role={phone ? "tabpanel" : undefined} id="l1-panel-geometry" aria-labelledby={phone ? "l1-tab-geometry" : undefined} sx={{ p: 2, minHeight: { xs: 440, md: 480 }, display: "flex", flexDirection: "column" }}>
        <Typography component="h2" variant="h6">Solar geometry</Typography>
        <Box sx={{ flex: 1, minHeight: 0 }}><L1ScanInfoPlot data={log} scanid={scanId} selectedScanid={setScanId} /></Box>
      </Paper></Grid>}
    </Grid>
    {(!phone || view === "spectrum") && <Box role={phone ? "tabpanel" : undefined} id="l1-panel-spectrum" aria-labelledby={phone ? "l1-tab-spectrum" : undefined} sx={{ scrollMarginTop: 100 }}>{selected && !spectraSupported ? <Alert severity="info">Reconstructed spectra are unavailable for {selected.backend}.</Alert> : <L1BPlots scanid={scanId} freqmode={selected?.fm} path={spectrumPath} release={release} />}</Box>}
    {!!rows.length && <Accordion disableGutters variant="outlined">
      <AccordionSummary expandIcon={<ExpandMoreIcon />} aria-controls="l1-scans" id="l1-scans-heading"><Typography component="h2" variant="subtitle1">Scan list & exact values · {rows.length}</Typography></AccordionSummary>
      <AccordionDetails id="l1-scans"><ScanTable rows={rows} selected={scanId} onSelect={setScanId} /></AccordionDetails>
    </Accordion>}
  </Stack></Box>;
}
