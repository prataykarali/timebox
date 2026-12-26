# ⚡ Timebox 2.0 Daily User Presets

> **Authoritative Protocol:** [`../../core/PROTOCOL.md`](../../core/PROTOCOL.md)

Ready-to-paste prompts that turn **ChatGPT**, **Claude**, and **Gemini** into deadline-aware, zero-fluff workflows in 5 seconds.

Every preset inherits the **Timebox 2.0 4-Phase Pacing Model** (`0–15% Roadmap` → `15–70% Focus` → `70–90% Wrap-up` → `90–100% Finalization` → `100% Hard Expiry`), The 5 Rules, Scope Ladder, Honest Completion, and the **Post-Expiry & Anti-Forgetting Rule** (mandatory `[Timebox: ...]` turn header, explicit `[Timebox: EXPIRED]` state after `100%`, and empathetic human-first exception) — working **both** with a live clock (via `npx timebox-mcp` or the free Cloudflare Worker) **and** in standalone estimated turn-budget mode with zero setup.

---

## Preset Library

| Preset | Duration | Task Profile | Best For | Key Output at `100%` | File |
| --- | --- | --- | --- | --- | --- |
| **20-Min Tutor** | `20 min` | `study` | Learning any concept, API, or paper without AI yapping | 3-question recall quiz + Honest Completion + 3-bullet recap + 24h review option | [`20min-tutor.md`](./20min-tutor.md) |
| **45-Min Deep Work** | `45 min` | `developer` / `general_sprint` | Shipping a PR, spec, draft, or bug fix in one focus block | Verified deliverable + Honest Completion + 3-bullet recap + 10-min break check-in | [`45min-deep-work.md`](./45min-deep-work.md) |
| **15-Min Mock Interview** | `15 min` | `study` | System design, coding, behavioral, or product mock rounds | Strict cutoff + 1–5 rubric scorecard + Honest Completion + targeted drill prompt | [`15min-mock-interview.md`](./15min-mock-interview.md) |
| **1-Hour "Free Dot" Check-In** | `60 min` | `general_sprint` | Proactive accountability ping & 1-tap return to chat | Scheduled notification + pre-loaded deep link back into AI | [`1hr-dot-checkin.md`](./1hr-dot-checkin.md) |

---

## How to Use by Platform

### ChatGPT
1. Open your **Timebox Custom GPT** (configured with [`../chatgpt/INSTRUCTIONS.md`](../chatgpt/INSTRUCTIONS.md)) — or any regular ChatGPT thread.
2. Copy the **Copy-Paste Prompt** block from any preset above, fill in the `<ANGLE BRACKETS>`, and hit Enter.
3. *(Optional)* Connect `/openapi.json` from your free Timebox Cloudflare Worker so `startTimebox`, `checkTimebox`, and `scheduleCheckin` run on a real wall clock.

### Claude (Web, Desktop, Cursor, Windsurf, VS Code)
1. Upload [`../claude/SKILL.md`](../claude/SKILL.md) as a Claude Skill (or paste into a Claude Project) — or paste a preset directly into any new chat.
2. *(Optional — Zero-Config Local Clock)* Connect `npx -y timebox-mcp` (or your Cloudflare Worker `/mcp` URL) so `start_timebox`, `check_timebox`, and `schedule_checkin` execute automatically.
3. Paste the preset prompt, replace the `<ANGLE BRACKETS>`, and go.

### Gemini (Web, Mobile, Gems, Gemini CLI)
1. Open your **Timebox Gem** (configured with [`../gemini/INSTRUCTIONS.md`](../gemini/INSTRUCTIONS.md)) — or any standard Gemini conversation.
2. Paste the preset prompt with your topic/goal filled in.
3. *(Optional)* If using Gemini CLI or an MCP bridge, point it at `timebox-mcp` or your Worker `/mcp` endpoint for live clock checks and proactive pings.

---

## Want to Add a Preset?

Have a daily timeboxed workflow (e.g., *10-Min Standup Prep*, *30-Min Code Review*, *25-Min Writing Sprint*)? Check out [`../../CONTRIBUTING.md`](../../CONTRIBUTING.md) and [`../../core/PROTOCOL.md`](../../core/PROTOCOL.md) to contribute a preset to `skills/presets/`.
