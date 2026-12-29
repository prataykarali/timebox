# Timebox 2.0 Skill Pack (ChatGPT, Claude & Gemini Web / App)

> **Deadline-Aware AI Collaboration System — Your AI. Your time. Your deadline.**
> **Authoritative Protocol:** [`../core/PROTOCOL.md`](../core/PROTOCOL.md)

Copy-paste instructions that give **ChatGPT**, **Claude**, and **Gemini** (web or mobile app) Timebox 2.0 deadline-aware pacing, The 5 Rules, Scope Ladder, Smart Tangent Intelligence, Deadline Negotiation, and Honest Completion — **zero coding or server setup required**.

## 30-Second Setup (Works Immediately)

| Platform (Web & Mobile App) | File to Copy | How to Set Up (No Code Needed) |
| --- | --- | --- |
| **ChatGPT** (Custom GPT or Custom Instructions) | [`chatgpt/INSTRUCTIONS.md`](./chatgpt/INSTRUCTIONS.md) | Open **Explore GPTs → Create → Configure → Instructions** and paste *(or paste into Settings → Personalization → Custom Instructions)*. |
| **Claude** (Project or Skill) | [`claude/SKILL.md`](./claude/SKILL.md) | Create a **Claude Project → Project Instructions** and paste *(or upload `skills/claude/SKILL.md` as a Claude Skill)*. |
| **Gemini** (Gem) | [`gemini/INSTRUCTIONS.md`](./gemini/INSTRUCTIONS.md) | Open **Gem manager → New Gem → Instructions**, name it **Timebox**, and paste. |
| **Any AI (1-Click ZIP)** | **[Download Ready-to-Upload `.zip` Bundles →](https://prataykarali.github.io/timebox/skills.html)** | Download `timebox-all-skills.zip`, `timebox-skills.zip`, or `timebox-yt-growth-skill.zip` and upload directly to ChatGPT, Claude, Gemini, or Cursor. |

## Additional Free ($0) Skills Included

- **🔄 AI Self-Restart & Fresh-Chat Handoff ([`timebox-self-restart/SKILL.md`](./timebox-self-restart/SKILL.md)):** Enables ChatGPT, Claude, Gemini, Cursor, Cline/Roo Code, and Zed to checkpoint at `00:00` (`[Timebox: EXPIRED]`) or context limits with a compact `[Timebox Resume]` / `tb_res_...` card and restart in a fresh chat for $0 (zero API keys).
- **🎬 YouTube & Social Growth Skill Pack ([`yt-growth/SKILL.md`](./yt-growth/SKILL.md)):** Generates YouTube Shorts scripts, hooks, SEO titles/descriptions/tags/pinned comments, and platform-native X, Reddit, Dev.to, and Discord launch + sniper-reply posts with free local OAuth-ready templates (`yt-growth/templates/`).

> **Tip for Desktop Web Users:** Pair these instructions with the free **[Chrome / Edge / Brave Extension](../extension/README.md)** to get a live floating countdown pill, 100% Hard Stop banner, and 1-click Shareable Sprint Recap Cards right inside ChatGPT, Claude, and Gemini.

## The Timebox 2.0 Pacing Model

All skill adapters inherit the canonical 4-phase pacing model from [`../core/PROTOCOL.md`](../core/PROTOCOL.md):

| Phase | Elapsed Time | Behavior |
| --- | --- | --- |
| **1. Roadmap** | `0–15%` | Lock 1 concrete objective, **Definition of Done**, and **Scope Ladder** (`minimum_viable` / `standard` / `stretch`); no over-planning. |
| **2. Focus** | `15–70%` | **Deliverable First** in small scannable chunks; classify tangents (dependency / useful nonessential / parking lot); wrap up early if DoD is met. |
| **3. Wrap-up** | `70–90%` | **Scope Freeze** + **Verification Reserve**. Stop adding scope, verify against DoD, and announce any scope reduction explicitly. |
| **4. Finalization** | `90–100%` | **Deadline Negotiation** at `90%` (finish cleanly vs. extend). Deliver result, **Honest Completion** state, and continuation prompt. |
| **Hard Expiry** | `100%` | **Stop immediately — no silent overtime.** Enter `EXPIRED` state, output Honest Completion state, 3-bullet recap (Done / Open / Next), and copyable continuation prompt. |

> **Post-Expiry & Anti-Forgetting Rule:** Every active turn MUST open with the `[Timebox: ...]` status header to prevent drift in long threads. After `100%` Hard Stop, follow-up messages without an explicit exit (*"untimed"*, *"exit timebox"*, *"stop timebox"*) open with `[Timebox: EXPIRED]` and ask in 1 short line whether to **Start a new timebox**, **Extend**, or **Switch to untimed chat** (with an empathetic human-first exception for personal distress or urgent non-task needs).

## Task Profiles & Daily Presets

- **Launch Task Profiles** (defined in [`../core/profiles/`](../core/profiles/)): **Developer Mode** (`developer`), **Study Mode** (`study`), and **General Sprint** (`general_sprint`).
- **Ready-to-Paste Presets**: See [`presets/README.md`](./presets/README.md) for 15-min Mock Interview, 20-min Tutor, 45-min Deep Work, and 1-Hour Check-In prompts.

## Standalone Turn-Budget Estimate vs. Live Clock Mode

- **Standalone (Default — Zero Setup):** Uses **estimated turn-budget pacing** (`[Timebox (est.): ...]`) and never fakes a wall-clock countdown. Still enforces all 4 phases, The 5 Rules, Deadline Negotiation, and Honest Completion.
- **Optional Live Clock & Reminders:** Want a real wall clock and phone/desktop check-in pings? Pair with the **[Browser Extension](../extension/README.md)**, run `npx timebox-mcp` locally, or optionally connect the free **[Timebox Cloudflare Worker](../server/)** (`/openapi.json` for ChatGPT Actions or `/mcp` for Claude).
