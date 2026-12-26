import crypto from 'node:crypto';
import { buildCheckinPrompt, buildDeepLink, normalizeAIClient } from './deeplink.js';
import { StateStore } from './store.js';
import { computePacingPhase, getTime } from './time.js';
import {
  AIClient,
  LocalNotificationChannel,
  ScheduledCheckin,
  TimeResult,
  TimeboxError,
  TimeboxSession,
  TimeboxStatus,
} from './types.js';

const VALID_LOCAL_CHANNELS = new Set<string>(['desktop', 'terminal', 'auto']);

function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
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
    duration_minutes: durationMinutes,
    started_at: startedAt,
    ends_at: endsAt,
    timezone: timeInfo.timezone,
  };

  store.putSession(session);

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
    throw new TimeboxError(`Timebox session "${sessionId}" not found or expired.`, 404, 'SESSION_NOT_FOUND');
  }

  const startedMs = Date.parse(session.started_at);
  const endsMs = Date.parse(session.ends_at);
  const durationMs = Math.max(1, endsMs - startedMs);
  const elapsedMs = Math.max(0, now.getTime() - startedMs);
  const remainingMs = Math.max(0, endsMs - now.getTime());
  const overtimeMs = Math.max(0, now.getTime() - endsMs);

  const timezone = input.timezone || session.timezone || getDefaultTimezone(config);
  const timeInfo = getTime(timezone, now);
  const pacing = computePacingPhase(elapsedMs, durationMs);

  const { hard_stop_notified_at: _notified, ...publicSession } = session;

  return {
    ...publicSession,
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
    ...(input.session_id?.trim() ? { session_id: input.session_id.trim() } : {}),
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
      'Schedule a local proactive future check-in notification (e.g. "remind me in 1 hour") with a 1-tap deep link back into ChatGPT, Claude, or Gemini.',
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

export function dispatchTool(
  store: StateStore,
  toolName: string,
  args: Record<string, unknown> = {},
  now: Date = new Date(),
  config?: ToolEnvConfig,
): unknown {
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
    default:
      throw new TimeboxError(`Unknown tool "${toolName}".`, 404, 'UNKNOWN_TOOL');
  }
}
