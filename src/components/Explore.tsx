import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { Box, Container, Link, Typography } from "@mui/material";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { PageIntro } from "./PageIntro";
import StackedBarPlotCompare from "./StackedBarPlottCompare";
import { useLevel2Stats } from "../hooks/Level2Stats";
import { useFrequencyModeData } from "../hooks/Level1Stats";
import StatisticsModeFilter, { type FrequencyModeSelection } from "./StatisticsModeFilter";

export default function Explore({ selectedModes, onModeChange }: FrequencyModeSelection) {
  const navigate = useNavigate();
  const annual = useFrequencyModeData(null);
  const distribution = useLevel2Stats(null);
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
        Compare stored Level 1 scan counts with distinct scans that have a published Level 2 retrieval by frequency mode. Select a year to see months.
      </Typography>
      <StatisticsModeFilter panels={[{ timeline: annual, distribution }]} selectedModes={selectedModes} onModeChange={onModeChange} />
      <StackedBarPlotCompare selectedModes={selectedModes} timeline={annual} distribution={distribution} updateYear={year => navigate(`/level1/statistics/${year}`, { state: { focusTarget: "statistics-monthly" } })} />
    </Box>
    <Link component={RouterLink} to="/instrument#smr-diagram-title" sx={{ display: "inline-block", mt: 2 }}>Diagram of how SMR spectra become profiles →</Link>
  </Container>;
}
