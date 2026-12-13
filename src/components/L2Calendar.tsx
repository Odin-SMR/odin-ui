import { formatCount } from "./plots/displayNumbers";
import { Alert, Box, Button, Link, LinearProgress, Paper, Stack, Typography } from "@mui/material";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import { useEffect, useRef, useState } from "react";
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from "react-router-dom";
import type { z } from "zod";
import { FREQMODE_COLOURS } from "../definitions";
import { createApiClient, schemas } from "../odinApi/cloud_client";
import { L2ProductPlots } from "./L2ProductPlots";
import { OdinCalendar, type ObservationEvent } from "./OdinCalendar";
import { usePublicL1Dataset, type L1Release } from "../hooks/PublicL1";
import { useL2Scans } from "../hooks/useL2Scans";
import { l1ScanUrl, logObservation, scanBackend, scanNumber, v4LogSchema } from "./scanNavigation";
import { ScanTable } from "./ScanTable";
import { OdinTrack } from "./plots/OdinTrack";

dayjs.extend(utc);
const api = createApiClient("/api");
type FreqModeDays = z.infer<typeof schemas.FreqModeDays>;

export function L2Calendar() {
  const params = useParams<{ year: string; month: string; day: string; fm: string }>();
  const navigate = useNavigate();
  const monthKey = params.year && params.month ? `${params.year}-${params.month.padStart(2, "0")}` : "2015-01";
  const currentMonth = dayjs.utc(`${monthKey}-01`);
  const validMonth = /^\d{4}-(0[1-9]|1[0-2])$/.test(monthKey) && currentMonth.isValid();
  const requestedDay = params.day ? `${monthKey}-${params.day.padStart(2, "0")}` : undefined;
  const validDay = requestedDay && dayjs.utc(requestedDay).format("YYYY-MM-DD") === requestedDay;
  const fm = params.fm !== undefined && /^\d+$/.test(params.fm) && Number.isSafeInteger(Number(params.fm)) ? Number(params.fm) : undefined;
  const selected = validDay && fm !== undefined ? { day: requestedDay, fm } : undefined;
  const [calendar, setCalendar] = useState<FreqModeDays>([]);
  const [query, setQuery] = useSearchParams();
  const requestedScan = scanNumber(query.get("scan"));
  const backendHint = scanBackend(query.get("backend"));
  const invalidHint = query.has("backend") && !backendHint;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [retry, setRetry] = useState(0);
  const dayKey = selected?.day;
  const modeKey = selected?.fm;

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setCalendar([]); setError(undefined); setLoading(validMonth);
    if (validMonth) api.l2_calendar_calendar_get({ queries: { month: Number(monthKey.slice(5)), year: Number(monthKey.slice(0, 4)) }, signal: controller.signal })
      .then((data) => { if (active) setCalendar(data); })
      .catch(() => { if (active) setError("Level 2 observation records could not be loaded. Try again."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [monthKey, validMonth, retry]);

  const { scans, error: scanError, loading: loadingScans } = useL2Scans(dayKey, modeKey, retry);
  const scanId = scans.some((scan) => scan.scanid === requestedScan) ? requestedScan : undefined;
  const selectScan = (id: number | undefined) => {
    if (id !== scanId) setQuery(id === undefined ? {} : { scan: String(id) });
  };
  const [logRetry, setLogRetry] = useState(0);
  const archive = useRef<L1Release | null>(null);
  const logPath = scanId !== undefined && !invalidHint
    ? `/rest_api/v4/level1/${modeKey}/${scanId}/Log/${backendHint ? `?${new URLSearchParams({ backend: backendHint })}` : ""}` : null;
  const log = usePublicL1Dataset(logPath, v4LogSchema, archive, logRetry, "science");
  const logFailed = !!log.error && log.httpStatus !== 404;
  const l1 = logObservation(log.data, modeKey, scanId, backendHint);
  const events: ObservationEvent[] = calendar.map((entry) => ({ id: `${entry.day}-${entry.freqmode}`, start: entry.day,
    title: `FM ${entry.freqmode} · ${formatCount(entry.count)} scans`, color: FREQMODE_COLOURS[entry.freqmode], extendedProps: { fm: entry.freqmode } }));
  const choose = (event: ObservationEvent) => {
    const date = dayjs.utc(event.start);
    navigate(`/level2/calendar/${date.year()}/${date.month() + 1}/${date.date()}/${String(event.extendedProps?.fm)}`, { state: { focusTarget: "l2-observation" } });
  };

  return <Box sx={{ p: { xs: 2, sm: 3, xl: 4 }, maxWidth: 1920, mx: "auto" }}><Stack spacing={2}>
    <Box><Link component={RouterLink} to="/explore">← Explore data</Link></Box>
    <Box><Typography component="h1" variant="h3">Level 2 retrievals</Typography>
      {!selected && <Typography color="text.secondary" sx={{ mt: 1 }}>Choose an observation, then select a map point to explore atmospheric profiles.</Typography>}</Box>
    {(!validMonth || (params.day && !selected)) && <Alert severity="warning">This date or frequency mode is invalid. Choose a valid month and observation from the catalogue.</Alert>}
    {selected && <>
      <Box>
        <Typography id="l2-observation" tabIndex={-1} component="h2" variant="h5">{selected.day} UTC · FM {selected.fm}</Typography>
        <Stack component="nav" aria-label="Observation sections" direction="row" useFlexGap sx={{ flexWrap: "wrap", alignItems: "center", gap: 2, mt: 1 }}>
          <Link href="#l2-period-heading">Change observation</Link>
          {!!scans.length && <Link href="#l2-scans-heading">Scan list ({scans.length})</Link>}
          {scanId !== undefined && <Link href="#l2-profiles">View profiles for scan {scanId}</Link>}
        </Stack>
      </Box>
      {!loadingScans && !scanError && query.has("scan") && scanId === undefined && <Alert severity="info">The requested scan is unavailable for this Level 2 observation.</Alert>}
      {loadingScans && <Box role="status"><LinearProgress /><Typography sx={{ mt: 1 }}>Loading Level 2 scans…</Typography></Box>}
      {scanError && <Alert severity="error" action={<Button onClick={() => setRetry(retry + 1)}>Retry</Button>}>{scanError}</Alert>}
      {!loadingScans && !scanError && !scans.length && <Alert severity="info">No scans are stored for this day and frequency mode.</Alert>}
      <Paper variant="outlined" sx={{ p: 2, minHeight: { xs: 440, md: 500 }, display: "flex", flexDirection: "column" }}>
        <Typography component="h2" variant="h6" sx={{ mb: 1 }}>Scan start locations</Typography>
        <OdinTrack key={`${dayKey}/${modeKey}`} data={scans} scanid={scanId} selectedScanid={selectScan} loading={loadingScans} />
      </Paper>
      <Stack id="l2-profiles" tabIndex={-1} spacing={1} sx={{ scrollMarginTop: 100 }}>
        {l1 && scanId !== undefined && <Link sx={{ alignSelf: "flex-start" }} component={RouterLink} to={`${l1ScanUrl(l1, scanId)}#l1-observation`}>Level 1 data for scan {scanId}</Link>}
        {logFailed && <Alert severity="warning" action={<Button onClick={() => setLogRetry(value => value + 1)}>Retry Level 1 lookup</Button>}>Level 1 data availability could not be checked. {log.error}</Alert>}
        {scanId !== undefined && !logFailed && !log.loading && !l1 && <Alert severity="info">{query.has("backend")
          ? "No matching Level 1 log was found for the requested backend. Its scan ZPT cannot be verified."
          : "No matching Level 1 scan was found."}</Alert>}
        <L2ProductPlots scanid={scanId} day={selected.day} fm={query.has("backend") && !l1 ? undefined : selected.fm} backend={l1 && backendHint ? l1.backend : undefined} />
      </Stack>
      {!!scans.length && <Box component="section" id="l2-scans" aria-labelledby="l2-scans-heading">
        <Typography component="h2" variant="h6" id="l2-scans-heading" gutterBottom>Scan list · {scans.length} records</Typography>
        <ScanTable rows={scans} selected={scanId} onSelect={(id) => {
            selectScan(id);
            requestAnimationFrame(() => document.getElementById("l2-profiles")?.focus());
          }} />
      </Box>}
    </>}
    <Box component="section" id="l2-period" aria-labelledby="l2-period-heading" sx={{ borderTop: 1, borderColor: "divider", pt: 2 }}>
      <Typography component="h2" variant="h5" id="l2-period-heading">Observation calendar</Typography>
      {error && <Alert severity="error" action={<Button onClick={() => setRetry(retry + 1)}>Retry</Button>}>{error}</Alert>}
      <OdinCalendar loading={loading} unavailable={!!error || !validMonth} events={events} month={validMonth ? currentMonth : dayjs.utc("2015-01-01")} onSelect={choose}
        setMonth={(date) => navigate(`/level2/calendar/${date.year()}/${date.month() + 1}`)} selectedId={selected ? `${selected.day}-${selected.fm}` : undefined} />
    </Box>
  </Stack></Box>;
}
