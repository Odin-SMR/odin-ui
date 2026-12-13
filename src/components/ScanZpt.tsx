import { Alert, Box, Button, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography, useTheme } from "@mui/material";
import { AxisBottom, AxisLeft } from "@visx/axis";
import { scaleLinear, scaleLog } from "@visx/scale";
import { useEffect, useState } from "react";
import { z } from "zod";
import { formatAltitude, formatMeasurement } from "./plots/displayNumbers";
import { displayDomain, finite, saveJson } from "./plots/scientificValues";
import { usePlotWidth } from "./plots/usePlotWidth";

const vector = z.array(z.number().nullable());
const profileSchema = z.object({ Altitude: vector, Pressure: vector, Temperature: vector }).refine(
  ({ Altitude, Pressure, Temperature }) => Pressure.length === Altitude.length && Temperature.length === Altitude.length,
);
const envelope = z.object({ Type: z.literal("ptz"), Data: z.union([profileSchema, z.object({}).strict()]) });
type Profile = z.infer<typeof profileSchema>;
type Quantity = "Temperature" | "Pressure";
type ZptResult = { status: "loading" | "empty" } | { status: "error"; message: string }
  | { status: "ready"; profile: Profile; source: string };

export function ScanZpt({ fm, scanid, backend }: { fm: number; scanid: number; backend?: string }) {
  const path = `/rest_api/v5/level1/${fm}/${scanid}/ptz/${backend ? `?${new URLSearchParams({ backend })}` : ""}`;
  const [result, setResult] = useState<ZptResult>({ status: "loading" });
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const response = await fetch(path, { signal: controller.signal, headers: { Accept: "application/json" } });
      if (response.status === 404) {
        if (!controller.signal.aborted) setResult({ status: "empty" });
        return;
      }
      if (!response.ok) throw new Error(`The archive request failed (HTTP ${response.status}).`);
      const source = await response.text();
      const parsed = envelope.safeParse(JSON.parse(source));
      if (!parsed.success) throw new Error("The archive returned an unsupported ZPT profile.");
      const profile = parsed.data.Data;
      if (!controller.signal.aborted) setResult("Altitude" in profile && profile.Altitude.length
        ? { status: "ready", profile, source } : { status: "empty" });
    }
    void load().catch((error: unknown) => {
      if (!controller.signal.aborted) setResult({ status: "error", message: error instanceof Error && !(error instanceof SyntaxError)
        ? error.message : "The archive returned an unreadable ZPT response." });
    });
    return () => controller.abort();
  }, [path, retry]);

  return <Paper variant="outlined" component="section" aria-label="Scan ZPT" sx={{ p: 2, minWidth: 0 }}>
    <Stack spacing={2}>
      <Box><Typography component="h3" variant="h6">Scan ZPT</Typography>
        <Typography color="text.secondary" variant="body2">Archived background atmosphere · FM {fm} · Scan {scanid}{backend && ` · ${backend}`}</Typography>
      </Box>
      {result.status === "loading" && <Typography role="status">Loading scan ZPT…</Typography>}
      {result.status === "empty" && <Alert severity="info">No archived ZPT profile was returned for this scan.</Alert>}
      {result.status === "error" && <Alert severity="error" action={<Button color="inherit" onClick={() => {
        setResult({ status: "loading" }); setRetry(retry + 1);
      }}>Retry</Button>}>Scan ZPT could not be loaded. {result.message}</Alert>}
      {result.status === "ready" && <>
        <Typography variant="body2">The archive identifies this profile by scan. Matching it to the original retrieval requires a versioned input record.</Typography>
        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 330px), 1fr))" }}>
          <ZptPlot profile={result.profile} quantity="Temperature" />
          <ZptPlot profile={result.profile} quantity="Pressure" />
        </Box>
        <Box component="details"><Box component="summary" sx={{ cursor: "pointer", width: "fit-content", py: 1 }}>View ZPT values</Box>
          <TableContainer tabIndex={0} role="region" aria-label="Scan ZPT levels" sx={{ maxHeight: 360 }}>
            <Table stickyHeader size="small" aria-label="Scan ZPT values">
              <TableHead><TableRow><TableCell>Altitude (km)</TableCell><TableCell>Temperature (K)</TableCell><TableCell>Pressure (Pa)</TableCell></TableRow></TableHead>
              <TableBody>{result.profile.Altitude.map((height, index) => <TableRow key={index}>
                <TableCell>{formatMeasurement(finite(height) ? height / 1000 : null)}</TableCell>
                <TableCell>{formatMeasurement(result.profile.Temperature[index])}</TableCell>
                <TableCell>{formatMeasurement(result.profile.Pressure[index])}</TableCell>
              </TableRow>)}</TableBody>
            </Table>
          </TableContainer>
        </Box>
        <Button sx={{ alignSelf: "flex-start" }} variant="outlined" onClick={() =>
          saveJson(result.source, `FM${fm}_${scanid}${backend ? `_${backend}` : ""}_ZPT.json`, String)}>Download scan ZPT (JSON)</Button>
      </>}
    </Stack>
  </Paper>;
}

function ZptPlot({ profile, quantity }: { profile: Profile; quantity: Quantity }) {
  const { ref, width } = usePlotWidth();
  const theme = useTheme();
  const pressure = quantity === "Pressure";
  const unit = pressure ? "Pa" : "K";
  const points = profile.Altitude.map((height, i) => {
    const value = profile[quantity][i];
    return finite(height) && finite(value) && (!pressure || value > 0) ? { height, value } : null;
  });
  const values = points.flatMap((point) => point ? [point.value] : []);
  if (!values.length) return <Alert severity="info">No plottable {quantity.toLowerCase()} and altitude pairs.</Alert>;

  const left = 60, right = Math.max(left + 1, width - 27), bottom = 246;
  const [min, max] = [Math.min(...values), Math.max(...values)];
  const tickCount = width < 450 ? 3 : 5;
  const x = pressure ? scaleLog({ domain: min === max ? [min / 2, max * 2] : [min, max], range: [left, right], nice: true })
    : scaleLinear({ domain: displayDomain(values), range: [left, right], nice: tickCount });
  const y = scaleLinear({ domain: displayDomain(profile.Altitude.filter(finite).map((height) => height / 1000)),
    range: [bottom, 12] });
  const tickLabel = (tick: number) => pressure && (tick < 0.01 || tick >= 10000)
    ? Number(tick.toPrecision(4)).toExponential().replace("e+", "e") : formatMeasurement(tick);
  const [xStart, xEnd] = x.domain();
  // Keep the first and last decades labelled even when intermediate ticks compete for space.
  const candidates = pressure ? [xStart, ...x.ticks(5).filter((tick) => tick > xStart && tick < xEnd), xEnd] : x.ticks(tickCount);
  const lastLabelStart = x(xEnd) - 3.75 * tickLabel(xEnd).length;
  let previousEnd = -Infinity;
  const xTicks = candidates.filter((tick) => {
    const halfWidth = 3.75 * tickLabel(tick).length;
    if (pressure && tick === xEnd) return true;
    if (pressure && tick > xStart && x(tick) + halfWidth + 8 > lastLabelStart) return false;
    if (x(tick) - halfWidth < previousEnd + 8 || x(tick) + halfWidth > width - 2) return false;
    previousEnd = x(tick) + halfWidth;
    return true;
  });
  const textColor = theme.palette.text.primary;
  const axisColor = theme.palette.text.secondary;
  const stroke = theme.palette.primary.main;
  const axisLabel = `${quantity} (${unit}${pressure ? ", log scale" : ""})`;
  return <Box ref={ref} sx={{ minWidth: 0 }}>
    <svg viewBox={`0 0 ${width} 307`} width="100%" role="img" aria-label={`Scan ZPT ${quantity.toLowerCase()} by altitude`}>
      <AxisLeft left={left} scale={y} numTicks={4} stroke={axisColor} tickStroke={axisColor}
        tickFormat={(v) => formatMeasurement(Number(v))} tickLabelProps={{ fill: textColor, fontSize: 12, textAnchor: "end", dx: -3, dy: "0.35em" }} />
      <AxisBottom top={bottom} scale={x} tickValues={xTicks} stroke={axisColor} tickStroke={axisColor}
        tickFormat={(v) => tickLabel(Number(v))} tickLabelProps={{ fill: textColor, fontSize: 12, textAnchor: "middle" }} />
      <text transform="translate(14 130) rotate(-90)" textAnchor="middle" fill={textColor} fontSize={12}>Altitude (km)</text>
      <text x={(left + right) / 2} y={297} textAnchor="middle" fill={textColor} fontSize={12}>{axisLabel}</text>
      {points.map((point, index) => {
        if (!point) return null;
        const previous = points[index - 1];
        const cx = x(point.value), cy = y(point.height / 1000);
        // The archive's native grid is 1 km. Break the line at missing or repeated levels.
        return <g key={index}>
          {previous && point.height > previous.height && point.height - previous.height <= 1000 &&
            <line x1={x(previous.value)} y1={y(previous.height / 1000)} x2={cx} y2={cy} stroke={stroke} strokeWidth={2} />}
          <circle cx={cx} cy={cy} r={2} fill={stroke}><title>{formatAltitude(point.height)}, {formatMeasurement(point.value, ` ${unit}`)}</title></circle>
        </g>;
      })}
    </svg>
  </Box>;
}
