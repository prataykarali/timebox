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
  it('returns roadmap phase for 0-24.9%', () => {
    const res = computePacingPhase(2 * 60_000, 20 * 60_000);
    expect(res.phase).toBe('roadmap');
    expect(res.phase_band).toBe('0-25%');
    expect(res.percent_elapsed).toBe(10);
    expect(res.is_overtime).toBe(false);
  });

  it('returns focus phase for 25-74.9%', () => {
    const res = computePacingPhase(10 * 60_000, 20 * 60_000);
    expect(res.phase).toBe('focus');
    expect(res.phase_band).toBe('25-75%');
    expect(res.percent_elapsed).toBe(50);
    expect(res.is_overtime).toBe(false);
  });

  it('returns wrapup phase for 75-99.9% with final countdown label at >=95%', () => {
    const warn = computePacingPhase(16 * 60_000, 20 * 60_000);
    expect(warn.phase).toBe('wrapup');
    expect(warn.phase_band).toBe('75-95%');
    expect(warn.phase_label).toBe('Wrap-Up Warning');

    const final = computePacingPhase(19.5 * 60_000, 20 * 60_000);
    expect(final.phase).toBe('wrapup');
    expect(final.phase_label).toBe('Final Wrap-Up');
  });

  it('returns hard_stop phase at 100% and overtime', () => {
    const exact = computePacingPhase(20 * 60_000, 20 * 60_000);
    expect(exact.phase).toBe('hard_stop');
    expect(exact.phase_band).toBe('100%');
    expect(exact.is_overtime).toBe(true);
    expect(exact.percent_elapsed).toBe(100);

    const over = computePacingPhase(25 * 60_000, 20 * 60_000);
    expect(over.phase).toBe('hard_stop');
    expect(over.percent_elapsed).toBe(100);
  });
});

describe('computeUrgencyLevel', () => {
  it('maps elapsed percentage to calm, warm, urgent, and hard_stop', () => {
    expect(computeUrgencyLevel(0, false)).toBe('calm');
    expect(computeUrgencyLevel(49.9, false)).toBe('calm');
    expect(computeUrgencyLevel(50, false)).toBe('warm');
    expect(computeUrgencyLevel(74.9, false)).toBe('warm');
    expect(computeUrgencyLevel(75, false)).toBe('urgent');
    expect(computeUrgencyLevel(99.9, false)).toBe('urgent');
    expect(computeUrgencyLevel(100, false)).toBe('hard_stop');
    expect(computeUrgencyLevel(80, true)).toBe('hard_stop');
  });
});

describe('evaluateSession', () => {
  it('calculates remaining, elapsed, and urgency mid-sprint', () => {
    const session = makeSession();
    const now = new Date('2026-12-25T10:12:00.000Z'); // 12m elapsed = 60%
    const snap = evaluateSession(session, now);

    expect(snap.elapsedSeconds).toBe(720);
    expect(snap.remainingSeconds).toBe(480);
    expect(snap.overtimeSeconds).toBe(0);
    expect(snap.percentElapsed).toBe(60);
    expect(snap.phase).toBe('focus');
    expect(snap.urgency).toBe('warm');
    expect(snap.isOvertime).toBe(false);
  });

  it('calculates overtime once past ends_at', () => {
    const session = makeSession();
    const now = new Date('2026-12-25T10:21:30.000Z'); // 1m 30s overtime
    const snap = evaluateSession(session, now);

    expect(snap.remainingSeconds).toBe(0);
    expect(snap.overtimeSeconds).toBe(90);
    expect(snap.isOvertime).toBe(true);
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
  it('returns only newly crossed thresholds', () => {
    const notified = new Set<MilestoneThreshold>();
    expect(getCrossedMilestones(49.9, notified)).toEqual([]);
    expect(getCrossedMilestones(50, notified)).toEqual([50]);

    notified.add(50);
    expect(getCrossedMilestones(76, notified)).toEqual([75]);

    notified.add(75);
    expect(getCrossedMilestones(100, notified)).toEqual([100]);

    notified.add(100);
    expect(getCrossedMilestones(100, notified)).toEqual([]);
  });
});
