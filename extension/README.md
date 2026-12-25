# ⏱️ Timebox Browser Extension (Chrome / Edge / Brave — Manifest V3)

A sleek, draggable floating **Timebox Countdown Pill** injected directly onto **ChatGPT** (`chatgpt.com` & `chat.openai.com`), **Claude** (`claude.ai`), and **Gemini** (`gemini.google.com`) — rendered inside Shadow DOM so host AI chat UIs are never broken.

## Features

- **Floating Draggable Countdown Pill:** Drag anywhere on screen; position persists across reloads and tabs.
- **Presets & Topic:** `15m`, `25m`, `45m`, `60m`, or custom minutes (`1–1440`) with an optional session topic.
- **Live 4-Phase Color-Coded Pacing:**
  - `0–25%` **Roadmap** (Sky) — Lock 1 goal and 2–4 milestones.
  - `25–75%` **Focus** (Indigo) — Tight interactive chunks; park tangents.
  - `75–95%` **Wrap-Up** (Amber) — Stop new threads; finish the highest-value open item.
  - `100%` **Hard Stop** (Rose `00:00` pulse + Hard Stop Banner) — Stop immediately with a desktop alert, 1-click Wrap-Up prompt, and Shareable Sprint Recap Card CTA.
- **Shareable "Sprint Recap Card" Generator:** Triggered at **100% Hard Stop** or on demand from the pill & toolbar popup — export a sleek 1200×630 dark card as **PNG**, **SVG**, **Copy Image**, **Share on X**, or **Copy for LinkedIn**.
- **1-Click "Wrap Up & New Chat":** Inserts the Timebox hard-stop 3-bullet recap & *"Continue in New Chat"* handoff prompt directly into the active ChatGPT, Claude, or Gemini composer (with automatic clipboard fallback + toast if the composer isn't focused).
- **Proactive Check-Ins ("Remind Me Later"):**
  - **Zero-setup local mode:** Uses `chrome.alarms` + Chrome desktop notifications. Clicking a notification opens ChatGPT, Claude, or Gemini in a new tab with your exact context pre-filled.
  - **Optional Cloudflare Worker mode:** Connect your deployed Timebox Cloudflare Worker URL & optional `TIMEBOX_API_KEY` in Settings to *also* schedule server-side check-ins (`POST /api/checkins`) for Telegram, Discord, ntfy, or webhooks.

---

## ⚡ 30-Second Install (Load Unpacked)

Works on **Google Chrome**, **Microsoft Edge**, **Brave**, **Arc**, and any Chromium browser — no build step required.

### Option A: Download Pre-Built Zip
1. Download `timebox-extension.zip` from the [latest GitHub Release](https://github.com/prataykarali/timebox/releases/latest) and unzip it.

### Option B: From This Repository
1. Clone this repository (`git clone https://github.com/prataykarali/timebox.git`).
2. Open your browser's Extensions page:
   - **Chrome:** `chrome://extensions`
   - **Edge:** `edge://extensions`
   - **Brave:** `brave://extensions`
3. Toggle **Developer mode** ON (top-right).
4. Click **Load unpacked** and select the `extension/` folder (or the unzipped `timebox-extension` folder).
5. Open [chatgpt.com](https://chatgpt.com), [claude.ai](https://claude.ai), or [gemini.google.com](https://gemini.google.com) — the floating **Timebox Countdown Pill** appears in the bottom-right corner!

---

## ☁️ Optional: Connect Your Timebox Cloudflare Worker

The extension works 100% locally out of the box. To sync proactive check-ins to your phone (Telegram, Discord, ntfy, or custom webhook):

1. Click the **Timebox** toolbar icon → **Settings** (or click **Settings** inside the expanded floating pill).
2. Enter your deployed Worker Base URL (e.g., `https://timebox-server.your-subdomain.workers.dev`).
3. If you configured `TIMEBOX_API_KEY` on your Worker, paste it into **API Key**.
4. Click **Test Worker Connection** to verify `GET /health`, then click **Save Settings**.

When configured, every **"Remind Me Later"** check-in schedules both a local Chrome notification *and* a server-side check-in on your Worker.

---

## 🧪 Local Development & Testing

```bash
cd extension
npm install
npm run validate  # Validates manifest.json (MV3, icons, scripts) & clients/**/*.json
npm test          # Runs Vitest unit tests for timer, prompts, deep links, check-ins, storage & composer
```
