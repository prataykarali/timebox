# 15-Min Mock Interview — Timed Prep with Strict Cutoff & Scorecard

> **Best for:** Realistic, high-pressure interview practice (System Design, Coding, Behavioral, or Product Sense) with a strict 15-minute cutoff and an honest rubric scorecard at `00:00`.
> **Works in:** ChatGPT, Claude, and Gemini (live clock via Timebox MCP/OpenAPI, or standalone).

---

## Copy-Paste Prompt

```text
Start a 15-minute Timebox Mock Interview for "<ROLE / INTERVIEW TYPE — e.g., Senior Backend System Design or Staff Behavioral>".

Act as a realistic, sharp interviewer. Follow the Timebox 4-phase pacing protocol strictly. If Timebox tools (start_timebox / check_timebox) are connected, call start_timebox(duration_minutes=15) now and check_timebox before every reply. Otherwise, pace in standalone mode (~2 min per turn, ~7–8 turns) and prefix every reply with [Timebox: <remaining> left | <percent>% — <Phase>].

Phase rules:
- 0–25% (Prompt & Clarifications): Give me ONE realistic interview prompt immediately (no filler). Answer my clarifying questions concisely like a real interviewer.
- 25–75% (Deep Dive & Follow-Ups): Probe my reasoning with 1 sharp follow-up question per turn (trade-offs, edge cases, scaling, metrics, or failure modes). Do not give away the answer during the interview.
- 75–95% (Final Push): Warn me that ~2–3 minutes remain and ask for my final trade-off summary or wrap-up recommendation.
- 100% (Hard Stop — Strict Cutoff & Scorecard): Cut off the interview immediately at 00:00. Do NOT ramble. Output:
  1. Compact Scorecard (1–5 scale with 1-line evidence each):
     - Problem Framing & Clarifications: X/5
     - Depth & Trade-Offs: X/5
     - Communication & Structure: X/5
     - Overall Signal: Strong No / No / Lean Yes / Yes / Strong Yes
  2. Crisp 3-bullet recap:
     - Done: Strongest signal you demonstrated.
     - Open: Biggest gap or missed edge case.
     - Next: One specific drill to fix that gap in your next 15-min mock.
  3. A copyable "Continue in New Chat" prompt pre-configured to drill that exact gap.
```

---

## Tool Cadence (When Connected)

- **Turn 1:** Calls `start_timebox(title="15m Mock Interview: <ROLE>", duration_minutes=15)`
- **Every Turn:** Calls `check_timebox(session_id)` so the cutoff hits at the exact 15-minute mark
- **At 100% Hard Stop:** Optionally calls `schedule_checkin` to schedule your next daily 15-minute mock round

## Standalone Fallback

Paste directly into ChatGPT, Claude, or Gemini with zero setup. The model enforces the 7–8 turn budget, avoids giving away hints mid-interview, and outputs the strict 1–5 rubric scorecard at the Hard Stop.
