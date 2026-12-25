# ⚡ Timebox Daily User Presets

Ready-to-paste prompts that turn **ChatGPT**, **Claude**, and **Gemini** into time-bounded, zero-fluff workflows in 5 seconds.

Every preset follows the **Timebox 4-Phase Pacing Model** (`0–25% Roadmap` → `25–75% Focus` → `75–95% Wrap-Up` → `100% Hard Stop`) and works **both** with a live clock (via `npx timebox-mcp` or the free Cloudflare Worker) **and** standalone with zero setup.

---

## Preset Library

| Preset | Duration | Best For | Key Output at `00:00` | File |
| --- | --- | --- | --- | --- |
| **20-Min Tutor** | `20 min` | Learning any concept, API, or paper without AI yapping | 3-question recall quiz + 3-bullet cheatsheet + 24h review option | [`20min-tutor.md`](./20min-tutor.md) |
| **45-Min Deep Work** | `45 min` | Shipping a PR, spec, draft, or bug fix in one focus block | 3-bullet sprint recap + 10-min break check-in ping | [`45min-deep-work.md`](./45min-deep-work.md) |
| **15-Min Mock Interview** | `15 min` | System design, coding, behavioral, or product mock rounds | Strict cutoff + 1–5 rubric scorecard + targeted drill prompt | [`15min-mock-interview.md`](./15min-mock-interview.md) |
| **1-Hour "Free Dot" Check-In** | `60 min` | Proactive accountability ping & 1-tap return to chat | Scheduled notification + pre-loaded deep link back into AI | [`1hr-dot-checkin.md`](./1hr-dot-checkin.md) |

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

Have a daily timeboxed workflow (e.g., *10-Min Standup Prep*, *30-Min Code Review*, *25-Min Writing Sprint*)? Check out [`../../CONTRIBUTING.md`](../../CONTRIBUTING.md) to contribute a preset to `skills/presets/`.
