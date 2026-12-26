/**
 * Prompt builders for Timebox Hard-Stop Wrap-Up & Proactive Check-Ins.
 */

import { formatDurationMs } from './timer.js';

/**
 * Builds the 100% Hard Stop auto-send message injected and submitted when
 * `autoSendHardStop` is enabled and the timer reaches 00:00.
 *
 * @param {{
 *   durationMinutes?: number,
 *   elapsedMs?: number,
 *   totalMs?: number,
 * }} [options]
 * @returns {string}
 */
export function buildAutoSendHardStopPrompt(options = {}) {
  const durationMinutes = Number(options.durationMinutes) || 25;
  const totalMs =
    typeof options.totalMs === 'number' && Number.isFinite(options.totalMs) && options.totalMs > 0
      ? options.totalMs
      : Math.round(durationMinutes * 60 * 1000);
  const elapsedMs =
    typeof options.elapsedMs === 'number' && Number.isFinite(options.elapsedMs) && options.elapsedMs >= 0
      ? Math.min(options.elapsedMs, totalMs)
      : totalMs;

  const clockPrefix = `${formatDurationMs(elapsedMs)}/${formatDurationMs(totalMs)}`;
  return `[Clock: ${clockPrefix} | 100% — HARD STOP] Time is up! Please stop immediately, give the 3-bullet Done / Open / Next recap, and provide the Continue in New Chat prompt.`;
}

/**
 * Builds the 1-click "Wrap Up & New Chat" prompt inserted into ChatGPT / Claude / Gemini
 * when the user triggers a wrap-up or hits the 100% Hard Stop.
 *
 * @param {{
 *   topic?: string,
 *   durationMinutes?: number,
 *   elapsedMinutes?: number,
 *   remainingMinutes?: number,
 *   nextDurationMinutes?: number,
 * }} [options]
 * @returns {string}
 */
export function buildWrapUpPrompt(options = {}) {
  const topic = String(options.topic || '').trim();
  const durationMinutes = Number(options.durationMinutes) || 25;
  const nextDuration = Number(options.nextDurationMinutes) || durationMinutes;
  const remainingMinutes =
    typeof options.remainingMinutes === 'number' && Number.isFinite(options.remainingMinutes)
      ? Math.max(0, Math.round(options.remainingMinutes))
      : 0;

  const topicLabel = topic ? ` on "${topic}"` : '';
  const header =
    remainingMinutes <= 0
      ? `[Timebox: 0m left | 100% — Hard Stop]`
      : `[Timebox: ${remainingMinutes}m left — Early Wrap-Up]`;

  return [
    `${header}`,
    `Time is up for our ${durationMinutes}-minute session${topicLabel}. Stop opening new threads and wrap up right now:`,
    '',
    '1. Output a crisp **3-bullet recap**:',
    '   - **Done:** What we completed or decided.',
    '   - **Open:** What remains unfinished.',
    '   - **Next:** The single highest-value next step.',
    `2. Output a single copyable **"Continue in New Chat"** handoff prompt in a code block so I can resume in a fresh ${nextDuration}-minute Timebox without re-explaining context.`,
  ].join('\n');
}

/**
 * Builds the pre-loaded prompt embedded in a proactive check-in notification / deep link.
 * Matches server/src/deeplink.ts `buildCheckinPrompt`.
 *
 * @param {{ message: string, topic?: string, prompt?: string }} options
 * @returns {string}
 */
export function buildCheckinPrompt({ message, topic = '', prompt = '' }) {
  const customPrompt = String(prompt || '').trim();
  if (customPrompt) {
    return customPrompt;
  }
  const cleanMessage = String(message || '').trim() || 'Resume my Timebox session';
  const cleanTopic = String(topic || '').trim();
  if (cleanTopic && !cleanMessage.toLowerCase().includes(cleanTopic.toLowerCase())) {
    return `Timebox check-in (${cleanTopic}): ${cleanMessage}. Help me pick this up right now with a focused timebox.`;
  }
  return `Timebox check-in: ${cleanMessage}. Help me pick this up right now with a focused timebox.`;
}
