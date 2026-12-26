import { describe, expect, it } from 'vitest';
import {
  CANONICAL_V2_PHASES,
  HONEST_COMPLETION_DEFINITIONS,
  HONEST_COMPLETION_STATES,
  INTERRUPTION_ACTIONS,
  PACING_BANDS,
  PACING_PHASES,
  PHASE_THRESHOLDS,
  SCOPE_LADDER_DEFINITIONS,
  SCOPE_LADDER_TIERS,
  TANGENT_BUCKETS,
  TASK_PROFILES,
  TASK_PROFILE_DEFINITIONS,
  TIMEBOX_PROTOCOL_VERSION,
  computePacingPhase,
  formatTimeboxHeader,
  fromCanonicalPhase,
  isHonestCompletionState,
  isInterruptionAction,
  isPacingPhase,
  isScopeLadderTier,
  isTangentBucket,
  isTaskProfile,
  normalizeHonestCompletionState,
  normalizeScopeLadderTier,
  normalizeTaskProfile,
  toCanonicalPhase,
} from '../src/protocol.js';

describe('CLI Timebox 2.0 pacing engine boundaries', () => {
  const durationMs = 20 * 60 * 1000;

  it.each([
    { pct: 0, expectedPhase: 'roadmap', expectedBand: '0-15%', expectedOvertime: false },
    { pct: 14.9, expectedPhase: 'roadmap', expectedBand: '0-15%', expectedOvertime: false },
    { pct: 15, expectedPhase: 'focus', expectedBand: '15-70%', expectedOvertime: false },
    { pct: 69.9, expectedPhase: 'focus', expectedBand: '15-70%', expectedOvertime: false },
    { pct: 70, expectedPhase: 'wrapup', expectedBand: '70-90%', expectedOvertime: false },
    { pct: 89.9, expectedPhase: 'wrapup', expectedBand: '70-90%', expectedOvertime: false },
    { pct: 90, expectedPhase: 'finalization', expectedBand: '90-100%', expectedOvertime: false },
    { pct: 99.9, expectedPhase: 'finalization', expectedBand: '90-100%', expectedOvertime: false },
    { pct: 100, expectedPhase: 'hard_stop', expectedBand: '100%', expectedOvertime: true },
    { pct: 125, expectedPhase: 'hard_stop', expectedBand: '100%', expectedOvertime: true },
  ])('maps $pct% -> $expectedPhase ($expectedBand)', ({ pct, expectedPhase, expectedBand, expectedOvertime }) => {
    const res = computePacingPhase(durationMs * (pct / 100), durationMs);
    expect(res.phase).toBe(expectedPhase);
    expect(res.phase_band).toBe(expectedBand);
    expect(res.is_overtime).toBe(expectedOvertime);
  });

  it('handles edge cases (negative elapsed and zero duration)', () => {
    expect(computePacingPhase(-1000, durationMs).phase).toBe('roadmap');
    expect(computePacingPhase(0, 0).phase).toBe('hard_stop');
    expect(computePacingPhase(0, 0).phase_label).toBe('Hard Stop (EXPIRED)');
    expect(computePacingPhase(0, 0).is_overtime).toBe(true);
  });

  it('represents EXPIRED state cleanly at >= 100% and formats headers', () => {
    const focus = computePacingPhase(durationMs * 0.4, durationMs);
    expect(formatTimeboxHeader(focus, '12m 00s')).toBe(
      '[Timebox: 12m 00s left | 40% — Focused Execution]',
    );
    expect(formatTimeboxHeader(focus)).toBe('[Timebox: 40% — Focused Execution]');

    const at100 = computePacingPhase(durationMs, durationMs);
    expect(at100.phase_label).toBe('Hard Stop (EXPIRED)');
    expect(at100.guidance).toContain('[Timebox: EXPIRED]');
    expect(formatTimeboxHeader(at100, '0s')).toBe('[Timebox: EXPIRED]');

    const overtime = computePacingPhase(durationMs * 1.4, durationMs);
    expect(overtime.phase_label).toBe('Hard Stop (EXPIRED)');
    expect(formatTimeboxHeader(overtime)).toBe('[Timebox: EXPIRED]');
  });
});

describe('CLI Timebox 2.0 enums and validation helpers', () => {
  it('exports protocol version, thresholds, and canonical mappings', () => {
    expect(TIMEBOX_PROTOCOL_VERSION).toBe('2.0.0');
    expect(PHASE_THRESHOLDS).toEqual({
      ROADMAP_MAX: 15,
      FOCUS_MAX: 70,
      WRAPUP_MAX: 90,
      FINALIZATION_MAX: 100,
    });
    expect(PACING_PHASES).toEqual(['roadmap', 'focus', 'wrapup', 'finalization', 'hard_stop']);
    expect(CANONICAL_V2_PHASES).toEqual(['roadmap', 'focus', 'wrap_up', 'finalization', 'expired']);
    expect(PACING_BANDS).toEqual(['0-15%', '15-70%', '70-90%', '90-100%', '100%']);

    expect(toCanonicalPhase('wrapup')).toBe('wrap_up');
    expect(toCanonicalPhase('hard_stop')).toBe('expired');
    expect(fromCanonicalPhase('wrap_up')).toBe('wrapup');
    expect(fromCanonicalPhase('expired')).toBe('hard_stop');
    expect(isPacingPhase('finalization')).toBe(true);
    expect(isPacingPhase('unknown')).toBe(false);
  });

  it('validates Scope Ladder, Honest Completion, Task Profiles, Tangents, and Interruptions', () => {
    expect(SCOPE_LADDER_TIERS).toEqual(['minimum_viable', 'standard', 'stretch']);
    expect(SCOPE_LADDER_DEFINITIONS.minimum_viable.label).toBe('Minimum Viable');
    expect(isScopeLadderTier('standard')).toBe(true);
    expect(isScopeLadderTier('nope')).toBe(false);
    expect(normalizeScopeLadderTier('minimum viable')).toBe('minimum_viable');
    expect(normalizeScopeLadderTier('invalid', 'stretch')).toBe('stretch');

    expect(HONEST_COMPLETION_STATES).toEqual([
      'verified_complete',
      'partial_verified',
      'blocked',
      'failed',
      'stopped_unverified',
    ]);
    expect(HONEST_COMPLETION_DEFINITIONS.verified_complete.verified).toBe(true);
    expect(isHonestCompletionState('blocked')).toBe(true);
    expect(isHonestCompletionState('complete')).toBe(false);
    expect(normalizeHonestCompletionState('verified-complete')).toBe('verified_complete');
    expect(normalizeHonestCompletionState('invalid')).toBe('stopped_unverified');

    expect(TASK_PROFILES).toEqual(['developer', 'study', 'general_sprint']);
    expect(TASK_PROFILE_DEFINITIONS.developer.label).toBe('Developer Mode');
    expect(isTaskProfile('study')).toBe(true);
    expect(isTaskProfile('other')).toBe(false);
    expect(normalizeTaskProfile('general sprint')).toBe('general_sprint');
    expect(normalizeTaskProfile('invalid')).toBe('general_sprint');

    expect(TANGENT_BUCKETS).toEqual([
      'necessary_dependency',
      'useful_nonessential',
      'unrelated_parking_lot',
    ]);
    expect(isTangentBucket('unrelated_parking_lot')).toBe(true);
    expect(isTangentBucket('other')).toBe(false);

    expect(INTERRUPTION_ACTIONS).toEqual(['pause', 'resume', 'replan', 'extend']);
    expect(isInterruptionAction('extend')).toBe(true);
    expect(isInterruptionAction('cancel')).toBe(false);
  });
});
