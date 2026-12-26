import { buildCheckinPrompt, buildDeepLink, normalizeAIClient } from './deeplink.js';
import {
  CancelDispatchInput,
  DispatchAiMessageInput,
  GetDispatchStatusInput,
  GetResumeContextInput,
  RegisterAiProviderInput,
  ScheduleAlarmInput,
  handleCancelDispatch,
  handleDispatchAiMessage,
  handleGetDispatchStatus,
  handleGetResumeContext,
  handleRegisterAiProvider,
  handleScheduleAlarm,
} from './relay.js';
import { computePacingPhase, getTime } from './time.js';
import {
  AIClient,
  CompletionSummary,
  CreateResumeSnapshotResult,
  Env,
  FinishTimeboxResult,
  HONEST_COMPLETION_DEFINITIONS,
  HONEST_COMPLETION_STATES,
  HonestCompletionState,
  INTERRUPTION_ACTIONS,
  InterruptionAction,
  NotificationChannel,
  ResumeSnapshot,
  ResumeTimeboxResult,
  SCOPE_LADDER_TIERS,
  ScheduledCheckin,
  ScopeLadderTier,
  TASK_PROFILES,
  TaskProfile,
  TimeResult,
  TimeboxError,
  TimeboxSession,
  TimeboxStatus,
  computeRuntimeState,
  formatRemainingShort,
  formatTimeboxHeader,
  isHonestCompletionState,
  isInterruptionAction,
  isScopeLadderTier,
  isTaskProfile,
  toCanonicalPhase,
} from './types.js';

export const SESSION_KEY_PREFIX = 'session:';
export const CHECKIN_KEY_PREFIX = 'checkin:record:';
export const PENDING_CHECKIN_PREFIX = 'checkin:pending:';
export const CHECKIN_DEDUPE_PREFIX = 'checkin:dedupe:';
export const RESUME_TOKEN_PREFIX = 'resume:';

export const DEFAULT_RESUME_TTL_HOURS = 24;
export const MAX_RESUME_TTL_HOURS = 168;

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

/**
 * Generates a cryptographically random, URL-safe opaque resume token.
 * Never encodes user or conversation data inside the token string.
 */
export function generateResumeToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  const base64Url = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `tb_res_${base64Url}`;
}

export function pendingCheckinKey(triggerMs: number, checkinId: string): string {
  const paddedMs = String(Math.max(0, Math.floor(triggerMs))).padStart(16, '0');
  return `${PENDING_CHECKIN_PREFIX}${paddedMs}:${checkinId}`;
}

export function dedupeCheckinKey(dedupeId: string, sessionId?: string): string {
  const scope = sessionId?.trim() || 'default';
  return `${CHECKIN_DEDUPE_PREFIX}${scope}:${dedupeId.trim()}`;
}

function parseScopeLevel(value: unknown, defaultValue: ScopeLadderTier = 'standard'): ScopeLadderTier {
  if (value === undefined || value === null || value === '') {
    return defaultValue;
  }
  if (typeof value !== 'string') {
    throw new TimeboxError(
      `Invalid "scope_level". Must be one of: ${SCOPE_LADDER_TIERS.join(', ')}.`,
      400,
      'INVALID_SCOPE_LEVEL',
    );
  }
  const normalized = value.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (!isScopeLadderTier(normalized)) {
    throw new TimeboxError(
      `Invalid "scope_level" "${value}". Must be one of: ${SCOPE_LADDER_TIERS.join(', ')}.`,
      400,
      'INVALID_SCOPE_LEVEL',
    );
  }
  return normalized;
}

function parseTaskProfile(value: unknown, defaultValue: TaskProfile = 'general_sprint'): TaskProfile {
  if (value === undefined || value === null || value === '') {
    return defaultValue;
  }
  if (typeof value !== 'string') {
    throw new TimeboxError(
      `Invalid "profile". Must be one of: ${TASK_PROFILES.join(', ')}.`,
      400,
      'INVALID_PROFILE',
    );
  }
  const normalized = value.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (!isTaskProfile(normalized)) {
    throw new TimeboxError(
      `Invalid "profile" "${value}". Must be one of: ${TASK_PROFILES.join(', ')}.`,
      400,
      'INVALID_PROFILE',
    );
  }
  return normalized;
}

function parseHonestCompletion(value: unknown): HonestCompletionState {
  if (typeof value !== 'string' || !value.trim()) {
    throw new TimeboxError(
      `Field "honest_completion" is required and must be one of: ${HONEST_COMPLETION_STATES.join(', ')}.`,
      400,
      'INVALID_COMPLETION_STATE',
    );
  }
  const normalized = value.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (!isHonestCompletionState(normalized)) {
    throw new TimeboxError(
      `Invalid "honest_completion" "${value}". Must be one of: ${HONEST_COMPLETION_STATES.join(', ')}.`,
      400,
      'INVALID_COMPLETION_STATE',
    );
  }
  return normalized;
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

function parseResumeTtlHours(value: unknown): number {
  if (value === undefined || value === null) {
    return DEFAULT_RESUME_TTL_HOURS;
  }
  const hours = Number(value);
  if (!Number.isFinite(hours) || hours <= 0 || hours > MAX_RESUME_TTL_HOURS) {
    throw new TimeboxError(
      `Field "ttl_hours" must be a positive number up to ${MAX_RESUME_TTL_HOURS} (7 days).`,
      400,
      'INVALID_TTL',
    );
  }
  return hours;
}

function buildTimeboxStatus(
  session: TimeboxSession,
  timezone: string,
  now: Date,
): TimeboxStatus {
  const startedMs = Date.parse(session.started_at);
  const endsMs = Date.parse(session.ends_at);
  const totalPausedMs = Math.max(0, session.total_paused_ms ?? 0);
  const durationMs = Math.max(1, Math.round(session.duration_minutes * 60 * 1000));
  const paused = Boolean(session.paused && !session.finished);
  const finished = Boolean(session.finished);

  const effectiveNowMs =
    paused && session.paused_at && !Number.isNaN(Date.parse(session.paused_at))
      ? Date.parse(session.paused_at)
      : finished && session.finished_at && !Number.isNaN(Date.parse(session.finished_at))
        ? Date.parse(session.finished_at)
        : now.getTime();

  const elapsedMs = Math.max(0, effectiveNowMs - startedMs - totalPausedMs);
  const remainingMs = finished ? 0 : Math.max(0, endsMs - effectiveNowMs);
  const overtimeMs = finished ? 0 : Math.max(0, effectiveNowMs - endsMs);

  const timeInfo = getTime(timezone, now);
  const pacing = computePacingPhase(elapsedMs, durationMs);
  const remainingSeconds = finished ? 0 : Math.ceil(remainingMs / 1000);
  const runtimeState = computeRuntimeState({
    isOvertime: pacing.is_overtime,
    finished,
  });

  const statusHeader = finished
    ? formatTimeboxHeader({ ...pacing, is_overtime: true })
    : paused
      ? formatTimeboxHeader(pacing, `${formatRemainingShort(remainingSeconds)} (PAUSED)`)
      : formatTimeboxHeader(pacing, formatRemainingShort(remainingSeconds));

  const nowIso = now.toISOString();

  return {
    ...session,
    objective: session.objective ?? session.title,
    scope_level: session.scope_level ?? 'standard',
    profile: session.profile ?? 'general_sprint',
    now: nowIso,
    server_now: nowIso,
    local_now: timeInfo.local_datetime,
    elapsed_seconds: Math.floor(elapsedMs / 1000),
    remaining_seconds: remainingSeconds,
    overtime_seconds: Math.floor(overtimeMs / 1000),
    ...pacing,
    elapsed_percent: pacing.percent_elapsed,
    canonical_phase: toCanonicalPhase(pacing.phase),
    paused,
    finished,
    runtime_state: runtimeState,
    connection_state: runtimeState,
    status_header: statusHeader,
  };
}

export function resolveChannel(env: Env, requested?: string): NotificationChannel {
  if (requested) {
    const normalized = requested.trim().toLowerCase();
    if (!VALID_CHANNELS.has(normalized)) {
      throw new TimeboxError(
        `Invalid channel "${requested}". Must be one of: telegram, discord, ntfy, webhook.`,
        400,
        'INVALID_CHANNEL',
      );
    }
    return normalized as NotificationChannel;
  }

  if (env.TELEGRAM_BOT_TOKEN) return 'telegram';
  if (env.DISCORD_WEBHOOK_URL) return 'discord';
  if (env.NTFY_URL) return 'ntfy';
  return 'webhook';
}

export interface GetTimeInput {
  timezone?: string;
}

export function handleGetTime(env: Env, input: GetTimeInput = {}, now: Date = new Date()): TimeResult {
  const tz = input.timezone || env.DEFAULT_TIMEZONE || 'UTC';
  return getTime(tz, now);
}

export interface StartTimeboxInput {
  title: string;
  duration_minutes: number;
  goal?: string;
  objective?: string;
  definition_of_done?: string;
  scope_level?: string;
  profile?: string;
  timezone?: string;
}

export async function handleStartTimebox(
  env: Env,
  input: StartTimeboxInput,
  now: Date = new Date(),
): Promise<TimeboxStatus> {
  const kv = requireKV(env);

  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (!title) {
    throw new TimeboxError('Field "title" is required and must be a non-empty string.', 400, 'INVALID_TITLE');
  }

  const durationMinutes = Number(input.duration_minutes);
  if (!Number.isFinite(durationMinutes) || durationMinutes <= 0 || durationMinutes > 1440) {
    throw new TimeboxError(
      'Field "duration_minutes" must be a positive number up to 1440 (24 hours).',
      400,
      'INVALID_DURATION',
    );
  }

  const objective =
    typeof input.objective === 'string' && input.objective.trim() ? input.objective.trim() : title;
  const definitionOfDone =
    typeof input.definition_of_done === 'string' && input.definition_of_done.trim()
      ? input.definition_of_done.trim()
      : undefined;
  const scopeLevel = parseScopeLevel(input.scope_level, 'standard');
  const profile = parseTaskProfile(input.profile, 'general_sprint');

  const timezone = input.timezone || env.DEFAULT_TIMEZONE || 'UTC';
  const timeInfo = getTime(timezone, now);

  const durationMs = Math.round(durationMinutes * 60 * 1000);
  const startedAt = now.toISOString();
  const endsAt = new Date(now.getTime() + durationMs).toISOString();
  const sessionId = generateId('tb');

  const session: TimeboxSession = {
    session_id: sessionId,
    title,
    ...(input.goal?.trim() ? { goal: input.goal.trim() } : {}),
    objective,
    ...(definitionOfDone ? { definition_of_done: definitionOfDone } : {}),
    scope_level: scopeLevel,
    profile,
    duration_minutes: durationMinutes,
    started_at: startedAt,
    ends_at: endsAt,
    timezone: timeInfo.timezone,
    paused: false,
    total_paused_ms: 0,
    finished: false,
  };

  // Retain session for duration + 24 hours (minimum 24h)
  const ttlSeconds = Math.max(86400, Math.ceil(durationMinutes * 60) + 86400);
  await kv.put(`${SESSION_KEY_PREFIX}${sessionId}`, JSON.stringify(session), {
    expirationTtl: ttlSeconds,
  });

  return buildTimeboxStatus(session, timeInfo.timezone, now);
}

export interface CheckTimeboxInput {
  session_id: string;
  timezone?: string;
}

export async function handleCheckTimebox(
  env: Env,
  input: CheckTimeboxInput,
  now: Date = new Date(),
): Promise<TimeboxStatus> {
  const kv = requireKV(env);

  const sessionId = typeof input.session_id === 'string' ? input.session_id.trim() : '';
  if (!sessionId) {
    throw new TimeboxError('Field "session_id" is required.', 400, 'INVALID_SESSION_ID');
  }

  const raw = await kv.get(`${SESSION_KEY_PREFIX}${sessionId}`);
  if (!raw) {
    throw new TimeboxError(
      `Timebox session "${sessionId}" not found or expired.`,
      404,
      'SESSION_NOT_FOUND',
      'expired',
    );
  }

  const session = JSON.parse(raw) as TimeboxSession;
  const timezone = input.timezone || session.timezone || env.DEFAULT_TIMEZONE || 'UTC';
  return buildTimeboxStatus(session, timezone, now);
}

export interface UpdateTimeboxInput {
  session_id: string;
  action: InterruptionAction | string;
  extend_minutes?: number;
  objective?: string;
  definition_of_done?: string;
  scope_level?: string;
  timezone?: string;
}

export async function handleUpdateTimebox(
  env: Env,
  input: UpdateTimeboxInput,
  now: Date = new Date(),
): Promise<TimeboxStatus> {
  const kv = requireKV(env);

  const sessionId = typeof input.session_id === 'string' ? input.session_id.trim() : '';
  if (!sessionId) {
    throw new TimeboxError('Field "session_id" is required.', 400, 'INVALID_SESSION_ID');
  }

  const actionRaw = typeof input.action === 'string' ? input.action.trim().toLowerCase() : '';
  if (!isInterruptionAction(actionRaw)) {
    throw new TimeboxError(
      `Invalid "action" "${String(input.action ?? '')}". Must be one of: ${INTERRUPTION_ACTIONS.join(', ')}.`,
      400,
      'INVALID_ACTION',
    );
  }

  const sessionKey = `${SESSION_KEY_PREFIX}${sessionId}`;
  const raw = await kv.get(sessionKey);
  if (!raw) {
    throw new TimeboxError(
      `Timebox session "${sessionId}" not found or expired.`,
      404,
      'SESSION_NOT_FOUND',
      'expired',
    );
  }

  const session = JSON.parse(raw) as TimeboxSession;
  if (session.finished) {
    throw new TimeboxError(
      `Cannot "${actionRaw}" session "${sessionId}" because it is already finished.`,
      409,
      'SESSION_FINISHED',
      'expired',
    );
  }

  const updated: TimeboxSession = { ...session };

  switch (actionRaw) {
    case 'pause': {
      if (updated.paused) {
        throw new TimeboxError(`Timebox session "${sessionId}" is already paused.`, 409, 'ALREADY_PAUSED');
      }
      if (now.getTime() >= Date.parse(updated.ends_at)) {
        throw new TimeboxError(
          `Cannot pause session "${sessionId}" because it has already expired.`,
          409,
          'SESSION_EXPIRED',
          'expired',
        );
      }
      updated.paused = true;
      updated.paused_at = now.toISOString();
      break;
    }

    case 'resume': {
      if (!updated.paused || !updated.paused_at) {
        throw new TimeboxError(`Timebox session "${sessionId}" is not paused.`, 409, 'NOT_PAUSED');
      }
      const pausedAtMs = Date.parse(updated.paused_at);
      const pausedDurationMs = Number.isNaN(pausedAtMs) ? 0 : Math.max(0, now.getTime() - pausedAtMs);
      updated.ends_at = new Date(Date.parse(updated.ends_at) + pausedDurationMs).toISOString();
      updated.total_paused_ms = (updated.total_paused_ms ?? 0) + pausedDurationMs;
      updated.paused = false;
      delete updated.paused_at;
      break;
    }

    case 'extend': {
      const extendMinutes = Number(input.extend_minutes);
      if (!Number.isFinite(extendMinutes) || extendMinutes <= 0 || extendMinutes > 1440) {
        throw new TimeboxError(
          'Field "extend_minutes" must be a positive number up to 1440.',
          400,
          'INVALID_EXTEND_MINUTES',
        );
      }
      const extendMs = Math.round(extendMinutes * 60 * 1000);
      updated.duration_minutes = Number((updated.duration_minutes + extendMinutes).toFixed(4));
      updated.ends_at = new Date(Date.parse(updated.ends_at) + extendMs).toISOString();
      updated.extended_minutes = Number(((updated.extended_minutes ?? 0) + extendMinutes).toFixed(4));
      break;
    }

    case 'replan': {
      const hasObjective = typeof input.objective === 'string' && input.objective.trim().length > 0;
      const hasDod = typeof input.definition_of_done === 'string';
      const hasScope = input.scope_level !== undefined && input.scope_level !== null && input.scope_level !== '';

      if (!hasObjective && !hasDod && !hasScope) {
        throw new TimeboxError(
          'Action "replan" requires at least one of: "objective", "definition_of_done", or "scope_level".',
          400,
          'INVALID_REPLAN',
        );
      }

      if (hasObjective && input.objective) {
        updated.objective = input.objective.trim();
      }
      if (hasDod && input.definition_of_done !== undefined) {
        const trimmedDod = input.definition_of_done.trim();
        if (trimmedDod) {
          updated.definition_of_done = trimmedDod;
        } else {
          delete updated.definition_of_done;
        }
      }
      if (hasScope) {
        updated.scope_level = parseScopeLevel(input.scope_level);
      }
      updated.replan_count = (updated.replan_count ?? 0) + 1;
      updated.last_replanned_at = now.toISOString();
      break;
    }
  }

  const remainingTtl = Math.max(
    86400,
    Math.ceil((Date.parse(updated.ends_at) - now.getTime()) / 1000) + 86400,
  );
  await kv.put(sessionKey, JSON.stringify(updated), { expirationTtl: remainingTtl });

  const timezone = input.timezone || updated.timezone || env.DEFAULT_TIMEZONE || 'UTC';
  return buildTimeboxStatus(updated, timezone, now);
}

export interface CreateResumeSnapshotInput {
  session_id?: string;
  objective?: string;
  definition_of_done?: string;
  completed?: string[] | string;
  unfinished?: string[] | string;
  decisions?: string[] | string;
  next_action?: string;
  profile?: string;
  scope_level?: string;
  honest_completion?: string;
  ttl_hours?: number;
}

async function persistResumeSnapshot(
  kv: KVNamespace,
  snapshot: ResumeSnapshot,
  ttlSeconds: number,
): Promise<CreateResumeSnapshotResult> {
  const resumeToken = generateResumeToken();
  await kv.put(`${RESUME_TOKEN_PREFIX}${resumeToken}`, JSON.stringify(snapshot), {
    expirationTtl: ttlSeconds,
  });

  return {
    resume_token: resumeToken,
    expires_at: snapshot.expires_at,
    runtime_state: 'connected',
    connection_state: 'connected',
    snapshot,
  };
}

export async function handleCreateResumeSnapshot(
  env: Env,
  input: CreateResumeSnapshotInput,
  now: Date = new Date(),
): Promise<CreateResumeSnapshotResult> {
  const kv = requireKV(env);

  let sourceSession: TimeboxSession | undefined;
  const sessionId = typeof input.session_id === 'string' ? input.session_id.trim() : '';
  if (sessionId) {
    const raw = await kv.get(`${SESSION_KEY_PREFIX}${sessionId}`);
    if (!raw) {
      throw new TimeboxError(
        `Timebox session "${sessionId}" not found or expired.`,
        404,
        'SESSION_NOT_FOUND',
        'expired',
      );
    }
    sourceSession = JSON.parse(raw) as TimeboxSession;
  }

  const objective =
    (typeof input.objective === 'string' && input.objective.trim()) ||
    sourceSession?.objective ||
    sourceSession?.title ||
    '';
  if (!objective) {
    throw new TimeboxError(
      'Field "objective" is required (or provide a valid "session_id").',
      400,
      'INVALID_OBJECTIVE',
    );
  }

  const nextAction =
    (typeof input.next_action === 'string' && input.next_action.trim()) ||
    sourceSession?.completion_summary?.next_action ||
    '';
  if (!nextAction) {
    throw new TimeboxError('Field "next_action" is required and must be a non-empty string.', 400, 'INVALID_NEXT_ACTION');
  }

  const definitionOfDone =
    typeof input.definition_of_done === 'string' && input.definition_of_done.trim()
      ? input.definition_of_done.trim()
      : sourceSession?.definition_of_done;

  const profile = parseTaskProfile(input.profile, sourceSession?.profile ?? 'general_sprint');
  const scopeLevel = parseScopeLevel(input.scope_level, sourceSession?.scope_level ?? 'standard');
  const honestCompletion =
    input.honest_completion !== undefined && input.honest_completion !== null && input.honest_completion !== ''
      ? parseHonestCompletion(input.honest_completion)
      : sourceSession?.honest_completion;

  const ttlHours = parseResumeTtlHours(input.ttl_hours);
  const ttlSeconds = Math.max(60, Math.ceil(ttlHours * 3600));
  const createdAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + ttlHours * 3600 * 1000).toISOString();

  const snapshot: ResumeSnapshot = {
    objective,
    ...(definitionOfDone ? { definition_of_done: definitionOfDone } : {}),
    completed: normalizeStringList(input.completed ?? sourceSession?.completion_summary?.completed),
    unfinished: normalizeStringList(input.unfinished ?? sourceSession?.completion_summary?.unfinished),
    decisions: normalizeStringList(input.decisions ?? sourceSession?.completion_summary?.decisions),
    next_action: nextAction,
    profile,
    scope_level: scopeLevel,
    ...(honestCompletion ? { honest_completion: honestCompletion } : {}),
    ...(sourceSession ? { source_session_id: sourceSession.session_id } : {}),
    created_at: createdAt,
    expires_at: expiresAt,
  };

  return persistResumeSnapshot(kv, snapshot, ttlSeconds);
}

export interface FinishTimeboxInput {
  session_id: string;
  honest_completion: HonestCompletionState | string;
  completed?: string[] | string;
  unfinished?: string[] | string;
  decisions?: string[] | string;
  next_action?: string;
  create_resume_token?: boolean;
  resume_ttl_hours?: number;
}

export async function handleFinishTimebox(
  env: Env,
  input: FinishTimeboxInput,
  now: Date = new Date(),
): Promise<FinishTimeboxResult> {
  const kv = requireKV(env);

  const sessionId = typeof input.session_id === 'string' ? input.session_id.trim() : '';
  if (!sessionId) {
    throw new TimeboxError('Field "session_id" is required.', 400, 'INVALID_SESSION_ID');
  }

  const honestCompletion = parseHonestCompletion(input.honest_completion);

  const sessionKey = `${SESSION_KEY_PREFIX}${sessionId}`;
  const raw = await kv.get(sessionKey);
  if (!raw) {
    throw new TimeboxError(
      `Timebox session "${sessionId}" not found or expired.`,
      404,
      'SESSION_NOT_FOUND',
      'expired',
    );
  }

  const session = JSON.parse(raw) as TimeboxSession;
  if (session.finished) {
    throw new TimeboxError(
      `Timebox session "${sessionId}" is already finished.`,
      409,
      'SESSION_ALREADY_FINISHED',
      'expired',
    );
  }

  const summary: CompletionSummary = {
    completed: normalizeStringList(input.completed),
    unfinished: normalizeStringList(input.unfinished),
    decisions: normalizeStringList(input.decisions),
    next_action: typeof input.next_action === 'string' ? input.next_action.trim() : '',
  };

  const finishedAt = now.toISOString();
  const objective = session.objective ?? session.title;
  const scopeLevel = session.scope_level ?? 'standard';
  const profile = session.profile ?? 'general_sprint';

  const shouldCreateResumeToken =
    input.create_resume_token === true ||
    (input.create_resume_token !== false && (summary.unfinished.length > 0 || summary.next_action.length > 0));

  let resumeResult: CreateResumeSnapshotResult | undefined;
  if (shouldCreateResumeToken) {
    const ttlHours = parseResumeTtlHours(input.resume_ttl_hours);
    const ttlSeconds = Math.max(60, Math.ceil(ttlHours * 3600));
    const snapshot: ResumeSnapshot = {
      objective,
      ...(session.definition_of_done ? { definition_of_done: session.definition_of_done } : {}),
      completed: summary.completed,
      unfinished: summary.unfinished,
      decisions: summary.decisions,
      next_action: summary.next_action || `Continue: ${objective}`,
      profile,
      scope_level: scopeLevel,
      honest_completion: honestCompletion,
      source_session_id: session.session_id,
      created_at: finishedAt,
      expires_at: new Date(now.getTime() + ttlHours * 3600 * 1000).toISOString(),
    };
    resumeResult = await persistResumeSnapshot(kv, snapshot, ttlSeconds);
  }

  const updated: TimeboxSession = {
    ...session,
    objective,
    scope_level: scopeLevel,
    profile,
    paused: false,
    finished: true,
    finished_at: finishedAt,
    honest_completion: honestCompletion,
    completion_summary: summary,
    ...(resumeResult ? { resume_token: resumeResult.resume_token } : {}),
  };
  delete updated.paused_at;

  await kv.put(sessionKey, JSON.stringify(updated), { expirationTtl: 86400 * 7 });

  const completionDef = HONEST_COMPLETION_DEFINITIONS[honestCompletion];

  return {
    session_id: session.session_id,
    title: session.title,
    objective,
    ...(session.definition_of_done ? { definition_of_done: session.definition_of_done } : {}),
    scope_level: scopeLevel,
    profile,
    finished: true,
    finished_at: finishedAt,
    server_now: finishedAt,
    honest_completion: honestCompletion,
    honest_completion_label: completionDef.label,
    verified: completionDef.verified,
    runtime_state: 'expired',
    connection_state: 'expired',
    status_header: '[Timebox: EXPIRED]',
    summary,
    ...(resumeResult
      ? {
          resume_token: resumeResult.resume_token,
          resume_expires_at: resumeResult.expires_at,
          resume_snapshot: resumeResult.snapshot,
        }
      : {}),
  };
}

export interface ResumeTimeboxInput {
  resume_token: string;
  start_new_session?: boolean;
  duration_minutes?: number;
  title?: string;
  timezone?: string;
}

export async function handleResumeTimebox(
  env: Env,
  input: ResumeTimeboxInput,
  now: Date = new Date(),
): Promise<ResumeTimeboxResult> {
  const kv = requireKV(env);

  const resumeToken = typeof input.resume_token === 'string' ? input.resume_token.trim() : '';
  if (!resumeToken) {
    throw new TimeboxError('Field "resume_token" is required.', 400, 'INVALID_RESUME_TOKEN');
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

  const startNew = input.start_new_session !== false;
  if (!startNew) {
    return {
      resume_token: resumeToken,
      resumed: true,
      runtime_state: 'connected',
      connection_state: 'connected',
      snapshot,
    };
  }

  const durationMinutes = input.duration_minutes ?? 25;
  const title = typeof input.title === 'string' && input.title.trim() ? input.title.trim() : snapshot.objective;
  const session = await handleStartTimebox(
    env,
    {
      title,
      duration_minutes: durationMinutes,
      objective: snapshot.objective,
      ...(snapshot.definition_of_done ? { definition_of_done: snapshot.definition_of_done } : {}),
      scope_level: snapshot.scope_level,
      profile: snapshot.profile,
      ...(input.timezone ? { timezone: input.timezone } : {}),
    },
    now,
  );

  return {
    resume_token: resumeToken,
    resumed: true,
    runtime_state: 'connected',
    connection_state: 'connected',
    snapshot,
    session,
  };
}

export interface ScheduleCheckinInput {
  message: string;
  prompt?: string;
  delay_minutes?: number;
  trigger_at?: string;
  ai_client?: string;
  channel?: string;
  target?: string;
  session_id?: string;
  dedupe_id?: string;
}

export async function handleScheduleCheckin(
  env: Env,
  input: ScheduleCheckinInput,
  now: Date = new Date(),
): Promise<ScheduledCheckin> {
  const kv = requireKV(env);

  const message = typeof input.message === 'string' ? input.message.trim() : '';
  if (!message) {
    throw new TimeboxError('Field "message" is required and must be a non-empty string.', 400, 'INVALID_MESSAGE');
  }

  const sessionId = input.session_id?.trim() || undefined;
  const dedupeId = typeof input.dedupe_id === 'string' && input.dedupe_id.trim() ? input.dedupe_id.trim() : undefined;

  if (dedupeId) {
    const existingId = await kv.get(dedupeCheckinKey(dedupeId, sessionId));
    if (existingId) {
      const existingRaw = await kv.get(`${CHECKIN_KEY_PREFIX}${existingId}`);
      if (existingRaw) {
        const existing = JSON.parse(existingRaw) as ScheduledCheckin;
        if (existing.status === 'scheduled') {
          return {
            ...existing,
            deduplicated: true,
          };
        }
      }
    }
  }

  let triggerMs: number;
  if (input.delay_minutes !== undefined && input.delay_minutes !== null) {
    const delay = Number(input.delay_minutes);
    if (!Number.isFinite(delay) || delay <= 0 || delay > 43200) {
      throw new TimeboxError(
        'Field "delay_minutes" must be a positive number up to 43200 (30 days).',
        400,
        'INVALID_DELAY',
      );
    }
    triggerMs = now.getTime() + Math.round(delay * 60 * 1000);
  } else if (input.trigger_at) {
    const parsed = Date.parse(input.trigger_at);
    if (Number.isNaN(parsed)) {
      throw new TimeboxError(
        'Field "trigger_at" must be a valid ISO-8601 timestamp (e.g. "2026-01-01T15:00:00Z").',
        400,
        'INVALID_TRIGGER_AT',
      );
    }
    if (parsed <= now.getTime()) {
      throw new TimeboxError('Field "trigger_at" must be in the future.', 400, 'TRIGGER_IN_PAST');
    }
    triggerMs = parsed;
  } else {
    throw new TimeboxError(
      'Provide either "delay_minutes" (e.g. 60) or "trigger_at" (ISO-8601 timestamp).',
      400,
      'MISSING_TRIGGER_TIME',
    );
  }

  const defaultClient = normalizeAIClient(env.DEFAULT_AI_CLIENT, 'chatgpt');
  const aiClient: AIClient = normalizeAIClient(input.ai_client, defaultClient);
  const channel = resolveChannel(env, input.channel);
  const prompt = buildCheckinPrompt(message, input.prompt);
  const deepLink = buildDeepLink(aiClient, prompt);
  const checkinId = generateId('chk');

  const checkin: ScheduledCheckin = {
    checkin_id: checkinId,
    message,
    prompt,
    trigger_at: new Date(triggerMs).toISOString(),
    created_at: now.toISOString(),
    ai_client: aiClient,
    channel,
    ...(input.target?.trim() ? { target: input.target.trim() } : {}),
    deep_link: deepLink,
    status: 'scheduled',
    ...(sessionId ? { session_id: sessionId } : {}),
    ...(dedupeId ? { dedupe_id: dedupeId, deduplicated: false } : {}),
  };

  // Retain record for trigger delay + 7 days
  const ttlSeconds = Math.max(86400 * 7, Math.ceil((triggerMs - now.getTime()) / 1000) + 86400 * 7);

  await kv.put(`${CHECKIN_KEY_PREFIX}${checkinId}`, JSON.stringify(checkin), {
    expirationTtl: ttlSeconds,
  });
  await kv.put(pendingCheckinKey(triggerMs, checkinId), checkinId, {
    expirationTtl: ttlSeconds,
  });
  if (dedupeId) {
    await kv.put(dedupeCheckinKey(dedupeId, sessionId), checkinId, {
      expirationTtl: ttlSeconds,
    });
  }

  return checkin;
}

export interface CancelCheckinInput {
  checkin_id: string;
}

export async function handleCancelCheckin(
  env: Env,
  input: CancelCheckinInput,
  now: Date = new Date(),
): Promise<ScheduledCheckin> {
  const kv = requireKV(env);

  const checkinId = typeof input.checkin_id === 'string' ? input.checkin_id.trim() : '';
  if (!checkinId) {
    throw new TimeboxError('Field "checkin_id" is required.', 400, 'INVALID_CHECKIN_ID');
  }

  const recordKey = `${CHECKIN_KEY_PREFIX}${checkinId}`;
  const raw = await kv.get(recordKey);
  if (!raw) {
    throw new TimeboxError(`Check-in "${checkinId}" not found.`, 404, 'CHECKIN_NOT_FOUND');
  }

  const checkin = JSON.parse(raw) as ScheduledCheckin;
  if (checkin.status === 'sent') {
    return checkin;
  }

  const triggerMs = Date.parse(checkin.trigger_at);
  if (!Number.isNaN(triggerMs)) {
    await kv.delete(pendingCheckinKey(triggerMs, checkinId));
  }
  if (checkin.dedupe_id) {
    await kv.delete(dedupeCheckinKey(checkin.dedupe_id, checkin.session_id));
  }

  const updated: ScheduledCheckin = {
    ...checkin,
    status: 'cancelled',
    cancelled_at: checkin.cancelled_at ?? now.toISOString(),
  };

  await kv.put(recordKey, JSON.stringify(updated), { expirationTtl: 86400 * 7 });
  return updated;
}

export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export const TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    name: 'get_time',
    description:
      'Get the real current UTC time and localized date/time in a requested IANA timezone (e.g. "America/New_York", "Europe/London", "UTC").',
    inputSchema: {
      type: 'object',
      properties: {
        timezone: {
          type: 'string',
          description: 'IANA timezone identifier (defaults to UTC).',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'start_timebox',
    description:
      'Start a named timebox session with a fixed duration in minutes and optional V2 metadata (objective, definition_of_done, scope_level, profile). Returns session_id, started_at, ends_at, runtime_state, status_header, and initial 0-15% roadmap pacing phase.',
    inputSchema: {
      type: 'object',
      properties: {
        title: {
          type: 'string',
          description: 'Short name for the timebox session (e.g. "Interview Prep").',
        },
        duration_minutes: {
          type: 'number',
          description: 'Total time budget in minutes (1 to 1440).',
        },
        goal: {
          type: 'string',
          description: 'Optional concrete goal to achieve before the hard stop.',
        },
        objective: {
          type: 'string',
          description: 'Optional V2 concrete objective (defaults to title).',
        },
        definition_of_done: {
          type: 'string',
          description: 'Optional Definition of Done criteria for verification.',
        },
        scope_level: {
          type: 'string',
          enum: [...SCOPE_LADDER_TIERS],
          description: 'Scope Ladder tier: minimum_viable, standard (default), or stretch.',
        },
        profile: {
          type: 'string',
          enum: [...TASK_PROFILES],
          description: 'Task profile: developer, study, or general_sprint (default).',
        },
        timezone: {
          type: 'string',
          description: 'Optional IANA timezone for local timestamps.',
        },
      },
      required: ['title', 'duration_minutes'],
      additionalProperties: false,
    },
  },
  {
    name: 'check_timebox',
    description:
      'Check elapsed time, remaining time, percentage elapsed, current Timebox 2.0 pacing band (0-15% roadmap, 15-70% focus, 70-90% wrap-up, 90-100% finalization, 100% hard stop), runtime_state, pause status, and status_header for a session.',
    inputSchema: {
      type: 'object',
      properties: {
        session_id: {
          type: 'string',
          description: 'The session_id returned by start_timebox.',
        },
        timezone: {
          type: 'string',
          description: 'Optional IANA timezone override for local_now.',
        },
      },
      required: ['session_id'],
      additionalProperties: false,
    },
  },
  {
    name: 'schedule_checkin',
    description:
      'Schedule a proactive future check-in notification (e.g. "remind me in 1 hour") with a 1-tap deep link back into ChatGPT, Claude, or Gemini. Supports optional dedupe_id for idempotent scheduling.',
    inputSchema: {
      type: 'object',
      properties: {
        message: {
          type: 'string',
          description: 'Short notification text shown when the check-in fires.',
        },
        prompt: {
          type: 'string',
          description: 'Optional pre-loaded prompt embedded in the 1-tap AI deep link.',
        },
        delay_minutes: {
          type: 'number',
          description: 'Minutes from now until the check-in fires (alternative to trigger_at).',
        },
        trigger_at: {
          type: 'string',
          description: 'ISO-8601 future UTC timestamp when the check-in fires (alternative to delay_minutes).',
        },
        ai_client: {
          type: 'string',
          enum: ['chatgpt', 'claude', 'gemini'],
          description: 'Target AI client for the 1-tap deep link.',
        },
        channel: {
          type: 'string',
          enum: ['telegram', 'discord', 'ntfy', 'webhook'],
          description: 'Notification delivery channel (auto-detected from configured secrets if omitted).',
        },
        target: {
          type: 'string',
          description: 'Optional per-check-in target override (Telegram chat_id or webhook/ntfy URL).',
        },
        session_id: {
          type: 'string',
          description: 'Optional related timebox session_id.',
        },
        dedupe_id: {
          type: 'string',
          description: 'Optional idempotency key to avoid duplicate scheduled reminders for the same session/event.',
        },
      },
      required: ['message'],
      additionalProperties: false,
    },
  },
  {
    name: 'cancel_checkin',
    description: 'Cancel a previously scheduled proactive check-in by its checkin_id.',
    inputSchema: {
      type: 'object',
      properties: {
        checkin_id: {
          type: 'string',
          description: 'The checkin_id returned by schedule_checkin.',
        },
      },
      required: ['checkin_id'],
      additionalProperties: false,
    },
  },
  {
    name: 'update_timebox',
    description:
      'Perform Timebox 2.0 Interruption Recovery actions on an active session: pause, resume, extend (add minutes), or replan (update objective, definition_of_done, and/or scope_level).',
    inputSchema: {
      type: 'object',
      properties: {
        session_id: {
          type: 'string',
          description: 'The session_id of the active timebox.',
        },
        action: {
          type: 'string',
          enum: [...INTERRUPTION_ACTIONS],
          description: 'Interruption Recovery action: pause, resume, extend, or replan.',
        },
        extend_minutes: {
          type: 'number',
          description: 'Positive number of minutes to add (required when action is "extend").',
        },
        objective: {
          type: 'string',
          description: 'Updated objective (used when action is "replan").',
        },
        definition_of_done: {
          type: 'string',
          description: 'Updated Definition of Done (used when action is "replan").',
        },
        scope_level: {
          type: 'string',
          enum: [...SCOPE_LADDER_TIERS],
          description: 'Updated Scope Ladder tier (used when action is "replan").',
        },
        timezone: {
          type: 'string',
          description: 'Optional IANA timezone override for local_now.',
        },
      },
      required: ['session_id', 'action'],
      additionalProperties: false,
    },
  },
  {
    name: 'finish_timebox',
    description:
      'Close a timebox session with an Honest Completion state (verified_complete | partial_verified | blocked | failed | stopped_unverified), structured summary, and optional short-lived cross-chat Resume Token.',
    inputSchema: {
      type: 'object',
      properties: {
        session_id: {
          type: 'string',
          description: 'The session_id to finish.',
        },
        honest_completion: {
          type: 'string',
          enum: [...HONEST_COMPLETION_STATES],
          description: 'Honest Completion state for the session.',
        },
        completed: {
          type: 'array',
          items: { type: 'string' },
          description: 'List of completed items.',
        },
        unfinished: {
          type: 'array',
          items: { type: 'string' },
          description: 'List of unfinished items.',
        },
        decisions: {
          type: 'array',
          items: { type: 'string' },
          description: 'Key decisions made during the session.',
        },
        next_action: {
          type: 'string',
          description: 'Concrete next action for continuation.',
        },
        create_resume_token: {
          type: 'boolean',
          description: 'Explicitly generate (or skip) a short-lived opaque Resume Token.',
        },
        resume_ttl_hours: {
          type: 'number',
          description: 'Optional TTL in hours for the resume token (default 24, max 168).',
        },
      },
      required: ['session_id', 'honest_completion'],
      additionalProperties: false,
    },
  },
  {
    name: 'create_resume_snapshot',
    description:
      'Create a short-lived cryptographically random opaque Resume Token backed by a concise user-approved handoff snapshot for cross-chat continuation.',
    inputSchema: {
      type: 'object',
      properties: {
        session_id: {
          type: 'string',
          description: 'Optional source session_id to inherit metadata from.',
        },
        objective: {
          type: 'string',
          description: 'Concise objective for the handoff snapshot.',
        },
        definition_of_done: {
          type: 'string',
          description: 'Optional Definition of Done.',
        },
        completed: {
          type: 'array',
          items: { type: 'string' },
          description: 'Completed items.',
        },
        unfinished: {
          type: 'array',
          items: { type: 'string' },
          description: 'Unfinished items.',
        },
        decisions: {
          type: 'array',
          items: { type: 'string' },
          description: 'Key decisions made.',
        },
        next_action: {
          type: 'string',
          description: 'Concrete next action to execute upon resuming.',
        },
        profile: {
          type: 'string',
          enum: [...TASK_PROFILES],
          description: 'Task profile for the resumed session.',
        },
        scope_level: {
          type: 'string',
          enum: [...SCOPE_LADDER_TIERS],
          description: 'Scope Ladder tier for the resumed session.',
        },
        honest_completion: {
          type: 'string',
          enum: [...HONEST_COMPLETION_STATES],
          description: 'Optional Honest Completion state from the prior session.',
        },
        ttl_hours: {
          type: 'number',
          description: 'Optional TTL in hours (default 24, max 168).',
        },
      },
      required: ['next_action'],
      additionalProperties: false,
    },
  },
  {
    name: 'resume_timebox',
    description:
      'Redeem a short-lived opaque resume_token to restore the structured handoff snapshot and optionally start a fresh timebox session pre-populated with its objective, Definition of Done, profile, and scope_level.',
    inputSchema: {
      type: 'object',
      properties: {
        resume_token: {
          type: 'string',
          description: 'The short-lived opaque resume_token (tb_res_...).',
        },
        start_new_session: {
          type: 'boolean',
          description: 'Whether to immediately start a new timebox session (default true).',
        },
        duration_minutes: {
          type: 'number',
          description: 'Duration in minutes for the newly started session (default 25).',
        },
        title: {
          type: 'string',
          description: 'Optional title override for the new session (defaults to snapshot objective).',
        },
        timezone: {
          type: 'string',
          description: 'Optional IANA timezone for the new session.',
        },
      },
      required: ['resume_token'],
      additionalProperties: false,
    },
  },
  {
    name: 'schedule_alarm',
    description:
      'Schedule an independent Timebox Relay deadline alarm (timebox.session.expired) via Cloudflare Durable Objects (with KV fallback). Fires even when the browser or AI chat is closed, delivering notifications with a Level 2 resume_link (default) or opt-in Level 3 api_dispatch.',
    inputSchema: {
      type: 'object',
      properties: {
        session_id: {
          type: 'string',
          description: 'Optional associated timebox session_id.',
        },
        title: {
          type: 'string',
          description: 'Short label for the alarm / session.',
        },
        deadline_at: {
          type: 'string',
          description: 'ISO-8601 future UTC timestamp when the alarm should fire.',
        },
        duration_minutes: {
          type: 'number',
          description: 'Minutes from now until the alarm fires (alternative to deadline_at).',
        },
        dedupe_id: {
          type: 'string',
          description: 'Optional idempotency key so duplicate schedule_alarm calls return the existing alarm.',
        },
        notify_channels: {
          type: 'array',
          items: {
            type: 'string',
            enum: ['telegram', 'discord', 'ntfy', 'webhook'],
          },
          description: 'Notification channels to deliver when the alarm expires.',
        },
        delivery_mode: {
          type: 'string',
          enum: ['resume_link', 'api_dispatch'],
          description: 'Delivery level: resume_link (Level 2, default, safe) or api_dispatch (Level 3, requires explicit auto_execute opt-in and registered provider).',
        },
        target_ai: {
          type: 'string',
          enum: ['chatgpt', 'claude', 'gemini'],
          description: 'Target AI client for the Level 2 resume_link (default: chatgpt).',
        },
        auto_execute: {
          type: 'boolean',
          description: 'Explicit opt-in flag required for Level 3 api_dispatch (default: false).',
        },
        prompt: {
          type: 'string',
          description: 'Optional continuation prompt (secrets are automatically redacted).',
        },
        objective: {
          type: 'string',
          description: 'Optional objective stored in the opaque resume snapshot.',
        },
        next_action: {
          type: 'string',
          description: 'Optional next action stored in the opaque resume snapshot.',
        },
        completed: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional completed items for the resume snapshot.',
        },
        unfinished: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional unfinished items for the resume snapshot.',
        },
        decisions: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional key decisions for the resume snapshot.',
        },
        resume_token: {
          type: 'string',
          description: 'Optional existing opaque tb_res_<random> resume token to attach.',
        },
        provider: {
          type: 'string',
          enum: ['openai', 'claude', 'gemini'],
          description: 'Optional authorized AI provider for Level 3 api_dispatch.',
        },
        model: {
          type: 'string',
          description: 'Optional model override for Level 3 api_dispatch.',
        },
        max_tokens: {
          type: 'number',
          description: 'Optional max output token cap for Level 3 api_dispatch.',
        },
        max_retries: {
          type: 'number',
          description: 'Optional bounded retry count on transient delivery failures (0-5, default 3).',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'dispatch_ai_message',
    description:
      'Level 3 opt-in server-side AI API dispatch (OpenAI Responses API, Anthropic Claude Messages API, or Google Gemini GenerateContent API). Requires explicit auto_execute: true and a previously authorized provider via register_ai_provider.',
    inputSchema: {
      type: 'object',
      properties: {
        provider: {
          type: 'string',
          enum: ['openai', 'claude', 'gemini'],
          description: 'Authorized AI provider to invoke server-side.',
        },
        prompt: {
          type: 'string',
          description: 'Prompt to send to the provider API (or provide resume_token).',
        },
        resume_token: {
          type: 'string',
          description: 'Optional opaque tb_res_<random> token whose snapshot provides continuation context.',
        },
        system_prompt: {
          type: 'string',
          description: 'Optional system instruction for the dispatched call.',
        },
        model: {
          type: 'string',
          description: 'Optional model override.',
        },
        max_tokens: {
          type: 'number',
          description: 'Optional max output tokens (capped by provider guardrail and hard cap).',
        },
        auto_execute: {
          type: 'boolean',
          description: 'Must be explicitly true to execute a server-side AI API call.',
        },
        dedupe_id: {
          type: 'string',
          description: 'Optional idempotency key to prevent duplicate dispatches.',
        },
        session_id: {
          type: 'string',
          description: 'Optional associated timebox session_id.',
        },
        alarm_id: {
          type: 'string',
          description: 'Optional associated alarm_id.',
        },
      },
      required: ['provider', 'auto_execute'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_dispatch_status',
    description:
      'Check the lifecycle status (queued, running, completed, failed, cancelled), provider metadata, result summary, or failure reason of a Timebox Relay AI dispatch job.',
    inputSchema: {
      type: 'object',
      properties: {
        dispatch_id: {
          type: 'string',
          description: 'The dispatch_id returned by dispatch_ai_message or schedule_alarm.',
        },
      },
      required: ['dispatch_id'],
      additionalProperties: false,
    },
  },
  {
    name: 'cancel_dispatch',
    description:
      'Cancel a queued/scheduled autonomous AI dispatch or scheduled alarm so it will not execute.',
    inputSchema: {
      type: 'object',
      properties: {
        dispatch_id: {
          type: 'string',
          description: 'The dispatch_id to cancel.',
        },
        alarm_id: {
          type: 'string',
          description: 'Optional alarm_id to cancel (also cancels any linked queued dispatch).',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'register_ai_provider',
    description:
      'Register and authorize an AI provider (openai, claude, gemini) for Level 3 api_dispatch with explicit auto_execute opt-in, model, max_tokens, max_dispatches budget cap, and server-side key_ref (never accepts or echoes raw API keys).',
    inputSchema: {
      type: 'object',
      properties: {
        provider: {
          type: 'string',
          enum: ['openai', 'claude', 'gemini'],
          description: 'AI provider identifier.',
        },
        enabled: {
          type: 'boolean',
          description: 'Whether the provider is enabled (default: true).',
        },
        auto_execute: {
          type: 'boolean',
          description: 'Explicit opt-in allowing autonomous Level 3 api_dispatch calls (default: false).',
        },
        model: {
          type: 'string',
          description: 'Default model ID for this provider.',
        },
        max_tokens: {
          type: 'number',
          description: 'Per-dispatch max output token guardrail (1-4096, default: 1024).',
        },
        max_dispatches: {
          type: 'number',
          description: 'Maximum number of dispatches allowed under this budget cap (1-100, default: 10).',
        },
        key_ref: {
          type: 'string',
          description: 'Server-side Worker secret name (OPENAI_API_KEY, ANTHROPIC_API_KEY, or GEMINI_API_KEY). Never pass raw API keys.',
        },
      },
      required: ['provider'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_resume_context',
    description:
      'Retrieve the approved, secret-redacted continuation context and Level 2 resume_links for an opaque tb_res_<random> resume token with expiry validation.',
    inputSchema: {
      type: 'object',
      properties: {
        resume_token: {
          type: 'string',
          description: 'The opaque short-lived tb_res_<random> resume token.',
        },
      },
      required: ['resume_token'],
      additionalProperties: false,
    },
  },
];

export async function dispatchTool(
  env: Env,
  toolName: string,
  args: Record<string, unknown> = {},
  now: Date = new Date(),
): Promise<unknown> {
  switch (toolName) {
    case 'get_time':
      return handleGetTime(env, args as unknown as GetTimeInput, now);
    case 'start_timebox':
      return handleStartTimebox(env, args as unknown as StartTimeboxInput, now);
    case 'check_timebox':
      return handleCheckTimebox(env, args as unknown as CheckTimeboxInput, now);
    case 'schedule_checkin':
      return handleScheduleCheckin(env, args as unknown as ScheduleCheckinInput, now);
    case 'cancel_checkin':
      return handleCancelCheckin(env, args as unknown as CancelCheckinInput, now);
    case 'update_timebox':
      return handleUpdateTimebox(env, args as unknown as UpdateTimeboxInput, now);
    case 'finish_timebox':
      return handleFinishTimebox(env, args as unknown as FinishTimeboxInput, now);
    case 'create_resume_snapshot':
      return handleCreateResumeSnapshot(env, args as unknown as CreateResumeSnapshotInput, now);
    case 'resume_timebox':
      return handleResumeTimebox(env, args as unknown as ResumeTimeboxInput, now);
    case 'schedule_alarm':
      return handleScheduleAlarm(env, args as unknown as ScheduleAlarmInput, now);
    case 'dispatch_ai_message':
      return handleDispatchAiMessage(env, args as unknown as DispatchAiMessageInput, now);
    case 'get_dispatch_status':
      return handleGetDispatchStatus(env, args as unknown as GetDispatchStatusInput);
    case 'cancel_dispatch':
      return handleCancelDispatch(env, args as unknown as CancelDispatchInput, now);
    case 'register_ai_provider':
      return handleRegisterAiProvider(env, args as unknown as RegisterAiProviderInput, now);
    case 'get_resume_context':
      return handleGetResumeContext(env, args as unknown as GetResumeContextInput, now);
    default:
      throw new TimeboxError(`Unknown tool "${toolName}".`, 404, 'UNKNOWN_TOOL');
  }
}
