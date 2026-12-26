import {
  MilestoneThreshold,
  PacingInfo,
  SprintSnapshot,
  StatusBarUrgency,
  TimeboxSession,
} from './types';

export const DEFAULT_HARD_STOP_GRACE_MS = 60 * 60 * 1000; // 60 minutes

export const PHASE_THRESHOLDS = {
  ROADMAP_MAX: 15,
  FOCUS_MAX: 70,
  WRAPUP_MAX: 90,
  FINALIZATION_MAX: 100,
} as const;

export const MILESTONE_THRESHOLDS: readonly MilestoneThreshold[] = [70, 90, 100];

/**
 * Computes the Timebox 2.0 4-phase pacing status for a timebox session (mirrors core/protocol.ts):
 * - 0–15%:   Roadmap (lock objective, Definition of Done, Scope Ladder)
 * - 15–70%:  Focus (Deliverable First, small scannable chunks, Scope Ladder execution)
 * - 70–90%:  Wrap-Up (Scope Freeze, Verification Reserve)
 * - 90–100%: Finalization (Deadline Negotiation, Honest Completion, continuation prompt)
 * - 100%:    Hard Stop (no silent overtime)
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
      phase_label: 'Hard Stop',
      percent_elapsed: 100,
      is_overtime: true,
      guidance:
        'HARD STOP (100% elapsed — no silent overtime). Stop immediately, declare Honest Completion, and write a crisp 3-bullet recap (Done / Open / Next).',
      next_action: 'Wrap up with Honest Completion, a 3-bullet recap, and copy handoff prompt.',
    };
  }

  if (rawPercent >= PHASE_THRESHOLDS.WRAPUP_MAX) {
    return {
      phase: 'finalization',
      phase_band: '90-100%',
      phase_label: 'Finalization',
      percent_elapsed: percentElapsed,
      is_overtime: false,
      guidance:
        'Finalization (90-100% elapsed). Run Deadline Negotiation, finalize verified results, and prepare your Honest Completion 3-bullet recap.',
      next_action: 'Finish your current step, assign Honest Completion, and prepare the 3-bullet recap.',
    };
  }

  if (rawPercent >= PHASE_THRESHOLDS.FOCUS_MAX) {
    return {
      phase: 'wrapup',
      phase_band: '70-90%',
      phase_label: 'Wrap-Up',
      percent_elapsed: percentElapsed,
      is_overtime: false,
      guidance:
        'Wrap-Up (70-90% elapsed). Enforce Scope Freeze and Verification Reserve: stop adding new scope and verify the deliverable against your Definition of Done.',
      next_action: 'Freeze scope and verify the active deliverable before Finalization.',
    };
  }

  if (rawPercent >= PHASE_THRESHOLDS.ROADMAP_MAX) {
    return {
      phase: 'focus',
      phase_band: '15-70%',
      phase_label: 'Focus',
      percent_elapsed: percentElapsed,
      is_overtime: false,
      guidance:
        'Focus (15-70% elapsed). Deliverable First in small, scannable chunks along the Scope Ladder; park tangents and guard against drift.',
      next_action: 'Keep shipping the current milestone toward your Definition of Done.',
    };
  }

  return {
    phase: 'roadmap',
    phase_band: '0-15%',
    phase_label: 'Roadmap',
    percent_elapsed: percentElapsed,
    is_overtime: false,
    guidance:
      'Roadmap (0-15% elapsed). Lock 1 concrete objective, Definition of Done, and Scope Ladder, then jump straight into execution.',
    next_action: 'Lock the goal and begin the first concrete deliverable immediately.',
  };
}

/**
 * Maps elapsed percentage to the 4 visual urgency tiers for the status bar:
 * - calm:      < 70%   (Roadmap 0-15% & Focus 15-70%)
 * - warm:      70% - 89.9% (Wrap-Up 70-90%)
 * - urgent:    90% - 99.9% (Finalization 90-100%)
 * - hard_stop: 100% / overtime (Hard Stop)
 */
export function computeUrgencyLevel(
  percentElapsed: number,
  isOvertime: boolean,
): StatusBarUrgency {
  if (isOvertime || percentElapsed >= PHASE_THRESHOLDS.FINALIZATION_MAX) {
    return 'hard_stop';
  }
  if (percentElapsed >= PHASE_THRESHOLDS.WRAPUP_MAX) {
    return 'urgent';
  }
  if (percentElapsed >= PHASE_THRESHOLDS.FOCUS_MAX) {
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
 * Returns milestones (70, 90, 100) that have been reached at `currentPercent`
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
