import { describe, expect, it } from 'vitest';
import {
  PHASE_THRESHOLDS,
  PRESET_MINUTES,
  computePhaseFromPercent,
  computeTimerSnapshot,
  createIdleTimerState,
  createTimerState,
  extendTimer,
  finishTimer,
  formatDurationMs,
  pauseTimer,
  replanTimer,
  resetTimer,
  resumeTimer,
  stepDownScopeTier,
  validateDurationMinutes,
} from '../src/core/timer.js';

describe('timer core (Timebox 2.0)', () => {
  it('exposes the 4 standard presets and V2.0 phase thresholds', () => {
    expect(PRESET_MINUTES).toEqual([15, 25, 45, 60]);
    expect(PHASE_THRESHOLDS).toEqual({
      ROADMAP_MAX: 15,
      FOCUS_MAX: 70,
      WRAPUP_MAX: 90,
      FINALIZATION_MAX: 100,
    });
  });

  it('validates duration bounds', () => {
    expect(validateDurationMinutes(25)).toBe(25);
    expect(validateDurationMinutes('45')).toBe(45);
    expect(() => validateDurationMinutes(0)).toThrow(RangeError);
    expect(() => validateDurationMinutes(-5)).toThrow(RangeError);
    expect(() => validateDurationMinutes(1441)).toThrow(RangeError);
    expect(() => validateDurationMinutes('abc')).toThrow(RangeError);
  });

  it('maps elapsed percentages to Timebox 2.0 phases (15 / 70 / 90 / 100%)', () => {
    expect(computePhaseFromPercent(0, 60000).id).toBe('roadmap');
    expect(computePhaseFromPercent(14.9, 60000).id).toBe('roadmap');
    expect(computePhaseFromPercent(15, 60000).id).toBe('focus');
    expect(computePhaseFromPercent(69.9, 60000).id).toBe('focus');
    expect(computePhaseFromPercent(70, 60000).id).toBe('wrapup');
    expect(computePhaseFromPercent(89.9, 60000).id).toBe('wrapup');
    expect(computePhaseFromPercent(90, 60000).id).toBe('finalization');
    expect(computePhaseFromPercent(99.9, 60000).id).toBe('finalization');
    expect(computePhaseFromPercent(100, 60000).id).toBe('hard_stop');
    expect(computePhaseFromPercent(50, 0).id).toBe('hard_stop');
  });

  it('formats durations as MM:SS and H:MM:SS', () => {
    expect(formatDurationMs(0)).toBe('00:00');
    expect(formatDurationMs(500)).toBe('00:01');
    expect(formatDurationMs(25 * 60 * 1000)).toBe('25:00');
    expect(formatDurationMs(65 * 60 * 1000)).toBe('1:05:00');
  });

  it('tracks running, paused, resumed, finalization, hard-stop, and reset transitions', () => {
    const startMs = 1_700_000_000_000;
    const running = createTimerState({
      durationMinutes: 20,
      topic: 'Auth Flow',
      profile: 'developer',
      definitionOfDone: 'Unit tests pass',
      scopeTier: 'stretch',
      nowMs: startMs,
    });

    // At 10% (2 min elapsed) -> roadmap
    const snapRoadmap = computeTimerSnapshot(running, startMs + 2 * 60 * 1000);
    expect(snapRoadmap.phase).toBe('roadmap');
    expect(snapRoadmap.formattedRemaining).toBe('18:00');
    expect(snapRoadmap.isHardStop).toBe(false);
    expect(snapRoadmap.profileLabel).toBe('Developer Mode');
    expect(snapRoadmap.scopeLabel).toBe('Stretch');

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

    // Advance to 95% (19 min elapsed) -> finalization
    const snapFinal = computeTimerSnapshot(resumed, startMs + 24 * 60 * 1000);
    expect(snapFinal.phase).toBe('finalization');
    expect(snapFinal.formattedRemaining).toBe('01:00');
    expect(snapFinal.isHardStop).toBe(false);

    // Advance past end -> 00:00 Hard Stop (EXPIRED)
    const snapHardStop = computeTimerSnapshot(resumed, startMs + 26 * 60 * 1000);
    expect(snapHardStop.phase).toBe('hard_stop');
    expect(snapHardStop.isHardStop).toBe(true);
    expect(snapHardStop.formattedRemaining).toBe('00:00');
    expect(snapHardStop.percentElapsed).toBe(100);
    expect(snapHardStop.overtimeMs).toBe(60 * 1000);

    // Reset preserves duration, topic, profile, DoD, and scopeTier
    const reset = resetTimer(resumed);
    expect(reset.status).toBe('idle');
    expect(reset.durationMinutes).toBe(20);
    expect(reset.topic).toBe('Auth Flow');
    expect(reset.profile).toBe('developer');
    expect(reset.scopeTier).toBe('stretch');

    const idleSnap = computeTimerSnapshot(createIdleTimerState(15));
    expect(idleSnap.formattedRemaining).toBe('15:00');
    expect(idleSnap.isHardStop).toBe(false);
  });

  it('handles Interruption Recovery transitions: Extend (+5m), Replan, and Finish', () => {
    const startMs = 1_700_000_000_000;
    const running = createTimerState({
      durationMinutes: 20,
      topic: 'Refactor Side Panel',
      profile: 'developer',
      scopeTier: 'stretch',
      nowMs: startMs,
    });

    // Extend by +5m at 15 min elapsed (5m left -> 10m left, 25m total)
    const extended = extendTimer(running, 5, startMs + 15 * 60 * 1000);
    expect(extended.durationMinutes).toBe(25);
    const snapExtended = computeTimerSnapshot(extended, startMs + 15 * 60 * 1000);
    expect(snapExtended.formattedRemaining).toBe('10:00');
    expect(snapExtended.phase).toBe('focus');

    // Extend after expiry re-arms hard stop flags and grants fresh +5m
    const expiredAt = startMs + 30 * 60 * 1000;
    const expiredExtended = extendTimer(
      { ...running, hardStopNotified: true, hardStopAutoSent: true },
      5,
      expiredAt,
    );
    expect(expiredExtended.status).toBe('running');
    expect(expiredExtended.hardStopNotified).toBe(false);
    expect(expiredExtended.hardStopAutoSent).toBe(false);
    expect(computeTimerSnapshot(expiredExtended, expiredAt).formattedRemaining).toBe('05:00');

    // Replan steps down scope ladder: stretch -> standard -> minimum_viable
    expect(stepDownScopeTier('stretch')).toBe('standard');
    expect(stepDownScopeTier('standard')).toBe('minimum_viable');
    expect(stepDownScopeTier('minimum_viable')).toBe('minimum_viable');

    const replanned1 = replanTimer(extended);
    expect(replanned1.scopeTier).toBe('standard');
    const replanned2 = replanTimer(replanned1, {
      scopeTier: 'minimum_viable',
      definitionOfDone: 'Core tests passing',
    });
    expect(replanned2.scopeTier).toBe('minimum_viable');
    expect(replanned2.definitionOfDone).toBe('Core tests passing');

    // Finish records Honest Completion state, actual elapsed time, and summaries
    const finished = finishTimer(replanned2, {
      completionState: 'partial_verified',
      doneSummary: 'Side panel & tests verified',
      nextSummary: 'Polish receipt PNG download',
      nowMs: startMs + 18 * 60 * 1000,
    });
    expect(finished.status).toBe('finished');
    expect(finished.completionState).toBe('partial_verified');
    expect(finished.doneSummary).toBe('Side panel & tests verified');
    expect(finished.nextSummary).toBe('Polish receipt PNG download');

    const snapFinished = computeTimerSnapshot(finished, startMs + 40 * 60 * 1000);
    expect(snapFinished.status).toBe('finished');
    expect(snapFinished.isFinished).toBe(true);
    expect(snapFinished.isHardStop).toBe(false);
    expect(snapFinished.formattedElapsed).toBe('18:00');
  });
});
