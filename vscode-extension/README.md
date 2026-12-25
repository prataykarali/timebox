# Timebox — VS Code & Cursor Status-Bar Extension

A lightweight, zero-dependency status-bar countdown timer and 4-phase pacing companion for **VS Code** and **Cursor**.

Automatically stays in real-time bidirectional sync with **`~/.timebox/state.json`** — so sprints started from **Claude Code**, **Codex CLI**, **Gemini CLI**, **Cursor MCP**, **VS Code MCP**, or `npx timebox-mcp start` appear in your status bar immediately, and sprints started or wrapped up from your IDE update the shared state file instantly.

---

## Features

- **Live Status-Bar Countdown Timer:**
  - Idle 1-click button (`$(clock) Timebox`) when no sprint is active.
  - Real-time 1-second countdown with truncated sprint name/goal and 4-tier visual urgency:
    - **Calm (`<50%`)**: Normal status bar theme.
    - **Warm (`50%–74%`)**: Subtle warning foreground accent.
    - **Urgent (`75%–99%`)**: Amber/warning status bar background (`Wrap-Up`).
    - **Hard Stop (`100%`)**: Red/error status bar background (`Hard Stop`).
- **Real-Time `~/.timebox/state.json` Sync:**
  - 100% schema-compatible with `timebox-mcp` (`cli/`).
  - Watches `~/.timebox/` via `fs.watch` (surviving atomic temp-file + rename writes) and preserves all scheduled `checkins`.
- **Command Palette & Quick Actions (`Cmd/Ctrl+Shift+P`):**
  - `Timebox: Start Sprint` — Quick-pick presets (`15m Quick Fix`, `25m Deep Work`, `45m Feature Build`, `60m Architecture`, or `Custom…`) + title & optional goal.
  - `Timebox: Show Status / Check-In` — View current phase, progress bar, elapsed/remaining time, and quick action buttons.
  - `Timebox: Wrap Up / Hard Stop` — Marks the sprint complete in `~/.timebox/state.json` and shows a summary notification with **Copy Recap** (3-bullet Done / Open / Next template).
  - `Timebox: Cancel / Reset Sprint` — Discards the active sprint and returns the status bar to idle.
- **Configurable Phase Notifications:**
  - Subtle alerts when crossing **50%**, **75%**, and **100% Hard Stop** (toggle via `timebox.showPhaseNotifications`).

---

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| `timebox.showPhaseNotifications` | `true` | Show notifications when crossing 50%, 75%, and 100% Hard Stop. |
| `timebox.statusBarAlignment` | `"right"` | Place the Timebox item on the `"left"` or `"right"` side of the status bar. |
| `timebox.maxLabelLength` | `28` | Max characters shown for the sprint title in the status bar (`8`–`80`). |
| `timebox.stateFilePath` | `""` | Optional custom path to `state.json` (defaults to `TIMEBOX_STATE_FILE` or `~/.timebox/state.json`). |

---

## Build, Test & Package (VSIX)

```bash
cd vscode-extension

# Install dev dependencies
npm install

# Typecheck & compile to dist/
npm run typecheck
npm run compile

# Run unit tests
npm test

# Package a .vsix installer (zero runtime dependencies)
npx @vscode/vsce package --no-dependencies
```

### Install Locally in VS Code or Cursor

After packaging (`timebox-status-bar-0.1.0.vsix`):

```bash
# VS Code
code --install-extension timebox-status-bar-0.1.0.vsix

# Cursor
cursor --install-extension timebox-status-bar-0.1.0.vsix
```

Or open **Extensions (`Cmd/Ctrl+Shift+X`) → `...` → Install from VSIX…** in either VS Code or Cursor.

---

## Using Alongside `timebox-mcp` (CLI / MCP)

Because both `timebox-mcp` and this extension read/write `~/.timebox/state.json` using atomic writes:

1. Start a sprint in your terminal or AI agent:
   ```bash
   npx -y timebox-mcp start 25 "Ship auth refactor" --goal "All tests green"
   ```
2. Watch the countdown appear automatically in your VS Code / Cursor status bar.
3. Click the status bar item at any time to check in, copy your 3-bullet recap, or trigger **Wrap Up / Hard Stop**.
