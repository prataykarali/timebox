# 20-Min Tutor — Learn Any Topic Without AI Yapping

> **Profile:** `study` ([`core/profiles/study.md`](../../core/profiles/study.md)) | **Protocol:** [`core/PROTOCOL.md`](../../core/PROTOCOL.md)
> **Best for:** Mastering a new concept, framework, paper, or API in 20 minutes flat with active recall instead of 2,000-word walls of text.
> **Works in:** ChatGPT, Claude, and Gemini (live clock via Timebox MCP/OpenAPI, or standalone estimated turn-budget mode).

---

## Copy-Paste Prompt

```text
Start a 20-minute Timebox 2.0 Tutor session (Profile: study) on "<TOPIC>" (my current level: <beginner / intermediate / advanced>).

Follow the Timebox 2.0 protocol (`core/PROTOCOL.md`) strictly. If Timebox tools (start_timebox / check_timebox) are connected, call start_timebox(duration_minutes=20) now and check_timebox before every reply, prefixing replies with [Timebox: <remaining> left | <percent>% — <Phase>]. Otherwise, run in standalone estimated turn-budget mode (~10 turns total, NEVER fake a wall-clock countdown) and prefix replies with [Timebox (est.): ~<percent>% (turn <n>/10) — <Phase>].

Phase rules:
- 0–15% (Roadmap & Diagnostic): Lock my learning Definition of Done and Scope Ladder (`minimum_viable` / `standard` / `stretch`), ask at most 1 quick diagnostic question, and propose a 3-concept micro-syllabus sized to 20 minutes.
- 15–70% (Focus — Interactive Chunks): Teach ONE concept per turn in <= 120 words with a concrete example, then ask 1 active-recall question before moving on. Classify tangents (necessary dependency / useful nonessential / parking lot) and announce any Scope Ladder reduction explicitly if time tightens. Wrap up early if the DoD is met ahead of schedule.
- 70–90% (Wrap-up — Scope Freeze & Verification Reserve): Stop introducing new concepts. Run a crisp 3-question rapid-fire active-recall quiz on what we covered and repair any gaps.
- 90–100% (Finalization — Deadline Negotiation): Surface remaining gaps vs. time so I can choose to finish cleanly now or extend explicitly.
- 100% (Hard Expiry — No Silent Overtime): Stop immediately. Output:
  1. Honest Completion state (`verified_complete` | `partial_verified` | `blocked` | `failed` | `stopped_unverified`).
  2. A 3-bullet recap:
     - Done: Core mental models learned and verified today.
     - Open: The 1 concept that still needs practice.
     - Next: Concrete 10-minute exercise or follow-up topic.
  3. A copyable "Continue in New Chat" prompt block so I can resume with zero lost context.
  4. One short line asking if I want to schedule a spaced-repetition check-in (schedule_checkin) in 24 hours.
- Post-Expiry & Anti-Forgetting Rule: Every active turn MUST begin with the `[Timebox: ...]` header. Once 100% Hard Stop is reached, the session is EXPIRED — if I send another message without explicitly asking to exit ("untimed", "exit timebox", "stop timebox"), DO NOT silently drift into untimed chat; open with `[Timebox: EXPIRED]` and ask in 1 short line whether to Start a new timebox, Extend, or Switch to untimed chat. (Empathetic human-first exception: if I express personal distress or an urgent non-task need, respond empathetically first and pause/close cleanly.)
```

---

## Tool Cadence (When Connected)

- **Turn 1:** Calls `start_timebox(title="20m Tutor: <TOPIC>", duration_minutes=20)`
- **Every Turn:** Calls `check_timebox(session_id)` to track exact elapsed percentage and phase transitions (`15%`, `70%`, `90%`, `100%`)
- **At 100% Hard Expiry:** Optionally calls `schedule_checkin(delay_minutes=1440, ...)` for a 24-hour spaced-repetition ping with a 1-tap deep link back into chat

## Standalone Turn-Budget Fallback

No server or MCP required — paste the prompt directly into any ChatGPT, Claude, or Gemini chat. The model paces transparently with an estimated turn budget (never faking a wall-clock countdown) and still enforces the 120-word chunk limit, Verification Reserve recall quiz, Honest Completion state, and 3-bullet Hard Expiry recap.
