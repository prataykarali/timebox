/**
 * Turn-Header / Context Re-Anchor pure helpers (V2.2).
 *
 * Prevents AI drift across long chats by optionally prefixing user turns with:
 * - Active session: `[Timebox: <remaining> left | <percent>% — <Phase>]`
 * - Expired session: `[Timebox: EXPIRED]`
 *
 * Avoids double-prefixing if `[Timebox:` (or `[Clock:`) is already present and
 * respects explicit user exit phrases ("untimed", "exit timebox", "stop timebox").
 */

import { computeTimerSnapshot } from './timer.js';

const EXIT_PHRASE_PATTERNS = Object.freeze([
  /\buntimed\b/i,
  /\bexit\s+timebox\b/i,
  /\bstop\s+timebox\b/i,
]);

/**
 * Returns true if the message already contains a Timebox or Clock header prefix.
 * @param {string} text
 * @returns {boolean}
 */
export function hasTimeboxHeader(text) {
  const value = String(text || '');
  return /\[timebox:/i.test(value) || /\[clock:/i.test(value);
}

/**
 * Returns true if the user's message contains an explicit Timebox exit phrase
 * ("untimed", "exit timebox", "stop timebox").
 * @param {string} text
 * @returns {boolean}
 */
export function shouldBypassReanchor(text) {
  const value = String(text || '');
  return EXIT_PHRASE_PATTERNS.some((pattern) => pattern.test(value));
}

/**
 * Formats the lightweight turn-header prefix for an active or expired Timebox snapshot.
 * Returns empty string if the session is idle.
 *
 * @param {Record<string, any>|null|undefined} snapshot
 * @returns {string}
 */
export function buildTurnHeaderPrefix(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') {
    return '';
  }
  if (snapshot.status === 'idle') {
    return '';
  }
  if (
    snapshot.isHardStop ||
    snapshot.phase === 'hard_stop' ||
    snapshot.status === 'expired' ||
    (snapshot.status === 'running' && snapshot.remainingMs <= 0)
  ) {
    return '[Timebox: EXPIRED]';
  }
  const remaining = snapshot.formattedRemaining || '00:00';
  const pct = Number.isFinite(snapshot.percentElapsed) ? Math.round(snapshot.percentElapsed) : 0;
  const phaseLabel = snapshot.phaseLabel || 'Focus';
  return `[Timebox: ${remaining} left | ${pct}% — ${phaseLabel}]`;
}

/**
 * Evaluates whether to prepend a Turn-Header / Context Re-Anchor prefix to an outgoing
 * user message on supported AI chat pages.
 *
 * @param {{
 *   text: string,
 *   timerState?: Record<string, any>|null,
 *   snapshot?: Record<string, any>|null,
 *   settings?: Record<string, any>|null,
 *   nowMs?: number,
 *   recentExpiryWindowMs?: number,
 * }} options
 * @returns {{
 *   modified: boolean,
 *   text: string,
 *   prefix: string,
 *   reason: string,
 * }}
 */
export function applyTurnHeaderReanchor({
  text,
  timerState = null,
  snapshot = null,
  settings = {},
  nowMs = Date.now(),
  recentExpiryWindowMs = 30 * 60 * 1000,
} = {}) {
  const originalText = String(text ?? '');
  const trimmed = originalText.trim();

  if (!trimmed) {
    return { modified: false, text: originalText, prefix: '', reason: 'empty_message' };
  }

  if (settings && settings.turnHeaderReanchor === false) {
    return { modified: false, text: originalText, prefix: '', reason: 'disabled' };
  }

  if (hasTimeboxHeader(originalText)) {
    return { modified: false, text: originalText, prefix: '', reason: 'already_prefixed' };
  }

  if (shouldBypassReanchor(originalText)) {
    return { modified: false, text: originalText, prefix: '', reason: 'exit_phrase' };
  }

  const resolvedSnapshot =
    snapshot || (timerState ? computeTimerSnapshot(timerState, nowMs) : null);

  if (!resolvedSnapshot || resolvedSnapshot.status === 'idle') {
    return { modified: false, text: originalText, prefix: '', reason: 'inactive' };
  }

  // If explicitly finished, only re-anchor as EXPIRED if it finished recently at/past 100%
  if (resolvedSnapshot.status === 'finished') {
    const finishedAtMs = Number(timerState?.finishedAtMs) || 0;
    const isRecent = finishedAtMs > 0 && nowMs - finishedAtMs <= recentExpiryWindowMs;
    const hitExpiry = resolvedSnapshot.percentElapsed >= 100 || resolvedSnapshot.overtimeMs > 0;
    if (!isRecent || !hitExpiry) {
      return { modified: false, text: originalText, prefix: '', reason: 'finished' };
    }
    const prefix = '[Timebox: EXPIRED]';
    return {
      modified: true,
      prefix,
      text: `${prefix}\n${originalText}`,
      reason: 'reanchored_expired',
    };
  }

  const prefix = buildTurnHeaderPrefix(resolvedSnapshot);
  if (!prefix) {
    return { modified: false, text: originalText, prefix: '', reason: 'inactive' };
  }

  return {
    modified: true,
    prefix,
    text: `${prefix}\n${originalText}`,
    reason: prefix === '[Timebox: EXPIRED]' ? 'reanchored_expired' : 'reanchored_active',
  };
}
