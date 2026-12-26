import { buildResumeLink, buildResumePrompt, normalizeAIClient } from './deeplink.js';
import {
  DEFAULT_MAX_TOKENS,
  FetchLike,
  HARD_MAX_TOKENS_CAP,
  executeProviderDispatch,
} from './dispatch.js';
import { deliverAlarmNotification } from './notifications.js';
import {
  DEFAULT_PROVIDER_MODELS,
  collectKnownSecrets,
  looksLikeRawSecret,
  redactSecrets,
  resolveProviderApiKey,
  validateKeyRef,
} from './security.js';
import {
  AIClient,
  AIProvider,
  AlarmDeliverySummary,
  AlarmEngine,
  AlarmNotificationResult,
  DeliveryMode,
  DispatchJob,
  Env,
  NotificationChannel,
  RegisteredAIProvider,
  ResumeContextResult,
  ResumeSnapshot,
  ScheduledAlarm,
  TimeboxError,
  TimeboxSession,
} from './types.js';

export const ALARM_KEY_PREFIX = 'alarm:record:';
export const PENDING_ALARM_PREFIX = 'alarm:pending:';
export const ALARM_DEDUPE_PREFIX = 'alarm:dedupe:';
export const PROVIDER_KEY_PREFIX = 'relay:provider:';
export const DISPATCH_KEY_PREFIX = 'relay:dispatch:';
export const DISPATCH_DEDUPE_PREFIX = 'relay:dispatch:dedupe:';

const SESSION_KEY_PREFIX = 'session:';
const RESUME_TOKEN_PREFIX = 'resume:';

export const DEFAULT_ALARM_MAX_RETRIES = 3;
export const MAX_ALARM_RETRIES = 5;
export const BASE_RETRY_BACKOFF_MS = 15_000;
export const MAX_RETRY_BACKOFF_MS = 300_000;
export const DEFAULT_PROVIDER_MAX_DISPATCHES = 10;
export const MAX_PROVIDER_MAX_DISPATCHES = 100;
const DEFAULT_RESUME_TTL_HOURS = 24;

const VALID_PROVIDERS = new Set<string>(['openai', 'claude', 'gemini']);
const VALID_DELIVERY_MODES = new Set<string>(['resume_link', 'api_dispatch']);
const VALID_CHANNELS = new Set<string>(['telegram', 'discord', 'ntfy', 'webhook']);

function requireKV(env: Env): KVNamespace {
  if (!env.TIMEBOX_KV) {
    throw new TimeboxError(
      'TIMEBOX_KV namespace is not bound. Configure [[kv_namespaces]] in wrangler.toml.',
      500,
      'KV_NOT_CONFIGURED',
      'degraded',
    );
  }
  return env.TIMEBOX_KV;
}

function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
}

function generateOpaqueResumeToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  const base64Url = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `tb_res_${base64Url}`;
}

export function pendingAlarmKey(triggerMs: number, alarmId: string): string {
  const paddedMs = String(Math.max(0, Math.floor(triggerMs))).padStart(16, '0');
  return `${PENDING_ALARM_PREFIX}${paddedMs}:${alarmId}`;
}

export function alarmDedupeKey(dedupeId: string, sessionId?: string): string {
  const scope = sessionId?.trim() || 'default';
  return `${ALARM_DEDUPE_PREFIX}${scope}:${dedupeId.trim()}`;
}

export function dispatchDedupeKey(dedupeId: string, provider: AIProvider): string {
  return `${DISPATCH_DEDUPE_PREFIX}${provider}:${dedupeId.trim()}`;
}

export function computeRetryBackoffMs(attempt: number): number {
  const exponent = Math.max(0, attempt - 1);
  return Math.min(MAX_RETRY_BACKOFF_MS, BASE_RETRY_BACKOFF_MS * Math.pow(2, exponent));
}

export function normalizeAIProvider(provider?: string): AIProvider {
  const normalized = typeof provider === 'string' ? provider.trim().toLowerCase() : '';
  if (!VALID_PROVIDERS.has(normalized)) {
    throw new TimeboxError(
      `Invalid provider "${String(provider ?? '')}". Must be one of: openai, claude, gemini.`,
      400,
      'INVALID_PROVIDER',
    );
  }
  return normalized as AIProvider;
}

export function mapTargetAiToProvider(targetAi: AIClient): AIProvider {
  switch (targetAi) {
    case 'chatgpt':
      return 'openai';
    case 'claude':
      return 'claude';
    case 'gemini':
      return 'gemini';
  }
}

function normalizeDeliveryMode(mode?: string): DeliveryMode {
  if (!mode) return 'resume_link';
  const normalized = mode.trim().toLowerCase();
  if (!VALID_DELIVERY_MODES.has(normalized)) {
    throw new TimeboxError(
      `Invalid delivery_mode "${mode}". Must be one of: resume_link, api_dispatch.`,
      400,
      'INVALID_DELIVERY_MODE',
    );
  }
  return normalized as DeliveryMode;
}

function normalizeNotifyChannels(env: Env, channels?: string[]): NotificationChannel[] {
  if (Array.isArray(channels) && channels.length > 0) {
    const out: NotificationChannel[] = [];
    for (const raw of channels) {
      const normalized = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
      if (!VALID_CHANNELS.has(normalized)) {
        throw new TimeboxError(
          `Invalid notify_channel "${String(raw)}". Must be one of: telegram, discord, ntfy, webhook.`,
          400,
          'INVALID_CHANNEL',
        );
      }
      if (!out.includes(normalized as NotificationChannel)) {
        out.push(normalized as NotificationChannel);
      }
    }
    return out;
  }

  const auto: NotificationChannel[] = [];
  if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) auto.push('telegram');
  if (env.NTFY_URL) auto.push('ntfy');
  if (env.DISCORD_WEBHOOK_URL) auto.push('discord');
  if (auto.length === 0 && env.WEBHOOK_URL) auto.push('webhook');
  return auto;
}

function normalizeStringList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  if (typeof value === 'string' && value.trim()) {
    return [value.trim()];
  }
  return [];
}

function redactSnapshot(snapshot: ResumeSnapshot, knownSecrets: string[]): ResumeSnapshot {
  return {
    ...snapshot,
    objective: redactSecrets(snapshot.objective, knownSecrets),
    ...(snapshot.definition_of_done
      ? { definition_of_done: redactSecrets(snapshot.definition_of_done, knownSecrets) }
      : {}),
    completed: snapshot.completed.map((item) => redactSecrets(item, knownSecrets)),
    unfinished: snapshot.unfinished.map((item) => redactSecrets(item, knownSecrets)),
    decisions: snapshot.decisions.map((item) => redactSecrets(item, knownSecrets)),
    next_action: redactSecrets(snapshot.next_action, knownSecrets),
  };
}

export interface RegisterAiProviderInput {
  provider: string;
  enabled?: boolean;
  auto_execute?: boolean;
  model?: string;
  max_tokens?: number;
  max_dispatches?: number;
  key_ref?: string;
  api_key?: string;
}

export async function handleRegisterAiProvider(
  env: Env,
  input: RegisterAiProviderInput,
  now: Date = new Date(),
): Promise<RegisteredAIProvider> {
  const kv = requireKV(env);

  // Explicitly forbid passing raw API keys in request payloads.
  if (input.api_key !== undefined && input.api_key !== null && String(input.api_key).trim() !== '') {
    throw new TimeboxError(
      'Raw "api_key" values are forbidden in API payloads. Configure provider secrets server-side (e.g. `npx wrangler secret put OPENAI_API_KEY`) and pass only "key_ref".',
      400,
      'RAW_SECRET_NOT_ALLOWED',
    );
  }

  const provider = normalizeAIProvider(input.provider);
  const keyRef = validateKeyRef(provider, input.key_ref);

  const model =
    typeof input.model === 'string' && input.model.trim()
      ? input.model.trim()
      : DEFAULT_PROVIDER_MODELS[provider];

  const maxTokens =
    input.max_tokens !== undefined && input.max_tokens !== null
      ? Number(input.max_tokens)
      : DEFAULT_MAX_TOKENS;
  if (!Number.isFinite(maxTokens) || maxTokens < 1 || maxTokens > HARD_MAX_TOKENS_CAP) {
    throw new TimeboxError(
      `Field "max_tokens" must be between 1 and ${HARD_MAX_TOKENS_CAP}.`,
      400,
      'INVALID_MAX_TOKENS',
    );
  }

  const maxDispatches =
    input.max_dispatches !== undefined && input.max_dispatches !== null
      ? Number(input.max_dispatches)
      : DEFAULT_PROVIDER_MAX_DISPATCHES;
  if (!Number.isFinite(maxDispatches) || maxDispatches < 1 || maxDispatches > MAX_PROVIDER_MAX_DISPATCHES) {
    throw new TimeboxError(
      `Field "max_dispatches" must be between 1 and ${MAX_PROVIDER_MAX_DISPATCHES}.`,
      400,
      'INVALID_MAX_DISPATCHES',
    );
  }

  const existingRaw = await kv.get(`${PROVIDER_KEY_PREFIX}${provider}`);
  const existing = existingRaw ? (JSON.parse(existingRaw) as RegisteredAIProvider) : undefined;
  const nowIso = now.toISOString();

  const record: RegisteredAIProvider = {
    provider,
    enabled: input.enabled !== false,
    auto_execute: input.auto_execute === true,
    model,
    max_tokens: Math.floor(maxTokens),
    max_dispatches: Math.floor(maxDispatches),
    dispatches_used: existing?.dispatches_used ?? 0,
    key_ref: keyRef,
    has_server_key: Boolean(resolveProviderApiKey(env, provider, keyRef)),
    registered_at: existing?.registered_at ?? nowIso,
    updated_at: nowIso,
  };

  await kv.put(`${PROVIDER_KEY_PREFIX}${provider}`, JSON.stringify(record), {
    expirationTtl: 86400 * 30,
  });

  return record;
}

export async function getRegisteredProvider(
  env: Env,
  provider: AIProvider,
): Promise<RegisteredAIProvider | undefined> {
  const kv = requireKV(env);
  const raw = await kv.get(`${PROVIDER_KEY_PREFIX}${provider}`);
  if (!raw) return undefined;
  const parsed = JSON.parse(raw) as RegisteredAIProvider;
  return {
    ...parsed,
    has_server_key: Boolean(resolveProviderApiKey(env, provider, parsed.key_ref)),
  };
}

export interface GetResumeContextInput {
  resume_token: string;
}

export async function handleGetResumeContext(
  env: Env,
  input: GetResumeContextInput,
  now: Date = new Date(),
): Promise<ResumeContextResult> {
  const kv = requireKV(env);
  const resumeToken = typeof input.resume_token === 'string' ? input.resume_token.trim() : '';

  if (!resumeToken || !resumeToken.startsWith('tb_res_') || resumeToken.length < 16) {
    throw new TimeboxError(
      'Field "resume_token" must be a valid opaque tb_res_<random> token.',
      400,
      'INVALID_RESUME_TOKEN',
    );
  }

  const tokenKey = `${RESUME_TOKEN_PREFIX}${resumeToken}`;
  const raw = await kv.get(tokenKey);
  if (!raw) {
    throw new TimeboxError(
      'Resume token not found or already expired.',
      404,
      'RESUME_TOKEN_NOT_FOUND',
      'expired',
    );
  }

  const snapshot = JSON.parse(raw) as ResumeSnapshot;
  const expiresMs = Date.parse(snapshot.expires_at);
  if (!Number.isNaN(expiresMs) && expiresMs <= now.getTime()) {
    await kv.delete(tokenKey);
    throw new TimeboxError(
      'Resume token has expired.',
      410,
      'RESUME_TOKEN_EXPIRED',
      'expired',
    );
  }

  const knownSecrets = collectKnownSecrets(env);
  const safeSnapshot = redactSnapshot(snapshot, knownSecrets);

  const linkOpts = {
    resumeToken,
    objective: safeSnapshot.objective,
    nextAction: safeSnapshot.next_action,
  };

  return {
    resume_token: resumeToken,
    valid: true,
    expires_at: safeSnapshot.expires_at,
    runtime_state: 'connected',
    connection_state: 'connected',
    snapshot: safeSnapshot,
    resume_links: {
      chatgpt: buildResumeLink('chatgpt', linkOpts),
      claude: buildResumeLink('claude', linkOpts),
      gemini: buildResumeLink('gemini', linkOpts),
    },
  };
}

export interface ScheduleAlarmInput {
  session_id?: string;
  title?: string;
  deadline_at?: string;
  duration_minutes?: number;
  dedupe_id?: string;
  notify_channels?: string[];
  channel_targets?: Partial<Record<NotificationChannel, string>>;
  delivery_mode?: string;
  target_ai?: string;
  auto_execute?: boolean;
  prompt?: string;
  objective?: string;
  next_action?: string;
  completed?: string[] | string;
  unfinished?: string[] | string;
  decisions?: string[] | string;
  resume_token?: string;
  provider?: string;
  model?: string;
  max_tokens?: number;
  max_retries?: number;
}

export async function handleScheduleAlarm(
  env: Env,
  input: ScheduleAlarmInput,
  now: Date = new Date(),
): Promise<ScheduledAlarm> {
  const kv = requireKV(env);
  const knownSecrets = collectKnownSecrets(env);

  const sessionId = typeof input.session_id === 'string' && input.session_id.trim()
    ? input.session_id.trim()
    : undefined;
  const dedupeId = typeof input.dedupe_id === 'string' && input.dedupe_id.trim()
    ? input.dedupe_id.trim()
    : undefined;

  if (dedupeId) {
    const existingAlarmId = await kv.get(alarmDedupeKey(dedupeId, sessionId));
    if (existingAlarmId) {
      const existingRaw = await kv.get(`${ALARM_KEY_PREFIX}${existingAlarmId}`);
      if (existingRaw) {
        const existing = JSON.parse(existingRaw) as ScheduledAlarm;
        if (existing.status === 'scheduled' || existing.status === 'firing') {
          return {
            ...existing,
            deduplicated: true,
          };
        }
      }
    }
  }

  let session: TimeboxSession | undefined;
  if (sessionId) {
    const sessionRaw = await kv.get(`${SESSION_KEY_PREFIX}${sessionId}`);
    if (sessionRaw) {
      session = JSON.parse(sessionRaw) as TimeboxSession;
    }
  }

  let deadlineMs: number;
  if (input.deadline_at) {
    const parsed = Date.parse(input.deadline_at);
    if (Number.isNaN(parsed)) {
      throw new TimeboxError(
        'Field "deadline_at" must be a valid ISO-8601 timestamp.',
        400,
        'INVALID_DEADLINE_AT',
      );
    }
    if (parsed <= now.getTime()) {
      throw new TimeboxError('Field "deadline_at" must be in the future.', 400, 'DEADLINE_IN_PAST');
    }
    deadlineMs = parsed;
  } else if (input.duration_minutes !== undefined && input.duration_minutes !== null) {
    const duration = Number(input.duration_minutes);
    if (!Number.isFinite(duration) || duration <= 0 || duration > 43200) {
      throw new TimeboxError(
        'Field "duration_minutes" must be a positive number up to 43200 (30 days).',
        400,
        'INVALID_DURATION',
      );
    }
    deadlineMs = now.getTime() + Math.round(duration * 60 * 1000);
  } else if (session?.ends_at) {
    const parsed = Date.parse(session.ends_at);
    if (Number.isNaN(parsed) || parsed <= now.getTime()) {
      throw new TimeboxError(
        'Referenced session deadline is already in the past; provide a future "deadline_at" or "duration_minutes".',
        400,
        'DEADLINE_IN_PAST',
      );
    }
    deadlineMs = parsed;
  } else {
    throw new TimeboxError(
      'Provide "deadline_at" (ISO-8601), "duration_minutes", or an active "session_id".',
      400,
      'MISSING_DEADLINE',
    );
  }

  const defaultClient = normalizeAIClient(env.DEFAULT_AI_CLIENT, 'chatgpt');
  const targetAi = normalizeAIClient(input.target_ai, defaultClient);
  const deliveryMode = normalizeDeliveryMode(input.delivery_mode);
  const autoExecute = input.auto_execute === true;

  let provider: AIProvider | undefined;
  let resolvedModel: string | undefined;
  let resolvedMaxTokens: number | undefined;

  if (deliveryMode === 'api_dispatch') {
    if (!autoExecute) {
      throw new TimeboxError(
        'delivery_mode "api_dispatch" requires explicit opt-in with auto_execute: true. Use delivery_mode: "resume_link" for safe notification-only alarms.',
        403,
        'OPT_IN_REQUIRED',
      );
    }

    provider = input.provider ? normalizeAIProvider(input.provider) : mapTargetAiToProvider(targetAi);
    const registered = await getRegisteredProvider(env, provider);
    if (!registered || !registered.enabled || !registered.auto_execute) {
      throw new TimeboxError(
        `Provider "${provider}" is not registered and authorized for auto_execute. Call register_ai_provider(provider="${provider}", auto_execute=true) first.`,
        403,
        'PROVIDER_NOT_AUTHORIZED',
      );
    }
    if (registered.dispatches_used >= registered.max_dispatches) {
      throw new TimeboxError(
        `Provider "${provider}" has reached its max_dispatches budget cap (${registered.max_dispatches}).`,
        429,
        'DISPATCH_BUDGET_EXCEEDED',
      );
    }

    resolvedModel =
      typeof input.model === 'string' && input.model.trim() ? input.model.trim() : registered.model;
    const requestedMaxTokens =
      input.max_tokens !== undefined && input.max_tokens !== null
        ? Number(input.max_tokens)
        : registered.max_tokens;
    if (!Number.isFinite(requestedMaxTokens) || requestedMaxTokens < 1) {
      throw new TimeboxError('Field "max_tokens" must be a positive integer.', 400, 'INVALID_MAX_TOKENS');
    }
    resolvedMaxTokens = Math.min(Math.floor(requestedMaxTokens), registered.max_tokens, HARD_MAX_TOKENS_CAP);
  }

  const maxRetriesRaw =
    input.max_retries !== undefined && input.max_retries !== null
      ? Number(input.max_retries)
      : DEFAULT_ALARM_MAX_RETRIES;
  if (!Number.isFinite(maxRetriesRaw) || maxRetriesRaw < 0 || maxRetriesRaw > MAX_ALARM_RETRIES) {
    throw new TimeboxError(
      `Field "max_retries" must be between 0 and ${MAX_ALARM_RETRIES}.`,
      400,
      'INVALID_MAX_RETRIES',
    );
  }
  const maxRetries = Math.floor(maxRetriesRaw);

  const title = redactSecrets(
    (typeof input.title === 'string' && input.title.trim()) ||
      session?.title ||
      (typeof input.objective === 'string' && input.objective.trim()) ||
      'Timebox Session',
    knownSecrets,
  );
  const objective = redactSecrets(
    (typeof input.objective === 'string' && input.objective.trim()) || session?.objective || title,
    knownSecrets,
  );
  const nextAction = redactSecrets(
    (typeof input.next_action === 'string' && input.next_action.trim()) ||
      session?.completion_summary?.next_action ||
      `Continue "${objective}"`,
    knownSecrets,
  );

  // Resolve or create an opaque tb_res_<random> resume snapshot so Level 2 resume_link never leaks raw context/secrets.
  let resumeToken = typeof input.resume_token === 'string' ? input.resume_token.trim() : '';
  if (resumeToken) {
    if (!resumeToken.startsWith('tb_res_')) {
      throw new TimeboxError('Field "resume_token" must start with "tb_res_".', 400, 'INVALID_RESUME_TOKEN');
    }
    const existingSnapshot = await kv.get(`${RESUME_TOKEN_PREFIX}${resumeToken}`);
    if (!existingSnapshot) {
      throw new TimeboxError('Referenced resume_token not found or expired.', 404, 'RESUME_TOKEN_NOT_FOUND');
    }
  } else {
    resumeToken = generateOpaqueResumeToken();
    const resumeTtlMs = Math.max(
      DEFAULT_RESUME_TTL_HOURS * 3600 * 1000,
      deadlineMs - now.getTime() + DEFAULT_RESUME_TTL_HOURS * 3600 * 1000,
    );
    const snapshot: ResumeSnapshot = {
      objective,
      ...(session?.definition_of_done ? { definition_of_done: session.definition_of_done } : {}),
      completed: normalizeStringList(input.completed ?? session?.completion_summary?.completed).map((s) =>
        redactSecrets(s, knownSecrets),
      ),
      unfinished: normalizeStringList(input.unfinished ?? session?.completion_summary?.unfinished).map((s) =>
        redactSecrets(s, knownSecrets),
      ),
      decisions: normalizeStringList(input.decisions ?? session?.completion_summary?.decisions).map((s) =>
        redactSecrets(s, knownSecrets),
      ),
      next_action: nextAction,
      profile: session?.profile ?? 'general_sprint',
      scope_level: session?.scope_level ?? 'standard',
      ...(sessionId ? { source_session_id: sessionId } : {}),
      created_at: now.toISOString(),
      expires_at: new Date(now.getTime() + resumeTtlMs).toISOString(),
    };
    await kv.put(`${RESUME_TOKEN_PREFIX}${resumeToken}`, JSON.stringify(snapshot), {
      expirationTtl: Math.max(3600, Math.ceil(resumeTtlMs / 1000)),
    });
  }

  const prompt = buildResumePrompt({
    resumeToken,
    objective,
    nextAction,
    customPrompt: input.prompt,
  });
  const resumeLink = buildResumeLink(targetAi, {
    resumeToken,
    objective,
    nextAction,
    customPrompt: input.prompt,
  });

  const notifyChannels = normalizeNotifyChannels(env, input.notify_channels);
  const alarmId = generateId('alm');
  let dispatchId: string | undefined;

  if (deliveryMode === 'api_dispatch' && provider && resolvedModel && resolvedMaxTokens) {
    dispatchId = generateId('dsp');
    const queuedJob: DispatchJob = {
      dispatch_id: dispatchId,
      provider,
      model: resolvedModel,
      delivery_mode: 'api_dispatch',
      status: 'queued',
      auto_execute: true,
      max_tokens: resolvedMaxTokens,
      prompt_preview: redactSecrets(prompt, knownSecrets).slice(0, 160),
      ...(sessionId ? { session_id: sessionId } : {}),
      alarm_id: alarmId,
      resume_token: resumeToken,
      created_at: now.toISOString(),
    };
    await kv.put(`${DISPATCH_KEY_PREFIX}${dispatchId}`, JSON.stringify(queuedJob), {
      expirationTtl: Math.max(86400 * 7, Math.ceil((deadlineMs - now.getTime()) / 1000) + 86400 * 7),
    });
  }

  const engine: AlarmEngine = env.TIMEBOX_ALARMS ? 'durable_object' : 'kv_fallback';

  const alarm: ScheduledAlarm = {
    alarm_id: alarmId,
    event: 'timebox.session.expired',
    ...(sessionId ? { session_id: sessionId } : {}),
    title,
    deadline_at: new Date(deadlineMs).toISOString(),
    created_at: now.toISOString(),
    status: 'scheduled',
    delivery_mode: deliveryMode,
    target_ai: targetAi,
    auto_execute: deliveryMode === 'api_dispatch' ? autoExecute : false,
    notify_channels: notifyChannels,
    ...(input.channel_targets ? { channel_targets: input.channel_targets } : {}),
    resume_token: resumeToken,
    resume_link: resumeLink,
    prompt,
    ...(provider ? { provider } : {}),
    ...(resolvedModel ? { model: resolvedModel } : {}),
    ...(resolvedMaxTokens ? { max_tokens: resolvedMaxTokens } : {}),
    ...(dispatchId ? { dispatch_id: dispatchId } : {}),
    ...(dedupeId ? { dedupe_id: dedupeId, deduplicated: false } : {}),
    engine,
    attempts: 0,
    max_retries: maxRetries,
  };

  const ttlSeconds = Math.max(86400 * 7, Math.ceil((deadlineMs - now.getTime()) / 1000) + 86400 * 7);
  await kv.put(`${ALARM_KEY_PREFIX}${alarmId}`, JSON.stringify(alarm), { expirationTtl: ttlSeconds });

  if (dedupeId) {
    await kv.put(alarmDedupeKey(dedupeId, sessionId), alarmId, { expirationTtl: ttlSeconds });
  }

  if (env.TIMEBOX_ALARMS) {
    const doId = env.TIMEBOX_ALARMS.idFromName(alarmId);
    const stub = env.TIMEBOX_ALARMS.get(doId);
    const response = await stub.fetch('https://timebox-alarm.internal/schedule', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(alarm),
    });
    if (!response.ok) {
      const errText = await response.text();
      throw new TimeboxError(
        `Failed to schedule Durable Object alarm: ${redactSecrets(errText, knownSecrets)}`,
        500,
        'ALARM_SCHEDULE_FAILED',
      );
    }
  } else {
    // Graceful KV-backed fallback when TIMEBOX_ALARMS DO binding is absent (local/test mode).
    await kv.put(pendingAlarmKey(deadlineMs, alarmId), alarmId, { expirationTtl: ttlSeconds });
  }

  return alarm;
}

export interface DispatchAiMessageInput {
  provider: string;
  prompt?: string;
  resume_token?: string;
  system_prompt?: string;
  model?: string;
  max_tokens?: number;
  auto_execute?: boolean;
  dedupe_id?: string;
  session_id?: string;
  alarm_id?: string;
  dispatch_id?: string;
}

export async function handleDispatchAiMessage(
  env: Env,
  input: DispatchAiMessageInput,
  now: Date = new Date(),
  fetchImpl: FetchLike = fetch,
): Promise<DispatchJob> {
  const kv = requireKV(env);
  const knownSecrets = collectKnownSecrets(env);
  const provider = normalizeAIProvider(input.provider);

  // Strict opt-in guardrail: never invoke an AI provider API unless explicitly opted in.
  if (input.auto_execute !== true) {
    throw new TimeboxError(
      'Level 3 api_dispatch requires explicit opt-in (auto_execute: true). For safe continuation without API execution, use Level 2 resume_link.',
      403,
      'OPT_IN_REQUIRED',
    );
  }

  const dedupeId = typeof input.dedupe_id === 'string' && input.dedupe_id.trim()
    ? input.dedupe_id.trim()
    : undefined;
  if (dedupeId) {
    const existingDispatchId = await kv.get(dispatchDedupeKey(dedupeId, provider));
    if (existingDispatchId) {
      const existingRaw = await kv.get(`${DISPATCH_KEY_PREFIX}${existingDispatchId}`);
      if (existingRaw) {
        const existing = JSON.parse(existingRaw) as DispatchJob;
        return {
          ...existing,
          deduplicated: true,
        };
      }
    }
  }

  const registered = await getRegisteredProvider(env, provider);
  if (!registered || !registered.enabled || !registered.auto_execute) {
    throw new TimeboxError(
      `Provider "${provider}" is not registered and authorized for auto_execute. Call register_ai_provider(provider="${provider}", auto_execute=true) first.`,
      403,
      'PROVIDER_NOT_AUTHORIZED',
    );
  }

  if (registered.dispatches_used >= registered.max_dispatches) {
    throw new TimeboxError(
      `Provider "${provider}" has reached its max_dispatches budget cap (${registered.max_dispatches}).`,
      429,
      'DISPATCH_BUDGET_EXCEEDED',
    );
  }

  let prompt = typeof input.prompt === 'string' ? input.prompt.trim() : '';
  const resumeToken = typeof input.resume_token === 'string' ? input.resume_token.trim() : undefined;
  if (!prompt && resumeToken) {
    const ctx = await handleGetResumeContext(env, { resume_token: resumeToken }, now);
    prompt = `Objective: ${ctx.snapshot.objective}\nNext action: ${ctx.snapshot.next_action}\nCompleted: ${ctx.snapshot.completed.join('; ') || 'none'}\nUnfinished: ${ctx.snapshot.unfinished.join('; ') || 'none'}`;
  }
  if (!prompt) {
    throw new TimeboxError(
      'Provide a non-empty "prompt" or a valid "resume_token" for dispatch_ai_message.',
      400,
      'INVALID_PROMPT',
    );
  }
  if (looksLikeRawSecret(prompt)) {
    prompt = redactSecrets(prompt, knownSecrets);
  }

  const model =
    typeof input.model === 'string' && input.model.trim() ? input.model.trim() : registered.model;
  const requestedMaxTokens =
    input.max_tokens !== undefined && input.max_tokens !== null
      ? Number(input.max_tokens)
      : registered.max_tokens;
  if (!Number.isFinite(requestedMaxTokens) || requestedMaxTokens < 1) {
    throw new TimeboxError('Field "max_tokens" must be a positive integer.', 400, 'INVALID_MAX_TOKENS');
  }
  const effectiveMaxTokens = Math.min(Math.floor(requestedMaxTokens), registered.max_tokens, HARD_MAX_TOKENS_CAP);

  const dispatchId = input.dispatch_id?.trim() || generateId('dsp');

  // If executing a pre-queued dispatch job, verify it has not been cancelled.
  if (input.dispatch_id) {
    const preRaw = await kv.get(`${DISPATCH_KEY_PREFIX}${dispatchId}`);
    if (preRaw) {
      const preJob = JSON.parse(preRaw) as DispatchJob;
      if (preJob.status === 'cancelled') {
        return preJob;
      }
    }
  }

  const startedAt = now.toISOString();
  const runningJob: DispatchJob = {
    dispatch_id: dispatchId,
    provider,
    model,
    delivery_mode: 'api_dispatch',
    status: 'running',
    auto_execute: true,
    max_tokens: effectiveMaxTokens,
    prompt_preview: redactSecrets(prompt, knownSecrets).slice(0, 160),
    ...(input.session_id ? { session_id: input.session_id } : {}),
    ...(input.alarm_id ? { alarm_id: input.alarm_id } : {}),
    ...(resumeToken ? { resume_token: resumeToken } : {}),
    ...(dedupeId ? { dedupe_id: dedupeId, deduplicated: false } : {}),
    created_at: startedAt,
    started_at: startedAt,
  };

  await kv.put(`${DISPATCH_KEY_PREFIX}${dispatchId}`, JSON.stringify(runningJob), {
    expirationTtl: 86400 * 7,
  });

  if (dedupeId) {
    await kv.put(dispatchDedupeKey(dedupeId, provider), dispatchId, {
      expirationTtl: 86400 * 7,
    });
  }

  // Increment usage count prior to external call to enforce budget strictly.
  const updatedProvider: RegisteredAIProvider = {
    ...registered,
    dispatches_used: registered.dispatches_used + 1,
    updated_at: startedAt,
  };
  await kv.put(`${PROVIDER_KEY_PREFIX}${provider}`, JSON.stringify(updatedProvider), {
    expirationTtl: 86400 * 30,
  });

  try {
    const providerResult = await executeProviderDispatch(
      env,
      {
        provider,
        model,
        prompt,
        systemPrompt: input.system_prompt,
        maxTokens: effectiveMaxTokens,
        keyRef: registered.key_ref,
      },
      fetchImpl,
    );

    const completedJob: DispatchJob = {
      ...runningJob,
      status: 'completed',
      completed_at: new Date().toISOString(),
      result_summary: providerResult.summary,
      ...(providerResult.providerResponseId
        ? { provider_response_id: providerResult.providerResponseId }
        : {}),
    };
    await kv.put(`${DISPATCH_KEY_PREFIX}${dispatchId}`, JSON.stringify(completedJob), {
      expirationTtl: 86400 * 7,
    });
    return completedJob;
  } catch (err) {
    const errorMsg = redactSecrets(err instanceof Error ? err.message : String(err), knownSecrets);
    const failedJob: DispatchJob = {
      ...runningJob,
      status: 'failed',
      completed_at: new Date().toISOString(),
      error: errorMsg,
    };
    await kv.put(`${DISPATCH_KEY_PREFIX}${dispatchId}`, JSON.stringify(failedJob), {
      expirationTtl: 86400 * 7,
    });
    return failedJob;
  }
}

export interface GetDispatchStatusInput {
  dispatch_id: string;
}

export async function handleGetDispatchStatus(
  env: Env,
  input: GetDispatchStatusInput,
): Promise<DispatchJob> {
  const kv = requireKV(env);
  const dispatchId = typeof input.dispatch_id === 'string' ? input.dispatch_id.trim() : '';
  if (!dispatchId) {
    throw new TimeboxError('Field "dispatch_id" is required.', 400, 'INVALID_DISPATCH_ID');
  }

  const raw = await kv.get(`${DISPATCH_KEY_PREFIX}${dispatchId}`);
  if (!raw) {
    throw new TimeboxError(`Dispatch job "${dispatchId}" not found.`, 404, 'DISPATCH_NOT_FOUND');
  }
  return JSON.parse(raw) as DispatchJob;
}

export interface CancelDispatchInput {
  dispatch_id?: string;
  alarm_id?: string;
}

export interface CancelDispatchResult {
  cancelled: boolean;
  status: 'cancelled' | 'completed' | 'failed';
  dispatch?: DispatchJob;
  alarm?: ScheduledAlarm;
}

export async function handleCancelDispatch(
  env: Env,
  input: CancelDispatchInput,
  now: Date = new Date(),
): Promise<CancelDispatchResult> {
  const kv = requireKV(env);
  const dispatchId = typeof input.dispatch_id === 'string' ? input.dispatch_id.trim() : '';
  const alarmIdInput = typeof input.alarm_id === 'string' ? input.alarm_id.trim() : '';

  if (!dispatchId && !alarmIdInput) {
    throw new TimeboxError(
      'Provide either "dispatch_id" or "alarm_id" to cancel.',
      400,
      'INVALID_CANCEL_TARGET',
    );
  }

  let dispatchJob: DispatchJob | undefined;
  let linkedAlarmId = alarmIdInput;

  if (dispatchId) {
    const raw = await kv.get(`${DISPATCH_KEY_PREFIX}${dispatchId}`);
    if (raw) {
      dispatchJob = JSON.parse(raw) as DispatchJob;
      if (!linkedAlarmId && dispatchJob.alarm_id) {
        linkedAlarmId = dispatchJob.alarm_id;
      }
    } else if (!alarmIdInput) {
      // Allow passing an alarm_id in dispatch_id path param if it matches an alarm record.
      const maybeAlarm = await kv.get(`${ALARM_KEY_PREFIX}${dispatchId}`);
      if (maybeAlarm) {
        linkedAlarmId = dispatchId;
      } else {
        throw new TimeboxError(`Dispatch job "${dispatchId}" not found.`, 404, 'DISPATCH_NOT_FOUND');
      }
    }
  }

  let alarmRecord: ScheduledAlarm | undefined;
  if (linkedAlarmId) {
    const alarmRaw = await kv.get(`${ALARM_KEY_PREFIX}${linkedAlarmId}`);
    if (alarmRaw) {
      alarmRecord = JSON.parse(alarmRaw) as ScheduledAlarm;
      if (!dispatchJob && alarmRecord.dispatch_id) {
        const linkedDispatchRaw = await kv.get(`${DISPATCH_KEY_PREFIX}${alarmRecord.dispatch_id}`);
        if (linkedDispatchRaw) {
          dispatchJob = JSON.parse(linkedDispatchRaw) as DispatchJob;
        }
      }
    } else if (!dispatchJob) {
      throw new TimeboxError(`Alarm "${linkedAlarmId}" not found.`, 404, 'ALARM_NOT_FOUND');
    }
  }

  const nowIso = now.toISOString();

  if (dispatchJob && (dispatchJob.status === 'queued' || dispatchJob.status === 'running')) {
    dispatchJob = {
      ...dispatchJob,
      status: 'cancelled',
      cancelled_at: dispatchJob.cancelled_at ?? nowIso,
    };
    await kv.put(`${DISPATCH_KEY_PREFIX}${dispatchJob.dispatch_id}`, JSON.stringify(dispatchJob), {
      expirationTtl: 86400 * 7,
    });
  }

  if (alarmRecord && (alarmRecord.status === 'scheduled' || alarmRecord.status === 'firing')) {
    const deadlineMs = Date.parse(alarmRecord.deadline_at);
    if (!Number.isNaN(deadlineMs)) {
      await kv.delete(pendingAlarmKey(deadlineMs, alarmRecord.alarm_id));
    }
    if (alarmRecord.next_retry_at) {
      const retryMs = Date.parse(alarmRecord.next_retry_at);
      if (!Number.isNaN(retryMs)) {
        await kv.delete(pendingAlarmKey(retryMs, alarmRecord.alarm_id));
      }
    }
    if (alarmRecord.dedupe_id) {
      await kv.delete(alarmDedupeKey(alarmRecord.dedupe_id, alarmRecord.session_id));
    }

    if (env.TIMEBOX_ALARMS) {
      const doId = env.TIMEBOX_ALARMS.idFromName(alarmRecord.alarm_id);
      const stub = env.TIMEBOX_ALARMS.get(doId);
      await stub.fetch('https://timebox-alarm.internal/cancel', { method: 'POST' });
    }

    alarmRecord = {
      ...alarmRecord,
      status: 'cancelled',
      cancelled_at: alarmRecord.cancelled_at ?? nowIso,
    };
    await kv.put(`${ALARM_KEY_PREFIX}${alarmRecord.alarm_id}`, JSON.stringify(alarmRecord), {
      expirationTtl: 86400 * 7,
    });
  }

  const finalStatus: 'cancelled' | 'completed' | 'failed' =
    dispatchJob?.status === 'completed'
      ? 'completed'
      : dispatchJob?.status === 'failed'
        ? 'failed'
        : 'cancelled';

  return {
    cancelled: finalStatus === 'cancelled',
    status: finalStatus,
    ...(dispatchJob ? { dispatch: dispatchJob } : {}),
    ...(alarmRecord ? { alarm: alarmRecord } : {}),
  };
}

export interface FireAlarmOutcome {
  alarm: ScheduledAlarm;
  shouldRetry: boolean;
  retryAtMs?: number;
  dispatch?: DispatchJob;
}

/**
 * Executes an expired alarm record (`timebox.session.expired`):
 * - Checks cancellation state before doing any work.
 * - Delivers configured notifications (Telegram, ntfy, Discord, webhook) with Level 2 resume_link.
 * - Triggers Level 3 api_dispatch ONLY if delivery_mode === 'api_dispatch', auto_execute === true,
 *   and the provider is still explicitly authorized.
 * - Computes bounded backoff retry if a transient notification or dispatch failure occurs.
 */
export async function fireAlarmRecord(
  env: Env,
  alarm: ScheduledAlarm,
  now: Date = new Date(),
  fetchImpl: FetchLike = fetch,
): Promise<FireAlarmOutcome> {
  const kv = env.TIMEBOX_KV;
  const knownSecrets = collectKnownSecrets(env);

  // Check authoritative KV status first in case cancel_dispatch ran before alarm() executed.
  let currentAlarm = alarm;
  if (kv) {
    const latestRaw = await kv.get(`${ALARM_KEY_PREFIX}${alarm.alarm_id}`);
    if (latestRaw) {
      currentAlarm = JSON.parse(latestRaw) as ScheduledAlarm;
    }
  }

  if (currentAlarm.status === 'cancelled' || currentAlarm.status === 'fired') {
    return { alarm: currentAlarm, shouldRetry: false };
  }

  const attempt = (currentAlarm.attempts ?? 0) + 1;
  const notificationResults: AlarmNotificationResult[] = [];
  let transientFailureMessage: string | undefined;

  // 1. Deliver configured notifications with Level 2 resume_link.
  for (const channel of currentAlarm.notify_channels) {
    try {
      await deliverAlarmNotification(env, currentAlarm, channel, fetchImpl);
      notificationResults.push({ channel, delivered: true });
    } catch (err) {
      const msg = redactSecrets(err instanceof Error ? err.message : String(err), knownSecrets);
      notificationResults.push({ channel, delivered: false, error: msg });
      transientFailureMessage = transientFailureMessage ? `${transientFailureMessage}; ${msg}` : msg;
    }
  }

  // 2. Strict opt-in check for Level 3 api_dispatch:
  //    Notifications NEVER silently trigger AI API calls!
  let dispatchOutcome: DispatchJob | undefined;
  if (currentAlarm.delivery_mode === 'api_dispatch') {
    if (currentAlarm.auto_execute !== true) {
      transientFailureMessage = 'Blocked api_dispatch: auto_execute opt-in is false.';
    } else if (currentAlarm.provider) {
      // Check if linked dispatch was cancelled.
      let isCancelled = false;
      if (kv && currentAlarm.dispatch_id) {
        const jobRaw = await kv.get(`${DISPATCH_KEY_PREFIX}${currentAlarm.dispatch_id}`);
        if (jobRaw) {
          const job = JSON.parse(jobRaw) as DispatchJob;
          if (job.status === 'cancelled') {
            isCancelled = true;
            dispatchOutcome = job;
          }
        }
      }

      if (!isCancelled) {
        try {
          dispatchOutcome = await handleDispatchAiMessage(
            env,
            {
              provider: currentAlarm.provider,
              prompt: currentAlarm.prompt,
              resume_token: currentAlarm.resume_token,
              model: currentAlarm.model,
              max_tokens: currentAlarm.max_tokens,
              auto_execute: true,
              session_id: currentAlarm.session_id,
              alarm_id: currentAlarm.alarm_id,
              dispatch_id: currentAlarm.dispatch_id,
            },
            now,
            fetchImpl,
          );
          if (dispatchOutcome.status === 'failed') {
            transientFailureMessage = dispatchOutcome.error ?? 'Provider dispatch failed.';
          }
        } catch (err) {
          const msg = redactSecrets(err instanceof Error ? err.message : String(err), knownSecrets);
          transientFailureMessage = transientFailureMessage ? `${transientFailureMessage}; ${msg}` : msg;
        }
      }
    }
  }

  const allNotificationsFailed =
    currentAlarm.notify_channels.length > 0 && notificationResults.every((r) => !r.delivered);
  const dispatchFailed = dispatchOutcome?.status === 'failed';
  const hasFailure = Boolean(transientFailureMessage && (allNotificationsFailed || dispatchFailed));

  if (hasFailure && attempt <= currentAlarm.max_retries) {
    const backoffMs = computeRetryBackoffMs(attempt);
    const retryAtMs = now.getTime() + backoffMs;
    const retryingAlarm: ScheduledAlarm = {
      ...currentAlarm,
      status: 'scheduled',
      attempts: attempt,
      next_retry_at: new Date(retryAtMs).toISOString(),
      last_error: transientFailureMessage,
      notification_results: notificationResults,
    };
    if (kv) {
      await kv.put(`${ALARM_KEY_PREFIX}${retryingAlarm.alarm_id}`, JSON.stringify(retryingAlarm), {
        expirationTtl: 86400 * 7,
      });
    }
    return {
      alarm: retryingAlarm,
      shouldRetry: true,
      retryAtMs,
      ...(dispatchOutcome ? { dispatch: dispatchOutcome } : {}),
    };
  }

  const finalAlarm: ScheduledAlarm = {
    ...currentAlarm,
    status: hasFailure ? 'failed' : 'fired',
    attempts: attempt,
    fired_at: now.toISOString(),
    notification_results: notificationResults,
    ...(transientFailureMessage ? { last_error: transientFailureMessage } : {}),
  };
  delete finalAlarm.next_retry_at;

  if (kv) {
    await kv.put(`${ALARM_KEY_PREFIX}${finalAlarm.alarm_id}`, JSON.stringify(finalAlarm), {
      expirationTtl: 86400 * 7,
    });
  }

  return {
    alarm: finalAlarm,
    shouldRetry: false,
    ...(dispatchOutcome ? { dispatch: dispatchOutcome } : {}),
  };
}

/**
 * KV-backed fallback processor for alarms scheduled without a Durable Object binding.
 */
export async function processDueAlarms(
  env: Env,
  now: Date = new Date(),
  fetchImpl: FetchLike = fetch,
): Promise<AlarmDeliverySummary> {
  const summary: AlarmDeliverySummary = {
    checked: 0,
    due: 0,
    fired: 0,
    retried: 0,
    failed: 0,
  };

  if (!env.TIMEBOX_KV) {
    return summary;
  }

  const nowMs = now.getTime();
  let cursor: string | undefined;

  do {
    const listed = await env.TIMEBOX_KV.list({
      prefix: PENDING_ALARM_PREFIX,
      cursor,
    });

    for (const key of listed.keys) {
      summary.checked += 1;

      const suffix = key.name.slice(PENDING_ALARM_PREFIX.length);
      const separatorIdx = suffix.indexOf(':');
      if (separatorIdx === -1) {
        await env.TIMEBOX_KV.delete(key.name);
        continue;
      }

      const triggerMs = Number(suffix.slice(0, separatorIdx));
      const alarmId = suffix.slice(separatorIdx + 1);

      if (Number.isFinite(triggerMs) && triggerMs > nowMs) {
        return summary;
      }

      const raw = await env.TIMEBOX_KV.get(`${ALARM_KEY_PREFIX}${alarmId}`);
      if (!raw) {
        await env.TIMEBOX_KV.delete(key.name);
        continue;
      }

      const alarm = JSON.parse(raw) as ScheduledAlarm;
      if (alarm.status !== 'scheduled') {
        await env.TIMEBOX_KV.delete(key.name);
        continue;
      }

      summary.due += 1;
      await env.TIMEBOX_KV.delete(key.name);

      const outcome = await fireAlarmRecord(env, alarm, now, fetchImpl);
      if (outcome.shouldRetry && outcome.retryAtMs) {
        await env.TIMEBOX_KV.put(pendingAlarmKey(outcome.retryAtMs, alarm.alarm_id), alarm.alarm_id, {
          expirationTtl: 86400 * 7,
        });
        summary.retried += 1;
      } else if (outcome.alarm.status === 'fired') {
        summary.fired += 1;
      } else {
        summary.failed += 1;
      }
    }

    cursor = listed.list_complete ? undefined : listed.cursor;
  } while (cursor);

  return summary;
}
