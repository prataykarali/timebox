/**
 * Per-session coordinator for Auto-Send at 100% Hard Stop.
 * Ensures at-most-once auto-send per timer session across 1s ticks, re-renders,
 * reloads, and reconnects, with graceful fallback when AI is mid-stream or
 * composer/send controls are unavailable.
 */

import { isAiStreaming, submitComposerPrompt } from './composer.js';
import { buildAutoSendHardStopPrompt } from './prompts.js';
import { getTimerSessionKey } from './timer.js';

function defaultWait(ms) {
  if (!ms || ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Creates a stateful coordinator that triggers auto-inject + submit at 100% Hard Stop
 * at most once per timer session.
 *
 * @param {{
 *   claimSession?: (sessionKey: string) => Promise<boolean>,
 *   submitPrompt?: typeof submitComposerPrompt,
 *   checkStreaming?: typeof isAiStreaming,
 *   wait?: (ms: number) => Promise<void>,
 *   maxStreamingRetries?: number,
 *   streamingRetryDelayMs?: number,
 *   submitDelayMs?: number,
 *   onComplete?: (result: Record<string, any>) => void,
 * }} [options]
 */
export function createHardStopAutoSender(options = {}) {
  const claimSession =
    typeof options.claimSession === 'function' ? options.claimSession : async () => true;
  const submitPrompt =
    typeof options.submitPrompt === 'function' ? options.submitPrompt : submitComposerPrompt;
  const checkStreaming =
    typeof options.checkStreaming === 'function' ? options.checkStreaming : isAiStreaming;
  const wait = typeof options.wait === 'function' ? options.wait : defaultWait;
  const maxStreamingRetries =
    typeof options.maxStreamingRetries === 'number' && options.maxStreamingRetries >= 0
      ? options.maxStreamingRetries
      : 2;
  const streamingRetryDelayMs =
    typeof options.streamingRetryDelayMs === 'number' && options.streamingRetryDelayMs >= 0
      ? options.streamingRetryDelayMs
      : 1500;
  const submitDelayMs =
    typeof options.submitDelayMs === 'number' && options.submitDelayMs >= 0
      ? options.submitDelayMs
      : 80;
  const onComplete = typeof options.onComplete === 'function' ? options.onComplete : null;

  const handledSessions = new Set();
  let inFlightSession = null;

  /**
   * Evaluates current timer/settings state and triggers auto-send at 100% Hard Stop
   * if eligible and not already handled for this session.
   *
   * @param {{
   *   timerState: Record<string, any>,
   *   snapshot: Record<string, any>,
   *   settings?: Record<string, any>,
   *   client: 'chatgpt'|'claude'|'gemini'|null,
   *   doc?: Document,
   *   getLatestTimerState?: () => Record<string, any>,
   * }} ctx
   */
  async function maybeTrigger(ctx) {
    const {
      timerState,
      snapshot,
      settings = {},
      client,
      doc = globalThis.document,
      getLatestTimerState,
    } = ctx || {};

    if (!timerState || !snapshot || timerState.status !== 'running' || !snapshot.isHardStop) {
      return { status: 'skipped', reason: 'not_hard_stop' };
    }

    if (settings.autoSendHardStop === false) {
      return { status: 'skipped', reason: 'disabled' };
    }

    const sessionKey = getTimerSessionKey(timerState);
    if (!sessionKey) {
      return { status: 'skipped', reason: 'no_session_key' };
    }

    if (
      timerState.hardStopAutoSent === true ||
      handledSessions.has(sessionKey) ||
      inFlightSession === sessionKey
    ) {
      return { status: 'skipped', reason: 'already_sent', sessionKey };
    }

    inFlightSession = sessionKey;
    try {
      let claimed = true;
      try {
        claimed = await claimSession(sessionKey);
      } catch {
        // Non-fatal: continue locally if background claim fails
        claimed = true;
      }

      if (!claimed) {
        handledSessions.add(sessionKey);
        return { status: 'skipped', reason: 'already_claimed', sessionKey };
      }

      const prompt = buildAutoSendHardStopPrompt({
        durationMinutes: snapshot.durationMinutes,
        elapsedMs: snapshot.elapsedMs,
        totalMs: snapshot.totalMs,
      });

      // If the AI is currently mid-stream, wait briefly without corrupting the active stream.
      let attempt = 0;
      while (checkStreaming(client, doc) && attempt < maxStreamingRetries) {
        attempt += 1;
        await wait(streamingRetryDelayMs);
        if (typeof getLatestTimerState === 'function') {
          const latest = getLatestTimerState();
          if (getTimerSessionKey(latest) !== sessionKey || latest?.status !== 'running') {
            handledSessions.add(sessionKey);
            return { status: 'skipped', reason: 'session_changed', sessionKey };
          }
        }
      }

      if (checkStreaming(client, doc)) {
        const fallbackResult = {
          status: 'fallback',
          sent: false,
          inserted: false,
          reason: 'ai_streaming',
          sessionKey,
          prompt,
        };
        handledSessions.add(sessionKey);
        onComplete?.(fallbackResult);
        return fallbackResult;
      }

      const submitRes = await submitPrompt(client, prompt, doc, { submitDelayMs, wait });
      const finalResult = {
        status: submitRes.sent ? 'sent' : 'fallback',
        ...submitRes,
        sessionKey,
        prompt,
      };
      handledSessions.add(sessionKey);
      onComplete?.(finalResult);
      return finalResult;
    } finally {
      if (inFlightSession === sessionKey) {
        inFlightSession = null;
      }
    }
  }

  function hasHandled(sessionKey) {
    return handledSessions.has(sessionKey);
  }

  function markHandled(sessionKey) {
    if (sessionKey) {
      handledSessions.add(sessionKey);
    }
  }

  return {
    maybeTrigger,
    hasHandled,
    markHandled,
  };
}
