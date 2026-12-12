import { Box, Container, Link, Stack, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { PageIntro } from "./PageIntro";

const documents = [
  { file: "L1_ATBD.pdf", title: "L1 processing · Algorithm theoretical basis", date: "2020-09-09" },
  { file: "L2_ATBD.pdf", title: "L2 processing · Algorithm theoretical basis", date: "2020-03-07" },
  { file: "RBD.pdf", title: "Requirement baseline", date: "2015-12-10" },
  { file: "VDS.pdf", title: "Verification dataset · Technical note", date: "2019-12-04" },
  { file: "L2_DATA.pdf", title: "L2 data · Format and overview", date: "2020-08-12" },
  { file: "DBMI.pdf", title: "Level 2 processing configuration", date: "2020-09-08" },
  { file: "IODD.pdf", title: "Input/output data definition · Level 2 processor", date: "2020-09-08" },
  { file: "CAD.pdf", title: "Level 2 completeness analysis", date: "2019-12-04" },
  { file: "PVER.pdf", title: "Product validation and evolution report", date: "2020-10-27" },
];

export const Documents = () => (
  <Container maxWidth="lg" sx={{ py: 4 }}>
    <Link component={RouterLink} to="/mission" sx={{ display: "inline-block", mb: 2 }}>← About the mission</Link>
    <PageIntro title="Odin/SMR documentation">Processing methods, data formats, validation reports and the mission observing plan.</PageIntro>
    <Stack component="nav" aria-label="Document collections" direction="row" useFlexGap sx={{ gap: 2.5, flexWrap: "wrap", mb: 3 }}>
      <Link href="#processing-documents">Processing and validation</Link>
      <Link href="#observing-plan-title">Observing plan</Link>
      <Link component={RouterLink} to="/mission#articles">Scientific articles</Link>
    </Stack>
    <Typography component="h2" id="processing-documents" variant="h5" gutterBottom>Processing and validation</Typography>
    <Box component="ul" aria-label="Scientific documentation" sx={{ listStyle: "none", pl: 0, m: 0, mb: 4, maxWidth: "84ch" }}>
      {documents.map((document) => (
        <Box component="li" key={document.file} sx={{ py: 1.5, borderBottom: 1, borderColor: "divider", display: "flex", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", gap: 1 }}>
          <Link href={`/documents/${document.file}`} target="_blank" rel="noopener noreferrer" aria-label={`${document.title}, PDF, ${document.date}, opens in a new tab`}>{document.title} (PDF)</Link>
          <Typography component="time" dateTime={document.date} variant="body2" color="text.secondary">{document.date}</Typography>
        </Box>
      ))}
    </Box>
    <Box component="section" aria-labelledby="observing-plan-title" sx={{ maxWidth: "75ch" }}>
      <Typography id="observing-plan-title" component="h2" variant="h5" gutterBottom>Mission observing plan</Typography>
      <Link href="/documents/astro_aero_programme159.xlsx" target="_blank" rel="noopener noreferrer" aria-label="Programme planning spreadsheet, XLSX, opens in a new tab">Programme planning spreadsheet (XLSX)</Link>
      <Typography id="observing-plan-help" sx={{ mt: 1.5 }}><strong id="observing-plan-help-heading">How to read the plan.</strong> In the Observing Plan tab, columns B, R and S give the date, mode and description. Comments explain non-standard pointing and instrument settings.</Typography>
    </Box>
  </Container>
);
