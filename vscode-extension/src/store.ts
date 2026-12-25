import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ScheduledCheckin, TimeboxSession, TimeboxState } from './types';

export interface StartSessionInput {
  title: string;
  durationMinutes: number;
  goal?: string;
  timezone?: string;
}

/**
 * Resolves the shared state file path in the same order as cli/src/store.ts:
 * 1. Explicit override (e.g. VS Code setting `timebox.stateFilePath`)
 * 2. `TIMEBOX_STATE_FILE` environment variable
 * 3. `~/.timebox/state.json`
 */
export function resolveStateFilePath(overridePath?: string): string {
  const fromOverride = overridePath?.trim();
  if (fromOverride) {
    return path.resolve(expandHomeDir(fromOverride));
  }
  const fromEnv = process.env.TIMEBOX_STATE_FILE?.trim();
  if (fromEnv) {
    return path.resolve(expandHomeDir(fromEnv));
  }
  return path.join(os.homedir(), '.timebox', 'state.json');
}

function expandHomeDir(inputPath: string): string {
  if (inputPath === '~') {
    return os.homedir();
  }
  if (inputPath.startsWith('~/') || inputPath.startsWith('~\\')) {
    return path.join(os.homedir(), inputPath.slice(2));
  }
  return inputPath;
}

export function emptyState(): TimeboxState {
  return {
    version: 1,
    sessions: {},
    checkins: {},
  };
}

/**
 * Defensively normalizes parsed JSON into a valid TimeboxState.
 * Preserves unknown fields on sessions and checkins for forward compatibility with CLI/MCP.
 */
export function normalizeState(raw: unknown): TimeboxState {
  if (!raw || typeof raw !== 'object') {
    return emptyState();
  }
  const obj = raw as Partial<TimeboxState>;
  const sessions =
    obj.sessions && typeof obj.sessions === 'object' && !Array.isArray(obj.sessions)
      ? ({ ...obj.sessions } as Record<string, TimeboxSession>)
      : {};
  const checkins =
    obj.checkins && typeof obj.checkins === 'object' && !Array.isArray(obj.checkins)
      ? ({ ...obj.checkins } as Record<string, ScheduledCheckin>)
      : {};

  return {
    version: 1,
    sessions,
    checkins,
  };
}

export function parseStateJson(content: string): TimeboxState {
  if (!content || !content.trim()) {
    return emptyState();
  }
  try {
    return normalizeState(JSON.parse(content));
  } catch {
    return emptyState();
  }
}

export function detectLocalTimezone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return tz && tz.trim() ? tz : 'UTC';
  } catch {
    return 'UTC';
  }
}

function generateSessionId(): string {
  return `tb_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
}

/**
 * File-backed JSON state store 100% schema-compatible with `cli/src/store.ts`.
 * Uses atomic temp-file + rename writes so state.json is never partially written.
 */
export class StateStore {
  public readonly filePath: string;

  constructor(overridePath?: string) {
    this.filePath = resolveStateFilePath(overridePath);
  }

  public load(): TimeboxState {
    if (!fs.existsSync(this.filePath)) {
      return emptyState();
    }
    try {
      const content = fs.readFileSync(this.filePath, 'utf8');
      return parseStateJson(content);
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

  public listSessions(): TimeboxSession[] {
    return Object.values(this.load().sessions);
  }

  public getSession(sessionId: string): TimeboxSession | undefined {
    return this.load().sessions[sessionId];
  }

  public startSession(input: StartSessionInput, now: Date = new Date()): TimeboxSession {
    const title = input.title.trim();
    if (!title) {
      throw new Error('Sprint title must be a non-empty string.');
    }

    const durationMinutes = Number(input.durationMinutes);
    if (!Number.isFinite(durationMinutes) || durationMinutes <= 0 || durationMinutes > 1440) {
      throw new Error('Sprint duration must be between 1 and 1440 minutes.');
    }

    const durationMs = Math.round(durationMinutes * 60 * 1000);
    const startedAt = now.toISOString();
    const endsAt = new Date(now.getTime() + durationMs).toISOString();
    const timezone = input.timezone?.trim() || detectLocalTimezone();

    const session: TimeboxSession = {
      session_id: generateSessionId(),
      title,
      ...(input.goal?.trim() ? { goal: input.goal.trim() } : {}),
      duration_minutes: durationMinutes,
      started_at: startedAt,
      ends_at: endsAt,
      timezone,
    };

    const state = this.load();
    state.sessions[session.session_id] = session;
    this.save(state);

    return session;
  }

  /**
   * Marks a sprint as wrapped up / complete in the shared state file.
   * Clamps `ends_at` to `now` if still running and sets `hard_stop_notified_at`
   * so the CLI / MCP scheduler also recognizes it as completed.
   */
  public completeSession(sessionId: string, now: Date = new Date()): TimeboxSession | undefined {
    const state = this.load();
    const existing = state.sessions[sessionId];
    if (!existing) {
      return undefined;
    }

    const nowIso = now.toISOString();
    const endsMs = Date.parse(existing.ends_at);
    const updatedEndsAt =
      !Number.isNaN(endsMs) && endsMs > now.getTime() ? nowIso : existing.ends_at;

    const updated: TimeboxSession = {
      ...existing,
      ends_at: updatedEndsAt,
      hard_stop_notified_at: existing.hard_stop_notified_at ?? nowIso,
      completed_at: nowIso,
    };

    state.sessions[sessionId] = updated;
    this.save(state);
    return updated;
  }

  /**
   * Removes a sprint from the shared state file (Cancel / Reset Sprint).
   */
  public cancelSession(sessionId: string): boolean {
    const state = this.load();
    if (!(sessionId in state.sessions)) {
      return false;
    }
    delete state.sessions[sessionId];
    this.save(state);
    return true;
  }
}

/**
 * Watches the parent directory of `state.json` via `fs.watch` so atomic
 * temp-file + rename writes from CLI/MCP tools are detected reliably across platforms.
 * If the directory does not exist yet, retries lazily via `ensureWatching()`.
 */
export class StateFileWatcher {
  private watcher: fs.FSWatcher | null = null;
  private debounceTimer: NodeJS.Timeout | null = null;
  private disposed = false;

  constructor(
    private readonly filePath: string,
    private readonly onChange: () => void,
    private readonly debounceMs = 100,
  ) {}

  public start(): void {
    this.ensureWatching();
  }

  public ensureWatching(): boolean {
    if (this.disposed) {
      return false;
    }
    if (this.watcher) {
      return true;
    }

    const dir = path.dirname(this.filePath);
    const targetName = path.basename(this.filePath);

    if (!fs.existsSync(dir)) {
      return false;
    }

    try {
      this.watcher = fs.watch(dir, (_eventType, filename) => {
        if (this.disposed) {
          return;
        }
        // On some platforms filename may be null; ignore obvious temp files.
        if (filename && filename.endsWith('.tmp')) {
          return;
        }
        if (filename && filename !== targetName) {
          return;
        }
        this.scheduleNotify();
      });

      this.watcher.on('error', () => {
        this.closeWatcher();
      });

      return true;
    } catch {
      this.closeWatcher();
      return false;
    }
  }

  private scheduleNotify(): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }
    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null;
      if (!this.disposed) {
        this.onChange();
      }
    }, this.debounceMs);
  }

  private closeWatcher(): void {
    if (this.watcher) {
      try {
        this.watcher.close();
      } catch {
        // Ignore close errors during cleanup
      }
      this.watcher = null;
    }
  }

  public dispose(): void {
    this.disposed = true;
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    this.closeWatcher();
  }
}
