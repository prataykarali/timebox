import crypto from 'node:crypto';
import { buildCheckinPrompt, buildDeepLink, normalizeAIClient } from './deeplink.js';
import {
  CancelDispatchInput,
  DispatchAiMessageInput,
  GetDispatchStatusInput,
  GetResumeContextInput,
  LocalRelayRuntimeOptions,
  RegisterAiProviderInput,
  ScheduleAlarmInput,
  handleCancelDispatch,
  handleDispatchAiMessage,
  handleGetDispatchStatus,
  handleGetResumeContext,
  handleRegisterAiProvider,
  handleScheduleAlarm,
} from './relay.js';
import { StateStore } from './store.js';
import { computePacingPhase, getTime } from './time.js';
import {
  AIClient,
  CompletionSummary,
  CreateResumeSnapshotResult,
  FinishTimeboxResult,
  HONEST_COMPLETION_DEFINITIONS,
  HONEST_COMPLETION_STATES,
  HonestCompletionState,
  INTERRUPTION_ACTIONS,
  InterruptionAction,
  LocalNotificationChannel,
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

export const DEFAULT_RESUME_TTL_HOURS = 24;
export const MAX_RESUME_TTL_HOURS = 168;

const VALID_LOCAL_CHANNELS = new Set<string>(['desktop', 'terminal', 'auto']);

function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
}

/**
 * Generates a cryptographically random, URL-safe opaque resume token.
 * Never encodes user or conversation data inside the token string.
 */
export function generateResumeToken(): string {
  return `tb_res_${crypto.randomBytes(24).toString('base64url')}`;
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
  const { hard_stop_notified_at: _notified, ...publicSession } = session;

  return {
    ...publicSession,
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

export function resolveLocalChannel(requested?: string): LocalNotificationChannel {
  if (!requested) {
    return 'desktop';
  }
  const normalized = requested.trim().toLowerCase();
  if (!VALID_LOCAL_CHANNELS.has(normalized)) {
    throw new TimeboxError(
      `Invalid channel "${requested}". Local CLI supports: desktop, terminal (or omit for auto).`,
      400,
      'INVALID_CHANNEL',
    );
  }
  return normalized === 'terminal' ? 'terminal' : 'desktop';
}

export interface ToolEnvConfig {
  defaultTimezone?: string;
  defaultAIClient?: string;
  envMap?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
}

function getDefaultTimezone(config?: ToolEnvConfig): string {
  return config?.defaultTimezone || process.env.DEFAULT_TIMEZONE || 'UTC';
}

function getDefaultAIClient(config?: ToolEnvConfig): AIClient {
  return normalizeAIClient(config?.defaultAIClient || process.env.DEFAULT_AI_CLIENT, 'chatgpt');
}

export interface GetTimeInput {
  timezone?: string;
}

export function handleGetTime(
  input: GetTimeInput = {},
  now: Date = new Date(),
  config?: ToolEnvConfig,
): TimeResult {
  const tz = input.timezone || getDefaultTimezone(config);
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

export function handleStartTimebox(
  store: StateStore,
  input: StartTimeboxInput,
  now: Date = new Date(),
  config?: ToolEnvConfig,
): TimeboxStatus {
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

  const timezone = input.timezone || getDefaultTimezone(config);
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

  store.putSession(session);
  return buildTimeboxStatus(session, timeInfo.timezone, now);
}

export interface CheckTimeboxInput {
  session_id: string;
  timezone?: string;
}

export function handleCheckTimebox(
  store: StateStore,
  input: CheckTimeboxInput,
  now: Date = new Date(),
  config?: ToolEnvConfig,
): TimeboxStatus {
  const sessionId = typeof input.session_id === 'string' ? input.session_id.trim() : '';
  if (!sessionId) {
    throw new TimeboxError('Field "session_id" is required.', 400, 'INVALID_SESSION_ID');
  }

  const session = store.getSession(sessionId);
  if (!session) {
    throw new TimeboxError(
      `Timebox session "${sessionId}" not found or expired.`,
      404,
      'SESSION_NOT_FOUND',
      'expired',
    );
  }

  const timezone = input.timezone || session.timezone || getDefaultTimezone(config);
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

export function handleUpdateTimebox(
  store: StateStore,
  input: UpdateTimeboxInput,
  now: Date = new Date(),
  config?: ToolEnvConfig,
): TimeboxStatus {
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

  const session = store.getSession(sessionId);
  if (!session) {
    throw new TimeboxError(
      `Timebox session "${sessionId}" not found or expired.`,
      404,
      'SESSION_NOT_FOUND',
      'expired',
    );
  }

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
      if (Date.parse(updated.ends_at) > now.getTime()) {
        delete updated.hard_stop_notified_at;
      }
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

  store.putSession(updated);
  const timezone = input.timezone || updated.timezone || getDefaultTimezone(config);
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

function persistResumeSnapshot(
  store: StateStore,
  snapshot: ResumeSnapshot,
): CreateResumeSnapshotResult {
  const resumeToken = generateResumeToken();
  store.putResumeSnapshot(resumeToken, snapshot);
  return {
    resume_token: resumeToken,
    expires_at: snapshot.expires_at,
    runtime_state: 'connected',
    connection_state: 'connected',
    snapshot,
  };
}

export function handleCreateResumeSnapshot(
  store: StateStore,
  input: CreateResumeSnapshotInput,
  now: Date = new Date(),
): CreateResumeSnapshotResult {
  let sourceSession: TimeboxSession | undefined;
  const sessionId = typeof input.session_id === 'string' ? input.session_id.trim() : '';
  if (sessionId) {
    sourceSession = store.getSession(sessionId);
    if (!sourceSession) {
      throw new TimeboxError(
        `Timebox session "${sessionId}" not found or expired.`,
        404,
        'SESSION_NOT_FOUND',
        'expired',
      );
    }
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

  return persistResumeSnapshot(store, snapshot);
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

export function handleFinishTimebox(
  store: StateStore,
  input: FinishTimeboxInput,
  now: Date = new Date(),
): FinishTimeboxResult {
  const sessionId = typeof input.session_id === 'string' ? input.session_id.trim() : '';
  if (!sessionId) {
    throw new TimeboxError('Field "session_id" is required.', 400, 'INVALID_SESSION_ID');
  }

  const honestCompletion = parseHonestCompletion(input.honest_completion);

  const session = store.getSession(sessionId);
  if (!session) {
    throw new TimeboxError(
      `Timebox session "${sessionId}" not found or expired.`,
      404,
      'SESSION_NOT_FOUND',
      'expired',
    );
  }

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
    resumeResult = persistResumeSnapshot(store, snapshot);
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

  store.putSession(updated);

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

export function handleResumeTimebox(
  store: StateStore,
  input: ResumeTimeboxInput,
  now: Date = new Date(),
  config?: ToolEnvConfig,
): ResumeTimeboxResult {
  const resumeToken = typeof input.resume_token === 'string' ? input.resume_token.trim() : '';
  if (!resumeToken) {
    throw new TimeboxError('Field "resume_token" is required.', 400, 'INVALID_RESUME_TOKEN');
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
  const session = handleStartTimebox(
    store,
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
    config,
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

export function handleScheduleCheckin(
  store: StateStore,
  input: ScheduleCheckinInput,
  now: Date = new Date(),
  config?: ToolEnvConfig,
): ScheduledCheckin {
  const message = typeof input.message === 'string' ? input.message.trim() : '';
  if (!message) {
    throw new TimeboxError('Field "message" is required and must be a non-empty string.', 400, 'INVALID_MESSAGE');
  }

  const sessionId = input.session_id?.trim() || undefined;
  const dedupeId = typeof input.dedupe_id === 'string' && input.dedupe_id.trim() ? input.dedupe_id.trim() : undefined;

  if (dedupeId) {
    const existing = store.listCheckins().find(
      (c) =>
        c.status === 'scheduled' &&
        c.dedupe_id === dedupeId &&
        (c.session_id ?? '') === (sessionId ?? ''),
    );
    if (existing) {
      return {
        ...existing,
        deduplicated: true,
      };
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

  const defaultClient = getDefaultAIClient(config);
  const aiClient: AIClient = normalizeAIClient(input.ai_client, defaultClient);
  const channel = resolveLocalChannel(input.channel);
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

  store.putCheckin(checkin);
  return checkin;
}

export interface CancelCheckinInput {
  checkin_id: string;
}

export function handleCancelCheckin(
  store: StateStore,
  input: CancelCheckinInput,
  now: Date = new Date(),
): ScheduledCheckin {
  const checkinId = typeof input.checkin_id === 'string' ? input.checkin_id.trim() : '';
  if (!checkinId) {
    throw new TimeboxError('Field "checkin_id" is required.', 400, 'INVALID_CHECKIN_ID');
  }

  const checkin = store.getCheckin(checkinId);
  if (!checkin) {
    throw new TimeboxError(`Check-in "${checkinId}" not found.`, 404, 'CHECKIN_NOT_FOUND');
  }

  if (checkin.status === 'sent') {
    return checkin;
  }

  const updated: ScheduledCheckin = {
    ...checkin,
    status: 'cancelled',
    cancelled_at: checkin.cancelled_at ?? now.toISOString(),
  };

  store.putCheckin(updated);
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
      'Schedule a local proactive future check-in notification (e.g. "remind me in 1 hour") with a 1-tap deep link back into ChatGPT, Claude, or Gemini. Supports optional dedupe_id for idempotent scheduling.',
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
          enum: ['desktop', 'terminal', 'auto'],
          description: 'Local notification delivery channel (defaults to desktop with terminal fallback).',
        },
        target: {
          type: 'string',
          description: 'Optional metadata target tag.',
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
      'Schedule an independent Timebox Relay deadline alarm (timebox.session.expired) with dedupe_id idempotency, Level 2 resume_link (default), or opt-in Level 3 api_dispatch.',
    inputSchema: {
      type: 'object',
      properties: {
        session_id: { type: 'string', description: 'Optional associated timebox session_id.' },
        title: { type: 'string', description: 'Short label for the alarm / session.' },
        deadline_at: { type: 'string', description: 'ISO-8601 future UTC timestamp.' },
        duration_minutes: { type: 'number', description: 'Minutes from now until expiry.' },
        dedupe_id: { type: 'string', description: 'Optional idempotency key.' },
        notify_channels: {
          type: 'array',
          items: { type: 'string' },
          description: 'Notification channels to trigger on expiry.',
        },
        delivery_mode: {
          type: 'string',
          enum: ['resume_link', 'api_dispatch'],
          description: 'Delivery level: resume_link (Level 2, default) or api_dispatch (Level 3, opt-in).',
        },
        target_ai: {
          type: 'string',
          enum: ['chatgpt', 'claude', 'gemini'],
          description: 'Target AI client for Level 2 resume_link.',
        },
        auto_execute: {
          type: 'boolean',
          description: 'Explicit opt-in flag required for Level 3 api_dispatch (default: false).',
        },
        prompt: { type: 'string', description: 'Optional continuation prompt.' },
        objective: { type: 'string', description: 'Optional objective for resume snapshot.' },
        next_action: { type: 'string', description: 'Optional next action for resume snapshot.' },
        completed: { type: 'array', items: { type: 'string' } },
        unfinished: { type: 'array', items: { type: 'string' } },
        decisions: { type: 'array', items: { type: 'string' } },
        resume_token: { type: 'string', description: 'Optional existing tb_res_<random> token.' },
        provider: { type: 'string', enum: ['openai', 'claude', 'gemini'] },
        model: { type: 'string' },
        max_tokens: { type: 'number' },
        max_retries: { type: 'number' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'dispatch_ai_message',
    description:
      'Level 3 opt-in server-side AI API dispatch (OpenAI Responses API, Claude Messages API, or Gemini GenerateContent API). Requires explicit auto_execute: true and prior provider authorization via register_ai_provider.',
    inputSchema: {
      type: 'object',
      properties: {
        provider: { type: 'string', enum: ['openai', 'claude', 'gemini'] },
        prompt: { type: 'string' },
        resume_token: { type: 'string' },
        system_prompt: { type: 'string' },
        model: { type: 'string' },
        max_tokens: { type: 'number' },
        auto_execute: { type: 'boolean' },
        dedupe_id: { type: 'string' },
        session_id: { type: 'string' },
        alarm_id: { type: 'string' },
      },
      required: ['provider', 'auto_execute'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_dispatch_status',
    description:
      'Check the lifecycle status (queued, running, completed, failed, cancelled) and output summary of an AI dispatch job.',
    inputSchema: {
      type: 'object',
      properties: {
        dispatch_id: { type: 'string', description: 'The dispatch_id to inspect.' },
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
        dispatch_id: { type: 'string' },
        alarm_id: { type: 'string' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'register_ai_provider',
    description:
      'Register and authorize an AI provider (openai, claude, gemini) with explicit auto_execute opt-in, model, max_tokens / max_dispatches guardrails, and server-side key_ref (never accepts raw API keys).',
    inputSchema: {
      type: 'object',
      properties: {
        provider: { type: 'string', enum: ['openai', 'claude', 'gemini'] },
        enabled: { type: 'boolean' },
        auto_execute: { type: 'boolean' },
        model: { type: 'string' },
        max_tokens: { type: 'number' },
        max_dispatches: { type: 'number' },
        key_ref: { type: 'string' },
      },
      required: ['provider'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_resume_context',
    description:
      'Retrieve the approved, secret-redacted continuation context and Level 2 resume_links for an opaque tb_res_<random> resume token.',
    inputSchema: {
      type: 'object',
      properties: {
        resume_token: { type: 'string', description: 'Opaque tb_res_<random> token.' },
      },
      required: ['resume_token'],
      additionalProperties: false,
    },
  },
];

function toRelayOptions(config?: ToolEnvConfig): LocalRelayRuntimeOptions {
  return {
    envMap: config?.envMap,
    fetchImpl: config?.fetchImpl,
    defaultAIClient: config?.defaultAIClient,
  };
}

export function dispatchTool(
  store: StateStore,
  toolName: string,
  args: Record<string, unknown> = {},
  now: Date = new Date(),
  config?: ToolEnvConfig,
): unknown {
  const relayOptions = toRelayOptions(config);
  switch (toolName) {
    case 'get_time':
      return handleGetTime(args as unknown as GetTimeInput, now, config);
    case 'start_timebox':
      return handleStartTimebox(store, args as unknown as StartTimeboxInput, now, config);
    case 'check_timebox':
      return handleCheckTimebox(store, args as unknown as CheckTimeboxInput, now, config);
    case 'schedule_checkin':
      return handleScheduleCheckin(store, args as unknown as ScheduleCheckinInput, now, config);
    case 'cancel_checkin':
      return handleCancelCheckin(store, args as unknown as CancelCheckinInput, now);
    case 'update_timebox':
      return handleUpdateTimebox(store, args as unknown as UpdateTimeboxInput, now, config);
    case 'finish_timebox':
      return handleFinishTimebox(store, args as unknown as FinishTimeboxInput, now);
    case 'create_resume_snapshot':
      return handleCreateResumeSnapshot(store, args as unknown as CreateResumeSnapshotInput, now);
    case 'resume_timebox':
      return handleResumeTimebox(store, args as unknown as ResumeTimeboxInput, now, config);
    case 'schedule_alarm':
      return handleScheduleAlarm(store, args as unknown as ScheduleAlarmInput, now, relayOptions);
    case 'get_dispatch_status':
      return handleGetDispatchStatus(store, args as unknown as GetDispatchStatusInput);
    case 'cancel_dispatch':
      return handleCancelDispatch(store, args as unknown as CancelDispatchInput, now);
    case 'register_ai_provider':
      return handleRegisterAiProvider(store, args as unknown as RegisterAiProviderInput, now, relayOptions);
    case 'get_resume_context':
      return handleGetResumeContext(store, args as unknown as GetResumeContextInput, now, relayOptions);
    case 'dispatch_ai_message':
      throw new TimeboxError(
        'Tool "dispatch_ai_message" performs an async network call; invoke via dispatchToolAsync or STDIO MCP.',
        400,
        'ASYNC_TOOL_REQUIRED',
      );
    default:
      throw new TimeboxError(`Unknown tool "${toolName}".`, 404, 'UNKNOWN_TOOL');
  }
}

export async function dispatchToolAsync(
  store: StateStore,
  toolName: string,
  args: Record<string, unknown> = {},
  now: Date = new Date(),
  config?: ToolEnvConfig,
): Promise<unknown> {
  if (toolName === 'dispatch_ai_message') {
    return handleDispatchAiMessage(
      store,
      args as unknown as DispatchAiMessageInput,
      now,
      toRelayOptions(config),
    );
  }
  return dispatchTool(store, toolName, args, now, config);
}
