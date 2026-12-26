import { describe, expect, it } from 'vitest';
import {
  applyTurnHeaderReanchor,
  buildTurnHeaderPrefix,
  hasTimeboxHeader,
  shouldBypassReanchor,
} from '../src/core/reanchor.js';
import { DEFAULT_SETTINGS } from '../src/core/storage.js';
import {
  computeTimerSnapshot,
  createIdleTimerState,
  createTimerState,
  finishTimer,
} from '../src/core/timer.js';

describe('Turn-Header / Context Re-Anchor (V2.2)', () => {
  it('defaults turnHeaderReanchor and showFloatingPill to true in DEFAULT_SETTINGS', () => {
    expect(DEFAULT_SETTINGS.turnHeaderReanchor).toBe(true);
    expect(DEFAULT_SETTINGS.showFloatingPill).toBe(true);
  });

  it('prefixes active session turns with [Timebox: <remaining> left | <percent>% — <Phase>]', () => {
    const startMs = 1_700_000_000_000;
    const timerState = createTimerState({ durationMinutes: 20, nowMs: startMs });

    // 50% elapsed -> 10:00 left, Focus
    const nowFocus = startMs + 10 * 60 * 1000;
    const res = applyTurnHeaderReanchor({
      text: 'Let us write the API handler next.',
      timerState,
      settings: { turnHeaderReanchor: true },
      nowMs: nowFocus,
    });

    expect(res.modified).toBe(true);
    expect(res.reason).toBe('reanchored_active');
    expect(res.prefix).toBe('[Timebox: 10:00 left | 50% — Focus]');
    expect(res.text).toBe('[Timebox: 10:00 left | 50% — Focus]\nLet us write the API handler next.');

    // 95% elapsed -> 01:00 left, Finalization
    const nowFinal = startMs + 19 * 60 * 1000;
    const resFinal = applyTurnHeaderReanchor({
      text: 'Summarize our final diff.',
      timerState,
      settings: { turnHeaderReanchor: true },
      nowMs: nowFinal,
    });
    expect(resFinal.modified).toBe(true);
    expect(resFinal.prefix).toBe('[Timebox: 01:00 left | 95% — Finalization]');
  });

  it('prefixes EXPIRED sessions with [Timebox: EXPIRED]', () => {
    const startMs = 1_700_000_000_000;
    const timerState = createTimerState({ durationMinutes: 25, nowMs: startMs });
    const expiredNow = startMs + 26 * 60 * 1000;

    const res = applyTurnHeaderReanchor({
      text: 'Can we check one more detail?',
      timerState,
      settings: { turnHeaderReanchor: true },
      nowMs: expiredNow,
    });

    expect(res.modified).toBe(true);
    expect(res.reason).toBe('reanchored_expired');
    expect(res.prefix).toBe('[Timebox: EXPIRED]');
    expect(res.text).toBe('[Timebox: EXPIRED]\nCan we check one more detail?');

    // Recently finished at 100% also re-anchors as EXPIRED
    const finishedExpired = finishTimer(timerState, {
      completionState: 'stopped_unverified',
      nowMs: expiredNow,
    });
    const resRecent = applyTurnHeaderReanchor({
      text: 'Quick follow-up question',
      timerState: finishedExpired,
      settings: { turnHeaderReanchor: true },
      nowMs: expiredNow + 2 * 60 * 1000,
    });
    expect(resRecent.modified).toBe(true);
    expect(resRecent.prefix).toBe('[Timebox: EXPIRED]');
  });

  it('prevents double-prefixing when [Timebox: or [Clock: is already present', () => {
    const startMs = 1_700_000_000_000;
    const timerState = createTimerState({ durationMinutes: 25, nowMs: startMs });

    expect(hasTimeboxHeader('[Timebox: 12:00 left | 52% — Focus]\nHello')).toBe(true);
    expect(hasTimeboxHeader('[Clock: 25:00/25:00 | 100% — HARD STOP] Time is up!')).toBe(true);
    expect(hasTimeboxHeader('Regular prompt without header')).toBe(false);

    const existing = '[Timebox: 12:00 left | 52% — Focus]\nContinue refactoring';
    const res = applyTurnHeaderReanchor({
      text: existing,
      timerState,
      settings: { turnHeaderReanchor: true },
      nowMs: startMs + 13 * 60 * 1000,
    });
    expect(res.modified).toBe(false);
    expect(res.reason).toBe('already_prefixed');
    expect(res.text).toBe(existing);
  });

  it('respects explicit user exit phrases ("untimed", "exit timebox", "stop timebox")', () => {
    const startMs = 1_700_000_000_000;
    const timerState = createTimerState({ durationMinutes: 25, nowMs: startMs });

    const phrases = [
      'Switch to untimed chat please',
      'Let us exit timebox now',
      'STOP TIMEBOX and brainstorm freely',
    ];

    for (const phrase of phrases) {
      expect(shouldBypassReanchor(phrase)).toBe(true);
      const res = applyTurnHeaderReanchor({
        text: phrase,
        timerState,
        settings: { turnHeaderReanchor: true },
        nowMs: startMs + 10 * 60 * 1000,
      });
      expect(res.modified).toBe(false);
      expect(res.reason).toBe('exit_phrase');
      expect(res.text).toBe(phrase);
    }
  });

  it('does not modify messages when disabled, idle, or empty', () => {
    const startMs = 1_700_000_000_000;
    const running = createTimerState({ durationMinutes: 25, nowMs: startMs });
    const idle = createIdleTimerState(25);

    expect(buildTurnHeaderPrefix(computeTimerSnapshot(idle))).toBe('');

    const disabledRes = applyTurnHeaderReanchor({
      text: 'Hello',
      timerState: running,
      settings: { turnHeaderReanchor: false },
      nowMs: startMs + 5 * 60 * 1000,
    });
    expect(disabledRes.modified).toBe(false);
    expect(disabledRes.reason).toBe('disabled');

    const idleRes = applyTurnHeaderReanchor({
      text: 'Hello',
      timerState: idle,
      settings: { turnHeaderReanchor: true },
      nowMs: startMs,
    });
    expect(idleRes.modified).toBe(false);
    expect(idleRes.reason).toBe('inactive');

    const emptyRes = applyTurnHeaderReanchor({
      text: '   ',
      timerState: running,
      settings: { turnHeaderReanchor: true },
      nowMs: startMs + 5 * 60 * 1000,
    });
    expect(emptyRes.modified).toBe(false);
    expect(emptyRes.reason).toBe('empty_message');
  });
});
