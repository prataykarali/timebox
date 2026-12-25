import { describe, expect, it } from 'vitest';
import { computePacingPhase, getTime } from '../src/time.js';
import { TimeboxError } from '../src/types.js';

describe('getTime', () => {
  const fixedNow = new Date('2026-06-15T14:30:00.000Z');

  it('returns UTC time by default', () => {
    const res = getTime('UTC', fixedNow);
    expect(res.utc).toBe('2026-06-15T14:30:00.000Z');
    expect(res.unix_seconds).toBe(Math.floor(fixedNow.getTime() / 1000));
    expect(res.timezone).toBe('UTC');
    expect(res.local_date).toBe('2026-06-15');
    expect(res.local_time).toBe('14:30:00');
  });

  it('formats a requested IANA timezone accurately', () => {
    const res = getTime('America/New_York', fixedNow);
    expect(res.timezone).toBe('America/New_York');
    expect(res.local_date).toBe('2026-06-15');
    expect(res.local_time).toBe('10:30:00');
    expect(res.utc_offset).toBe('UTC-4');
  });

  it('throws a TimeboxError for an invalid timezone', () => {
    expect(() => getTime('Mars/Olympus_Mons', fixedNow)).toThrow(TimeboxError);
  });
});

describe('computePacingPhase', () => {
  const durationMs = 20 * 60 * 1000; // 20 minutes

  it('returns roadmap phase at 0% and 24.9%', () => {
    const start = computePacingPhase(0, durationMs);
    expect(start.phase).toBe('roadmap');
    expect(start.phase_band).toBe('0-25%');
    expect(start.percent_elapsed).toBe(0);
    expect(start.is_overtime).toBe(false);

    const nearEnd = computePacingPhase(durationMs * 0.249, durationMs);
    expect(nearEnd.phase).toBe('roadmap');
    expect(nearEnd.phase_band).toBe('0-25%');
  });

  it('returns focus phase from 25% up to 74.9%', () => {
    const at25 = computePacingPhase(durationMs * 0.25, durationMs);
    expect(at25.phase).toBe('focus');
    expect(at25.phase_band).toBe('25-75%');
    expect(at25.percent_elapsed).toBe(25);

    const at74 = computePacingPhase(durationMs * 0.749, durationMs);
    expect(at74.phase).toBe('focus');
    expect(at74.phase_band).toBe('25-75%');
  });

  it('returns wrapup phase from 75% through 99.9%', () => {
    const at75 = computePacingPhase(durationMs * 0.75, durationMs);
    expect(at75.phase).toBe('wrapup');
    expect(at75.phase_band).toBe('75-95%');
    expect(at75.is_overtime).toBe(false);

    const at96 = computePacingPhase(durationMs * 0.96, durationMs);
    expect(at96.phase).toBe('wrapup');
    expect(at96.phase_label).toBe('Final Wrap-Up');
    expect(at96.is_overtime).toBe(false);
  });

  it('returns hard_stop phase at 100% and overtime with recap guidance', () => {
    const at100 = computePacingPhase(durationMs, durationMs);
    expect(at100.phase).toBe('hard_stop');
    expect(at100.phase_band).toBe('100%');
    expect(at100.percent_elapsed).toBe(100);
    expect(at100.is_overtime).toBe(true);
    expect(at100.guidance).toContain('3-bullet recap');
    expect(at100.guidance).toContain('Continue in New Chat');

    const overtime = computePacingPhase(durationMs * 1.5, durationMs);
    expect(overtime.phase).toBe('hard_stop');
    expect(overtime.percent_elapsed).toBe(100);
    expect(overtime.is_overtime).toBe(true);
  });
});
