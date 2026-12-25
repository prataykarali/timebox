# Timebox Skill Pack

Ready-to-use instruction packs that give **ChatGPT**, **Claude**, and **Gemini** real time-awareness, structured 4-phase pacing, a hard stop so they stop yapping when time is up, and proactive check-ins.

## Included Skills

| Platform | File | How to Install |
| --- | --- | --- |
| **ChatGPT (Custom GPT)** | [`chatgpt/INSTRUCTIONS.md`](./chatgpt/INSTRUCTIONS.md) | Paste into **Explore GPTs -> Create -> Configure -> Instructions** (optional: import `/openapi.json` under **Actions**) |
| **Claude (Skills / Projects)** | [`claude/SKILL.md`](./claude/SKILL.md) | Upload `skills/claude/` as a Claude Skill or paste into Project Instructions (optional: connect `/mcp` server) |
| **Gemini (Gems)** | [`gemini/INSTRUCTIONS.md`](./gemini/INSTRUCTIONS.md) | Paste into **Gem manager -> New Gem -> Instructions** |

## The 4-Phase Pacing Model

Every Timebox session follows four strict phases based on elapsed percentage of the user's time budget:

| Phase | Elapsed Time | Behavior |
| --- | --- | --- |
| **1. Roadmap** | `0–25%` | Confirm the goal, lock the time budget, propose 2–4 concrete milestones, and start immediately. |
| **2. Focus** | `25–75%` | Work in tight, interactive chunks. Keep answers high-signal, cut tangents, and check the clock between chunks. |
| **3. Wrap-up** | `75–95%` | Flag remaining time clearly. Stop opening new threads and finish the single highest-value open item. |
| **4. Hard Stop** | `100%` | **Stop immediately.** Deliver a crisp **3-bullet recap** and a ready-to-copy **"Continue in New Chat"** summary prompt. |

## Server-Connected vs. Standalone Mode

- **With the Timebox Server (`server/`):** The AI uses real wall-clock tools (`get_time`, `start_timebox`, `check_timebox`) and can schedule proactive Dot-like check-ins (`schedule_checkin`, `cancel_checkin`) that ping you on Telegram, Discord, ntfy, or a webhook with a 1-tap link back into chat.
- **Standalone (No Server Required):** Every skill file includes graceful fallback instructions. The AI asks for your time budget, estimates turn pacing transparently, and still enforces the 4-phase structure, 3-bullet hard-stop recap, and "Continue in New Chat" handoff prompt.
