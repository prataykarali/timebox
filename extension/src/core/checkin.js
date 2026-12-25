/**
 * Proactive check-in helpers:
 * - Local out-of-the-box check-ins via chrome.alarms + desktop notifications
 * - Optional server-side check-ins via the Timebox Cloudflare Worker (/api/checkins & /health)
 */

import { buildDeepLink, normalizeClient } from './deeplink.js';
import { buildCheckinPrompt } from './prompts.js';
import { sanitizeWorkerUrl } from './storage.js';

export const CHECKIN_ALARM_PREFIX = 'timebox_checkin_';
export const HARD_STOP_ALARM_NAME = 'timebox_hard_stop';

export const CHECKIN_PRESET_MINUTES = Object.freeze([15, 30, 60, 120]);

export function buildCheckinAlarmName(checkinId) {
  return `${CHECKIN_ALARM_PREFIX}${checkinId}`;
}

export function parseCheckinIdFromAlarm(alarmName) {
  if (typeof alarmName !== 'string' || !alarmName.startsWith(CHECKIN_ALARM_PREFIX)) {
    return null;
  }
  const id = alarmName.slice(CHECKIN_ALARM_PREFIX.length).trim();
  return id || null;
}

export function generateCheckinId(randomFn = () => Math.random().toString(36).slice(2, 10)) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `ext_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  }
  return `ext_${Date.now().toString(36)}_${randomFn()}`;
}

/**
 * Creates a local check-in record for chrome.alarms + Chrome desktop notifications.
 */
export function createLocalCheckin({
  message,
  topic = '',
  delayMinutes,
  aiClient = 'chatgpt',
  prompt = '',
  nowMs = Date.now(),
  id,
}) {
  const cleanMessage = String(message || '').trim();
  if (!cleanMessage) {
    throw new Error('Please enter a short reminder message.');
  }
  const delay = Number(delayMinutes);
  if (!Number.isFinite(delay) || delay <= 0 || delay > 43200) {
    throw new RangeError('Delay must be between 1 and 43200 minutes (30 days).');
  }

  const client = normalizeClient(aiClient, 'chatgpt');
  const resolvedPrompt = buildCheckinPrompt({ message: cleanMessage, topic, prompt });
  const deepLink = buildDeepLink(client, resolvedPrompt);
  const triggerAtMs = nowMs + Math.round(delay * 60 * 1000);

  return {
    id: id || generateCheckinId(),
    message: cleanMessage,
    topic: String(topic || '').trim(),
    prompt: resolvedPrompt,
    aiClient: client,
    deepLink,
    delayMinutes: delay,
    triggerAtMs,
    triggerAtIso: new Date(triggerAtMs).toISOString(),
    createdAtIso: new Date(nowMs).toISOString(),
    mode: 'local',
    serverCheckinId: null,
  };
}

/**
 * Schedules a server-side proactive check-in on the user's Timebox Cloudflare Worker.
 * Endpoint contract matches server/src/index.ts (`POST /api/checkins`).
 */
export async function scheduleWorkerCheckin({
  workerUrl,
  apiKey = '',
  message,
  prompt,
  delayMinutes,
  aiClient = 'chatgpt',
  fetchImpl = globalThis.fetch,
}) {
  const baseUrl = sanitizeWorkerUrl(workerUrl);
  if (!baseUrl) {
    throw new Error('Timebox Worker URL is not configured.');
  }

  const headers = {
    'Content-Type': 'application/json',
  };
  if (apiKey && apiKey.trim()) {
    headers.Authorization = `Bearer ${apiKey.trim()}`;
  }

  const response = await fetchImpl(`${baseUrl}/api/checkins`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      message: String(message || '').trim(),
      prompt: String(prompt || '').trim() || undefined,
      delay_minutes: Number(delayMinutes),
      ai_client: normalizeClient(aiClient, 'chatgpt'),
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errorMsg =
      typeof payload?.error === 'string'
        ? payload.error
        : `Worker returned HTTP ${response.status}`;
    throw new Error(errorMsg);
  }

  return payload;
}

/**
 * Tests connectivity against a Timebox Cloudflare Worker (`GET /health`).
 */
export async function testWorkerConnection({
  workerUrl,
  apiKey = '',
  fetchImpl = globalThis.fetch,
}) {
  const baseUrl = sanitizeWorkerUrl(workerUrl);
  if (!baseUrl) {
    throw new Error('Enter a Worker URL first.');
  }

  const headers = {};
  if (apiKey && apiKey.trim()) {
    headers.Authorization = `Bearer ${apiKey.trim()}`;
  }

  const response = await fetchImpl(`${baseUrl}/health`, {
    method: 'GET',
    headers,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload?.status !== 'ok') {
    throw new Error(
      typeof payload?.error === 'string'
        ? payload.error
        : `Health check failed (HTTP ${response.status}).`,
    );
  }

  return {
    ok: true,
    service: payload.service || 'timebox-server',
    timestamp: payload.timestamp || null,
  };
}
