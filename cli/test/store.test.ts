import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { StateStore, resolveStateFilePath } from '../src/store.js';

const tempDirs: string[] = [];

function makeTempFile(name = 'state.json'): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'timebox-store-test-'));
  tempDirs.push(dir);
  return path.join(dir, 'nested', name);
}

afterEach(() => {
  delete process.env.TIMEBOX_STATE_FILE;
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('StateStore', () => {
  it('resolves state path from override, TIMEBOX_STATE_FILE env, or default ~/.timebox/state.json', () => {
    expect(resolveStateFilePath('/tmp/custom-state.json')).toBe(path.resolve('/tmp/custom-state.json'));

    process.env.TIMEBOX_STATE_FILE = '/tmp/env-state.json';
    expect(resolveStateFilePath()).toBe(path.resolve('/tmp/env-state.json'));

    delete process.env.TIMEBOX_STATE_FILE;
    expect(resolveStateFilePath()).toBe(path.join(os.homedir(), '.timebox', 'state.json'));
  });

  it('returns empty state when state file does not exist yet', () => {
    const store = new StateStore(makeTempFile());
    expect(store.load()).toEqual({ version: 1, sessions: {}, checkins: {} });
  });

  it('creates parent directories and persists sessions & check-ins across reloads', () => {
    const filePath = makeTempFile();
    const store1 = new StateStore(filePath);

    store1.putSession({
      session_id: 'tb_1234567890ab',
      title: 'Deep Work',
      goal: 'Ship CLI',
      duration_minutes: 25,
      started_at: '2026-01-01T10:00:00.000Z',
      ends_at: '2026-01-01T10:25:00.000Z',
      timezone: 'UTC',
    });

    store1.putCheckin({
      checkin_id: 'chk_1234567890ab',
      message: 'Review PR',
      prompt: 'Timebox check-in: Review PR',
      trigger_at: '2026-01-01T11:00:00.000Z',
      created_at: '2026-01-01T10:00:00.000Z',
      ai_client: 'claude',
      channel: 'desktop',
      deep_link: 'https://claude.ai/new?q=Timebox',
      status: 'scheduled',
    });

    expect(fs.existsSync(filePath)).toBe(true);

    // Reload from disk with a fresh StateStore instance
    const store2 = new StateStore(filePath);
    expect(store2.getSession('tb_1234567890ab')?.title).toBe('Deep Work');
    expect(store2.getCheckin('chk_1234567890ab')?.message).toBe('Review PR');
    expect(store2.listSessions()).toHaveLength(1);
    expect(store2.listCheckins()).toHaveLength(1);
  });

  it('recovers gracefully from malformed JSON in state file', () => {
    const filePath = makeTempFile();
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, '{not-valid-json', 'utf8');

    const store = new StateStore(filePath);
    expect(store.load()).toEqual({ version: 1, sessions: {}, checkins: {} });
  });
});
