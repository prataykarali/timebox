import { describe, expect, it, vi } from 'vitest';
import {
  buildSafeResumeLink,
  cancelRelayDispatch,
  createRelayController,
  getDispatchStatus,
  isSecretFreeUrl,
  loadRelayConfig,
  redactRelaySecrets,
  saveRelayConfig,
  scheduleRelayAlarm,
} from '../src/core/relay.js';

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

describe('Timebox Relay client & guardrails', () => {
  const nowMs = 1_800_000_000_000;
  const futureDeadline = new Date(nowMs + 25 * 60 * 1000).toISOString();

  it('defaults safely to delivery_mode="resume_link" and works in local-only mode without a server URL', async () => {
    const fetchMock = vi.fn();
    const alarm = await scheduleRelayAlarm({
      sessionId: 'tb_sess_local_1',
      title: 'Finish PR 2 unit tests',
      deadlineAt: futureDeadline,
      dedupeId: 'dedupe_local_1',
      targetAi: 'claude',
      nowMs,
      fetchImpl: fetchMock,
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(alarm.mode).toBe('local');
    expect(alarm.delivery_mode).toBe('resume_link');
    expect(alarm.auto_execute).toBe(false);
    expect(alarm.target_ai).toBe('claude');
    expect(alarm.resume_link).toMatch(/^https:\/\/claude\.ai\/new\?q=/);
    expect(isSecretFreeUrl(alarm.resume_link)).toBe(true);
  });

  it('enforces explicit opt-in guardrail: rejects api_dispatch without auto_execute: true', async () => {
    const fetchMock = vi.fn();
    await expect(
      scheduleRelayAlarm({
        workerUrl: 'https://timebox.demo.workers.dev',
        apiKey: 'relay-secret-token-1234',
        sessionId: 'tb_sess_2',
        deadlineAt: futureDeadline,
        targetAi: 'chatgpt',
        deliveryMode: 'api_dispatch',
        autoExecute: false,
        nowMs,
        fetchImpl: fetchMock,
      }),
    ).rejects.toMatchObject({ code: 'OPT_IN_REQUIRED' });

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects api_dispatch in local-only mode when no Relay Worker URL is configured', async () => {
    await expect(
      scheduleRelayAlarm({
        workerUrl: '',
        sessionId: 'tb_sess_3',
        deadlineAt: futureDeadline,
        deliveryMode: 'api_dispatch',
        autoExecute: true,
        nowMs,
      }),
    ).rejects.toMatchObject({ code: 'RELAY_URL_REQUIRED' });
  });

  it('calls POST /api/alarms with Authorization header (never in URL) for schedule_alarm', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        alarm_id: 'alm_server_123',
        session_id: 'tb_sess_4',
        dedupe_id: 'dedupe_4',
        title: 'Ship Relay',
        deadline_at: futureDeadline,
        status: 'scheduled',
        delivery_mode: 'api_dispatch',
        target_ai: 'gemini',
        auto_execute: true,
        provider: 'gemini',
        model: 'gemini-2.5-flash',
        dispatch_id: 'dsp_server_456',
        resume_token: 'tb_res_opaqueToken1234567890',
        resume_link: 'https://gemini.google.com/app?q=Continue%20tb_res_opaqueToken1234567890',
      }),
    });

    const alarm = await scheduleRelayAlarm({
      workerUrl: 'https://timebox.demo.workers.dev/',
      apiKey: 'my-secret-relay-key',
      sessionId: 'tb_sess_4',
      title: 'Ship Relay',
      deadlineAt: futureDeadline,
      dedupeId: 'dedupe_4',
      targetAi: 'gemini',
      deliveryMode: 'api_dispatch',
      autoExecute: true,
      nowMs,
      fetchImpl: fetchMock,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, init] = fetchMock.mock.calls[0];
    expect(calledUrl).toBe('https://timebox.demo.workers.dev/api/alarms');
    expect(calledUrl).not.toContain('my-secret-relay-key');
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({
      'Content-Type': 'application/json',
      Authorization: 'Bearer my-secret-relay-key',
    });

    const sentBody = JSON.parse(init.body);
    expect(sentBody).toMatchObject({
      session_id: 'tb_sess_4',
      deadline_at: futureDeadline,
      dedupe_id: 'dedupe_4',
      target_ai: 'gemini',
      delivery_mode: 'api_dispatch',
      auto_execute: true,
    });

    expect(alarm.mode).toBe('relay');
    expect(alarm.alarm_id).toBe('alm_server_123');
    expect(alarm.dispatch_id).toBe('dsp_server_456');
    expect(alarm.provider).toBe('gemini');
    expect(alarm.model).toBe('gemini-2.5-flash');
  });

  it('calls GET /api/dispatch/{dispatch_id} and normalizes live status & metadata', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        dispatch_id: 'dsp_789',
        status: 'completed',
        provider: 'claude',
        model: 'claude-3-5-haiku-latest',
        delivery_mode: 'api_dispatch',
        result_summary: 'Recap generated cleanly.',
      }),
    });

    const status = await getDispatchStatus({
      workerUrl: 'https://timebox.demo.workers.dev',
      apiKey: 'relay-key-99',
      dispatchId: 'dsp_789',
      fetchImpl: fetchMock,
    });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://timebox.demo.workers.dev/api/dispatch/dsp_789',
      expect.objectContaining({
        method: 'GET',
        headers: { Authorization: 'Bearer relay-key-99' },
      }),
    );
    expect(status.status).toBe('completed');
    expect(status.provider).toBe('claude');
    expect(status.model).toBe('claude-3-5-haiku-latest');
    expect(status.result_summary).toBe('Recap generated cleanly.');
  });

  it('calls DELETE /api/dispatch/{dispatch_id} for cancel_dispatch and supports local-only cancel', async () => {
    const localCancel = await cancelRelayDispatch({
      workerUrl: '',
      alarmId: 'alm_local_99',
    });
    expect(localCancel).toMatchObject({
      mode: 'local',
      cancelled: true,
      status: 'cancelled',
    });

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        cancelled: true,
        status: 'cancelled',
        dispatch: { dispatch_id: 'dsp_789', status: 'cancelled' },
      }),
    });

    const serverCancel = await cancelRelayDispatch({
      workerUrl: 'https://timebox.demo.workers.dev',
      apiKey: 'relay-key-99',
      dispatchId: 'dsp_789',
      fetchImpl: fetchMock,
    });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://timebox.demo.workers.dev/api/dispatch/dsp_789',
      expect.objectContaining({
        method: 'DELETE',
        headers: { Authorization: 'Bearer relay-key-99' },
      }),
    );
    expect(serverCancel.cancelled).toBe(true);
    expect(serverCancel.status).toBe('cancelled');
  });

  it('redacts secrets and guarantees secret-free URLs & local storage config', async () => {
    const storage = createMemoryStorage();
    await saveRelayConfig(storage, {
      workerUrl: 'https://timebox.demo.workers.dev///',
      apiKey: '  tb_secret_api_key_abc123  ',
    });
    const loaded = await loadRelayConfig(storage);
    expect(loaded).toEqual({
      workerUrl: 'https://timebox.demo.workers.dev',
      apiKey: 'tb_secret_api_key_abc123',
    });

    const dirtyTitle = 'Fix sk-proj-1234567890abcdefghij and tb_secret_api_key_abc123';
    const link = buildSafeResumeLink({
      targetAi: 'chatgpt',
      title: dirtyTitle,
      resumeToken: 'tb_res_opaqueToken1234567890',
      knownSecrets: ['tb_secret_api_key_abc123'],
    });

    expect(link).toMatch(/^https:\/\/chatgpt\.com\/\?q=/);
    expect(link).not.toContain('sk-proj-1234567890abcdefghij');
    expect(link).not.toContain('tb_secret_api_key_abc123');
    expect(isSecretFreeUrl(link, ['tb_secret_api_key_abc123'])).toBe(true);
    expect(isSecretFreeUrl('https://example.com/?key=sk-proj-1234567890abcdefghij')).toBe(false);
    expect(redactRelaySecrets('Bearer mySecretToken123456')).toBe('[REDACTED]');
  });

  it('RelayController updates local storage immediately on schedule, refresh, and cancel', async () => {
    const storage = createMemoryStorage();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          alarm_id: 'alm_ctrl_1',
          session_id: 'tb_ctrl_1',
          title: 'Controller Test',
          deadline_at: futureDeadline,
          status: 'scheduled',
          delivery_mode: 'api_dispatch',
          target_ai: 'chatgpt',
          auto_execute: true,
          provider: 'openai',
          model: 'gpt-4.1-mini',
          dispatch_id: 'dsp_ctrl_1',
          resume_link: 'https://chatgpt.com/?q=resume',
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          dispatch_id: 'dsp_ctrl_1',
          status: 'running',
          provider: 'openai',
          model: 'gpt-4.1-mini',
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          cancelled: true,
          status: 'cancelled',
          dispatch: { dispatch_id: 'dsp_ctrl_1', status: 'cancelled' },
          alarm: { alarm_id: 'alm_ctrl_1', status: 'cancelled' },
        }),
      });

    const controller = createRelayController({ localStorageArea: storage, fetchImpl: fetchMock });
    await controller.updateConfig({
      workerUrl: 'https://timebox.demo.workers.dev',
      apiKey: 'secret-key-xyz',
    });

    const scheduled = await controller.scheduleAlarm({
      sessionId: 'tb_ctrl_1',
      title: 'Controller Test',
      deadlineAt: futureDeadline,
      targetAi: 'chatgpt',
      deliveryMode: 'api_dispatch',
      autoExecute: true,
      nowMs,
    });
    expect(scheduled.state.activeDispatch?.status).toBe('queued');

    const refreshed = await controller.refreshDispatchStatus();
    expect(refreshed.dispatch.status).toBe('running');
    expect(controller.getState().activeDispatch?.status).toBe('running');

    const cancelled = await controller.cancelActive();
    expect(cancelled.state.activeDispatch?.status).toBe('cancelled');
    expect(cancelled.state.activeAlarm?.status).toBe('cancelled');
  });
});
