export type PacingPhase = 'roadmap' | 'focus' | 'wrapup' | 'finalization' | 'hard_stop';

export type PacingBand = '0-15%' | '15-70%' | '70-90%' | '90-100%' | '100%';

export type StatusBarUrgency = 'calm' | 'warm' | 'urgent' | 'hard_stop';

export type MilestoneThreshold = 70 | 90 | 100;

export type AIClient = 'chatgpt' | 'claude' | 'gemini';

export type LocalNotificationChannel = 'desktop' | 'terminal';

export type CheckinStatus = 'scheduled' | 'sent' | 'cancelled' | 'failed';

/**
 * Schema-compatible with cli/src/types.ts TimeboxSession.
 * Optional `completed_at` marks sessions explicitly wrapped up in the IDE
 * without breaking CLI / MCP compatibility.
 */
export interface TimeboxSession {
  session_id: string;
  title: string;
  goal?: string;
  duration_minutes: number;
  started_at: string;
  ends_at: string;
  timezone: string;
  hard_stop_notified_at?: string;
  completed_at?: string;
}

/**
 * Schema-compatible with cli/src/types.ts ScheduledCheckin.
 */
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
  sent_at?: string;
  cancelled_at?: string;
  error?: string;
}

/**
 * Schema-compatible with cli/src/types.ts TimeboxState (~/.timebox/state.json).
 */
export interface TimeboxState {
  version: 1;
  sessions: Record<string, TimeboxSession>;
  checkins: Record<string, ScheduledCheckin>;
}

export interface PacingInfo {
  phase: PacingPhase;
  phase_band: PacingBand;
  phase_label: string;
  percent_elapsed: number;
  is_overtime: boolean;
  guidance: string;
  next_action: string;
}

export interface SprintSnapshot {
  session: TimeboxSession;
  now: Date;
  elapsedSeconds: number;
  remainingSeconds: number;
  overtimeSeconds: number;
  durationSeconds: number;
  percentElapsed: number;
  phase: PacingPhase;
  phaseBand: PacingBand;
  phaseLabel: string;
  urgency: StatusBarUrgency;
  isOvertime: boolean;
  guidance: string;
  nextAction: string;
}

export interface SprintPreset {
  id: string;
  label: string;
  description: string;
  detail: string;
  durationMinutes: number | null;
  defaultTitle?: string;
}
