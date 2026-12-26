/**
 * Timebox Relay Client & Controller for the Chrome/Edge Extension.
 *
 * Connects to the Timebox Relay REST API introduced in PR #21:
 * - POST   /api/alarms                 (schedule_alarm)
 * - GET    /api/dispatch/:dispatch_id  (get_dispatch_status)
 * - DELETE /api/dispatch/:dispatch_id  (cancel_dispatch)
 *
 * Security & offline guarantees:
 * - Server URL + optional API key are stored strictly in `chrome.storage.local`
 *   and are NEVER logged, placed in query parameters, or embedded in resume links/tokens.
 * - `delivery_mode` defaults safely to `resume_link` (Level 2).
 * - `api_dispatch` (Level 3) requires explicit `auto_execute: true` opt-in AND a configured Relay Worker URL.
 * - Gracefully supports local-only mode when no Relay Worker URL is configured.
 */

import { buildDeepLink, normalizeClient } from './deeplink.js';
import { STORAGE_KEYS, sanitizeWorkerUrl } from './storage.js';

export const RELAY_DELIVERY_MODES = Object.freeze(['resume_link', 'api_dispatch']);

export const DISPATCH_STATUSES = Object.freeze([
  'queued',
  'running',
  'completed',
  'failed',
  'cancelled',
]);

export const DEFAULT_RELAY_CONFIG = Object.freeze({
  workerUrl: '',
  apiKey: '',
});

const RAW_SECRET_PATTERNS = [
  /sk-ant-[A-Za-z0-9_-]{12,}/g,
  /sk-[A-Za-z0-9_-]{16,}/g,
  /AIza[0-9A-Za-z_-]{20,}/g,
  /Bearer\s+[A-Za-z0-9._-]{12,}/gi,
];

/**
 * Redacts raw API keys / bearer tokens and any known secret strings from text.
 * @param {string} text
 * @param {string[]} [knownSecrets]
 * @returns {string}
 */
export function redactRelaySecrets(text, knownSecrets = []) {
  let out = String(text ?? '');
  for (const secret of knownSecrets) {
    const trimmed = typeof secret === 'string' ? secret.trim() : '';
    if (trimmed.length >= 4) {
      out = out.split(trimmed).join('[REDACTED]');
    }
  }
  for (const pattern of RAW_SECRET_PATTERNS) {
    out = out.replace(pattern, '[REDACTED]');
  }
  return out;
}

/**
 * Checks that a URL does not contain any known secret or raw API key pattern.
 * @param {string} url
 * @param {string[]} [knownSecrets]
 * @returns {boolean}
 */
export function isSecretFreeUrl(url, knownSecrets = []) {
  const value = String(url ?? '').trim();
  if (!value) return false;
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    decoded = value;
  }

  for (const secret of knownSecrets) {
    const trimmed = typeof secret === 'string' ? secret.trim() : '';
    if (trimmed.length >= 4 && (value.includes(trimmed) || decoded.includes(trimmed))) {
      return false;
    }
  }

  for (const pattern of RAW_SECRET_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(value) || pattern.test(decoded)) {
      return false;
    }
  }
  return true;
}

/**
 * Normalizes a delivery mode, defaulting safely to `resume_link`.
 * @param {string} [mode]
 * @returns {'resume_link' | 'api_dispatch'}
 */
export function normalizeDeliveryMode(mode) {
  if (!mode) return 'resume_link';
  const normalized = String(mode).trim().toLowerCase();
  if (RELAY_DELIVERY_MODES.includes(normalized)) {
    return normalized;
  }
  throw new Error(`Invalid delivery_mode "${mode}". Must be "resume_link" or "api_dispatch".`);
}

/**
 * Normalizes a dispatch status badge value.
 * @param {string} [status]
 * @returns {'queued' | 'running' | 'completed' | 'failed' | 'cancelled'}
 */
export function normalizeDispatchStatus(status) {
  const normalized = String(status || '').trim().toLowerCase();
  if (DISPATCH_STATUSES.includes(normalized)) {
    return normalized;
  }
  if (normalized === 'scheduled') return 'queued';
  if (normalized === 'firing') return 'running';
  if (normalized === 'fired') return 'completed';
  return 'queued';
}

/**
 * Generates an opaque, secret-free ID with a given prefix.
 * @param {string} prefix
 */
export function generateRelayId(prefix = 'rel') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Builds a secret-free Level 2 `resume_link` for ChatGPT, Claude, or Gemini.
 */
export function buildSafeResumeLink({
  targetAi = 'chatgpt',
  title = 'Timebox Session',
  sessionId = '',
  resumeToken = '',
  knownSecrets = [],
}) {
  const client = normalizeClient(targetAi, 'chatgpt');
  const safeTitle = redactRelaySecrets(String(title || '').trim() || 'Timebox Session', knownSecrets);
  const safeToken = String(resumeToken || '').trim();
  const safeSession = String(sessionId || '').trim();

  let prompt;
  if (safeToken.startsWith('tb_res_')) {
    prompt = `Continue my Timebox session on "${safeTitle}" using resume token ${safeToken}. Call get_resume_context(resume_token="${safeToken}") to restore the approved snapshot.`;
  } else if (safeSession) {
    prompt = `[Timebox: EXPIRED] Session "${safeTitle}" (${safeSession}) reached its hard stop. Give me a concise recap and the single clearest next step.`;
  } else {
    prompt = `[Timebox: EXPIRED] Session "${safeTitle}" reached its hard stop. Give me a concise recap and the single clearest next step.`;
  }

  return buildDeepLink(client, redactRelaySecrets(prompt, knownSecrets));
}

/**
 * Sanitizes Relay configuration stored in `chrome.storage.local`.
 */
export function normalizeRelayConfig(raw = {}) {
  const input = raw && typeof raw === 'object' ? raw : {};
  let workerUrl = '';
  try {
    workerUrl = sanitizeWorkerUrl(input.workerUrl);
  } catch {
    workerUrl = '';
  }
  return {
    workerUrl,
    apiKey: typeof input.apiKey === 'string' ? input.apiKey.trim() : '',
  };
}

export async function loadRelayConfig(localStorageArea) {
  if (!localStorageArea?.get) return { ...DEFAULT_RELAY_CONFIG };
  const data = await localStorageArea.get(STORAGE_KEYS.RELAY_CONFIG);
  return normalizeRelayConfig(data?.[STORAGE_KEYS.RELAY_CONFIG]);
}

export async function saveRelayConfig(localStorageArea, partial = {}) {
  const current = await loadRelayConfig(localStorageArea);
  const workerUrl =
    partial.workerUrl !== undefined ? sanitizeWorkerUrl(partial.workerUrl) : current.workerUrl;
  const apiKey =
    partial.apiKey !== undefined ? String(partial.apiKey || '').trim() : current.apiKey;
  const next = { workerUrl, apiKey };
  if (localStorageArea?.set) {
    await localStorageArea.set({ [STORAGE_KEYS.RELAY_CONFIG]: next });
  }
  return next;
}

export function createInitialRelayState() {
  return {
    activeAlarm: null,
    activeDispatch: null,
    lastUpdatedAt: null,
  };
}

export async function loadRelayState(localStorageArea) {
  if (!localStorageArea?.get) return createInitialRelayState();
  const data = await localStorageArea.get(STORAGE_KEYS.RELAY_STATE);
  const stored = data?.[STORAGE_KEYS.RELAY_STATE];
  if (stored && typeof stored === 'object') {
    return {
      activeAlarm: stored.activeAlarm || null,
      activeDispatch: stored.activeDispatch || null,
      lastUpdatedAt: stored.lastUpdatedAt || null,
    };
  }
  return createInitialRelayState();
}

export async function saveRelayState(localStorageArea, state) {
  const normalized = {
    activeAlarm: state?.activeAlarm || null,
    activeDispatch: state?.activeDispatch || null,
    lastUpdatedAt: state?.lastUpdatedAt || new Date().toISOString(),
  };
  if (localStorageArea?.set) {
    await localStorageArea.set({ [STORAGE_KEYS.RELAY_STATE]: normalized });
  }
  return normalized;
}

function buildAuthHeaders(apiKey, includeContentType = false) {
  const headers = {};
  if (includeContentType) {
    headers['Content-Type'] = 'application/json';
  }
  const trimmedKey = typeof apiKey === 'string' ? apiKey.trim() : '';
  if (trimmedKey) {
    headers.Authorization = `Bearer ${trimmedKey}`;
  }
  return headers;
}

/**
 * Schedules a Timebox Relay background alarm (`POST /api/alarms`) with safe defaults
 * and graceful local-only fallback when no Relay Worker URL is configured.
 */
export async function scheduleRelayAlarm({
  workerUrl = '',
  apiKey = '',
  sessionId = '',
  title = 'Timebox Session',
  deadlineAt,
  durationMinutes,
  dedupeId,
  targetAi = 'chatgpt',
  deliveryMode = 'resume_link',
  autoExecute = false,
  objective = '',
  nextAction = '',
  nowMs = Date.now(),
  fetchImpl = globalThis.fetch,
}) {
  const normalizedMode = normalizeDeliveryMode(deliveryMode);
  const normalizedTarget = normalizeClient(targetAi, 'chatgpt');
  const knownSecrets = apiKey ? [apiKey] : [];

  // Strict opt-in guardrail for Level 3 api_dispatch
  if (normalizedMode === 'api_dispatch' && autoExecute !== true) {
    const err = new Error(
      'Level 3 api_dispatch requires explicit opt-in (auto_execute: true). Use resume_link for safe notification-only alarms.',
    );
    err.code = 'OPT_IN_REQUIRED';
    throw err;
  }

  let resolvedDeadlineIso = '';
  if (deadlineAt) {
    const parsed = Date.parse(deadlineAt);
    if (Number.isNaN(parsed) || parsed <= nowMs) {
      throw new Error('deadline_at must be a valid future ISO-8601 timestamp.');
    }
    resolvedDeadlineIso = new Date(parsed).toISOString();
  } else if (durationMinutes !== undefined && durationMinutes !== null) {
    const mins = Number(durationMinutes);
    if (!Number.isFinite(mins) || mins <= 0 || mins > 43200) {
      throw new Error('duration_minutes must be between 1 and 43200.');
    }
    resolvedDeadlineIso = new Date(nowMs + Math.round(mins * 60 * 1000)).toISOString();
  } else {
    throw new Error('Provide a future deadline_at or duration_minutes.');
  }

  const cleanSessionId = String(sessionId || '').trim() || generateRelayId('tb');
  const cleanDedupeId = String(dedupeId || '').trim() || generateRelayId('dedupe');
  const safeTitle = redactRelaySecrets(String(title || '').trim() || 'Timebox Session', knownSecrets);
  const safeObjective = redactRelaySecrets(String(objective || '').trim() || safeTitle, knownSecrets);
  const safeNextAction = redactRelaySecrets(String(nextAction || '').trim(), knownSecrets);

  const baseUrl = sanitizeWorkerUrl(workerUrl);

  // Graceful local-only mode when no Relay server URL is configured
  if (!baseUrl) {
    if (normalizedMode === 'api_dispatch') {
      const err = new Error(
        'Level 3 api_dispatch requires a configured Timebox Relay Worker URL. Switch to Level 2 resume_link for local-only mode.',
      );
      err.code = 'RELAY_URL_REQUIRED';
      throw err;
    }

    const alarmId = generateRelayId('alm_local');
    const resumeLink = buildSafeResumeLink({
      targetAi: normalizedTarget,
      title: safeTitle,
      sessionId: cleanSessionId,
      knownSecrets,
    });

    return {
      mode: 'local',
      alarm_id: alarmId,
      session_id: cleanSessionId,
      dedupe_id: cleanDedupeId,
      title: safeTitle,
      deadline_at: resolvedDeadlineIso,
      status: 'scheduled',
      delivery_mode: 'resume_link',
      target_ai: normalizedTarget,
      auto_execute: false,
      resume_token: '',
      resume_link: resumeLink,
      dispatch_id: null,
      created_at: new Date(nowMs).toISOString(),
    };
  }

  const requestUrl = `${baseUrl}/api/alarms`;
  if (!isSecretFreeUrl(requestUrl, knownSecrets)) {
    throw new Error('Blocked unsafe request URL containing secret material.');
  }

  const body = {
    session_id: cleanSessionId,
    title: safeTitle,
    deadline_at: resolvedDeadlineIso,
    dedupe_id: cleanDedupeId,
    target_ai: normalizedTarget,
    delivery_mode: normalizedMode,
    auto_execute: normalizedMode === 'api_dispatch' ? true : false,
    objective: safeObjective,
    ...(safeNextAction ? { next_action: safeNextAction } : {}),
  };

  const response = await fetchImpl(requestUrl, {
    method: 'POST',
    headers: buildAuthHeaders(apiKey, true),
    body: JSON.stringify(body),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const rawErr =
      typeof payload?.error === 'string'
        ? payload.error
        : `Relay server returned HTTP ${response.status}.`;
    const err = new Error(redactRelaySecrets(rawErr, knownSecrets));
    err.status = response.status;
    err.code = payload?.code || 'RELAY_ERROR';
    throw err;
  }

  const returnedLink =
    typeof payload?.resume_link === 'string' && isSecretFreeUrl(payload.resume_link, knownSecrets)
      ? payload.resume_link
      : buildSafeResumeLink({
          targetAi: normalizedTarget,
          title: safeTitle,
          sessionId: cleanSessionId,
          resumeToken: payload?.resume_token || '',
          knownSecrets,
        });

  return {
    mode: 'relay',
    alarm_id: payload.alarm_id || generateRelayId('alm'),
    session_id: payload.session_id || cleanSessionId,
    dedupe_id: payload.dedupe_id || cleanDedupeId,
    title: redactRelaySecrets(payload.title || safeTitle, knownSecrets),
    deadline_at: payload.deadline_at || resolvedDeadlineIso,
    status: payload.status || 'scheduled',
    delivery_mode: normalizeDeliveryMode(payload.delivery_mode || normalizedMode),
    target_ai: normalizeClient(payload.target_ai || normalizedTarget),
    auto_execute: Boolean(payload.auto_execute),
    resume_token: payload.resume_token || '',
    resume_link: returnedLink,
    provider: payload.provider || null,
    model: payload.model || null,
    dispatch_id: payload.dispatch_id || null,
    deduplicated: Boolean(payload.deduplicated),
    created_at: payload.created_at || new Date(nowMs).toISOString(),
  };
}

/**
 * Fetches live dispatch status (`GET /api/dispatch/{dispatch_id}`).
 */
export async function getDispatchStatus({
  workerUrl,
  apiKey = '',
  dispatchId,
  fetchImpl = globalThis.fetch,
}) {
  const baseUrl = sanitizeWorkerUrl(workerUrl);
  if (!baseUrl) {
    throw new Error('Timebox Relay Worker URL is not configured.');
  }
  const cleanId = String(dispatchId || '').trim();
  if (!cleanId) {
    throw new Error('dispatch_id is required.');
  }

  const knownSecrets = apiKey ? [apiKey] : [];
  const requestUrl = `${baseUrl}/api/dispatch/${encodeURIComponent(cleanId)}`;
  if (!isSecretFreeUrl(requestUrl, knownSecrets)) {
    throw new Error('Blocked unsafe request URL containing secret material.');
  }

  const response = await fetchImpl(requestUrl, {
    method: 'GET',
    headers: buildAuthHeaders(apiKey, false),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const rawErr =
      typeof payload?.error === 'string'
        ? payload.error
        : `Failed to fetch dispatch status (HTTP ${response.status}).`;
    const err = new Error(redactRelaySecrets(rawErr, knownSecrets));
    err.status = response.status;
    err.code = payload?.code || 'RELAY_ERROR';
    throw err;
  }

  return {
    dispatch_id: payload.dispatch_id || cleanId,
    status: normalizeDispatchStatus(payload.status),
    provider: payload.provider || null,
    model: payload.model || null,
    delivery_mode: payload.delivery_mode || 'api_dispatch',
    alarm_id: payload.alarm_id || null,
    session_id: payload.session_id || null,
    resume_token: payload.resume_token || '',
    result_summary: payload.result_summary
      ? redactRelaySecrets(payload.result_summary, knownSecrets)
      : '',
    error: payload.error ? redactRelaySecrets(payload.error, knownSecrets) : '',
    created_at: payload.created_at || null,
    started_at: payload.started_at || null,
    completed_at: payload.completed_at || null,
    cancelled_at: payload.cancelled_at || null,
  };
}

/**
 * Cancels an active or queued dispatch/alarm (`DELETE /api/dispatch/{dispatch_id}`).
 * Supports local-only cancellation when no Relay Worker URL is configured.
 */
export async function cancelRelayDispatch({
  workerUrl = '',
  apiKey = '',
  dispatchId = '',
  alarmId = '',
  fetchImpl = globalThis.fetch,
}) {
  const targetId = String(dispatchId || alarmId || '').trim();
  if (!targetId) {
    throw new Error('Provide dispatch_id or alarm_id to cancel.');
  }

  const baseUrl = sanitizeWorkerUrl(workerUrl);
  if (!baseUrl) {
    return {
      mode: 'local',
      cancelled: true,
      status: 'cancelled',
      dispatch_id: dispatchId || null,
      alarm_id: alarmId || targetId,
    };
  }

  const knownSecrets = apiKey ? [apiKey] : [];
  const requestUrl = `${baseUrl}/api/dispatch/${encodeURIComponent(targetId)}`;
  if (!isSecretFreeUrl(requestUrl, knownSecrets)) {
    throw new Error('Blocked unsafe request URL containing secret material.');
  }

  const response = await fetchImpl(requestUrl, {
    method: 'DELETE',
    headers: buildAuthHeaders(apiKey, false),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const rawErr =
      typeof payload?.error === 'string'
        ? payload.error
        : `Failed to cancel dispatch (HTTP ${response.status}).`;
    const err = new Error(redactRelaySecrets(rawErr, knownSecrets));
    err.status = response.status;
    err.code = payload?.code || 'RELAY_ERROR';
    throw err;
  }

  return {
    mode: 'relay',
    cancelled: payload.cancelled !== false,
    status: normalizeDispatchStatus(payload.status || 'cancelled'),
    dispatch: payload.dispatch || null,
    alarm: payload.alarm || null,
  };
}

/**
 * Stateful controller coordinating Relay API calls and `chrome.storage.local` persistence.
 */
export function createRelayController({ localStorageArea = null, fetchImpl = globalThis.fetch } = {}) {
  let config = { ...DEFAULT_RELAY_CONFIG };
  let state = createInitialRelayState();

  return {
    getConfig() {
      return { ...config };
    },
    getState() {
      return {
        activeAlarm: state.activeAlarm ? { ...state.activeAlarm } : null,
        activeDispatch: state.activeDispatch ? { ...state.activeDispatch } : null,
        lastUpdatedAt: state.lastUpdatedAt,
      };
    },
    async load() {
      config = await loadRelayConfig(localStorageArea);
      state = await loadRelayState(localStorageArea);
      return { config: this.getConfig(), state: this.getState() };
    },
    async updateConfig(partial) {
      config = await saveRelayConfig(localStorageArea, partial);
      return this.getConfig();
    },
    async scheduleAlarm(params) {
      const alarm = await scheduleRelayAlarm({
        ...params,
        workerUrl: params?.workerUrl !== undefined ? params.workerUrl : config.workerUrl,
        apiKey: params?.apiKey !== undefined ? params.apiKey : config.apiKey,
        fetchImpl,
      });

      const activeDispatch = alarm.dispatch_id
        ? {
            dispatch_id: alarm.dispatch_id,
            status: 'queued',
            provider: alarm.provider || null,
            model: alarm.model || null,
            delivery_mode: alarm.delivery_mode,
            alarm_id: alarm.alarm_id,
            session_id: alarm.session_id,
            resume_token: alarm.resume_token || '',
            result_summary: '',
            error: '',
            created_at: alarm.created_at,
          }
        : null;

      state = await saveRelayState(localStorageArea, {
        activeAlarm: alarm,
        activeDispatch,
        lastUpdatedAt: new Date().toISOString(),
      });
      return { alarm, state: this.getState() };
    },
    async refreshDispatchStatus(dispatchId) {
      const targetDispatchId =
        String(dispatchId || state.activeDispatch?.dispatch_id || state.activeAlarm?.dispatch_id || '').trim();
      if (!targetDispatchId) {
        throw new Error('No active dispatch ID to refresh.');
      }

      const dispatch = await getDispatchStatus({
        workerUrl: config.workerUrl,
        apiKey: config.apiKey,
        dispatchId: targetDispatchId,
        fetchImpl,
      });

      state = await saveRelayState(localStorageArea, {
        activeAlarm: state.activeAlarm,
        activeDispatch: dispatch,
        lastUpdatedAt: new Date().toISOString(),
      });
      return { dispatch, state: this.getState() };
    },
    async cancelActive(target = {}) {
      const dispatchId =
        String(target.dispatchId || state.activeDispatch?.dispatch_id || state.activeAlarm?.dispatch_id || '').trim();
      const alarmId = String(target.alarmId || state.activeAlarm?.alarm_id || '').trim();

      // Update local state immediately so UI reflects cancellation without delay
      const cancelledAt = new Date().toISOString();
      const optimisticAlarm = state.activeAlarm
        ? { ...state.activeAlarm, status: 'cancelled', cancelled_at: cancelledAt }
        : null;
      const optimisticDispatch = state.activeDispatch
        ? { ...state.activeDispatch, status: 'cancelled', cancelled_at: cancelledAt }
        : null;

      state = await saveRelayState(localStorageArea, {
        activeAlarm: optimisticAlarm,
        activeDispatch: optimisticDispatch,
        lastUpdatedAt: cancelledAt,
      });

      const result = await cancelRelayDispatch({
        workerUrl: config.workerUrl,
        apiKey: config.apiKey,
        dispatchId,
        alarmId,
        fetchImpl,
      });

      const finalAlarm = result.alarm
        ? { ...optimisticAlarm, ...result.alarm }
        : optimisticAlarm;
      const finalDispatch = result.dispatch
        ? { ...optimisticDispatch, ...result.dispatch, status: normalizeDispatchStatus(result.dispatch.status) }
        : optimisticDispatch;

      state = await saveRelayState(localStorageArea, {
        activeAlarm: finalAlarm,
        activeDispatch: finalDispatch,
        lastUpdatedAt: new Date().toISOString(),
      });

      return { result, state: this.getState() };
    },
  };
}
