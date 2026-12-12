import { Box, Container, Link, Stack, Typography } from "@mui/material";
import { Link as RouterLink, Navigate, useLocation } from "react-router-dom";
import { PageIntro } from "./components/PageIntro";
import { netcdfCatalogUrl } from "./netcdf";

const sectionSx = {
  display: "grid",
  gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1fr) minmax(0, 2fr)" },
  gap: { xs: 1, md: 5 },
  borderTop: 1, borderColor: "divider", py: { xs: 3, md: 4 },
};
const linksSx = { mt: 1.5, flexWrap: "wrap", alignItems: "baseline", gap: { xs: 1.5, sm: 3 } };

export function DataAccess() {
  const { hash } = useLocation();
  if (["#parquet-access", "#parquet-archive"].includes(hash)) return <Navigate replace to={`/data_access/files${hash}`} />;
  if (["#level2-api", "#level1-api", "#archive-api", "#scientific-use"].includes(hash)) return <Navigate replace to={`/data_access/api${hash}`} />;

  return <Container maxWidth="lg" sx={{ py: { xs: 4, md: 6 } }}>
    <PageIntro title="Access data">Download published atmospheric profiles or use the archive from your own tools. Files are available without signing in.</PageIntro>
    <Box component="section" sx={sectionSx} aria-labelledby="netcdf">
      <Typography id="netcdf" component="h2" variant="h4">NetCDF files</Typography>
      <Box>
        <Typography>Browse Level 2 profiles by product or year. Coverage varies by product and month.</Typography>
        <Stack direction="row" useFlexGap sx={linksSx}><Link href={netcdfCatalogUrl} underline="always">Browse NetCDF files</Link></Stack>
      </Box>
    </Box>
    <Box component="section" sx={sectionSx} aria-labelledby="parquet">
      <Typography id="parquet" component="h2" variant="h4">Parquet files</Typography>
      <Box>
        <Typography>Select files for analysis in Python or SQL. For a first look, count the scans in one small ozone file.</Typography>
        <Stack direction="row" useFlexGap sx={linksSx}>
          <Link component={RouterLink} to="/data_access/files#parquet-archive" underline="always">Browse Parquet files</Link>
          <Link component={RouterLink} to="/data_access/quickstart" underline="always">Read one Parquet file</Link>
        </Stack>
      </Box>
    </Box>
    <Box component="section" sx={sectionSx} aria-labelledby="assisted-queries">
      <Typography id="assisted-queries" component="h2" variant="h4">LLM-assisted queries</Typography>
      <Box>
        <Typography>Connect your AI assistant to Odin MCP to look up product guidance and preview public Level 2 files.</Typography>
        <Stack direction="row" useFlexGap sx={linksSx}><Link component={RouterLink} to="/data_access/odin-mcp" underline="always">Set up Odin MCP</Link></Stack>
      </Box>
    </Box>
    <Box component="nav" aria-label="Technical references" sx={{ borderTop: 1, borderColor: "divider", pt: 2 }}>
      <Stack direction="row" useFlexGap sx={linksSx}>
        <Link component={RouterLink} to="/data_access/parquet-schema" underline="always">Field definitions</Link>
        <Link component={RouterLink} to="/data_access/parquet-guide" underline="always">Analysis guide and notebooks</Link>
        <Link component={RouterLink} to="/data_access/api" underline="always">API reference</Link>
      </Stack>
    </Box>
  </Container>;
}
