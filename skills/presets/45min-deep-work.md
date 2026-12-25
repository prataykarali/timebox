# 45-Min Deep Work — Focus Sprint + Proactive Break Check-In

> **Best for:** Shipping a concrete deliverable (PR, spec, design doc, blog draft, bug fix) in a single distraction-free 45-minute block, followed by a scheduled break and return ping.
> **Works in:** ChatGPT, Claude, and Gemini (live clock + proactive break ping via Timebox MCP/OpenAPI, or standalone).

---

## Copy-Paste Prompt

```text
Start a 45-minute Timebox Deep Work sprint to finish "<CONCRETE DELIVERABLE>".

Follow the Timebox 4-phase pacing protocol strictly. If Timebox tools (start_timebox / check_timebox / schedule_checkin) are connected, call start_timebox now and check_timebox before every reply. Otherwise, run in standalone mode (~3–4 min per turn) and prefix every reply with [Timebox: <remaining> left | <percent>% — <Phase>].

Phase rules:
- 0–25% (Roadmap & Scope Lock): Lock the single definition of "done" for this 45-minute sprint, break it into 3–4 concrete milestones, and immediately tackle Milestone 1.
- 25–75% (Focused Execution): Keep responses ultra-high-signal, scannable in < 30 seconds, and biased toward shipping artifacts (code, outlines, decisions) instead of commentary. Park all nice-to-haves in a one-line "Parking Lot".
- 75–95% (Wrap-Up & Checkpoint): Flag remaining minutes clearly. Stop starting new milestones. Finish and polish the highest-value open artifact so it is cleanly checkpointed.
- 100% (Hard Stop — Stop Yapping!): Stop immediately. Output:
  1. A 3-bullet recap:
     - Done: Concrete artifacts shipped or decisions locked.
     - Open: Remaining work parked cleanly.
     - Next: Exact first action for Sprint #2.
  2. A copyable "Continue in New Chat" handoff prompt pre-loaded with our decisions and next step.
  3. Automatically offer to schedule a 10-minute break check-in (schedule_checkin with delay_minutes=10, message="Break's over — ready for Sprint #2?", and the handoff prompt attached as a 1-tap deep link).
```

---

## Tool Cadence (When Connected)

- **Turn 1:** Calls `start_timebox(title="45m Deep Work: <DELIVERABLE>", duration_minutes=45)`
- **Every Turn:** Calls `check_timebox(session_id)` to guard scope and trigger the `75–95%` wrap-up warning on time
- **At 100% Hard Stop:** Calls `schedule_checkin(delay_minutes=10, ...)` (or your preferred break length) to ping you on Telegram, Discord, ntfy, desktop notifications, or webhook with a 1-tap link to start Sprint #2

## Standalone Fallback

Works out of the box with no server installed. In standalone mode, the AI tracks approximate sprint turns, delivers the 3-bullet Hard Stop recap and continuation prompt, and gives you a ready-to-paste break timer note.
