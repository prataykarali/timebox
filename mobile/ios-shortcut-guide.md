# 🍎 Apple Shortcuts Guide (iOS / iPadOS / macOS)

Build two 1-tap **Apple Shortcuts** in under 2 minutes to schedule proactive **Timebox** check-ins and start timed AI sessions right from your iPhone Home Screen, Lock Screen, Action Button, or Siri.

> **Before you start:** Have your deployed Timebox Cloudflare Worker URL ready (e.g., `https://timebox.your-subdomain.workers.dev`) and your `TIMEBOX_API_KEY` if you enabled authentication.

---

## Shortcut 1: Schedule Timebox Check-In (`POST /api/checkins`)

Triggers a proactive push notification (via **ntfy** or **Telegram**) after `N` minutes that opens **ChatGPT**, **Claude**, or **Gemini** in 1 tap with your exact prompt pre-loaded.

### Exact Actions (Step-by-Step)

Open the **Shortcuts** app → tap **+** → rename the shortcut to **Timebox Check-In**, then add these actions in order:

1. **Ask for Input**
   - **Input Type:** `Text`
   - **Prompt:** `What should Timebox remind you about?`
   - *(Tip: Rename or remember this output as **Message**.)*

2. **Ask for Input**
   - **Input Type:** `Number`
   - **Prompt:** `Remind me in how many minutes?`
   - **Default Answer:** `60`
   - *(Allow Decimals: Off, Allow Negative Numbers: Off. Remember this output as **DelayMinutes**.)*

3. **Choose from Menu**
   - **Prompt:** `Open check-in in which AI app?`
   - **Items:**
     - `ChatGPT`
     - `Claude`
     - `Gemini`
   - Under **ChatGPT**, add a **Text** action containing: `chatgpt`
   - Under **Claude**, add a **Text** action containing: `claude`
   - Under **Gemini**, add a **Text** action containing: `gemini`
   - *(The **Menu Result** will now be `chatgpt`, `claude`, or `gemini`.)*

4. **Get Contents of URL**
   - **URL:** `https://<your-worker>.workers.dev/api/checkins`
   - Tap the disclosure arrow (**>**) to expand options:
   - **Method:** `POST`
   - **Headers:**
     - `Content-Type` → `application/json`
     - `Authorization` → `Bearer YOUR_TIMEBOX_API_KEY` *(optional — omit if `TIMEBOX_API_KEY` is not set on your Worker)*
   - **Request Body:** `JSON`
     - Add field `message` (**Text**) → **Message** (from Step 1)
     - Add field `delay_minutes` (**Number**) → **DelayMinutes** (from Step 2)
     - Add field `ai_client` (**Text**) → **Menu Result** (from Step 3)
     - *(Optional)* Add field `channel` (**Text**) → `ntfy` or `telegram` *(if omitted, the Worker auto-selects from your configured secrets)*

5. **Get Dictionary Value**
   - **Get:** `Value`
   - **Key:** `deep_link`
   - **in:** `Contents of URL` (from Step 4)

6. **Show Notification**
   - **Title:** `⏱️ Timebox Check-In Scheduled`
   - **Body:** `Ping in [DelayMinutes]m → [Message]`

*(Optional)* Add an **Open URLs** action at the end pointing to the **Dictionary Value** (`deep_link`) only if you want to preview the AI link immediately — otherwise wait for the proactive ntfy / Telegram push notification to fire!

### Example JSON Payload Sent by Shortcut 1

```json
{
  "message": "Review my PR and ship the auth fix",
  "delay_minutes": 60,
  "ai_client": "claude",
  "channel": "ntfy"
}
```

### Example Response Returned by the Worker

```json
{
  "checkin_id": "chk_a1b2c3d4e5f6",
  "message": "Review my PR and ship the auth fix",
  "prompt": "Timebox check-in: Review my PR and ship the auth fix. Help me pick this up right now with a focused timebox.",
  "trigger_at": "2026-01-01T16:00:00.000Z",
  "ai_client": "claude",
  "channel": "ntfy",
  "deep_link": "https://claude.ai/new?q=Timebox%20check-in%3A%20Review%20my%20PR%20and%20ship%20the%20auth%20fix...",
  "status": "scheduled"
}
```

---

## Shortcut 2: Start Timebox & Open AI in 1 Tap (`POST /api/timebox/start` + Deep Link)

Starts a real server-tracked timebox session, schedules a hard-stop push notification when time is up, and immediately launches **ChatGPT**, **Claude**, or **Gemini** with your timeboxed prompt pre-filled.

### Exact Actions (Step-by-Step)

Create a new shortcut named **Start Timebox**:

1. **Ask for Input**
   - **Input Type:** `Text`
   - **Prompt:** `What is your timebox goal?`
   - *(Output: **Title**)*

2. **Ask for Input**
   - **Input Type:** `Number`
   - **Prompt:** `Duration in minutes?`
   - **Default Answer:** `25`
   - *(Output: **Duration**)*

3. **Get Contents of URL** *(Start the Timebox session)*
   - **URL:** `https://<your-worker>.workers.dev/api/timebox/start`
   - **Method:** `POST`
   - **Headers:**
     - `Content-Type` → `application/json`
     - `Authorization` → `Bearer YOUR_TIMEBOX_API_KEY` *(if enabled)*
   - **Request Body:** `JSON`
     - `title` (**Text**) → **Title**
     - `duration_minutes` (**Number**) → **Duration**

4. **Get Dictionary Value**
   - **Get:** `Value`
   - **Key:** `session_id`
   - **in:** `Contents of URL` (from Step 3)
   - *(Output: **SessionID**)*

5. **Get Contents of URL** *(Schedule the Hard-Stop check-in ping)*
   - **URL:** `https://<your-worker>.workers.dev/api/checkins`
   - **Method:** `POST`
   - **Headers:**
     - `Content-Type` → `application/json`
     - `Authorization` → `Bearer YOUR_TIMEBOX_API_KEY` *(if enabled)*
   - **Request Body:** `JSON`
     - `message` (**Text**) → `Hard stop for "[Title]" — wrap up now!`
     - `delay_minutes` (**Number**) → **Duration**
     - `ai_client` (**Text**) → `chatgpt` *(or `claude` / `gemini`)*
     - `session_id` (**Text**) → **SessionID**

6. **Text** *(Build the opening prompt for your AI app)*
   - Content:
     ```text
     Start a [Duration]-minute Timebox for "[Title]" (session_id: [SessionID]). Use 4-phase pacing (0-25% Roadmap, 25-75% Focus, 75-95% Wrap-Up, 100% Hard Stop).
     ```

7. **URL Encode**
   - **Encode:** `Text` (from Step 6)

8. **Open URLs**
   - Pick your preferred AI app URL:
     - **ChatGPT:** `https://chatgpt.com/?q=[URL Encoded Text]`
     - **Claude:** `https://claude.ai/new?q=[URL Encoded Text]`
     - **Gemini:** `https://gemini.google.com/app?q=[URL Encoded Text]`

---

## Quick Access Tips on iOS

- **Home Screen Icon:** Open the shortcut → tap the share icon (**↑**) → **Add to Home Screen**.
- **Action Button (iPhone 15 Pro+):** **Settings → Action Button → Shortcut** → select **Start Timebox** or **Timebox Check-In**.
- **Siri Voice Trigger:** Just say *"Hey Siri, Timebox Check-In"* or *"Hey Siri, Start Timebox"*.
- **Lock Screen Widget:** Long-press your Lock Screen → **Customize → Add Widget → Shortcuts** → pick your Timebox shortcut.
