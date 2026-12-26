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

export type AIClient = 'chatgpt' | 'claude' | 'gemini';

export type AIProvider = 'openai' | 'claude' | 'gemini';

export type DeliveryMode = 'resume_link' | 'api_dispatch';

export type AlarmStatus = 'scheduled' | 'firing' | 'fired' | 'failed' | 'cancelled';

export type DispatchStatus = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';

export type LocalNotificationChannel = 'desktop' | 'terminal';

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
  hard_stop_notified_at?: string;
}

export interface TimeboxStatus extends Omit<TimeboxSession, 'hard_stop_notified_at'> {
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
  channel: LocalNotificationChannel;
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

export interface ScheduledAlarm {
  alarm_id: string;
  event: 'timebox.session.expired';
  session_id?: string;
  title: string;
  deadline_at: string;
  created_at: string;
  status: AlarmStatus;
  delivery_mode: DeliveryMode;
  target_ai: AIClient;
  auto_execute: boolean;
  notify_channels: string[];
  resume_token: string;
  resume_link: string;
  prompt: string;
  provider?: AIProvider;
  model?: string;
  max_tokens?: number;
  dispatch_id?: string;
  dedupe_id?: string;
  deduplicated?: boolean;
  engine: 'local_scheduler';
  attempts: number;
  max_retries: number;
  fired_at?: string;
  cancelled_at?: string;
  last_error?: string;
}

export interface RegisteredAIProvider {
  provider: AIProvider;
  enabled: boolean;
  auto_execute: boolean;
  model: string;
  max_tokens: number;
  max_dispatches: number;
  dispatches_used: number;
  key_ref: string;
  has_server_key: boolean;
  registered_at: string;
  updated_at: string;
}

export interface DispatchJob {
  dispatch_id: string;
  provider: AIProvider;
  model: string;
  delivery_mode: 'api_dispatch';
  status: DispatchStatus;
  auto_execute: boolean;
  max_tokens: number;
  prompt_preview: string;
  session_id?: string;
  alarm_id?: string;
  resume_token?: string;
  dedupe_id?: string;
  deduplicated?: boolean;
  created_at: string;
  started_at?: string;
  completed_at?: string;
  cancelled_at?: string;
  result_summary?: string;
  provider_response_id?: string;
  error?: string;
}

export interface ResumeContextResult {
  resume_token: string;
  valid: true;
  expires_at: string;
  runtime_state: RuntimeState;
  connection_state: RuntimeState;
  snapshot: ResumeSnapshot;
  resume_links: Record<AIClient, string>;
}

export interface TimeboxState {
  version: 1;
  sessions: Record<string, TimeboxSession>;
  checkins: Record<string, ScheduledCheckin>;
  resume_tokens?: Record<string, ResumeSnapshot>;
  alarms?: Record<string, ScheduledAlarm>;
  dispatches?: Record<string, DispatchJob>;
  providers?: Partial<Record<AIProvider, RegisteredAIProvider>>;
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
