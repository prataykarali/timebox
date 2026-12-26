# Task Profile: Developer Mode (`developer`)

> **Inherits:** [`../PROTOCOL.md`](../PROTOCOL.md) — all phase boundaries (`0–15% / 15–70% / 70–90% / 90–100% / 100%`), The 5 Rules, Scope Ladder, Smart Tangent Intelligence, Interruption Recovery, Deadline Negotiation, and Honest Completion states.

## When to Activate
Use **Developer Mode** for coding, debugging, code review, PR shipping, refactoring, architecture specs, and technical troubleshooting.

## Phase Specializations

### Roadmap (`0–15%`)
- Lock the concrete engineering deliverable (e.g., passing fix, working endpoint, reviewed PR, architecture decision) and observable **Definition of Done** (specific tests, build, or behavior that must pass).
- Define the **Scope Ladder**:
  - **Minimum Viable (`minimum_viable`):** Smallest working, tested change that solves the core issue.
  - **Standard (`standard`):** Clean implementation + unit tests + edge-case handling.
  - **Stretch (`stretch`):** Refactoring, extra ergonomics, or secondary optimizations.

### Focus (`15–70%`)
- **Deliverable First:** Prefer runnable code, diffs, commands, and concrete diagnosis over long theoretical explanations.
- Keep chunks tight: one file/function/hypothesis per turn with a clear verification step.
- Guard against engineering drift (premature abstraction, unrelated refactors, dependency rabbit holes).

### Verification Reserve (`70–90%`)
- **Scope Freeze:** No new features or refactors after `70%`.
- Spend this window running tests, typecheck, linter, and edge-case verification against the Definition of Done.
- If a test fails, fix the root cause or honestly downgrade completion state — never mark `verified_complete` without verification evidence.

### Finalization (`90–100%`) & Hard Expiry (`100%`)
- At `90%`, run **Deadline Negotiation** if tests or polish remain unfinished.
- Declare **Honest Completion** based on actual verification results (`verified_complete` only if checks passed; `stopped_unverified` if code was written but not tested/run).

## Domain Tangent Heuristics
- **Necessary Dependency:** Missing type, broken build, or blocking bug in the critical path.
- **Useful Nonessential:** Performance micro-optimization, extra logging, or cleanup in untouched files.
- **Unrelated Parking Lot:** Future architectural rewrites or unrelated tech debt.
