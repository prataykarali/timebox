# Timebox for Claude Code

Give **Claude Code** a real wall clock, 4-phase time-budgeted pacing, a 100% hard stop, and local desktop/terminal check-ins.

## 1-Liner Setup (Recommended)

Run this in your terminal to add Timebox via local STDIO MCP (`timebox-mcp`):

```bash
claude mcp add timebox -- npx -y timebox-mcp
```

To make Timebox available across all projects (user scope):

```bash
claude mcp add -s user timebox -- npx -y timebox-mcp
```

## Project Config File (`.mcp.json`)

Alternatively, copy [`mcp.json`](./mcp.json) to `.mcp.json` in your project root (or run `npx -y timebox-mcp init --client claude-code --write`):

```json
{
  "mcpServers": {
    "timebox": {
      "command": "npx",
      "args": ["-y", "timebox-mcp"]
    }
  }
}
```

## Optional: Remote Cloudflare Worker (Streamable HTTP)

If you deployed the free [Timebox Cloudflare Worker](../../server/README.md) for cross-device mobile check-ins:

```bash
claude mcp add --transport http timebox https://<your-worker>.workers.dev/mcp \
  --header "Authorization: Bearer YOUR_TIMEBOX_API_KEY"
```

## Quick Verification

Start `claude` and run:

> *"Call `get_time`, then start a 25-minute timebox to refactor the auth module."*
