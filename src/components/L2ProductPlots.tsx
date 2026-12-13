import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Link from "@mui/material/Link";
import CircularProgress from "@mui/material/CircularProgress";
import Stack from "@mui/material/Stack";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { useEffect, useState } from "react";
import type z from "zod";
import { createApiClient, schemas } from "../odinApi/cloud_client";
import { L2Card } from "./L2Card";
import { L2Plot, type ProfileStyle } from "./L2Plot";
import { ScanZpt } from "./ScanZpt";

const api = createApiClient("/api");
type Products = z.infer<typeof schemas.Products>;

export function L2ProductPlots({ scanid, day, fm, backend, deferZpt }: {
  scanid?: number; day?: string; fm: number; backend?: string; deferZpt?: boolean;
}) {
  const [style, setStyle] = useState<ProfileStyle>("line");
  if (scanid === undefined || !day) return <Alert severity="info">Select a scan to view its retrieved atmospheric profiles.</Alert>;
  return <Stack spacing={2}>
    <ProductRequest key={`${day}/${fm}/${scanid}`} scanid={scanid} day={day} fm={fm} style={style} setStyle={setStyle} />
    {!deferZpt && <ScanZpt key={`${fm}/${scanid}/${backend ?? ""}`} fm={fm} scanid={scanid} backend={backend} />}
  </Stack>;
}

function ProductRequest({ scanid, day, fm, style, setStyle }: {
  scanid: number; day: string; fm: number; style: ProfileStyle; setStyle: (next: ProfileStyle) => void;
}) {
  const [result, setResult] = useState<{ data?: Products; error?: string; loading: boolean }>({ loading: true });
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api.products_products_get({ queries: { day, scanid, fm }, signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setResult({ data, loading: false }); })
      .catch(() => { if (!controller.signal.aborted) setResult({ error: "Retrieved products could not be loaded. Please try again.", loading: false }); });
    return () => controller.abort();
  }, [day, scanid, fm, retry]);
  if (result.loading) return <Stack direction="row" sx={{ gap: 1, alignItems: "center" }} role="status"><CircularProgress size={20} /><Typography>Loading retrieved products for scan {scanid}…</Typography></Stack>;
  if (result.error) return <Alert severity="error" action={<Button color="inherit" onClick={() => { setResult({ loading: true }); setRetry(retry + 1); }}>Retry</Button>}>{result.error}</Alert>;
  if (!result.data?.length) return <Alert severity="info">No retrieved products were returned for scan {scanid} on {day} UTC.</Alert>;
  return <Stack spacing={2}>
    <Box><Typography component="h2" variant="h5">Retrieved profiles</Typography><Typography color="text.secondary" variant="body2">{day} UTC · Scan {scanid} · {result.data.length} {result.data.length === 1 ? "product" : "products"}</Typography></Box>
    <Typography variant="body2" color="text.secondary">
      Measurements are shown to four significant digits. Download the data JSON for the original arrays or the product JSON to include the name and scan ID.
      Project and processing version are unavailable. <Link href={`/api/products?${new URLSearchParams({ day, scanid: String(scanid), fm: String(fm) })}`}>Source response (JSON)</Link>
    </Typography>
    <Stack direction="row" sx={{ alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
      <Typography variant="body2">Profile display</Typography>
      <ToggleButtonGroup size="small" exclusive color="primary" value={style} aria-label="Profile display"
        onChange={(_, next: ProfileStyle | null) => { if (next) setStyle(next); }}>
        <ToggleButton value="line">Line</ToggleButton>
        <ToggleButton value="bars">Bars</ToggleButton>
      </ToggleButtonGroup>
    </Stack>
    <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 360px), 1fr))", alignItems: "start" }}>
      {result.data.map((product, index) => <L2Card key={`${product.name}/${index}`} data={product}>
        <L2Plot data={product} style={style} />
      </L2Card>)}
    </Box>
  </Stack>;
}
