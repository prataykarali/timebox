# 🚀 Timebox High-Star Awesome-List & Directory Expansion Pack

Nine additional high-signal Awesome lists and AI/MCP/developer directories to expand Timebox's organic reach beyond the 4 core lists in [`marketing/DISTRIBUTION.md`](./DISTRIBUTION.md) (`awesome-mcp-servers`, `awesome-chatgpt`, `awesome-ai-agents`, and `awesome-cloudflare`).

> **Repository:** `https://github.com/prataykarali/timebox`
> **Live 15s Simulator & 1-Click Launcher:** `https://prataykarali.github.io/timebox/`
> **npm CLI (`npx timebox-mcp`):** `https://www.npmjs.com/package/timebox-mcp`
> **License:** MIT

---

## 1. `awesome-claude-code`

- **Repository:** `hesreallyhim/awesome-claude-code`
- **Canonical URL:** `https://github.com/hesreallyhim/awesome-claude-code`
- **Best-Fit Section:** `MCP Servers` or `Workflows & Productivity`
- **Why Timebox Fits:** Claude Code users frequently lose track of wall-clock time during long autonomous or interactive coding sessions. Timebox adds a 1-command local STDIO MCP server (`claude mcp add timebox -- npx -y timebox-mcp`) with 15 deterministic tools, 4-phase sprint pacing (`0–15% / 15–70% / 70–90% / 90–100%`), hard-stop recaps, and cross-session resume tokens backed by `~/.timebox/state.json`.

### Formatted Markdown Entry
```markdown
- [Timebox](https://github.com/prataykarali/timebox) - MIT open-source AI sprint timer & local STDIO MCP server (`claude mcp add timebox -- npx -y timebox-mcp`) that gives Claude Code real wall-clock awareness, 4-phase pacing (`0–15 / 15–70 / 70–90 / 90–100%`), `00:00` hard stops, and background Timebox Relay alerts.
```

### PR Title
```text
Add Timebox — local wall-clock sprint timer & 4-phase pacing MCP server for Claude Code
```

### PR Description
```markdown
## Summary
Adds **[Timebox](https://github.com/prataykarali/timebox)** (MIT) to the list.

### Why it fits `awesome-claude-code`
- 1-line install for Claude Code: `claude mcp add timebox -- npx -y timebox-mcp` (zero cloud account required, local `~/.timebox/state.json`).
- Exposes 15 deterministic MCP tools for wall-clock sprint budgets, 4-phase pacing, `[Timebox: EXPIRED]` hard-stop recaps, Cross-Chat Resume tokens (`tb_res_<random>`), and optional Cloudflare Durable Objects Relay check-ins.
- Includes a live 15-second interactive simulator at https://prataykarali.github.io/timebox/#speedrun-simulator.
```

---

## 2. `awesome-cursorrules`

- **Repository:** `PatrickJS/awesome-cursorrules`
- **Canonical URL:** `https://github.com/PatrickJS/awesome-cursorrules`
- **Best-Fit Section:** `Workflow & Productivity` or `MCP & Tooling`
- **Why Timebox Fits:** Cursor developers rely on `.cursorrules` and MCP servers to keep AI coding sprints focused and prevent endless refactors. Timebox provides a 1-click Cursor MCP deep link, a native VS Code/Cursor status-bar countdown extension (`timebox-status-bar.vsix`), and a strict 4-phase pacing protocol that parks tangents automatically.

### Formatted Markdown Entry
```markdown
- [Timebox](https://github.com/prataykarali/timebox) - Open-source Cursor MCP server (`npx -y timebox-mcp`) + native status-bar timer (`.vsix`) that enforces 4-phase AI sprint pacing (`Roadmap → Focus → Wrap-Up → 00:00 Hard Stop`) to prevent scope creep and AI rambling.
```

### PR Title
```text
Add Timebox — 4-phase AI sprint pacing MCP server & status-bar timer for Cursor
```

### PR Description
```markdown
## Summary
Adds **[Timebox](https://github.com/prataykarali/timebox)** (MIT), an open-source timebox pacing protocol, local MCP server, and Cursor status-bar extension.

### Highlights for Cursor Users
- **1-Click Cursor MCP Install:** Runs locally via `npx -y timebox-mcp` with zero cloud setup.
- **Native Status-Bar Timer:** `timebox-status-bar.vsix` displays a live countdown pill synced with local MCP sessions in `~/.timebox/state.json`.
- **4-Phase Anti-Drift Protocol:** Locks scope in `0–15% Roadmap`, parks tangents in `15–70% Focus`, wraps up in `70–90%`, and outputs a Done/Open/Next recap at `00:00`.
```

---

## 3. `awesome-vscode`

- **Repository:** `viatsko/awesome-vscode`
- **Canonical URL:** `https://github.com/viatsko/awesome-vscode`
- **Best-Fit Section:** `Productivity` or `AI & Copilot Tools`
- **Why Timebox Fits:** Timebox ships a lightweight, MIT-licensed VS Code status-bar extension (`timebox-status-bar.vsix`) that pairs with local MCP (`npx timebox-mcp`) so developers can run focused AI coding sprints right from the VS Code status bar without leaving their editor.

### Formatted Markdown Entry
```markdown
- [Timebox](https://github.com/prataykarali/timebox) - Live VS Code status-bar AI sprint timer (`.vsix`) + local MCP server (`npx timebox-mcp`) with 4-phase pacing, `00:00` hard-stop alerts, and shareable `TIMEBOXED` Sprint Receipts.
```

### PR Title
```text
Add Timebox — VS Code status-bar AI sprint timer & local MCP server
```

### PR Description
```markdown
## Summary
Adds **[Timebox](https://github.com/prataykarali/timebox)** (MIT) under Productivity / AI Tools.

### Why it fits `awesome-vscode`
- Ships a native VS Code status-bar extension (`timebox-status-bar.vsix`) with live countdown, phase color indicators, and hard-stop commands.
- Syncs directly with the local STDIO MCP server (`npx -y timebox-mcp`) over `~/.timebox/state.json` — 100% local-first with zero telemetry.
- Interactive demo & docs: https://prataykarali.github.io/timebox/
```

---

## 4. `Awesome-WebExtensions`

- **Repository:** `fregante/Awesome-WebExtensions`
- **Canonical URL:** `https://github.com/fregante/Awesome-WebExtensions`
- **Best-Fit Section:** `Productivity` or `AI & Writing` (or `Extensions` showcase)
- **Why Timebox Fits:** Timebox's Chrome/Edge/Brave Manifest V3 extension demonstrates clean modern WebExtension architecture — a Shadow DOM floating countdown pill, Side Panel Control Center, `chrome.alarms` background check-ins, Auto-Send `[Timebox: EXPIRED]` composer injection on ChatGPT/Claude/Gemini, and zero-dependency Canvas PNG receipt export.

### Formatted Markdown Entry
```markdown
- [Timebox](https://github.com/prataykarali/timebox) - Open-source Manifest V3 Chrome/Edge/Brave Side Panel & Shadow DOM extension that adds a real wall-clock 4-phase sprint timer, Auto-Send `00:00` hard stop, and PNG Sprint Receipt generator to ChatGPT, Claude, and Gemini.
```

### PR Title
```text
Add Timebox — Manifest V3 Side Panel AI sprint timer for ChatGPT, Claude & Gemini
```

### PR Description
```markdown
## Summary
Adds **[Timebox](https://github.com/prataykarali/timebox)** (MIT), an open-source Manifest V3 WebExtension for Chrome, Edge, and Brave.

### Technical Highlights
- Uses MV3 Side Panel API + isolated Shadow DOM overlay + `chrome.alarms` for local background check-ins.
- Auto-sends `[Timebox: EXPIRED]` at `00:00` across ChatGPT, Claude, and Gemini to stop AI rambling and generate a 3-bullet recap + 1-tap "Continue in New Chat" handoff.
- 100% local-first, zero third-party telemetry, full Vitest test suite (`extension/`).
```

---

## 5. `awesome-productivity`

- **Repository:** `jyguyomarch/awesome-productivity`
- **Canonical URL:** `https://github.com/jyguyomarch/awesome-productivity`
- **Best-Fit Section:** `Time Management` or `Pomodoro & Focus`
- **Why Timebox Fits:** Traditional Pomodoro timers only beep on your desk while AI chats keep generating 1,500-word essays. Timebox is an active AI timeboxing system with 4-phase pacing, shareable 1-click timer URLs (`?t=15&ai=chatgpt&goal=Ship+MVP`), daily presets (20m Tutor, 45m Deep Work, 15m Mock Interview), and mobile push check-ins.

### Formatted Markdown Entry
```markdown
- [Timebox](https://github.com/prataykarali/timebox) - Free, MIT open-source active AI sprint timer for ChatGPT, Claude, Gemini, Cursor, and VS Code with 4-phase pacing (`0–15 / 15–70 / 70–90 / 90–100%`), `00:00` hard stops, shareable 1-click sprint links, and downloadable `TIMEBOXED` Sprint Receipts.
```

### PR Title
```text
Add Timebox — active 4-phase AI sprint timer & hard-stop tool
```

### PR Description
```markdown
## Summary
Adds **[Timebox](https://github.com/prataykarali/timebox)** (MIT) to Time Management / Focus tools.

### Why it fits `awesome-productivity`
- Upgrades passive Pomodoro timers into active deadline-aware AI sprints across web chats, IDEs, and mobile.
- Supports zero-install 1-click shareable timer links (e.g. `https://prataykarali.github.io/timebox/?t=25&ai=claude&goal=Deep+Work`) plus Chrome/Edge and VS Code/Cursor extensions.
- Live 15-second side-by-side simulator: https://prataykarali.github.io/timebox/#speedrun-simulator
```

---

## 6. `awesome-ai-tools`

- **Repository:** `mahseema/awesome-ai-tools`
- **Canonical URL:** `https://github.com/mahseema/awesome-ai-tools`
- **Best-Fit Section:** `Productivity` or `Developer Tools`
- **Why Timebox Fits:** `awesome-ai-tools` highlights practical, free-to-try tools that immediately improve everyday AI workflows. Timebox requires zero install to try (1-click launcher + 15-second live simulator), works across all major LLMs (ChatGPT, Claude, Gemini, Cursor, VS Code), and is 100% MIT open source.

### Formatted Markdown Entry
```markdown
- [Timebox](https://prataykarali.github.io/timebox/) ([GitHub](https://github.com/prataykarali/timebox)) - Free, open-source AI sprint timer that stops ChatGPT, Claude, Gemini, Cursor, and VS Code from rambling with 4-phase pacing, Auto-Send `00:00` hard stops, and background Relay alarms.
```

### PR Title
```text
Add Timebox — free open-source AI sprint timer with 00:00 hard stop
```

### PR Description
```markdown
## Summary
Adds **[Timebox](https://prataykarali.github.io/timebox/)** ([MIT repo](https://github.com/prataykarali/timebox)) to the Productivity section.

### Highlights
- **Zero-Install Web Launcher & 15s Live Simulator:** Try immediately in ChatGPT, Claude, or Gemini via shareable 1-click sprint URLs (`?t=15&ai=chatgpt&goal=Ship+MVP`).
- **Multi-Surface:** Chrome/Edge Side Panel extension, VS Code/Cursor status-bar `.vsix`, `npx timebox-mcp` CLI, and free-tier Cloudflare Durable Objects Relay.
- **100% Free & MIT Open Source.**
```

---

## 7. Official MCP Servers Directory (`modelcontextprotocol/servers`)

- **Repository:** `modelcontextprotocol/servers`
- **Canonical URL:** `https://github.com/modelcontextprotocol/servers`
- **Best-Fit Section:** `Community Servers` (alphabetical under `T`)
- **Why Timebox Fits:** The official Model Context Protocol repository is the canonical discovery hub for production-grade MCP servers. Timebox ships both a zero-config local STDIO server (`npx -y timebox-mcp`) and a Streamable HTTP server (`/mcp` on Cloudflare Workers + Durable Objects), with 15 strictly typed tools, `server.json` registry metadata, and comprehensive unit tests.

### Formatted Markdown Entry
```markdown
- **[Timebox](https://github.com/prataykarali/timebox)** - Real wall-clock sprint timer, 4-phase AI pacing (`0–15 / 15–70 / 70–90 / 90–100%`), Cross-Chat Resume tokens, and Cloudflare Durable Objects background Relay alarms (15 tools; local STDIO via `npx timebox-mcp` + Streamable HTTP `/mcp`).
```

### PR Title
```text
Add Timebox community MCP server (wall-clock sprint pacing & Durable Objects Relay)
```

### PR Description
```markdown
## Summary
Adds **[Timebox](https://github.com/prataykarali/timebox)** (MIT) to the Community Servers list.

### Server Details
- **Transports:** Local STDIO (`npx -y timebox-mcp`, persisted in `~/.timebox/state.json`) and Streamable HTTP (`/mcp` on Cloudflare Workers + Durable Objects).
- **Tools (15):** 9 core timebox & session tools (`get_time`, `start_timebox`, `check_timebox`, `update_timebox`, `finish_timebox`, `create_resume_snapshot`, `resume_timebox`, `schedule_checkin`, `cancel_checkin`) + 6 Timebox Relay tools (`schedule_alarm`, `dispatch_ai_message`, `get_dispatch_status`, `cancel_dispatch`, `register_ai_provider`, `get_resume_context`).
- **Registry & Verification:** Includes `server.json`, `smithery.yaml`, `glama.json`, full Vitest suites, and live demo at https://prataykarali.github.io/timebox/.
```

---

## 8. `awesome-generative-ai`

- **Repository:** `steven2358/awesome-generative-ai`
- **Canonical URL:** `https://github.com/steven2358/awesome-generative-ai`
- **Best-Fit Section:** `Productivity & Assistants` or `Developer Tools / Agents`
- **Why Timebox Fits:** As one of the highest-star curated generative AI repositories on GitHub, `awesome-generative-ai` spotlights foundational open-source workflow tools that solve universal LLM limitations. Giving stateless LLMs a deterministic wall clock, 4-phase pacing, and a `00:00` hard stop solves one of the most universal UX pain points in generative AI.

### Formatted Markdown Entry
```markdown
- [Timebox](https://github.com/prataykarali/timebox) - MIT open-source AI sprint timer and MCP server giving ChatGPT, Claude, Gemini, Cursor, and VS Code real wall-clock awareness, 4-phase pacing, Auto-Send `00:00` hard stops, and Cloudflare Durable Objects background alarms.
```

### PR Title
```text
Add Timebox — open-source wall-clock sprint timer & hard-stop protocol for LLMs
```

### PR Description
```markdown
## Summary
Adds **[Timebox](https://github.com/prataykarali/timebox)** (MIT) to Productivity & Developer Tools.

### Why it fits `awesome-generative-ai`
- Solves a universal LLM limitation (no wall-clock awareness / endless rambling) across ChatGPT, Claude, Gemini, Cursor, VS Code, Claude Code, Gemini CLI, and Codex CLI.
- Combines a 4-phase pacing protocol (`0–15% Roadmap`, `15–70% Focus`, `70–90% Wrap-Up`, `90–100% Finalization & Hard Stop`), local STDIO MCP (`npx timebox-mcp`), MV3 browser extension, and optional Cloudflare Durable Objects Relay.
- Try the zero-install 15-second live simulator: https://prataykarali.github.io/timebox/#speedrun-simulator
```

---

## 9. `raycast/script-commands`

- **Repository:** `raycast/script-commands`
- **Canonical URL:** `https://github.com/raycast/script-commands`
- **Best-Fit Section:** `commands/productivity/` (or `commands/developer-utils/`)
- **Why Timebox Fits:** `raycast/script-commands` is one of the highest-star macOS developer productivity repositories on GitHub. Timebox ships three zero-dependency Raycast Script Commands (`clients/raycast/timebox-start.sh`, `clients/raycast/timebox-status.sh`, and `clients/raycast/timebox-launch-web.sh`) with valid `@raycast.*` metadata headers that let developers start timed sprints synced to `~/.timebox/state.json`, check active 4-phase status, or 1-click launch ChatGPT/Claude/Gemini sprints straight from Raycast.

### Files to Submit
- `clients/raycast/timebox-start.sh` — Start a timed Timebox sprint (`duration`, `title`, optional `goal`) via `npx -y timebox-mcp start`
- `clients/raycast/timebox-status.sh` — Display active sprint remaining time & 4-phase pacing band (`compact` / optional `inline` mode) via `npx -y timebox-mcp status`
- `clients/raycast/timebox-launch-web.sh` — 1-click launch a Timebox 2.0 sprint in ChatGPT, Claude, or Gemini via `https://prataykarali.github.io/timebox/?t=...&ai=...&goal=...`

### PR Title
```text
Add Timebox script commands (start sprint, check status, launch web AI sprint)
```

### PR Description
```markdown
## Summary
Adds three zero-dependency **[Timebox](https://github.com/prataykarali/timebox)** (MIT) Raycast Script Commands under `commands/productivity/`:

- `timebox-start.sh` (`compact` mode): Starts a timed AI sprint (`duration` + `title` + optional `goal`) via `npx -y timebox-mcp start`, updating `~/.timebox/state.json` so the VS Code/Cursor status bar and local MCP clients stay in sync.
- `timebox-status.sh` (`compact` mode, supports `inline`): Displays the current active Timebox sprint remaining time and 4-phase pacing band (`0–15% Roadmap`, `15–70% Focus`, `70–90% Wrap-Up`, `90–100% Finalization`) via `npx -y timebox-mcp status`.
- `timebox-launch-web.sh` (`silent` mode): 1-click launches a Timebox 2.0 sprint in ChatGPT, Claude, or Gemini (`duration`, `client` dropdown, optional `goal`) using `https://prataykarali.github.io/timebox/?t=...&ai=...&goal=...`.

### Checklist
- [x] Valid `@raycast.*` metadata headers (`schemaVersion 1`, `title`, `mode`, `icon`, `packageName`, `description`, `author`, `authorURL`)
- [x] Executable (`chmod +x`) and verified with `bash -n`
- [x] Zero external runtime dependencies for web launcher; standard `npx` for local CLI sync
- [x] Open-source MIT license (`https://github.com/prataykarali/timebox`)
```

---

## 📋 Quick Submission Tracker

| # | Target List / Directory | Canonical URL | Status |
| --- | --- | --- | --- |
| 1 | `awesome-claude-code` | https://github.com/hesreallyhim/awesome-claude-code | [ ] |
| 2 | `awesome-cursorrules` | https://github.com/PatrickJS/awesome-cursorrules | [ ] |
| 3 | `awesome-vscode` | https://github.com/viatsko/awesome-vscode | [ ] |
| 4 | `Awesome-WebExtensions` | https://github.com/fregante/Awesome-WebExtensions | [ ] |
| 5 | `awesome-productivity` | https://github.com/jyguyomarch/awesome-productivity | [ ] |
| 6 | `awesome-ai-tools` | https://github.com/mahseema/awesome-ai-tools | [ ] |
| 7 | `modelcontextprotocol/servers` | https://github.com/modelcontextprotocol/servers | [ ] |
| 8 | `awesome-generative-ai` | https://github.com/steven2358/awesome-generative-ai | [ ] |
| 9 | `raycast/script-commands` | https://github.com/raycast/script-commands | [ ] |
