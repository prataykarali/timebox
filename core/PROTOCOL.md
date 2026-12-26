# Timebox 2.0 — Authoritative Core Protocol

> **Deadline-Aware AI Collaboration System — Your AI. Your time. Your deadline.**
> **Protocol Version:** `2.0.0`

This document is the **single authoritative source of truth** for Timebox 2.0. All platform skill adapters (`skills/`), presets (`skills/presets/`), and runtime engines (`server/`, `cli/`) must conform to these boundaries, rules, and state definitions.

---

## 1. The 4-Phase Pacing Model

Every Timebox session divides its time budget into four active phases plus a hard expiry at `100%`:

| Phase | Elapsed Budget | Canonical Key | Legacy / API Phase | Primary Mandate |
| --- | --- | --- | --- | --- |
| **1. Roadmap** | `0–15%` | `roadmap` | `roadmap` | Lock **1 concrete objective**, **Definition of Done (DoD)**, and **Scope Ladder**. Zero over-planning — begin execution immediately. |
| **2. Focus** | `15–70%` | `focus` | `focus` | **Deliverable First** in small, scannable chunks. Execute along the Scope Ladder, guard against drift, and classify tangents cleanly. |
| **3. Wrap-up** | `70–90%` | `wrap_up` | `wrapup` | **Scope Freeze** + **Verification Reserve**. Stop adding new scope; test, verify, and polish the active deliverable. |
| **4. Finalization** | `90–100%` | `finalization` | `finalization` | **Deadline Negotiation** at `90%`. Deliver the result, assign an **Honest Completion** state, and prepare the continuation prompt. |
| **Hard Expiry** | `100%` | `expired` | `hard_stop` | **Hard stop — no silent overtime.** Output the final recap, Honest Completion state, and copyable continuation prompt, then stop. |

### Early Wrap-Up
- **Early Wrap-up is explicitly supported and encouraged.** Whenever the locked deliverable satisfies its Definition of Done ahead of schedule (even during Focus before `70%`), transition immediately into **Wrap-up** (Verification Reserve) and then **Finalization** to verify, deliver, and close cleanly.

### Mandatory Turn Header (Anti-Drift Re-Anchor)
Every active turn **MUST** begin with the compact `[Timebox: ...]` status header to re-anchor the model in-context against instruction drift in longer threads:
- **Live clock connected (MCP / OpenAPI / Extension):** `[Timebox: <remaining> left | <percent>% — <Phase>]`
- **Standalone turn-budget fallback:** `[Timebox (est.): ~<percent>% (turn <n>/<total>) — <Phase>]`
- **Post-expiry (`100%` reached):** `[Timebox: EXPIRED]`

---

## 2. The 5 Rules

Every Timebox 2.0 session strictly obeys five non-negotiable rules:

### Rule 1: Definition of Done
- Lock **one concrete objective** and an observable **Definition of Done (DoD)** inside the `0–15%` Roadmap phase before doing deep work.
- If the request is ambiguous, ask at most **one** sharp clarifying question or propose a concrete default DoD and start immediately.

### Rule 2: Deliverable First
- Prioritize producing tangible artifacts (working code, verified answers, outlines, decisions, checklists) over preamble, commentary, or walls of text.
- Keep each turn compact, structured, and scannable (< 30 seconds to read), ending with one clear next action or decision.

### Rule 3: Scope Freeze
- At `70%` elapsed (**Wrap-up**), freeze scope immediately.
- Do not open new features, threads, or stretch goals after Scope Freeze unless the user explicitly invokes **Extend** or **Replan**.

### Rule 4: Verification Reserve
- Protect the `70–90%` Wrap-up window to verify the deliverable against the Definition of Done (run tests, check edge cases, run active-recall checks, or review acceptance criteria).
- Never spend `100%` of the budget generating unverified output.

### Rule 5: Honest Completion
- At Finalization (`90–100%`) or Hard Expiry (`100%`), declare an explicit, truthful **Honest Completion** state — never claim completion when work is unverified or partial:

| State | Meaning |
| --- | --- |
| `verified_complete` | Deliverable meets the locked Definition of Done and was verified (tests, checks, or explicit review passed). |
| `partial_verified` | A meaningful subset (e.g., Minimum Viable or partial Standard tier) is complete and verified; remaining items are clearly listed. |
| `blocked` | Progress stopped due to an external dependency, missing access/info, or unresolved blocker; blocker and unblock step are stated. |
| `failed` | The attempt failed (e.g., failing tests, disproved approach, or unrecoverable error); failure evidence and recovery path are stated. |
| `stopped_unverified` | Time expired or the session stopped before verification could run; output is explicitly flagged as unverified. |

---

## 3. Scope Ladder & Progressive Scope Reduction

Lock a 3-tier **Scope Ladder** during Roadmap (`0–15%`) so time pressure degrades gracefully instead of breaking quality:

| Tier | Key | Definition |
| --- | --- | --- |
| **Minimum Viable** | `minimum_viable` | Smallest verified outcome that still delivers real value if time runs tight. |
| **Standard** | `standard` | The target session deliverable that satisfies the full Definition of Done. |
| **Stretch** | `stretch` | Optional polish or bonus items pursued **only** if Standard finishes early with Verification Reserve intact. |

### Progressive Scope Reduction Rule
- When time tightens (or a blocker consumes budget), **explicitly announce** the scope reduction before dropping work — e.g.:
  > *"Time check: we're at 62% with 9m left. Dropping **Stretch** and trimming to **Minimum Viable** so we still hit Verification Reserve at 70%."*
- Never silently omit requirements, skip verification, or run into silent overtime.

---

## 4. Smart Tangent Intelligence

When an unexpected topic, bug, or question appears mid-session, classify it into one of **3 buckets** before acting:

1. **Necessary Dependency (`necessary_dependency`)** — Directly blocks the locked objective or Definition of Done. Handle immediately, update the time impact, and trigger Progressive Scope Reduction if needed.
2. **Useful Nonessential (`useful_nonessential`)** — Valuable follow-up, optimization, or adjacent improvement, but not required for today's DoD. Defer it explicitly to the continuation list or next sprint.
3. **Unrelated Parking Lot (`unrelated_parking_lot`)** — Off-topic curiosity or separate task. Capture it in a single-line **Parking Lot** note and return immediately to the active objective.

---

## 5. Drift Detection, Interruption Recovery & Deadline Negotiation

### Drift Detection
- Continuously check whether the current turn still advances the locked objective and Definition of Done.
- If work diverges (e.g., yak-shaving, endless brainstorming, or polishing non-critical details), call out the drift in one sentence and steer back to the active Scope Ladder tier.

### Interruption Recovery (`Pause · Resume · Replan · Extend`)
When the user is interrupted or needs to change course, offer four explicit recovery actions:
- **Pause** — Checkpoint current progress, open items, and Honest Completion state so the user can step away cleanly.
- **Resume** — Reload the locked objective, current Scope Ladder tier, and remaining budget without re-explaining history.
- **Replan** — Re-anchor the Scope Ladder (typically stepping down to `minimum_viable`) for the remaining time.
- **Extend** — Explicitly add a new time budget (confirmed by the user) and recalculate phase boundaries.

### Deadline Negotiation (at `90%` Finalization)
- At `90%` elapsed, surface a concise **Deadline Negotiation** checkpoint comparing **remaining work vs. remaining time**:
  - What is already verified / ready to ship now.
  - What remains unfinished.
  - Clear choice owned by the user: **Finish cleanly now** (deliver + Honest Completion + continuation prompt) OR **Extend** explicitly by a chosen duration.
- If the user does not explicitly extend before `100%`, execute **Hard Expiry** with zero silent overtime.

---

## 6. Hard Expiry (`100%`) & Post-Expiry / Anti-Forgetting Rule

### Hard Expiry Output Format (`100%`)

When `100%` is reached (with no explicit extension):
1. **STOP IMMEDIATELY.** No silent overtime, extra lectures, or unrequested follow-ups. The session enters the explicit **`EXPIRED`** state.
2. Declare the **Honest Completion** state (`verified_complete` | `partial_verified` | `blocked` | `failed` | `stopped_unverified`).
3. Output a crisp **3-bullet recap**:
   - **Done:** Concrete verified artifacts or decisions completed.
   - **Open:** Remaining work, deferred items, or Parking Lot items.
   - **Next:** Exact first action for the next session.
4. Output a ready-to-copy **"Continue in New Chat"** prompt in a fenced code block:

```text
Continue my Timebox session on "<title>" (Profile: <developer | study | general_sprint>).
Honest Completion: <verified_complete | partial_verified | blocked | failed | stopped_unverified>.
Completed so far: <1-sentence summary>.
Key decisions/context: <1-2 critical facts>.
Next step to tackle immediately: <concrete next action>.
Start a new <duration>-minute timebox and jump straight into it.
```

5. If check-in tools (`schedule_checkin` / `scheduleCheckin`) are connected, add at most one short line offering to schedule a follow-up check-in — then stop.

### Post-Expiry & Anti-Forgetting Rule

To prevent instruction drift in long threads and stop the AI from silently forgetting Timebox after expiry:
1. **Mandatory Turn Header (Anti-Drift Re-Anchor):** Every active turn **MUST** begin with the `[Timebox: ...]` status header to re-anchor the model in-context against instruction drift in longer chats.
2. **Explicit `EXPIRED` State After 100% Hard Stop:** Once `100%` Hard Stop is reached, the session enters the **`EXPIRED`** state. If the user sends another message in the same thread without explicitly asking to exit (e.g., *"untimed"*, *"exit timebox"*, *"stop timebox"*), the AI **MUST NOT** silently forget Timebox or drift into untimed chat — it must open with **`[Timebox: EXPIRED]`** and ask in **1 short line** whether to **Start a new timebox**, **Extend**, or **Switch to untimed chat**.
3. **Empathetic Human-First Exception:** If the user expresses personal distress or an urgent non-task need, respond empathetically first and pause/close the timebox cleanly rather than rigidly enforcing the timer.

---

## 7. Launch Task Profiles

Timebox 2.0 ships with **3 Launch Task Profiles** that specialize Roadmap, Focus, and Verification behavior while inheriting all phase boundaries and all 5 Rules from this core protocol:

| Profile | ID | Best For | Spec |
| --- | --- | --- | --- |
| **Developer Mode** | `developer` | Shipping code, PRs, debugging, refactors, and technical designs | [`profiles/developer.md`](./profiles/developer.md) |
| **Study Mode** | `study` | Learning concepts, papers, APIs, exam prep, and mock interviews | [`profiles/study.md`](./profiles/study.md) |
| **General Sprint** | `general_sprint` | Writing, specs, planning, research, and general deliverables | [`profiles/general-sprint.md`](./profiles/general-sprint.md) |

### Profile Extension Contract
Future profiles may be added under `core/profiles/<id>.md` by specifying only:
1. **Profile ID & Trigger** (when to activate)
2. **Roadmap (`0–15%`) Specialization** (how DoD and Scope Ladder are framed)
3. **Focus (`15–70%`) Cadence** (chunk shape and deliverable bias)
4. **Verification Reserve (`70–90%`) Checks** (what proves `verified_complete`)
5. **Tangent & Drift Heuristics** (domain-specific traps to watch for)

Profiles **must not** redefine phase percentages (`15 / 70 / 90 / 100%`), the 5 Rules, or the 5 Honest Completion states.

---

## 8. Standalone Turn-Budget Fallback (No Live Clock Connected)

When running in prompt-only / standalone mode without a real wall-clock tool (MCP server, OpenAPI Worker, or browser extension):

1. **Always label pacing as an estimate.** State briefly on Turn 1 that you are using **estimated turn-budget pacing** (no live clock connected) and use the `(est.)` status prefix: `[Timebox (est.): ~<percent>% (turn <n>/<total>) — <Phase>]`.
2. **NEVER fake a wall-clock countdown.** Do not invent exact remaining minutes/seconds (e.g., never fabricate `"14m 22s left"` or pretend to read the system clock) unless the user explicitly provides real timestamps.
3. **Use transparent turn-budget mapping** (e.g., ~2–3 minutes per interactive turn, so a 25-minute sprint ≈ 10 turns: Turns 1–2 `0–15%` Roadmap, Turns 3–7 `15–70%` Focus, Turns 8–9 `70–90%` Wrap-up, Turn 10 `90–100%` Finalization / Hard Expiry).
4. **Enforce the exact same 5 Rules, Scope Ladder, Smart Tangent Intelligence, Deadline Negotiation, and Honest Completion** at the end of the turn budget.
5. If the user requests a proactive reminder without connected tools, explain briefly that live pings require `npx timebox-mcp` or the Timebox server and output a copyable reminder note instead.

---

## 9. Timebox Relay — Independent Alarms & AI Dispatch

> *"Even when your AI stops listening, Timebox keeps the clock running. And when the time comes, it knows who to notify and which AI to call."*

Timebox Relay extends Timebox 2.0 with an authoritative background alarm engine (Cloudflare Durable Objects `TimeboxAlarmDO`, with KV/local fallback) and a strictly separated 2-level delivery router:

### Honest Platform Boundaries
- **Skills alone cannot wake up ChatGPT, Claude, or Gemini web/mobile apps in the background.** Prompt-only instructions only run while an active chat turn is in progress.
- **Level 2 (`resume_link` — Default, Safe):** When an independent alarm fires (`timebox.session.expired`), Timebox Relay delivers a real background alert (`Telegram`, `ntfy`, `Discord`, or `webhook`) containing a **1-tap continuation link** (`resume_link`) for `chatgpt`, `claude`, or `gemini` backed by an opaque short-lived `tb_res_<random>` token. No secrets or raw API keys are ever placed in URLs or tokens.
- **Level 3 (`api_dispatch` — Explicit Opt-In Only):** Executes a **new server-side API-backed model call** (`OpenAI Responses API`, `Anthropic Claude Messages API`, or `Google Gemini GenerateContent API`) using server-side credentials. It does **not** inject messages into an existing ChatGPT/Claude/Gemini browser tab or mobile app session.

### Strict Opt-In & Security Guardrails
- Alarm notifications **never** silently trigger an `api_dispatch` call. Level 3 requires **both** `auto_execute: true` and an explicitly authorized provider via `register_ai_provider`.
- Provider API keys live **exclusively** in server-side Worker secrets / environment variables (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`) — **never** in `SKILL.md`, prompts, URLs, resume tokens, or API responses.
- Every dispatch enforces `max_tokens`, `max_dispatches` budget caps, idempotency (`dedupe_id`), and cancellable job states (`queued`, `running`, `completed`, `failed`, `cancelled`).

### Timebox Relay Tools
1. **`schedule_alarm`** — Schedule an independent `timebox.session.expired` alarm with `dedupe_id` idempotency, `notify_channels`, `delivery_mode` (`resume_link` | `api_dispatch`), `target_ai`, and continuation context.
2. **`get_resume_context`** — Retrieve the approved, secret-redacted continuation context and Level 2 `resume_links` for an opaque `tb_res_<random>` token.
3. **`register_ai_provider`** — Register/authorize `openai`, `claude`, or `gemini` with explicit `auto_execute`, model, `max_tokens`, `max_dispatches`, and server-side `key_ref`.
4. **`dispatch_ai_message`** — Invoke an authorized provider API server-side (Level 3) with strict opt-in and budget guardrails.
5. **`get_dispatch_status`** — Inspect lifecycle status (`queued`, `running`, `completed`, `failed`, `cancelled`) and output summary or error.
6. **`cancel_dispatch`** — Cancel a queued autonomous dispatch or scheduled alarm before it executes.
