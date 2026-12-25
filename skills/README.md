# Timebox Skill Pack (ChatGPT, Claude & Gemini Web / App)

Copy-paste instructions that give **ChatGPT**, **Claude**, and **Gemini** (web or mobile app) structured 4-phase pacing and a strict hard stop so AI stops rambling when your time is up — **zero coding or server setup required**.

## 30-Second Setup (Works Immediately)

| Platform (Web & Mobile App) | File to Copy | How to Set Up (No Code Needed) |
| --- | --- | --- |
| **ChatGPT** (Custom GPT or Custom Instructions) | [`chatgpt/INSTRUCTIONS.md`](./chatgpt/INSTRUCTIONS.md) | Open **Explore GPTs → Create → Configure → Instructions** and paste *(or paste into Settings → Personalization → Custom Instructions)*. |
| **Claude** (Project or Skill) | [`claude/SKILL.md`](./claude/SKILL.md) | Create a **Claude Project → Project Instructions** and paste *(or upload `skills/claude/SKILL.md` as a Claude Skill)*. |
| **Gemini** (Gem) | [`gemini/INSTRUCTIONS.md`](./gemini/INSTRUCTIONS.md) | Open **Gem manager → New Gem → Instructions**, name it **Timebox**, and paste. |

> **Tip for Desktop Web Users:** Pair these instructions with the free **[Chrome / Edge / Brave Extension](../extension/README.md)** to get a live floating countdown pill, 100% Hard Stop banner, and 1-click Shareable Sprint Recap Cards right inside ChatGPT, Claude, and Gemini.

## The 4-Phase Pacing Model

Every Timebox session follows four strict phases based on elapsed percentage of your time budget:

| Phase | Elapsed Time | Behavior |
| --- | --- | --- |
| **1. Roadmap** | `0–25%` | Confirm the goal, lock the time budget, propose 2–4 concrete milestones, and start immediately. |
| **2. Focus** | `25–75%` | Work in tight, interactive chunks. Keep answers scannable, park tangents, and check the clock between turns. |
| **3. Wrap-up** | `75–95%` | Flag remaining time clearly. Stop opening new threads and finish the single highest-value open item. |
| **4. Hard Stop** | `100%` | **Stop immediately.** Deliver a crisp **3-bullet recap** (Done / Open / Next) and a ready-to-copy **"Continue in New Chat"** prompt. |

## Standalone vs. Live Clock Mode

- **Standalone (Default — Zero Setup):** Works immediately in ChatGPT, Claude, and Gemini web and mobile apps. Just say *"Start a 25-minute timebox to outline my presentation"* — the AI tracks pacing across turns and enforces the exact same 4-phase rules and 100% hard-stop recap.
- **Optional Live Clock & Reminders:** Want a real wall clock and phone/desktop check-in pings? Pair with the **[Browser Extension](../extension/README.md)**, run `npx timebox-mcp` locally, or optionally connect the free **[Timebox Cloudflare Worker](../server/)** (`/openapi.json` for ChatGPT Actions or `/mcp` for Claude).
