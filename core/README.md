# Timebox 2.0 Core (`core/`)

**Deadline-Aware AI Collaboration System — Your AI. Your time. Your deadline.**

`core/` is the **single authoritative source of truth** for the Timebox 2.0 protocol, pacing boundaries, rules, completion states, scope ladder, and launch task profiles.

## Contents

| Path | Role |
| --- | --- |
| [`PROTOCOL.md`](./PROTOCOL.md) | Canonical Timebox 2.0 behavioral specification (4-phase boundaries, The 5 Rules, Scope Ladder, Smart Tangent Intelligence, Drift Detection, Interruption Recovery, Deadline Negotiation, Post-Expiry & Anti-Forgetting Rule, Task Profiles, and Standalone Turn-Budget Fallback). |
| [`protocol.ts`](./protocol.ts) | Authoritative TypeScript types, constants, validation helpers, and `computePacingPhase()` engine shared with `server/` and `cli/`. |
| [`profiles/developer.md`](./profiles/developer.md) | **Developer Mode** profile — code, debugging, PRs, architecture, and verification-first engineering sprints. |
| [`profiles/study.md`](./profiles/study.md) | **Study Mode** profile — active recall, diagnostic calibration, and concept mastery sprints. |
| [`profiles/general-sprint.md`](./profiles/general-sprint.md) | **General Sprint** profile — writing, planning, research, specs, and general knowledge-work sprints. |

## Alignment Contract

- **`skills/`** (Claude, ChatGPT, Gemini, and presets) are platform-specific adapters of [`PROTOCOL.md`](./PROTOCOL.md). They must never introduce conflicting phase percentages or drop core rules.
- **`server/src/protocol.ts`** and **`cli/src/protocol.ts`** are synced directly from [`core/protocol.ts`](./protocol.ts) so standalone Worker and npm CLI builds remain self-contained while staying byte-for-byte identical. `node scripts/validate-repo.mjs` enforces this parity in CI.
- **Adding new Task Profiles**: Create a new file under `core/profiles/<profile-id>.md` following the Profile Extension Contract in [`PROTOCOL.md`](./PROTOCOL.md) and register its ID in `TASK_PROFILES` inside [`core/protocol.ts`](./protocol.ts). Never duplicate core phase thresholds or the 5 Rules inside a profile.
