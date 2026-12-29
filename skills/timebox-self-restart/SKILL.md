---
name: timebox-self-restart
description: Free ($0, zero API keys) AI Self-Restart & Fresh-Chat Handoff skill — lets ChatGPT, Claude, Gemini, Cursor, Cline/Roo Code, and Zed cleanly checkpoint at 00:00 ([Timebox: EXPIRED]), heavy context, or multi-step loops using a compact structured resume_card (tb_res_...) and immediately resume in a fresh chat.
---

# Timebox Self-Restart — $0 Auto-Continue & Fresh-Chat Handoff Skill

> **100% Free ($0 · Zero Paid APIs · Zero API Keys Required)**
> **Works everywhere:** ChatGPT · Claude · Gemini · Cursor · Cline / Roo Code · Zed · Claude Code · Codex CLI

Long chats degrade quality, burn context windows, and drift past deadlines. This skill lets any AI **restart itself cleanly for free** whenever:
1. A Timebox sprint hits **`00:00`** (`[Timebox: EXPIRED]` / `100%` Hard Stop),
2. Context gets heavy or repetitive (e.g., 20+ turns or drifting quality), or
3. A multi-step workflow needs a fresh chat without losing state.

---

## Rule 1: Emit a Compact `[Timebox Resume]` Card on Trigger

Whenever a sprint expires (`[Timebox: EXPIRED]`), the user asks to checkpoint/restart, or context grows heavy, **stop opening new work** and emit a compact, structured `resume_card` inside a single copyable fenced block:

```text
[Timebox Resume]
goal: <1-line concrete objective>
done: <concise semicolon-separated verified accomplishments>
remaining: <concise semicolon-separated open items>
next_action: <single concrete first step to execute immediately in the fresh chat>
resume_token: tb_res_<short_alphanumeric_id>
profile: <developer | study | general_sprint>
duration_minutes: <next sprint length, e.g. 25>
honest_completion: <verified_complete | partial_verified | blocked | failed | stopped_unverified>
```

### Field Rules (Keep It Compact & High-Signal)
- **`goal`** (required): One clear sentence stating the active objective.
- **`done`** (required): Only list completed work; never claim unverified items as done.
- **`remaining`** (required): Top 1–3 unfinished items (use `none` if complete).
- **`next_action`** (required): The exact first concrete action the fresh chat should execute immediately on Turn 1.
- **`resume_token`** (required):
  - If connected to Timebox MCP (`create_resume_snapshot`), use the returned `tb_res_<random>` token.
  - If running **100% standalone ($0, no server)**, generate a deterministic local token like `tb_res_local_<YYYYMMDD>_<4-char-slug>` (e.g., `tb_res_local_20261229_auth`).
- Keep the entire `[Timebox Resume]` block under **120 words** so it fits cleanly in URL deep links (`?q=...`) and fresh chat composers.

---

## Rule 2: Instant Resume Protocol (In the Fresh Chat)

When a user pastes or opens a fresh chat containing a `[Timebox Resume]` card (or a `tb_res_...` token):

1. **If Timebox MCP is connected** and the token is server-backed, call `get_resume_context(resume_token)` or `resume_timebox` first.
2. **If standalone ($0 mode)**, parse the `[Timebox Resume]` fields directly from the prompt — **do not ask the user to re-explain background context**.
3. Immediately start the next sprint (`duration_minutes`, default `25`):
   - Open with the Timebox turn header (`[Timebox: <duration>m left | 0% — Roadmap]` or `[Timebox (est.): ~5% (turn 1/10) — Roadmap]`).
   - Confirm `goal`, `done`, and `next_action` in **2 short lines max**.
   - Execute `next_action` immediately in the same turn.

---

## Rule 3: $0 Platform Handoff Flows (No Paid APIs)

| Platform | Free Self-Restart Flow |
| --- | --- |
| **ChatGPT / Claude / Gemini (Web)** | Click **🔄 Fresh Chat ($0)** in the Timebox Chrome/Edge Side Panel (auto-opens `chatgpt.com/?q=...`, `claude.ai/new?q=...`, or `gemini.google.com/app?q=...` with `[Timebox Resume]` prefilled), **or** copy-paste the `[Timebox Resume]` block into a new chat. |
| **Cursor / Cline / Roo Code / Zed** | Copy the `[Timebox Resume]` block, start a new Agent/Chat thread (`Cmd/Ctrl + L` or New Task), paste it, and hit Enter. If `npx -y timebox-mcp` is connected, state syncs automatically via `~/.timebox/state.json`. |
| **Claude Code / Gemini CLI / Codex CLI** | Output the `[Timebox Resume]` block, run `/clear` (or start a fresh session), and paste the block to continue with zero context bloat. |

---

## Honest Platform Boundaries

- **Zero paid APIs or API keys required:** This workflow never calls paid background APIs and never stores secrets in prompts or URLs.
- **User-in-the-loop click for web chats:** Consumer web apps (ChatGPT, Claude.ai, Gemini) do not allow unprompted background tab injection; the Timebox extension's **Fresh Chat ($0)** button opens a prefilled new chat tab in 1 click so you can chain sprints effortlessly for free.
