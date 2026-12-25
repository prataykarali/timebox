# 📝 Timebox — Ready-to-Publish Long-Form Article

Ready-to-paste article for **Dev.to**, **Hashnode**, and **Medium**. Copy the platform frontmatter you need, followed by the full article body below.

---

## Frontmatter Templates

### Dev.to Frontmatter
```yaml
---
title: Why ChatGPT, Claude & Gemini Have No Sense of Time (And How I Fixed It with Timebox)
published: true
description: LLMs can write code and essays in seconds, but they have zero wall-clock awareness. Here is how I built Timebox — an open-source 4-phase pacing engine, Chrome extension, 1-click launcher, and MCP server — to give AI a real clock and a 100% hard stop.
tags: ai, productivity, opensource, mcp
canonical_url: https://github.com/prataykarali/timebox
cover_image: https://prataykarali.github.io/timebox/og-image.png
---
```

### Hashnode Frontmatter
```yaml
---
title: Why ChatGPT, Claude & Gemini Have No Sense of Time (And How I Fixed It with Timebox)
subtitle: Give your favorite AI chat or coding agent a real wall clock, 4-phase sprint pacing, and a ruthless 100% hard stop — free and MIT open source.
slug: why-chatgpt-claude-gemini-have-no-sense-of-time-timebox
tags: ai, productivity, open-source, mcp, developer-tools
canonical: https://github.com/prataykarali/timebox
cover: https://prataykarali.github.io/timebox/og-image.png
---
```

> **Medium Tip:** Paste the title as an H1, add a subtitle, paste the article body below, and set the **Canonical Link** under *Story Settings → Advanced Settings → Customize Canonical Link* to `https://github.com/prataykarali/timebox`.

---

## Article Body

# Why ChatGPT, Claude & Gemini Have No Sense of Time (And How I Fixed It with Timebox)

Have you ever opened ChatGPT, Claude, or Gemini and typed:

> *"I only have 20 minutes before my next meeting — help me outline my Q3 launch plan."*

And then, **45 minutes later**, you are still scrolling through a 1,800-word essay, three unasked-for tangential frameworks, and a bullet list of "bonus ideas" while your actual meeting already started?

It isn't your fault. **LLMs fundamentally have no sense of wall-clock time.**

Every turn in an AI chat is stateless with respect to the clock on your wall. The model has no idea whether 90 seconds or 28 minutes have passed since your last message. So it defaults to what it was trained to do: be maximally thorough, keep expanding the scope, and **never stop talking**.

I hit this wall every single day — during writing sprints, architecture reviews, interview prep, and debugging sessions. So I built **[Timebox](https://github.com/prataykarali/timebox)**, a free, MIT-licensed open-source toolkit that gives **ChatGPT, Claude, Gemini, Cursor, VS Code, and terminal AI agents** a real clock, 4-phase time-budgeted pacing, and a **100% Hard Stop**.

![Timebox Demo — 4-Phase Real-Clock Pacing, 100% Hard Stop & Shareable Sprint Recap Card](https://prataykarali.github.io/timebox/assets/timebox-demo.gif)

---

## Try It in 5 Seconds (Zero Install)

Before diving into how it works under the hood, you can experience Timebox right now in your browser or mobile app — **no extension, no CLI, and no account required**:

👉 **[Start a Timebox in 1 Click (No Install)](https://prataykarali.github.io/timebox/)**

Pick a sprint duration (`15m`, `25m`, or `45m`), optionally type your goal (like *"Draft Q3 launch plan"* or *"Debug auth flow"*), and click **Open in ChatGPT**, **Open in Claude**, or **Open in Gemini**. It opens a fresh chat pre-loaded with the self-contained 4-phase Timebox sprint protocol.

---

## The Core Idea: The 4-Phase Pacing Model

A simple countdown timer isn't enough. If a timer beeps while your AI is mid-monologue, you're left with a half-finished thread and zero closure.

Instead, **Timebox** splits every sprint into **four deterministic pacing bands** based on elapsed time:

| Phase | Elapsed | What the AI Does |
| --- | --- | --- |
| **1. Roadmap** | `0–25%` | Locks your single goal and 2–3 concrete deliverables sized to your exact time budget, then jumps straight into Step 1. |
| **2. Focus** | `25–75%` | Works in tight, scannable interactive turns with brief progress check-ins and **zero scope creep** (tangents get parked). |
| **3. Wrap-Up** | `75–95%` | Flags remaining time clearly, stops opening new threads, finalizes deliverables, and cuts low-priority items. |
| **4. Hard Stop** | `100%` | **Stops yapping immediately.** Outputs a crisp Sprint Recap (**Done / Deferred / Next Steps**) + a copy-paste **New Chat Handoff** prompt for your next sprint. |

Every single reply starts with a live status header — e.g. `[Timebox: 12m left | 52% — Focus]` — so both you and the model stay anchored to the same clock.

That **100% Hard Stop** is the magic moment. Instead of letting a chat rot into a 10,000-token swamp, Timebox forces a clean checkpoint and hands you a tight, high-signal continuation prompt that opens cleanly in a brand-new chat window.

---

## How It Works Across Every Surface You Use

I wanted Timebox to work whether you are an everyday ChatGPT/Claude/Gemini web user *or* a developer living inside Cursor, VS Code, and Claude Code. So the repo ships four composable layers:

### 1. Zero-Install 1-Click Launcher & Daily Presets (Web & Mobile)
- **Live 1-Click Widget:** [`https://prataykarali.github.io/timebox/`](https://prataykarali.github.io/timebox/) generates a deep link (`chatgpt.com/?q=...`, `claude.ai/new?q=...`, `gemini.google.com/app?q=...`) for 15m, 25m, or 45m sprints.
- **Ready-to-Use Daily Presets:** Drop-in workflows in [`skills/presets/`](https://github.com/prataykarali/timebox/tree/main/skills/presets) for a **20-Min Tutor**, **45-Min Deep Work**, **15-Min Mock Interview**, and **1-Hr Proactive Check-In**.

### 2. Chrome / Edge / Brave Extension (Real-Clock Floating Pill)
If you use ChatGPT, Claude, or Gemini on desktop web, the Manifest V3 browser extension injects a sleek, draggable **Shadow DOM countdown pill** directly onto the page. It shifts color across all 4 phases, triggers a **100% Hard Stop** banner at `00:00`, gives you a 1-click **"Wrap Up & New Chat"** button, and even exports a **1200×630 Shareable Sprint Recap Card** (PNG/SVG) for X and LinkedIn.

### 3. Local CLI & STDIO MCP Server (`npx timebox-mcp`)
For developers using **Claude Desktop, Cursor, Windsurf, VS Code, Claude Code, Gemini CLI, or Codex CLI**, Timebox runs 100% locally with zero cloud setup:

```bash
# Add to Claude Code, Gemini CLI, or Codex CLI in one line:
claude mcp add timebox -- npx -y timebox-mcp
gemini mcp add timebox npx -y timebox-mcp
codex mcp add timebox -- npx -y timebox-mcp

# Or auto-configure any supported desktop/IDE client:
npx -y timebox-mcp init

# Or run directly from your terminal (shares ~/.timebox/state.json with MCP):
npx -y timebox-mcp start 25 "Debug auth flow" --goal "Fix token refresh race"
npx -y timebox-mcp status
```

Under the hood, the MCP server exposes 5 clean, deterministic tools:
- `get_time` — Real UTC + localized IANA timezone wall clock
- `start_timebox` — Starts a named sprint with a target duration and goal
- `check_timebox` — Computes exact elapsed/remaining minutes, `%` elapsed, pacing phase, and behavioral guidance server-side (so the LLM never has to "guess" how much time is left)
- `schedule_checkin` / `cancel_checkin` — Proactive desktop or phone reminders with 1-tap deep links back into chat

### 4. Free Cloudflare Worker (Dual MCP + OpenAPI 3.1 + Phone Check-Ins)
Want proactive "Dot-style" phone check-ins that ping you on **Telegram, Discord, ntfy, or a custom webhook** with a 1-tap link back into ChatGPT, Claude, or Gemini?

The `server/` package is a zero-dependency TypeScript Cloudflare Worker that runs inside Cloudflare's free tier (100k requests/day + KV + 1-minute Cron Triggers) and serves **both** Streamable HTTP MCP (`/mcp`) and an OpenAPI 3.1 spec (`/openapi.json`) from the exact same 5 tool handlers.

---

## Why Deterministic Pacing Beats "Please Keep It Short"

If you've tried prompting an LLM with *"keep it brief"* or *"we only have 15 minutes,"* you already know it works for about two turns before the model drifts back into verbosity.

Moving the pacing state machine into a clear 4-phase protocol — and backing it with a real clock via the browser extension or MCP server — changes the dynamic completely:
1. **Scope is locked upfront (`0–25%`)** so you never spend 20 minutes debating what to work on.
2. **Tangents have a home (`25–75%`)** — instead of chasing rabbit holes, the AI parks them for the next sprint.
3. **Closure is guaranteed (`75–95%` → `100%`)** — you always walk away with a concrete artifact, a 3-bullet recap, and a clean handoff prompt.

---

## Get Started (Free & MIT Open Source)

Everything in Timebox is **100% free and MIT open source** — no subscriptions, no vendor lock-in, and local-first by default.

- ⚡ **Try it in 1 click (no install):** [https://prataykarali.github.io/timebox/](https://prataykarali.github.io/timebox/)
- ⭐ **Star & explore on GitHub:** [https://github.com/prataykarali/timebox](https://github.com/prataykarali/timebox)
- 💻 **Install local MCP server:** `npx -y timebox-mcp init`

If you try a 15- or 25-minute Timebox sprint today, I'd love to hear what you shipped — and what presets or AI clients you'd like to see next!
