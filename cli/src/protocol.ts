/**
 * Timebox 2.0 — Authoritative Core Protocol & Pacing Engine.
 *
 * Single source of truth: `core/protocol.ts`.
 * `server/src/protocol.ts` and `cli/src/protocol.ts` are synced copies kept
 * identical to this file (verified by `scripts/validate-repo.mjs`) so both
 * standalone Cloudflare Worker and npm CLI builds remain self-contained.
 */

export const TIMEBOX_PROTOCOL_VERSION = '2.0.0' as const;

/**
 * Timebox 2.0 phase boundary percentages:
 * - 0–15%   Roadmap (lock objective, Definition of Done, Scope Ladder)
 * - 15–70%  Focus (Deliverable First, scannable chunks, Scope Ladder execution)
 * - 70–90%  Wrap-up (Scope Freeze, Verification Reserve)
 * - 90–100% Finalization (Deadline Negotiation, Honest Completion, continuation prompt)
 * - 100%    Hard Stop / Expired (no silent overtime)
 */
export const PHASE_THRESHOLDS = {
  ROADMAP_MAX: 15,
  FOCUS_MAX: 70,
  WRAPUP_MAX: 90,
  FINALIZATION_MAX: 100,
} as const;

/**
 * Runtime pacing phase keys preserving backward compatibility with v1 callers
 * (`roadmap`, `focus`, `wrapup`, `hard_stop`) while introducing `finalization`
 * for the 90-100% band.
 */
export const PACING_PHASES = [
  'roadmap',
  'focus',
  'wrapup',
  'finalization',
  'hard_stop',
] as const;

export type PacingPhase = (typeof PACING_PHASES)[number];

/**
 * Canonical Timebox 2.0 phase identifiers for Release 2 (API v2) consumers.
 */
export const CANONICAL_V2_PHASES = [
  'roadmap',
  'focus',
  'wrap_up',
  'finalization',
  'expired',
] as const;

export type CanonicalPacingPhase = (typeof CANONICAL_V2_PHASES)[number];

export const PACING_BANDS = [
  '0-15%',
  '15-70%',
  '70-90%',
  '90-100%',
  '100%',
] as const;

export type PacingBand = (typeof PACING_BANDS)[number];

export const PHASE_TO_CANONICAL: Readonly<Record<PacingPhase, CanonicalPacingPhase>> = {
  roadmap: 'roadmap',
  focus: 'focus',
  wrapup: 'wrap_up',
  finalization: 'finalization',
  hard_stop: 'expired',
};

export const CANONICAL_TO_PHASE: Readonly<Record<CanonicalPacingPhase, PacingPhase>> = {
  roadmap: 'roadmap',
  focus: 'focus',
  wrap_up: 'wrapup',
  finalization: 'finalization',
  expired: 'hard_stop',
};

export function toCanonicalPhase(phase: PacingPhase): CanonicalPacingPhase {
  return PHASE_TO_CANONICAL[phase];
}

export function fromCanonicalPhase(phase: CanonicalPacingPhase): PacingPhase {
  return CANONICAL_TO_PHASE[phase];
}

export function isPacingPhase(value: unknown): value is PacingPhase {
  return typeof value === 'string' && (PACING_PHASES as readonly string[]).includes(value);
}

/**
 * Scope Ladder tiers for Progressive Scope Reduction.
 */
export const SCOPE_LADDER_TIERS = [
  'minimum_viable',
  'standard',
  'stretch',
] as const;

export type ScopeLadderTier = (typeof SCOPE_LADDER_TIERS)[number];

export interface ScopeLadderDefinition {
  id: ScopeLadderTier;
  label: string;
  description: string;
}

export const SCOPE_LADDER_DEFINITIONS: Readonly<Record<ScopeLadderTier, ScopeLadderDefinition>> = {
  minimum_viable: {
    id: 'minimum_viable',
    label: 'Minimum Viable',
    description: 'Smallest verified outcome that still delivers real value when time tightens.',
  },
  standard: {
    id: 'standard',
    label: 'Standard',
    description: 'Target deliverable satisfying the locked Definition of Done.',
  },
  stretch: {
    id: 'stretch',
    label: 'Stretch',
    description: 'Optional polish or bonus outcomes pursued only if Standard completes early with Verification Reserve intact.',
  },
};

export function isScopeLadderTier(value: unknown): value is ScopeLadderTier {
  return typeof value === 'string' && (SCOPE_LADDER_TIERS as readonly string[]).includes(value);
}

export function normalizeScopeLadderTier(
  value?: string,
  fallback: ScopeLadderTier = 'standard',
): ScopeLadderTier {
  if (!value) return fallback;
  const normalized = value.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (isScopeLadderTier(normalized)) {
    return normalized;
  }
  return fallback;
}

/**
 * Honest Completion states (Rule 5).
 */
export const HONEST_COMPLETION_STATES = [
  'verified_complete',
  'partial_verified',
  'blocked',
  'failed',
  'stopped_unverified',
] as const;

export type HonestCompletionState = (typeof HONEST_COMPLETION_STATES)[number];

export interface HonestCompletionDefinition {
  id: HonestCompletionState;
  label: string;
  verified: boolean;
  description: string;
}

export const HONEST_COMPLETION_DEFINITIONS: Readonly<
  Record<HonestCompletionState, HonestCompletionDefinition>
> = {
  verified_complete: {
    id: 'verified_complete',
    label: 'Verified Complete',
    verified: true,
    description: 'Deliverable meets the locked Definition of Done and passed verification.',
  },
  partial_verified: {
    id: 'partial_verified',
    label: 'Partial Verified',
    verified: true,
    description: 'A meaningful subset is complete and verified; remaining items are clearly listed.',
  },
  blocked: {
    id: 'blocked',
    label: 'Blocked',
    verified: false,
    description: 'Progress stopped due to an external dependency, missing access/info, or unresolved blocker.',
  },
  failed: {
    id: 'failed',
    label: 'Failed',
    verified: false,
    description: 'Attempt failed with evidence (e.g., failing tests or disproved approach); recovery path stated.',
  },
  stopped_unverified: {
    id: 'stopped_unverified',
    label: 'Stopped Unverified',
    verified: false,
    description: 'Session ended before verification could run; output is explicitly flagged as unverified.',
  },
};

export function isHonestCompletionState(value: unknown): value is HonestCompletionState {
  return (
    typeof value === 'string' &&
    (HONEST_COMPLETION_STATES as readonly string[]).includes(value)
  );
}

export function normalizeHonestCompletionState(
  value?: string,
  fallback: HonestCompletionState = 'stopped_unverified',
): HonestCompletionState {
  if (!value) return fallback;
  const normalized = value.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (isHonestCompletionState(normalized)) {
    return normalized;
  }
  return fallback;
}

/**
 * Launch Task Profiles built into the Timebox 2.0 Core Protocol.
 */
export const TASK_PROFILES = [
  'developer',
  'study',
  'general_sprint',
] as const;

export type TaskProfile = (typeof TASK_PROFILES)[number];

export interface TaskProfileDefinition {
  id: TaskProfile;
  label: string;
  description: string;
  verification_focus: string;
}

export const TASK_PROFILE_DEFINITIONS: Readonly<Record<TaskProfile, TaskProfileDefinition>> = {
  developer: {
    id: 'developer',
    label: 'Developer Mode',
    description: 'Code, debugging, PRs, refactoring, and verification-first engineering sprints.',
    verification_focus: 'Run tests, typechecks, linters, and edge-case checks before claiming completion.',
  },
  study: {
    id: 'study',
    label: 'Study Mode',
    description: 'Active-recall concept mastery, exam prep, paper reading, and mock interviews.',
    verification_focus: 'Verify retention via rapid-fire active-recall checks or rubric evaluation.',
  },
  general_sprint: {
    id: 'general_sprint',
    label: 'General Sprint',
    description: 'Writing, specs, planning, research synthesis, and everyday knowledge work.',
    verification_focus: 'Review final artifact for completeness, clarity, and alignment with the Definition of Done.',
  },
};

export function isTaskProfile(value: unknown): value is TaskProfile {
  return typeof value === 'string' && (TASK_PROFILES as readonly string[]).includes(value);
}

export function normalizeTaskProfile(
  value?: string,
  fallback: TaskProfile = 'general_sprint',
): TaskProfile {
  if (!value) return fallback;
  const normalized = value.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (isTaskProfile(normalized)) {
    return normalized;
  }
  return fallback;
}

/**
 * Smart Tangent Intelligence buckets.
 */
export const TANGENT_BUCKETS = [
  'necessary_dependency',
  'useful_nonessential',
  'unrelated_parking_lot',
] as const;

export type TangentBucket = (typeof TANGENT_BUCKETS)[number];

export function isTangentBucket(value: unknown): value is TangentBucket {
  return typeof value === 'string' && (TANGENT_BUCKETS as readonly string[]).includes(value);
}

/**
 * Interruption Recovery actions.
 */
export const INTERRUPTION_ACTIONS = [
  'pause',
  'resume',
  'replan',
  'extend',
] as const;

export type InterruptionAction = (typeof INTERRUPTION_ACTIONS)[number];

export function isInterruptionAction(value: unknown): value is InterruptionAction {
  return typeof value === 'string' && (INTERRUPTION_ACTIONS as readonly string[]).includes(value);
}

/**
 * Explicit runtime / connection health states for V2.1 Connected Runtime.
 */
export const RUNTIME_STATES = [
  'connected',
  'degraded',
  'expired',
] as const;

export type RuntimeState = (typeof RUNTIME_STATES)[number];

export function isRuntimeState(value: unknown): value is RuntimeState {
  return typeof value === 'string' && (RUNTIME_STATES as readonly string[]).includes(value);
}

export interface RuntimeStateInput {
  isOvertime?: boolean;
  finished?: boolean;
  degraded?: boolean;
}

export function computeRuntimeState(input: RuntimeStateInput = {}): RuntimeState {
  if (input.degraded) {
    return 'degraded';
  }
  if (input.finished || input.isOvertime) {
    return 'expired';
  }
  return 'connected';
}

/**
 * User-approved handoff snapshot stored server-side behind a short-lived
 * cryptographically random opaque resume token.
 */
export interface ResumeSnapshot {
  objective: string;
  definition_of_done?: string;
  completed: string[];
  unfinished: string[];
  decisions: string[];
  next_action: string;
  profile: TaskProfile;
  scope_level: ScopeLadderTier;
  honest_completion?: HonestCompletionState;
  source_session_id?: string;
  created_at: string;
  expires_at: string;
}

/**
 * Formats remaining seconds into a concise label for `[Timebox: ...]` headers.
 */
export function formatRemainingShort(remainingSeconds: number): string {
  const safe = Math.max(0, Math.floor(remainingSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;

  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  }
  if (minutes > 0) {
    return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`;
  }
  return `${seconds}s`;
}

export interface PacingInfo {
  phase: PacingPhase;
  phase_band: PacingBand;
  phase_label: string;
  percent_elapsed: number;
  is_overtime: boolean;
  guidance: string;
  next_action: string;
}

/**
 * Computes the Timebox 2.0 4-phase pacing status for a session:
 * - 0–15%:   Roadmap (lock 1 concrete objective + Definition of Done + Scope Ladder)
 * - 15–70%:  Focus (Deliverable First, small scannable chunks, Scope Ladder execution)
 * - 70–90%:  Wrap-up (Scope Freeze, Verification Reserve, Deadline Negotiation if needed)
 * - 90–100%: Finalization (Deadline Negotiation at 90%, deliver result, Honest Completion, continuation prompt)
 * - 100%+:   Hard Stop / Expired (no silent overtime)
 */
export function computePacingPhase(elapsedMs: number, durationMs: number): PacingInfo {
  const safeElapsed = Math.max(0, elapsedMs);
  const rawPercent = durationMs <= 0 ? 100 : (safeElapsed / durationMs) * 100;
  const isOvertime = safeElapsed >= durationMs;
  const percentElapsed = Math.min(100, Math.round(rawPercent * 10) / 10);

  if (isOvertime || rawPercent >= PHASE_THRESHOLDS.FINALIZATION_MAX) {
    return {
      phase: 'hard_stop',
      phase_band: '100%',
      phase_label: 'Hard Stop (EXPIRED)',
      percent_elapsed: 100,
      is_overtime: true,
      guidance:
        'HARD STOP / EXPIRED (100% elapsed — no silent overtime). Declare the Honest Completion state (verified_complete | partial_verified | blocked | failed | stopped_unverified), deliver a crisp 3-bullet recap (Done / Open / Next), and output a ready-to-copy "Continue in New Chat" prompt. Post-Expiry rule: if the user messages again without explicitly exiting ("untimed", "exit timebox", "stop timebox"), open with [Timebox: EXPIRED] and ask in 1 short line whether to Start a new timebox, Extend, or Switch to untimed chat.',
      next_action:
        'Output the Honest Completion state, 3-bullet recap, and "Continue in New Chat" prompt, then hold the EXPIRED state until the user starts a new timebox, extends, or exits.',
    };
  }

  if (rawPercent >= PHASE_THRESHOLDS.WRAPUP_MAX) {
    return {
      phase: 'finalization',
      phase_band: '90-100%',
      phase_label: 'Finalization & Deadline Negotiation',
      percent_elapsed: percentElapsed,
      is_overtime: false,
      guidance:
        'Finalization (90-100% elapsed). Run Deadline Negotiation: surface remaining work vs. time so the user chooses to finish cleanly or extend explicitly. Prepare the Honest Completion state, 3-bullet recap, and continuation prompt.',
      next_action:
        'Deliver verified results, run Deadline Negotiation if work remains, and assign an Honest Completion state.',
    };
  }

  if (rawPercent >= PHASE_THRESHOLDS.FOCUS_MAX) {
    return {
      phase: 'wrapup',
      phase_band: '70-90%',
      phase_label: 'Wrap-Up & Verification',
      percent_elapsed: percentElapsed,
      is_overtime: false,
      guidance:
        'Wrap-up (70-90% elapsed). Enforce Scope Freeze and Verification Reserve: stop adding new scope, verify the deliverable against the Definition of Done, and explicitly announce any Scope Ladder reduction if time is tight.',
      next_action:
        'Freeze scope and verify the active deliverable against the Definition of Done.',
    };
  }

  if (rawPercent >= PHASE_THRESHOLDS.ROADMAP_MAX) {
    return {
      phase: 'focus',
      phase_band: '15-70%',
      phase_label: 'Focused Execution',
      percent_elapsed: percentElapsed,
      is_overtime: false,
      guidance:
        'Focus (15-70% elapsed). Deliverable First in small, scannable chunks along the Scope Ladder. Classify tangents (necessary dependency / useful nonessential / parking lot), guard against drift, and wrap up early if the Definition of Done is met.',
      next_action:
        'Deliver the next focused chunk toward the active Scope Ladder tier and end with one clear next step.',
    };
  }

  return {
    phase: 'roadmap',
    phase_band: '0-15%',
    phase_label: 'Roadmap & Goal Lock',
    percent_elapsed: percentElapsed,
    is_overtime: false,
    guidance:
      'Roadmap (0-15% elapsed). Lock 1 concrete objective, Definition of Done, and Scope Ladder (minimum_viable / standard / stretch) without over-planning, then jump straight into execution.',
    next_action:
      'Lock the objective, Definition of Done, and Scope Ladder, and begin the first deliverable chunk immediately.',
  };
}

/**
 * Formats the mandatory anti-drift `[Timebox: ...]` turn header for a pacing snapshot.
 * Returns `[Timebox: EXPIRED]` whenever `percent_elapsed >= 100`, `is_overtime` is true,
 * or `phase === 'hard_stop'`.
 */
export function formatTimeboxHeader(
  pacing: Pick<PacingInfo, 'phase' | 'phase_label' | 'percent_elapsed' | 'is_overtime'>,
  remainingLabel?: string,
): string {
  if (
    pacing.is_overtime ||
    pacing.phase === 'hard_stop' ||
    pacing.percent_elapsed >= PHASE_THRESHOLDS.FINALIZATION_MAX
  ) {
    return '[Timebox: EXPIRED]';
  }
  const trimmedRemaining = remainingLabel?.trim();
  if (trimmedRemaining) {
    return `[Timebox: ${trimmedRemaining} left | ${pacing.percent_elapsed}% — ${pacing.phase_label}]`;
  }
  return `[Timebox: ${pacing.percent_elapsed}% — ${pacing.phase_label}]`;
}

/**
 * Compact $0 Self-Restart handoff card emitted at 00:00 ([Timebox: EXPIRED]),
 * context limits, or multi-step fresh-chat transitions.
 */
export const RESUME_TOKEN_PREFIX = 'tb_res_' as const;
export const RESUME_CARD_HEADER = '[Timebox Resume]' as const;

export interface ResumeCard {
  goal: string;
  done: string;
  remaining: string;
  next_action: string;
  resume_token: string;
  profile?: TaskProfile;
  duration_minutes?: number;
  honest_completion?: HonestCompletionState;
}

export interface ResumeCardInput {
  goal?: string;
  done?: string | string[];
  remaining?: string | string[];
  next_action?: string;
  resume_token?: string;
  profile?: string;
  duration_minutes?: number;
  honest_completion?: string;
}

const RESUME_TOKEN_PATTERN = /^tb_res_[a-zA-Z0-9_-]{6,64}$/;

/**
 * Checks whether a string is a valid opaque or local `tb_res_...` resume token.
 */
export function isResumeToken(value: unknown): value is string {
  return typeof value === 'string' && RESUME_TOKEN_PATTERN.test(value.trim());
}

/**
 * Generates a $0 local `tb_res_...` resume token using Web Crypto when available,
 * with a deterministic fallback when an explicit seed is provided.
 */
export function createLocalResumeToken(seed?: string): string {
  if (seed && seed.trim()) {
    let hash = 2166136261;
    const normalized = seed.trim();
    for (let i = 0; i < normalized.length; i += 1) {
      hash ^= normalized.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const hex = (hash >>> 0).toString(16).padStart(8, '0');
    const slug = normalized
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '')
      .slice(0, 8);
    return `${RESUME_TOKEN_PREFIX}local_${slug || 'sprint'}_${hex}`;
  }

  const cryptoObj = (globalThis as { crypto?: { getRandomValues?: (arr: Uint8Array) => Uint8Array } }).crypto;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const bytes = new Uint8Array(8);
    cryptoObj.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${RESUME_TOKEN_PREFIX}local_${hex}`;
  }

  const fallback = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return `${RESUME_TOKEN_PREFIX}local_${fallback.slice(0, 16)}`;
}

function collapseResumeField(value: string | string[] | undefined, fallback: string, maxLen = 280): string {
  const joined = Array.isArray(value)
    ? value
        .map((item) => String(item ?? '').trim())
        .filter(Boolean)
        .join('; ')
    : String(value ?? '').trim();
  const singleLine = joined.replace(/\s+/g, ' ').trim();
  if (!singleLine) return fallback;
  return singleLine.slice(0, maxLen);
}

/**
 * Normalizes arbitrary input into a compact, valid `ResumeCard`.
 */
export function normalizeResumeCard(input: ResumeCardInput = {}): ResumeCard {
  const goal = collapseResumeField(input.goal, 'Continue active Timebox sprint', 180);
  const done = collapseResumeField(input.done, 'Prior sprint context captured', 280);
  const remaining = collapseResumeField(input.remaining, 'Finish remaining deliverables', 280);
  const next_action = collapseResumeField(input.next_action, 'Execute the highest-priority remaining step', 220);
  const rawToken = typeof input.resume_token === 'string' ? input.resume_token.trim() : '';
  const resume_token = isResumeToken(rawToken)
    ? rawToken
    : createLocalResumeToken(`${goal}|${next_action}`);

  const card: ResumeCard = {
    goal,
    done,
    remaining,
    next_action,
    resume_token,
  };

  if (input.profile) {
    card.profile = normalizeTaskProfile(input.profile, 'general_sprint');
  }
  if (
    typeof input.duration_minutes === 'number' &&
    Number.isFinite(input.duration_minutes) &&
    input.duration_minutes >= 1 &&
    input.duration_minutes <= 1440
  ) {
    card.duration_minutes = Math.round(input.duration_minutes);
  }
  if (input.honest_completion) {
    card.honest_completion = normalizeHonestCompletionState(
      input.honest_completion,
      'partial_verified',
    );
  }

  return card;
}

/**
 * Formats a compact, paste-ready `[Timebox Resume]` handoff prompt for free fresh-chat restarts.
 */
export function formatResumeCardPrompt(input: ResumeCardInput): string {
  const card = normalizeResumeCard(input);
  const lines = [
    RESUME_CARD_HEADER,
    `goal: ${card.goal}`,
    `done: ${card.done}`,
    `remaining: ${card.remaining}`,
    `next_action: ${card.next_action}`,
    `resume_token: ${card.resume_token}`,
  ];
  if (card.profile) {
    lines.push(`profile: ${card.profile}`);
  }
  if (card.duration_minutes !== undefined) {
    lines.push(`duration_minutes: ${card.duration_minutes}`);
  }
  if (card.honest_completion) {
    lines.push(`honest_completion: ${card.honest_completion}`);
  }
  lines.push(
    `Start a fresh ${card.duration_minutes ?? 25}-minute Timebox sprint and jump straight into next_action.`,
  );
  return lines.join('\n');
}

/**
 * Parses a `[Timebox Resume]` handoff prompt (or key-value resume_card block) back into a `ResumeCard`.
 * Returns `null` if no valid resume card fields are found.
 */
export function parseResumeCardPrompt(text: string): ResumeCard | null {
  if (typeof text !== 'string' || !text.trim()) {
    return null;
  }

  const fields: Record<string, string> = {};
  const lines = text.split(/\r?\n/);
  const knownKeys = new Set([
    'goal',
    'done',
    'remaining',
    'next_action',
    'resume_token',
    'profile',
    'duration_minutes',
    'honest_completion',
  ]);

  for (const rawLine of lines) {
    const match = rawLine.match(/^\s*([a-z_]+)\s*:\s*(.+?)\s*$/i);
    if (!match || !match[1] || !match[2]) continue;
    const key = match[1].toLowerCase();
    if (knownKeys.has(key)) {
      fields[key] = match[2].trim();
    }
  }

  if (!fields.goal && !fields.next_action && !fields.resume_token) {
    return null;
  }

  const parsedDuration = fields.duration_minutes ? Number(fields.duration_minutes) : undefined;
  return normalizeResumeCard({
    goal: fields.goal,
    done: fields.done,
    remaining: fields.remaining,
    next_action: fields.next_action,
    resume_token: fields.resume_token,
    profile: fields.profile,
    duration_minutes: Number.isFinite(parsedDuration) ? parsedDuration : undefined,
    honest_completion: fields.honest_completion,
  });
}
