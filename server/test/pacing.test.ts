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

describe('computePacingPhase (Timebox 2.0 boundaries: 15 / 70 / 90 / 100%)', () => {
  const durationMs = 20 * 60 * 1000; // 20 minutes

  it('returns roadmap phase at 0% and 14.9% (and clamps negative elapsed)', () => {
    const negative = computePacingPhase(-5000, durationMs);
    expect(negative.phase).toBe('roadmap');
    expect(negative.phase_band).toBe('0-15%');
    expect(negative.percent_elapsed).toBe(0);
    expect(negative.is_overtime).toBe(false);

    const start = computePacingPhase(0, durationMs);
    expect(start.phase).toBe('roadmap');
    expect(start.phase_band).toBe('0-15%');
    expect(start.percent_elapsed).toBe(0);
    expect(start.is_overtime).toBe(false);

    const at14_9 = computePacingPhase(durationMs * 0.149, durationMs);
    expect(at14_9.phase).toBe('roadmap');
    expect(at14_9.phase_band).toBe('0-15%');
    expect(at14_9.percent_elapsed).toBe(14.9);
    expect(at14_9.is_overtime).toBe(false);
  });

  it('returns focus phase from exact 15% through 69.9%', () => {
    const at15 = computePacingPhase(durationMs * 0.15, durationMs);
    expect(at15.phase).toBe('focus');
    expect(at15.phase_band).toBe('15-70%');
    expect(at15.percent_elapsed).toBe(15);
    expect(at15.is_overtime).toBe(false);

    const at69_9 = computePacingPhase(durationMs * 0.699, durationMs);
    expect(at69_9.phase).toBe('focus');
    expect(at69_9.phase_band).toBe('15-70%');
    expect(at69_9.percent_elapsed).toBe(69.9);
    expect(at69_9.is_overtime).toBe(false);
  });

  it('returns wrapup phase from exact 70% through 89.9%', () => {
    const at70 = computePacingPhase(durationMs * 0.7, durationMs);
    expect(at70.phase).toBe('wrapup');
    expect(at70.phase_band).toBe('70-90%');
    expect(at70.percent_elapsed).toBe(70);
    expect(at70.is_overtime).toBe(false);

    const at89_9 = computePacingPhase(durationMs * 0.899, durationMs);
    expect(at89_9.phase).toBe('wrapup');
    expect(at89_9.phase_band).toBe('70-90%');
    expect(at89_9.percent_elapsed).toBe(89.9);
    expect(at89_9.is_overtime).toBe(false);
  });

  it('returns finalization phase from exact 90% through 99.9%', () => {
    const at90 = computePacingPhase(durationMs * 0.9, durationMs);
    expect(at90.phase).toBe('finalization');
    expect(at90.phase_band).toBe('90-100%');
    expect(at90.percent_elapsed).toBe(90);
    expect(at90.is_overtime).toBe(false);
    expect(at90.guidance).toContain('Deadline Negotiation');

    const at99_9 = computePacingPhase(durationMs * 0.999, durationMs);
    expect(at99_9.phase).toBe('finalization');
    expect(at99_9.phase_band).toBe('90-100%');
    expect(at99_9.percent_elapsed).toBe(99.9);
    expect(at99_9.is_overtime).toBe(false);
  });

  it('returns hard_stop phase at 100%, >100% overtime, and non-positive duration', () => {
    const at100 = computePacingPhase(durationMs, durationMs);
    expect(at100.phase).toBe('hard_stop');
    expect(at100.phase_band).toBe('100%');
    expect(at100.phase_label).toBe('Hard Stop (EXPIRED)');
    expect(at100.percent_elapsed).toBe(100);
    expect(at100.is_overtime).toBe(true);
    expect(at100.guidance).toContain('Honest Completion');
    expect(at100.guidance).toContain('3-bullet recap');
    expect(at100.guidance).toContain('Continue in New Chat');
    expect(at100.guidance).toContain('[Timebox: EXPIRED]');

    const overtime = computePacingPhase(durationMs * 1.5, durationMs);
    expect(overtime.phase).toBe('hard_stop');
    expect(overtime.phase_band).toBe('100%');
    expect(overtime.phase_label).toBe('Hard Stop (EXPIRED)');
    expect(overtime.percent_elapsed).toBe(100);
    expect(overtime.is_overtime).toBe(true);

    const zeroDuration = computePacingPhase(0, 0);
    expect(zeroDuration.phase).toBe('hard_stop');
    expect(zeroDuration.phase_label).toBe('Hard Stop (EXPIRED)');
    expect(zeroDuration.is_overtime).toBe(true);
  });

  it('formats active [Timebox: ...] headers and [Timebox: EXPIRED] at >= 100%', () => {
    const focus = computePacingPhase(durationMs * 0.5, durationMs);
    expect(formatTimeboxHeader(focus, '10m 00s')).toBe(
      '[Timebox: 10m 00s left | 50% — Focused Execution]',
    );
    expect(formatTimeboxHeader(focus)).toBe('[Timebox: 50% — Focused Execution]');

    const at100 = computePacingPhase(durationMs, durationMs);
    expect(formatTimeboxHeader(at100, '0s')).toBe('[Timebox: EXPIRED]');

    const overtime = computePacingPhase(durationMs * 1.25, durationMs);
    expect(formatTimeboxHeader(overtime)).toBe('[Timebox: EXPIRED]');

    expect(
      formatTimeboxHeader({
        phase: 'finalization',
        phase_label: 'Finalization & Deadline Negotiation',
        percent_elapsed: 100,
        is_overtime: false,
      }),
    ).toBe('[Timebox: EXPIRED]');
  });
});

describe('Timebox 2.0 protocol enums, mappings, and validation helpers', () => {
  it('exports protocol version, thresholds, and phase mappings cleanly', () => {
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
    expect(toCanonicalPhase('finalization')).toBe('finalization');
    expect(fromCanonicalPhase('wrap_up')).toBe('wrapup');
    expect(fromCanonicalPhase('expired')).toBe('hard_stop');

    expect(isPacingPhase('finalization')).toBe(true);
    expect(isPacingPhase('invalid_phase')).toBe(false);
  });

  it('validates and normalizes Scope Ladder tiers', () => {
    expect(SCOPE_LADDER_TIERS).toEqual(['minimum_viable', 'standard', 'stretch']);
    for (const tier of SCOPE_LADDER_TIERS) {
      expect(SCOPE_LADDER_DEFINITIONS[tier].id).toBe(tier);
      expect(isScopeLadderTier(tier)).toBe(true);
    }
    expect(isScopeLadderTier('ultra')).toBe(false);
    expect(normalizeScopeLadderTier('Minimum-Viable')).toBe('minimum_viable');
    expect(normalizeScopeLadderTier('  STRETCH  ')).toBe('stretch');
    expect(normalizeScopeLadderTier('unknown', 'minimum_viable')).toBe('minimum_viable');
    expect(normalizeScopeLadderTier(undefined)).toBe('standard');
  });

  it('validates and normalizes Honest Completion states', () => {
    expect(HONEST_COMPLETION_STATES).toEqual([
      'verified_complete',
      'partial_verified',
      'blocked',
      'failed',
      'stopped_unverified',
    ]);
    for (const state of HONEST_COMPLETION_STATES) {
      expect(HONEST_COMPLETION_DEFINITIONS[state].id).toBe(state);
      expect(isHonestCompletionState(state)).toBe(true);
    }
    expect(HONEST_COMPLETION_DEFINITIONS.verified_complete.verified).toBe(true);
    expect(HONEST_COMPLETION_DEFINITIONS.stopped_unverified.verified).toBe(false);
    expect(isHonestCompletionState('done')).toBe(false);
    expect(normalizeHonestCompletionState('Partial Verified')).toBe('partial_verified');
    expect(normalizeHonestCompletionState('unknown')).toBe('stopped_unverified');
  });

  it('validates and normalizes Task Profiles, Tangent Buckets, and Interruption Actions', () => {
    expect(TASK_PROFILES).toEqual(['developer', 'study', 'general_sprint']);
    for (const profile of TASK_PROFILES) {
      expect(TASK_PROFILE_DEFINITIONS[profile].id).toBe(profile);
      expect(isTaskProfile(profile)).toBe(true);
    }
    expect(isTaskProfile('marketing')).toBe(false);
    expect(normalizeTaskProfile('General-Sprint')).toBe('general_sprint');
    expect(normalizeTaskProfile('DEVELOPER')).toBe('developer');
    expect(normalizeTaskProfile('unknown')).toBe('general_sprint');

    expect(TANGENT_BUCKETS).toEqual([
      'necessary_dependency',
      'useful_nonessential',
      'unrelated_parking_lot',
    ]);
    expect(isTangentBucket('necessary_dependency')).toBe(true);
    expect(isTangentBucket('random')).toBe(false);

    expect(INTERRUPTION_ACTIONS).toEqual(['pause', 'resume', 'replan', 'extend']);
    expect(isInterruptionAction('replan')).toBe(true);
    expect(isInterruptionAction('abort')).toBe(false);
  });
});
