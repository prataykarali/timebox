import crypto from 'node:crypto';
import { buildResumeLink, buildResumePrompt, normalizeAIClient } from './deeplink.js';
import {
  DEFAULT_MAX_TOKENS,
  FetchLike,
  HARD_MAX_TOKENS_CAP,
  executeLocalProviderDispatch,
} from './dispatch.js';
import {
  DEFAULT_PROVIDER_MODELS,
  collectLocalKnownSecrets,
  looksLikeRawSecret,
  redactSecrets,
  resolveLocalProviderApiKey,
  validateKeyRef,
} from './security.js';
import { StateStore } from './store.js';
import {
  AIClient,
  AIProvider,
  DeliveryMode,
  DispatchJob,
  RegisteredAIProvider,
  ResumeContextResult,
  ResumeSnapshot,
  ScheduledAlarm,
  TimeboxError,
  TimeboxSession,
} from './types.js';

export const DEFAULT_ALARM_MAX_RETRIES = 3;
export const MAX_ALARM_RETRIES = 5;
export const DEFAULT_PROVIDER_MAX_DISPATCHES = 10;
export const MAX_PROVIDER_MAX_DISPATCHES = 100;
const DEFAULT_RESUME_TTL_HOURS = 24;

const VALID_PROVIDERS = new Set<string>(['openai', 'claude', 'gemini']);
const VALID_DELIVERY_MODES = new Set<string>(['resume_link', 'api_dispatch']);

function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
}

function generateOpaqueResumeToken(): string {
  return `tb_res_${crypto.randomBytes(24).toString('base64url')}`;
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

function mapTargetAiToProvider(targetAi: AIClient): AIProvider {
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

export interface LocalRelayRuntimeOptions {
  envMap?: Record<string, string | undefined>;
  fetchImpl?: FetchLike;
  defaultAIClient?: string;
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

export function handleRegisterAiProvider(
  store: StateStore,
  input: RegisterAiProviderInput,
  now: Date = new Date(),
  options: LocalRelayRuntimeOptions = {},
): RegisteredAIProvider {
  if (input.api_key !== undefined && input.api_key !== null && String(input.api_key).trim() !== '') {
    throw new TimeboxError(
      'Raw "api_key" values are forbidden in API payloads. Configure provider secrets via environment variables (e.g. OPENAI_API_KEY) and pass only "key_ref".',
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

  const existing = store.getProvider(provider);
  const nowIso = now.toISOString();
  const envMap = options.envMap ?? process.env;

  const record: RegisteredAIProvider = {
    provider,
    enabled: input.enabled !== false,
    auto_execute: input.auto_execute === true,
    model,
    max_tokens: Math.floor(maxTokens),
    max_dispatches: Math.floor(maxDispatches),
    dispatches_used: existing?.dispatches_used ?? 0,
    key_ref: keyRef,
    has_server_key: Boolean(resolveLocalProviderApiKey(provider, keyRef, envMap)),
    registered_at: existing?.registered_at ?? nowIso,
    updated_at: nowIso,
  };

  store.putProvider(record);
  return record;
}

export interface GetResumeContextInput {
  resume_token: string;
}

export function handleGetResumeContext(
  store: StateStore,
  input: GetResumeContextInput,
  now: Date = new Date(),
  options: LocalRelayRuntimeOptions = {},
): ResumeContextResult {
  const resumeToken = typeof input.resume_token === 'string' ? input.resume_token.trim() : '';
  if (!resumeToken || !resumeToken.startsWith('tb_res_') || resumeToken.length < 16) {
    throw new TimeboxError(
      'Field "resume_token" must be a valid opaque tb_res_<random> token.',
      400,
      'INVALID_RESUME_TOKEN',
    );
  }

  const snapshot = store.getResumeSnapshot(resumeToken);
  if (!snapshot) {
    throw new TimeboxError(
      'Resume token not found or already expired.',
      404,
      'RESUME_TOKEN_NOT_FOUND',
      'expired',
    );
  }

  const expiresMs = Date.parse(snapshot.expires_at);
  if (!Number.isNaN(expiresMs) && expiresMs <= now.getTime()) {
    store.deleteResumeSnapshot(resumeToken);
    throw new TimeboxError(
      'Resume token has expired.',
      410,
      'RESUME_TOKEN_EXPIRED',
      'expired',
    );
  }

  const knownSecrets = collectLocalKnownSecrets(options.envMap ?? process.env);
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

export function handleScheduleAlarm(
  store: StateStore,
  input: ScheduleAlarmInput,
  now: Date = new Date(),
  options: LocalRelayRuntimeOptions = {},
): ScheduledAlarm {
  const knownSecrets = collectLocalKnownSecrets(options.envMap ?? process.env);
  const sessionId = typeof input.session_id === 'string' && input.session_id.trim()
    ? input.session_id.trim()
    : undefined;
  const dedupeId = typeof input.dedupe_id === 'string' && input.dedupe_id.trim()
    ? input.dedupe_id.trim()
    : undefined;

  if (dedupeId) {
    const existing = store.listAlarms().find(
      (a) =>
        a.dedupe_id === dedupeId &&
        (a.session_id ?? 'default') === (sessionId ?? 'default') &&
        (a.status === 'scheduled' || a.status === 'firing'),
    );
    if (existing) {
      return {
        ...existing,
        deduplicated: true,
      };
    }
  }

  const session: TimeboxSession | undefined = sessionId ? store.getSession(sessionId) : undefined;

  let deadlineMs: number;
  if (input.deadline_at) {
    const parsed = Date.parse(input.deadline_at);
    if (Number.isNaN(parsed)) {
      throw new TimeboxError('Field "deadline_at" must be a valid ISO-8601 timestamp.', 400, 'INVALID_DEADLINE_AT');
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

  const defaultClient = normalizeAIClient(options.defaultAIClient || process.env.DEFAULT_AI_CLIENT, 'chatgpt');
  const targetAi = normalizeAIClient(input.target_ai, defaultClient);
  const deliveryMode = normalizeDeliveryMode(input.delivery_mode);
  const autoExecute = input.auto_execute === true;

  let provider: AIProvider | undefined;
  let resolvedModel: string | undefined;
  let resolvedMaxTokens: number | undefined;

  if (deliveryMode === 'api_dispatch') {
    if (!autoExecute) {
      throw new TimeboxError(
        'delivery_mode "api_dispatch" requires explicit opt-in with auto_execute: true.',
        403,
        'OPT_IN_REQUIRED',
      );
    }
    provider = input.provider ? normalizeAIProvider(input.provider) : mapTargetAiToProvider(targetAi);
    const registered = store.getProvider(provider);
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

  let resumeToken = typeof input.resume_token === 'string' ? input.resume_token.trim() : '';
  if (resumeToken) {
    if (!resumeToken.startsWith('tb_res_')) {
      throw new TimeboxError('Field "resume_token" must start with "tb_res_".', 400, 'INVALID_RESUME_TOKEN');
    }
    if (!store.getResumeSnapshot(resumeToken)) {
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
    store.putResumeSnapshot(resumeToken, snapshot);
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
    store.putDispatch(queuedJob);
  }

  const notifyChannels =
    Array.isArray(input.notify_channels) && input.notify_channels.length > 0
      ? input.notify_channels.map((c) => String(c).trim().toLowerCase()).filter(Boolean)
      : ['desktop'];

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
    resume_token: resumeToken,
    resume_link: resumeLink,
    prompt,
    ...(provider ? { provider } : {}),
    ...(resolvedModel ? { model: resolvedModel } : {}),
    ...(resolvedMaxTokens ? { max_tokens: resolvedMaxTokens } : {}),
    ...(dispatchId ? { dispatch_id: dispatchId } : {}),
    ...(dedupeId ? { dedupe_id: dedupeId, deduplicated: false } : {}),
    engine: 'local_scheduler',
    attempts: 0,
    max_retries: Math.floor(maxRetriesRaw),
  };

  store.putAlarm(alarm);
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
  store: StateStore,
  input: DispatchAiMessageInput,
  now: Date = new Date(),
  options: LocalRelayRuntimeOptions = {},
): Promise<DispatchJob> {
  const envMap = options.envMap ?? process.env;
  const knownSecrets = collectLocalKnownSecrets(envMap);
  const provider = normalizeAIProvider(input.provider);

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
    const existing = store.listDispatches().find(
      (d) => d.dedupe_id === dedupeId && d.provider === provider,
    );
    if (existing) {
      return {
        ...existing,
        deduplicated: true,
      };
    }
  }

  const registered = store.getProvider(provider);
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
    const ctx = handleGetResumeContext(store, { resume_token: resumeToken }, now, options);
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
  if (input.dispatch_id) {
    const preJob = store.getDispatch(dispatchId);
    if (preJob?.status === 'cancelled') {
      return preJob;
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
  store.putDispatch(runningJob);

  store.putProvider({
    ...registered,
    dispatches_used: registered.dispatches_used + 1,
    updated_at: startedAt,
  });

  try {
    const providerResult = await executeLocalProviderDispatch(
      {
        provider,
        model,
        prompt,
        systemPrompt: input.system_prompt,
        maxTokens: effectiveMaxTokens,
        keyRef: registered.key_ref,
      },
      envMap,
      options.fetchImpl ?? fetch,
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
    store.putDispatch(completedJob);
    return completedJob;
  } catch (err) {
    const errorMsg = redactSecrets(err instanceof Error ? err.message : String(err), knownSecrets);
    const failedJob: DispatchJob = {
      ...runningJob,
      status: 'failed',
      completed_at: new Date().toISOString(),
      error: errorMsg,
    };
    store.putDispatch(failedJob);
    return failedJob;
  }
}

export interface GetDispatchStatusInput {
  dispatch_id: string;
}

export function handleGetDispatchStatus(
  store: StateStore,
  input: GetDispatchStatusInput,
): DispatchJob {
  const dispatchId = typeof input.dispatch_id === 'string' ? input.dispatch_id.trim() : '';
  if (!dispatchId) {
    throw new TimeboxError('Field "dispatch_id" is required.', 400, 'INVALID_DISPATCH_ID');
  }
  const job = store.getDispatch(dispatchId);
  if (!job) {
    throw new TimeboxError(`Dispatch job "${dispatchId}" not found.`, 404, 'DISPATCH_NOT_FOUND');
  }
  return job;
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

export function handleCancelDispatch(
  store: StateStore,
  input: CancelDispatchInput,
  now: Date = new Date(),
): CancelDispatchResult {
  const dispatchId = typeof input.dispatch_id === 'string' ? input.dispatch_id.trim() : '';
  const alarmIdInput = typeof input.alarm_id === 'string' ? input.alarm_id.trim() : '';

  if (!dispatchId && !alarmIdInput) {
    throw new TimeboxError('Provide either "dispatch_id" or "alarm_id" to cancel.', 400, 'INVALID_CANCEL_TARGET');
  }

  let dispatchJob = dispatchId ? store.getDispatch(dispatchId) : undefined;
  let linkedAlarmId = alarmIdInput || dispatchJob?.alarm_id || '';

  if (dispatchId && !dispatchJob && !alarmIdInput) {
    const maybeAlarm = store.getAlarm(dispatchId);
    if (maybeAlarm) {
      linkedAlarmId = dispatchId;
    } else {
      throw new TimeboxError(`Dispatch job "${dispatchId}" not found.`, 404, 'DISPATCH_NOT_FOUND');
    }
  }

  let alarmRecord = linkedAlarmId ? store.getAlarm(linkedAlarmId) : undefined;
  if (alarmRecord && !dispatchJob && alarmRecord.dispatch_id) {
    dispatchJob = store.getDispatch(alarmRecord.dispatch_id);
  }

  if (!dispatchJob && !alarmRecord) {
    throw new TimeboxError(`Alarm "${linkedAlarmId}" not found.`, 404, 'ALARM_NOT_FOUND');
  }

  const nowIso = now.toISOString();

  if (dispatchJob && (dispatchJob.status === 'queued' || dispatchJob.status === 'running')) {
    dispatchJob = {
      ...dispatchJob,
      status: 'cancelled',
      cancelled_at: dispatchJob.cancelled_at ?? nowIso,
    };
    store.putDispatch(dispatchJob);
  }

  if (alarmRecord && (alarmRecord.status === 'scheduled' || alarmRecord.status === 'firing')) {
    alarmRecord = {
      ...alarmRecord,
      status: 'cancelled',
      cancelled_at: alarmRecord.cancelled_at ?? nowIso,
    };
    store.putAlarm(alarmRecord);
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
