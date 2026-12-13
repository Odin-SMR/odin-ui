import { formatCount } from "./plots/displayNumbers";
import { Alert, Box, Button, Grid, Link, LinearProgress, Paper, Stack, Tab, Tabs, Typography, useMediaQuery, useTheme } from "@mui/material";
import dayjs, { type Dayjs } from "dayjs";
import utc from "dayjs/plugin/utc";
import { useRef, useState } from "react";
import { Link as RouterLink, useNavigate, useSearchParams } from "react-router-dom";
import { usePublicL1Calendar, usePublicL1Dataset, type L1Release } from "../hooks/PublicL1";
import { canonicalMigrationBackend, migrationScansSchema } from "../odinApi/migration";
import { FREQMODE_COLOURS } from "../definitions";
import { L1ScanInfoPlot } from "./L1ScanInfoPlot";
import { OdinCalendar, type ObservationEvent } from "./OdinCalendar";
import { l1ScanUrl, l2ScanUrl, observationDay, scanBackend, scanNumber } from "./scanNavigation";
import { useL2ProfileDay } from "../hooks/useL2Scans";
import { ScanTable } from "./ScanTable";
import { L1BPlots } from "./plots/L1b";
import { OdinTrack } from "./plots/OdinTrack";

dayjs.extend(utc);
export default function CalendarView() {
  const phone = useMediaQuery(useTheme().breakpoints.down("sm"));
  const [query] = useSearchParams();
  const navigate = useNavigate();
  const day = observationDay(query.get("day"));
  const fm = scanNumber(query.get("fm"));
  const backend = scanBackend(query.get("backend"));
  const requestedScan = scanNumber(query.get("scan"));
  const selected = day && fm !== undefined && backend ? { day, fm, backend } : undefined;
  const month = day ?? observationDay(`${query.get("month")}-01`) ?? "2015-01-01";
  const currentMonth = dayjs.utc(month).startOf("month");
  const [retry, setRetry] = useState(0);
  const [view, setView] = useState(requestedScan === undefined ? "map" : "spectrum");
  const observationHeading = useRef<HTMLHeadingElement>(null);

  const calendar = usePublicL1Calendar(currentMonth, retry);
  const release = useRef<L1Release | null>(null);
  const scansPath = selected ? `/rest_api/v5/freqmode_info/${selected.day}/${selected.fm}/?${new URLSearchParams({ backend: selected.backend })}` : null;
  const scans = usePublicL1Dataset(scansPath, migrationScansSchema, release, retry, "science");
  const log = scans.data?.Data;
  const events: ObservationEvent[] = (calendar.data?.Data ?? []).map((entry, index) => ({
    id: String(index), start: entry.Date, title: `${entry.Backend ?? "Unspecified backend"} · ${entry.FreqMode === null ? "Unspecified mode" : `FM ${entry.FreqMode}`} · ${formatCount(entry.NumScan)} scans`,
    color: entry.FreqMode === null ? undefined : FREQMODE_COLOURS[entry.FreqMode], extendedProps: { fm: entry.FreqMode, backend: entry.Backend },
  }));
  const choose = (event: ObservationEvent) => {
    if (typeof event.extendedProps?.fm !== "number" || typeof event.extendedProps.backend !== "string") return;
    navigate(l1ScanUrl({ day: event.start.slice(0, 10), fm: event.extendedProps.fm, backend: canonicalMigrationBackend(event.extendedProps.backend) }));
    setView("map");
    requestAnimationFrame(() => observationHeading.current?.focus());
  };
  const chooseMonth = (next: Dayjs) => { navigate(`/level1/calendar?month=${next.format("YYYY-MM")}`); };
  const rows = (log ?? []).filter((row) => row.FreqMode === fm).map((row) => ({ scanid: row.ScanID, time: row.DateTime ?? undefined, lat: row.LatStart, lon: row.LonStart, quality: row.Quality, sza: row.SunZD }));
  const selectedScan = log?.find((row) => row.ScanID === requestedScan && row.FreqMode === fm);
  const scanId = selectedScan?.ScanID;
  const selectScan = (id: number | undefined) => { if (selected) navigate(l1ScanUrl(selected, id)); };
  const selectedEvent = events.find((event) => event.start === day && event.extendedProps?.fm === fm &&
    typeof event.extendedProps?.backend === "string" && canonicalMigrationBackend(event.extendedProps.backend) === backend);
  const [profilesRetry, setProfilesRetry] = useState(0);
  const profiles = useL2ProfileDay(day, selectedScan, profilesRetry);
  const track = rows.map((row) => ({ lat: row.lat, lon: row.lon, scanid: row.scanid }));

  const spectraSupported = selected?.backend === "AC1" || selected?.backend === "AC2";
  const viewSpectrum = () => {
    if (phone) setView("spectrum");
    requestAnimationFrame(() => document.getElementById("l1-panel-spectrum")?.focus());
  };
  const spectrumPath = selected && scanId !== undefined && spectraSupported && scans.release
    ? `/rest_api/v5/level1/${selected.fm}/${scanId}/L1b/?${new URLSearchParams({ backend: selected.backend, release_id: scans.release })}` : null;
  return <Box sx={{ p: { xs: 2, sm: 3, xl: 4 }, maxWidth: 1920, mx: "auto" }}><Stack spacing={2}>
    <Box><Link component={RouterLink} to="/explore">← Explore data</Link></Box>
    <Box><Typography component="h1" variant="h3">Level 1 observations</Typography>
      <Typography color="text.secondary">Choose an observation to see its scan locations, solar geometry and calibrated spectra.</Typography>
    </Box>
    {!selected && (query.has("day") || query.has("fm") || query.has("backend") || query.has("scan")) && <Alert severity="warning">This observation link has an invalid date, frequency mode or backend.</Alert>}
    {selected && <>
      <Box>
        <Typography id="l1-observation" ref={observationHeading} tabIndex={-1} component="h2" variant="h5">{selected.day} UTC · {selected.backend} · FM {selected.fm}</Typography>
        <Stack component="nav" aria-label="Observation sections" direction="row" useFlexGap sx={{ flexWrap: "wrap", alignItems: "center", gap: 2, mt: 1 }}>
          <Link href="#l1-period-heading">Change observation</Link>
          {!!rows.length && <Link href="#l1-scans-heading">Scan list ({rows.length})</Link>}
          {scanId !== undefined && scans.release && <Link target="_blank" rel="noopener" href={`/rest_api/v5/level1/${selected.fm}/${scanId}/Log/?${new URLSearchParams({ backend: selected.backend, release_id: scans.release })}`}>Scan {scanId} log (JSON)</Link>}
          {profiles.day && scanId !== undefined && <Link component={RouterLink} to={l2ScanUrl({ ...selected, day: profiles.day }, scanId)}>Retrieved profiles for scan {scanId}</Link>}
          {scanId !== undefined && (!phone || view !== "spectrum") && <Button onClick={viewSpectrum}>View spectrum</Button>}
        </Stack>
      </Box>
      {profiles.error && <Alert severity="warning" action={<Button onClick={() => setProfilesRetry(value => value + 1)}>Retry Level 2 lookup</Button>}>Level 2 profile availability could not be checked.</Alert>}
      {query.has("scan") && log && scanId === undefined && <Alert severity="info">The requested scan is unavailable for this Level 1 observation.</Alert>}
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
          <OdinTrack key={`${selected.day}/${selected.fm}`} data={log === undefined ? undefined : track} scanid={scanId} selectedScanid={selectScan} loading={scans.loading} />
        </Paper></Grid>}
        {(!phone || view === "geometry") && <Grid size={{ xs: 12, md: 5 }}><Paper variant="outlined" role={phone ? "tabpanel" : undefined} id="l1-panel-geometry" aria-labelledby={phone ? "l1-tab-geometry" : undefined} sx={{ p: 2, minHeight: { xs: 440, md: 480 }, display: "flex", flexDirection: "column" }}>
          <Typography component="h2" variant="h6">Solar geometry</Typography>
          <Box sx={{ flex: 1, minHeight: 0 }}><L1ScanInfoPlot data={log} scanid={scanId} selectedScanid={selectScan} /></Box>
        </Paper></Grid>}
      </Grid>
      {(!phone || view === "spectrum") && <Box role={phone ? "tabpanel" : undefined} id="l1-panel-spectrum" tabIndex={-1} aria-labelledby={phone ? "l1-tab-spectrum" : undefined} sx={{ scrollMarginTop: 100 }}>{!spectraSupported ? <Alert severity="info">Reconstructed spectra are unavailable for {selected.backend}.</Alert> : <L1BPlots scanid={scanId} freqmode={selected.fm} path={spectrumPath} release={release} />}</Box>}
      {!!rows.length && <Box component="section" id="l1-scans" aria-labelledby="l1-scans-heading">
        <Typography component="h2" variant="h6" id="l1-scans-heading" gutterBottom>Scan list · {rows.length} records</Typography>
        <ScanTable rows={rows} selected={scanId} onSelect={(id) => { selectScan(id); viewSpectrum(); }} />
      </Box>}
    </>}
    <Box component="section" id="l1-period" aria-labelledby="l1-period-heading" sx={{ borderTop: 1, borderColor: "divider", pt: 2 }}>
      <Typography component="h2" variant="h5" id="l1-period-heading">Observation calendar</Typography>
      {calendar.error && <Alert severity="error" action={<Button onClick={() => setRetry(retry + 1)}>Retry</Button>}>Observation records could not be loaded. {calendar.error}</Alert>}
      <OdinCalendar loading={calendar.loading} events={events} month={currentMonth} setMonth={chooseMonth} onSelect={choose} selectedId={selectedEvent?.id} unavailable={!!calendar.error} />
      <Typography variant="body2" color="text.secondary">Daily counts come from the verified S3 calendar. <Link component={RouterLink} to="/migration">Archive validation status</Link></Typography>
    </Box>
  </Stack></Box>;
}
