# 🔌 1-Click AI Client MCP Configs

Drop-in MCP configuration files, **Raycast Script Commands**, and 1-liner commands to connect **Claude Desktop**, **Cursor**, **Windsurf**, **VS Code**, **Cline / Roo Code**, **Zed**, **Claude Code**, **Gemini CLI**, **Codex CLI**, and **Raycast** to **Timebox** — either locally via `npx -y timebox-mcp` (zero cloud) or remotely via your deployed **Timebox Cloudflare Worker** (`https://<your-worker>.workers.dev/mcp`).

[![Install in Cursor](https://img.shields.io/badge/Install%20in-Cursor-000000?style=for-the-badge&logo=cursor&logoColor=white)](cursor://anysphere.cursor-deeplink/mcp/install?name=timebox&config=eyJjb21tYW5kIjoibnB4IiwiYXJncyI6WyIteSIsInRpbWVib3gtbWNwIl19)
[![Install in VS Code](https://img.shields.io/badge/Install%20in-VS%20Code-007ACC?style=for-the-badge&logo=visualstudiocode&logoColor=white)](https://insiders.vscode.dev/redirect/mcp/install?name=timebox&config=%7B%22command%22%3A%22npx%22%2C%22args%22%3A%5B%22-y%22%2C%22timebox-mcp%22%5D%7D)

Once connected, your AI client gains all 5 Timebox MCP tools:
- `get_time` — Real UTC + localized IANA wall-clock time
- `start_timebox` — Start a named timebox session with a hard time budget
- `check_timebox` — Check elapsed/remaining time and current 4-phase pacing band
- `schedule_checkin` — Schedule proactive desktop/terminal or Telegram / Discord / ntfy / webhook pings with 1-tap AI deep links
- `cancel_checkin` — Cancel a scheduled check-in

---

## Terminal AI Coding Agents (1-Liner Local MCP)

| Agent | 1-Liner Command | Template & Guide |
| --- | --- | --- |
| **Claude Code** | `claude mcp add timebox -- npx -y timebox-mcp` | [`claude-code/README.md`](./claude-code/README.md) · [`mcp.json`](./claude-code/mcp.json) |
| **Gemini CLI** | `gemini mcp add timebox npx -y timebox-mcp` | [`gemini-cli/README.md`](./gemini-cli/README.md) · [`settings.json`](./gemini-cli/settings.json) |
| **Codex CLI** | `codex mcp add timebox -- npx -y timebox-mcp` | [`codex-cli/README.md`](./codex-cli/README.md) · [`config.toml`](./codex-cli/config.toml) |

Or use the built-in CLI setup helper for any desktop, IDE, or terminal client:

```bash
npx -y timebox-mcp init --client cline --write
npx -y timebox-mcp init --client zed --write
npx -y timebox-mcp init --client claude-code --write
npx -y timebox-mcp init --client gemini-cli --write
npx -y timebox-mcp init --client codex-cli --write
```

---

## Raycast Script Commands (macOS Launcher)

Start sprints, check live countdown status, or 1-click launch ChatGPT / Claude / Gemini sprints directly from **Raycast**:

- **Import in 30 seconds:** `Raycast Settings → Extensions → Script Commands → Add Directories` → select [`clients/raycast/`](./raycast/README.md).
- **Scripts included:** [`timebox-start.sh`](./raycast/timebox-start.sh), [`timebox-status.sh`](./raycast/timebox-status.sh), and [`timebox-launch-web.sh`](./raycast/timebox-launch-web.sh).

---

## Config File Locations by OS

| Client | Template in Repo | macOS | Windows | Linux |
| --- | --- | --- | --- | --- |
| **Claude Desktop** | [`claude-desktop/claude_desktop_config.json`](./claude-desktop/claude_desktop_config.json) | `~/Library/Application Support/Claude/claude_desktop_config.json` | `%APPDATA%\Claude\claude_desktop_config.json` | `~/.config/Claude/claude_desktop_config.json` |
| **Cursor** | [`cursor/mcp.json`](./cursor/mcp.json) | `~/.cursor/mcp.json` *(or `<project>/.cursor/mcp.json`)* | `%USERPROFILE%\.cursor\mcp.json` | `~/.cursor/mcp.json` |
| **Windsurf** | [`windsurf/mcp_config.json`](./windsurf/mcp_config.json) | `~/.codeium/windsurf/mcp_config.json` | `%USERPROFILE%\.codeium\windsurf\mcp_config.json` | `~/.codeium/windsurf/mcp_config.json` |
| **VS Code** | [`vscode/mcp.json`](./vscode/mcp.json) | `<project>/.vscode/mcp.json` *(or `~/Library/Application Support/Code/User/mcp.json`)* | `<project>\.vscode\mcp.json` *(or `%APPDATA%\Code\User\mcp.json`)* | `<project>/.vscode/mcp.json` *(or `~/.config/Code/User/mcp.json`)* |
| **Cline / Roo Code** | [`cline/mcp_settings.json`](./cline/mcp_settings.json) · [guide](./cline/README.md) | `~/Library/Application Support/Code/User/globalStorage/saoudrizwan.claude-dev/settings/cline_mcp_settings.json` | `%APPDATA%\Code\User\globalStorage\saoudrizwan.claude-dev\settings\cline_mcp_settings.json` | `~/.config/Code/User/globalStorage/saoudrizwan.claude-dev/settings/cline_mcp_settings.json` |
| **Zed** | [`zed/settings.json`](./zed/settings.json) · [guide](./zed/README.md) | `~/.config/zed/settings.json` | `%APPDATA%\Zed\settings.json` | `~/.config/zed/settings.json` |
| **Claude Code** | [`claude-code/mcp.json`](./claude-code/mcp.json) | `<project>/.mcp.json` | `<project>\.mcp.json` | `<project>/.mcp.json` |
| **Gemini CLI** | [`gemini-cli/settings.json`](./gemini-cli/settings.json) | `~/.gemini/settings.json` | `%USERPROFILE%\.gemini\settings.json` | `~/.gemini/settings.json` |
| **Codex CLI** | [`codex-cli/config.toml`](./codex-cli/config.toml) | `~/.codex/config.toml` | `%USERPROFILE%\.codex\config.toml` | `~/.codex/config.toml` |

---

## Setup Steps (60 Seconds)

1. **Copy or merge** the template for your client into the config path above.
   - If you already have other MCP servers configured, merge only the `"timebox"` entry into your existing `"mcpServers"` (or `"servers"` in VS Code, or `"context_servers"` in Zed) object.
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
