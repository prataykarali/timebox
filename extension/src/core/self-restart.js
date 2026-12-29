/**
 * Free ($0) AI Self-Restart / Fresh-Chat Handoff helpers for the Chrome/Edge extension.
 * Builds compact `[Timebox Resume]` cards (`tb_res_...`) and 1-click fresh-chat deep links
 * for ChatGPT, Claude, and Gemini with zero paid APIs or API keys required.
 */

import { buildDeepLink, normalizeClient } from './deeplink.js';

export const RESUME_CARD_HEADER = '[Timebox Resume]';
export const RESUME_TOKEN_PREFIX = 'tb_res_';

const RESUME_TOKEN_PATTERN = /^tb_res_[a-zA-Z0-9_-]{6,64}$/;

/**
 * @param {unknown} value
 * @returns {boolean}
 */
export function isResumeToken(value) {
  return typeof value === 'string' && RESUME_TOKEN_PATTERN.test(value.trim());
}

/**
 * Generates a $0 local `tb_res_...` token without any server or paid API.
 * @param {string} [seed]
 * @returns {string}
 */
export function createLocalResumeToken(seed = '') {
  const normalized = String(seed || '').trim();
  if (normalized) {
    let hash = 2166136261;
    for (let i = 0; i < normalized.length; i += 1) {
      hash ^= normalized.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const hex = (hash >>> 0).toString(16).padStart(8, '0');
    const slug = normalized
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '')
      .slice(0, 8);
    return `${RESUME_TOKEN_PREFIX}local_${slug || 'sprint'}_${hex}`;
  }

  if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(8);
    globalThis.crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${RESUME_TOKEN_PREFIX}local_${hex}`;
  }

  return `${RESUME_TOKEN_PREFIX}local_${Date.now().toString(36)}`;
}

function cleanLine(value, fallback, maxLen = 240) {
  const joined = Array.isArray(value)
    ? value
        .map((item) => String(item ?? '').trim())
        .filter(Boolean)
        .join('; ')
    : String(value ?? '').trim();
  const collapsed = joined.replace(/\s+/g, ' ').trim();
  if (!collapsed) return fallback;
  return collapsed.slice(0, maxLen);
}

/**
 * Builds a normalized `resume_card` object from Side Panel / Receipt state.
 * @param {Record<string, any>} [input]
 */
export function buildResumeCard(input = {}) {
  const goal = cleanLine(input.goal || input.objective || input.topic, 'Continue active Timebox sprint', 180);
  const done = cleanLine(input.done || input.doneSummary, 'Prior sprint progress captured', 240);
  const remaining = cleanLine(
    input.remaining || input.definitionOfDone,
    'Complete remaining deliverables',
    240,
  );
  const next_action = cleanLine(
    input.next_action || input.nextSummary,
    'Execute the single highest-priority next step immediately',
    220,
  );
  const durationNum = Number(input.duration_minutes ?? input.durationMinutes);
  const duration_minutes =
    Number.isFinite(durationNum) && durationNum >= 1 && durationNum <= 1440
      ? Math.round(durationNum)
      : 25;

  const rawToken = typeof input.resume_token === 'string' ? input.resume_token.trim() : '';
  const resume_token = isResumeToken(rawToken)
    ? rawToken
    : createLocalResumeToken(`${goal}|${next_action}`);

  const profile = typeof input.profile === 'string' && input.profile.trim()
    ? input.profile.trim()
    : 'general_sprint';
  const honest_completion =
    typeof input.honest_completion === 'string' && input.honest_completion.trim()
      ? input.honest_completion.trim()
      : typeof input.completionState === 'string' && input.completionState.trim()
        ? input.completionState.trim()
        : 'partial_verified';

  return {
    goal,
    done,
    remaining,
    next_action,
    resume_token,
    profile,
    duration_minutes,
    honest_completion,
  };
}

/**
 * Formats a compact `[Timebox Resume]` handoff prompt suitable for clipboard or URL `?q=` prefill.
 * @param {Record<string, any>} [input]
 * @returns {string}
 */
export function formatSelfRestartPrompt(input = {}) {
  const card = buildResumeCard(input);
  return [
    RESUME_CARD_HEADER,
    `goal: ${card.goal}`,
    `done: ${card.done}`,
    `remaining: ${card.remaining}`,
    `next_action: ${card.next_action}`,
    `resume_token: ${card.resume_token}`,
    `profile: ${card.profile}`,
    `duration_minutes: ${card.duration_minutes}`,
    `honest_completion: ${card.honest_completion}`,
    `Start a fresh ${card.duration_minutes}-minute Timebox sprint and jump straight into next_action.`,
  ].join('\n');
}

/**
 * Parses a `[Timebox Resume]` text block back into a structured resume card.
 * @param {string} text
 */
export function parseResumeCardPrompt(text) {
  if (typeof text !== 'string' || !text.trim()) return null;
  const fields = {};
  const allowed = new Set([
    'goal',
    'done',
    'remaining',
    'next_action',
    'resume_token',
    'profile',
    'duration_minutes',
    'honest_completion',
  ]);
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*([a-z_]+)\s*:\s*(.+?)\s*$/i);
    if (!match) continue;
    const key = match[1].toLowerCase();
    if (allowed.has(key)) {
      fields[key] = match[2].trim();
    }
  }
  if (!fields.goal && !fields.next_action && !fields.resume_token) {
    return null;
  }
  return buildResumeCard({
    ...fields,
    duration_minutes: fields.duration_minutes ? Number(fields.duration_minutes) : undefined,
  });
}

/**
 * Builds a $0 1-click fresh-chat deep link with the compact `[Timebox Resume]` prompt prefilled.
 * @param {string} client - 'chatgpt' | 'claude' | 'gemini'
 * @param {Record<string, any>} [input]
 * @returns {{ client: 'chatgpt'|'claude'|'gemini', url: string, prompt: string, card: ReturnType<typeof buildResumeCard> }}
 */
export function buildSelfRestartDeepLink(client, input = {}) {
  const normalizedClient = normalizeClient(client, 'chatgpt');
  const card = buildResumeCard(input);
  const prompt = formatSelfRestartPrompt(card);
  const url = buildDeepLink(normalizedClient, prompt);
  return {
    client: normalizedClient,
    url,
    prompt,
    card,
  };
}
