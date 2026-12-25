# Timebox for Codex CLI

Give **OpenAI Codex CLI** a real wall clock, 4-phase time-budgeted pacing, a 100% hard stop, and local desktop/terminal check-ins.

## 1-Liner Setup (Recommended)

Run this in your terminal to add Timebox via local STDIO MCP (`timebox-mcp`):

```bash
codex mcp add timebox -- npx -y timebox-mcp
```

## Config File (`~/.codex/config.toml`)

Alternatively, append [`config.toml`](./config.toml) to `~/.codex/config.toml` (or run `npx -y timebox-mcp init --client codex-cli --write`):

```toml
[mcp_servers.timebox]
command = "npx"
args = ["-y", "timebox-mcp"]
```

## Optional: Remote Cloudflare Worker (Streamable HTTP)

If you deployed the free [Timebox Cloudflare Worker](../../server/README.md), point Codex CLI at your Worker URL in `~/.codex/config.toml`:

```toml
[mcp_servers.timebox]
url = "https://<your-worker>.workers.dev/mcp"
bearer_token_env_var = "TIMEBOX_API_KEY"
```

## Quick Verification

Start `codex` and run:

> *"Call `get_time`, then start a 25-minute timebox to fix the failing unit tests."*
