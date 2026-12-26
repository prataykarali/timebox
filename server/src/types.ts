import type {
  CanonicalPacingPhase,
  HonestCompletionState,
  PacingBand,
  PacingPhase,
  ResumeSnapshot,
  RuntimeState,
  ScopeLadderTier,
  TaskProfile,
} from './protocol.js';

export type {
  CanonicalPacingPhase,
  HonestCompletionDefinition,
  HonestCompletionState,
  InterruptionAction,
  PacingBand,
  PacingInfo,
  PacingPhase,
  ResumeSnapshot,
  RuntimeState,
  RuntimeStateInput,
  ScopeLadderDefinition,
  ScopeLadderTier,
  TangentBucket,
  TaskProfile,
  TaskProfileDefinition,
} from './protocol.js';

export {
  CANONICAL_TO_PHASE,
  CANONICAL_V2_PHASES,
  HONEST_COMPLETION_DEFINITIONS,
  HONEST_COMPLETION_STATES,
  INTERRUPTION_ACTIONS,
  PACING_BANDS,
  PACING_PHASES,
  PHASE_THRESHOLDS,
  PHASE_TO_CANONICAL,
  RUNTIME_STATES,
  SCOPE_LADDER_DEFINITIONS,
  SCOPE_LADDER_TIERS,
  TANGENT_BUCKETS,
  TASK_PROFILE_DEFINITIONS,
  TASK_PROFILES,
  TIMEBOX_PROTOCOL_VERSION,
  computeRuntimeState,
  formatRemainingShort,
  formatTimeboxHeader,
  fromCanonicalPhase,
  isHonestCompletionState,
  isInterruptionAction,
  isPacingPhase,
  isRuntimeState,
  isScopeLadderTier,
  isTangentBucket,
  isTaskProfile,
  normalizeHonestCompletionState,
  normalizeScopeLadderTier,
  normalizeTaskProfile,
  toCanonicalPhase,
} from './protocol.js';

export interface Env {
  TIMEBOX_KV: KVNamespace;
  TIMEBOX_API_KEY?: string;
  DEFAULT_TIMEZONE?: string;
  DEFAULT_AI_CLIENT?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  DISCORD_WEBHOOK_URL?: string;
  NTFY_URL?: string;
  WEBHOOK_URL?: string;
  WEBHOOK_AUTH_HEADER?: string;
}

export type AIClient = 'chatgpt' | 'claude' | 'gemini';

export type NotificationChannel = 'telegram' | 'discord' | 'ntfy' | 'webhook';

export interface TimeResult {
  utc: string;
  unix_seconds: number;
  timezone: string;
  local_time: string;
  local_date: string;
  local_datetime: string;
  utc_offset: string;
}

export interface CompletionSummary {
  completed: string[];
  unfinished: string[];
  decisions: string[];
  next_action: string;
}

export interface TimeboxSession {
  session_id: string;
  title: string;
  goal?: string;
  objective?: string;
  definition_of_done?: string;
  scope_level?: ScopeLadderTier;
  profile?: TaskProfile;
  duration_minutes: number;
  started_at: string;
  ends_at: string;
  timezone: string;
  paused?: boolean;
  paused_at?: string;
  total_paused_ms?: number;
  extended_minutes?: number;
  replan_count?: number;
  last_replanned_at?: string;
  finished?: boolean;
  finished_at?: string;
  honest_completion?: HonestCompletionState;
  completion_summary?: CompletionSummary;
  resume_token?: string;
}

export interface TimeboxStatus extends TimeboxSession {
  objective: string;
  scope_level: ScopeLadderTier;
  profile: TaskProfile;
  now: string;
  server_now: string;
  local_now: string;
  elapsed_seconds: number;
  remaining_seconds: number;
  overtime_seconds: number;
  percent_elapsed: number;
  elapsed_percent: number;
  phase: PacingPhase;
  canonical_phase: CanonicalPacingPhase;
  phase_band: PacingBand;
  phase_label: string;
  is_overtime: boolean;
  paused: boolean;
  finished: boolean;
  runtime_state: RuntimeState;
  connection_state: RuntimeState;
  status_header: string;
  guidance: string;
  next_action: string;
}

export interface FinishTimeboxResult {
  session_id: string;
  title: string;
  objective: string;
  definition_of_done?: string;
  scope_level: ScopeLadderTier;
  profile: TaskProfile;
  finished: true;
  finished_at: string;
  server_now: string;
  honest_completion: HonestCompletionState;
  honest_completion_label: string;
  verified: boolean;
  runtime_state: RuntimeState;
  connection_state: RuntimeState;
  status_header: string;
  summary: CompletionSummary;
  resume_token?: string;
  resume_expires_at?: string;
  resume_snapshot?: ResumeSnapshot;
}

export interface CreateResumeSnapshotResult {
  resume_token: string;
  expires_at: string;
  runtime_state: RuntimeState;
  connection_state: RuntimeState;
  snapshot: ResumeSnapshot;
}

export interface ResumeTimeboxResult {
  resume_token: string;
  resumed: true;
  runtime_state: RuntimeState;
  connection_state: RuntimeState;
  snapshot: ResumeSnapshot;
  session?: TimeboxStatus;
}

export type CheckinStatus = 'scheduled' | 'sent' | 'cancelled' | 'failed';

export interface ScheduledCheckin {
  checkin_id: string;
  message: string;
  prompt: string;
  trigger_at: string;
  created_at: string;
  ai_client: AIClient;
  channel: NotificationChannel;
  target?: string;
  deep_link: string;
  status: CheckinStatus;
  session_id?: string;
  dedupe_id?: string;
  deduplicated?: boolean;
  sent_at?: string;
  cancelled_at?: string;
  error?: string;
}

export interface CheckinDeliverySummary {
  checked: number;
  due: number;
  delivered: number;
  failed: number;
}

export class TimeboxError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly runtimeState?: RuntimeState;

  constructor(message: string, statusCode = 400, code = 'BAD_REQUEST', runtimeState?: RuntimeState) {
    super(message);
    this.name = 'TimeboxError';
    this.statusCode = statusCode;
    this.code = code;
    this.runtimeState = runtimeState;
  }
}

export interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}
