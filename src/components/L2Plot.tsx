import useMediaQuery from "@mui/material/useMediaQuery";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import { AxisBottom, AxisLeft } from "@visx/axis";
import { scaleLinear } from "@visx/scale";
import { useEffect, useId, useRef, useState } from "react";
import type z from "zod";
import type { schemas } from "../odinApi/cloud_client";
import { InspectMenu } from "./InspectMenu";
import { formatAltitude, formatMeasurement } from "./plots/displayNumbers";
import { displayDomain, finite, numericAxis } from "./plots/scientificValues";
import { usePlotWidth } from "./plots/usePlotWidth";
import { altitudeBins, errorPpmv, isTemperatureProduct, ppmv } from "./plots/profileGeometry";

type Product = z.infer<typeof schemas.Product>;
type Domain = { quantity: [number, number]; altitude: [number, number] };

export type ProfileStyle = "line" | "bars";

const kelvinError = (value: unknown) => finite(value) && value >= 0 ? value : null;

export function L2Plot({ data, style = "line" }: { data: Product; style?: ProfileStyle }) {
  return <ProfileExplorer key={`${data.scanid}/${data.name}`} data={data} style={style} />;
}

function ProfileExplorer({ data, style }: { data: Product; style: ProfileStyle }) {
  const theme = useTheme();
  const phone = useMediaQuery(theme.breakpoints.down("sm"));
  const { ref, width } = usePlotWidth();
  const clipId = useId();
  const tooltipId = useId();
  const rangesId = useId();
  const [pin, setPin] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState<boolean | null>(null);
  const [domain, setDomain] = useState<Domain | null>(null);
  const [bounds, setBounds] = useState(["", "", "", ""]);
  const [rangeError, setRangeError] = useState("");
  const [inspectOpen, setInspectOpen] = useState(false);
  const [inspectAnchor, setInspectAnchor] = useState<Element | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (hover === null || inspectOpen) return;
    const dismiss = (event: KeyboardEvent) => { if (event.key === "Escape") setHover(null); };
    document.addEventListener("keydown", dismiss);
    return () => document.removeEventListener("keydown", dismiss);
  }, [hover, inspectOpen]);
  const temperature = isTemperatureProduct(data.name);
  const quantityLabel = temperature ? "Temperature" : "VMR";
  const unit = temperature ? "K" : "ppmv";
  const sourceValues = temperature ? data.data.temp : data.data.vmr;
  const convertError = temperature ? kelvinError : errorPpmv;
  const count = Math.max(data.data.alt.length, sourceValues.length, data.data.meas_resp.length,
    data.data.error_total?.length ?? 0, data.data.error_noise?.length ?? 0);
  const bins = altitudeBins(data.data.alt);
  const points = Array.from({ length: count }, (_, index) => ({
    index, altitude: data.data.alt[index], sourceValue: sourceValues[index],
    value: temperature ? sourceValues[index] : ppmv(sourceValues[index]), response: data.data.meas_resp[index],
    bin: bins[index] ?? null, sourceTotal: data.data.error_total?.[index], sourceNoise: data.data.error_noise?.[index],
    total: convertError(data.data.error_total?.[index]), noise: convertError(data.data.error_noise?.[index]),
  }));
  const valid = points.filter((point) => finite(point.value) && finite(point.altitude));
  // Join consecutive source levels only when they are also neighbors in altitude.
  // Duplicate heights and isolated samples retain their individual sample symbols.
  const heights = [...new Set(points.map((point) => point.altitude).filter(finite))].sort((a, b) => a - b);
  const heightOrder = new Map(heights.map((height, index) => [height, index]));
  const tableOpen = table ?? !valid.length;
  // Line views of absolute temperature focus on the retrieved variation. Bars
  // have a physical zero baseline, which must be included in their full extent.
  const includeZero = !temperature || style === "bars";
  const fullDomain: Domain = {
    quantity: displayDomain([...(includeZero ? [0] : []), ...valid.flatMap((point) => point.total === null
      ? [point.value as number] : [point.value as number, (point.value as number) - point.total, (point.value as number) + point.total]).filter(finite)]),
    altitude: displayDomain(points.flatMap((point) => point.bin ? [point.bin.lower, point.bin.upper] : [point.altitude]).filter(finite)),
  };
  const visible = domain ?? fullDomain;
  const xTickCount = width < 500 ? 3 : 5;
  const top = 20, bottom = 350;
  const y = scaleLinear<number>({ domain: visible.altitude, range: [bottom, top], nice: domain === null ? 5 : false });
  const yAxis = numericAxis(y, 5, undefined, 1000);
  const left = Math.max(64, ...yAxis.ticks.map((tick) => 34 + tick.label.length * 7.5));
  const right = Math.max(left + 1, width - 18);
  const x = scaleLinear<number>({ domain: visible.quantity, range: [left, right], nice: domain === null ? xTickCount : false });
  const xAxis = numericAxis(x, xTickCount, right - left);
  const [xMin, xMax] = x.domain(), [yMin, yMax] = y.domain();
  const axisBounds = [xMin, xMax, yMin, yMax];
  const sourceUnitsPerDisplayUnit = [1, 1, 1000, 1000];
  const selected = pin ?? hover;
  const selectedPoint = selected === null ? null : points[selected];
  const hoveredPoint = hover === null ? null : points[hover];
  const errorText = (source: unknown, converted: number | null) => converted === null
    ? source == null ? "Unavailable" : `Invalid (${formatMeasurement(source, temperature ? " K" : " source units")})`
    : `±${formatMeasurement(converted, ` ${unit}`)}`;
  const details = (point: typeof points[number]) => <>
    <strong>Level {point.index} · {data.name}</strong><br />
    Altitude: {formatAltitude(point.altitude)}<br />
    {quantityLabel}: {formatMeasurement(point.value, ` ${unit}`)}<br />
    Source total error (1σ): {errorText(point.sourceTotal, point.total)}<br />
    Noise error (1σ): {errorText(point.sourceNoise, point.noise)}<br />
    {point.bin ? <>Grid display bounds: {formatMeasurement(point.bin.lower / 1000)}–{formatAltitude(point.bin.upper)}<br />Grid display thickness: {formatAltitude(point.bin.upper - point.bin.lower)}<br /></>
      : <>Grid display thickness: unavailable<br /></>}
    Measurement response: {formatMeasurement(point.response)}
    {!temperature && <><br />Source VMR: {formatMeasurement(point.sourceValue)}</>}
  </>;
  const updateDomain = (next: Domain | null, keepInput = false) => {
    if (next && [next.quantity, next.altitude].some(([low, high]) => !finite(low) || !finite(high) || !finite(high - low) || low >= high)) {
      setRangeError("Choose finite, nonzero ranges."); return false;
    }
    setDomain(next);
    if (!keepInput) setBounds(["", "", "", ""]);
    setRangeError("");
    return true;
  };
  const zoom = (factor: number) => {
    const center = xMin + (xMax - xMin) / 2, half = (xMax - xMin) * factor / 2;
    updateDomain({ quantity: [center - half, center + half], altitude: [yMin, yMax] });
  };
  const pinLevel = (index: number, trigger: HTMLElement | SVGSVGElement | null) => {
    if (!Number.isInteger(index) || index < 0 || index >= count) return;
    setPin(index);
    if (!inspectOpen) { trigger?.focus(); setInspectAnchor(trigger); }
    setInspectOpen(true);
  };
  const nearest = (clientX: number, clientY: number, svg: SVGSVGElement) => {
    const rectangle = svg.getBoundingClientRect();
    const px = (clientX - rectangle.left) * width / rectangle.width;
    const py = (clientY - rectangle.top) * 410 / rectangle.height;
    if (!finite(px) || !finite(py) || px < left || px > right || py < top || py > bottom) return null;
    const candidates = valid.filter((point) => {
      const value = point.value as number;
      const extents = [value, ...(style === "bars" && point.bin ? [0] : []), ...(point.total === null ? [] : [value - point.total, value + point.total])].filter(finite);
      if (Math.max(...extents) < xMin || Math.min(...extents) > xMax) return false;
      if (style === "line" && (point.altitude < yMin || point.altitude > yMax)) return false;
      return point.bin ? py >= y(point.bin.upper) && py <= y(point.bin.lower) : Math.abs(py - y(point.altitude)) <= 8;
    });
    return candidates.reduce<number | null>((best, point) => {
      if (best === null) return point.index;
      const distance = Math.abs(y(point.altitude) - py), previousDistance = Math.abs(y(points[best].altitude) - py);
      return distance < previousDistance || (distance === previousDistance
        && Math.abs(x(point.value as number) - px) < Math.abs(x(points[best].value as number) - px)) ? point.index : best;
    }, null);
  };

  const controls = <Stack key="plot-controls" direction="row" sx={{ gap: 1, flexWrap: "wrap", alignItems: "center" }}>
      <InspectMenu label="Inspect level" buttonLabel="Inspect" title={pin !== null ? "Pinned level" : "Inspect a level"} description="Select a sample or choose a retrieval level to inspect its values."
        open={inspectOpen} anchorEl={inspectAnchor} onOpenChange={(open) => { if (open) setInspectAnchor(null); setInspectOpen(open); }} disabled={!points.length}>
        <TextField select inputRef={inputRef} size="small" label="Retrieval level" value={selected ?? ""} onChange={(event) => pinLevel(Number(event.target.value), inputRef.current)} fullWidth>
          {points.map((point) => <MenuItem key={point.index} value={point.index}>Level {point.index} · {formatAltitude(point.altitude)}</MenuItem>)}
        </TextField>
        {selectedPoint ? <Typography component="div" variant="body2" sx={{ overflowWrap: "anywhere" }} aria-live="polite">
          {details(selectedPoint)}
        </Typography> : <Typography variant="body2" color="text.secondary">Tap a sample or choose a level. On the plot, ↑/↓ previews levels and Enter pins. Escape closes the pin.</Typography>}
        {selectedPoint && finite(selectedPoint.value) && finite(selectedPoint.altitude)
          && (selectedPoint.value < xMin || selectedPoint.value > xMax || selectedPoint.altitude < yMin || selectedPoint.altitude > yMax)
          && <Typography variant="caption">This level is outside the displayed ranges. Reset to show it.</Typography>}
        <Typography variant="caption">Source total error is a one-standard-deviation estimate including noise and cross-state contributions; internal smoothing error is excluded. Missing or invalid errors have no whiskers. Grid bounds are inferred halfway between distinct altitude levels, with half-spacing extrapolated at the ends; they do not measure retrieval resolution. Duplicate or solitary heights use symbols only. Explicit project/version are unavailable from this API response.</Typography>
        {pin !== null && <Button onClick={() => { setPin(null); setHover(null); }}>Clear pin</Button>}
      </InspectMenu>
      <Button variant="outlined" disabled={!valid.length} onClick={() => zoom(0.5)}>Zoom +</Button><Button variant="outlined" disabled={!valid.length} onClick={() => zoom(2)}>Zoom −</Button>
      <Button disabled={!valid.length} onClick={() => updateDomain(null)}>Reset</Button>
      <InspectMenu label="Axes & range" title="Profile axes" description="Enter absolute bounds. Leave a field empty to keep its current limit." disabled={!valid.length}>{(close) => <Box component="form" onSubmit={(event) => {
        event.preventDefault();
        const values = bounds.map((value, index) => value.trim() ? Number(value) * sourceUnitsPerDisplayUnit[index] : axisBounds[index]);
        if (values.some((value) => !finite(value)) || values[0] >= values[1] || values[2] >= values[3]) setRangeError("Enter finite bounds with each minimum below its maximum.");
        else if (updateDomain({ quantity: [values[0], values[1]], altitude: [values[2], values[3]] }, true)) close();
      }}>
        <Stack spacing={2}>
          {[`Minimum ${quantityLabel} (${unit})`, `Maximum ${quantityLabel} (${unit})`, "Minimum altitude (km)", "Maximum altitude (km)"].map((label, index) => <TextField key={label} size="small" label={label} value={bounds[index]} placeholder={formatMeasurement(axisBounds[index] / sourceUnitsPerDisplayUnit[index])} onChange={(event) => setBounds(bounds.map((value, entry) => index === entry ? event.target.value : value))} fullWidth />)}
          <Button type="submit" variant="outlined">Apply ranges</Button>
        </Stack>
        {rangeError && <Typography role="alert" color="error" variant="body2">{rangeError}</Typography>}
      </Box>}</InspectMenu>
    </Stack>;

  return <Stack spacing={1.5} sx={{ minWidth: 0 }}>
    {!phone && controls}
    {!valid.length && <Alert severity="info">This product has no finite altitude and {temperature ? "temperature" : "mixing-ratio"} pairs to plot. Missing values have not been replaced with zero.</Alert>}
    {!!valid.length && <>
      <Box ref={ref} sx={{ width: "100%", minWidth: 0, color: "text.primary", position: "relative" }}>
        <svg width="100%" height={410} viewBox={`0 0 ${width} 410`} role="img" aria-label={`${temperature ? "Atmospheric temperature, " : ""}${data.name} retrieval profile`} tabIndex={0} style={{ display: "block", touchAction: "pan-y" }}
          aria-describedby={hoveredPoint && !inspectOpen ? `${rangesId} ${tooltipId}` : rangesId}
          onPointerMove={(event) => { if (event.pointerType !== "touch") setHover(nearest(event.clientX, event.clientY, event.currentTarget)); }} onPointerLeave={() => setHover(null)}
          onBlur={() => setHover(null)}
          onClick={(event) => pinLevel(nearest(event.clientX, event.clientY, event.currentTarget) ?? -1, event.currentTarget)}
          onKeyDown={(event) => {
            if (event.key === "Escape") { setPin(null); setHover(null); setInspectOpen(false); }
            if (event.key === "ArrowUp" || event.key === "ArrowDown") { event.preventDefault(); setHover(Math.max(0, Math.min(count - 1, (selected ?? 0) + (event.key === "ArrowUp" ? 1 : -1)))); setPin(null); }
            if (event.key === "Enter" || event.key === " ") { event.preventDefault(); pinLevel(selected ?? 0, event.currentTarget); }
          }}>
          <title>Altitude in kilometres against {temperature ? "retrieved air temperature in kelvin" : "volume mixing ratio in parts per million by volume"}. {style === "line" ? "Lines connect adjacent retrieved levels." : "Bar heights show inferred altitude grid spacing."} Whiskers show source total error plus or minus one standard deviation. Filled symbols indicate response greater than 0.8; open symbols indicate response at most 0.8.</title>
          <defs><clipPath id={clipId}><rect x={left} y={top} width={right - left} height={bottom - top} /></clipPath></defs>
          {yAxis.ticks.map(({ coordinate }) => <line key={coordinate} x1={left} x2={right} y1={yAxis.scale(coordinate)} y2={yAxis.scale(coordinate)} stroke={theme.palette.divider} />)}
          <g clipPath={`url(#${clipId})`}>
            {xMin <= 0 && xMax >= 0 && <line x1={x(0)} x2={x(0)} y1={top} y2={bottom} stroke={theme.palette.text.secondary} strokeDasharray="3 3" />}
            {style === "line" && points.map((point, index) => {
              const previous = points[index - 1];
              if (!point.bin || !previous?.bin || !finite(point.altitude) || !finite(previous.altitude) ||
                !finite(point.value) || !finite(previous.value)) return null;
              const here = heightOrder.get(point.altitude)!, before = heightOrder.get(previous.altitude)!;
              if (Math.abs(here - before) !== 1) return null;
              return <line key={index} data-profile-line="true" data-from-level={previous.index} data-to-level={index}
                x1={x(previous.value)} y1={y(previous.altitude)} x2={x(point.value)} y2={y(point.altitude)}
                stroke={theme.palette.primary.main} strokeWidth={2} />;
            })}
            {style === "bars" && valid.map((point) => point.bin && <rect key={point.index} data-profile-bar="true" data-bar-level={point.index}
              data-bin-lower={point.bin.lower} data-bin-upper={point.bin.upper}
              x={Math.min(x(0), x(point.value as number))} y={y(point.bin.upper)}
              width={Math.abs(x(point.value as number) - x(0))} height={y(point.bin.lower) - y(point.bin.upper)}
              fill={theme.palette.primary.main} fillOpacity={0.18} stroke={theme.palette.primary.main} strokeWidth={1} />)}
            {valid.map((point) => point.total !== null && finite((point.value as number) - point.total) && finite((point.value as number) + point.total)
              && <g key={point.index} data-error-bar="true" data-error-level={point.index} data-error-value={point.total} data-error-unit={unit} stroke={theme.palette.text.primary} strokeWidth={1.5}>
                <line x1={x((point.value as number) - point.total)} x2={x((point.value as number) + point.total)} y1={y(point.altitude)} y2={y(point.altitude)} />
                <line x1={x((point.value as number) - point.total)} x2={x((point.value as number) - point.total)} y1={y(point.altitude) - 4} y2={y(point.altitude) + 4} />
                <line x1={x((point.value as number) + point.total)} x2={x((point.value as number) + point.total)} y1={y(point.altitude) - 4} y2={y(point.altitude) + 4} />
              </g>)}
            {valid.map((point) => finite(point.response)
              ? <circle key={point.index} cx={x(point.value as number)} cy={y(point.altitude)} r={4} data-level={point.index} data-response={point.response > 0.8 ? "above" : "at-or-below"} fill={point.response > 0.8 ? theme.palette.primary.main : theme.palette.background.paper} stroke={theme.palette.primary.main} strokeWidth={1.5}><title>Level {point.index}: {formatAltitude(point.altitude)}, {formatMeasurement(point.value, ` ${unit}`)}, response {formatMeasurement(point.response)}</title></circle>
              : <path key={point.index} d={`M${x(point.value as number) - 4},${y(point.altitude) - 4}l8,8m0,-8l-8,8`} stroke={theme.palette.text.secondary} data-response="missing" data-level={point.index}><title>Level {point.index}: response missing</title></path>)}
            {selectedPoint && finite(selectedPoint.value) && finite(selectedPoint.altitude) && <circle cx={x(selectedPoint.value)} cy={y(selectedPoint.altitude)} r={8} fill="none" stroke={theme.palette.primary.main} strokeWidth={2} />}
          </g>
          <AxisLeft scale={yAxis.scale} left={left} tickValues={yAxis.ticks.map((tick) => tick.coordinate)} tickFormat={(_, index) => yAxis.ticks[index].label} stroke={theme.palette.text.secondary} tickStroke={theme.palette.text.secondary} tickLabelProps={{ fill: theme.palette.text.primary, fontSize: 12, textAnchor: "end", dx: -4, dy: "0.35em" }} />
          <AxisBottom scale={xAxis.scale} top={bottom} tickValues={xAxis.ticks.map((tick) => tick.coordinate)} tickFormat={(_, index) => xAxis.ticks[index].label} stroke={theme.palette.text.secondary} tickStroke={theme.palette.text.secondary}
            tickLabelProps={(_, index) => ({ fill: theme.palette.text.primary, fontSize: 12, textAnchor: xAxis.ticks[index].anchor })} />
          <text transform="translate(14 185) rotate(-90)" textAnchor="middle" fill="currentColor" fontSize={12}>Altitude{yAxis.reference !== null ? " offset" : ""} (km)</text>
          <text x={(left + right) / 2} y={401} textAnchor="middle" fill="currentColor" fontSize={12}>{quantityLabel}{xAxis.reference !== null ? " offset" : ""} ({unit})</text>
        </svg>
        {hoveredPoint && !inspectOpen && <Box id={tooltipId} role="tooltip" sx={{
          position: "absolute", zIndex: 2, pointerEvents: "none", top: finite(hoveredPoint.altitude) && y(hoveredPoint.altitude) < 180 ? Math.max(8, Math.min(y(hoveredPoint.altitude) + 14, 90)) : 8,
          left: 8, width: "max-content", maxWidth: "calc(100% - 16px)", boxSizing: "border-box", p: 1.5,
          border: 1, borderColor: "divider", borderRadius: 1, bgcolor: "background.paper", color: "text.primary", boxShadow: 4,
        }}><Typography component="div" variant="caption" sx={{ overflowWrap: "anywhere", lineHeight: 1.5 }}>{details(hoveredPoint)}</Typography></Box>}
      </Box>
      <Typography variant="caption">● Response &gt;0.8 · ○ Response ≤0.8 · × Response missing. Symbols use the unrounded response. Response is a diagnostic, not a pass/fail rule. Missing pairs leave gaps.</Typography>
      <Typography id={rangesId} variant="caption" role="status">
        {quantityLabel}{xAxis.referenceLabel && ` offsets from ${xAxis.referenceLabel} ${unit}`}: {formatMeasurement(xMin - (xAxis.reference ?? 0))}–{formatMeasurement(xMax - (xAxis.reference ?? 0), ` ${unit}`)} ·{" "}
        Altitude{yAxis.referenceLabel && ` offsets from ${yAxis.referenceLabel} km`}: {formatMeasurement((yMin - (yAxis.reference ?? 0)) / 1000)}–{formatAltitude(yMax - (yAxis.reference ?? 0))}
      </Typography>
    </>}
    {phone && controls}
    <Typography variant="caption">{style === "line" ? "Lines join adjacent retrieval levels." : "Bar height represents inferred altitude-grid spacing."} Whiskers show source total error (±1σ) where available. {style === "bars" && (xMin > 0 || xMax < 0) && `The bars start at 0 ${unit}, outside the displayed range.`}</Typography>
    {!valid.some((point) => point.total !== null) && <Typography variant="caption">Total errors are unavailable for this profile; no error bars are shown.</Typography>}
    <Button sx={{ alignSelf: "flex-start" }} aria-expanded={tableOpen} onClick={() => setTable(!tableOpen)}>{tableOpen ? "Hide table" : "Table"}</Button>
    {tableOpen && <TableContainer tabIndex={0} role="region" aria-label="Retrieval level data" sx={{ maxHeight: 360 }}>
      <Table stickyHeader sx={{ minWidth: 620, "& th": { whiteSpace: "nowrap" } }} size="small" aria-label="Retrieval profile values">
        <TableHead><TableRow>
          <TableCell>Level</TableCell><TableCell>Altitude (km)</TableCell><TableCell>{quantityLabel} ({unit})</TableCell>
          {!temperature && <TableCell>Source VMR</TableCell>}
          <TableCell>Total error (1σ, {unit})</TableCell><TableCell>Noise error (1σ, {unit})</TableCell><TableCell>Response</TableCell>
        </TableRow></TableHead>
        <TableBody>{points.map((point) => <TableRow key={point.index} selected={pin === point.index}>
          <TableCell><Button onClick={(event) => pinLevel(point.index, event.currentTarget)} aria-label={`Inspect level ${point.index}`}>{point.index}</Button></TableCell>
          <TableCell>{formatMeasurement(finite(point.altitude) ? point.altitude / 1000 : null)}</TableCell>
          <TableCell>{formatMeasurement(point.value)}</TableCell>
          {!temperature && <TableCell>{formatMeasurement(point.sourceValue)}</TableCell>}
          <TableCell>{errorText(point.sourceTotal, point.total)}</TableCell><TableCell>{errorText(point.sourceNoise, point.noise)}</TableCell>
          <TableCell>{formatMeasurement(point.response)}</TableCell>
        </TableRow>)}</TableBody>
      </Table>
    </TableContainer>}
  </Stack>;
}
