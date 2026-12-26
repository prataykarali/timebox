import { describe, expect, it, vi } from 'vitest';
import {
  buildCheckinAlarmName,
  createLocalCheckin,
  parseCheckinIdFromAlarm,
  scheduleWorkerCheckin,
  testWorkerConnection,
} from '../src/core/checkin.js';
import {
  addCheckinRecord,
  loadCheckins,
  loadSettings,
  removeCheckinRecord,
  sanitizeWorkerUrl,
  saveSettings,
} from '../src/core/storage.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    async get(key) {
      if (typeof key === 'string') {
        return store.has(key) ? { [key]: store.get(key) } : {};
      }
      return Object.fromEntries(store.entries());
    },
    async set(obj) {
      for (const [k, v] of Object.entries(obj)) {
        store.set(k, v);
      }
    },
    async remove(key) {
      store.delete(key);
    },
  };
}

describe('storage & settings', () => {
  it('sanitizes Worker URLs and rejects insecure non-local URLs', () => {
    expect(sanitizeWorkerUrl('')).toBe('');
    expect(sanitizeWorkerUrl('https://timebox.demo.workers.dev///')).toBe(
      'https://timebox.demo.workers.dev',
    );
    expect(sanitizeWorkerUrl('http://localhost:8787/')).toBe('http://localhost:8787');
    expect(() => sanitizeWorkerUrl('http://example.com')).toThrow();
    expect(() => sanitizeWorkerUrl('not a url')).toThrow();
  });

  it('persists settings and check-in records', async () => {
    const storage = createMemoryStorage();
    const saved = await saveSettings(storage, {
      workerUrl: 'https://timebox.demo.workers.dev/',
      apiKey: '  secret-key  ',
      defaultClient: 'claude',
      defaultDuration: 45,
    });
    expect(saved.workerUrl).toBe('https://timebox.demo.workers.dev');
    expect(saved.apiKey).toBe('secret-key');
    expect(saved.defaultClient).toBe('claude');
    expect(saved.defaultDuration).toBe(45);

    const loaded = await loadSettings(storage);
    expect(loaded).toEqual(saved);
    expect(loaded.autoSendHardStop).toBe(true);

    // Toggle autoSendHardStop off and verify persistence
    const disabled = await saveSettings(storage, { autoSendHardStop: false });
    expect(disabled.autoSendHardStop).toBe(false);
    expect((await loadSettings(storage)).autoSendHardStop).toBe(false);

    // Toggle back on and verify non-boolean values fall back to default true
    const reEnabled = await saveSettings(storage, { autoSendHardStop: true });
    expect(reEnabled.autoSendHardStop).toBe(true);
    const sanitized = await saveSettings(storage, { autoSendHardStop: 'invalid' });
    expect(sanitized.autoSendHardStop).toBe(true);

    const c1 = createLocalCheckin({
      id: 'ext_1',
      message: 'Follow up on PR',
      delayMinutes: 30,
      aiClient: 'claude',
      nowMs: 1_700_000_000_000,
    });
    await addCheckinRecord(storage, c1);
    expect(await loadCheckins(storage)).toHaveLength(1);
    await removeCheckinRecord(storage, 'ext_1');
    expect(await loadCheckins(storage)).toHaveLength(0);
  });
});

describe('check-ins & Worker client', () => {
  it('round-trips alarm names and builds local check-in records', () => {
    const alarmName = buildCheckinAlarmName('ext_abc123');
    expect(parseCheckinIdFromAlarm(alarmName)).toBe('ext_abc123');
    expect(parseCheckinIdFromAlarm('other_alarm')).toBeNull();

    const nowMs = 1_700_000_000_000;
    const record = createLocalCheckin({
      id: 'ext_abc123',
      message: 'Ship Phase 3',
      delayMinutes: 60,
      aiClient: 'gemini',
      nowMs,
    });
    expect(record.triggerAtMs).toBe(nowMs + 60 * 60 * 1000);
    expect(record.deepLink).toMatch(/^https:\/\/gemini\.google\.com\/app\?q=/);
  });

  it('sends POST /api/checkins with Bearer auth to Timebox Worker', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ checkin_id: 'chk_999', status: 'scheduled' }),
    });

    const res = await scheduleWorkerCheckin({
      workerUrl: 'https://timebox.demo.workers.dev/',
      apiKey: 'my-token',
      message: 'Review architecture',
      prompt: 'Resume architecture review',
      delayMinutes: 45,
      aiClient: 'claude',
      fetchImpl: fetchMock,
    });

    expect(res.checkin_id).toBe('chk_999');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://timebox.demo.workers.dev/api/checkins',
      expect.objectContaining({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer my-token',
        },
      }),
    );
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body).toEqual({
      message: 'Review architecture',
      prompt: 'Resume architecture review',
      delay_minutes: 45,
      ai_client: 'claude',
    });
  });

  it('tests Worker /health endpoint and surfaces errors cleanly', async () => {
    const okFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ status: 'ok', service: 'timebox-server' }),
    });
    const okRes = await testWorkerConnection({
      workerUrl: 'https://timebox.demo.workers.dev',
      fetchImpl: okFetch,
    });
    expect(okRes.ok).toBe(true);
    expect(okRes.service).toBe('timebox-server');

    const failFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ error: 'Unauthorized' }),
    });
    await expect(
      testWorkerConnection({
        workerUrl: 'https://timebox.demo.workers.dev',
        fetchImpl: failFetch,
      }),
    ).rejects.toThrow('Unauthorized');
  });
});
