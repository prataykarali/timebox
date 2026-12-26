/**
 * Core 4-phase Timebox timer state and pacing calculations.
 * Zero external dependencies so it runs natively in Chrome MV3 and Node/Vitest.
 */

export const PRESET_MINUTES = Object.freeze([15, 25, 45, 60]);

export const MIN_DURATION_MINUTES = 1;
export const MAX_DURATION_MINUTES = 1440;

/**
 * Timebox 2.0 phase boundary percentages:
 * - 0–15%   Roadmap
 * - 15–70%  Focus
 * - 70–90%  Wrap-up
 * - 90–100% Finalization
 * - 100%    Hard Stop (EXPIRED)
 */
export const PHASE_THRESHOLDS = Object.freeze({
  ROADMAP_MAX: 15,
  FOCUS_MAX: 70,
  WRAPUP_MAX: 90,
  FINALIZATION_MAX: 100,
});

export const TASK_PROFILES = Object.freeze({
  developer: Object.freeze({
    id: 'developer',
    label: 'Developer Mode',
    shortLabel: 'Developer',
    description: 'Code, debugging, PRs, refactoring, and verification-first sprints.',
  }),
  study: Object.freeze({
    id: 'study',
    label: 'Study Mode',
    shortLabel: 'Study',
    description: 'Active-recall concept mastery, exam prep, paper reading, and mock interviews.',
  }),
  general_sprint: Object.freeze({
    id: 'general_sprint',
    label: 'General Sprint',
    shortLabel: 'General',
    description: 'Writing, specs, planning, research synthesis, and knowledge work.',
  }),
});

export const SCOPE_LADDER_TIERS = Object.freeze({
  minimum_viable: Object.freeze({
    id: 'minimum_viable',
    label: 'Minimum Viable',
    description: 'Smallest verified outcome that still delivers real value when time tightens.',
  }),
  standard: Object.freeze({
    id: 'standard',
    label: 'Standard',
    description: 'Target deliverable satisfying the locked Definition of Done.',
  }),
  stretch: Object.freeze({
    id: 'stretch',
    label: 'Stretch',
    description: 'Optional polish pursued only if Standard completes with Verification Reserve intact.',
  }),
});

export const HONEST_COMPLETION_STATES = Object.freeze({
  verified_complete: Object.freeze({
    id: 'verified_complete',
    label: 'Verified Complete',
    verified: true,
    color: '#34d399',
    bg: 'rgba(52, 211, 153, 0.16)',
  }),
  partial_verified: Object.freeze({
    id: 'partial_verified',
    label: 'Partial (Verified)',
    verified: true,
    color: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.16)',
  }),
  blocked: Object.freeze({
    id: 'blocked',
    label: 'Blocked',
    verified: false,
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.18)',
  }),
  failed: Object.freeze({
    id: 'failed',
    label: 'Failed',
    verified: false,
    color: '#f43f5e',
    bg: 'rgba(244, 63, 94, 0.2)',
  }),
  stopped_unverified: Object.freeze({
    id: 'stopped_unverified',
    label: 'Stopped (Unverified)',
    verified: false,
    color: '#94a3b8',
    bg: 'rgba(148, 163, 184, 0.18)',
  }),
});

export const PHASE_META = Object.freeze({
  roadmap: Object.freeze({
    id: 'roadmap',
    label: 'Roadmap',
    band: '0–15%',
    color: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.16)',
    guidance: 'Lock 1 concrete objective, Definition of Done, and Scope Ladder — then start immediately.',
  }),
  focus: Object.freeze({
    id: 'focus',
    label: 'Focus',
    band: '15–70%',
    color: '#818cf8',
    bg: 'rgba(129, 140, 248, 0.16)',
    guidance: 'Deliverable first in tight scannable chunks along the Scope Ladder; park tangents.',
  }),
  wrapup: Object.freeze({
    id: 'wrapup',
    label: 'Wrap-up',
    band: '70–90%',
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.18)',
    guidance: 'Scope Freeze & Verification Reserve. Verify against Definition of Done; step down scope if tight.',
  }),
  finalization: Object.freeze({
    id: 'finalization',
    label: 'Finalization',
    band: '90–100%',
    color: '#f97316',
    bg: 'rgba(249, 115, 22, 0.2)',
    guidance: 'Deadline Negotiation. Deliver verified output, choose Honest Completion, and prepare handoff.',
  }),
  hard_stop: Object.freeze({
    id: 'hard_stop',
    label: 'Hard Stop (EXPIRED)',
    band: '100%',
    color: '#f43f5e',
    bg: 'rgba(244, 63, 94, 0.22)',
    guidance: 'Hard Expiry (no silent overtime). Record Honest Completion, 3-bullet recap, and Continue in New Chat prompt.',
  }),
});

export function normalizeTaskProfile(value, fallback = 'general_sprint') {
  if (typeof value !== 'string') return fallback;
  const normalized = value.trim().toLowerCase().replace(/[\s-]+/g, '_');
  return Object.prototype.hasOwnProperty.call(TASK_PROFILES, normalized) ? normalized : fallback;
}

export function normalizeScopeTier(value, fallback = 'standard') {
  if (typeof value !== 'string') return fallback;
  const normalized = value.trim().toLowerCase().replace(/[\s-]+/g, '_');
  return Object.prototype.hasOwnProperty.call(SCOPE_LADDER_TIERS, normalized) ? normalized : fallback;
}

export function normalizeCompletionState(value, fallback = 'stopped_unverified') {
  if (typeof value !== 'string') return fallback;
  const normalized = value.trim().toLowerCase().replace(/[\s-]+/g, '_');
  return Object.prototype.hasOwnProperty.call(HONEST_COMPLETION_STATES, normalized)
    ? normalized
    : fallback;
}

/**
 * Steps down the Scope Ladder one rung: stretch -> standard -> minimum_viable.
 */
export function stepDownScopeTier(currentTier) {
  const normalized = normalizeScopeTier(currentTier, 'standard');
  if (normalized === 'stretch') return 'standard';
  return 'minimum_viable';
}

/**
 * Validates and normalizes a duration in minutes (1..1440).
 * @param {number|string} value
 * @returns {number}
 */
export function validateDurationMinutes(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < MIN_DURATION_MINUTES || num > MAX_DURATION_MINUTES) {
    throw new RangeError(
      `Duration must be between ${MIN_DURATION_MINUTES} and ${MAX_DURATION_MINUTES} minutes.`,
    );
  }
  return Math.round(num * 100) / 100;
}

/**
 * Creates a fresh idle timer state.
 * @param {number} [defaultDurationMinutes=25]
 */
export function createIdleTimerState(defaultDurationMinutes = 25) {
  const durationMinutes = validateDurationMinutes(defaultDurationMinutes);
  return {
    status: 'idle',
    sessionId: null,
    durationMinutes,
    topic: '',
    profile: 'general_sprint',
    definitionOfDone: '',
    scopeTier: 'standard',
    startedAtMs: null,
    endsAtMs: null,
    pausedAtMs: null,
    remainingMsWhenPaused: durationMinutes * 60 * 1000,
    actualElapsedMs: 0,
    finishedAtMs: null,
    completionState: null,
    doneSummary: '',
    nextSummary: '',
    hardStopNotified: false,
    hardStopAutoSent: false,
  };
}

/**
 * Starts a new running timer state.
 * @param {{
 *   durationMinutes: number,
 *   topic?: string,
 *   profile?: string,
 *   definitionOfDone?: string,
 *   scopeTier?: string,
 *   nowMs?: number,
 *   sessionId?: string
 * }} options
 */
export function createTimerState({
  durationMinutes,
  topic = '',
  profile = 'general_sprint',
  definitionOfDone = '',
  scopeTier = 'standard',
  nowMs = Date.now(),
  sessionId,
} = {}) {
  const validMinutes = validateDurationMinutes(durationMinutes);
  const totalMs = Math.round(validMinutes * 60 * 1000);
  const resolvedSessionId =
    typeof sessionId === 'string' && sessionId.trim()
      ? sessionId.trim()
      : `tb_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;
  return {
    status: 'running',
    sessionId: resolvedSessionId,
    durationMinutes: validMinutes,
    topic: String(topic || '').trim().slice(0, 120),
    profile: normalizeTaskProfile(profile),
    definitionOfDone: String(definitionOfDone || '').trim().slice(0, 240),
    scopeTier: normalizeScopeTier(scopeTier),
    startedAtMs: nowMs,
    endsAtMs: nowMs + totalMs,
    pausedAtMs: null,
    remainingMsWhenPaused: null,
    actualElapsedMs: 0,
    finishedAtMs: null,
    completionState: null,
    doneSummary: '',
    nextSummary: '',
    hardStopNotified: false,
    hardStopAutoSent: false,
  };
}

/**
 * Returns a stable identifier for the current timer run, or null when idle.
 * @param {Record<string, any>|null|undefined} state
 * @returns {string|null}
 */
export function getTimerSessionKey(state) {
  if (!state || typeof state !== 'object' || state.status === 'idle') {
    return null;
  }
  if (typeof state.sessionId === 'string' && state.sessionId.trim()) {
    return state.sessionId.trim();
  }
  if (typeof state.startedAtMs === 'number' && Number.isFinite(state.startedAtMs)) {
    return `${state.startedAtMs}_${state.durationMinutes || 25}`;
  }
  return null;
}

/**
 * Pauses a running timer, preserving remaining milliseconds.
 */
export function pauseTimer(state, nowMs = Date.now()) {
  if (!state || state.status !== 'running') {
    return state;
  }
  const remainingMs = Math.max(0, state.endsAtMs - nowMs);
  return {
    ...state,
    status: 'paused',
    pausedAtMs: nowMs,
    remainingMsWhenPaused: remainingMs,
  };
}

/**
 * Resumes a paused timer from its remaining milliseconds.
 */
export function resumeTimer(state, nowMs = Date.now()) {
  if (!state || state.status !== 'paused') {
    return state;
  }
  const totalMs = Math.round(state.durationMinutes * 60 * 1000);
  const remainingMs = Math.max(0, state.remainingMsWhenPaused ?? totalMs);
  const elapsedMs = Math.max(0, totalMs - remainingMs);
  return {
    ...state,
    status: 'running',
    startedAtMs: nowMs - elapsedMs,
    endsAtMs: nowMs + remainingMs,
    pausedAtMs: null,
    remainingMsWhenPaused: null,
  };
}

/**
 * Extends an active, paused, or expired timer by `extraMinutes` (default +5m).
 * Re-arms Hard Stop notifications & auto-send when extending past expiry.
 */
export function extendTimer(state, extraMinutes = 5, nowMs = Date.now()) {
  const validExtra = validateDurationMinutes(extraMinutes);
  const extraMs = Math.round(validExtra * 60 * 1000);

  if (!state || state.status === 'idle') {
    return createTimerState({
      durationMinutes: validExtra,
      topic: state?.topic || '',
      profile: state?.profile || 'general_sprint',
      definitionOfDone: state?.definitionOfDone || '',
      scopeTier: state?.scopeTier || 'standard',
      nowMs,
    });
  }

  const nextDuration = Math.min(
    MAX_DURATION_MINUTES,
    Math.round(((Number(state.durationMinutes) || 25) + validExtra) * 100) / 100,
  );

  if (state.status === 'paused') {
    return {
      ...state,
      durationMinutes: nextDuration,
      remainingMsWhenPaused: Math.max(0, state.remainingMsWhenPaused ?? 0) + extraMs,
      hardStopNotified: false,
      hardStopAutoSent: false,
    };
  }

  const currentRemaining =
    state.status === 'running' && typeof state.endsAtMs === 'number'
      ? Math.max(0, state.endsAtMs - nowMs)
      : 0;
  const nextRemaining = currentRemaining + extraMs;
  const nextTotalMs = Math.round(nextDuration * 60 * 1000);
  const nextElapsedMs = Math.max(0, nextTotalMs - nextRemaining);
  const wasExpiredOrFinished = currentRemaining <= 0 || state.status === 'finished';

  return {
    ...state,
    status: 'running',
    sessionId: wasExpiredOrFinished
      ? `tb_${nowMs}_${Math.random().toString(36).slice(2, 8)}`
      : state.sessionId,
    durationMinutes: nextDuration,
    startedAtMs: nowMs - nextElapsedMs,
    endsAtMs: nowMs + nextRemaining,
    pausedAtMs: null,
    remainingMsWhenPaused: null,
    finishedAtMs: null,
    completionState: null,
    hardStopNotified: false,
    hardStopAutoSent: false,
  };
}

/**
 * Updates Scope Ladder tier (or steps down automatically if omitted) and optional
 * objective / Definition of Done / profile mid-sprint without resetting the clock.
 */
export function replanTimer(state, patch = {}) {
  if (!state || typeof state !== 'object') {
    return state;
  }
  const nextScopeTier =
    patch.scopeTier !== undefined
      ? normalizeScopeTier(patch.scopeTier, state.scopeTier || 'standard')
      : stepDownScopeTier(state.scopeTier || 'standard');

  return {
    ...state,
    scopeTier: nextScopeTier,
    topic:
      patch.topic !== undefined
        ? String(patch.topic || '').trim().slice(0, 120)
        : state.topic || '',
    definitionOfDone:
      patch.definitionOfDone !== undefined
        ? String(patch.definitionOfDone || '').trim().slice(0, 240)
        : state.definitionOfDone || '',
    profile:
      patch.profile !== undefined
        ? normalizeTaskProfile(patch.profile, state.profile || 'general_sprint')
        : normalizeTaskProfile(state.profile),
  };
}

/**
 * Explicitly finishes a sprint with an Honest Completion state and concise Done / Next summary.
 */
export function finishTimer(
  state,
  {
    completionState = 'verified_complete',
    doneSummary = '',
    nextSummary = '',
    nowMs = Date.now(),
  } = {},
) {
  const baseState = state && typeof state === 'object' ? state : createIdleTimerState(25);
  const snap = computeTimerSnapshot(baseState, nowMs);
  return {
    ...baseState,
    status: 'finished',
    pausedAtMs: null,
    remainingMsWhenPaused: snap.remainingMs,
    actualElapsedMs: snap.elapsedMs,
    finishedAtMs: nowMs,
    completionState: normalizeCompletionState(completionState),
    doneSummary: String(doneSummary || '').trim().slice(0, 320),
    nextSummary: String(nextSummary || '').trim().slice(0, 320),
  };
}

/**
 * Resets a timer back to idle while preserving its configured duration, topic, profile, DoD, and scope.
 */
export function resetTimer(state) {
  const durationMinutes = state?.durationMinutes ? validateDurationMinutes(state.durationMinutes) : 25;
  return {
    ...createIdleTimerState(durationMinutes),
    topic: state?.topic ? String(state.topic).trim().slice(0, 120) : '',
    profile: normalizeTaskProfile(state?.profile),
    definitionOfDone: state?.definitionOfDone ? String(state.definitionOfDone).trim().slice(0, 240) : '',
    scopeTier: normalizeScopeTier(state?.scopeTier),
  };
}

/**
 * Maps elapsed percentage (0..100+) to one of the Timebox 2.0 pacing phases:
 * - 0–15%:   roadmap
 * - 15–70%:  focus
 * - 70–90%:  wrapup
 * - 90–100%: finalization
 * - >=100% (or remaining <= 0): hard_stop
 */
export function computePhaseFromPercent(percentElapsed, remainingMs = 1) {
  if (remainingMs <= 0 || percentElapsed >= PHASE_THRESHOLDS.FINALIZATION_MAX) {
    return PHASE_META.hard_stop;
  }
  if (percentElapsed >= PHASE_THRESHOLDS.WRAPUP_MAX) {
    return PHASE_META.finalization;
  }
  if (percentElapsed >= PHASE_THRESHOLDS.FOCUS_MAX) {
    return PHASE_META.wrapup;
  }
  if (percentElapsed >= PHASE_THRESHOLDS.ROADMAP_MAX) {
    return PHASE_META.focus;
  }
  return PHASE_META.roadmap;
}

/**
 * Formats milliseconds into MM:SS (or H:MM:SS if >= 60 minutes).
 */
export function formatDurationMs(ms) {
  const safeMs = Math.max(0, Number.isFinite(ms) ? ms : 0);
  const totalSeconds = Math.ceil(safeMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

/**
 * Computes a complete live UI snapshot for the given timer state at `nowMs`.
 */
export function computeTimerSnapshot(state, nowMs = Date.now()) {
  const safeState = state && typeof state === 'object' ? state : createIdleTimerState(25);
  const durationMinutes = Number(safeState.durationMinutes) || 25;
  const totalMs = Math.max(1000, Math.round(durationMinutes * 60 * 1000));

  let remainingMs = totalMs;
  let elapsedMs = 0;
  let overtimeMs = 0;

  if (safeState.status === 'running' && typeof safeState.endsAtMs === 'number') {
    const rawRemaining = safeState.endsAtMs - nowMs;
    remainingMs = Math.max(0, rawRemaining);
    overtimeMs = Math.max(0, -rawRemaining);
    elapsedMs = Math.max(0, totalMs - rawRemaining);
  } else if (safeState.status === 'paused') {
    remainingMs = Math.max(0, safeState.remainingMsWhenPaused ?? totalMs);
    elapsedMs = Math.max(0, totalMs - remainingMs);
  } else if (safeState.status === 'finished') {
    elapsedMs = Math.max(0, Number(safeState.actualElapsedMs) || 0);
    remainingMs = Math.max(0, totalMs - elapsedMs);
    overtimeMs = Math.max(0, elapsedMs - totalMs);
  }

  const rawPercent = (elapsedMs / totalMs) * 100;
  const percentElapsed = Math.min(100, Math.max(0, Math.round(rawPercent)));
  const phaseMeta =
    safeState.status === 'idle'
      ? PHASE_META.roadmap
      : computePhaseFromPercent(rawPercent, safeState.status === 'finished' ? Math.max(1, remainingMs) : remainingMs);
  const isHardStop = safeState.status === 'running' && remainingMs <= 0;
  const isFinished = safeState.status === 'finished';

  return {
    status: safeState.status,
    topic: safeState.topic || '',
    profile: normalizeTaskProfile(safeState.profile),
    profileLabel: TASK_PROFILES[normalizeTaskProfile(safeState.profile)].label,
    definitionOfDone: safeState.definitionOfDone || '',
    scopeTier: normalizeScopeTier(safeState.scopeTier),
    scopeLabel: SCOPE_LADDER_TIERS[normalizeScopeTier(safeState.scopeTier)].label,
    completionState: safeState.completionState || null,
    doneSummary: safeState.doneSummary || '',
    nextSummary: safeState.nextSummary || '',
    durationMinutes,
    totalMs,
    elapsedMs,
    remainingMs,
    overtimeMs,
    percentElapsed: isHardStop ? 100 : percentElapsed,
    phase: phaseMeta.id,
    phaseLabel: phaseMeta.label,
    phaseBand: phaseMeta.band,
    phaseColor: phaseMeta.color,
    phaseBg: phaseMeta.bg,
    guidance: phaseMeta.guidance,
    formattedRemaining: formatDurationMs(remainingMs),
    formattedElapsed: formatDurationMs(elapsedMs),
    isHardStop,
    isFinished,
  };
}
