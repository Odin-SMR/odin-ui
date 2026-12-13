import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import { Box, Button, Container, Link, Stack, Typography } from "@mui/material";
import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { PageIntro } from "./PageIntro";

const repository = "https://github.com/Odin-SMR/odin-mcp";
const version = "0.2.1";
const release = `${repository}/releases/tag/v${version}`;
const install = `uv tool install --python 3.13 ${repository}/releases/download/v${version}/odin_mcp-${version}-py3-none-any.whl`;
const clientConfig = JSON.stringify({ servers: { "odin-mcp": { type: "stdio", command: "odin-mcp", args: [] } } }, null, 2);
function CopyBlock({ label, text }: { label: string; text: string }) {
  const [status, setStatus] = useState("");
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setStatus("Copied to clipboard."); }
    catch { setStatus("Clipboard unavailable. Select the text and copy it."); }
  };
  return <Box sx={{ border: 1, borderColor: "divider", borderRadius: 2, p: 2, my: 2, minWidth: 0 }}>
    <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", gap: 1, mb: 1 }}>
      <Typography variant="subtitle2">{label}</Typography>
      <Button size="small" startIcon={<ContentCopyIcon />} onClick={copy} aria-label={`Copy ${label}`} sx={{ flexShrink: 0 }}>Copy</Button>
    </Stack>
    <Box component="pre" tabIndex={0} aria-label={label} sx={{ m: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere", wordBreak: "break-word", fontSize: ".8125rem", lineHeight: 1.65 }}><code>{text}</code></Box>
    <Typography role="status" variant="caption" sx={{ display: "block", mt: status ? 1 : 0 }}>{status}</Typography>
  </Box>;
}

const sectionSx = { mt: 5, maxWidth: "84ch", minWidth: 0 };

export default function OdinMcp() {
  return <Container maxWidth="lg" sx={{ py: { xs: 3, md: 5 } }}>
    <Link component={RouterLink} to="/data_access" sx={{ display: "inline-block", mb: 2 }}>← Access data</Link>
    <PageIntro title="LLM-assisted queries">Use Odin MCP to connect your own AI assistant to Odin’s research guidance and public Level 2 files.</PageIntro>
    <Stack component="nav" aria-label="Assistant guide sections" direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 2.5, mb: 3 }}>
      <Link href="#prompting">First question</Link>
      <Link href="#installation">Install</Link>
      <Link href="#running">Connect</Link>
      <Link href="#previews">File previews</Link>
    </Stack>
    <Box component="section" aria-labelledby="prompting" sx={{ ...sectionSx, mt: 0 }}>
      <Typography id="prompting" component="h2" variant="h5" gutterBottom>Ask a first question</Typography>
      <Typography>After setup, paste this question into your assistant. It can answer from the bundled guidance and point you to the source.</Typography>
      <CopyBlock label="Example question" text="Use Odin MCP to explain what a Level 2 ozone profile contains and cite the guide." />
    </Box>
    <Box component="section" aria-labelledby="installation" sx={sectionSx}>
      <Typography id="installation" component="h2" variant="h5" gutterBottom>1. Install Odin MCP</Typography>
      <Typography>Choose an AI application that supports local MCP servers over <code>stdio</code>. <Link href="https://docs.astral.sh/uv/getting-started/installation/">Install uv</Link>, then run this command in a terminal.</Typography>
      <CopyBlock label={`Install Odin MCP v${version}`} text={install} />
      <Typography variant="body2" color="text.secondary">The command installs the <Link href={release}>official release</Link> with Python 3.13. Public file access requires an internet connection and is anonymous. Your assistant supplies the model.</Typography>
      <Typography variant="body2" sx={{ mt: 1.5 }}>If your terminal cannot find <code>odin-mcp</code>, run <code>uv tool update-shell</code> and restart your client. For upgrades and pip installation, see the <Link href={`${repository}/blob/v${version}/README.md#install`}>installation reference</Link>.</Typography>
    </Box>
    <Box component="section" aria-labelledby="running" sx={sectionSx}>
      <Typography id="running" component="h2" variant="h5" gutterBottom>2. Connect your assistant</Typography>
      <Typography>Add a local server named <code>odin-mcp</code> in your AI application’s MCP settings. Select <code>stdio</code> and enter <code>odin-mcp</code> as the command. Leave arguments and environment variables empty.</Typography>
      <Typography sx={{ mt: 1.5 }}>Enable the Odin tools in your client, then paste the <Link href="#prompting">example question</Link> into its chat.</Typography>
      <Typography component="h3" variant="h6" sx={{ mt: 3 }}>VS Code example</Typography>
      <Typography>Add this entry to <code>.vscode/mcp.json</code>, keeping any other servers. Other clients have their own configuration format.</Typography>
      <CopyBlock label="VS Code MCP configuration" text={clientConfig} />
      <Typography variant="body2">If your client cannot start the server, run <code>uv tool dir --bin</code> and use the full executable path. The local process waits for messages from the client. A Windows client launching a WSL installation needs WSL integration. See the <Link href="https://code.visualstudio.com/docs/agent-customization/mcp-servers">VS Code MCP instructions</Link>.</Typography>
    </Box>
    <Box component="section" aria-labelledby="previews" sx={sectionSx}>
      <Typography id="previews" component="h2" variant="h5" gutterBottom>Preview a public file</Typography>
      <Typography>Guidance works offline after setup. File previews use public HTTPS and download the selected file. Your assistant can send the returned rows to its model provider.</Typography>
      <CopyBlock label="File preview question" text="Use Odin MCP to list one March 2019 file in ALL-Strat-v3.0.0, FM 1, stnd, O3-501GHz-20to50km. Show five rows, their units and the source URL." />
      <Typography variant="body2">March 2019 selects a storage month. Check the observation times in the file. Five rows may cover only part of one profile. Preserve quality flags, processing identity and uncertainty with the data.</Typography>
      <Typography sx={{ mt: 2 }}>For analysis planning, quality screening and code generation, use the <Link href={`${repository}/blob/v${version}/docs/llm-guide.md`}>Odin LLM guide</Link>. Run scripts and make figures in your own analysis environment.</Typography>
    </Box>
    <Box sx={{ ...sectionSx, pt: 2, borderTop: 1, borderColor: "divider" }}>
      <Link href={`${repository}/blob/v${version}/README.md`}>Odin MCP setup and tool reference</Link>
    </Box>
  </Container>;
}
