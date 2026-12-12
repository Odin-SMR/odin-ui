import { Box, Container, Link, Stack, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";

export default function Footer() {
  return <Box component="footer" sx={{ mt: 3, borderTop: 1, borderColor: "divider", py: 3 }}>
    <Container maxWidth="lg" sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 2 }}>
      <Box>
        <Typography variant="subtitle2">Odin-SMR</Typography>
        <Typography variant="body2" color="text.secondary">Chalmers University of Technology · Molflow / ESA</Typography>
        <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", columnGap: 2, rowGap: 1, mt: 1 }}>
          <Link component={RouterLink} to="/documentation" variant="body2">Documents</Link>
          <Link component={RouterLink} to="/news" variant="body2">Mission updates</Link>
          <Link component={RouterLink} to="/migration" variant="body2">Archive migration status</Link>
        </Stack>
      </Box>
      <Box sx={{ display: "flex", alignItems: "center", gap: 2, bgcolor: "#212121", px: 2, py: 1 }}>
        <Box component="img" src="/images/Chalmers_white.png" alt="Chalmers" loading="lazy" sx={{ width: 76, height: 32, objectFit: "contain" }} />
        <Box component="img" src="/images/Molflow_ESA.png" alt="Molflow and ESA" loading="lazy" sx={{ width: 100, height: 32, objectFit: "contain" }} />
      </Box>
    </Container>
  </Box>;
}
