# Timebox — VS Code & Cursor Status-Bar Extension

[![VS Code Marketplace Version](https://img.shields.io/visual-studio-marketplace/v/prataykarali.timebox-status-bar?color=007ACC&logo=visualstudiocode&logoColor=white)](https://marketplace.visualstudio.com/items?itemName=prataykarali.timebox-status-bar)
[![VS Code Marketplace Installs](https://img.shields.io/visual-studio-marketplace/i/prataykarali.timebox-status-bar?color=10B981&logo=visualstudiocode&logoColor=white)](https://marketplace.visualstudio.com/items?itemName=prataykarali.timebox-status-bar)
[![Install from VS Code Marketplace](https://img.shields.io/badge/Install%20from-VS%20Code%20Marketplace-0066B8?logo=visualstudiocode&logoColor=white)](https://marketplace.visualstudio.com/items?itemName=prataykarali.timebox-status-bar)

A lightweight, zero-dependency status-bar countdown timer and 4-phase pacing companion for **VS Code** and **Cursor**.

Automatically stays in real-time bidirectional sync with **`~/.timebox/state.json`** — so sprints started from **Claude Code**, **Codex CLI**, **Gemini CLI**, **Cursor MCP**, **VS Code MCP**, or `npx timebox-mcp start` appear in your status bar immediately, and sprints started or wrapped up from your IDE update the shared state file instantly.

---

## Features

- **Live Status-Bar Countdown Timer:**
  - Idle 1-click button (`$(clock) Timebox`) when no sprint is active.
  - Real-time 1-second countdown with truncated sprint name/goal, Timebox 2.0 4-phase pacing (`0–15% Roadmap`, `15–70% Focus`, `70–90% Wrap-Up`, `90–100% Finalization`, `100% Hard Stop`), and 4-tier visual urgency:
    - **Calm (`<70%`)**: Normal status bar theme (`0–15% Roadmap` & `15–70% Focus`).
    - **Warm (`70%–89%`)**: Subtle warning foreground accent (`70–90% Wrap-Up`).
    - **Urgent (`90%–99%`)**: Amber/warning status bar background (`90–100% Finalization`).
    - **Hard Stop (`100%`)**: Red/error status bar background (`100% Hard Stop`).
- **Real-Time `~/.timebox/state.json` Sync:**
  - 100% schema-compatible with `timebox-mcp` (`cli/`).
  - Watches `~/.timebox/` via `fs.watch` (surviving atomic temp-file + rename writes) and preserves all scheduled `checkins`.
- **Command Palette & Quick Actions (`Cmd/Ctrl+Shift+P`):**
  - `Timebox: Start Sprint` — Quick-pick presets (`15m Quick Fix`, `25m Deep Work`, `45m Feature Build`, `60m Architecture`, or `Custom…`) + title & optional goal.
  - `Timebox: Show Status / Check-In` — View current phase, progress bar, elapsed/remaining time, and quick action buttons.
  - `Timebox: Wrap Up / Hard Stop` — Marks the sprint complete in `~/.timebox/state.json` and shows a summary notification with **Copy Recap** (3-bullet Done / Open / Next template).
  - `Timebox: Cancel / Reset Sprint` — Discards the active sprint and returns the status bar to idle.
- **Configurable Phase Notifications:**
  - Subtle alerts when crossing **70% Wrap-Up**, **90% Finalization**, and **100% Hard Stop** (toggle via `timebox.showPhaseNotifications`).

---

## Install from VS Code Marketplace (Recommended · 1-Click)

Install directly from the **[Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=prataykarali.timebox-status-bar)** (`prataykarali.timebox-status-bar`):

- **1-Click Marketplace Listing:** [Install Timebox Status Bar in VS Code](https://marketplace.visualstudio.com/items?itemName=prataykarali.timebox-status-bar) *(URI: `vscode:extension/prataykarali.timebox-status-bar`)*
- **Quick Open (`Cmd/Ctrl+P`):** `ext install prataykarali.timebox-status-bar`
- **CLI:**
  ```bash
  code --install-extension prataykarali.timebox-status-bar
  ```

### Install Pre-Built VSIX (Cursor / Offline Fallback)

For **Cursor** or offline environments, download the latest pre-packaged `.vsix` directly from GitHub Releases:

- **Direct Download:** [`timebox-status-bar.vsix`](https://github.com/prataykarali/timebox/releases/latest/download/timebox-status-bar.vsix)

Then install in Cursor or VS Code:

```bash
# Cursor
cursor --install-extension timebox-status-bar.vsix

# VS Code (offline)
code --install-extension timebox-status-bar.vsix
```

Or open **Extensions (`Cmd/Ctrl+Shift+X`) → `...` → Install from VSIX…** and select `timebox-status-bar.vsix`.

---

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| `timebox.showPhaseNotifications` | `true` | Show notifications when crossing 70% Wrap-Up, 90% Finalization, and 100% Hard Stop. |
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
