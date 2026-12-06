import DownloadIcon from "@mui/icons-material/Download";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CardHeader from "@mui/material/CardHeader";
import CircularProgress from "@mui/material/CircularProgress";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import { useState, type RefObject } from "react";
import { usePublicL1Dataset, type L1Release } from "../../hooks/PublicL1";
import { pilotL1bSchema, stringifyPilotJson } from "../../odinApi/pilot";
import { InspectMenu } from "../InspectMenu";
import PilotSpectrum from "./PilotSpectrum";
import { finite, saveJson } from "./scientificValues";

dayjs.extend(utc);
type SpectrumProps = { scanid?: number; freqmode?: number; path: string | null; release: RefObject<L1Release | null> };

export function L1BPlots({ scanid, freqmode, path, release }: SpectrumProps) {
  const [retry, setRetry] = useState(0);
  const request = usePublicL1Dataset(path, pilotL1bSchema, release, retry, "science");
  const data = request.data?.Data;
  if (!path || scanid === undefined || freqmode === undefined) return <Alert severity="info">Select a day and frequency mode, then a scan to inspect its brightness temperature spectra.</Alert>;
  const mjd = data?.MJD?.[0];
  const timestamp = finite(mjd) ? dayjs.utc("1858-11-17T00:00:00Z").add(mjd * 86400000, "ms") : null;
  return <Card variant="outlined">
    <CardHeader sx={{ flexWrap: "wrap", gap: 1, "& .MuiCardHeader-content": { minWidth: 0, flex: "1 1 12rem" } }} title="Brightness temperature spectra" subheader={`FM ${freqmode} · Scan ${scanid}`} slotProps={{ title: { component: "h2", variant: "h6" }, subheader: { sx: { overflowWrap: "anywhere" } }, action: { sx: { m: 0, alignSelf: "center" } } }} action={
      <InspectMenu label="Download" buttonLabel={<DownloadIcon />} title="Scan data and provenance" description="Download the original response with all spectra and metadata." disabled={!data}>
        <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>FM {freqmode} · Scan {scanid}<br />{timestamp?.isValid() ? timestamp.toISOString() : "UTC time unavailable"}</Typography>
        <Typography variant="body2">{request.validated ? "Validated S3 release" : "S3 export awaiting full validation"} · {request.release}. Frequency = IFreqGrid + LOFreq[0]. Download retains all spectra and the original metadata.</Typography>
        <Button component="a" href={path} target="_blank" rel="noopener">Open release-pinned JSON</Button>
        <Button variant="outlined" onClick={() => saveJson(data, `${data?.ScanID?.[0] ?? scanid}.json`, stringifyPilotJson)}>Download scan JSON</Button>
      </InspectMenu>
    } />
    <CardContent><Stack spacing={2}>
      {request.loading && <Stack direction="row" sx={{ gap: 1, alignItems: "center" }} role="status"><CircularProgress size={20} /><Typography>Loading spectra…</Typography></Stack>}
      {request.error && <Alert severity="error" action={<Button color="inherit" onClick={() => { setRetry(retry + 1); }}>Retry</Button>}>Spectra could not be loaded. {request.error}</Alert>}
      {data && <>
        <PilotSpectrum data={data} frequencyReference="first" />
      </>}
    </Stack></CardContent>
  </Card>;
}
