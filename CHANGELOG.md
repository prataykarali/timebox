# Changelog

All notable changes to **Timebox** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased] (v1.1.0)

### Added

#### 1-Click MCP Install Badges & Live Social Proof (`README.md`, `docs/`)
- Native 1-click **Install in Cursor** (`cursor://anysphere.cursor-deeplink/mcp/install?...`) and **Install in VS Code** (`https://insiders.vscode.dev/redirect/mcp/install?...`) MCP install badges in `README.md`, `clients/README.md`, and `docs/index.html`.
- Live shields.io badges in `README.md` for `npm version` (`timebox-mcp`), `npm downloads` (`timebox-mcp`), and `GitHub release` (`prataykarali/timebox`).

#### Terminal AI Coding Agent Support (`clients/`, `cli/`)
- Added 1-click config templates & setup guides for **Claude Code** (`clients/claude-code/mcp.json` + `README.md`), **Gemini CLI** (`clients/gemini-cli/settings.json` + `README.md`), and **Codex CLI** (`clients/codex-cli/config.toml` + `README.md`).
- Extended `npx timebox-mcp init` with `--client claude-code`, `--client gemini-cli`, and `--client codex-cli` (including idempotent TOML section merging for `~/.codex/config.toml` and native 1-liner commands).
- Added a **Terminal Agents (Claude / Gemini / Codex)** quick-start tab to the landing page (`docs/index.html`).

#### Direct Terminal Subcommands (`cli/`)
- Added `npx timebox-mcp start <minutes> <title> [--goal "..."]` to start a timebox directly from the terminal.
- Added `npx timebox-mcp status [session_id] [--all]` to display active timeboxes with a clean ASCII progress bar, elapsed %, 4-phase pacing band, and remaining time.
- Added `npx timebox-mcp checkin <minutes> <message> [--client chatgpt|claude|gemini]` to schedule local check-ins and print a 1-tap AI deep link.
- All direct CLI subcommands share `~/.timebox/state.json` with the STDIO MCP server while keeping default `npx timebox-mcp` / `serve` STDIO output strictly clean.
- Added comprehensive unit tests in `cli/test/init.test.ts` and `cli/test/commands.test.ts`.

## [1.0.0] — 2026-12-25

Initial public launch of **Timebox** — giving ChatGPT, Claude, and Gemini a real clock, 4-phase time-budgeted pacing, a hard stop so they stop yapping when time is up, and proactive check-ins.

### Added

#### Skill Pack & Daily User Presets (`skills/`)
- **Core Platform Skills:**
  - ChatGPT Custom GPT instructions (`skills/chatgpt/INSTRUCTIONS.md`) with OpenAPI 3.1 Action bindings and standalone fallback.
  - Claude Skill (`skills/claude/SKILL.md`) with YAML frontmatter, MCP tool cadence, and standalone fallback.
  - Gemini Gem instructions (`skills/gemini/INSTRUCTIONS.md`) with MCP bridge guidance and standalone fallback.
- **Daily User Presets (`skills/presets/`):**
  - `20min-tutor.md` — Learn any topic in 20 minutes with active recall and zero AI yapping.
  - `45min-deep-work.md` — 45-minute focus sprint with a proactive break check-in.
  - `15min-mock-interview.md` — Timed mock interview with strict cutoff and 1–5 rubric scorecard.
  - `1hr-dot-checkin.md` — "Free Dot" proactive 1-hour reminder and pre-loaded follow-up prompt.
  - `skills/presets/README.md` — Copy-paste preset index for ChatGPT, Claude, and Gemini.

#### Free-Tier Cloudflare Worker (`server/`)
- Zero-dependency TypeScript Worker exposing **both** an **MCP Streamable HTTP** endpoint (`/mcp`) and **OpenAPI 3.1 REST Actions** (`/openapi.json`, `/api/*`).
- 5 core Timebox tools: `get_time`, `start_timebox`, `check_timebox`, `schedule_checkin`, and `cancel_checkin`.
- 4-phase pacing engine (`0–25% Roadmap`, `25–75% Focus`, `75–95% Wrap-Up`, `100% Hard Stop`) with IANA timezone support.
- Cloudflare KV persistence + 1-minute Cron Trigger delivering proactive check-ins via **Telegram**, **Discord**, **ntfy**, and **generic webhooks** with 1-tap deep links back into ChatGPT, Claude, or Gemini.
- Optional Bearer / `X-API-Key` authentication (`TIMEBOX_API_KEY`).
- Full Vitest unit test suite, strict TypeScript typechecking, linter, and OpenAPI 3.1 validator.

#### Chrome & Edge Extension (`extension/`)
- Manifest V3 browser extension for ChatGPT, Claude, and Gemini web apps.
- Floating 4-phase countdown pill, 1-click **Wrap Up & New Chat** handoff, and proactive check-in reminders.
- Validation script and Vitest unit test suite.

#### 1-Click AI Client MCP Configs (`clients/`)
- Drop-in MCP configuration templates for **Claude Desktop** (`clients/claude-desktop/claude_desktop_config.json`), **Cursor** (`clients/cursor/mcp.json`), **Windsurf** (`clients/windsurf/mcp_config.json`), and **VS Code** (`clients/vscode/mcp.json`), plus OS-specific setup instructions (`clients/README.md`).

#### Zero-Config Local CLI & STDIO MCP Server (`cli/`)
- `npx timebox-mcp` zero-dependency local STDIO MCP server exposing all 5 Timebox tools with local `~/.timebox/state.json` persistence and native desktop notifications (no Cloudflare deployment required).
- `npx timebox-mcp init` setup command to auto-detect and configure Claude Desktop, Cursor, Windsurf, and VS Code.

#### MCP Directory Indexing, Demo & Open-Source Polish
- MCP directory and registry manifests: `smithery.yaml`, `glama.json`, and `server.json` (`io.github.prataykarali/timebox`).
- Pure SVG + CSS dark-mode animated demo (`assets/timebox-demo.svg`) for GitHub.
- Contributor guide (`CONTRIBUTING.md`), `CHANGELOG.md`, and GitHub issue & PR templates (`.github/ISSUE_TEMPLATE/`, `.github/PULL_REQUEST_TEMPLATE.md`).
- Interactive landing page & playground (`docs/`) and automated release packaging (`timebox-skills.zip`).
