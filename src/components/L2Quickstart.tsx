import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DownloadIcon from "@mui/icons-material/Download";
import { Box, Button, Container, Link, Stack, Typography } from "@mui/material";
import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { PageIntro } from "./PageIntro";

const asset = (name: string) => `${import.meta.env.BASE_URL}parquet/${name}`;
const sampleRelease = "odin-parquet-examples-20261113";
const sampleHash = "cffb359348a56bedc32e9164f74a9dfc65b9dbfe8858eb5b9477fd55a051d149";
const sampleUrl = `https://odin-smr.org/parquet/releases/${sampleRelease}/files/${sampleHash}.parquet`;
const countScans = `import duckdb

duckdb.sql("""
    SELECT count(DISTINCT scan_id) AS scans
    FROM 'ozone.parquet'
""").show()`;
const commands = `python -m pip install duckdb==1.4.4
python l2-quickstart.py`;
function Code({ label, text }: { label: string; text: string }) {
  const [status, setStatus] = useState("");
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setStatus("Copied."); }
    catch { setStatus("Clipboard unavailable. Select the code and copy it."); }
  };
  return <Box sx={{ border: 1, borderColor: "divider", borderRadius: 2, p: 2, my: 2, minWidth: 0 }}>
    <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", gap: 1, mb: 1 }}>
      <Typography variant="subtitle2">{label}</Typography>
      <Button size="small" startIcon={<ContentCopyIcon />} onClick={copy} aria-label={`Copy ${label}`}>Copy</Button>
    </Stack>
    <Box component="pre" tabIndex={0} aria-label={label} sx={{ m: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere", wordBreak: "break-word", fontSize: ".8125rem", lineHeight: 1.65 }}><code>{text}</code></Box>
    <Typography role="status" variant="caption" sx={{ display: "block", mt: status ? 1 : 0 }}>{status}</Typography>
  </Box>;
}

const sectionSx = { mt: 5, maxWidth: "84ch", minWidth: 0 };

export default function L2Quickstart() {
  return <Container maxWidth="lg" sx={{ py: { xs: 3, md: 5 } }}>
    <Link component={RouterLink} to="/data_access" sx={{ display: "inline-block", mb: 2 }}>← Access data</Link>
    <PageIntro title="Read one Parquet file">Count the scans in a small set of Level 2 ozone profiles from 25–26 August 2001.</PageIntro>
    <Stack component="nav" aria-label="Parquet example sections" direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 2.5, mb: 3 }}>
      <Link href="#quickstart-download">Download</Link>
      <Link href="#count-scans">Count scans</Link>
      <Link href="#quickstart-interpret">Fields and quality</Link>
      <Link href="#quickstart-query">Further analysis</Link>
    </Stack>
    <Box component="section" aria-labelledby="quickstart-download" sx={{ ...sectionSx, mt: 0 }}>
      <Typography id="quickstart-download" component="h2" variant="h5" gutterBottom>Download the ozone sample</Typography>
      <Typography>Save the file as <code>ozone.parquet</code> in your working folder.</Typography>
      <Button variant="contained" startIcon={<DownloadIcon />} href={sampleUrl} download="ozone.parquet" sx={{ mt: 1.5 }}>Download sample (2.05 MiB)</Button>
    </Box>
    <Box component="section" aria-labelledby="count-scans" sx={sectionSx}>
      <Typography id="count-scans" component="h2" variant="h5" gutterBottom>Count the scans in Python</Typography>
      <Typography>Install DuckDB with <code>python -m pip install duckdb==1.4.4</code>, then run this Python example from the folder containing the file.</Typography>
      <Code label="Count scans" text={countScans} />
      <Typography><strong>Expected result: 221 scans.</strong> Each of the 6,188 rows holds one vertical level. Counting distinct scan IDs gives the number of scans in this file.</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>The stored quality flag is unknown (null) throughout this sample. The count includes all scans.</Typography>
    </Box>

    <Box component="section" aria-labelledby="quickstart-interpret" sx={sectionSx}>
      <Typography id="quickstart-interpret" component="h2" variant="h5" gutterBottom>Fields and quality</Typography>
      <Typography>Project ALL-Strat-v3.0.0, frequency mode 1, standard inversion, product O3-501GHz-20to50km.</Typography>
      <Box component="dl" sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "minmax(10rem, 1fr) 3fr" }, columnGap: 3, rowGap: 1, my: 2, "& dt": { fontWeight: 600 }, "& dd": { m: 0, mb: { xs: 1, sm: 0 } } }}>
        <Box component="dt">Identity & time</Box><Box component="dd"><code>scan_id</code> plus project, mode and product; <code>time</code> is UTC.</Box>
        <Box component="dt">Location</Box><Box component="dd"><code>lat_1d</code> / <code>lon_1d</code> locate the scan in degrees. <code>latitude</code> / <code>longitude</code> vary by vertical level.</Box>
        <Box component="dt">Vertical coordinate</Box><Box component="dd">The file stores <code>altitude</code> in metres and <code>pressure</code> in Pa. Divide altitude by 1,000 for the kilometres shown on the plots.</Box>
        <Box component="dt">Ozone & uncertainty</Box><Box component="dd"><code>vmr</code>, <code>error_noise</code> and <code>error_total</code> are in mol/mol. Multiply by 10⁶ to display ppmv.</Box>
      </Box>
      <Typography sx={{ mb: 1.5 }}>Keep the quality flag, measurement response, uncertainties and averaging kernels with each profile. Missing values represent unknowns. Use the <Link component={RouterLink} to="/data_access/parquet-schema">schema guide</Link> and <Link href={asset(`releases/${sampleRelease}/schema.md`)}>sample dictionary</Link> to interpret the fields for this processing version.</Typography>
      <Typography variant="body2" color="text.secondary">The file stores UTC time at nanosecond precision. DuckDB 1.4.4 reads these timestamps at microsecond precision. Retain the source file for precise time work.</Typography>
    </Box>
    <Box component="section" aria-labelledby="quickstart-query" sx={sectionSx}>
      <Typography id="quickstart-query" component="h2" variant="h5" gutterBottom>Further analysis</Typography>
      <Typography>The full example counts scans by UTC day, selects tropical or polar scans using their reference latitude, and calculates an illustrative tropical mean in 5 km altitude bins. It records the file checksum, exact queries and results.</Typography>
      <Link href={asset("l2-quickstart.py")} download underline="always" sx={{ display: "inline-block", mt: 1.5 }}>Download Python example</Link>
      <Typography sx={{ mt: 1.5 }}>Save the script in a new folder and run these terminal commands there.</Typography>
      <Code label="Install and run" text={commands} />
      <Typography variant="body2">The mean includes unscreened values. It weights scans equally within each bin and reports the number of contributing scans. Scientific interpretation requires product-specific screening, sampling, vertical resolution and uncertainty. See the <Link href={asset(`releases/${sampleRelease}/README.md`)}>sample provenance and citation notes</Link>.</Typography>
      <Typography component="h3" variant="h6" sx={{ mt: 3, mb: 1 }}>Work with other files</Typography>
      <Typography>Choose a project, product, mode and storage month in the <Link component={RouterLink} to="/data_access/files#parquet-archive">archive file index</Link>. The <Link component={RouterLink} to="/data_access/files#parquet-access">sample catalog</Link> lists checked tutorial files with their checksums.</Typography>
      <Stack direction="row" useFlexGap sx={{ mt: 2, flexWrap: "wrap", gap: 2 }}>
        <Link href={asset("first-profile.ipynb")} download>First profile notebook</Link>
        <Link component={RouterLink} to="/data_access/parquet-guide">Analysis guide and notebooks</Link>
        <Link href="https://duckdb.org/docs/stable/data/parquet/overview.html">DuckDB Parquet reference</Link>
      </Stack>
    </Box>
  </Container>;
}
