import { buildCheckinPrompt, buildDeepLink, normalizeAIClient } from './deeplink.js';
import { computePacingPhase, getTime } from './time.js';
import {
  AIClient,
  Env,
  NotificationChannel,
  ScheduledCheckin,
  TimeResult,
  TimeboxError,
  TimeboxSession,
  TimeboxStatus,
} from './types.js';

export const SESSION_KEY_PREFIX = 'session:';
export const CHECKIN_KEY_PREFIX = 'checkin:record:';
export const PENDING_CHECKIN_PREFIX = 'checkin:pending:';

const VALID_CHANNELS = new Set<string>(['telegram', 'discord', 'ntfy', 'webhook']);

function requireKV(env: Env): KVNamespace {
  if (!env.TIMEBOX_KV) {
    throw new TimeboxError(
      'TIMEBOX_KV namespace is not bound. Configure [[kv_namespaces]] in wrangler.toml.',
      500,
      'KV_NOT_CONFIGURED',
    );
  }
  return env.TIMEBOX_KV;
}

function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
}

export function pendingCheckinKey(triggerMs: number, checkinId: string): string {
  const paddedMs = String(Math.max(0, Math.floor(triggerMs))).padStart(16, '0');
  return `${PENDING_CHECKIN_PREFIX}${paddedMs}:${checkinId}`;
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
    duration_minutes: durationMinutes,
    started_at: startedAt,
    ends_at: endsAt,
    timezone: timeInfo.timezone,
  };

  // Retain session for duration + 24 hours (minimum 24h)
  const ttlSeconds = Math.max(86400, Math.ceil(durationMinutes * 60) + 86400);
  await kv.put(`${SESSION_KEY_PREFIX}${sessionId}`, JSON.stringify(session), {
    expirationTtl: ttlSeconds,
  });

  const pacing = computePacingPhase(0, durationMs);

  return {
    ...session,
    now: startedAt,
    local_now: timeInfo.local_datetime,
    elapsed_seconds: 0,
    remaining_seconds: Math.round(durationMs / 1000),
    overtime_seconds: 0,
    ...pacing,
  };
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
    throw new TimeboxError(`Timebox session "${sessionId}" not found or expired.`, 404, 'SESSION_NOT_FOUND');
  }

  const session = JSON.parse(raw) as TimeboxSession;
  const startedMs = Date.parse(session.started_at);
  const endsMs = Date.parse(session.ends_at);
  const durationMs = Math.max(1, endsMs - startedMs);
  const elapsedMs = Math.max(0, now.getTime() - startedMs);
  const remainingMs = Math.max(0, endsMs - now.getTime());
  const overtimeMs = Math.max(0, now.getTime() - endsMs);

  const timezone = input.timezone || session.timezone || env.DEFAULT_TIMEZONE || 'UTC';
  const timeInfo = getTime(timezone, now);
  const pacing = computePacingPhase(elapsedMs, durationMs);

  return {
    ...session,
    now: now.toISOString(),
    local_now: timeInfo.local_datetime,
    elapsed_seconds: Math.floor(elapsedMs / 1000),
    remaining_seconds: Math.ceil(remainingMs / 1000),
    overtime_seconds: Math.floor(overtimeMs / 1000),
    ...pacing,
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
    ...(input.session_id?.trim() ? { session_id: input.session_id.trim() } : {}),
  };

  // Retain record for trigger delay + 7 days
  const ttlSeconds = Math.max(86400 * 7, Math.ceil((triggerMs - now.getTime()) / 1000) + 86400 * 7);

  await kv.put(`${CHECKIN_KEY_PREFIX}${checkinId}`, JSON.stringify(checkin), {
    expirationTtl: ttlSeconds,
  });
  await kv.put(pendingCheckinKey(triggerMs, checkinId), checkinId, {
    expirationTtl: ttlSeconds,
  });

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
      'Start a named timebox session with a fixed duration in minutes. Returns session_id, started_at, ends_at, and the initial 0-15% roadmap pacing phase.',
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
      'Check elapsed time, remaining time, percentage elapsed, current Timebox 2.0 pacing band (0-15% roadmap, 15-70% focus, 70-90% wrap-up, 90-100% finalization, 100% hard stop), and pacing guidance for an active session.',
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
      'Schedule a proactive future check-in notification (e.g. "remind me in 1 hour") with a 1-tap deep link back into ChatGPT, Claude, or Gemini.',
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
    default:
      throw new TimeboxError(`Unknown tool "${toolName}".`, 404, 'UNKNOWN_TOOL');
  }
}
