import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ScheduledCheckin, TimeboxSession, TimeboxState } from './types.js';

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
  return {
    version: 1,
    sessions,
    checkins,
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
}
