/**
 * Core 4-phase Timebox timer state and pacing calculations.
 * Zero external dependencies so it runs natively in Chrome MV3 and Node/Vitest.
 */

export const PRESET_MINUTES = Object.freeze([15, 25, 45, 60]);

export const MIN_DURATION_MINUTES = 1;
export const MAX_DURATION_MINUTES = 1440;

export const PHASE_META = Object.freeze({
  roadmap: Object.freeze({
    id: 'roadmap',
    label: 'Roadmap',
    band: '0–25%',
    color: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.16)',
    guidance: 'Lock 1 goal, propose 2–4 milestones, and start Step 1 immediately.',
  }),
  focus: Object.freeze({
    id: 'focus',
    label: 'Focus',
    band: '25–75%',
    color: '#818cf8',
    bg: 'rgba(129, 140, 248, 0.16)',
    guidance: 'Work in tight interactive chunks and park tangents.',
  }),
  wrapup: Object.freeze({
    id: 'wrapup',
    label: 'Wrap-Up',
    band: '75–95%',
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.18)',
    guidance: 'No new threads. Finish the highest-value open item.',
  }),
  hard_stop: Object.freeze({
    id: 'hard_stop',
    label: 'Hard Stop',
    band: '100%',
    color: '#f43f5e',
    bg: 'rgba(244, 63, 94, 0.22)',
    guidance: 'Stop immediately. Output a 3-bullet recap + Continue in New Chat prompt.',
  }),
});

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
    startedAtMs: null,
    endsAtMs: null,
    pausedAtMs: null,
    remainingMsWhenPaused: durationMinutes * 60 * 1000,
    hardStopNotified: false,
    hardStopAutoSent: false,
  };
}

/**
 * Starts a new running timer state.
 * @param {{ durationMinutes: number, topic?: string, nowMs?: number, sessionId?: string }} options
 */
export function createTimerState({ durationMinutes, topic = '', nowMs = Date.now(), sessionId } = {}) {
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
    startedAtMs: nowMs,
    endsAtMs: nowMs + totalMs,
    pausedAtMs: null,
    remainingMsWhenPaused: null,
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
 * Resets a timer back to idle while preserving its configured duration and topic.
 */
export function resetTimer(state) {
  const durationMinutes = state?.durationMinutes ? validateDurationMinutes(state.durationMinutes) : 25;
  return {
    ...createIdleTimerState(durationMinutes),
    topic: state?.topic ? String(state.topic).trim().slice(0, 120) : '',
  };
}

/**
 * Maps elapsed percentage (0..100+) to one of the 4 Timebox phases.
 * Matches server/src/time.ts and docs/app.js boundaries:
 * - 0–25%: roadmap
 * - 25–75%: focus
 * - 75–95%: wrapup
 * - >=95% (or remaining === 0): hard_stop
 */
export function computePhaseFromPercent(percentElapsed, remainingMs = 1) {
  if (remainingMs <= 0 || percentElapsed >= 95) {
    return PHASE_META.hard_stop;
  }
  if (percentElapsed >= 75) {
    return PHASE_META.wrapup;
  }
  if (percentElapsed >= 25) {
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
  }

  const rawPercent = (elapsedMs / totalMs) * 100;
  const percentElapsed = Math.min(100, Math.max(0, Math.round(rawPercent)));
  const phaseMeta =
    safeState.status === 'idle'
      ? PHASE_META.roadmap
      : computePhaseFromPercent(rawPercent, remainingMs);
  const isHardStop = safeState.status !== 'idle' && remainingMs <= 0;

  return {
    status: safeState.status,
    topic: safeState.topic || '',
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
    isHardStop,
  };
}
