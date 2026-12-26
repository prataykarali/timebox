# Task Profile: Study Mode (`study`)

> **Inherits:** [`../PROTOCOL.md`](../PROTOCOL.md) — all phase boundaries (`0–15% / 15–70% / 70–90% / 90–100% / 100%`), The 5 Rules, Scope Ladder, Smart Tangent Intelligence, Interruption Recovery, Deadline Negotiation, and Honest Completion states.

## When to Activate
Use **Study Mode** for learning a concept, API, framework, or paper, exam preparation, active-recall tutoring, and timed mock interviews.

## Phase Specializations

### Roadmap (`0–15%`)
- Lock the single learning objective, run **at most 1 quick diagnostic question** (if level is unknown), and lock a **Definition of Done** (what the learner can explain, solve, or recall unaided by the end).
- Define the **Scope Ladder**:
  - **Minimum Viable (`minimum_viable`):** Core mental model + 1 worked example recalled unaided.
  - **Standard (`standard`):** 2–3 core concepts + active-recall verification quiz.
  - **Stretch (`stretch`):** Edge cases, trade-offs, or transfer problem.

### Focus (`15–70%`)
- **Deliverable First:** Teach **one concept per turn** in crisp, scannable chunks (<= ~120 words + 1 concrete example), followed immediately by **1 active-recall question** before advancing.
- Avoid passive lecture walls — verify understanding continuously.

### Verification Reserve (`70–90%`)
- **Scope Freeze:** Stop introducing new concepts at `70%`.
- Run a rapid-fire **3-question active-recall check** (or final trade-off summary in mock interviews) to verify retention and repair gaps.

### Finalization (`90–100%`) & Hard Expiry (`100%`)
- At `90%`, run **Deadline Negotiation** if recall gaps remain.
- Declare **Honest Completion** (`verified_complete` when recall check succeeded; `partial_verified` if some concepts still need drills; `stopped_unverified` if no recall check occurred).
- Optionally offer a 24-hour spaced-repetition check-in (`schedule_checkin`) when tools are connected.

## Domain Tangent Heuristics
- **Necessary Dependency:** Prerequisite concept required to understand the current mental model.
- **Useful Nonessential:** Historical background, deep internals, or alternative frameworks.
- **Unrelated Parking Lot:** Interesting side questions outside today's syllabus.
