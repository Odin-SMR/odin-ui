import { Container, Link, Stack, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";

export const NotFound = () => (
  <Container maxWidth="lg" sx={{ py: { xs: 4, md: 6 } }}>
    <Typography component="h1" variant="h3" gutterBottom>Page not found</Typography>
    <Typography color="text.secondary">We couldn’t find this address in the Odin archive.</Typography>
    <Stack direction="row" useFlexGap sx={{ gap: 3, flexWrap: "wrap", mt: 2 }}>
      <Link component={RouterLink} to="/explore">Explore data</Link>
      <Link component={RouterLink} to="/mission">About the mission</Link>
      <Link component={RouterLink} to="/data_access">Access data</Link>
    </Stack>
  </Container>
);
