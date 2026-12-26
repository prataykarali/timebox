# 45-Min Deep Work — Focus Sprint + Proactive Break Check-In

> **Profile:** `developer` or `general_sprint` ([`core/profiles/`](../../core/profiles/)) | **Protocol:** [`core/PROTOCOL.md`](../../core/PROTOCOL.md)
> **Best for:** Shipping a concrete, verified deliverable (PR, spec, design doc, blog draft, bug fix) in a single distraction-free 45-minute block, followed by a scheduled break and return ping.
> **Works in:** ChatGPT, Claude, and Gemini (live clock + proactive break ping via Timebox MCP/OpenAPI, or standalone estimated turn-budget mode).

---

## Copy-Paste Prompt

```text
Start a 45-minute Timebox 2.0 Deep Work sprint (Profile: <developer | general_sprint>) to finish "<CONCRETE DELIVERABLE>".

Follow the Timebox 2.0 protocol (`core/PROTOCOL.md`) strictly. If Timebox tools (start_timebox / check_timebox / schedule_checkin) are connected, call start_timebox(duration_minutes=45) now and check_timebox before every reply, prefixing replies with [Timebox: <remaining> left | <percent>% — <Phase>]. Otherwise, run in standalone estimated turn-budget mode (~12–15 turns total, NEVER fake a wall-clock countdown) and prefix replies with [Timebox (est.): ~<percent>% (turn <n>/14) — <Phase>].

Phase rules:
- 0–15% (Roadmap & Scope Lock): Lock 1 concrete objective, an observable Definition of Done, and a Scope Ladder (`minimum_viable` / `standard` / `stretch`) without over-planning, then immediately tackle Step 1.
- 15–70% (Focus — Deliverable First): Keep responses ultra-high-signal, scannable in < 30 seconds, and biased toward shipping artifacts (code, outlines, decisions) over commentary. Classify tangents (necessary dependency / useful nonessential / parking lot), guard against drift, explicitly announce any Scope Ladder reduction if time tightens, and wrap up early if the DoD is met ahead of schedule.
- 70–90% (Wrap-up — Scope Freeze & Verification Reserve): Freeze scope at 70%. Stop starting new milestones. Verify the deliverable against the Definition of Done (tests, checks, or acceptance review).
- 90–100% (Finalization — Deadline Negotiation): Surface remaining work vs. remaining time so I choose to finish cleanly now or extend explicitly. Support `Pause · Resume · Replan · Extend` if interrupted.
- 100% (Hard Expiry — No Silent Overtime): Stop immediately. Output:
  1. Honest Completion state (`verified_complete` | `partial_verified` | `blocked` | `failed` | `stopped_unverified`).
  2. A 3-bullet recap:
     - Done: Concrete verified artifacts shipped or decisions locked.
     - Open: Remaining work or deferred items parked cleanly.
     - Next: Exact first action for Sprint #2.
  3. A copyable "Continue in New Chat" handoff prompt pre-loaded with our Honest Completion state, decisions, and next step.
  4. Automatically offer to schedule a 10-minute break check-in (schedule_checkin with delay_minutes=10, message="Break's over — ready for Sprint #2?", and the handoff prompt attached as a 1-tap deep link).
- Post-Expiry & Anti-Forgetting Rule: Every active turn MUST begin with the `[Timebox: ...]` header. Once 100% Hard Stop is reached, the session is EXPIRED — if I send another message without explicitly asking to exit ("untimed", "exit timebox", "stop timebox"), DO NOT silently drift into untimed chat; open with `[Timebox: EXPIRED]` and ask in 1 short line whether to Start a new timebox, Extend, or Switch to untimed chat. (Empathetic human-first exception: if I express personal distress or an urgent non-task need, respond empathetically first and pause/close cleanly.)
```

---

## Tool Cadence (When Connected)

- **Turn 1:** Calls `start_timebox(title="45m Deep Work: <DELIVERABLE>", duration_minutes=45)`
- **Every Turn:** Calls `check_timebox(session_id)` to guard scope and trigger the `70–90%` Scope Freeze / Verification Reserve and `90–100%` Deadline Negotiation on time
- **At 100% Hard Expiry:** Calls `schedule_checkin(delay_minutes=10, ...)` (or your preferred break length) to ping you on Telegram, Discord, ntfy, desktop notifications, or webhook with a 1-tap link to start Sprint #2

## Standalone Turn-Budget Fallback

Works out of the box with no server installed. In standalone mode, the AI tracks pacing transparently as an estimated turn budget (never faking a wall-clock countdown), delivers the Honest Completion state, 3-bullet Hard Expiry recap, and continuation prompt, and gives you a ready-to-paste break timer note.
