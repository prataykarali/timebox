import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  AIProvider,
  DispatchJob,
  RegisteredAIProvider,
  ResumeSnapshot,
  ScheduledAlarm,
  ScheduledCheckin,
  TimeboxSession,
  TimeboxState,
} from './types.js';

export function resolveStateFilePath(overridePath?: string): string {
  const fromOverride = overridePath?.trim();
  if (fromOverride) {
    return path.resolve(fromOverride);
  }
  const fromEnv = process.env.TIMEBOX_STATE_FILE?.trim();
  if (fromEnv) {
    return path.resolve(fromEnv);
  }
  return path.join(os.homedir(), '.timebox', 'state.json');
}

function emptyState(): TimeboxState {
  return {
    version: 1,
    sessions: {},
    checkins: {},
  };
}

function normalizeState(raw: unknown): TimeboxState {
  if (!raw || typeof raw !== 'object') {
    return emptyState();
  }
  const obj = raw as Partial<TimeboxState>;
  const sessions =
    obj.sessions && typeof obj.sessions === 'object' && !Array.isArray(obj.sessions)
      ? (obj.sessions as Record<string, TimeboxSession>)
      : {};
  const checkins =
    obj.checkins && typeof obj.checkins === 'object' && !Array.isArray(obj.checkins)
      ? (obj.checkins as Record<string, ScheduledCheckin>)
      : {};
  const hasResumeTokens =
    obj.resume_tokens && typeof obj.resume_tokens === 'object' && !Array.isArray(obj.resume_tokens);
  const hasAlarms = obj.alarms && typeof obj.alarms === 'object' && !Array.isArray(obj.alarms);
  const hasDispatches =
    obj.dispatches && typeof obj.dispatches === 'object' && !Array.isArray(obj.dispatches);
  const hasProviders =
    obj.providers && typeof obj.providers === 'object' && !Array.isArray(obj.providers);
  return {
    version: 1,
    sessions,
    checkins,
    ...(hasResumeTokens
      ? { resume_tokens: obj.resume_tokens as Record<string, ResumeSnapshot> }
      : {}),
    ...(hasAlarms ? { alarms: obj.alarms as Record<string, ScheduledAlarm> } : {}),
    ...(hasDispatches ? { dispatches: obj.dispatches as Record<string, DispatchJob> } : {}),
    ...(hasProviders
      ? { providers: obj.providers as Partial<Record<AIProvider, RegisteredAIProvider>> }
      : {}),
  };
}

/**
 * File-backed JSON state store for local Timebox sessions and scheduled check-ins.
 * Uses atomic temp-file + rename writes so state.json is never partially written.
 */
export class StateStore {
  public readonly filePath: string;

  constructor(filePath?: string) {
    this.filePath = resolveStateFilePath(filePath);
  }

  public load(): TimeboxState {
    if (!fs.existsSync(this.filePath)) {
      return emptyState();
    }

    try {
      const content = fs.readFileSync(this.filePath, 'utf8');
      if (!content.trim()) {
        return emptyState();
      }
      return normalizeState(JSON.parse(content));
    } catch {
      return emptyState();
    }
  }

  public save(state: TimeboxState): void {
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });

    const tmpSuffix = `${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    const tmpPath = `${this.filePath}.${tmpSuffix}`;
    const serialized = `${JSON.stringify(state, null, 2)}\n`;

    fs.writeFileSync(tmpPath, serialized, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, this.filePath);
  }

  public getSession(sessionId: string): TimeboxSession | undefined {
    const state = this.load();
    return state.sessions[sessionId];
  }

  public putSession(session: TimeboxSession): void {
    const state = this.load();
    state.sessions[session.session_id] = session;
    this.save(state);
  }

  public listSessions(): TimeboxSession[] {
    const state = this.load();
    return Object.values(state.sessions);
  }

  public getCheckin(checkinId: string): ScheduledCheckin | undefined {
    const state = this.load();
    return state.checkins[checkinId];
  }

  public putCheckin(checkin: ScheduledCheckin): void {
    const state = this.load();
    state.checkins[checkin.checkin_id] = checkin;
    this.save(state);
  }

  public listCheckins(): ScheduledCheckin[] {
    const state = this.load();
    return Object.values(state.checkins);
  }

  public getResumeSnapshot(token: string): ResumeSnapshot | undefined {
    const state = this.load();
    return state.resume_tokens?.[token];
  }

  public putResumeSnapshot(token: string, snapshot: ResumeSnapshot): void {
    const state = this.load();
    if (!state.resume_tokens) {
      state.resume_tokens = {};
    }
    state.resume_tokens[token] = snapshot;
    this.save(state);
  }

  public deleteResumeSnapshot(token: string): void {
    const state = this.load();
    if (state.resume_tokens && token in state.resume_tokens) {
      delete state.resume_tokens[token];
      this.save(state);
    }
  }

  public getAlarm(alarmId: string): ScheduledAlarm | undefined {
    const state = this.load();
    return state.alarms?.[alarmId];
  }

  public putAlarm(alarm: ScheduledAlarm): void {
    const state = this.load();
    if (!state.alarms) {
      state.alarms = {};
    }
    state.alarms[alarm.alarm_id] = alarm;
    this.save(state);
  }

  public listAlarms(): ScheduledAlarm[] {
    const state = this.load();
    return Object.values(state.alarms ?? {});
  }

  public getDispatch(dispatchId: string): DispatchJob | undefined {
    const state = this.load();
    return state.dispatches?.[dispatchId];
  }

  public putDispatch(job: DispatchJob): void {
    const state = this.load();
    if (!state.dispatches) {
      state.dispatches = {};
    }
    state.dispatches[job.dispatch_id] = job;
    this.save(state);
  }

  public listDispatches(): DispatchJob[] {
    const state = this.load();
    return Object.values(state.dispatches ?? {});
  }

  public getProvider(provider: AIProvider): RegisteredAIProvider | undefined {
    const state = this.load();
    return state.providers?.[provider];
  }

  public putProvider(record: RegisteredAIProvider): void {
    const state = this.load();
    if (!state.providers) {
      state.providers = {};
    }
    state.providers[record.provider] = record;
    this.save(state);
  }
}
