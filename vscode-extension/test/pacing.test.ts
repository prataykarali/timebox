import { describe, expect, it } from 'vitest';
import {
  computePacingPhase,
  computeUrgencyLevel,
  evaluateSession,
  getCrossedMilestones,
  selectActiveSession,
} from '../src/pacing';
import { MilestoneThreshold, TimeboxSession } from '../src/types';

function makeSession(overrides: Partial<TimeboxSession> = {}): TimeboxSession {
  return {
    session_id: 'tb_111111111111',
    title: 'Feature Build',
    goal: 'Ship unit tests',
    duration_minutes: 20,
    started_at: '2026-12-25T10:00:00.000Z',
    ends_at: '2026-12-25T10:20:00.000Z',
    timezone: 'UTC',
    ...overrides,
  };
}

describe('computePacingPhase', () => {
  it('returns roadmap phase for 0-14.9%', () => {
    const start = computePacingPhase(0, 20 * 60_000);
    expect(start.phase).toBe('roadmap');
    expect(start.phase_band).toBe('0-15%');
    expect(start.phase_label).toBe('Roadmap');
    expect(start.percent_elapsed).toBe(0);
    expect(start.is_overtime).toBe(false);

    const nearEnd = computePacingPhase(2 * 60_000, 20 * 60_000);
    expect(nearEnd.phase).toBe('roadmap');
    expect(nearEnd.phase_band).toBe('0-15%');
    expect(nearEnd.percent_elapsed).toBe(10);
  });

  it('returns focus phase for 15-69.9%', () => {
    const start = computePacingPhase(3 * 60_000, 20 * 60_000);
    expect(start.phase).toBe('focus');
    expect(start.phase_band).toBe('15-70%');
    expect(start.phase_label).toBe('Focus');
    expect(start.percent_elapsed).toBe(15);

    const mid = computePacingPhase(10 * 60_000, 20 * 60_000);
    expect(mid.phase).toBe('focus');
    expect(mid.phase_band).toBe('15-70%');
    expect(mid.percent_elapsed).toBe(50);
    expect(mid.is_overtime).toBe(false);
  });

  it('returns wrapup phase for 70-89.9%', () => {
    const start = computePacingPhase(14 * 60_000, 20 * 60_000);
    expect(start.phase).toBe('wrapup');
    expect(start.phase_band).toBe('70-90%');
    expect(start.phase_label).toBe('Wrap-Up');
    expect(start.percent_elapsed).toBe(70);
    expect(start.is_overtime).toBe(false);

    const mid = computePacingPhase(16 * 60_000, 20 * 60_000);
    expect(mid.phase).toBe('wrapup');
    expect(mid.phase_band).toBe('70-90%');
    expect(mid.percent_elapsed).toBe(80);
  });

  it('returns finalization phase for 90-99.9%', () => {
    const start = computePacingPhase(18 * 60_000, 20 * 60_000);
    expect(start.phase).toBe('finalization');
    expect(start.phase_band).toBe('90-100%');
    expect(start.phase_label).toBe('Finalization');
    expect(start.percent_elapsed).toBe(90);
    expect(start.is_overtime).toBe(false);

    const late = computePacingPhase(19.5 * 60_000, 20 * 60_000);
    expect(late.phase).toBe('finalization');
    expect(late.phase_band).toBe('90-100%');
    expect(late.phase_label).toBe('Finalization');
    expect(late.percent_elapsed).toBe(97.5);
  });

  it('returns hard_stop phase at 100% and overtime', () => {
    const exact = computePacingPhase(20 * 60_000, 20 * 60_000);
    expect(exact.phase).toBe('hard_stop');
    expect(exact.phase_band).toBe('100%');
    expect(exact.phase_label).toBe('Hard Stop');
    expect(exact.is_overtime).toBe(true);
    expect(exact.percent_elapsed).toBe(100);

    const over = computePacingPhase(25 * 60_000, 20 * 60_000);
    expect(over.phase).toBe('hard_stop');
    expect(over.percent_elapsed).toBe(100);
  });
});

describe('computeUrgencyLevel', () => {
  it('maps elapsed percentage to calm (<70%), warm (70-89.9%), urgent (90-99.9%), and hard_stop (100%)', () => {
    expect(computeUrgencyLevel(0, false)).toBe('calm');
    expect(computeUrgencyLevel(15, false)).toBe('calm');
    expect(computeUrgencyLevel(69.9, false)).toBe('calm');
    expect(computeUrgencyLevel(70, false)).toBe('warm');
    expect(computeUrgencyLevel(89.9, false)).toBe('warm');
    expect(computeUrgencyLevel(90, false)).toBe('urgent');
    expect(computeUrgencyLevel(99.9, false)).toBe('urgent');
    expect(computeUrgencyLevel(100, false)).toBe('hard_stop');
    expect(computeUrgencyLevel(80, true)).toBe('hard_stop');
  });
});

describe('evaluateSession', () => {
  it('calculates remaining, elapsed, and urgency across Focus, Wrap-Up, and Finalization', () => {
    const session = makeSession();

    const focusSnap = evaluateSession(session, new Date('2026-12-25T10:12:00.000Z')); // 12m elapsed = 60%
    expect(focusSnap.elapsedSeconds).toBe(720);
    expect(focusSnap.remainingSeconds).toBe(480);
    expect(focusSnap.overtimeSeconds).toBe(0);
    expect(focusSnap.percentElapsed).toBe(60);
    expect(focusSnap.phase).toBe('focus');
    expect(focusSnap.phaseBand).toBe('15-70%');
    expect(focusSnap.urgency).toBe('calm');
    expect(focusSnap.isOvertime).toBe(false);

    const wrapupSnap = evaluateSession(session, new Date('2026-12-25T10:15:00.000Z')); // 15m elapsed = 75%
    expect(wrapupSnap.percentElapsed).toBe(75);
    expect(wrapupSnap.phase).toBe('wrapup');
    expect(wrapupSnap.phaseBand).toBe('70-90%');
    expect(wrapupSnap.urgency).toBe('warm');

    const finalSnap = evaluateSession(session, new Date('2026-12-25T10:19:00.000Z')); // 19m elapsed = 95%
    expect(finalSnap.percentElapsed).toBe(95);
    expect(finalSnap.phase).toBe('finalization');
    expect(finalSnap.phaseBand).toBe('90-100%');
    expect(finalSnap.urgency).toBe('urgent');
  });

  it('calculates overtime once past ends_at', () => {
    const session = makeSession();
    const now = new Date('2026-12-25T10:21:30.000Z'); // 1m 30s overtime
    const snap = evaluateSession(session, now);

    expect(snap.remainingSeconds).toBe(0);
    expect(snap.overtimeSeconds).toBe(90);
    expect(snap.isOvertime).toBe(true);
    expect(snap.phase).toBe('hard_stop');
    expect(snap.phaseBand).toBe('100%');
    expect(snap.urgency).toBe('hard_stop');
  });
});

describe('selectActiveSession', () => {
  it('prefers the most recently started running session', () => {
    const older = makeSession({
      session_id: 'tb_old',
      started_at: '2026-12-25T10:00:00.000Z',
      ends_at: '2026-12-25T10:30:00.000Z',
    });
    const newer = makeSession({
      session_id: 'tb_new',
      started_at: '2026-12-25T10:05:00.000Z',
      ends_at: '2026-12-25T10:25:00.000Z',
    });
    const now = new Date('2026-12-25T10:10:00.000Z');

    expect(selectActiveSession([older, newer], now)?.session_id).toBe('tb_new');
  });

  it('keeps an uncompleted hard-stop session visible within the grace window', () => {
    const expired = makeSession({
      session_id: 'tb_hardstop',
      started_at: '2026-12-25T10:00:00.000Z',
      ends_at: '2026-12-25T10:20:00.000Z',
    });
    const nowWithinGrace = new Date('2026-12-25T10:35:00.000Z');
    const nowPastGrace = new Date('2026-12-25T12:00:00.000Z');

    expect(selectActiveSession([expired], nowWithinGrace)?.session_id).toBe('tb_hardstop');
    expect(selectActiveSession([expired], nowPastGrace)).toBeUndefined();
  });

  it('ignores sessions marked completed_at', () => {
    const completed = makeSession({
      session_id: 'tb_done',
      completed_at: '2026-12-25T10:15:00.000Z',
    });
    const now = new Date('2026-12-25T10:16:00.000Z');

    expect(selectActiveSession([completed], now)).toBeUndefined();
  });
});

describe('getCrossedMilestones', () => {
  it('returns only newly crossed thresholds (70, 90, 100)', () => {
    const notified = new Set<MilestoneThreshold>();
    expect(getCrossedMilestones(69.9, notified)).toEqual([]);
    expect(getCrossedMilestones(70, notified)).toEqual([70]);

    notified.add(70);
    expect(getCrossedMilestones(91, notified)).toEqual([90]);

    notified.add(90);
    expect(getCrossedMilestones(100, notified)).toEqual([100]);

    notified.add(100);
    expect(getCrossedMilestones(100, notified)).toEqual([]);
  });
});
