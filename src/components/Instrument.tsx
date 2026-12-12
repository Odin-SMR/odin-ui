import { Box, Container, Link, Stack, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { InstrumentDiagram } from "./InstrumentDiagram";
import { MissionReferences } from "./MissionReferences";
import { PageIntro } from "./PageIntro";

export default function Instrument() {
  return <Container maxWidth="lg" sx={{ py: { xs: 4, md: 6 } }}>
    <Link component={RouterLink} to="/mission" sx={{ display: "inline-block", mb: 2 }}>← About the mission</Link>
    <PageIntro title="How Odin observed the atmosphere">
      Odin looked sideways through the edge of Earth’s atmosphere. By changing the pointing angle, its instruments sampled different heights.
    </PageIntro>
    <Stack component="nav" aria-label="Instrument sections" direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 2.5, mb: 4 }}>
      <Link href="#platform-diagram-heading">Spacecraft</Link>
      <Link href="#smr-diagram-title">SMR measurement chain</Link>
      <Link href="#instrument-detail-heading">Receiver settings</Link>
      <Link href="#references">References</Link>
    </Stack>
    <Stack spacing={4}>
      <Box component="section" aria-labelledby="platform-diagram-heading">
        <Typography id="platform-diagram-heading" component="h2" variant="h4" gutterBottom>Spacecraft and payload</Typography>
        <Typography sx={{ mb: 2, maxWidth: "80ch" }}>The approximately 250 kg spacecraft carried two co-aligned instruments, the Sub-Millimetre Radiometer (SMR) and OSIRIS. Its early Sun-synchronous orbit was about 600 km above Earth. The orbit height changed during the mission.</Typography>
        <Box id="platform-diagram"><InstrumentDiagram kind="platform" /></Box>
      </Box>
      <Box component="section" aria-labelledby="smr-diagram-title">
        <Typography id="smr-diagram-title" component="h2" variant="h4" gutterBottom>From atmospheric emission to a profile</Typography>
        <Typography sx={{ mb: 2, maxWidth: "80ch" }}>SMR recorded spectra along its line of sight. Ground processing used the instrument’s calibration views to derive brightness temperatures (Level 1), then estimated vertical profiles of gases or temperature (Level 2).</Typography>
        <InstrumentDiagram kind="smr" />
      </Box>
      <Box component="section" id="instrument-detail" aria-labelledby="instrument-detail-heading" sx={{ maxWidth: "80ch" }}>
        <Typography id="instrument-detail-heading" component="h2" variant="h5" gutterBottom>Receiver settings and spectral resolution</Typography>
        <Typography>Four tunable submillimetre receivers cover 486–504 and 541–581 GHz. The instrument also has a fixed 118.75 GHz receiver. Frequency modes select the receiver settings and bands. The mode and processing project determine the gases and vertical range each retrieval can cover.</Typography>
        <Typography sx={{ mt: 1.5 }}>In the atmospheric configurations described in the <Link href="/documents/L2_ATBD.pdf">Level 2 processing ATBD (PDF)</Link>, the two autocorrelation spectrometers sample channels 1 MHz apart. Spectral resolution is 1.2 or 2 MHz, depending on the processing window. The ATBD identifies the receiver and retrieval configuration for each product.</Typography>
      </Box>
      <Box component="section" id="calibration-detail" aria-labelledby="calibration-detail-heading" sx={{ maxWidth: "80ch" }}>
        <Typography id="calibration-detail-heading" component="h2" variant="h5" gutterBottom>Calibration and scientific interpretation</Typography>
        <Typography>Cold-space views and an internal load provide the calibration references. Keep the calibration and retrieval versions with each product. Check the vertical coverage, measurement response, quality and uncertainty before interpreting a profile.</Typography>
        <Typography sx={{ mt: 1.5 }}>Read the <Link href="/documents/L1_ATBD.pdf">Level 1 processing ATBD (PDF)</Link> for calibration methods and the <Link href="/documents/PVER.pdf">product validation report (PDF)</Link> for performance by product.</Typography>
      </Box>
      <Box component="section" aria-labelledby="references">
        <Typography id="references" component="h2" variant="h5" sx={{ mb: 2 }}>Published references</Typography>
        <MissionReferences all />
        <Typography variant="body2" sx={{ mt: 3 }}>See also the <Link href="https://www.chalmers.se/en/research/infrastructure/oso/telescopes-and-instruments/radio-astronomy-facilities/odin/">Chalmers mission overview</Link> and <Link component={RouterLink} to="/documentation">processing and validation documents</Link>.</Typography>
      </Box>
    </Stack>
  </Container>;
}
