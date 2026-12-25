# 🔌 1-Click AI Client MCP Configs

Drop-in MCP configuration files to connect **Claude Desktop**, **Cursor**, **Windsurf**, and **VS Code** to your deployed **Timebox Cloudflare Worker** (`https://<your-worker>.workers.dev/mcp`).

Once connected, your AI client gains all 5 Timebox MCP tools:
- `get_time` — Real UTC + localized IANA wall-clock time
- `start_timebox` — Start a named timebox session with a hard time budget
- `check_timebox` — Check elapsed/remaining time and current 4-phase pacing band
- `schedule_checkin` — Schedule proactive Telegram / Discord / ntfy / webhook pings with 1-tap AI deep links
- `cancel_checkin` — Cancel a scheduled check-in

---

## Config File Locations by OS

| Client | Template in Repo | macOS | Windows | Linux |
| --- | --- | --- | --- | --- |
| **Claude Desktop** | [`claude-desktop/claude_desktop_config.json`](./claude-desktop/claude_desktop_config.json) | `~/Library/Application Support/Claude/claude_desktop_config.json` | `%APPDATA%\Claude\claude_desktop_config.json` | `~/.config/Claude/claude_desktop_config.json` |
| **Cursor** | [`cursor/mcp.json`](./cursor/mcp.json) | `~/.cursor/mcp.json` *(or `<project>/.cursor/mcp.json`)* | `%USERPROFILE%\.cursor\mcp.json` | `~/.cursor/mcp.json` |
| **Windsurf** | [`windsurf/mcp_config.json`](./windsurf/mcp_config.json) | `~/.codeium/windsurf/mcp_config.json` | `%USERPROFILE%\.codeium\windsurf\mcp_config.json` | `~/.codeium/windsurf/mcp_config.json` |
| **VS Code** | [`vscode/mcp.json`](./vscode/mcp.json) | `<project>/.vscode/mcp.json` *(or `~/Library/Application Support/Code/User/mcp.json`)* | `<project>\.vscode\mcp.json` *(or `%APPDATA%\Code\User\mcp.json`)* | `<project>/.vscode/mcp.json` *(or `~/.config/Code/User/mcp.json`)* |

---

## Setup Steps (60 Seconds)

1. **Copy or merge** the template for your client into the config path above.
   - If you already have other MCP servers configured, merge only the `"timebox"` entry into your existing `"mcpServers"` (or `"servers"` in VS Code) object.
2. **Swap in your Worker URL:** Replace `https://<your-worker>.workers.dev/mcp` with your deployed Timebox Cloudflare Worker URL.
3. **Configure API Key (if enabled):**
   - If you set `TIMEBOX_API_KEY` on your Worker, replace `YOUR_TIMEBOX_API_KEY` with your secret (in VS Code, you'll be prompted securely on first launch via `${input:timebox_api_key}`).
   - If you did **not** set `TIMEBOX_API_KEY`, remove the `"headers"` block (or remove the `"--header", "Authorization:Bearer ..."` arguments in Claude Desktop).
4. **Restart / Reload** your AI client so it discovers the Timebox MCP server.

> **Note for Claude Desktop:** Claude Desktop's `claude_desktop_config.json` bridges remote Streamable HTTP MCP servers via [`mcp-remote`](https://www.npmjs.com/package/mcp-remote) (`npx -y mcp-remote`), which requires Node.js 18+ installed locally.

---

## Quick Verification

1. First confirm your Worker is reachable:
   ```bash
   curl https://<your-worker>.workers.dev/health
   # Expected: { "status": "ok", "service": "timebox-server", ... }
   ```
2. In your AI client, run a quick prompt:
   > *"Call `get_time` for `America/New_York`, then start a 15-minute timebox to review my sprint tasks."*
3. Verify the client invokes `get_time` and `start_timebox` and returns a `[Timebox: 15m left | 0% — Roadmap]` pacing header.
