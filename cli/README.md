# ⏱️ `timebox-mcp` — Zero-Config Local CLI & STDIO MCP Server

Run **Timebox** locally in **Claude Desktop**, **Cursor**, **Windsurf**, **VS Code**, **Cline / Roo Code**, **Zed**, **Claude Code**, **Gemini CLI**, and **Codex CLI** — or directly from your terminal — with **zero cloud setup** and **zero runtime dependencies**.

## Quick Start

### 1. Auto-Configure Your AI Client

```bash
# Interactive setup wizard (auto-detects installed clients)
npx -y timebox-mcp init

# Desktop & IDE clients:
npx -y timebox-mcp init --client claude-desktop --write
npx -y timebox-mcp init --client cursor --write
npx -y timebox-mcp init --client windsurf --write
npx -y timebox-mcp init --client vscode --write
npx -y timebox-mcp init --client cline --write
npx -y timebox-mcp init --client zed --write

# Terminal AI coding agents:
npx -y timebox-mcp init --client claude-code --write
npx -y timebox-mcp init --client gemini-cli --write
npx -y timebox-mcp init --client codex-cli --write

# Or register directly with your agent's native CLI:
claude mcp add timebox -- npx -y timebox-mcp
gemini mcp add timebox npx -y timebox-mcp
codex mcp add timebox -- npx -y timebox-mcp

# Print config snippet without modifying files:
npx -y timebox-mcp init --client claude-desktop --print
npx -y timebox-mcp init --client codex-cli --print
```

### 2. Direct Terminal Commands (Shared `~/.timebox/state.json`)

Start timeboxes, check live progress, or schedule check-ins right from your shell — sessions share `~/.timebox/state.json` with the STDIO MCP server:

```bash
# Start a 25-minute timebox
npx -y timebox-mcp start 25 "Refactor auth flow" --goal "Ship PR with passing tests"

# Check active timeboxes with an ASCII progress bar and 4-phase pacing status
npx -y timebox-mcp status
npx -y timebox-mcp status <session_id>

# Schedule a proactive check-in with a 1-tap AI deep link
npx -y timebox-mcp checkin 60 "Review pull request" --client claude
```

### 3. Run the STDIO MCP Server Directly

Your MCP client runs this automatically (with zero stdout pollution):

```bash
npx -y timebox-mcp
# or explicitly:
npx -y timebox-mcp serve
```

## Available MCP Tools

| Tool | Description |
| --- | --- |
| `get_time` | Real current UTC + localized IANA timezone wall-clock time |
| `start_timebox` | Start a named timebox session with a fixed duration (`1–1440` min) |
| `check_timebox` | Elapsed/remaining time, `%` elapsed, and 4-phase pacing guidance |
| `schedule_checkin` | Schedule a local desktop/terminal check-in with a 1-tap AI deep link |
| `cancel_checkin` | Cancel a scheduled check-in by `checkin_id` |

## Local State & Notifications

- **State persistence:** Stored in `~/.timebox/state.json` (override with `TIMEBOX_STATE_FILE`).
- **Notifications:** Uses native desktop notifications (`osascript` on macOS, `notify-send` on Linux, PowerShell balloon tips on Windows) and gracefully degrades to `stderr` terminal alerts if desktop notification tools are unavailable.

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `TIMEBOX_STATE_FILE` | `~/.timebox/state.json` | Path to local JSON state file |
| `DEFAULT_TIMEZONE` | `UTC` | Fallback IANA timezone |
| `DEFAULT_AI_CLIENT` | `chatgpt` | Default deep-link client (`chatgpt`, `claude`, `gemini`) |
| `TIMEBOX_NO_BELL` | `0` | Set to `1` to disable terminal bell on fallback alerts |
