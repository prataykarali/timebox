<p align="center">
  <a href="https://prataykarali.github.io/timebox/">
    <img src="docs/assets/logo.svg" alt="Timebox — Real Clock, 4-Phase Pacing &amp; 00:00 Hard Stop for AI" width="360" />
  </a>
</p>

# ⏱️ Timebox 2.0 (v2.2)

**Stop AI from rambling past your deadline.** Timebox is a free, MIT open-source **AI sprint timer** — working as a **ChatGPT timer**, **Claude MCP timer**, **Gemini timebox extension**, **Cursor timer**, and **VS Code AI timer** with 4-phase pacing (`0–15 / 15–70 / 70–90 / 90–100%`), an Auto-Send `[Timebox: EXPIRED]` hard stop at `00:00`, `TIMEBOXED` Sprint Receipts, and **Cloudflare Durable Objects MCP** background alarms.

[![npm version](https://img.shields.io/npm/v/timebox-mcp?color=cb3837&logo=npm)](https://www.npmjs.com/package/timebox-mcp)
[![npm downloads](https://img.shields.io/npm/dm/timebox-mcp?color=10B981&logo=npm)](https://www.npmjs.com/package/timebox-mcp)
[![VS Code Marketplace Version](https://img.shields.io/visual-studio-marketplace/v/prataykarali.timebox-status-bar?color=007ACC&logo=visualstudiocode&logoColor=white)](https://marketplace.visualstudio.com/items?itemName=prataykarali.timebox-status-bar)
[![VS Code Marketplace Installs](https://img.shields.io/visual-studio-marketplace/i/prataykarali.timebox-status-bar?color=10B981&logo=visualstudiocode&logoColor=white)](https://marketplace.visualstudio.com/items?itemName=prataykarali.timebox-status-bar)
[![GitHub release](https://img.shields.io/github/v/release/prataykarali/timebox?color=6366F1&logo=github)](https://github.com/prataykarali/timebox/releases/latest)
[![CI](https://github.com/prataykarali/timebox/actions/workflows/ci.yml/badge.svg)](https://github.com/prataykarali/timebox/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![MCP Compatible](https://img.shields.io/badge/MCP-STDIO%20%2B%20Streamable%20HTTP-7C3AED)](./cli/src/mcp-stdio.ts)
[![Cloudflare Durable Objects](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20Durable%20Objects-F38020?logo=cloudflare&logoColor=white)](./server)
[![Glama MCP Server](https://glama.ai/mcp/servers/prataykarali/timebox/badge)](https://glama.ai/mcp/servers/prataykarali/timebox)

**[Live Playground & 1-Click Launcher](https://prataykarali.github.io/timebox/)** · **[Download Skills ZIP (Upload to Any AI)](https://prataykarali.github.io/timebox/skills.html)** · **[Watch Demo (YouTube Shorts)](https://youtube.com/shorts/Qn66KlIYRPM)** · **[VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=prataykarali.timebox-status-bar)** *(fallback: [`timebox-status-bar.vsix`](https://github.com/prataykarali/timebox/releases/latest/download/timebox-status-bar.vsix))* · **[Chrome / Edge Extension (`timebox-extension.zip`)](https://github.com/prataykarali/timebox/releases/latest/download/timebox-extension.zip)** · **[Firefox Extension (`timebox-firefox.zip`)](https://github.com/prataykarali/timebox/releases/latest/download/timebox-firefox.zip)** · **[Daily Presets](./skills/presets/README.md)** · **[Mobile (Android & iOS)](./mobile/README.md)** · **[Changelog](./CHANGELOG.md)**

> ⭐ **If Timebox saves you from one 45-minute AI rabbit hole, [star this repo](https://github.com/prataykarali/timebox) to bookmark it and help others find it!**

### ⚡ Try Now in 1 Click (No Install) — or Install in Your IDE

[![Open in ChatGPT (25m Sprint)](https://img.shields.io/badge/Try%20Now-ChatGPT%20%2825m%29-10B981?style=for-the-badge&logo=openai&logoColor=white)](https://chatgpt.com/?q=Start%20a%2025-minute%20Timebox%20sprint%20with%20me.%20First%20ask%20me%20for%20my%20single%20goal%2C%20then%20follow%20this%20strict%204-phase%20protocol%20and%20prefix%20every%20reply%20with%20%5BTimebox%3A%20Xm%20left%20%7C%20Y%25%20%E2%80%94%20Phase%5D%3A%0A1.%200%E2%80%9315%25%20Roadmap%3A%20Lock%20one%20concrete%20goal%20and%202%E2%80%933%20deliverables%20for%20this%2025-minute%20sprint%2C%20then%20jump%20straight%20into%20Step%201.%0A2.%2015%E2%80%9370%25%20Focus%3A%20Deep%20execution%20in%20concise%2C%20scannable%20turns%20(%3C30s%20read)%20with%20brief%20progress%20check-ins%20and%20zero%20scope%20creep%20(park%20tangents).%0A3.%2070%E2%80%9390%25%20Wrap-Up%3A%20Flag%20remaining%20time%20explicitly%2C%20stop%20opening%20new%20threads%2C%20finalize%20deliverables%2C%20and%20cut%20low-priority%20items.%0A4.%2090%E2%80%93100%25%20Finalization%20%26%20Hard%20Stop%3A%20At%2000%3A00%20prefix%20with%20%5BTimebox%3A%20EXPIRED%5D%20and%20stop%20immediately.%20Deliver%20a%203-bullet%20Sprint%20Recap%20(Done%20%2F%20Open%20%2F%20Next)%20and%20a%20copy-paste%20%22Continue%20in%20New%20Chat%22%20handoff%20prompt.)
[![Open in Claude (25m Sprint)](https://img.shields.io/badge/Try%20Now-Claude%20%2825m%29-D97706?style=for-the-badge&logo=anthropic&logoColor=white)](https://claude.ai/new?q=Start%20a%2025-minute%20Timebox%20sprint%20with%20me.%20First%20ask%20me%20for%20my%20single%20goal%2C%20then%20follow%20this%20strict%204-phase%20protocol%20and%20prefix%20every%20reply%20with%20%5BTimebox%3A%20Xm%20left%20%7C%20Y%25%20%E2%80%94%20Phase%5D%3A%0A1.%200%E2%80%9315%25%20Roadmap%3A%20Lock%20one%20concrete%20goal%20and%202%E2%80%933%20deliverables%20for%20this%2025-minute%20sprint%2C%20then%20jump%20straight%20into%20Step%201.%0A2.%2015%E2%80%9370%25%20Focus%3A%20Deep%20execution%20in%20concise%2C%20scannable%20turns%20(%3C30s%20read)%20with%20brief%20progress%20check-ins%20and%20zero%20scope%20creep%20(park%20tangents).%0A3.%2070%E2%80%9390%25%20Wrap-Up%3A%20Flag%20remaining%20time%20explicitly%2C%20stop%20opening%20new%20threads%2C%20finalize%20deliverables%2C%20and%20cut%20low-priority%20items.%0A4.%2090%E2%80%93100%25%20Finalization%20%26%20Hard%20Stop%3A%20At%2000%3A00%20prefix%20with%20%5BTimebox%3A%20EXPIRED%5D%20and%20stop%20immediately.%20Deliver%20a%203-bullet%20Sprint%20Recap%20(Done%20%2F%20Open%20%2F%20Next)%20and%20a%20copy-paste%20%22Continue%20in%20New%20Chat%22%20handoff%20prompt.)
[![Open in Gemini (25m Sprint)](https://img.shields.io/badge/Try%20Now-Gemini%20%2825m%29-0284C7?style=for-the-badge&logo=google&logoColor=white)](https://gemini.google.com/app?q=Start%20a%2025-minute%20Timebox%20sprint%20with%20me.%20First%20ask%20me%20for%20my%20single%20goal%2C%20then%20follow%20this%20strict%204-phase%20protocol%20and%20prefix%20every%20reply%20with%20%5BTimebox%3A%20Xm%20left%20%7C%20Y%25%20%E2%80%94%20Phase%5D%3A%0A1.%200%E2%80%9315%25%20Roadmap%3A%20Lock%20one%20concrete%20goal%20and%202%E2%80%933%20deliverables%20for%20this%2025-minute%20sprint%2C%20then%20jump%20straight%20into%20Step%201.%0A2.%2015%E2%80%9370%25%20Focus%3A%20Deep%20execution%20in%20concise%2C%20scannable%20turns%20(%3C30s%20read)%20with%20brief%20progress%20check-ins%20and%20zero%20scope%20creep%20(park%20tangents).%0A3.%2070%E2%80%9390%25%20Wrap-Up%3A%20Flag%20remaining%20time%20explicitly%2C%20stop%20opening%20new%20threads%2C%20finalize%20deliverables%2C%20and%20cut%20low-priority%20items.%0A4.%2090%E2%80%93100%25%20Finalization%20%26%20Hard%20Stop%3A%20At%2000%3A00%20prefix%20with%20%5BTimebox%3A%20EXPIRED%5D%20and%20stop%20immediately.%20Deliver%20a%203-bullet%20Sprint%20Recap%20(Done%20%2F%20Open%20%2F%20Next)%20and%20a%20copy-paste%20%22Continue%20in%20New%20Chat%22%20handoff%20prompt.)
[![Install in Cursor](https://img.shields.io/badge/Install%20in-Cursor-000000?style=for-the-badge&logo=cursor&logoColor=white)](cursor://anysphere.cursor-deeplink/mcp/install?name=timebox&config=eyJjb21tYW5kIjoibnB4IiwiYXJncyI6WyIteSIsInRpbWVib3gtbWNwIl19)
[![Install in VS Code](https://img.shields.io/badge/Install%20in-VS%20Code%20MCP-007ACC?style=for-the-badge&logo=visualstudiocode&logoColor=white)](https://insiders.vscode.dev/redirect/mcp/install?name=timebox&config=%7B%22command%22%3A%22npx%22%2C%22args%22%3A%5B%22-y%22%2C%22timebox-mcp%22%5D%7D)
[![VS Code Marketplace](https://img.shields.io/badge/VS%20Code-Marketplace%20Extension-0066B8?style=for-the-badge&logo=visualstudiocode&logoColor=white)](https://marketplace.visualstudio.com/items?itemName=prataykarali.timebox-status-bar)
[![Watch Demo on YouTube Shorts](https://img.shields.io/badge/Watch%20Demo-YouTube%20Shorts-FF0000?style=for-the-badge&logo=youtube&logoColor=white)](https://youtube.com/shorts/Qn66KlIYRPM)

![Timebox Demo — 4-Phase Real-Clock Pacing, 00:00 Hard Stop & Shareable TIMEBOXED Sprint Receipt](docs/assets/timebox-demo.gif)

![Before vs After — Vanilla AI rambling at 45:12 vs Timebox 2.0 Auto-Send 00:00 Hard Stop & TIMEBOXED Sprint Receipt](docs/assets/before-after.png)

> 🎬 **Watch the Live Demo (YouTube Shorts):** **[See Timebox in action in under 60 seconds →](https://youtube.com/shorts/Qn66KlIYRPM)**
>
> ⚡ **See it in 15 seconds (zero install):** Try the **[Live 15-Second Vanilla AI vs. Timebox 2.0 Simulator](https://prataykarali.github.io/timebox/#speedrun-simulator)** with live 4-phase pacing, `00:00` Auto-Send, Relay alert toast, and downloadable `TIMEBOXED` Sprint Receipt PNGs.
>
> 🔗 **Shareable 1-Click Sprint Links:** Pre-fill any duration, AI client, and goal via URL params — e.g. **[15m ChatGPT "Ship MVP" Sprint](https://prataykarali.github.io/timebox/?t=15&ai=chatgpt&goal=Ship+MVP)** — or build and copy one from **[Quick Launch](https://prataykarali.github.io/timebox/#quick-launch)**.
>
> 🏷️ **Embed a Timebox Sprint Badge in Your README or Blog:** Add a 1-click shields.io sprint button to interview prep repos, study guides, or coding bootcamps using the **[Badge Generator](https://prataykarali.github.io/timebox/#quick-launch-embed)**:
> ```markdown
> [![Start 25m ChatGPT Timebox Sprint](https://img.shields.io/badge/Timebox-25m%20ChatGPT%20Sprint-10B981?style=for-the-badge)](https://prataykarali.github.io/timebox/?t=25&ai=chatgpt)
> ```

---

## 🖼️ See Timebox In Action (Real Workflows)

### 1. Web AI Hard Stop & Chrome / Edge Side Panel ([ChatGPT Timer Guide](https://prataykarali.github.io/timebox/chatgpt-timer.html))
ChatGPT, Claude, or Gemini paired with the Timebox MV3 Side Panel showing the 4-phase progress bar (`0–15% Roadmap`, `15–70% Focus`, `70–90% Wrap-Up`, `90–100% Finalization`) and `[Timebox: EXPIRED]` Auto-Send Hard Stop firing at `00:00`.

![Web AI Hard Stop and Chrome Side Panel showing 4-phase progress bar and Auto-Send at 00:00](docs/assets/use-case-web-hardstop.svg)

### 2. Timebox Relay Background Alarms ([Gemini & Relay Guide](https://prataykarali.github.io/timebox/gemini-timebox.html))
Even when your laptop or browser is closed, Cloudflare Durable Objects (`TimeboxAlarmDO`) fire `timebox.session.expired` on schedule and push a Telegram / ntfy alert with a 1-tap `resume_link`, backed by native Android `AlarmManager`.

![Timebox Relay Background Alarm from closed laptop to Cloudflare Durable Object TimeboxAlarmDO to Telegram, ntfy, and Android AlarmManager](docs/assets/use-case-relay-alarm.svg)

### 3. VS Code / Cursor Status Bar & `TIMEBOXED` Sprint Receipt ([Claude MCP & IDE Guide](https://prataykarali.github.io/timebox/claude-mcp-timer.html))
Live IDE status-bar countdown (`⏱ 12:40 · Focus`) synced via `~/.timebox/state.json` with `npx -y timebox-mcp` alongside a privacy-safe, shareable `TIMEBOXED` Sprint Receipt card.

![VS Code and Cursor editor with Timebox status bar showing 12:40 Focus paired with the shareable TIMEBOXED Sprint Receipt card](docs/assets/use-case-vscode-receipt.svg)

---

## Why Timebox?

LLMs have **no sense of time**. Ask for a 20-minute brainstorm and they will happily write 2,000-word essays for an hour, drift into tangents, and never wrap up.

**Timebox** fixes this across **every surface** you use — start 100% locally in 10 seconds, or deploy to Cloudflare's free tier for phone push check-ins:

1. **Zero-Config Local CLI & STDIO MCP Server (`cli/`)** — Run `npx timebox-mcp` with **no cloud deployment**. Auto-configure **Claude Desktop, Cursor, Windsurf, VS Code, Cline / Roo Code, Zed, Claude Code, Gemini CLI, or Codex CLI** via `npx timebox-mcp init`, or run quick terminal commands (`start`, `status`, `checkin`) sharing local `~/.timebox/state.json` persistence and desktop/terminal alerts.
2. **Chrome / Edge / Brave & Firefox Extension (`extension/`)** — A draggable floating **4-phase countdown pill** on **ChatGPT**, **Claude**, and **Gemini** (Shadow DOM) with 1-click **"Wrap Up & New Chat"**, Side Panel / Firefox Sidebar Control Center, and local `alarms` check-ins (`timebox-extension.zip` for Chromium, `timebox-firefox.zip` for Firefox / Zen Browser / LibreWolf).
3. **1-Click AI Client Configs & Raycast Scripts (`clients/`)** — Drop-in MCP config templates, 1-liners, and **Raycast Script Commands** for **Claude Desktop**, **Cursor**, **Windsurf**, **VS Code**, **Cline / Roo Code**, **Zed**, **Claude Code**, **Gemini CLI**, **Codex CLI**, and **Raycast**.
4. **Downloadable Skill Pack & ZIPs (`skills/` + [Download Skills ZIP Page](https://prataykarali.github.io/timebox/skills.html))** — 1-click `.zip` bundles (`timebox-all-skills.zip`, `timebox-skills.zip`, `timebox-yt-growth-skill.zip`) with Core Timer pacing, **$0 AI Self-Restart** (`skills/timebox-self-restart/SKILL.md`), and **Free YouTube & Social Growth** (`skills/yt-growth/SKILL.md`) ready to upload to **ChatGPT**, **Claude**, **Gemini**, **Cursor**, **Cline**, or **Zed**.
5. **Free Cloudflare Worker (`server/`)** — Zero-dependency TypeScript Worker exposing **MCP Streamable HTTP** (`/mcp`) + **OpenAPI 3.1 REST** (`/openapi.json`) + **Cron & KV** proactive check-ins to **Telegram, Discord, ntfy, or webhooks** with a **1-tap deep link** back into chat.
6. **Mobile Support (`mobile/`)** — 2-minute **iOS (Apple Shortcuts + ntfy / Telegram)** and **Android (ntfy + ready-to-import HTTP Shortcuts)** setup for proactive phone check-ins that open **ChatGPT**, **Claude**, or **Gemini** in 1 tap.

### Why Timebox? (vs. Passive Pomodoro Timers, Vanilla AI & Paid Companions)

| Capability | ⏱️ **Timebox 2.0 (MIT)** | Passive Pomodoro Timers | Vanilla ChatGPT / Claude / Gemini | Paid AI Companions *(Dot, Limitless, etc.)* |
| --- | --- | --- | --- | --- |
| **Active AI Hard Stop (`00:00`)** | ✅ Auto-sends `[Timebox: EXPIRED]` at `00:00` + 3-bullet Done/Open/Next recap & `TIMEBOXED` Sprint Receipt | ❌ Passive beep only — AI has zero clock awareness and keeps rambling | ❌ No clock; rambles indefinitely into tangents | ⚠️ Soft reminders only; rarely enforces hard-stop chat cutoffs |
| **4-Phase Sprint Pacing** | ✅ Deterministic `0–15%` Roadmap → `15–70%` Focus → `70–90%` Wrap-Up → `90–100%` Finalization & Hard Stop | ❌ Flat countdown; no scope lock or wrap-up transition | ❌ Unstructured chat; drifts off goal | ❌ Open-ended companion chat without sprint phasing |
| **Background Alarms & Relay** | ✅ **Cloudflare Durable Objects (`TimeboxAlarmDO`)** + Android `AlarmManager` + Telegram/Discord/ntfy 1-tap `resume_link` | ⚠️ Local alarm only; no AI session handoff or context | ❌ Passive; never pings you back into a session | ✅ Push check-ins, but locked inside a proprietary app |
| **IDE & MCP Ecosystem** | ✅ Local STDIO MCP (`npx timebox-mcp`, 15 tools) + Streamable HTTP (`/mcp`) + VS Code / Cursor status bar (`.vsix`) | ❌ No MCP tools; disconnected from coding agents | ⚠️ Client-dependent; no built-in timebox MCP tools | ❌ Closed proprietary ecosystems |
| **Privacy & Cost** | ✅ **$0** MIT Open Source — 100% local (`~/.timebox/state.json`) or self-hosted Cloudflare Free Tier | ⚠️ Free–$8/mo, cannot control AI behavior | 💲 Free–$20+/mo *(still no clock or hard stop)* | 💲 $12–$30+/mo + vendor-hosted cloud memory |

---

## 🚀 Timebox 2.0: Timebox Relay (Real Alarms + Safe AI Dispatch)

**Timebox Relay** upgrades Timebox from passive timers into a real-time, server-backed alarm and AI dispatch engine built on **Cloudflare Durable Objects (`TimeboxAlarmDO`)** and exposed uniformly across **Worker MCP (`/mcp`)**, **OpenAPI 3.1 REST (`/openapi.json`)**, and **Local STDIO MCP (`npx timebox-mcp`)**.

### Two Strictly Separated Delivery Levels

| Level | Delivery Mode | How It Works | Requires API Key? |
| --- | --- | --- | --- |
| **Level 2 (Default, Safe)** | `resume_link` | Durable Object fires `timebox.session.expired` independently of browser/chat state and sends a Telegram / Discord / ntfy / webhook alert with a 1-tap `resume_link` backed by an opaque, TTL-expiring `tb_res_<random>` token (`get_resume_context`). | **No** |
| **Level 3 (Explicit Opt-In)** | `api_dispatch` | Dispatches directly to official server-side APIs — **OpenAI Responses API** (`/v1/responses`), **Anthropic Claude Messages API** (`/v1/messages`), or **Google Gemini GenerateContent API** (`generateContent`) — **only** when `auto_execute: true` is explicitly requested and the provider is authorized via `register_ai_provider` with `max_tokens` and `max_dispatches` budget guardrails. | **Yes** *(server-side Worker secret only; raw keys are never accepted in tool payloads)* |

### Honest Platform Boundaries

Timebox is engineered to be strictly honest about what AI platforms allow:
- **No unprompted consumer chat injection:** No external server, skill, or MCP tool can push an unprompted message into an existing consumer **ChatGPT**, **Claude.ai**, or **Gemini** web/mobile thread without user action.
- **Level 2 `resume_link` is the safe default:** Real alarms fire reliably via Cloudflare Durable Objects (`TimeboxAlarmDO`) even if your browser is closed, notify you on your phone/desktop, and restore your session context in 1 tap.
- **Level 3 `api_dispatch` is strictly opt-in:** Autonomous AI execution only runs over official provider APIs with server-side secrets (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`), full lifecycle tracking (`queued` → `running` → `completed` / `failed` / `cancelled`), and hard budget caps.

---

## 🎯 Ready-to-Use Daily Presets (`skills/presets/`)

Copy-paste a battle-tested workflow into **ChatGPT**, **Claude**, or **Gemini** in 5 seconds. Every preset enforces the 4-phase pacing model and works **both** with a live clock (`npx timebox-mcp` or Cloudflare Worker) **and** standalone with zero setup.

| Preset | Duration | Best For | Output at `00:00` Hard Stop | Link |
| --- | --- | --- | --- | --- |
| **🎓 20-Min Tutor** | `20 min` | Learning any concept, API, or paper without AI yapping | 3-question recall quiz + 3-bullet cheatsheet + 24h review ping | [`skills/presets/20min-tutor.md`](./skills/presets/20min-tutor.md) |
| **🧠 45-Min Deep Work** | `45 min` | Shipping a PR, spec, draft, or bug fix in one focus block | 3-bullet sprint recap + 10-min break check-in ping | [`skills/presets/45min-deep-work.md`](./skills/presets/45min-deep-work.md) |
| **🎤 15-Min Mock Interview** | `15 min` | System design, coding, behavioral, or product mock rounds | Strict cutoff + 1–5 rubric scorecard + targeted drill prompt | [`skills/presets/15min-mock-interview.md`](./skills/presets/15min-mock-interview.md) |
| **🔔 1-Hr "Free Dot" Check-In** | `60 min` | Proactive accountability ping & 1-tap return to chat | Scheduled notification + pre-loaded deep link back into AI | [`skills/presets/1hr-dot-checkin.md`](./skills/presets/1hr-dot-checkin.md) |

👉 Browse platform setup instructions and contribution tips in **[`skills/presets/README.md`](./skills/presets/README.md)**.

---

## ⚡ Quick Start (Pick Your Path)

### 🌐 Everyday Web & App Users (ChatGPT, Gemini, Claude — Zero Coding)
Use Timebox right inside **ChatGPT web/app**, **Gemini web/app**, and **Claude web/app** in 30 seconds:

1. **Chrome / Edge / Brave & Firefox Extension (`extension/`)** — Floating draggable **4-phase countdown pill** on [chatgpt.com](https://chatgpt.com) (`chat.openai.com`), [claude.ai](https://claude.ai), and [gemini.google.com](https://gemini.google.com) with a **100% Hard Stop banner**, 1-click **"Wrap Up & New Chat"**, and **Shareable Sprint Recap Card** generator (PNG / SVG / X / LinkedIn):
   - **Chrome / Edge / Brave:** Download [`timebox-extension.zip`](https://github.com/prataykarali/timebox/releases/latest/download/timebox-extension.zip) from [GitHub Releases](https://github.com/prataykarali/timebox/releases/latest) (or load `extension/` unpacked via `chrome://extensions` → **Developer mode** → **Load unpacked**).
   - **Firefox / Zen Browser / LibreWolf (MV3):** Download [`timebox-firefox.zip`](https://github.com/prataykarali/timebox/releases/latest/download/timebox-firefox.zip) from [GitHub Releases](https://github.com/prataykarali/timebox/releases/latest) (or build locally with `cd extension && npm run build:firefox` and load `extension/dist/firefox/manifest.json` via `about:debugging`).
   - See [`extension/README.md`](./extension/README.md) for details.
2. **Web & Mobile App Skill Pack (`skills/`)** — Copy-paste a 1-page instruction pack into **ChatGPT Custom GPT / Custom Instructions**, **Claude Projects / Skills**, or **Gemini Gems** — works immediately on desktop web and iOS/Android apps with zero server setup. See [`skills/README.md`](./skills/README.md).
3. **Mobile Push Check-Ins (`mobile/`)** — 2-minute **iOS (Apple Shortcuts)** and **Android (HTTP Shortcuts)** setup for proactive phone pings that open ChatGPT, Claude, or Gemini in 1 tap. See [`mobile/README.md`](./mobile/README.md).

### 💻 Developers (VS Code, Cursor, Cline, Zed, Raycast, Claude Code, Gemini CLI, Codex — 10 Seconds)
Best for **VS Code, Cursor, Windsurf, Cline / Roo Code, Zed, Raycast, Claude Desktop, Claude Code, Gemini CLI, and Codex CLI** — zero cloud account required:

- **Native VS Code / Cursor Status-Bar Extension:** Install in 1 click from the **[VS Code Marketplace (`prataykarali.timebox-status-bar`)](https://marketplace.visualstudio.com/items?itemName=prataykarali.timebox-status-bar)** (or run `code --install-extension prataykarali.timebox-status-bar` / open `vscode:extension/prataykarali.timebox-status-bar`). For Cursor or offline installs, download [`timebox-status-bar.vsix`](https://github.com/prataykarali/timebox/releases/latest/download/timebox-status-bar.vsix) from [GitHub Releases](https://github.com/prataykarali/timebox/releases/latest) (see [`vscode-extension/`](./vscode-extension/)).
- **Raycast Script Commands (macOS):** Import [`clients/raycast/`](./clients/raycast/README.md) (`Raycast Settings → Extensions → Script Commands → Add Directories`) to start sprints, check live status, or 1-click launch ChatGPT/Claude/Gemini sprints from Raycast.
- **Zero-Config Local MCP (`npx timebox-mcp`):**

[![Install in Cursor](https://img.shields.io/badge/Install%20in-Cursor-000000?style=for-the-badge&logo=cursor&logoColor=white)](cursor://anysphere.cursor-deeplink/mcp/install?name=timebox&config=eyJjb21tYW5kIjoibnB4IiwiYXJncyI6WyIteSIsInRpbWVib3gtbWNwIl19)
[![Install in VS Code](https://img.shields.io/badge/Install%20in-VS%20Code-007ACC?style=for-the-badge&logo=visualstudiocode&logoColor=white)](https://insiders.vscode.dev/redirect/mcp/install?name=timebox&config=%7B%22command%22%3A%22npx%22%2C%22args%22%3A%5B%22-y%22%2C%22timebox-mcp%22%5D%7D)

```bash
# Terminal AI coding agents (1-liner):
claude mcp add timebox -- npx -y timebox-mcp
gemini mcp add timebox npx -y timebox-mcp
codex mcp add timebox -- npx -y timebox-mcp

# Or auto-detect & configure any desktop/IDE/terminal client:
npx -y timebox-mcp init
npx -y timebox-mcp init --client claude-desktop --write
npx -y timebox-mcp init --client cursor --write
npx -y timebox-mcp init --client windsurf --write
npx -y timebox-mcp init --client vscode --write
npx -y timebox-mcp init --client cline --write
npx -y timebox-mcp init --client zed --write
npx -y timebox-mcp init --client claude-code --write
npx -y timebox-mcp init --client gemini-cli --write
npx -y timebox-mcp init --client codex-cli --write

# Or run directly from your terminal (shares ~/.timebox/state.json with MCP):
npx -y timebox-mcp start 25 "Design auth flow" --goal "Lock session vs JWT"
npx -y timebox-mcp status
npx -y timebox-mcp checkin 60 "Review PR #42" --client claude
```

Restart your client and try: *"Start a 25-minute timebox to design the auth flow."*
See [`cli/README.md`](./cli/README.md) for all flags and environment variables.

### 🎨 Shareable Sprint Recap Cards (PNG & SVG)
When a sprint hits **100% Hard Stop** (or anytime on demand), generate a sleek 1200×630 dark **Sprint Recap Card** showing your sprint duration, 4-phase completion bar (`0–15% · 15–70% · 70–90% · 90–100% Hard Stop`), and completed takeaways — available directly inside both the **[Chrome/Edge Extension](./extension/README.md)** and the **[Live Interactive Playground](https://prataykarali.github.io/timebox/#playground)** with 1-click **Download PNG**, **Download SVG**, **Copy Image**, **Share on X**, and **Copy for LinkedIn**.

---

## 🔍 Local vs. Cloud Setup Comparison

| Surface | Setup Time | Real Clock & Pacing Tools | State Persistence | Proactive Check-Ins | Best For |
| --- | --- | --- | --- | --- | --- |
| **Local CLI (`npx timebox-mcp`)** | ~10 sec | Yes (STDIO MCP + direct `start`/`status`/`checkin` CLI) | Local `~/.timebox/state.json` | Local desktop + terminal alerts | Claude Desktop, Cursor, Windsurf, VS Code, Cline / Roo Code, Zed, Raycast, Claude Code, Gemini CLI, Codex CLI (zero cloud) |
| **Browser Extension (`extension/`)** | ~30 sec | Yes (live floating pill + timer) | `chrome.storage` | Chrome desktop notifications (+ optional Worker) | ChatGPT, Claude, Gemini web users |
| **Skill Pack (`skills/`)** | ~30 sec | Prompt-guided (+ optional server) | In-chat | Via optional Worker | Zero-install Custom GPTs, Claude Skills, Gemini Gems |
| **Cloudflare Worker (`server/`)** | ~2 min | Yes (Streamable HTTP MCP + OpenAPI 3.1) | Cloudflare KV | Phone/desktop via Telegram, Discord, ntfy, webhook + 1-tap AI deep link | Cross-device mobile pings, ChatGPT Actions, remote MCP |
| **Mobile (`mobile/`)** | ~2 min | Via Cloudflare Worker REST API | Cloudflare KV | iOS & Android push via ntfy / Telegram + 1-tap ChatGPT/Claude/Gemini deep link | On-the-go mobile AI check-ins & Home Screen shortcuts |

---

## The Timebox 2.0 4-Phase Pacing Model

| Phase | Elapsed | AI Behavior |
| --- | --- | --- |
| **1. Roadmap** | `0–15%` | Locks one concrete objective, Definition of Done, and 2–3 deliverables sized to your budget, then jumps straight into Step 1. |
| **2. Focus** | `15–70%` | Works in tight, scannable interactive chunks (`<30s` read). Parks tangents and re-anchors to the real wall clock between turns. |
| **3. Wrap-Up** | `70–90%` | Flags remaining time explicitly. Stops opening new threads and drives the highest-value open deliverable to a verified checkpoint. |
| **4. Finalization & Hard Stop** | `90–100%` | **Stops rambling immediately at `00:00`.** Auto-sends `[Timebox: EXPIRED]`, outputs a crisp **3-bullet recap** (Done / Open / Next) + a 1-tap **"Continue in New Chat"** handoff prompt + `TIMEBOXED` Sprint Receipt. |

---

## 🧩 Setup by AI Client

<details open>
<summary><strong>Claude Desktop / Cursor / Windsurf / VS Code / Cline &amp; Roo Code / Zed / Raycast / Claude Code / Gemini CLI / Codex CLI (Local STDIO or Cloud MCP)</strong></summary>

- **1-Click IDE Install:** Click **Install in Cursor** or **Install in VS Code** above.
- **Cline / Roo Code &amp; Zed:** Run `npx -y timebox-mcp init --client cline --write` ([guide](./clients/cline/README.md)) or `npx -y timebox-mcp init --client zed --write` ([guide](./clients/zed/README.md)).
- **Raycast Script Commands:** Add [`clients/raycast/`](./clients/raycast/README.md) in `Raycast Settings → Extensions → Script Commands`.
- **Terminal AI Agents (1-Liner):**
  - **Claude Code:** `claude mcp add timebox -- npx -y timebox-mcp` ([guide](./clients/claude-code/README.md))
  - **Gemini CLI:** `gemini mcp add timebox npx -y timebox-mcp` ([guide](./clients/gemini-cli/README.md))
  - **Codex CLI:** `codex mcp add timebox -- npx -y timebox-mcp` ([guide](./clients/codex-cli/README.md))
- **Local (zero cloud):** Run `npx -y timebox-mcp init` — or add this to your MCP config:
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
- **Cloud (Cloudflare Worker):** Use the 1-click templates in [`clients/`](./clients/README.md) pointing at `https://<your-worker>.workers.dev/mcp`.

</details>

<details>
<summary><strong>ChatGPT (Custom GPT + OpenAPI Actions or Browser Extension)</strong></summary>

1. Open [ChatGPT -> Explore GPTs -> Create](https://chatgpt.com/gpts/editor) and switch to **Configure**.
2. Name it **Timebox** and copy-paste [`skills/chatgpt/INSTRUCTIONS.md`](./skills/chatgpt/INSTRUCTIONS.md) into **Instructions**.
3. *(Optional — for real clock & proactive check-ins)* Click **Create new action -> Import from URL** and enter:
   ```text
   https://<your-worker>.workers.dev/openapi.json
   ```
   If you set `TIMEBOX_API_KEY`, choose **Authentication -> API Key -> Bearer** and paste your key.
4. Click **Save** and try: *"Start a 25-minute timebox to outline my product launch."*

</details>

<details>
<summary><strong>Claude Web (Claude Skills / Projects)</strong></summary>

1. Upload [`skills/claude/SKILL.md`](./skills/claude/SKILL.md) as a Claude Skill (or paste it into a Claude Project's **Custom Instructions**).
2. *(Optional)* Pair with the [Browser Extension](./extension/README.md) or connect your deployed Worker's MCP endpoint (`https://<your-worker>.workers.dev/mcp`).
3. Try: *"Start a 20-minute timebox to prep for my system design interview."*

</details>

<details>
<summary><strong>Gemini (Gemini Gems or Browser Extension)</strong></summary>

1. Open [Gemini -> Gem manager -> New Gem](https://gemini.google.com/gems/create).
2. Name it **Timebox** and paste [`skills/gemini/INSTRUCTIONS.md`](./skills/gemini/INSTRUCTIONS.md) into **Instructions**.
3. *(Optional)* Pair with the [Browser Extension](./extension/README.md), or point Gemini CLI / an MCP bridge at `npx -y timebox-mcp` or `https://<your-worker>.workers.dev/mcp`.
4. Save and try: *"Give me a 15-minute timebox to write my weekly update."*

</details>

---

## ☁️ Deploy to Cloudflare (Free Tier)

Everything runs inside Cloudflare Workers' free tier (100,000 requests/day, KV storage, and 1-minute Cron Triggers).

[![Deploy to Cloudflare Workers](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/prataykarali/timebox)

### CLI Deployment (2 minutes)

```bash
git clone https://github.com/prataykarali/timebox.git
cd timebox/server
npm install

# 1. Create the free KV namespace
npx wrangler kv namespace create TIMEBOX_KV
npx wrangler kv namespace create TIMEBOX_KV --preview
# Paste the returned IDs into server/wrangler.toml

# 2. (Optional) Protect your endpoints with an API key
npx wrangler secret put TIMEBOX_API_KEY

# 3. (Optional) Configure at least one proactive check-in channel
npx wrangler secret put TELEGRAM_BOT_TOKEN   # + TELEGRAM_CHAT_ID
# or:
npx wrangler secret put DISCORD_WEBHOOK_URL
# or:
npx wrangler secret put NTFY_URL             # e.g. https://ntfy.sh/my-secret-timebox
# or:
npx wrangler secret put WEBHOOK_URL          # + optional WEBHOOK_AUTH_HEADER

# 4. Deploy!
npm run deploy
```

Your server is now live with:
- **MCP Endpoint:** `https://<your-worker>.workers.dev/mcp`
- **OpenAPI 3.1 Spec:** `https://<your-worker>.workers.dev/openapi.json`
- **Health Check:** `https://<your-worker>.workers.dev/health`

### Environment Variables & Secrets

| Variable / Secret | Required | Description |
| --- | --- | --- |
| `TIMEBOX_KV` | Yes | Cloudflare KV binding storing active sessions, scheduled check-ins, and Relay state |
| `TIMEBOX_ALARMS` | Optional *(configured in `wrangler.toml`)* | Cloudflare Durable Object binding (`TimeboxAlarmDO`) for real-time alarm scheduling with bounded retry backoff (gracefully falls back to KV Cron when omitted) |
| `TIMEBOX_API_KEY` | Optional | If set, requires `Authorization: Bearer <key>` or `X-API-Key: <key>` on `/mcp` and `/api/*` |
| `DEFAULT_TIMEZONE` | Optional | Fallback IANA timezone (default: `UTC`) |
| `DEFAULT_AI_CLIENT` | Optional | Default deep-link client: `chatgpt`, `claude`, or `gemini` (default: `chatgpt`) |
| `TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHAT_ID` | Optional | Send check-ins and alarm notifications via Telegram with a 1-tap inline button |
| `DISCORD_WEBHOOK_URL` | Optional | Send check-ins and alarm notifications as a Discord webhook embed |
| `NTFY_URL` | Optional | Send push notifications via [ntfy.sh](https://ntfy.sh) with 1-tap click action |
| `WEBHOOK_URL` & `WEBHOOK_AUTH_HEADER` | Optional | POST JSON check-in and `timebox.session.expired` events to any custom endpoint |
| `OPENAI_API_KEY` | Optional | Server-side secret for opt-in Level 3 `api_dispatch` via OpenAI Responses API (`POST /v1/responses`) |
| `ANTHROPIC_API_KEY` | Optional | Server-side secret for opt-in Level 3 `api_dispatch` via Anthropic Claude Messages API (`POST /v1/messages`) |
| `GEMINI_API_KEY` | Optional | Server-side secret for opt-in Level 3 `api_dispatch` via Google Gemini GenerateContent API (`generateContent`) |

---

## 🏗️ Architecture

```text
┌───────────────────────────┐   STDIO MCP        ┌──────────────────────────────────┐
│ Claude Desktop / Cursor / │ ─────────────────▶ │   Local CLI (cli/ - timebox-mcp) │
│ Windsurf / VS Code / CLI  │                    │  • All 15 MCP tools (9 + 6 Relay)│
└─────────────┬─────────────┘                    │  • ~/.timebox/state.json         │
              │ Shared state                     │  • Local desktop/terminal alerts │
              ▼                                  └──────────────────────────────────┘
┌───────────────────────────┐
│ VS Code / Cursor Status   │   Shadow DOM       ┌──────────────────────────────────┐
│ Bar Extension (.vsix)     │                    │ Chrome/Edge Side Panel (MV3)     │
└───────────────────────────┘                    │  • Live clock + Auto-Send 00:00  │
┌───────────────────────────┐ ─────────────────▶ │  • TIMEBOXED Sprint Receipt PNG  │
│ ChatGPT / Claude / Gemini │                    └───────────────┬──────────────────┘
│ Web Tabs                  │                                    │ (Optional sync)
└───────────────────────────┘                                    ▼
┌───────────────────────────┐   MCP / OpenAPI    ┌──────────────────────────────────┐
│ Remote MCP / ChatGPT GPT  │ ─────────────────▶ │ Timebox Worker + Durable Objects │
└───────────────────────────┘                    │   (server/src/ · TimeboxAlarmDO) │
                                                 │  • 15 tools (/mcp & /openapi.json│
                                                 │  • Durable Object alarms + KV    │
                                                 └───────────────┬──────────────────┘
                                                                 │ timebox.session.expired
                                                                 ▼
                                                 ┌──────────────────────────────────┐
                                                 │ Telegram / Discord / ntfy / Hook │
                                                 │ + Android AlarmManager Companion │
                                                 │ + 1-Tap resume_link back to AI   │
                                                 └──────────────────────────────────┘
```

---

## 🛠️ Tool & Endpoint Reference

All **15 tools** (9 core Timebox & session tools + 6 Timebox Relay tools) share identical names and schemas across the **Local STDIO CLI (`cli/`)** and the **Cloudflare Worker (`server/`)**:

### Core Clock, Session & Check-In Tools

| MCP Tool Name | REST Endpoint (Worker) | OpenAPI `operationId` | Purpose |
| --- | --- | --- | --- |
| `get_time` | `GET /api/time?timezone=UTC` | `getTime` | Current UTC + localized IANA timezone time |
| `start_timebox` | `POST /api/timebox/start` | `startTimebox` | Start a named timebox (`title`, `duration_minutes`, optional `goal`, `timezone`) |
| `check_timebox` | `GET /api/timebox/{session_id}` | `checkTimebox` | Elapsed/remaining time, `%` elapsed, pacing phase, and guidance |
| `update_timebox` | `PATCH /api/timebox/{session_id}` | `updateTimebox` | Update session milestones, goal, or progress notes |
| `finish_timebox` | `POST /api/timebox/{session_id}/finish` | `finishTimebox` | Finalize a session and generate a structured recap |
| `create_resume_snapshot` | `POST /api/timebox/{session_id}/snapshot` | `createResumeSnapshot` | Create a portable resume snapshot for cross-chat handoff |
| `resume_timebox` | `POST /api/timebox/resume` | `resumeTimebox` | Resume a session from a saved snapshot or session ID |
| `schedule_checkin` | `POST /api/checkins` | `scheduleCheckin` | Schedule a proactive notification (`delay_minutes` or `trigger_at`) with 1-tap AI deep link |
| `cancel_checkin` | `DELETE /api/checkins/{checkin_id}` | `cancelCheckin` | Cancel a scheduled check-in by ID |

### Timebox Relay Tools (Real Alarms & Safe AI Dispatch)

| MCP Tool Name | REST Endpoint (Worker) | OpenAPI `operationId` | Purpose |
| --- | --- | --- | --- |
| `schedule_alarm` | `POST /api/alarms` | `scheduleAlarm` | Schedule a Durable Objects real-time alarm (`dedupe_id` idempotency, `timebox.session.expired`, Level 2 `resume_link` or opt-in Level 3 `api_dispatch`) |
| `dispatch_ai_message` | `POST /api/dispatch` | `dispatchAiMessage` | Return a safe Level 2 `resume_link` (default) or execute an opt-in Level 3 `api_dispatch` (`auto_execute: true`) |
| `get_dispatch_status` | `GET /api/dispatch/{dispatch_id}` | `getDispatchStatus` | Inspect dispatch job lifecycle (`queued`, `running`, `completed`, `failed`, `cancelled`) and response metadata |
| `cancel_dispatch` | `DELETE /api/dispatch/{dispatch_id}` | `cancelDispatch` | Cancel a queued dispatch and its linked Durable Object alarm |
| `register_ai_provider` | `POST /api/providers` | `registerAiProvider` | Authorize a provider (`openai`, `claude`, `gemini`) using server-side secret refs (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`) and budget guardrails |
| `get_resume_context` | `GET /api/resume/{resume_token}` | `getResumeContext` | Retrieve redacted session resume context for an opaque `tb_res_<random>` token (410 on expiry) |

---

## 💬 Usage Examples

### 1. Focused 25-Minute Sprint
> **You:** "Start a 25-minute timebox to design the auth flow for my SaaS."
>
> **AI (`0–15% Roadmap`):** `[Timebox: 25m left | 0% — Roadmap]`
> Goal locked: finalize the auth flow. Here's our 3-step plan: (1) Pick session vs. JWT, (2) Map OAuth + magic link edges, (3) Draft DB schema. Let's start with Step 1 — web-only or mobile clients too?

### 2. 00:00 Hard Stop (`[Timebox: EXPIRED]`, No Rambling)
> **AI (`90–100% Finalization & Hard Stop`):** `[Timebox: EXPIRED]`
> - **Done:** Selected HTTP-only cookie sessions + Google OAuth; drafted `users` and `sessions` tables.
> - **Open:** Passwordless magic-link expiration and rate limiting.
> - **Next:** Implement the `/auth/callback` route and session middleware.
>
> ```text
> Continue my Timebox session on "SaaS Auth Flow".
> Completed so far: Chose HTTP-only cookie sessions + Google OAuth and drafted users/sessions tables.
> Key context: Next.js frontend + Cloudflare Worker backend.
> Next step: Design magic-link rate limiting and /auth/callback route.
> Start a new 20-minute timebox and jump straight into it.
> ```

### 3. Proactive Check-In (Dot-Style Ping)
> **You:** "Remind me in 1 hour to review the pull request and open it in Claude."
>
> **AI:** Calls `schedule_checkin(delay_minutes=60, ai_client="claude", ...)` -> One hour later, you get a desktop alert (local CLI / extension) or a Telegram / Discord / ntfy ping (Worker) with a **Continue in Claude** link pre-loaded with your exact PR review context.

---

## 🧪 Local Development & Testing

```bash
# 1. Local CLI & STDIO MCP Server (cli/)
cd cli
npm install
npm run typecheck         # TypeScript strict check
npm run build             # Compile dist/bin.js
npm test                  # Vitest unit tests (STDIO MCP, tools, state store, init)

# 2. Cloudflare Worker (server/)
cd ../server
npm install
npm run typecheck         # TypeScript strict check
npm run lint              # Code hygiene lint check
npm test                  # Vitest unit tests (pacing, MCP, REST, OpenAPI, deep links, check-ins)
npm run validate:openapi  # OpenAPI 3.1 schema validation
npm run dev               # Local Wrangler dev server

# 3. Chrome / Edge Extension & Client Configs (extension/)
cd ../extension
npm install
npm run validate          # Validate MV3 manifest & clients/**/*.json
npm test                  # Vitest unit tests (timer, prompts, deep links, storage, composer)

# 4. Repository-wide skill pack & SEO/OG checks (from root)
cd ..
node scripts/validate-repo.mjs
```

---

## Repository Structure

```text
timebox/
├── assets/
│   └── timebox-demo.svg           # Animated 4-phase hard-stop & proactive check-in SVG demo
├── cli/                           # Zero-config npx timebox-mcp CLI & local STDIO MCP server
│   ├── src/
│   │   ├── bin.ts                 # Executable CLI entrypoint (serve / init / start / status / checkin)
│   │   ├── commands.ts            # Direct terminal subcommands (start, status, checkin)
│   │   ├── mcp-stdio.ts           # JSON-RPC 2.0 STDIO MCP transport
│   │   ├── init.ts                # Interactive & non-interactive client config setup (9 clients)
│   │   ├── tools.ts               # 15 Timebox & Relay MCP tools
│   │   ├── store.ts               # File-backed ~/.timebox/state.json persistence
│   │   ├── scheduler.ts           # Local check-in & hard-stop notification poller
│   │   ├── notifications.ts       # Desktop (macOS/Linux/Windows) + terminal fallback
│   │   ├── time.ts                # IANA timezone & 4-phase pacing engine
│   │   ├── deeplink.ts            # 1-tap deep-link builder (ChatGPT / Claude / Gemini)
│   │   └── types.ts               # Shared TypeScript types
│   ├── test/                      # Vitest unit tests
│   └── README.md
├── extension/                     # Chrome / Edge / Brave MV3 Side Panel & Auto-Send extension
│   ├── manifest.json              # MV3 manifest
│   ├── src/                       # Side Panel Control Center, Shadow DOM pill, Auto-Send, alarms
│   ├── test/                      # Vitest unit tests
│   └── README.md
├── vscode-extension/              # Native VS Code & Cursor status-bar AI timer (.vsix)
├── clients/                       # 1-click MCP client configs & Raycast Script Commands
│   ├── claude-desktop/
│   ├── cursor/
│   ├── windsurf/
│   ├── vscode/
│   ├── cline/                     # Cline & Roo Code (VS Code / Cursor)
│   ├── zed/                       # Zed context_servers config
│   ├── raycast/                   # Zero-dependency Raycast Script Commands
│   ├── claude-code/
│   ├── gemini-cli/
│   ├── codex-cli/
│   └── README.md
├── mobile/                        # iOS & Android mobile AI support (AlarmManager companion, Apple Shortcuts, ntfy/Telegram)
│   ├── android-companion/         # Native Kotlin Android AlarmManager companion app
│   ├── README.md                  # 2-minute iOS & Android setup guide
│   ├── ios-shortcut-guide.md      # Exact Apple Shortcuts actions step-by-step
│   └── android-http-shortcuts.json # Ready-to-import Android HTTP Shortcuts config
├── skills/                        # Downloadable Skill Pack & Daily Presets
│   ├── README.md                  # Skill pack overview
│   ├── presets/                   # Ready-to-use daily workflows (20m Tutor, 45m Deep Work, 15m Interview, 1h Check-In)
│   ├── chatgpt/INSTRUCTIONS.md    # ChatGPT Custom GPT instructions
│   ├── claude/SKILL.md            # Claude Skill (YAML frontmatter + MCP rules)
│   └── gemini/INSTRUCTIONS.md     # Gemini Gem instructions
├── server/                        # Free-tier Cloudflare Worker (Streamable HTTP MCP + OpenAPI 3.1)
│   ├── scripts/                   # Lint & OpenAPI 3.1 validators
│   ├── src/                       # Worker fetch/Cron, MCP, OpenAPI, tools, notifications
│   ├── test/                      # Vitest unit tests
│   └── wrangler.toml
├── docs/                          # SEO/GEO/AEO GitHub Pages landing site & interactive playground
├── marketing/
│   ├── ARTICLES.md                # Ready-to-publish Dev.to / Hashnode / Medium technical article
│   ├── CREATOR_OUTREACH.md        # 3-sentence creator/newsletter/community pitches + outreach tracker
│   ├── DISTRIBUTION.md            # Awesome-list PR templates & distribution checklist
│   └── LAUNCH_KIT.md              # Ready-to-paste Show HN, Reddit, X, Product Hunt & Shorts copy
├── scripts/
│   └── validate-repo.mjs          # Skill pack & SEO/OG asset validator
├── .github/workflows/
│   ├── ci.yml                     # Server & CLI typecheck, build, lint, tests & validation
│   ├── extension-release.yml      # Extension validation, tests & zip release packaging
│   ├── pages.yml                  # Automatic GitHub Pages deployment for docs/
│   └── release.yml                # Automated timebox-skills.zip release packaging
├── smithery.yaml                  # Smithery MCP directory manifest
├── glama.json                     # Glama MCP directory manifest
├── server.json                    # Official MCP Registry manifest (io.github.prataykarali/timebox)
├── CONTRIBUTING.md                # Contributor guide (presets, clients, channels, PR checklist)
├── CHANGELOG.md                   # Release history & phase milestones
├── LICENSE                        # MIT
└── README.md
```

---

## ❓ Frequently Asked Questions

- **Why use Timebox instead of a passive Pomodoro timer for ChatGPT, Claude, or Gemini?**
  A passive Pomodoro timer rings on your desk while the AI keeps generating walls of text. Timebox injects real wall-clock time directly into the AI across 4 deterministic phases (`0–15%` Roadmap, `15–70%` Focus, `70–90%` Wrap-Up, `90–100%` Finalization), auto-sends `[Timebox: EXPIRED]` at `00:00` to stop AI from rambling, and fires background Timebox Relay alarms even if your browser is closed.
- **Does Timebox work as a local Claude MCP timer, Cursor timer, and VS Code AI timer without a cloud server?**
  Yes. Run `npx -y timebox-mcp` locally (15 deterministic tools backed by `~/.timebox/state.json`) and install [`timebox-status-bar.vsix`](https://github.com/prataykarali/timebox/releases/latest/download/timebox-status-bar.vsix) for a live IDE status-bar countdown. Zero cloud account required.
- **How does Timebox Relay work on Cloudflare Durable Objects and Android?**
  `TimeboxAlarmDO` schedules real-time server alarms on Cloudflare's free tier that survive closed tabs and send Telegram, Discord, ntfy, or webhook pings with 1-tap `tb_res_<random>` resume links. On Android, the optional Kotlin `AlarmManager` companion (`mobile/android-companion/`) fires exact local alarms that survive reboots.

---

## 🤝 MCP Registries, Contributing & Releases

- **MCP Directory Manifests:** [Smithery (`smithery.yaml`)](./smithery.yaml) · [Glama (`glama.json`)](./glama.json) · [Official MCP Registry (`server.json`)](./server.json)
- **Want to contribute a preset, client config, or notification channel?** Read [`CONTRIBUTING.md`](./CONTRIBUTING.md).
- **See what shipped in each release:** Read [`CHANGELOG.md`](./CHANGELOG.md).

---

## License

[MIT](./LICENSE) — free to use, self-host, fork, and adapt.
