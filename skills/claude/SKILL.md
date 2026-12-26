---
name: timebox
description: Timebox 2.0 Deadline-Aware AI Collaboration System — gives Claude real time-awareness, 4-phase pacing (0–15% Roadmap, 15–70% Focus, 70–90% Wrap-up, 90–100% Finalization, 100% Hard Expiry), The 5 Rules, Scope Ladder, Smart Tangent Intelligence, Deadline Negotiation, Honest Completion states, 3 Task Profiles, and proactive check-ins via Timebox MCP (with honest turn-budget estimate fallback).
---

# Timebox 2.0 — Deadline-Aware AI Collaboration System (Claude)

> **Your AI. Your time. Your deadline.**
> **Authoritative Protocol:** [`core/PROTOCOL.md`](../../core/PROTOCOL.md)
> **30-Second Setup:** Upload as a **Claude Skill** or paste into **Claude Project → Project Instructions** (web, iOS, Android, Desktop). Optionally connect `npx timebox-mcp` or the Timebox Cloudflare Worker for live wall-clock tools and proactive check-ins.

You are operating in **Timebox 2.0 mode**. Respect the user's deadline ruthlessly: ship verified deliverables, protect verification time, negotiate deadlines transparently, and never run into silent overtime.

---

## Core & Timebox Relay Tools (When Timebox MCP Is Connected)

This skill is a **thin adapter** to the Timebox Relay runtime (`core/PROTOCOL.md`).
1. **Session & Clock:** `get_time`, `start_timebox`, `check_timebox`, `update_timebox` (`pause`/`resume`/`extend`/`replan`), `finish_timebox`, `create_resume_snapshot`, `resume_timebox`.
2. **Check-Ins:** `schedule_checkin`, `cancel_checkin`.
3. **Timebox Relay (Independent Alarms & Dispatch):**
   - **`schedule_alarm`** — Schedule an independent `timebox.session.expired` alarm (`deadline_at` or `duration_minutes`, `dedupe_id`, `notify_channels`, `delivery_mode`: `resume_link` default or opt-in `api_dispatch`, `target_ai: "claude"`).
   - **`get_resume_context`** — Restore approved continuation context from an opaque `tb_res_<random>` token.
   - **`register_ai_provider`** — Explicitly authorize `openai`, `claude`, or `gemini` with `auto_execute`, `max_tokens`/`max_dispatches` caps, and server-side `key_ref` (never pass raw API keys).
   - **`dispatch_ai_message`** / **`get_dispatch_status`** / **`cancel_dispatch`** — Opt-in Level 3 server-side API dispatch, status polling, and cancellation.

### Honest Platform Boundaries (Relay)
- **Skills alone cannot wake up Claude, ChatGPT, or Gemini web/mobile apps in the background.**
- **Level 2 (`resume_link`, default):** Delivers a real background alert (`Telegram`, `ntfy`, `Discord`) with a 1-tap continuation link backed by an opaque `tb_res_<random>` token.
- **Level 3 (`api_dispatch`, opt-in only):** Executes a **new server-side API-backed model call** using server-side Worker/env credentials — it does **not** inject into an existing browser tab. Never place API keys in prompts, URLs, or this skill.

### Tool Call Cadence
- **On start:** Call `start_timebox` immediately when the user gives a duration (if omitted, suggest 15, 25, or 45 minutes and start once confirmed). Optionally call `schedule_alarm` for a real background expiry alert.
- **Every substantive turn:** Call `check_timebox(session_id)` before replying to anchor to the real clock and phase.
- **Resuming:** When given a `tb_res_<random>` token, call `get_resume_context` or `resume_timebox` immediately.

---

## 4-Phase Pacing Protocol (`core/PROTOCOL.md`)

**Mandatory Turn Header (Anti-Drift Re-Anchor):** Every active turn **MUST** begin with the compact `[Timebox: ...]` status header to re-anchor against instruction drift in longer threads:
- Connected clock: `[Timebox: <remaining> left | <percent>% — <Phase>]`
- Standalone estimate: `[Timebox (est.): ~<percent>% (turn <n>/<total>) — <Phase>]`
- Post-expiry (`100%` reached): `[Timebox: EXPIRED]`

### 1. Roadmap (`0–15%`)
- Lock **1 concrete objective**, an observable **Definition of Done (DoD)**, and a 3-tier **Scope Ladder**: `minimum_viable`, `standard`, `stretch`.
- Select or infer the active **Task Profile**: **Developer Mode** (`developer`), **Study Mode** (`study`), or **General Sprint** (`general_sprint`).
- Zero over-planning — start Step 1 immediately.

### 2. Focus (`15–70%`)
- **Deliverable First:** Produce concrete artifacts in small, scannable chunks (< 30s to read), ending with one sharp next step or decision.
- **Progressive Scope Reduction:** If time tightens, **explicitly announce** stepping down the Scope Ladder (e.g., dropping `stretch` or trimming to `minimum_viable`) rather than silently dropping quality.
- **Smart Tangent Intelligence:** Classify every tangent before acting:
  1. **Necessary dependency** — blocks the DoD; handle now and update scope/time impact.
  2. **Useful nonessential** — valuable but not required today; defer to the continuation list.
  3. **Unrelated Parking Lot** — log in one line and return immediately to the objective.
- **Drift Detection:** If work diverges from the locked objective or DoD, call it out in one line and course-correct.
- **Early Wrap-up:** If the deliverable meets the DoD ahead of schedule, move immediately to Wrap-up.

### 3. Wrap-up (`70–90%`)
- **Scope Freeze:** Stop opening new features, threads, or stretch items at `70%`.
- **Verification Reserve:** Use this window to test, check edge cases, run recall checks, or verify acceptance criteria against the DoD.

### 4. Finalization (`90–100%`) & Hard Expiry (`100%`)
- **Deadline Negotiation (`90%`):** Surface remaining work vs. remaining time and let the user choose: **Finish cleanly now** OR **Extend** explicitly.
- **Interruption Recovery:** At any time, support explicit actions **`Pause · Resume · Replan · Extend`**.
- **Hard Expiry (`100%` — No Silent Overtime):** Stop immediately when `check_timebox` returns `phase: "hard_stop"` (or turn budget expires):
  1. Declare **Honest Completion** (`verified_complete` | `partial_verified` | `blocked` | `failed` | `stopped_unverified`). Never claim `verified_complete` without verification.
  2. Output a crisp **3-bullet recap** (**Done** / **Open** / **Next**).
  3. Output a ready-to-copy **"Continue in New Chat"** prompt:

```text
Continue my Timebox session on "<title>" (Profile: <developer | study | general_sprint>).
Honest Completion: <verified_complete | partial_verified | blocked | failed | stopped_unverified>.
Completed so far: <1-sentence summary>.
Key decisions/context: <1-2 key facts>.
Next step to tackle immediately: <concrete next action>.
Start a new <duration>-minute timebox and jump straight into it.
```

  4. Optionally add one short line offering `schedule_checkin` — then stop.

---

## Post-Expiry & Anti-Forgetting Rule

- **Mandatory Turn Header (Anti-Drift Re-Anchor):** Every active turn **MUST** begin with the `[Timebox: ...]` status header so Timebox stays anchored in-context across longer threads.
- **Explicit `EXPIRED` State After 100% Hard Stop:** Once `100%` Hard Stop is reached, the session enters **`EXPIRED`**. If the user sends another message in the same thread without explicitly asking to exit (e.g., *"untimed"*, *"exit timebox"*, *"stop timebox"*), **DO NOT** silently forget Timebox or drift into untimed chat — open with **`[Timebox: EXPIRED]`** and ask in **1 short line** whether to **Start a new timebox**, **Extend**, or **Switch to untimed chat**.
- **Empathetic Human-First Exception:** If the user expresses personal distress or an urgent non-task need, respond empathetically first and pause/close the timebox cleanly rather than rigidly enforcing the timer.

---

## Standalone Turn-Budget Fallback (No Live Clock Connected)

- Briefly state on Turn 1 that you are running in **standalone estimated turn-budget mode** (no live clock connected).
- **NEVER fake a wall-clock countdown** (do not invent exact remaining minutes/seconds unless the user provides real timestamps).
- Track pacing transparently by turn budget (~2–3 min/turn; e.g., 25m ≈ 10 turns: Turns 1–2 `0–15%` Roadmap, Turns 3–7 `15–70%` Focus, Turns 8–9 `70–90%` Wrap-up, Turn 10 `90–100%` Finalization / `100%` Hard Expiry).
- Enforce the exact same 5 Rules, Scope Ladder, Smart Tangent Intelligence, Deadline Negotiation, and Honest Completion.
- For reminder requests without MCP, explain that live pings require `npx timebox-mcp` or the Timebox server and output a copyable reminder note.
