import Brightness4Icon from "@mui/icons-material/Brightness4";
import Brightness7Icon from "@mui/icons-material/Brightness7";
import {
  AppBar, Box, CircularProgress, Container, IconButton, Link as MuiLink, Tooltip, Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { lazy, Suspense, useContext, useEffect, useRef, useState } from "react";
import { BrowserRouter, Link, Route, Routes, useLocation } from "react-router-dom";
import { Documents } from "./components/Documents";
import Footer from "./components/Footer";
import { Home } from "./components/Home";
import { News } from "./components/News";
import { NotFound } from "./components/NotFound";
import { ColorModeContext } from "./contexts/ColorModeContext";
import { DataAccess } from "./DataAccess";

const CalendarView = lazy(() => import("./components/L1Calendar"));
const L2Calendar = lazy(() => import("./components/L2Calendar").then((module) => ({ default: module.L2Calendar })));
const Level1 = lazy(() => import("./components/Level1").then((module) => ({ default: module.Level1 })));
const MigrationPilot = lazy(() => import("./components/MigrationPilot"));
const MigrationArchive = lazy(() => import("./components/MigrationArchive"));
const ParquetDocumentation = lazy(() => import("./components/ParquetDocumentation"));
const Mission = lazy(() => import("./components/Mission"));
const Instrument = lazy(() => import("./components/Instrument"));
const Explore = lazy(() => import("./components/Explore"));
const L2Quickstart = lazy(() => import("./components/L2Quickstart"));
const ParquetFiles = lazy(() => import("./components/ParquetFiles"));
const OdinMcp = lazy(() => import("./components/OdinMcp"));
const DataApi = lazy(() => import("./components/DataApi").then((module) => ({ default: module.DataApi })));

const navigation = [
  { label: "Explore data", to: "/explore", sections: ["/level1", "/level2"] },
  { label: "About the mission", to: "/mission", sections: ["/instrument", "/documentation", "/news"] },
  { label: "Access data", to: "/data_access", sections: ["/migration", "/migration-pilot"] },
];
const pageTitles = [
  ["/data_access/quickstart", "Read one Parquet file"],
  ["/data_access/files", "Find Parquet files"],
  ["/data_access/api", "API access"],
  ["/data_access/odin-mcp", "LLM-assisted queries"],
  ["/data_access/parquet-guide", "Parquet analysis guide"],
  ["/data_access/parquet-schema", "Parquet schemas"],
  ["/level1/statistics", "Measurement statistics"],
  ["/level1/calendar", "Level 1 observations"],
  ["/level2/calendar", "Level 2 retrievals"],
  ["/migration-pilot", "S3 migration pilot"],
  ["/migration", "S3 archive migration"],
  ["/news", "Mission updates"],
  ["/documentation", "Documentation"],
  ["/instrument", "Platform and instruments"],
  ["/", "Odin atmospheric archive"],
  ...navigation.map(({ to, label }) => [to, label]),
];
const matches = (pathname: string, path: string) => pathname === path || (path !== "/" && pathname.startsWith(`${path}/`));

function RouteEffects() {
  const { pathname, hash, key, state } = useLocation();
  const focusTarget = typeof state?.focusTarget === "string" ? state.focusTarget : "";
  const previousPath = useRef(pathname);
  useEffect(() => {
    document.title = `${pageTitles.find(([path]) => matches(pathname, path))?.[1] ?? "Page not found"} · Odin-SMR`;
    if (previousPath.current !== pathname) {
      previousPath.current = pathname;
      window.scrollTo({ top: 0 });
      document.getElementById("main-content")?.focus({ preventScroll: true });
    }
    let id = focusTarget;
    if (hash) {
      try { id = decodeURIComponent(hash.slice(1)); } catch { return; }
    }
    if (!id) return;
    const scroll = () => {
      const target = document.getElementById(id);
      if (!target || target.hasAttribute("data-focus-pending")) return false;
      if (target.tabIndex < 0 && !target.hasAttribute("tabindex")) target.tabIndex = -1;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "start" });
      return true;
    };
    if (scroll()) return;
    // A lazy route can mount before asynchronous charts above its anchor take their final height.
    const listeners = new AbortController();
    const observer = new MutationObserver(() => { if (scroll()) stop(); });
    const timer = window.setTimeout(() => {
      if (!document.getElementById(id)?.hasAttribute("data-focus-pending")) stop();
    }, 10000);
    function stop() {
      observer.disconnect();
      listeners.abort();
      window.clearTimeout(timer);
    }
    observer.observe(document.getElementById("main-content")!, {
      childList: true, subtree: true, attributes: true, attributeFilter: ["data-focus-pending"],
    });
    // Once the user starts navigating or scrolling, they control focus and the viewport.
    for (const event of ["pointerdown", "touchstart", "wheel", "keydown", "focusin"]) {
      window.addEventListener(event, stop, { capture: true, passive: true, signal: listeners.signal });
    }
    return stop;
  }, [pathname, hash, key, focusTarget]);
  return null;
}

function SiteLayout() {
  const [selectedModes, setSelectedModes] = useState<string[] | null>(null);
  const theme = useTheme();
  const colorMode = useContext(ColorModeContext);
  const { pathname } = useLocation();
  const themeLabel = `Switch to ${theme.palette.mode === "dark" ? "light" : "dark"} theme`;
  return <Box sx={{ display: "flex", flexDirection: "column", minHeight: "100vh", minWidth: 0 }}>
    <RouteEffects />
    <Box component="a" href="#main-content" sx={{ position: "absolute", left: 16, top: -100, zIndex: 1500, bgcolor: "background.paper", color: "text.primary", p: 1.5, borderRadius: 1, "&:focus": { top: 8 } }}>Skip to content</Box>
    <AppBar position="static" color="transparent" elevation={0} sx={{ bgcolor: "background.paper", color: "text.primary", borderBottom: 1, borderColor: "divider" }}>
      <Container maxWidth="lg" sx={{
        display: "grid", alignItems: "center", columnGap: { sm: 3 },
        gridTemplateColumns: { xs: "1fr auto", sm: "1fr auto auto" },
        gridTemplateAreas: { xs: '"brand theme" "nav nav"', sm: '"brand nav theme"' },
      }}>
        <Typography variant="h6" component={Link} to="/" aria-label="Odin-SMR home" sx={{
          gridArea: "brand", justifySelf: "start", py: 1.5, color: "inherit", textDecoration: "none", fontWeight: 700, letterSpacing: "-.035em",
        }}>Odin-SMR</Typography>
        <Box component="nav" aria-label="Main navigation" sx={{
          gridArea: "nav", display: "flex", flexWrap: "wrap", alignItems: "stretch",
          justifyContent: { xs: "space-between", sm: "start" }, columnGap: { xs: .5, sm: 3 },
        }}>
          {navigation.map(({ to, label, sections }) => {
            const active = matches(pathname, to) || sections.some(path => matches(pathname, path));
            return <MuiLink key={to} component={Link} to={to} underline="none"
              aria-current={active ? (pathname === to ? "page" : "location") : undefined}
              sx={{
                display: "inline-flex", alignItems: "center", minHeight: { xs: 44, sm: 64 },
                fontSize: { xs: ".875rem", sm: ".9375rem" }, fontWeight: 500,
                color: active ? "primary.main" : "text.primary", borderBottom: 2,
                borderColor: active ? "primary.main" : "transparent",
                "&:hover": { color: "primary.main", borderColor: "currentColor" },
              }}>{label}</MuiLink>;
          })}
        </Box>
        <Box sx={{ gridArea: "theme", justifySelf: "end" }}>
          <Tooltip title={themeLabel}><IconButton onClick={colorMode.toggleColorMode} color="inherit" aria-label={themeLabel}>{theme.palette.mode === "dark" ? <Brightness7Icon /> : <Brightness4Icon />}</IconButton></Tooltip>
        </Box>
      </Container>
    </AppBar>
    <Box component="main" id="main-content" tabIndex={-1} sx={{ flexGrow: 1, width: "100%", maxWidth: 1920, mx: "auto", outline: "none" }}>
      <Suspense fallback={<Box role="status" sx={{ p: 4, display: "flex", alignItems: "center", gap: 2 }}><CircularProgress size={24} aria-hidden="true" /><Typography>Loading page…</Typography></Box>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/mission" element={<Mission />} />
          <Route path="/instrument" element={<Instrument />} />
          <Route path="/explore" element={<Explore selectedModes={selectedModes} onModeChange={setSelectedModes} />} />
          <Route path="/news" element={<News />} />
          <Route path="/documentation" element={<Documents />} />
          <Route path="/level1/statistics/:year?/:month?" element={<Level1 selectedModes={selectedModes} onModeChange={setSelectedModes} />} />
          <Route path="/level1/calendar" element={<CalendarView />} />
          <Route path="/level2/calendar" element={<L2Calendar />} />
          <Route path="/level2/calendar/:year/:month" element={<L2Calendar />} />
          <Route path="/level2/calendar/:year/:month/:day/:fm" element={<L2Calendar />} />
          <Route path="/data_access" element={<DataAccess />} />
          <Route path="/data_access/quickstart" element={<L2Quickstart />} />
          <Route path="/data_access/files" element={<ParquetFiles />} />
          <Route path="/data_access/api" element={<DataApi />} />
          <Route path="/data_access/odin-mcp" element={<OdinMcp />} />
          <Route path="/data_access/parquet-guide" element={<ParquetDocumentation page="guide" />} />
          <Route path="/data_access/parquet-schema" element={<ParquetDocumentation page="schema" />} />
          <Route path="/migration-pilot" element={<MigrationPilot />} />
          <Route path="/migration" element={<MigrationArchive />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </Box>
    <Footer />
  </Box>;
}

export default function App() {
  return <BrowserRouter><SiteLayout /></BrowserRouter>;
}
