# 1-Hour "Free Dot" Check-In — Proactive Reminder & Follow-Up Prompt

> **Profile:** `general_sprint` ([`core/profiles/general-sprint.md`](../../core/profiles/general-sprint.md)) | **Protocol:** [`core/PROTOCOL.md`](../../core/PROTOCOL.md)
> **Best for:** Turning ChatGPT, Claude, or Gemini into a proactive personal companion (like Dot) that pings you in 1 hour — on Telegram, Discord, ntfy, desktop notifications, or webhook — with a 1-tap deep link pre-loaded with your exact context.
> **Works in:** ChatGPT, Claude, and Gemini (proactive delivery via Timebox MCP CLI or Cloudflare Worker; copyable reminder fallback in standalone mode).

---

## Copy-Paste Prompt

```text
I'm stepping away to work on "<TASK OR GOAL>" for the next hour.

Set up a proactive 1-hour Timebox check-in ("Free Dot" style):
1. Call get_time (if connected) to anchor to my real local clock.
2. Ask me at most ONE quick clarifying question ONLY if my goal is unclear — otherwise skip straight to scheduling.
3. Call schedule_checkin with:
   - delay_minutes: 60
   - message: A short, motivating check-in ping referencing "<TASK OR GOAL>"
   - prompt: A ready-to-run follow-up prompt that asks how "<TASK OR GOAL>" went, captures 1 blocker, and starts a crisp 10-minute Timebox debrief (enforcing the mandatory `[Timebox: ...]` turn header, `[Timebox: EXPIRED]` post-expiry state after 100% unless explicitly exited, and empathetic human-first exception)
   - ai_client: "<chatgpt | claude | gemini>" (match the client we are using right now)
4. Confirm in 3 short lines:
   - Scheduled trigger time (local + UTC)
   - Check-in ID (so I can cancel or reschedule with cancel_checkin)
   - The exact 1-tap deep link that will open when the ping arrives

Keep your reply under 60 words. No fluff.

(Standalone fallback: If schedule_checkin is not connected, tell me briefly that proactive pings require `npx timebox-mcp` or the free Timebox Cloudflare Worker, and give me a 1-line calendar/reminder note + the copyable follow-up prompt to paste back in 1 hour.)
```

---

## Tool Cadence (When Connected)

- **Anchor Clock:** Calls `get_time(timezone=...)` to confirm exact local time
- **Schedule Ping:** Calls `schedule_checkin(delay_minutes=60, message=..., prompt=..., ai_client=...)`
- **Modify / Cancel:** Calls `cancel_checkin(checkin_id=...)` if plans change
- **1 Hour Later:** Timebox delivers a notification with a **1-tap deep link** (`https://chatgpt.com/?q=...`, `https://claude.ai/new?q=...`, or `https://gemini.google.com/app?q=...`) that opens a fresh chat pre-loaded with your follow-up debrief prompt

## Quick Variations

- **30-minute accountability ping:** Change `delay_minutes: 60` → `delay_minutes: 30`
- **End-of-day shutdown debrief:** Ask *"Check `get_time` and schedule my check-in for 5:30 PM local time (`trigger_at`) to run a 10-minute daily wrap-up."*
