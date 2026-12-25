import {
  MilestoneThreshold,
  PacingInfo,
  SprintSnapshot,
  StatusBarUrgency,
  TimeboxSession,
} from './types';

export const DEFAULT_HARD_STOP_GRACE_MS = 60 * 60 * 1000; // 60 minutes

export const MILESTONE_THRESHOLDS: readonly MilestoneThreshold[] = [50, 75, 100];

/**
 * Computes the 4-phase pacing status for a timebox session (mirrors cli/src/time.ts):
 * - 0-25%:   Roadmap & Goal Check
 * - 25-75%:  Focused Execution
 * - 75-95%:  Wrap-Up Warning (extends through 99.9% until exact 100% hard stop)
 * - 100%:    Hard Stop
 */
export function computePacingPhase(elapsedMs: number, durationMs: number): PacingInfo {
  const safeElapsed = Math.max(0, elapsedMs);
  const rawPercent = durationMs <= 0 ? 100 : (safeElapsed / durationMs) * 100;
  const isOvertime = safeElapsed >= durationMs;
  const percentElapsed = Math.min(100, Math.round(rawPercent * 10) / 10);

  if (isOvertime || rawPercent >= 100) {
    return {
      phase: 'hard_stop',
      phase_band: '100%',
      phase_label: 'Hard Stop',
      percent_elapsed: 100,
      is_overtime: true,
      guidance:
        'HARD STOP (100% elapsed). Stop immediately and write a crisp 3-bullet recap (Done / Open / Next).',
      next_action: 'Wrap up with a 3-bullet recap and copy handoff prompt.',
    };
  }

  if (rawPercent >= 75) {
    const isFinalCountdown = rawPercent >= 95;
    return {
      phase: 'wrapup',
      phase_band: '75-95%',
      phase_label: isFinalCountdown ? 'Final Wrap-Up' : 'Wrap-Up Warning',
      percent_elapsed: percentElapsed,
      is_overtime: false,
      guidance: isFinalCountdown
        ? 'Final countdown (>95% elapsed). Finish your current step and prepare the 3-bullet recap.'
        : 'Wrap-up warning (75-95% elapsed). Stop opening new threads and converge on the top open item.',
      next_action: 'Converge on the highest-priority open item before Hard Stop.',
    };
  }

  if (rawPercent >= 25) {
    return {
      phase: 'focus',
      phase_band: '25-75%',
      phase_label: 'Focused Execution',
      percent_elapsed: percentElapsed,
      is_overtime: false,
      guidance:
        'Focused execution (25-75% elapsed). Work in tight chunks, park tangents, and check progress.',
      next_action: 'Keep shipping the current milestone.',
    };
  }

  return {
    phase: 'roadmap',
    phase_band: '0-25%',
    phase_label: 'Roadmap & Goal Check',
    percent_elapsed: percentElapsed,
    is_overtime: false,
    guidance:
      'Roadmap & goal check (0-25% elapsed). Lock the single goal and start Milestone 1 immediately.',
    next_action: 'Confirm the goal and begin the first concrete step.',
  };
}

/**
 * Maps elapsed percentage to the 4 visual urgency tiers for the status bar:
 * - calm:      < 50%
 * - warm:      50% - 74.9%
 * - urgent:    75% - 99.9%
 * - hard_stop: 100% / overtime
 */
export function computeUrgencyLevel(
  percentElapsed: number,
  isOvertime: boolean,
): StatusBarUrgency {
  if (isOvertime || percentElapsed >= 100) {
    return 'hard_stop';
  }
  if (percentElapsed >= 75) {
    return 'urgent';
  }
  if (percentElapsed >= 50) {
    return 'warm';
  }
  return 'calm';
}

/**
 * Evaluates a TimeboxSession at a specific point in time.
 */
export function evaluateSession(session: TimeboxSession, now: Date = new Date()): SprintSnapshot {
  const startedMs = Date.parse(session.started_at);
  const endsMs = Date.parse(session.ends_at);
  const nowMs = now.getTime();

  const safeStartedMs = Number.isNaN(startedMs) ? nowMs : startedMs;
  const fallbackDurationMs = Math.max(1, Math.round(session.duration_minutes * 60 * 1000));
  const safeEndsMs = Number.isNaN(endsMs) ? safeStartedMs + fallbackDurationMs : endsMs;

  const durationMs = Math.max(1, safeEndsMs - safeStartedMs);
  const elapsedMs = Math.max(0, nowMs - safeStartedMs);
  const remainingMs = Math.max(0, safeEndsMs - nowMs);
  const overtimeMs = Math.max(0, nowMs - safeEndsMs);

  const pacing = computePacingPhase(elapsedMs, durationMs);
  const urgency = computeUrgencyLevel(pacing.percent_elapsed, pacing.is_overtime);

  return {
    session,
    now,
    elapsedSeconds: Math.floor(elapsedMs / 1000),
    remainingSeconds: Math.ceil(remainingMs / 1000),
    overtimeSeconds: Math.floor(overtimeMs / 1000),
    durationSeconds: Math.round(durationMs / 1000),
    percentElapsed: pacing.percent_elapsed,
    phase: pacing.phase,
    phaseBand: pacing.phase_band,
    phaseLabel: pacing.phase_label,
    urgency,
    isOvertime: pacing.is_overtime,
    guidance: pacing.guidance,
    nextAction: pacing.next_action,
  };
}

/**
 * Picks the single session to surface in the status bar:
 * 1. Most recently started running session (not completed, now < ends_at).
 * 2. Otherwise, most recently started uncompleted Hard-Stop session within `hardStopGraceMs`
 *    so the red 100% Hard Stop banner stays visible until wrapped up or cancelled.
 */
export function selectActiveSession(
  sessions: TimeboxSession[],
  now: Date = new Date(),
  hardStopGraceMs: number = DEFAULT_HARD_STOP_GRACE_MS,
): TimeboxSession | undefined {
  const nowMs = now.getTime();

  const valid = sessions
    .filter((s) => {
      if (!s || typeof s.session_id !== 'string' || !s.session_id.trim()) {
        return false;
      }
      if (s.completed_at) {
        return false;
      }
      const started = Date.parse(s.started_at);
      const ends = Date.parse(s.ends_at);
      return !Number.isNaN(started) && !Number.isNaN(ends);
    })
    .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at));

  const running = valid.find((s) => Date.parse(s.ends_at) > nowMs);
  if (running) {
    return running;
  }

  return valid.find((s) => {
    const overtimeMs = nowMs - Date.parse(s.ends_at);
    return overtimeMs >= 0 && overtimeMs <= hardStopGraceMs;
  });
}

/**
 * Returns milestones (50, 75, 100) that have been reached at `currentPercent`
 * and have not yet been notified for this session.
 */
export function getCrossedMilestones(
  currentPercent: number,
  alreadyNotified: ReadonlySet<MilestoneThreshold>,
): MilestoneThreshold[] {
  const crossed: MilestoneThreshold[] = [];
  for (const threshold of MILESTONE_THRESHOLDS) {
    if (currentPercent >= threshold && !alreadyNotified.has(threshold)) {
      crossed.push(threshold);
    }
  }
  return crossed;
}
