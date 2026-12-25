# ⏱️ Timebox

**Give ChatGPT, Claude, and Gemini a real clock, 4-phase time-budgeted pacing, a hard stop so they stop yapping when time is up, and proactive check-ins.**

[![CI](https://github.com/prataykarali/timebox/actions/workflows/ci.yml/badge.svg)](https://github.com/prataykarali/timebox/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers%20Free%20Tier-F38020?logo=cloudflare&logoColor=white)](./server)
[![MCP Compatible](https://img.shields.io/badge/MCP-Streamable%20HTTP-7C3AED)](./server/src/mcp.ts)
[![OpenAPI 3.1](https://img.shields.io/badge/OpenAPI-3.1.0-6BA539)](./server/src/openapi.ts)

**[Live Interactive Demo & Site](https://prataykarali.github.io/timebox/)** · **[1-Click Skill Pack Download (`timebox-skills.zip`)](https://github.com/prataykarali/timebox/releases/latest/download/timebox-skills.zip)** · **[Launch & Marketing Kit](./marketing/LAUNCH_KIT.md)**

---

## Why Timebox?

LLMs have **no sense of time**. Ask for a 20-minute brainstorm and they will happily write 2,000-word essays for an hour, drift into tangents, and never wrap up.

**Timebox** fixes this in two modular pieces:
1. **Downloadable Skill Pack (`skills/`)** — Ready-to-paste instructions for **ChatGPT Custom GPTs**, **Claude Skills**, and **Gemini Gems** (works standalone *or* connected to the server).
2. **Free Cloudflare Worker (`server/`)** — A single zero-dependency TypeScript Worker exposing **both** an **MCP Streamable HTTP** endpoint (`/mcp`) and **OpenAPI 3.1 REST Actions** (`/openapi.json`), plus **Cron + KV** proactive check-ins that ping you on Telegram, Discord, ntfy, or a webhook with a **1-tap deep link** back into chat.

---

## The 4-Phase Pacing Model

| Phase | Elapsed | AI Behavior |
| --- | --- | --- |
| **1. Roadmap** | `0–25%` | Confirms the single goal, proposes 2–4 milestones sized to your budget, and jumps straight into Step 1. |
| **2. Focus** | `25–75%` | Works in tight, scannable interactive chunks. Parks tangents and checks the real clock between turns. |
| **3. Wrap-Up** | `75–95%` | Flags remaining time clearly. Stops opening new threads and finishes the highest-value open item. |
| **4. Hard Stop** | `100%` | **Stops yapping immediately.** Outputs a crisp **3-bullet recap** (Done / Open / Next) + a copyable **"Continue in New Chat"** prompt. |

---

## ⚡ 30-Second Setup

Choose your AI client below — each works **standalone right away** or **upgraded with live clock & proactive pings** via the free Cloudflare Worker.

<details open>
<summary><strong>ChatGPT (Custom GPT + OpenAPI Actions)</strong></summary>

1. Open [ChatGPT -> Explore GPTs -> Create](https://chatgpt.com/gpts/editor) and switch to **Configure**.
2. Name it **Timebox** and copy-paste [`skills/chatgpt/INSTRUCTIONS.md`](./skills/chatgpt/INSTRUCTIONS.md) into **Instructions**.
3. *(Optional — for real clock & proactive check-ins)* Click **Create new action -> Import from URL** and enter:
   ```text
   https://<your-worker>.workers.dev/openapi.json
   ```
   If you set `TIMEBOX_API_KEY`, choose **Authentication -> API Key -> Bearer** and paste your key.
4. Click **Save** and try: *"Start a 25-minute timebox to outline my product launch."*

</details>

<details>
<summary><strong>Claude (Claude Skills / Projects + MCP)</strong></summary>

1. Upload [`skills/claude/SKILL.md`](./skills/claude/SKILL.md) as a Claude Skill (or paste it into a Claude Project's **Custom Instructions**).
2. *(Optional — for real clock & proactive check-ins)* Add your deployed Worker's MCP endpoint in Claude / Cursor / Claude Desktop:
   ```json
   {
     "mcpServers": {
       "timebox": {
         "url": "https://<your-worker>.workers.dev/mcp",
         "headers": {
           "Authorization": "Bearer YOUR_TIMEBOX_API_KEY"
         }
       }
     }
   }
   ```
   *(Omit `headers` if you didn't set `TIMEBOX_API_KEY`.)*
3. Try: *"Start a 20-minute timebox to prep for my system design interview."*

</details>

<details>
<summary><strong>Gemini (Gemini Gems)</strong></summary>

1. Open [Gemini -> Gem manager -> New Gem](https://gemini.google.com/gems/create).
2. Name it **Timebox** and paste [`skills/gemini/INSTRUCTIONS.md`](./skills/gemini/INSTRUCTIONS.md) into **Instructions**.
3. *(Optional)* If you use Gemini CLI or an MCP bridge, point it at `https://<your-worker>.workers.dev/mcp`.
4. Save and try: *"Give me a 15-minute timebox to write my weekly update."*

</details>

---

## ☁️ Deploy to Cloudflare (Free Tier)

Everything runs inside Cloudflare Workers' free tier (100,000 requests/day, KV storage, and 1-minute Cron Triggers).

[![Deploy to Cloudflare Workers](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/prataykarali/timebox)

### CLI Deployment (2 minutes)

```bash
git clone https://github.com/prataykarali/timebox.git
cd timebox/server
npm install

# 1. Create the free KV namespace
npx wrangler kv namespace create TIMEBOX_KV
npx wrangler kv namespace create TIMEBOX_KV --preview
# Paste the returned IDs into server/wrangler.toml

# 2. (Optional) Protect your endpoints with an API key
npx wrangler secret put TIMEBOX_API_KEY

# 3. (Optional) Configure at least one proactive check-in channel
npx wrangler secret put TELEGRAM_BOT_TOKEN   # + TELEGRAM_CHAT_ID
# or:
npx wrangler secret put DISCORD_WEBHOOK_URL
# or:
npx wrangler secret put NTFY_URL             # e.g. https://ntfy.sh/my-secret-timebox
# or:
npx wrangler secret put WEBHOOK_URL          # + optional WEBHOOK_AUTH_HEADER

# 4. Deploy!
npm run deploy
```

Your server is now live with:
- **MCP Endpoint:** `https://<your-worker>.workers.dev/mcp`
- **OpenAPI 3.1 Spec:** `https://<your-worker>.workers.dev/openapi.json`
- **Health Check:** `https://<your-worker>.workers.dev/health`

### Environment Variables & Secrets

| Variable / Secret | Required | Description |
| --- | --- | --- |
| `TIMEBOX_KV` | Yes | Cloudflare KV binding storing active sessions and scheduled check-ins |
| `TIMEBOX_API_KEY` | Optional | If set, requires `Authorization: Bearer <key>` or `X-API-Key: <key>` on `/mcp` and `/api/*` |
| `DEFAULT_TIMEZONE` | Optional | Fallback IANA timezone (default: `UTC`) |
| `DEFAULT_AI_CLIENT` | Optional | Default deep-link client: `chatgpt`, `claude`, or `gemini` (default: `chatgpt`) |
| `TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHAT_ID` | Optional | Send check-ins via Telegram with a 1-tap inline button |
| `DISCORD_WEBHOOK_URL` | Optional | Send check-ins as a Discord webhook embed |
| `NTFY_URL` | Optional | Send push notifications via [ntfy.sh](https://ntfy.sh) with 1-tap click action |
| `WEBHOOK_URL` & `WEBHOOK_AUTH_HEADER` | Optional | POST JSON check-in events to any custom endpoint |

---

## 🏗️ Architecture

```text
┌─────────────────────┐   MCP (/mcp)          ┌──────────────────────────────────┐
│  Claude / Cursor    │ ────────────────────▶ │                                  │
└─────────────────────┘                       │    Timebox Cloudflare Worker     │
                                              │         (server/src/)            │
┌─────────────────────┐   OpenAPI 3.1 (/api)  │  • get_time / start / check      │
│ ChatGPT Custom GPT  │ ────────────────────▶ │  • schedule_checkin / cancel     │
└─────────────────────┘                       │  • KV (sessions + pending queue) │
                                              │  • Cron Trigger (every 1 min)    │
┌─────────────────────┐   Standalone / MCP    └───────────────┬──────────────────┘
│    Gemini Gem       │ ────────────────────▶                 │
└─────────────────────┘                                       │ Due check-ins
                                                              ▼
                                              ┌──────────────────────────────────┐
                                              │ Telegram / Discord / ntfy / Hook │
                                              │  + 1-Tap Deep Link back to AI:   │
                                              │  https://chatgpt.com/?q=...      │
                                              │  https://claude.ai/new?q=...     │
                                              │  https://gemini.google.com/...   │
                                              └──────────────────────────────────┘
```

---

## 🛠️ Tool & Endpoint Reference

| MCP Tool Name | REST Endpoint | OpenAPI `operationId` | Purpose |
| --- | --- | --- | --- |
| `get_time` | `GET /api/time?timezone=UTC` | `getTime` | Current UTC + localized IANA timezone time |
| `start_timebox` | `POST /api/timebox/start` | `startTimebox` | Start a named timebox (`title`, `duration_minutes`, optional `goal`, `timezone`) |
| `check_timebox` | `GET /api/timebox/{session_id}` | `checkTimebox` | Elapsed/remaining time, `%` elapsed, pacing phase, and guidance |
| `schedule_checkin` | `POST /api/checkins` | `scheduleCheckin` | Schedule a proactive notification (`delay_minutes` or `trigger_at`) with 1-tap AI deep link |
| `cancel_checkin` | `DELETE /api/checkins/{checkin_id}` | `cancelCheckin` | Cancel a scheduled check-in by ID |

---

## 💬 Usage Examples

### 1. Focused 25-Minute Sprint
> **You:** "Start a 25-minute timebox to design the auth flow for my SaaS."
>
> **AI (`0–25% Roadmap`):** `[Timebox: 25m left | 0% — Roadmap]`
> Goal locked: finalize the auth flow. Here's our 3-step plan: (1) Pick session vs. JWT, (2) Map OAuth + magic link edges, (3) Draft DB schema. Let's start with Step 1 — web-only or mobile clients too?

### 2. 100% Hard Stop (No Yapping)
> **AI (`100% Hard Stop`):** `[Timebox: 0m left | 100% — Hard Stop]`
> - **Done:** Selected HTTP-only cookie sessions + Google OAuth; drafted `users` and `sessions` tables.
> - **Open:** Passwordless magic-link expiration and rate limiting.
> - **Next:** Implement the `/auth/callback` route and session middleware.
>
> ```text
> Continue my Timebox session on "SaaS Auth Flow".
> Completed so far: Chose HTTP-only cookie sessions + Google OAuth and drafted users/sessions tables.
> Key context: Next.js frontend + Cloudflare Worker backend.
> Next step: Design magic-link rate limiting and /auth/callback route.
> Start a new 20-minute timebox and jump straight into it.
> ```

### 3. Proactive Check-In (Dot-Style Ping)
> **You:** "Remind me in 1 hour to review the pull request and open it in Claude."
>
> **AI:** Calls `schedule_checkin(delay_minutes=60, ai_client="claude", ...)` -> One hour later, you get a Telegram / Discord / ntfy ping with a **Continue in Claude** button pre-loaded with your exact PR review context.

---

## 🧪 Local Development & Testing

```bash
cd server
npm install
npm run typecheck         # TypeScript strict check
npm run lint              # Code hygiene lint check
npm test                  # Vitest unit tests (pacing, MCP, REST, OpenAPI, deep links, check-ins)
npm run validate:openapi  # OpenAPI 3.1 schema validation
npm run dev               # Local Wrangler dev server

# From repository root:
node scripts/validate-repo.mjs  # Skill pack + SEO/GEO/AEO & OG image checks
```

---

## Repository Structure

```text
timebox/
├── docs/                          # SEO/GEO/AEO GitHub Pages landing site & interactive playground
│   ├── index.html                 # Interactive 4-phase playground, setup tabs, OpenGraph + JSON-LD
│   ├── styles.css
│   ├── app.js
│   ├── og-image.png               # 1280x640 social preview card
│   ├── llms.txt                   # AI-readable overview (llms.txt standard)
│   ├── robots.txt
│   ├── sitemap.xml
│   └── .nojekyll
├── marketing/
│   └── LAUNCH_KIT.md              # Ready-to-paste Show HN, Reddit, X, Product Hunt & Shorts copy
├── scripts/
│   └── validate-repo.mjs          # Skill pack & SEO/OG asset validator
├── skills/
│   ├── README.md                  # Skill pack overview
│   ├── chatgpt/INSTRUCTIONS.md    # ChatGPT Custom GPT instructions
│   ├── claude/SKILL.md            # Claude Skill (YAML frontmatter + MCP rules)
│   └── gemini/INSTRUCTIONS.md     # Gemini Gem instructions
├── server/
│   ├── scripts/
│   │   ├── lint.mjs               # Code hygiene linter
│   │   └── validate-openapi.mjs   # OpenAPI 3.1 validator
│   ├── src/
│   │   ├── index.ts               # Cloudflare Worker fetch + scheduled Cron entrypoint
│   │   ├── mcp.ts                 # Streamable HTTP MCP server (/mcp)
│   │   ├── openapi.ts             # OpenAPI 3.1.0 schema (/openapi.json)
│   │   ├── tools.ts               # 5 core Timebox tools
│   │   ├── time.ts                # IANA timezone & 4-phase pacing engine
│   │   ├── deeplink.ts            # 1-tap deep-link builder (ChatGPT / Claude / Gemini)
│   │   ├── notifications.ts       # Telegram, Discord, ntfy, generic webhook + Cron processor
│   │   ├── auth.ts                # Optional Bearer / X-API-Key authentication
│   │   └── types.ts               # Shared TypeScript types
│   ├── test/                      # Comprehensive Vitest unit test suite
│   ├── package.json
│   ├── tsconfig.json
│   ├── vitest.config.ts
│   └── wrangler.toml
├── .github/workflows/
│   ├── ci.yml                     # Typecheck, lint, tests, OpenAPI & repo validation
│   ├── pages.yml                  # Automatic GitHub Pages deployment for docs/
│   └── release.yml                # Automated timebox-skills.zip release packaging
├── .gitattributes
├── .gitignore
├── LICENSE                        # MIT
└── README.md
```

---

## License

[MIT](./LICENSE) — free to use, self-host, fork, and adapt.
