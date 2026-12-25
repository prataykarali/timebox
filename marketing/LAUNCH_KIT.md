# Timebox — Viral Launch & Marketing Kit

Ready-to-paste, channel-native launch assets for **Timebox** (`https://github.com/prataykarali/timebox` · Live Demo: `https://prataykarali.github.io/timebox/`).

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
