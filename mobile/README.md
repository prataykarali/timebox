# 📱 Mobile Support (iOS & Android) — ChatGPT, Claude & Gemini

Take **Timebox** on your phone. Get **proactive push check-in notifications** on **iOS** and **Android** that open **ChatGPT**, **Claude**, or **Gemini** in **1 tap** with your exact context pre-loaded — plus 1-tap Home Screen shortcuts to start a timebox or schedule a check-in without opening a laptop.

---

## How 1-Tap Mobile Deep Links Work

When a scheduled check-in fires from your **Timebox Cloudflare Worker** (`server/`), the Worker's 1-minute Cron job delivers a push notification via **ntfy** or **Telegram** containing a pre-filled deep link for your chosen AI app:

| AI Client (`ai_client`) | 1-Tap Deep Link Format | Mobile Behavior (iOS & Android) |
| --- | --- | --- |
| **ChatGPT** (`chatgpt`) | `https://chatgpt.com/?q=<encoded_prompt>` | Opens the **ChatGPT** mobile app (via Universal Links / App Links) or mobile webview with your prompt pre-filled |
| **Claude** (`claude`) | `https://claude.ai/new?q=<encoded_prompt>` | Opens the **Claude** mobile app or mobile webview straight into a new chat with your prompt pre-filled |
| **Gemini** (`gemini`) | `https://gemini.google.com/app?q=<encoded_prompt>` | Opens the **Gemini** mobile app or mobile webview with your prompt pre-filled |

- **On ntfy:** The Worker sets both `Click: <deep_link>` and `Actions: view, Open <Client>, <deep_link>`, so tapping the notification (or its action button) jumps straight into your AI app in 1 tap.
- **On Telegram:** The Worker sends an inline button (`Continue in ChatGPT` / `Continue in Claude` / `Continue in Gemini`) linked directly to `<deep_link>`.

---

## Prerequisites (1 Minute)

1. Deploy your free-tier **Timebox Cloudflare Worker** (see [`../README.md#deploy-to-cloudflare-free-tier`](../README.md#deploy-to-cloudflare-free-tier)).
2. Configure at least one mobile push secret on your Worker:
   - **ntfy (Recommended — zero account needed):**
     ```bash
     npx wrangler secret put NTFY_URL
     # Example: https://ntfy.sh/my-secret-timebox-topic-9x4k
     ```
   - **Telegram (Alternative — works great on both iOS & Android):**
     ```bash
     npx wrangler secret put TELEGRAM_BOT_TOKEN
     npx wrangler secret put TELEGRAM_CHAT_ID
     ```
3. *(Optional)* Set `DEFAULT_AI_CLIENT` (`chatgpt`, `claude`, or `gemini`) in `server/wrangler.toml` and `TIMEBOX_API_KEY` via `npx wrangler secret put TIMEBOX_API_KEY`.

Verify your Worker is reachable from your phone browser:

```text
https://<your-worker>.workers.dev/health
```

Expected response: `{ "status": "ok", "service": "timebox-server", "timestamp": "..." }`.

---

## 🍎 iOS Setup (2 Minutes) — Apple Shortcuts + ntfy / Telegram

### Step 1: Receive Proactive Check-In Notifications

Choose **either** ntfy or Telegram:

- **Option A — ntfy (Fastest):**
  1. Install the free **ntfy** app from the [Apple App Store](https://apps.apple.com/us/app/ntfy/id1625396347).
  2. Tap **+** → enter the exact topic name from your `NTFY_URL` secret (e.g., `my-secret-timebox-topic-9x4k`) → **Subscribe**.
  3. Allow notifications when prompted. When a check-in fires, tap the notification to open **ChatGPT**, **Claude**, or **Gemini** in 1 tap.
- **Option B — Telegram:**
  1. Install **Telegram** on iOS and send `/start` to your Timebox bot.
  2. When a check-in fires, tap the **Continue in ChatGPT / Claude / Gemini** inline button.

### Step 2: Add 1-Tap Apple Shortcuts (Home Screen / Action Button / Siri)

Follow the exact step-by-step actions in **[`ios-shortcut-guide.md`](./ios-shortcut-guide.md)** to create:

1. **Schedule Timebox Check-In** — Prompts for reminder text, delay in minutes, and AI app (`chatgpt` / `claude` / `gemini`), calls `POST /api/checkins`, and confirms with a local notification.
2. **Start Timebox & Open AI** — Prompts for task title & duration, calls `POST /api/timebox/start` (plus optional hard-stop check-in via `POST /api/checkins`), and immediately deep-links into ChatGPT, Claude, or Gemini.

---

## 🤖 Android Setup — `AlarmManager` Companion App or ntfy + HTTP Shortcuts

### Option 1: Native Android `AlarmManager` Companion (`mobile/android-companion/`)

For reliable local countdown alarms that wake your phone even when locked or offline (and survive device reboots via `ACTION_BOOT_COMPLETED`), build the Kotlin companion app in **[`android-companion/`](./android-companion/README.md)**:
- Uses Android `AlarmManager` (`setExactAndAllowWhileIdle` with graceful inexact fallback).
- Fires a high-priority local notification with a 1-tap **Resume Session** `PendingIntent` opening your secret-free Level 2 `resume_link` in **ChatGPT**, **Claude**, or **Gemini**.

### Option 2: Zero-Build Setup (2 Minutes) — ntfy + HTTP Shortcuts

#### Step 1: Receive Proactive Check-In Notifications

1. Install the free open-source **ntfy** app from [Google Play](https://play.google.com/store/apps/details?id=io.heckel.ntfy) or [F-Droid](https://f-droid.org/en/packages/io.heckel.ntfy/).
2. Tap **+** → subscribe to your secret topic from `NTFY_URL` (e.g., `my-secret-timebox-topic-9x4k`).
3. *(Optional)* Disable battery optimization for ntfy so push notifications arrive on the exact minute.
4. *(Alternative)* Use **Telegram** with `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID` for inline 1-tap deep-link buttons.

### Step 2: Import the Ready-Made HTTP Shortcuts Config

1. Install the free open-source **HTTP Shortcuts** app from [Google Play](https://play.google.com/store/apps/details?id=ch.rmy.android.http_shortcuts) or [F-Droid](https://f-droid.org/en/packages/ch.rmy.android.http_shortcuts/).
2. Download **[`android-http-shortcuts.json`](./android-http-shortcuts.json)** to your phone (or copy its raw GitHub URL).
3. In **HTTP Shortcuts**, open the menu (**⋮**) → **Import / Export** → **Import from File** (or **Import from URL**) and select `android-http-shortcuts.json`.
4. Open the menu (**⋮**) → **Variables** and update two constants:
   - `timebox_worker_url`: Your deployed Worker base URL (e.g., `https://timebox.your-subdomain.workers.dev`, no trailing slash).
   - `timebox_api_key`: Your `TIMEBOX_API_KEY` secret *(if you did not configure `TIMEBOX_API_KEY` on your Worker, leave it as-is — the server ignores the header when auth is disabled)*.
5. Long-press any shortcut (**Start Timebox** or **Schedule AI Check-In**) → **Place on Home Screen** for 1-tap access.

---

## 🔌 Server Endpoints Used by Mobile

All mobile configs call the exact REST endpoints exposed by [`server/src/index.ts`](../server/src/index.ts) and [`server/src/tools.ts`](../server/src/tools.ts):

| Action | Method & Path | Required JSON Fields | Optional JSON Fields |
| --- | --- | --- | --- |
| **Start Timebox** | `POST /api/timebox/start` | `title` (string), `duration_minutes` (number, `1`–`1440`) | `goal` (string), `timezone` (IANA string, default `UTC`) |
| **Check Timebox** | `GET /api/timebox/{session_id}` | — | Query `?timezone=America/New_York` |
| **Schedule Check-In** | `POST /api/checkins` | `message` (string) + either `delay_minutes` (`1`–`43200`) or `trigger_at` (ISO-8601 UTC) | `prompt` (string), `ai_client` (`chatgpt` \| `claude` \| `gemini`), `channel` (`ntfy` \| `telegram` \| `discord` \| `webhook`), `target` (string), `session_id` (string) |
| **Cancel Check-In** | `DELETE /api/checkins/{checkin_id}` | — | — |
| **Health Check** | `GET /health` | — | — |

**Authentication Header** *(only enforced if `TIMEBOX_API_KEY` is configured on the Worker)*:
- `Authorization: Bearer <TIMEBOX_API_KEY>` **or** `X-API-Key: <TIMEBOX_API_KEY>`

---

## 🛠️ Troubleshooting

- **401 Unauthorized:** Ensure your `Authorization: Bearer <TIMEBOX_API_KEY>` header (or `timebox_api_key` variable) matches the `TIMEBOX_API_KEY` secret on Cloudflare Workers.
- **Deep link opens the browser instead of the native app:** Make sure the ChatGPT, Claude, or Gemini app is installed and updated. On iOS, long-press the link and choose **Open in ChatGPT / Claude / Gemini** once to associate Universal Links.
- **Check-in arrives up to ~60 seconds after `trigger_at`:** Cloudflare Workers Cron triggers run once per minute (`* * * * *`), so delivery occurs on the next minute tick.
- **ntfy topic privacy:** Anyone who guesses a public `ntfy.sh` topic name can read or post to it. Always use a long, random topic name (e.g., `timebox-8f3c9b2e4a1d`) or self-host ntfy.

---

## Files in This Folder

- [`README.md`](./README.md) — iOS & Android setup guide (this file)
- [`android-companion/`](./android-companion/README.md) — Native Android Kotlin `AlarmManager` companion app scaffold
- [`ios-shortcut-guide.md`](./ios-shortcut-guide.md) — Exact Apple Shortcuts actions step-by-step
- [`android-http-shortcuts.json`](./android-http-shortcuts.json) — Ready-to-import Android HTTP Shortcuts config
