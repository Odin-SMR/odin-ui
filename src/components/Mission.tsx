import { Box, Container, Link, Stack, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { PageIntro } from "./PageIntro";
import { MissionReferences } from "./MissionReferences";

export default function Mission() {
  return <Container maxWidth="lg" sx={{ py: { xs: 4, md: 6 } }}>
    <PageIntro title="About the mission">
      Odin was a Swedish-led satellite built with Canada, Finland and France for
      astronomy and atmospheric research. It observed from 2001 to 2026.
    </PageIntro>
    <Box sx={{ display: "grid", gridTemplateColumns: { md: "3fr 2fr" }, gap: { xs: 4, md: 8 }, mb: 5 }}>
      <Box component="section" aria-labelledby="payload">
        <Typography id="payload" component="h2" variant="h4" gutterBottom>The platform and its payload</Typography>
        <Typography sx={{ mb: 2 }}>Odin looked sideways through the edge of Earth’s atmosphere. Two instruments
          shared this view. The Sub-Millimetre Radiometer (SMR) recorded microwave
          spectra. OSIRIS observed at optical and infrared wavelengths.</Typography>
        <Typography sx={{ mb: 2 }}>This archive holds SMR observations. Researchers use its spectra to
          retrieve vertical profiles of gases including ozone, water vapour and carbon monoxide.</Typography>
        <Stack sx={{ alignItems: "flex-start" }} spacing={1}>
          <Link component={RouterLink} to="/instrument">How Odin and its instruments worked →</Link>
          <Link href="https://research-groups.usask.ca/osiris/">OSIRIS at the University of Saskatchewan</Link>
        </Stack>
      </Box>
      <Box component="aside" aria-labelledby="mission-library" sx={{ borderTop: 1, borderColor: "divider", pt: 2 }}>
        <Typography component="h2" id="mission-library" variant="h5" gutterBottom>Mission library</Typography>
        <Stack spacing={1.5} sx={{ alignItems: "flex-start" }}>
          <Link component={RouterLink} to="/documentation">Processing and validation documents</Link>
          <Link href="#articles">Scientific articles</Link>
          <Link component={RouterLink} to="/news">Mission updates</Link>
          <Link href="https://en.rymdstyrelsen.se/upptack-rymden/bloggen/2026/08/svenskledda-satelliten-odin-har-avslutat-sitt-uppdrag-efter-25-ar-i-rymden/">End of the mission · Swedish National Space Agency</Link>
        </Stack>
      </Box>
    </Box>
    <Box component="section" aria-labelledby="articles" sx={{ borderTop: 1, borderColor: "divider", pt: 3 }}>
      <Typography id="articles" component="h2" variant="h4" sx={{ mb: 3 }}>Scientific articles</Typography>
      <MissionReferences all />
    </Box>
  </Container>;
}
