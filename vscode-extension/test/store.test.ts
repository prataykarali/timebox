import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { parseStateJson, resolveStateFilePath, StateFileWatcher, StateStore } from '../src/store';
import { TimeboxState } from '../src/types';

const tempDirs: string[] = [];

function createTempStateFile(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'timebox-vscode-test-'));
  tempDirs.push(dir);
  return path.join(dir, '.timebox', 'state.json');
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('resolveStateFilePath', () => {
  it('respects explicit override, then TIMEBOX_STATE_FILE, then ~/.timebox/state.json', () => {
    const prevEnv = process.env.TIMEBOX_STATE_FILE;
    try {
      delete process.env.TIMEBOX_STATE_FILE;
      expect(resolveStateFilePath()).toBe(path.join(os.homedir(), '.timebox', 'state.json'));

      process.env.TIMEBOX_STATE_FILE = '/tmp/custom-env-state.json';
      expect(resolveStateFilePath()).toBe(path.resolve('/tmp/custom-env-state.json'));

      expect(resolveStateFilePath('/tmp/override-state.json')).toBe(
        path.resolve('/tmp/override-state.json'),
      );
    } finally {
      if (prevEnv === undefined) {
        delete process.env.TIMEBOX_STATE_FILE;
      } else {
        process.env.TIMEBOX_STATE_FILE = prevEnv;
      }
    }
  });
});

describe('parseStateJson', () => {
  it('returns empty v1 state for empty or malformed JSON', () => {
    expect(parseStateJson('')).toEqual({ version: 1, sessions: {}, checkins: {} });
    expect(parseStateJson('{not valid json')).toEqual({ version: 1, sessions: {}, checkins: {} });
    expect(parseStateJson('null')).toEqual({ version: 1, sessions: {}, checkins: {} });
  });

  it('parses CLI-formatted state.json preserving sessions and checkins', () => {
    const raw: TimeboxState = {
      version: 1,
      sessions: {
        tb_1234567890ab: {
          session_id: 'tb_1234567890ab',
          title: 'CLI Sprint',
          duration_minutes: 25,
          started_at: '2026-12-25T10:00:00.000Z',
          ends_at: '2026-12-25T10:25:00.000Z',
          timezone: 'UTC',
        },
      },
      checkins: {
        chk_1234567890ab: {
          checkin_id: 'chk_1234567890ab',
          message: 'Review PR #42',
          prompt: 'Time to review PR #42',
          trigger_at: '2026-12-25T11:00:00.000Z',
          created_at: '2026-12-25T10:00:00.000Z',
          ai_client: 'claude',
          channel: 'desktop',
          deep_link: 'https://claude.ai/new?q=test',
          status: 'scheduled',
        },
      },
    };

    const parsed = parseStateJson(JSON.stringify(raw));
    expect(parsed.version).toBe(1);
    expect(parsed.sessions['tb_1234567890ab']?.title).toBe('CLI Sprint');
    expect(parsed.checkins['chk_1234567890ab']?.message).toBe('Review PR #42');
  });
});

describe('StateStore', () => {
  it('starts, completes, and cancels sessions while preserving CLI checkins', () => {
    const filePath = createTempStateFile();
    const store = new StateStore(filePath);

    // Pre-populate a CLI checkin to verify it is never clobbered.
    store.save({
      version: 1,
      sessions: {},
      checkins: {
        chk_keep: {
          checkin_id: 'chk_keep',
          message: 'Keep me',
          prompt: 'Keep me',
          trigger_at: '2026-12-25T12:00:00.000Z',
          created_at: '2026-12-25T10:00:00.000Z',
          ai_client: 'chatgpt',
          channel: 'desktop',
          deep_link: 'https://chatgpt.com/',
          status: 'scheduled',
        },
      },
    });

    const startNow = new Date('2026-12-25T10:00:00.000Z');
    const created = store.startSession(
      {
        title: 'Deep Work',
        durationMinutes: 25,
        goal: 'Finish state store tests',
        timezone: 'UTC',
      },
      startNow,
    );

    expect(created.session_id).toMatch(/^tb_[0-9a-f]{12}$/);
    expect(created.started_at).toBe('2026-12-25T10:00:00.000Z');
    expect(created.ends_at).toBe('2026-12-25T10:25:00.000Z');
    expect(created.goal).toBe('Finish state store tests');

    // Reload from disk and verify schema + checkins preservation.
    const reloaded = store.load();
    expect(reloaded.version).toBe(1);
    expect(reloaded.sessions[created.session_id]?.title).toBe('Deep Work');
    expect(reloaded.checkins['chk_keep']?.message).toBe('Keep me');

    // Wrap up early -> clamps ends_at and sets completed_at + hard_stop_notified_at.
    const wrapNow = new Date('2026-12-25T10:18:00.000Z');
    const completed = store.completeSession(created.session_id, wrapNow);
    expect(completed?.ends_at).toBe('2026-12-25T10:18:00.000Z');
    expect(completed?.completed_at).toBe('2026-12-25T10:18:00.000Z');
    expect(completed?.hard_stop_notified_at).toBe('2026-12-25T10:18:00.000Z');

    // Cancel removes the session cleanly.
    expect(store.cancelSession(created.session_id)).toBe(true);
    expect(store.getSession(created.session_id)).toBeUndefined();
    expect(store.load().checkins['chk_keep']?.message).toBe('Keep me');
  });

  it('rejects invalid titles and durations', () => {
    const store = new StateStore(createTempStateFile());
    expect(() => store.startSession({ title: '   ', durationMinutes: 25 })).toThrow();
    expect(() => store.startSession({ title: 'Sprint', durationMinutes: 0 })).toThrow();
    expect(() => store.startSession({ title: 'Sprint', durationMinutes: 2000 })).toThrow();
  });
});

describe('StateFileWatcher', () => {
  it('detects atomic rename writes to state.json', async () => {
    const filePath = createTempStateFile();
    const store = new StateStore(filePath);
    store.save({ version: 1, sessions: {}, checkins: {} });

    let changeCount = 0;
    const changed = new Promise<void>((resolve) => {
      const watcher = new StateFileWatcher(
        filePath,
        () => {
          changeCount += 1;
          watcher.dispose();
          resolve();
        },
        30,
      );
      watcher.start();

      // Trigger an atomic temp-file + rename write via StateStore.
      setTimeout(() => {
        store.startSession({ title: 'Watcher Sync Test', durationMinutes: 15 });
      }, 40);
    });

    await Promise.race([
      changed,
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('StateFileWatcher did not fire in time')), 3000),
      ),
    ]);

    expect(changeCount).toBeGreaterThanOrEqual(1);
  });
});
