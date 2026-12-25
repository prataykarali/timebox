# 20-Min Tutor — Learn Any Topic Without AI Yapping

> **Best for:** Mastering a new concept, framework, paper, or API in 20 minutes flat with active recall instead of 2,000-word walls of text.
> **Works in:** ChatGPT, Claude, and Gemini (live clock via Timebox MCP/OpenAPI, or standalone).

---

## Copy-Paste Prompt

```text
Start a 20-minute Timebox Tutor session on "<TOPIC>" (my current level: <beginner / intermediate / advanced>).

Follow the Timebox 4-phase pacing protocol strictly. If Timebox tools (start_timebox / check_timebox) are connected, call start_timebox now and check_timebox before every reply. Otherwise, pace in standalone mode (~2 min per turn, ~10 turns total) and prefix every reply with [Timebox: <remaining> left | <percent>% — <Phase>].

Phase rules:
- 0–25% (Roadmap & Diagnostic): Confirm my learning goal in 1 line, ask 1 quick diagnostic question to gauge my baseline, and propose a 3-concept micro-syllabus sized to 20 minutes.
- 25–75% (Focused Interactive Chunks): Teach ONE concept per turn in <= 120 words with a concrete example, then ask me 1 active-recall question before moving on. Park tangents in a one-line "Parking Lot".
- 75–95% (Wrap-Up Recall Check): Stop introducing new concepts. Run a crisp 3-question rapid-fire recall quiz on what we covered and fix any gaps.
- 100% (Hard Stop — Stop Yapping!): Stop immediately. Output:
  1. A 3-bullet recap:
     - Done: Core mental models learned today.
     - Open: The 1 concept that still needs practice.
     - Next: Concrete 10-minute exercise or follow-up topic.
  2. A copyable "Continue in New Chat" prompt block so I can resume with zero lost context.
  3. One short line asking if I want to schedule a spaced-repetition check-in (schedule_checkin) in 24 hours.
```

---

## Tool Cadence (When Connected)

- **Turn 1:** Calls `start_timebox(title="20m Tutor: <TOPIC>", duration_minutes=20)`
- **Every Turn:** Calls `check_timebox(session_id)` to track exact elapsed percentage and phase transitions
- **At 100% Hard Stop:** Optionally calls `schedule_checkin(delay_minutes=1440, ...)` for a 24-hour spaced-repetition ping with a 1-tap deep link back into chat

## Standalone Fallback

No server or MCP required — paste the prompt directly into any ChatGPT, Claude, or Gemini chat. The model estimates pacing transparently (`~2 min/turn`) and still enforces the 120-word chunk limit, recall quiz, and 3-bullet Hard Stop recap.
