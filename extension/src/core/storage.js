/**
 * Chrome storage helpers & settings sanitizer (works with chrome.storage.sync / local or mock storage in tests).
 */

import { normalizeClient } from './deeplink.js';
import { createIdleTimerState, validateDurationMinutes } from './timer.js';

export const STORAGE_KEYS = Object.freeze({
  TIMER_STATE: 'timebox_timer_state',
  SETTINGS: 'timebox_settings',
  CHECKINS: 'timebox_checkins',
  PILL_POSITION: 'timebox_pill_position',
  LAST_PRESET: 'timebox_last_preset',
  RELAY_CONFIG: 'timebox_relay_config',
  RELAY_STATE: 'timebox_relay_state',
});

export const DEFAULT_SETTINGS = Object.freeze({
  workerUrl: '',
  apiKey: '',
  defaultClient: 'chatgpt',
  defaultDuration: 25,
  notifyOnHardStop: true,
  autoSendHardStop: true,
  turnHeaderReanchor: true,
  showFloatingPill: true,
});

/**
 * Validates and normalizes an optional Timebox Cloudflare Worker base URL.
 * Returns empty string if blank; throws Error on invalid protocol/format.
 * @param {string} rawUrl
 * @returns {string}
 */
export function sanitizeWorkerUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Worker URL must be a valid URL (e.g. https://timebox.your-subdomain.workers.dev).');
  }

  const isHttps = parsed.protocol === 'https:';
  const isLocalHttp =
    parsed.protocol === 'http:' &&
    (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');

  if (!isHttps && !isLocalHttp) {
    throw new Error('Worker URL must use https:// (or http://localhost for local development).');
  }

  return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
}

/**
 * Merges and validates user settings against DEFAULT_SETTINGS.
 * @param {Record<string, unknown>} [raw]
 */
export function normalizeSettings(raw = {}) {
  const input = raw && typeof raw === 'object' ? raw : {};
  let workerUrl = '';
  try {
    workerUrl = sanitizeWorkerUrl(input.workerUrl);
  } catch {
    workerUrl = '';
  }

  let defaultDuration = DEFAULT_SETTINGS.defaultDuration;
  try {
    if (input.defaultDuration !== undefined) {
      defaultDuration = validateDurationMinutes(input.defaultDuration);
    }
  } catch {
    defaultDuration = DEFAULT_SETTINGS.defaultDuration;
  }

  return {
    workerUrl,
    apiKey: typeof input.apiKey === 'string' ? input.apiKey.trim() : '',
    defaultClient: normalizeClient(input.defaultClient, DEFAULT_SETTINGS.defaultClient),
    defaultDuration,
    notifyOnHardStop:
      typeof input.notifyOnHardStop === 'boolean'
        ? input.notifyOnHardStop
        : DEFAULT_SETTINGS.notifyOnHardStop,
    autoSendHardStop:
      typeof input.autoSendHardStop === 'boolean'
        ? input.autoSendHardStop
        : DEFAULT_SETTINGS.autoSendHardStop,
    turnHeaderReanchor:
      typeof input.turnHeaderReanchor === 'boolean'
        ? input.turnHeaderReanchor
        : DEFAULT_SETTINGS.turnHeaderReanchor,
    showFloatingPill:
      typeof input.showFloatingPill === 'boolean'
        ? input.showFloatingPill
        : DEFAULT_SETTINGS.showFloatingPill,
  };
}

export async function loadSettings(storageArea) {
  const result = await storageArea.get(STORAGE_KEYS.SETTINGS);
  return normalizeSettings(result?.[STORAGE_KEYS.SETTINGS]);
}

export async function saveSettings(storageArea, partial) {
  const current = await loadSettings(storageArea);
  const workerUrl =
    partial.workerUrl !== undefined ? sanitizeWorkerUrl(partial.workerUrl) : current.workerUrl;
  const merged = normalizeSettings({
    ...current,
    ...partial,
    workerUrl,
  });
  await storageArea.set({ [STORAGE_KEYS.SETTINGS]: merged });
  return merged;
}

export async function loadTimerState(storageArea, defaultDuration = 25) {
  const result = await storageArea.get(STORAGE_KEYS.TIMER_STATE);
  const stored = result?.[STORAGE_KEYS.TIMER_STATE];
  if (stored && typeof stored === 'object' && stored.status) {
    return stored;
  }
  return createIdleTimerState(defaultDuration);
}

export async function saveTimerState(storageArea, state) {
  await storageArea.set({ [STORAGE_KEYS.TIMER_STATE]: state });
  return state;
}

export async function loadCheckins(storageArea) {
  const result = await storageArea.get(STORAGE_KEYS.CHECKINS);
  const list = result?.[STORAGE_KEYS.CHECKINS];
  return Array.isArray(list) ? list : [];
}

export async function saveCheckins(storageArea, list) {
  await storageArea.set({ [STORAGE_KEYS.CHECKINS]: list });
  return list;
}

export async function addCheckinRecord(storageArea, checkin) {
  const current = await loadCheckins(storageArea);
  const updated = [checkin, ...current.filter((item) => item.id !== checkin.id)].slice(0, 50);
  await saveCheckins(storageArea, updated);
  return updated;
}

export async function removeCheckinRecord(storageArea, checkinId) {
  const current = await loadCheckins(storageArea);
  const updated = current.filter((item) => item.id !== checkinId);
  await saveCheckins(storageArea, updated);
  return updated;
}
