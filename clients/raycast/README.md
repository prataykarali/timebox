# ⏱️ Timebox for Raycast (Script Commands)

Zero-dependency **Raycast Script Commands** to start timed sprints, check live 4-phase countdown status, and 1-click launch Timebox 2.0 web sprints in **ChatGPT**, **Claude**, or **Gemini** straight from Raycast.

## 30-Second Import

1. Clone or download this repository locally (or copy the `clients/raycast/` folder).
2. Open **Raycast Settings** (`⌘ ,`) → **Extensions** → **Script Commands**.
3. Click **Add Directories** and select `clients/raycast/`.
4. Open Raycast and type `Timebox` — all three commands appear immediately.

> **Syncs with your IDE & MCP clients:** `timebox-start.sh` and `timebox-status.sh` use `npx -y timebox-mcp`, which reads and writes `~/.timebox/state.json`. Any sprint you start from Raycast immediately appears in the **VS Code / Cursor status bar** and all connected **MCP clients** (Claude Desktop, Cursor, Windsurf, Cline, Zed, Claude Code, Gemini CLI, Codex CLI).

---

## Included Script Commands

| Script | Raycast Title | Mode | Arguments | What It Does |
| --- | --- | --- | --- | --- |
| [`timebox-start.sh`](./timebox-start.sh) | **Start Timebox Sprint** | `compact` | `duration` (min), `title`, optional `goal` | Starts a local Timebox sprint via `npx -y timebox-mcp start` and syncs `~/.timebox/state.json`. |
| [`timebox-status.sh`](./timebox-status.sh) | **Timebox Status** | `compact` *(or `inline`)* | *(none)* | Displays the active sprint's remaining time, 4-phase pacing band, and title via `npx -y timebox-mcp status`. |
| [`timebox-launch-web.sh`](./timebox-launch-web.sh) | **Launch Timebox Web Sprint** | `silent` | `duration` (min), `client` (`chatgpt` / `claude` / `gemini`), optional `goal` | Opens `https://prataykarali.github.io/timebox/?t=...&ai=...&goal=...` in 1 click. |

---

## Optional: Live Inline Countdown in Raycast Root Search

`timebox-status.sh` defaults to `compact` mode so it only runs when invoked. To display your remaining time and phase **inline** directly inside Raycast's root search bar, open `clients/raycast/timebox-status.sh` and change:

```bash
# @raycast.mode compact
```

to:

```bash
# @raycast.mode inline
# @raycast.refreshTime 1m
```

## Prerequisites

- **Raycast** on macOS
- **Node.js 18+** (for `timebox-start.sh` and `timebox-status.sh`; `timebox-launch-web.sh` has zero runtime dependencies)
