# 🌍 Timebox Awesome-List & Community Distribution Pack

Ready-to-copy Pull Request titles, descriptions, and formatted list entries for the highest-signal open-source directories, plus a post-merge launch & distribution checklist.

> **Repository:** `https://github.com/prataykarali/timebox`
> **Live Demo & Docs:** `https://prataykarali.github.io/timebox/`
> **License:** MIT

---

## 1. `awesome-mcp-servers`

Common targets: `punkpeye/awesome-mcp-servers`, `wong2/awesome-mcp-servers`, `appcypher/awesome-mcp-servers`.

### Suggested Section
`Productivity` or `Time & Scheduling` (or `Communication` / `Personal Assistants`).

### Formatted Markdown Entry
```markdown
- [prataykarali/timebox](https://github.com/prataykarali/timebox) 📇 ☁️ - Real wall-clock awareness, 4-phase time-budgeted pacing (0–25% Roadmap, 25–75% Focus, 75–95% Wrap-Up, 100% Hard Stop), and proactive Cron + KV check-ins with 1-tap deep links back into ChatGPT, Claude, and Gemini. Runs on Cloudflare Workers free tier with both Streamable HTTP MCP (`/mcp`) and OpenAPI 3.1.
```

### PR Title
```text
Add Timebox — real clock, 4-phase pacing & proactive check-ins MCP server
```

### PR Description
```markdown
## Summary
Adds **[Timebox](https://github.com/prataykarali/timebox)** (MIT) to the list.

### What it does
- Exposes a zero-dependency TypeScript **Streamable HTTP MCP** server (`/mcp`) running on Cloudflare Workers' free tier (plus OpenAPI 3.1 Actions and drop-in configs for Claude Desktop, Cursor, Windsurf, and VS Code).
- Implements 5 tools: `get_time`, `start_timebox`, `check_timebox`, `schedule_checkin`, and `cancel_checkin`.
- Uses KV + 1-minute Cron Triggers to deliver proactive check-ins via Telegram, Discord, ntfy, or custom webhooks with 1-tap deep links back into ChatGPT, Claude, or Gemini.

### Checklist
- [x] Open-source (MIT license)
- [x] Working documentation, tests, and interactive demo (`https://prataykarali.github.io/timebox/`)
- [x] Placed in alphabetical order within the appropriate category
```

---

## 2. `awesome-chatgpt`

Common targets: `humanloop/awesome-chatgpt`, `kamranahmedse/awesome-chatgpt` / `f/awesome-chatgpt-prompts` (tools/extensions section).

### Suggested Section
`Browser Extensions` or `Custom GPTs & Productivity Tools`.

### Formatted Markdown Entry
```markdown
- [Timebox](https://github.com/prataykarali/timebox) - Open-source Chrome/Edge extension, Custom GPT skill pack, and free Cloudflare Worker that gives ChatGPT a real clock, 4-phase pacing, a 100% hard stop with 1-click "Wrap Up & New Chat" handoff, and proactive check-ins.
```

### PR Title
```text
Add Timebox — real clock, 4-phase countdown pill & hard stop for ChatGPT
```

### PR Description
```markdown
## Summary
Adds **[Timebox](https://github.com/prataykarali/timebox)**, an MIT-licensed toolkit that stops ChatGPT from rambling past your time budget.

### Highlights
- **Chrome / Edge Manifest V3 Extension:** Draggable Shadow DOM countdown pill on `chatgpt.com` with 4-phase color coding (`0–25%` Roadmap, `25–75%` Focus, `75–95%` Wrap-Up, `100%` Hard Stop), 1-click **Wrap Up & New Chat** composer insertion, and local/server "Remind Me Later" check-ins.
- **Custom GPT Skill Pack + OpenAPI 3.1 Actions:** Works standalone or paired with a free-tier Cloudflare Worker.
- **Live Interactive Demo:** https://prataykarali.github.io/timebox/
```

---

## 3. `awesome-ai-agents`

Common targets: `e2b-dev/awesome-ai-agents`, `kyrolabs/awesome-agents`, `Shubhamsaboo/awesome-llm-apps`.

### Suggested Section
`Productivity` or `Agent Tools & Frameworks`.

### Formatted Markdown Entry
```markdown
- [Timebox](https://github.com/prataykarali/timebox) - Gives AI chat & coding agents (ChatGPT, Claude, Gemini, Cursor, Windsurf, VS Code) real wall-clock awareness, 4-phase time-budgeted pacing, a 100% hard-stop recap + handoff, and proactive scheduled check-ins via MCP and OpenAPI 3.1.
```

### PR Title
```text
Add Timebox — wall-clock pacing, hard stop & proactive check-ins for AI agents
```

### PR Description
```markdown
## Summary
Adds **[Timebox](https://github.com/prataykarali/timebox)** (MIT), an open-source time-budgeting and proactive check-in layer for conversational and coding AI agents.

### Key Capabilities
- **4-Phase Pacing Protocol:** Anchors agents to real elapsed time (`0–25%` Roadmap → `25–75%` Focus → `75–95%` Wrap-Up → `100%` Hard Stop with 3-bullet recap + "Continue in New Chat" handoff).
- **Multi-Client Support:** Streamable HTTP MCP server + 1-click configs for Claude Desktop, Cursor, Windsurf, and VS Code, plus OpenAPI 3.1 Actions and a Manifest V3 browser extension for ChatGPT, Claude, and Gemini.
- **Proactive Check-Ins:** Cron + KV notifications (Telegram, Discord, ntfy, webhooks) and Chrome alarms with 1-tap deep links back into chat.
```

---

## 4. `awesome-cloudflare`

Common target: `zhuima/awesome-cloudflare` (or `cloudflare/awesome-cloudflare` community lists).

### Suggested Section
`Workers` / `AI & MCP` / `Developer Tools`.

### Formatted Markdown Entry
```markdown
- [Timebox](https://github.com/prataykarali/timebox) - Zero-dependency Cloudflare Worker (Free Tier, KV + 1-minute Cron Triggers) exposing both Streamable HTTP MCP and OpenAPI 3.1 to give ChatGPT, Claude, and Gemini real wall-clock pacing and proactive check-in notifications.
```

### PR Title
```text
Add Timebox — Cloudflare Worker (KV + Cron) MCP & OpenAPI timebox server
```

### PR Description
```markdown
## Summary
Adds **[Timebox](https://github.com/prataykarali/timebox)** (MIT), a self-hostable TypeScript Cloudflare Worker designed specifically to run comfortably within Cloudflare's Free Tier.

### Why it fits `awesome-cloudflare`
- Uses **Workers + KV + 1-minute Cron Triggers** with zero runtime dependencies.
- Exposes **Streamable HTTP MCP** (`/mcp`) and **OpenAPI 3.1** (`/openapi.json`, `/api/*`) from a single Worker.
- Includes one-click **Deploy to Cloudflare Workers** button, optional Bearer/`X-API-Key` auth, and full Vitest unit test coverage.
```

---

## ✅ Post-Merge Launch & Distribution Checklist

### Day 0: Repo & Release Readiness
- [ ] Merge Phase 1/2 PR (`skills/`, `server/`, `docs/`, `marketing/LAUNCH_KIT.md`) and Phase 3 PR (`extension/`, `clients/`, `extension-release.yml`, `marketing/DISTRIBUTION.md`) into `main`.
- [ ] Confirm GitHub Pages is live at `https://prataykarali.github.io/timebox/` and `og-image.png` renders cleanly in social card debuggers (X Card Validator, LinkedIn Post Inspector, OpenGraph.xyz).
- [ ] Tag and push `v1.0.0` (`git tag v1.0.0 && git push origin v1.0.0`) so both release workflows publish:
  - `timebox-skills.zip`
  - `timebox-extension.zip`
- [ ] Verify both zip downloads from `https://github.com/prataykarali/timebox/releases/latest` unpack cleanly (load `timebox-extension.zip` unpacked in Chrome/Edge as a final smoke test).
- [ ] Add GitHub repository topics: `mcp`, `mcp-server`, `chatgpt`, `claude`, `gemini`, `chrome-extension`, `cloudflare-workers`, `productivity`, `ai-agents`, `openapi`.

### Day 1: Community & Directory Submissions
- [ ] Submit Show HN, Reddit (`r/ClaudeAI`, `r/ChatGPT`, `r/LocalLLaMA`), and X thread using `marketing/LAUNCH_KIT.md`.
- [ ] Open PRs to `awesome-mcp-servers`, `awesome-chatgpt`, `awesome-ai-agents`, and `awesome-cloudflare` using the formatted entries above (verify each repo's `CONTRIBUTING.md` sorting/lint rules before submitting).
- [ ] Submit Timebox to MCP registries/directories (e.g. Glama, Official MCP Registry, PulseMCP, mcp.so, cursor.directory) pointing to `https://github.com/prataykarali/timebox` and `clients/`.

### Week 1: Browser Store & Follow-Up
- [ ] Publish `timebox-extension.zip` to **Microsoft Edge Add-ons** for **$0** (see [Section 5: $0 Microsoft Edge Add-ons Submission Checklist](#5-0-microsoft-edge-add-ons-submission-checklist) below) and publish `timebox-firefox.zip` to **Firefox Add-ons (AMO)** for **$0** (see [Section 6: $0 Firefox Add-ons (AMO) Submission Checklist](#6-0-firefox-add-ons-amo-submission-checklist) below).
- [ ] Post a brief "v1.0.0 + Chrome Extension" update in relevant Discord communities (MCP, Cursor, Cloudflare Developers).
- [ ] Triage early GitHub issues (especially selector updates if ChatGPT/Claude/Gemini change composer DOM attributes).

---

## 5. $0 Microsoft Edge Add-ons Submission Checklist

Microsoft Edge Add-ons is the fastest **$0** Chromium store distribution channel: **Partner Center developer registration is free ($0)** (unlike the Chrome Web Store's $5 one-time fee), and Edge runs the exact same Manifest V3 `timebox-extension.zip` package built by `.github/workflows/extension-release.yml` with zero code changes.

### 1. Register & Upload Package
- [ ] Sign up for a free **$0** developer account at [Microsoft Partner Center → Microsoft Edge](https://partner.microsoft.com/en-us/dashboard/microsoftedge/overview) (no registration fee or credit card required).
- [ ] Download the latest pre-built MV3 artifact from GitHub Releases:
  `https://github.com/prataykarali/timebox/releases/latest/download/timebox-extension.zip`
  *(or build locally from `extension/` after running `cd extension && npm run validate && npm test`)*.
- [ ] Click **Create new extension** → **Packages** → upload `timebox-extension.zip`.
- [ ] Confirm Partner Center reads `manifest_version: 3`, name (`Timebox — Real Clock & Hard Stop for AI`), version, and `icons/icon-128.png` cleanly.

### 2. Permissions Justification Summary (for Reviewer Notes)
Paste these concise justifications into the **Notes for certification** / permissions fields so review passes on the first try:

| Permission (`extension/manifest.json`) | Reviewer Justification |
| --- | --- |
| `storage` | Persists active sprint timer state, presets, and local preferences in `chrome.storage` (100% local by default; zero third-party analytics). |
| `alarms` | Drives reliable background countdown ticks, 4-phase pacing transitions (`0–15% / 15–70% / 70–90% / 90–100%`), and `00:00` hard-stop / check-in reminders even when tabs are inactive. |
| `notifications` | Displays local desktop notifications at phase transitions, `00:00` Hard Stop, and scheduled check-ins. |
| `sidePanel` | Renders the Timebox Side Panel Control Center (`src/sidepanel.html`) alongside ChatGPT, Claude, and Gemini tabs. |
| `host_permissions` (`chatgpt.com`, `chat.openai.com`, `claude.ai`, `gemini.google.com`) | Injects the draggable Shadow DOM countdown pill (`src/content.js`) and supports 1-click / Auto-Send `[Timebox: EXPIRED]` wrap-up insertion into the chat composer. |
| `optional_host_permissions` (`https://*/*`, `http://localhost/*`, `http://127.0.0.1/*`) | Strictly opt-in; requested only if the user configures a self-hosted Cloudflare Worker / Timebox Relay URL in `src/options.html`. |

- **Privacy policy / data collection:** State clearly that Timebox collects **zero** user telemetry or chat contents; all timer state stays local unless the user explicitly configures their own self-hosted Timebox Worker. Point Privacy Policy URL to `https://github.com/prataykarali/timebox#privacy` (or `https://prataykarali.github.io/timebox/#faq`).

### 3. Store Copy & Visual Asset References
- **Category:** `Productivity`
- **Short & Detailed Description Copy:** Adapt directly from [`extension/README.md`](../extension/README.md) and [`marketing/LAUNCH_KIT.md`](./LAUNCH_KIT.md) (highlight 4-phase pacing `0–15% / 15–70% / 70–90% / 90–100%`, Auto-Send `[Timebox: EXPIRED]` at `00:00`, Side Panel Control Center, and `TIMEBOXED` Sprint Receipt PNG/SVG exports).
- **Store Logo (300×300 / 128×128):** Export from [`docs/assets/logo-512.png`](../docs/assets/logo-512.png) or [`extension/icons/icon-128.png`](../extension/icons/icon-128.png).
- **Screenshots (1280×800 or 640×400 PNG):**
  - Before vs. After comparison: [`docs/assets/before-after.png`](../docs/assets/before-after.png)
  - Web AI Hard Stop & Side Panel workflow (export SVG → PNG): [`docs/assets/use-case-web-hardstop.svg`](../docs/assets/use-case-web-hardstop.svg)
  - Promo tile (1280×640 reference): [`docs/og-image.png`](../docs/og-image.png)
- **Demo Video URL (Optional):** `https://youtube.com/shorts/Qn66KlIYRPM`
- **Website / Support URL:** `https://prataykarali.github.io/timebox/` · `https://github.com/prataykarali/timebox/issues`

---

## 6. $0 Firefox Add-ons (AMO) Submission Checklist

Mozilla Add-ons (**AMO**, `addons.mozilla.org`) is a **$0** official browser store (zero registration fee, no credit card) with strong adoption among GitHub, Hacker News, Reddit, Zen Browser, and LibreWolf developers. Timebox builds a dedicated Firefox MV3 package (`timebox-firefox.zip`) via `cd extension && npm run build:firefox` (and attaches it automatically to GitHub Releases).

### 1. Register & Upload Package
- [ ] Sign in or create a free **$0** developer account at [Firefox Add-on Developer Hub (AMO)](https://addons.mozilla.org/developers/addon/submit/distribution).
- [ ] Choose **On this site** (listed on AMO so Firefox / Zen Browser / LibreWolf users can install in 1 click).
- [ ] Download the latest pre-built Firefox MV3 package from GitHub Releases:
  `https://github.com/prataykarali/timebox/releases/latest/download/timebox-firefox.zip`
  *(or build locally with `cd extension && npm run validate && npm test && npm run build:firefox` → `extension/dist/timebox-firefox.zip`)*.
- [ ] Upload `timebox-firefox.zip` and verify AMO automated validation passes cleanly (`manifest_version: 3`, `browser_specific_settings.gecko.id: "timebox@prataykarali.github.io"`, `strict_min_version: "121.0"`, `data_collection_permissions.required: ["none"]`, `sidebar_action`, and `background.scripts`).
- [ ] When asked **"Do you need to submit source code?"**, select **No** — all files in `timebox-firefox.zip` are unminified, readable plain JavaScript/HTML/CSS with zero build-step obfuscation.

### 2. Permissions & Data Collection Notes (Copy-Paste for AMO Reviewer)
| Manifest Field (`timebox-firefox.zip`) | AMO Reviewer Explanation |
| --- | --- |
| `storage` | Stores sprint timer state, presets, and local settings in `storage.local` / `storage.sync` (100% local by default). |
| `alarms` | Drives background 4-phase pacing transitions (`0–15% / 15–70% / 70–90% / 90–100%`), `00:00` Hard Stop alerts, and scheduled local check-ins. |
| `notifications` | Shows local desktop notifications on `00:00` Hard Stop and scheduled check-ins. |
| `sidebar_action` (`src/sidepanel.html`) | Renders the Timebox Control Center in the Firefox Sidebar alongside ChatGPT, Claude, and Gemini tabs. |
| `host_permissions` (`chatgpt.com`, `chat.openai.com`, `claude.ai`, `gemini.google.com`) | Injects the draggable Shadow DOM countdown pill (`src/content.js`) and supports 1-click / Auto-Send `[Timebox: EXPIRED]` wrap-up insertion into the active chat composer. |
| `optional_host_permissions` (`https://*/*`, `http://localhost/*`, `http://127.0.0.1/*`) | Strictly opt-in; requested only if the user configures their own self-hosted Timebox Worker / Relay URL in Options. |
| `data_collection_permissions` (`required: ["none"]`) | Timebox collects **zero** telemetry, analytics, or chat contents. Everything runs locally unless the user explicitly configures their own Worker. |

### 3. Store Listing Copy & Assets
- **Name:** `Timebox — Real Clock & Hard Stop for AI`
- **Summary (<= 250 chars):** `Give ChatGPT, Claude, and Gemini a real wall clock, 4-phase pacing, Auto-Send 00:00 hard stop, Firefox Sidebar Control Center, and shareable TIMEBOXED Sprint Receipts. 100% free & MIT open source.`
- **Categories:** `Productivity`, `Tabs` (or `Other`)
- **License:** `MIT License`
- **Homepage / Support URL:** `https://prataykarali.github.io/timebox/` · `https://github.com/prataykarali/timebox/issues`
- **Privacy Policy:** Zero data collection; all timer state is stored locally in browser storage (`https://github.com/prataykarali/timebox#readme`).
- **Icon & Screenshots:** Use [`extension/icons/icon-128.png`](../extension/icons/icon-128.png), [`docs/assets/before-after.png`](../docs/assets/before-after.png), and [`docs/og-image.png`](../docs/og-image.png).

---

## 🚀 Phase 2 Expansion: 8 Additional High-Star Awesome Lists & Directories

Once the 4 foundational lists above are submitted, continue with the **8 additional** high-signal targets (covering `awesome-claude-code`, `awesome-cursorrules`, `awesome-vscode`, `Awesome-WebExtensions`, `awesome-productivity`, `awesome-ai-tools`, `modelcontextprotocol/servers`, and `awesome-generative-ai`) — complete with copy-paste Markdown entries, PR titles, and PR descriptions — in:

👉 **[`marketing/AWESOME_EXPANSION.md`](./AWESOME_EXPANSION.md)**

