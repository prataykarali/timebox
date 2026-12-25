# Timebox for Gemini CLI

Give **Gemini CLI** a real wall clock, 4-phase time-budgeted pacing, a 100% hard stop, and local desktop/terminal check-ins.

## 1-Liner Setup (Recommended)

Run this in your terminal to register Timebox via local STDIO MCP (`timebox-mcp`):

```bash
gemini mcp add timebox npx -y timebox-mcp
```

## Config File (`~/.gemini/settings.json`)

Alternatively, merge [`settings.json`](./settings.json) into `~/.gemini/settings.json` (or `<project>/.gemini/settings.json`), or run `npx -y timebox-mcp init --client gemini-cli --write`:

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

If you deployed the free [Timebox Cloudflare Worker](../../server/README.md), add the remote endpoint in `~/.gemini/settings.json`:

```json
{
  "mcpServers": {
    "timebox": {
      "httpUrl": "https://<your-worker>.workers.dev/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_TIMEBOX_API_KEY"
      }
    }
  }
}
```

## Quick Verification

Start `gemini` and run:

> *"Call `get_time`, then start a 20-minute timebox to review this repository's tests."*
