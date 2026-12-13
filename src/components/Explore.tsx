import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { Box, Container, Link, Typography } from "@mui/material";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { PageIntro } from "./PageIntro";
import StackedBarPlot from "./StackedBarPlot";
import { useFrequencyModeData } from "../hooks/Level1Stats";

export default function Explore() {
  const navigate = useNavigate();
  const annual = useFrequencyModeData(null);
  return <Container maxWidth="lg" sx={{ py: { xs: 4, md: 6 } }}>
    <PageIntro title="Explore data">Choose an observation, then select a scan from its map or list.</PageIntro>
    <Box sx={{ display: "grid", gridTemplateColumns: { sm: "1fr 1fr" }, gap: { xs: 2, sm: 4 }, mb: 4 }}>
      {[
        { title: "Atmospheric profiles", path: "/level2/calendar", detail: "Level 2 · Plot gas abundance or atmospheric temperature against altitude." },
        { title: "Measured spectra", path: "/level1/calendar", detail: "Level 1 · Brightness temperature plotted against frequency." },
      ].map(({ title, path, detail }) => <Box key={path} sx={{ borderTop: 1, borderColor: "divider", pt: 1.5 }}>
        <Typography component="h2" variant="h5">
          <Link component={RouterLink} to={path} sx={{ display: "inline-flex", alignItems: "center", gap: 1, minHeight: 44 }}>
            {title}<ArrowForwardIcon fontSize="small" />
          </Link>
        </Typography>
        <Typography variant="body2" color="text.secondary">{detail}</Typography>
      </Box>)}
    </Box>
    <Box component="section" aria-labelledby="coverage-title" sx={{ minWidth: 0, borderTop: 1, borderColor: "divider", pt: 3 }}>
      <Typography id="coverage-title" component="h2" variant="h4" gutterBottom>Observations by year</Typography>
      <Typography color="text.secondary" variant="body2" sx={{ mb: 1 }}>
        Counts show archived Level 1 scans by frequency mode. Select a year to see the monthly distribution.
        Level 2 product coverage varies.
      </Typography>
      <StackedBarPlot timeline={annual} updateYear={year => navigate(`/level1/statistics/${year}`)} />
    </Box>
    <Link component={RouterLink} to="/instrument#smr-diagram-title" sx={{ display: "inline-block", mt: 2 }}>Diagram of how SMR spectra become profiles →</Link>
  </Container>;
}
