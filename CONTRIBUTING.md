# Contributing to Timebox

Thanks for your interest in contributing to **Timebox**! Whether you are adding a new AI client config, a notification channel, a daily skill preset, or improving the Cloudflare Worker, Chrome/Edge extension, or local `timebox-mcp` CLI, this guide will help you get started quickly.

---

## Repository Architecture

```text
timebox/
├── cli/            # Zero-config local STDIO MCP server & `npx timebox-mcp` CLI
├── server/         # Free-tier Cloudflare Worker (Streamable HTTP /mcp + OpenAPI 3.1 /api + Cron/KV)
├── extension/      # Chrome/Edge Manifest V3 extension (floating 4-phase timer pill & handoff)
├── clients/        # 1-click MCP config templates (Claude Desktop, Cursor, Windsurf, VS Code)
├── skills/         # Core instructions for ChatGPT, Claude, Gemini + daily presets (skills/presets/)
├── docs/           # GitHub Pages landing site & interactive 4-phase playground
├── assets/         # Visual assets (animated GitHub demo SVG)
└── scripts/        # Repository-wide validation scripts (`validate-repo.mjs`)
```

---

## Local Development & Testing Workflow

### Prerequisites
- **Node.js 18+** (CI runs **Node.js 22**)
- **npm**

### 1. Fork, Clone & Branch
```bash
git clone https://github.com/<your-username>/timebox.git
cd timebox
git checkout -b feat/my-contribution
```

### 2. Run Checks & Tests Locally

#### Cloudflare Worker (`server/`)
```bash
cd server
npm ci
npm run typecheck         # Strict TypeScript check
npm run lint              # Code hygiene lint check
npm test                  # Vitest unit tests (pacing, MCP, REST, OpenAPI, deep links, check-ins)
npm run validate:openapi  # OpenAPI 3.1 schema validation
npm run dev               # Local Wrangler dev server
```

#### Chrome / Edge Extension (`extension/`)
```bash
cd extension
npm ci
npm run validate          # Manifest V3 & extension asset checks
npm test                  # Vitest unit tests
```

#### Zero-Config Local CLI (`cli/`, if present on branch)
```bash
cd cli
npm ci
npm run typecheck         # Strict TypeScript check
npm run build             # Compile ESM CLI binary to dist/bin.js
npm test                  # Vitest unit & STDIO MCP protocol tests
```

#### Root Repository Validation
```bash
node scripts/validate-repo.mjs
```

---

## How to Add Common Contributions

### 1. Adding a New AI Client
To add support for a new MCP-compatible AI client (e.g., Zed, Cline, Goose, Continue, Gemini CLI):

1. **Add a 1-click config template** under `clients/<client-slug>/` (matching the structure of `clients/cursor/mcp.json`, `clients/windsurf/mcp_config.json`, or `clients/vscode/mcp.json`).
2. **Document OS config paths** in `clients/README.md` (macOS, Windows, Linux).
3. **Optional — Deep-link support for proactive check-ins:**
   - Update `AiClient` in `server/src/types.ts`.
   - Add the URL builder and display name in `server/src/deeplink.ts` (and mirror in `cli/src/deeplink.ts` if applicable).
   - Update enum schemas in `server/src/tools.ts` and `server/src/openapi.ts`.
   - Add unit tests in `server/test/`.

### 2. Adding a New Notification Channel
Timebox currently delivers proactive check-ins via **Telegram**, **Discord**, **ntfy**, and **generic webhooks** (`server/src/notifications.ts`). To add a new channel (e.g., Slack, Pushover, Email/Resend):

1. **Update types:** Add the new channel name to `NotificationChannel` and any required env vars/secrets to `Env` in `server/src/types.ts`.
2. **Implement delivery:** Add a `case '<channel>':` handler in `deliverNotification()` inside `server/src/notifications.ts`. Keep the implementation zero-dependency using the standard Fetch API (`fetchImpl`) so it stays compatible with Cloudflare Workers free tier.
3. **Expose in tool & OpenAPI schemas:** Add the channel enum option to `schedule_checkin` in `server/src/tools.ts` and `server/src/openapi.ts`.
4. **Document configuration:** Add commented secret examples in `server/wrangler.toml`.
5. **Write unit tests:** Add mock-fetch delivery tests in `server/test/` verifying request payload, headers, deep-link inclusion, and error handling.

### 3. Adding a New Skill Preset
Daily user presets live in `skills/presets/`. To contribute a new preset:

1. Create `skills/presets/<duration>-<workflow>.md` (e.g., `skills/presets/10min-standup-prep.md`).
2. Follow the conventions of existing presets (`skills/presets/20min-tutor.md`, `45min-deep-work.md`, `15min-mock-interview.md`, `1hr-dot-checkin.md`):
   - Include a ready-to-copy fenced `text` prompt block that works in **ChatGPT**, **Claude**, and **Gemini**.
   - Enforce all **4 Timebox pacing phases** (`0–25% Roadmap`, `25–75% Focus`, `75–95% Wrap-Up`, `100% Hard Stop` with a 3-bullet recap and "Continue in New Chat" prompt).
   - Document both **Tool Cadence (When Connected)** and **Standalone Fallback**.
3. Add a row for your preset in `skills/presets/README.md`.

---

## Code Style & Guidelines

- **Zero unnecessary runtime dependencies:** Keep `server/`, `extension/`, and `cli/` lightweight and fast.
- **Strict TypeScript:** No `any` leaks; `npm run typecheck` must pass cleanly.
- **Small, focused PRs:** Keep changes scoped to a single feature, preset, or bug fix.
- **Tests required for behavior changes:** Add or update Vitest tests for any new server, CLI, or extension logic.

---

## Submitting a Pull Request

1. Ensure all relevant test and validation commands pass locally.
2. Push your branch and open a Pull Request against `main`, filling out `.github/PULL_REQUEST_TEMPLATE.md`.
3. Include screenshots or terminal output when changing UI, extension views, or visual assets.

Thank you for helping make AI chats respect everyone's time!
