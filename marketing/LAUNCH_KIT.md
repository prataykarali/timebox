# Timebox — Viral Launch & Marketing Kit

Ready-to-paste, channel-native launch assets for **Timebox** (`https://github.com/prataykarali/timebox` · Live Demo: `https://prataykarali.github.io/timebox/`).

---

## 🚀 Timebox 2.2 + Relay Launch Pack

Headline hooks for **Timebox 2.2 + Relay**:
- **Auto-Send `00:00` Hard Stop** — No more silent overtime: automatically sends the Hard Stop wrap-up prompt at `00:00` (with Turn-Header Re-Anchor to keep models locked to the clock).
- **Chrome Side Panel Control Center** — Persistent side panel alongside ChatGPT, Claude, and Gemini with live 4-phase pacing (`0–15% Roadmap` → `15–70% Focus` → `70–90% Wrap-Up` → `90–100% Finalization` → `100% Hard Stop`), quick controls, and Relay dispatch settings.
- **Shareable `TIMEBOXED` Sprint Receipt** — Exportable dark-mode sprint receipt (PNG / SVG) with duration, phase bar, Honest Completion badge, and key outcomes.
- **VS Code / Cursor Status Bar** — Native `.vsix` extension (`timebox-status-bar.vsix`) synced in real time with `~/.timebox/state.json` and Timebox 2.0 pacing alerts (`70%` Wrap-Up, `90%` Finalization, `100%` Hard Stop).
- **Cloudflare Durable Object Alarm Relay** — Server-backed `TimeboxAlarmDO` alarms that fire even when your browser is closed, defaulting to safe Level 2 `resume_link` alerts (`tb_res_<random>` tokens) with opt-in Level 3 `api_dispatch` for OpenAI, Anthropic, and Gemini APIs.

---

### A. X / Twitter Launch Thread (Timebox 2.2 + Relay)

> **Media Pairing:**
> - **Tweet 1:** Attach 15–25s screen-recording demo video showing the **Chrome Side Panel Control Center** hitting `00:00` → **Auto-Send Hard Stop** firing → **Shareable `TIMEBOXED` Sprint Receipt** popping up.
> - **Tweet 2:** Attach **Before / After screenshot** (Left: vanilla ChatGPT/Claude wall of text at 48 minutes with zero wrap-up. Right: Timebox 2.2 `00:00` Hard Stop + Honest Completion 3-bullet recap + `TIMEBOXED` Sprint Receipt).
> - **Tweet 4:** Attach screenshot of the **VS Code / Cursor Status Bar** countdown synced with Claude Code / Cursor MCP.

**Tweet 1 (Hook + Demo Video):**
```text
I got tired of telling AI "I only have 20 minutes" and watching it ramble for an hour.

So I shipped Timebox 2.2 + Relay (free, MIT open source) — a real clock, an Auto-Send 00:00 Hard Stop, and a Durable Object Alarm Relay for ChatGPT, Claude, Gemini, Cursor & VS Code.

Watch what happens when the timer hits 00:00 👇🧵⏱️
```

**Tweet 2 (Auto-Send `00:00` Hard Stop + Before/After Screenshot):**
```text
Most AI "timers" are passive — you ignore them and keep chatting.

Timebox 2.2 enforces 4 strict pacing bands:
• 0–15% Roadmap (lock goal + Definition of Done)
• 15–70% Focus (deliverable first, park tangents)
• 70–90% Wrap-Up (scope freeze + verify)
• 90–100% Finalization (deadline negotiation)
• 100% Auto-Send 00:00 Hard Stop → cuts off rambling, outputs an Honest Completion recap & "Continue in New Chat" prompt.
```

**Tweet 3 (Chrome Side Panel Control Center + `TIMEBOXED` Sprint Receipt):**
```text
In Chrome / Edge / Brave, Timebox 2.2 adds:
1️⃣ Chrome Side Panel Control Center — stays docked next to ChatGPT, Claude, and Gemini with Turn-Header Re-Anchor + Relay controls
2️⃣ Shareable TIMEBOXED Sprint Receipt — instant PNG/SVG receipt of what you shipped before 00:00 (with Honest Completion status)
```

**Tweet 4 (VS Code / Cursor Status Bar + Local MCP):**
```text
Coding in Cursor, VS Code, or Claude Code?

• 1-click native VS Code / Cursor Status Bar (.vsix) synced live with ~/.timebox/state.json
• Zero-config local MCP: `npx -y timebox-mcp`
• Color-shifts at 70% Wrap-Up, 90% Finalization, and 100% Hard Stop so you ship before your meeting starts.
```

**Tweet 5 (Cloudflare Durable Object Alarm Relay):**
```text
And the biggest upgrade: Cloudflare Durable Object Alarm Relay (`TimeboxAlarmDO`).

Real alarms fire even if your browser is closed:
• Level 2 (Safe Default): Telegram / Discord / ntfy / webhook ping with a 1-tap `resume_link` (`tb_res_...` opaque token)
• Level 3 (Opt-In): Direct official API dispatch (OpenAI / Claude / Gemini) with hard token & dispatch caps.
```

**Tweet 6 (CTA + Direct Links):**
```text
100% free & MIT open source. No subscription, no lock-in.

• Try the interactive demo: https://prataykarali.github.io/timebox/
• Grab the Chrome extension, VS Code/Cursor .vsix, or `npx timebox-mcp`:
https://github.com/prataykarali/timebox

Star the repo if it saves you from one AI rabbit hole this week ⭐
```

---

### B. Reddit Posts (Timebox 2.2 + Relay)

#### `r/LocalLLaMA`
**Title:** `Timebox 2.2 + Relay: Open-source MCP + OpenAPI 3.1 wall-clock pacing, Cloudflare Durable Object Alarm Relay, and local STDIO state sync (MIT)`

**Body:**
```text
Sharing Timebox 2.2 + Relay — an MIT-licensed, zero-dependency TypeScript toolkit for giving local and hosted models real wall-clock awareness, deterministic pacing, and server-backed alarms.

**What's new in 2.2 + Relay:**
1. **Deterministic Timebox 2.0 Pacing Engine (`core/protocol.ts`):** Server/CLI computes exact bands (`0–15% Roadmap`, `15–70% Focus`, `70–90% Wrap-Up`, `90–100% Finalization`, `100% Hard Stop`) from wall-clock timestamps instead of trusting the model to estimate elapsed time, and enforces Honest Completion states (`verified_complete`, `partial_verified`, `blocked`, `failed`, `stopped_unverified`).
2. **Cloudflare Durable Object Alarm Relay (`TimeboxAlarmDO`):** Real-time alarms with `dedupe_id` idempotency and bounded retry backoff that fire even when your browser/client is closed. Strictly separates:
   - **Level 2 (`resume_link`, safe default):** Sends a Telegram / Discord / ntfy / webhook alert with a 1-tap resume link backed by a short-lived opaque `tb_res_<random>` token (`get_resume_context`). No API keys required.
   - **Level 3 (`api_dispatch`, explicit opt-in):** Dispatches directly to official provider APIs (OpenAI Responses, Anthropic Messages, Gemini GenerateContent) using server-side secrets only, with `max_tokens` and `max_dispatches` budget guardrails.
3. **Dual Transport + Local-First Sync:** Same 15 tools across Streamable HTTP MCP (`/mcp`), OpenAPI 3.1 (`/openapi.json`), and local STDIO MCP (`npx -y timebox-mcp`) backed by `~/.timebox/state.json` — plus a native VS Code/Cursor Status Bar `.vsix` and Chrome Side Panel Control Center with Auto-Send `00:00` Hard Stop and shareable `TIMEBOXED` Sprint Receipts.

- Repo: https://github.com/prataykarali/timebox
- Interactive Playground: https://prataykarali.github.io/timebox/

Happy to answer questions on the Durable Object alarm state machine, MCP/OpenAPI dual routing, or wiring this into Open WebUI / local tool-calling pipelines.
```

---

#### `r/cursor`
**Title:** `I built a free Cursor Status Bar extension + MCP server that gives AI sprints a live countdown, 70%/90% warnings, and a 00:00 hard stop`

**Body:**
```text
If you've ever kicked off a "quick 25-minute refactor" in Cursor and looked up 90 minutes later with 14 half-edited files, I built **Timebox 2.2** to fix that exact loop.

**How it works in Cursor:**
1. **Native Cursor Status Bar (`.vsix`):** Direct 1-click download (`timebox-status-bar.vsix` from GitHub Releases) or `cursor --install-extension timebox-status-bar.vsix`. Shows a live 1-second countdown in your status bar that shifts through Timebox 2.0's pacing bands:
   - `0–15%` Roadmap / `15–70%` Focus (calm)
   - `70–90%` Wrap-Up (warm accent — Scope Freeze + run tests)
   - `90–100%` Finalization (amber — Deadline Negotiation + recap)
   - `100%` Hard Stop (red — stop immediately + 1-click **Copy Recap**)
2. **Real-Time `~/.timebox/state.json` Sync with MCP:** Connect `npx -y timebox-mcp` (1-click install badge in the README). When you tell Cursor *"Start a 25-minute timebox to fix the auth race condition"*, the status bar countdown starts automatically — and wrapping up from the IDE updates the shared state file immediately.
3. **Bonus (Browser + Cloud Relay):** Also includes a Chrome Side Panel Control Center (with Auto-Send `00:00` Hard Stop and shareable `TIMEBOXED` Sprint Receipts) and an optional free Cloudflare Durable Object Alarm Relay for phone check-ins.

- Direct `.vsix` download: https://github.com/prataykarali/timebox/releases/latest/download/timebox-status-bar.vsix
- Repo (MIT, 100% free): https://github.com/prataykarali/timebox

Would love feedback on the `70% / 90% / 100%` status-bar thresholds and what presets you'd want built in!
```

---

#### `r/ClaudeCode`
**Title:** `Timebox 2.2: Give Claude Code a real clock, ~/.timebox/state.json IDE status bar sync, and Durable Object Alarm Relay (1-liner MCP)`

**Body:**
```text
Built a lightweight MIT-licensed MCP server + companion toolkit (**Timebox 2.2 + Relay**) to keep Claude Code sessions from drifting past calendar blocks and to enforce verification before time runs out.

**1-liner setup for Claude Code:**
    claude mcp add timebox -- npx -y timebox-mcp

**What it unlocks:**
- **4-Phase Pacing Protocol (`core/protocol.ts`):** `0–15%` Roadmap (lock objective + Definition of Done) → `15–70%` Focus (deliverable first) → `70–90%` Wrap-Up (Scope Freeze + Verification Reserve so tests actually run before the deadline) → `90–100%` Finalization → `100%` Hard Stop with Honest Completion (`verified_complete` / `partial_verified` / `blocked` / `failed` / `stopped_unverified`) and a portable resume snapshot.
- **Live VS Code / Cursor Status Bar Sync:** Install `timebox-status-bar.vsix` and any sprint started from Claude Code (or `npx timebox-mcp start 25 "Ship PR"`) shows up live in your IDE status bar via `~/.timebox/state.json`.
- **Cloudflare Durable Object Alarm Relay (`TimeboxAlarmDO`):** Optional free-tier Worker that fires real server-side alarms even after your terminal/browser closes — sends a Telegram/Discord/ntfy ping with a 1-tap `resume_link` (`tb_res_...`) or (opt-in only) dispatches via official Anthropic/OpenAI/Gemini APIs with hard token caps.
- **Browser Companion:** Chrome Side Panel Control Center for Claude.ai / ChatGPT / Gemini with Auto-Send `00:00` Hard Stop and shareable `TIMEBOXED` Sprint Receipts.

- Repo: https://github.com/prataykarali/timebox
- Interactive Demo: https://prataykarali.github.io/timebox/

Curious how other Claude Code users structure timed work blocks and handoffs between sessions!
```

---

#### `r/SideProject`
**Title:** `I built an open-source "Hard Stop" for AI chats (Auto-Send 00:00 cutoff, Chrome Side Panel, VS Code/Cursor status bar, and Cloudflare Alarm Relay)`

**Body:**
```text
**The itch:** Every time I opened ChatGPT, Claude, or Cursor for a "quick 20-minute sprint," I'd lose an hour to AI rambling and tangents because LLMs literally have no sense of wall-clock time.

**What I shipped (Timebox 2.2 + Relay — 100% free, MIT open source):**
- **Auto-Send `00:00` Hard Stop:** When your timer hits `00:00` on ChatGPT, Claude, or Gemini, Timebox automatically sends the Hard Stop prompt so the AI stops yapping, outputs an Honest Completion 3-bullet recap (Done / Open / Next), and writes a "Continue in New Chat" handoff prompt.
- **Chrome Side Panel Control Center:** A persistent side panel alongside your AI chat with live 4-phase pacing (`0–15% Roadmap`, `15–70% Focus`, `70–90% Wrap-Up`, `90–100% Finalization`, `100% Hard Stop`) and Turn-Header Re-Anchor.
- **Shareable `TIMEBOXED` Sprint Receipt:** Generates a clean dark-mode sprint receipt (PNG / SVG) showing what you shipped before `00:00`.
- **VS Code / Cursor Status Bar + Local MCP (`npx timebox-mcp`):** Live countdown in your IDE synced in real time with `~/.timebox/state.json` — zero cloud required.
- **Cloudflare Durable Object Alarm Relay:** Optional free-tier Worker (`TimeboxAlarmDO`) that fires real alarms even when your browser is closed and pings your phone (Telegram, Discord, ntfy, webhook) with a 1-tap `resume_link` — plus strictly opt-in Level 3 official API dispatch with budget caps.

- Try the interactive demo (no signup): https://prataykarali.github.io/timebox/
- GitHub repo: https://github.com/prataykarali/timebox

Would love any roast/feedback on the UX, the `TIMEBOXED` receipt card, or what integration I should build next!
```

---

### C. Product Hunt Launch Copy (Timebox 2.2 + Relay)

- **Name:** `Timebox`
- **Tagline (55 chars — ≤60 chars):** `Real clock, auto hard-stop & alarm relay for AI sprints`
- **Suggested Topics:** `Artificial Intelligence`, `Productivity`, `Open Source`, `Developer Tools`, `Chrome Extensions`

#### Description
```text
LLMs have no sense of wall-clock time—ask for a 20-minute sprint and they ramble for an hour. Timebox 2.2 + Relay is a free, MIT open-source toolkit that gives ChatGPT, Claude, Gemini, Cursor, VS Code, and Claude Code a real clock and ruthless 4-phase pacing (0–15% Roadmap → 15–70% Focus → 70–90% Wrap-Up → 90–100% Finalization → 100% Hard Stop). Features an Auto-Send 00:00 Hard Stop, Chrome Side Panel Control Center, shareable TIMEBOXED Sprint Receipts, a native VS Code/Cursor Status Bar (.vsix) synced with ~/.timebox/state.json, and a Cloudflare Durable Object Alarm Relay for real-time phone check-ins and safe resume links.
```

#### Maker First Comment
```text
Hey Product Hunt! 👋

I built Timebox because I kept losing an hour to every "quick 15-minute" AI brainstorm or coding sprint. Even when you tell ChatGPT, Claude, or Cursor your time limit, they have no real clock—so they keep expanding scope and never wrap up.

With **Timebox 2.2 + Relay**, we went way beyond a passive timer:

1. **Auto-Send `00:00` Hard Stop:** When the clock hits zero, Timebox automatically sends the Hard Stop wrap-up prompt so the AI stops rambling, declares an Honest Completion state, gives a crisp 3-bullet recap (Done / Open / Next), and outputs a "Continue in New Chat" handoff prompt.
2. **Chrome Side Panel Control Center:** Stays docked next to ChatGPT, Claude, and Gemini with live 4-phase progress, Turn-Header Re-Anchor, and Relay controls.
3. **Shareable `TIMEBOXED` Sprint Receipt:** Export a sleek PNG/SVG receipt of every completed sprint.
4. **VS Code & Cursor Status Bar (`.vsix`) + Local MCP:** Run `npx -y timebox-mcp` and install `timebox-status-bar.vsix` for real-time `~/.timebox/state.json` sync across Cursor, VS Code, and Claude Code—zero cloud required.
5. **Cloudflare Durable Object Alarm Relay (`TimeboxAlarmDO`):** Optional free-tier Worker that fires real alarms even when your browser is closed. Defaults to safe Level 2 `resume_link` notifications (Telegram, Discord, ntfy, webhook) with opaque `tb_res_...` tokens, plus strictly opt-in Level 3 official API dispatch with hard budget caps.

Everything is 100% free and MIT open source. You can try the interactive 0% → 100% playground right in your browser (no login): https://prataykarali.github.io/timebox/

Would love your feedback on the 4-phase pacing bands (`15% / 70% / 90% / 100%`) and what client or notification channel we should support next!
```

---

## Archive: v1.0 Launch Assets

The original v1.0 launch templates are preserved below for reference.

---

## 1. Show HN (Hacker News)

### Title
```text
Show HN: Timebox – Give ChatGPT, Claude, and Gemini a real clock and hard stop
```

### Body
```text
LLMs have no sense of wall-clock time. Ask for a 20-minute brainstorm or interview prep session and they will happily write 2,000-word walls of text for an hour, chase tangents, and never wrap up.

I built Timebox (MIT, zero-cost to self-host) to fix this in two small pieces:

1. Downloadable Skill Pack (skills/) for ChatGPT Custom GPTs, Claude Skills/Projects, and Gemini Gems. It enforces a 4-phase pacing protocol:
   - 0–25% Roadmap: lock one concrete goal + 2–4 milestones sized to the budget.
   - 25–75% Focus: short, scannable interactive chunks (<30s read); park tangents.
   - 75–95% Wrap-Up: explicit time warning, no new threads, finish the highest-value open item.
   - 100% Hard Stop: stop immediately, output a 3-bullet recap (Done / Open / Next) + a copyable "Continue in New Chat" handoff prompt.

2. Free Cloudflare Worker (server/, TypeScript, zero runtime deps) exposing both Streamable HTTP MCP (/mcp) and OpenAPI 3.1 REST Actions (/openapi.json) from the same Worker. It provides 5 tools (get_time, start_timebox, check_timebox, schedule_checkin, cancel_checkin) plus KV + 1-minute Cron Triggers for proactive check-ins via Telegram, Discord, ntfy, or any webhook with 1-tap deep links back into ChatGPT, Claude, or Gemini.

Interactive playground (scrub 0% -> 100%): https://prataykarali.github.io/timebox/
Repo: https://github.com/prataykarali/timebox
```

### Founder First Comment
```text
Hey HN! Creator here.

A few design decisions that might be interesting if you're building MCP servers or agent workflows:

1. Dual protocol from a single Worker: I didn't want to maintain separate backends for Claude (MCP) and ChatGPT (Custom GPT Actions). The Worker exposes Streamable HTTP MCP at /mcp (JSON-RPC 2.0 + optional SSE) and a valid OpenAPI 3.1.0 spec at /openapi.json backed by the exact same 5 tool handlers.

2. Graceful standalone fallback: Most people want to try a skill in 30 seconds before deploying anything. Every instruction file works standalone out of the box (estimating pacing per turn) and automatically upgrades to exact wall-clock enforcement + proactive pings once the Worker is connected.

3. Dot-style proactive check-ins without a dedicated app: Using Cloudflare's free 1-minute Cron Trigger + KV, you can tell your AI "remind me in 1 hour to review the PR" and get a Telegram/Discord/ntfy push with a pre-filled deep link (chatgpt.com/?q=..., claude.ai/new?q=..., gemini.google.com/app?q=...) so context carries over in one tap.

Would love feedback on the pacing thresholds (currently 25 / 75 / 95 / 100%) and any other notification channels or clients worth supporting!
```

---

## 2. Reddit Posts (Community-Tailored)

### r/ChatGPT
**Title:** `I built a free open-source Custom GPT skill that stops ChatGPT from rambling past your time limit (with a 100% hard stop + handoff prompt)`

**Body:**
```text
Ever tell ChatGPT "I only have 15 minutes to prep for this meeting" and 40 minutes later you're still reading 6-paragraph replies?

Because LLMs don't have a real clock, they have no idea how much time is left. I put together an open-source skill pack called **Timebox** that fixes this in ~30 seconds:

**How it works (4 phases):**
- **0–25% (Roadmap):** Locks your single goal + 2–4 milestones sized to your budget.
- **25–75% (Focus):** Forces short, scannable interactive replies and parks tangents.
- **75–95% (Wrap-Up):** Warns you how many minutes are left and stops opening new threads.
- **100% (Hard Stop):** Cuts off immediately, gives a 3-bullet recap (Done / Open / Next), and generates a copy-paste "Continue in New Chat" prompt.

You can paste `skills/chatgpt/INSTRUCTIONS.md` straight into a Custom GPT and use it immediately in standalone mode — OR optionally hook up the free Cloudflare Worker via **Actions -> Import from URL (`/openapi.json`)** so ChatGPT checks a real clock before every reply and can even ping your phone later with a 1-tap `chatgpt.com/?q=...` link.

- Try the interactive demo (no signup): https://prataykarali.github.io/timebox/
- Free open-source repo (MIT): https://github.com/prataykarali/timebox

Curious what durations people use most — 15m sprints or 25m Pomodoros?
```

---

### r/ClaudeAI
**Title:** `Open-source Claude Skill + free Streamable HTTP MCP server to give Claude a real clock, 4-phase pacing, and proactive check-ins`

**Body:**
```text
Sharing a small MIT-licensed tool I built for my own Claude workflow: **Timebox**.

The problem: Claude is awesome for deep thinking, but during timed tasks (interview prep, architecture design, writing sprints) it has no wall-clock awareness and easily drifts past my calendar block.

**What's included:**
1. **`skills/claude/SKILL.md`** — Drop-in Claude Skill (with YAML frontmatter) that enforces 4-phase pacing (`0–25% Roadmap` -> `25–75% Focus` -> `75–95% Wrap-Up` -> `100% Hard Stop` with a 3-bullet recap + "Continue in New Chat" prompt). Works standalone or with MCP.
2. **Free Cloudflare Worker MCP Server (`/mcp`)** — Zero-dependency TypeScript Worker implementing Streamable HTTP MCP (`initialize`, `tools/list`, `tools/call`, optional SSE) with 5 tools:
   - `get_time` (IANA timezone aware)
   - `start_timebox` / `check_timebox` (real elapsed/remaining time + phase guidance)
   - `schedule_checkin` / `cancel_checkin` (KV + 1-min Cron Trigger sending Telegram / Discord / ntfy / webhook pings with 1-tap `https://claude.ai/new?q=...` deep links)

Everything runs inside Cloudflare's free tier and passes full unit tests.

- Interactive 4-phase simulator: https://prataykarali.github.io/timebox/
- GitHub repo: https://github.com/prataykarali/timebox

Happy to hear how others handle timeboxing or session handoffs in Claude Projects / Claude Desktop!
```

---

### r/LocalLLaMA
**Title:** `Timebox: Minimal MIT-licensed MCP + OpenAPI 3.1 wall-clock pacing & proactive check-in server (Cloudflare Workers free tier)`

**Body:**
```text
Built a lightweight, zero-dependency TypeScript server + system-prompt pack for giving any MCP- or OpenAPI-capable model (local or hosted) real wall-clock awareness and strict time-budgeted pacing.

**Why it's useful for local/hybrid setups:**
- **Dual protocol:** Exposes Streamable HTTP MCP (`/mcp`, JSON-RPC 2.0 + optional SSE) and OpenAPI 3.1 (`/openapi.json` + `/api/*`) from one codebase — easy to plug into Open WebUI, LibreChat, Cursor, Claude Desktop, or custom agents.
- **Deterministic state machine:** Pacing bands (`0-25% roadmap`, `25-75% focus`, `75-95% wrapup`, `100% hard_stop`) are computed server-side from wall-clock timestamps instead of relying on the model to "guess" elapsed time.
- **Proactive check-ins:** Uses KV + 1-minute Cron to fire reminders to ntfy (self-hostable), Telegram, Discord, or any custom webhook.
- **Self-hosted & optional auth:** Constant-time Bearer / `X-API-Key` check, MIT license, full Vitest test suite.

Repo: https://github.com/prataykarali/timebox
Demo: https://prataykarali.github.io/timebox/

If anyone is wiring this into Open WebUI or Ollama tool-calling pipelines, let me know if any extra schema hints would help.
```

---

## 3. X / Twitter Launch Thread

**Tweet 1 (Hook):**
```text
ChatGPT, Claude, and Gemini all share one annoying flaw:

They have NO sense of time.

Ask for a 15-minute brainstorm and they'll yap for an hour.

So I built Timebox — a free, open-source Skill Pack + Cloudflare Worker that gives AI a real clock and a ruthless 100% hard stop. 🧵⏱️
```

**Tweet 2 (The 4-Phase Model):**
```text
Timebox splits every session into 4 strict phases:

🔵 0–25% Roadmap — locks 1 goal + 2–4 milestones
🟣 25–75% Focus — tight, scannable chunks (<30s read), parks tangents
🟡 75–95% Wrap-Up — time warning, zero new threads
🔴 100% Hard Stop — stops yapping instantly + 3-bullet recap + "Continue in New Chat" prompt
```

**Tweet 3 (Free Worker + Dot-like Proactive Check-Ins):**
```text
Want real wall-clock checks + Dot-style proactive check-ins?

Deploy the included TypeScript Cloudflare Worker ($0 on free tier):
• Streamable HTTP MCP (/mcp) for Claude
• OpenAPI 3.1 (/openapi.json) for ChatGPT Actions
• 1-min Cron + KV -> pings Telegram / Discord / ntfy with a 1-tap deep link back into chat
```

**Tweet 4 (CTA + Links):**
```text
Works standalone in 30 seconds (no server needed) or upgraded with the free Worker.

Try the interactive 0% -> 100% playground here:
https://prataykarali.github.io/timebox/

100% open-source (MIT) — grab the skill pack & star the repo:
https://github.com/prataykarali/timebox
```

---

## 4. Product Hunt Launch Copy

- **Name:** `Timebox`
- **Tagline (55 chars — ≤60 chars):** `Give ChatGPT, Claude & Gemini a real clock & hard stop`
- **Suggested Topics:** `Artificial Intelligence`, `Productivity`, `Open Source`, `Developer Tools`, `ChatGPT`

### Description
```text
LLMs have no sense of wall-clock time—ask for a 20-minute sprint and they ramble for an hour. Timebox is an open-source Skill Pack (ChatGPT Custom GPTs, Claude Skills, Gemini Gems) paired with a free-tier Cloudflare Worker (MCP + OpenAPI 3.1) that enforces 4-phase pacing (Roadmap → Focus → Wrap-Up → 100% Hard Stop), outputs a crisp 3-bullet recap with a 1-tap "Continue in New Chat" deep link, and sends proactive Telegram, Discord, ntfy, or webhook check-ins.
```

### Maker Comment
```text
Hey Product Hunt! 👋

I built Timebox because I kept losing 45 minutes to "quick 15-minute" AI brainstorms. Even when you tell ChatGPT or Claude your time limit, they don't know what time it actually is—so they keep writing essays and opening new tangents.

Timebox solves this in 30 seconds:
1. Paste the skill into ChatGPT, Claude, or Gemini (works standalone immediately!).
2. Optionally deploy the 1-click free Cloudflare Worker to unlock real wall-clock checks (via MCP + OpenAPI 3.1) and proactive check-ins that ping you later with a 1-tap deep link back into chat.

You can test the full 0% → 100% pacing flow right in your browser on the live playground—no login required. Would love your feedback and feature ideas!
```

---

## 5. 30-Second YouTube Shorts / TikTok / Reels Script

**Format:** 9:16 vertical screen-recording + fast caption overlays.

| Beat | Time | Spoken Script (Voiceover) | On-Screen Visual Cue |
| --- | --- | --- | --- |
| **Hook** | `0:00–0:04` | *"Someone built a free open-source skill that fixes ChatGPT's biggest flaw..."* | Split screen: endless wall of ChatGPT text scrolling rapidly with a red clock spinning past 45:00. Bold white caption: **"AI HAS NO CLOCK."** |
| **Problem** | `0:04–0:09` | *"You tell AI 'I only have 15 minutes' — and it still rambles for an hour because LLMs literally don't know what time it is."* | Quick zoom on a user typing *"15 min brainstorm"* followed by a massive 1,500-word reply. |
| **Solution** | `0:09–0:19` | *"Timebox gives ChatGPT, Claude, and Gemini a real clock and 4 phases: Roadmap, Focus, Wrap-Up, and a ruthless 100% Hard Stop."* | Screen-record the live Timebox Playground slider scrubbing smoothly from Blue (`0–25%`) → Indigo (`25–75%`) → Amber (`75–95%`) → Red (`100% Hard Stop`). |
| **Payoff** | `0:19–0:26` | *"When time hits zero, it stops yapping, gives you a 3-bullet recap, and a 1-tap button to continue in a fresh chat — or pings your phone later."* | Zoom in on the **3-bullet Done/Open/Next recap** + clicking **"Continue in ChatGPT / Claude / Gemini"** deep link. |
| **CTA** | `0:26–0:30` | *"It's 100% free and takes 30 seconds to set up. Link in bio — go star Timebox on GitHub!"* | Show `prataykarali.github.io/timebox` + GitHub repo card with `★ Star` animation. |
