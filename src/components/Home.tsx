import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { Box, Button, Container, Link, Stack, Typography } from "@mui/material";
import { Link as RouterLink, Navigate, useLocation } from "react-router-dom";

const tracks = [
  {
    title: "Explore data", to: "/explore", description: "See where Odin observed and inspect a measurement on a plot.",
    links: [["Atmospheric profiles", "/level2/calendar"], ["Measured spectra", "/level1/calendar"]],
  },
  {
    title: "About the mission", to: "/mission", description: "Meet the spacecraft and instruments behind the observations.",
    links: [["Platform and payload", "/instrument"], ["Documents and articles", "/mission#mission-library"]],
  },
  {
    title: "Access data", to: "/data_access", description: "Download published files or use them in your own analysis.",
    links: [["NetCDF files", "/data_access#netcdf"], ["Parquet files", "/data_access/files#parquet-archive"], ["LLM-assisted queries", "/data_access/odin-mcp"]],
  },
];

export function Home() {
  const { hash } = useLocation();
  if (hash === "#science-title") return <Navigate replace to="/mission#articles" />;
  if (hash === "#mission-title") return <Navigate replace to="/mission" />;
  return (
    <Container maxWidth="lg" sx={{ py: { xs: 3, md: 6 } }}>
      <Box component="header" sx={{ display: "grid", gridTemplateColumns: { md: "1fr 1fr" }, alignItems: "center", gap: { xs: 3, md: 6 } }}>
        <Box>
          <Typography component="h1" sx={{ fontSize: { xs: "2.375rem", sm: "3.25rem", md: "3.75rem" }, letterSpacing: "-.045em", lineHeight: 1.05, fontWeight: 500, maxWidth: "15ch" }}>
            Odin atmospheric archive
          </Typography>
          <Typography color="text.secondary" sx={{ my: { xs: 2, sm: 2.5 }, maxWidth: "46ch", fontSize: "1.0625rem" }}>
            From 2001 to 2026, Odin’s Sub-Millimetre Radiometer recorded the faint
            emission of gases in Earth’s atmosphere. Explore the observations or download the data.
          </Typography>
          <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", alignItems: "center", gap: 1.5 }}>
            <Button component={RouterLink} to="/explore" variant="contained">Explore data</Button>
          </Stack>
        </Box>
        <Box component="figure" sx={{ m: 0 }}>
          <Box component="img" src="/images/odin665.jpg" width={665} height={318}
            alt="Illustration of the Odin satellite aiming its telescope along the edge of Earth’s atmosphere"
            sx={{ width: "100%", height: "auto", display: "block" }} />
          <Typography component="figcaption" variant="caption" color="text.secondary" sx={{ mt: .75 }}>
            Odin viewing Earth’s limb · mission illustration
          </Typography>
        </Box>
      </Box>
      <Box component="nav" aria-label="Archive directory" sx={{
        mt: { xs: 3, md: 6 }, display: "grid", gridTemplateColumns: { sm: "repeat(3, minmax(0, 1fr))" }, gap: { xs: 2, md: 4 },
      }}>
        {tracks.map(({ title, to, description, links }) => <Box key={to} sx={{ borderTop: 1, borderColor: "divider", pt: 2 }}>
          <Typography component="h2" variant="h5" sx={{ mb: 1 }}>
            <Link component={RouterLink} to={to} color="text.primary" sx={{ display: "inline-flex", alignItems: "center", gap: 1 }}>
              {title}<ArrowForwardIcon fontSize="small" />
            </Link>
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ maxWidth: "39ch", mb: 1.5 }}>{description}</Typography>
          <Stack sx={{ alignItems: "flex-start" }} spacing={.75}>
            {links.map(([label, path]) => <Link key={path} component={RouterLink} to={path} variant="body2" underline="always">{label}</Link>)}
          </Stack>
        </Box>)}
      </Box>
    </Container>
  );
}
