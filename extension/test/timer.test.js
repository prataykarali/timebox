import { describe, expect, it } from 'vitest';
import {
  PRESET_MINUTES,
  computePhaseFromPercent,
  computeTimerSnapshot,
  createIdleTimerState,
  createTimerState,
  formatDurationMs,
  pauseTimer,
  resetTimer,
  resumeTimer,
  validateDurationMinutes,
} from '../src/core/timer.js';

describe('timer core', () => {
  it('exposes the 4 standard presets', () => {
    expect(PRESET_MINUTES).toEqual([15, 25, 45, 60]);
  });

  it('validates duration bounds', () => {
    expect(validateDurationMinutes(25)).toBe(25);
    expect(validateDurationMinutes('45')).toBe(45);
    expect(() => validateDurationMinutes(0)).toThrow(RangeError);
    expect(() => validateDurationMinutes(-5)).toThrow(RangeError);
    expect(() => validateDurationMinutes(1441)).toThrow(RangeError);
    expect(() => validateDurationMinutes('abc')).toThrow(RangeError);
  });

  it('maps elapsed percentages to the 4 pacing phases accurately', () => {
    expect(computePhaseFromPercent(0, 60000).id).toBe('roadmap');
    expect(computePhaseFromPercent(24.9, 60000).id).toBe('roadmap');
    expect(computePhaseFromPercent(25, 60000).id).toBe('focus');
    expect(computePhaseFromPercent(74.9, 60000).id).toBe('focus');
    expect(computePhaseFromPercent(75, 60000).id).toBe('wrapup');
    expect(computePhaseFromPercent(94.9, 60000).id).toBe('wrapup');
    expect(computePhaseFromPercent(95, 60000).id).toBe('hard_stop');
    expect(computePhaseFromPercent(50, 0).id).toBe('hard_stop');
  });

  it('formats durations as MM:SS and H:MM:SS', () => {
    expect(formatDurationMs(0)).toBe('00:00');
    expect(formatDurationMs(500)).toBe('00:01');
    expect(formatDurationMs(25 * 60 * 1000)).toBe('25:00');
    expect(formatDurationMs(65 * 60 * 1000)).toBe('1:05:00');
  });

  it('tracks running, paused, resumed, hard-stop, and reset transitions', () => {
    const startMs = 1_700_000_000_000;
    const running = createTimerState({
      durationMinutes: 20,
      topic: 'Auth Flow',
      nowMs: startMs,
    });

    // At 20% (4 min elapsed) -> roadmap
    const snapRoadmap = computeTimerSnapshot(running, startMs + 4 * 60 * 1000);
    expect(snapRoadmap.phase).toBe('roadmap');
    expect(snapRoadmap.formattedRemaining).toBe('16:00');
    expect(snapRoadmap.isHardStop).toBe(false);

    // At 50% (10 min elapsed) -> focus
    const snapFocus = computeTimerSnapshot(running, startMs + 10 * 60 * 1000);
    expect(snapFocus.phase).toBe('focus');
    expect(snapFocus.percentElapsed).toBe(50);

    // Pause at 10 min elapsed, check 5 min later -> still 10:00 left
    const paused = pauseTimer(running, startMs + 10 * 60 * 1000);
    const snapPaused = computeTimerSnapshot(paused, startMs + 15 * 60 * 1000);
    expect(snapPaused.status).toBe('paused');
    expect(snapPaused.formattedRemaining).toBe('10:00');

    // Resume at +15 min, advance 6 min (total 16 min elapsed = 80%) -> wrapup
    const resumed = resumeTimer(paused, startMs + 15 * 60 * 1000);
    const snapWrapup = computeTimerSnapshot(resumed, startMs + 21 * 60 * 1000);
    expect(snapWrapup.phase).toBe('wrapup');
    expect(snapWrapup.formattedRemaining).toBe('04:00');

    // Advance past end -> 00:00 Hard Stop
    const snapHardStop = computeTimerSnapshot(resumed, startMs + 26 * 60 * 1000);
    expect(snapHardStop.phase).toBe('hard_stop');
    expect(snapHardStop.isHardStop).toBe(true);
    expect(snapHardStop.formattedRemaining).toBe('00:00');
    expect(snapHardStop.percentElapsed).toBe(100);
    expect(snapHardStop.overtimeMs).toBe(60 * 1000);

    // Reset preserves duration & topic
    const reset = resetTimer(resumed);
    expect(reset.status).toBe('idle');
    expect(reset.durationMinutes).toBe(20);
    expect(reset.topic).toBe('Auth Flow');

    const idleSnap = computeTimerSnapshot(createIdleTimerState(15));
    expect(idleSnap.formattedRemaining).toBe('15:00');
    expect(idleSnap.isHardStop).toBe(false);
  });
});
