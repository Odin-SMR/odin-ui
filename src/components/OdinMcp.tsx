import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import { Box, Button, Container, Link, Stack, Typography } from "@mui/material";
import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { PageIntro } from "./PageIntro";

const repository = "https://github.com/Odin-SMR/odin-mcp";
const endpoint = "https://mcp.odin-smr.org/mcp";
const version = "0.2.2";
const release = `${repository}/releases/tag/v${version}`;
const install = `uv tool install --python 3.13 ${repository}/releases/download/v${version}/odin_mcp-${version}-py3-none-any.whl`;
const hostedConfig = JSON.stringify({
  mcpServers: { "odin-mcp": { type: "http", url: endpoint, tools: ["*"] } },
}, null, 2);
const localConfig = JSON.stringify({
  mcpServers: { "odin-mcp": { type: "stdio", command: "odin-mcp", args: [], tools: ["*"] } },
}, null, 2);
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
      <Link href="#hosted">Hosted connection</Link>
      <Link href="#prompting">First question</Link>
      <Link href="#installation">Local installation</Link>
      <Link href="#previews">File previews</Link>
    </Stack>
    <Box component="section" aria-labelledby="hosted" sx={{ ...sectionSx, mt: 0 }}>
      <Typography id="hosted" component="h2" variant="h5" gutterBottom>Connect to the hosted server</Typography>
      <Typography>Use a desktop MCP client or an assistant that connects from its own server. Anyone can connect without installing Odin MCP or signing in to Odin.</Typography>
      <Typography sx={{ mt: 1.5 }}>In your assistant’s MCP settings, add a remote server named <code>odin-mcp</code>. Choose Streamable HTTP, paste the URL below and leave authentication and custom headers empty.</Typography>
      <CopyBlock label="Odin MCP server URL" text={endpoint} />
      <Typography>Odin receives the arguments your assistant sends to its tools, such as a product name or file URL. Your assistant supplies the model and may send tool results to its model provider.</Typography>
      <Typography component="h3" variant="h6" sx={{ mt: 3 }}>VS Code with GitHub Copilot</Typography>
      <Typography>In the Command Palette, run <strong>Chat: Open Customizations</strong>, choose <strong>MCP Servers</strong>, then <strong>Add Server</strong>. You can also add this entry to your Copilot user configuration in <code>~/.copilot/mcp-config.json</code>, keeping your existing servers.</Typography>
      <CopyBlock label="Copilot hosted MCP configuration" text={hostedConfig} />
      <Link href="https://code.visualstudio.com/docs/agents/reference/mcp-configuration">VS Code MCP configuration reference</Link>
    </Box>
    <Box component="section" aria-labelledby="prompting" sx={sectionSx}>
      <Typography id="prompting" component="h2" variant="h5" gutterBottom>Ask a first question</Typography>
      <Typography>Check that <code>list_research_topics_tool</code> appears in your client’s tool list. Enable the Odin tools and paste this question into the chat.</Typography>
      <CopyBlock label="Example question" text="Use Odin MCP to explain what a Level 2 ozone profile contains and cite the guide." />
    </Box>
    <Box component="section" aria-labelledby="installation" sx={sectionSx}>
      <Typography id="installation" component="h2" variant="h5" gutterBottom>Run Odin MCP locally</Typography>
      <Typography>For a client that launches tools on your computer, use the local <code>stdio</code> server. Its bundled guidance works offline after installation. <Link href="https://docs.astral.sh/uv/getting-started/installation/">Install uv</Link>, then run this command in a terminal.</Typography>
      <CopyBlock label={`Install Odin MCP v${version}`} text={install} />
      <Typography variant="body2" color="text.secondary">This command installs <Link href={release}>v{version}</Link> with Python 3.13. Other versions are available from <Link href={`${repository}/releases`}>Odin MCP releases</Link>.</Typography>
      <Typography variant="body2" sx={{ mt: 1.5 }}>If your terminal cannot find <code>odin-mcp</code>, run <code>uv tool update-shell</code> and restart your client. For upgrades and pip installation, see the <Link href={`${repository}/blob/v${version}/README.md#install`}>installation reference</Link>.</Typography>
      <Typography id="running" component="h3" variant="h6" sx={{ mt: 3 }} gutterBottom>Connect the local server</Typography>
      <Typography>Add a local server named <code>odin-mcp</code> in your AI application’s MCP settings. Select <code>stdio</code> and enter <code>odin-mcp</code> as the command. Leave arguments and environment variables empty.</Typography>
      <Typography sx={{ mt: 1.5 }}>For GitHub Copilot, use this local entry in <code>~/.copilot/mcp-config.json</code> if you prefer to run Odin MCP on your computer.</Typography>
      <CopyBlock label="Copilot local MCP configuration" text={localConfig} />
      <Typography sx={{ mt: 1.5 }}>Enable the Odin tools in your client, then paste the <Link href="#prompting">example question</Link> into its chat.</Typography>
      <Typography variant="body2" sx={{ mt: 1.5 }}>If your client cannot start the server, run <code>uv tool dir --bin</code> and use the full executable path. A Windows client launching a WSL installation needs WSL integration.</Typography>
    </Box>
    <Box component="section" aria-labelledby="previews" sx={sectionSx}>
      <Typography id="previews" component="h2" variant="h5" gutterBottom>Preview a public file</Typography>
      <Typography>Both connection methods read public files over anonymous HTTPS. A preview downloads the selected file to the server running the tool, even when you request just a few rows.</Typography>
      <CopyBlock label="File preview question" text="Use Odin MCP to list one March 2019 file in ALL-Strat-v3.0.0, FM 1, stnd, O3-501GHz-20to50km. Show five rows, their units and the source URL." />
      <Typography variant="body2">March 2019 selects a storage month. Check the observation times in the file. Five rows may cover only part of one profile. Preserve quality flags, processing identity and uncertainty with the data.</Typography>
      <Typography sx={{ mt: 2 }}>For analysis planning, quality screening and code generation, use the <Link href={`${repository}/blob/v${version}/docs/llm-guide.md`}>Odin LLM guide</Link>. Run scripts and make figures in your own analysis environment.</Typography>
    </Box>
    <Box sx={{ ...sectionSx, pt: 2, borderTop: 1, borderColor: "divider" }}>
      <Link href={`${repository}/blob/v${version}/README.md`}>Odin MCP setup and tool reference</Link>
    </Box>
  </Container>;
}
