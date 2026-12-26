import { describe, expect, it, vi } from 'vitest';
import { TimeboxAlarmDO } from '../src/alarm-do.js';
import { FetchLike } from '../src/dispatch.js';
import { handleFetch } from '../src/index.js';
import {
  handleCancelDispatch,
  handleDispatchAiMessage,
  handleGetDispatchStatus,
  handleGetResumeContext,
  handleRegisterAiProvider,
  handleScheduleAlarm,
  processDueAlarms,
} from '../src/relay.js';
import { Env } from '../src/types.js';
import { createMockKV } from './mock-kv.js';

interface FakeAlarmInstance {
  id: string;
  doInstance: TimeboxAlarmDO;
  storageMap: Map<string, unknown>;
  scheduledAlarmMs: number | null;
}

function createFakeAlarmNamespace(
  envRef: () => Env,
  fetchImpl: FetchLike,
): {
  namespace: DurableObjectNamespace;
  instances: Map<string, FakeAlarmInstance>;
} {
  const instances = new Map<string, FakeAlarmInstance>();

  const getOrCreate = (idStr: string): FakeAlarmInstance => {
    let inst = instances.get(idStr);
    if (!inst) {
      const storageMap = new Map<string, unknown>();
      let scheduledAlarmMs: number | null = null;
      const fakeState = {
        storage: {
          async get<T>(key: string): Promise<T | undefined> {
            return storageMap.get(key) as T | undefined;
          },
          async put(key: string, value: unknown): Promise<void> {
            storageMap.set(key, value);
          },
          async delete(key: string): Promise<boolean> {
            return storageMap.delete(key);
          },
          async setAlarm(ms: number | Date): Promise<void> {
            scheduledAlarmMs = ms instanceof Date ? ms.getTime() : ms;
            if (inst) inst.scheduledAlarmMs = scheduledAlarmMs;
          },
          async deleteAlarm(): Promise<void> {
            scheduledAlarmMs = null;
            if (inst) inst.scheduledAlarmMs = null;
          },
          async getAlarm(): Promise<number | null> {
            return scheduledAlarmMs;
          },
        },
      } as unknown as DurableObjectState;

      inst = {
        id: idStr,
        doInstance: new TimeboxAlarmDO(fakeState, envRef(), fetchImpl),
        storageMap,
        scheduledAlarmMs,
      };
      instances.set(idStr, inst);
    }
    return inst;
  };

  const namespace = {
    idFromName(name: string): DurableObjectId {
      return { toString: () => name } as unknown as DurableObjectId;
    },
    get(id: DurableObjectId): DurableObjectStub {
      const inst = getOrCreate(id.toString());
      return {
        fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
          const req = input instanceof Request ? input : new Request(String(input), init);
          return inst.doInstance.fetch(req);
        },
      } as unknown as DurableObjectStub;
    },
  } as unknown as DurableObjectNamespace;

  return { namespace, instances };
}

function createTestEnv(
  overrides: Partial<Env> = {},
  fetchImpl: FetchLike = async () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
  withDurableObjects = true,
): {
  env: Env;
  doInstances: Map<string, FakeAlarmInstance>;
} {
  const kv = createMockKV();
  let env!: Env;
  const { namespace, instances } = createFakeAlarmNamespace(() => env, fetchImpl);
  env = {
    TIMEBOX_KV: kv,
    ...(withDurableObjects ? { TIMEBOX_ALARMS: namespace } : {}),
    DEFAULT_TIMEZONE: 'UTC',
    DEFAULT_AI_CLIENT: 'chatgpt',
    ...overrides,
  };
  return { env, doInstances: instances };
}

describe('Timebox Relay — Durable Objects Alarm Engine', () => {
  it('schedules idempotent alarms in TimeboxAlarmDO, fires timebox.session.expired with Level 2 resume_link, and delivers notifications', async () => {
    const calls: Array<{ url: string; method: string; body: string; headers: Record<string, string> }> = [];
    const mockFetch: FetchLike = async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const headers: Record<string, string> = {};
      if (init?.headers) {
        new Headers(init.headers).forEach((v, k) => {
          headers[k] = v;
        });
      }
      calls.push({
        url,
        method: init?.method ?? 'GET',
        body: typeof init?.body === 'string' ? init.body : '',
        headers,
      });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    const { env, doInstances } = createTestEnv(
      {
        TELEGRAM_BOT_TOKEN: '123456:fake-tg-token',
        TELEGRAM_CHAT_ID: '999888',
        DISCORD_WEBHOOK_URL: 'https://discord.test/api/webhooks/1/abc',
        NTFY_URL: 'https://ntfy.test/timebox-alerts',
        WEBHOOK_URL: 'https://hooks.test/timebox',
        OPENAI_API_KEY: 'sk-test-should-never-be-called',
      },
      mockFetch,
      true,
    );

    const t0 = new Date('2026-07-01T10:00:00.000Z');
    const first = await handleScheduleAlarm(
      env,
      {
        duration_minutes: 10,
        title: 'API Spec Sprint',
        prompt: 'Wrap up the API spec and hand off.',
        target_ai: 'claude',
        notify_channels: ['telegram', 'discord', 'ntfy', 'webhook'],
        dedupe_id: 'sprint-spec-1',
      },
      t0,
    );

    expect(first.engine).toBe('durable_object');
    expect(first.deduplicated).toBe(false);
    expect(first.delivery_mode).toBe('resume_link');
    expect(first.resume_token).toMatch(/^tb_res_/);
    expect(first.resume_link).toContain('https://claude.ai/new?q=');

    // Idempotent duplicate with same dedupe_id
    const second = await handleScheduleAlarm(
      env,
      {
        duration_minutes: 10,
        title: 'API Spec Sprint',
        prompt: 'Wrap up the API spec and hand off.',
        target_ai: 'claude',
        notify_channels: ['telegram', 'discord', 'ntfy', 'webhook'],
        dedupe_id: 'sprint-spec-1',
      },
      t0,
    );
    expect(second.deduplicated).toBe(true);
    expect(second.alarm_id).toBe(first.alarm_id);
    expect(doInstances.size).toBe(1);

    // Fire the Durable Object alarm at deadline
    const inst = doInstances.get(first.alarm_id)!;
    expect(inst.scheduledAlarmMs).toBe(Date.parse('2026-07-01T10:10:00.000Z'));

    await inst.doInstance.alarm(new Date('2026-07-01T10:10:00.000Z'));

    // Notification-only alarm must deliver to all 4 channels and NEVER call OpenAI
    expect(calls).toHaveLength(4);
    expect(calls.some((c) => c.url.includes('api.openai.com'))).toBe(false);

    const webhookCall = calls.find((c) => c.url === 'https://hooks.test/timebox')!;
    const webhookPayload = JSON.parse(webhookCall.body) as {
      event: string;
      alarm_id: string;
      resume_token: string;
      resume_link: string;
    };
    expect(webhookPayload.event).toBe('timebox.session.expired');
    expect(webhookPayload.alarm_id).toBe(first.alarm_id);
    expect(webhookPayload.resume_token).toBe(first.resume_token);
    expect(webhookPayload.resume_link).toBe(first.resume_link);

    const statusRes = await inst.doInstance.fetch(new Request('https://alarm.internal/status'));
    const statusJson = (await statusRes.json()) as { status: string; attempts: number };
    expect(statusJson.status).toBe('fired');
    expect(statusJson.attempts).toBe(1);
  });

  it('retries with bounded exponential backoff on transient delivery failures and succeeds on retry', async () => {
    let attempt = 0;
    const mockFetch: FetchLike = async () => {
      attempt += 1;
      if (attempt === 1) {
        return new Response('temporary outage', { status: 503 });
      }
      return new Response('ok', { status: 200 });
    };

    const { env, doInstances } = createTestEnv(
      { WEBHOOK_URL: 'https://hooks.test/retry' },
      mockFetch,
      true,
    );

    const t0 = new Date('2026-07-01T10:00:00.000Z');
    const alarm = await handleScheduleAlarm(
      env,
      {
        duration_minutes: 5,
        prompt: 'Retry test',
        notify_channels: ['webhook'],
        max_retries: 3,
      },
      t0,
    );

    const inst = doInstances.get(alarm.alarm_id)!;
    const tFire = new Date('2026-07-01T10:05:00.000Z');
    await inst.doInstance.alarm(tFire);

    const afterFirst = (await (
      await inst.doInstance.fetch(new Request('https://alarm.internal/status'))
    ).json()) as { status: string; attempts: number; next_retry_at?: string };
    expect(afterFirst.status).toBe('scheduled');
    expect(afterFirst.attempts).toBe(1);
    expect(afterFirst.next_retry_at).toBe(new Date(tFire.getTime() + 15_000).toISOString());
    expect(inst.scheduledAlarmMs).toBe(tFire.getTime() + 15_000);

    // Retry fires 15s later and succeeds
    await inst.doInstance.alarm(new Date(tFire.getTime() + 15_000));
    const afterSecond = (await (
      await inst.doInstance.fetch(new Request('https://alarm.internal/status'))
    ).json()) as { status: string; attempts: number };
    expect(afterSecond.status).toBe('fired');
    expect(afterSecond.attempts).toBe(2);
  });

  it('gracefully falls back to KV + processDueAlarms when TIMEBOX_ALARMS binding is absent', async () => {
    const delivered: string[] = [];
    const mockFetch: FetchLike = async (input) => {
      delivered.push(String(input));
      return new Response('ok', { status: 200 });
    };

    const { env } = createTestEnv(
      { WEBHOOK_URL: 'https://hooks.test/kv-fallback' },
      mockFetch,
      false,
    );

    const t0 = new Date('2026-07-01T10:00:00.000Z');
    const alarm = await handleScheduleAlarm(
      env,
      {
        duration_minutes: 2,
        prompt: 'KV fallback alarm',
        notify_channels: ['webhook'],
      },
      t0,
    );
    expect(alarm.engine).toBe('kv_fallback');

    // Before deadline: nothing fires
    const before = await processDueAlarms(env, new Date('2026-07-01T10:01:00.000Z'), mockFetch);
    expect(before.fired).toBe(0);
    expect(delivered).toHaveLength(0);

    // At deadline: fires via KV fallback
    const atDeadline = await processDueAlarms(env, new Date('2026-07-01T10:02:05.000Z'), mockFetch);
    expect(atDeadline.fired).toBe(1);
    expect(delivered).toEqual(['https://hooks.test/kv-fallback']);
  });
});

describe('Timebox Relay — Resume Context & Secret Redaction', () => {
  it('returns redacted resume context for valid opaque token and 410 for expired token', async () => {
    const { env } = createTestEnv();
    const t0 = new Date('2026-07-01T10:00:00.000Z');

    const alarm = await handleScheduleAlarm(
      env,
      {
        duration_minutes: 5,
        title: 'Debug key sk-proj-abcdefghijklmnopqrstuvwxyz1234',
        prompt: 'Resume without leaking sk-ant-api03-1234567890abcdef1234567890',
        target_ai: 'chatgpt',
      },
      t0,
    );

    expect(alarm.resume_link).not.toContain('sk-proj-');
    expect(alarm.resume_link).not.toContain('sk-ant-api03-');

    const ctx = await handleGetResumeContext(
      env,
      { resume_token: alarm.resume_token },
      new Date('2026-07-01T11:00:00.000Z'),
    );
    expect(ctx.resume_token).toBe(alarm.resume_token);
    expect(ctx.valid).toBe(true);
    const serialized = JSON.stringify(ctx);
    expect(serialized).not.toContain('sk-proj-');
    expect(serialized).not.toContain('sk-ant-api03-');
    expect(serialized).toContain('[REDACTED');

    // After 24h TTL expiry -> 410
    await expect(
      handleGetResumeContext(
        env,
        { resume_token: alarm.resume_token },
        new Date('2026-07-03T10:00:00.000Z'),
      ),
    ).rejects.toMatchObject({ statusCode: 410, code: 'RESUME_TOKEN_EXPIRED' });

    // Missing token -> 404
    await expect(
      handleGetResumeContext(env, { resume_token: 'tb_res_nonexistent_token_value' }, t0),
    ).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('Timebox Relay — Strict Opt-In AI Dispatch Router & Official Providers', () => {
  it('blocks api_dispatch unless auto_execute: true and provider is registered with auto_execute enabled', async () => {
    const fetchSpy = vi.fn<FetchLike>(async () => new Response('{}', { status: 200 }));
    const { env } = createTestEnv({ OPENAI_API_KEY: 'sk-test-openai-secret-value-12345' }, fetchSpy);
    const t0 = new Date('2026-07-01T10:00:00.000Z');

    // Without auto_execute: true -> rejected
    await expect(
      handleDispatchAiMessage(
        env,
        { provider: 'openai', prompt: 'Run autonomously.' },
        t0,
        fetchSpy,
      ),
    ).rejects.toMatchObject({ statusCode: 403, code: 'OPT_IN_REQUIRED' });

    // With auto_execute: true before provider registration -> rejected
    await expect(
      handleDispatchAiMessage(
        env,
        { provider: 'openai', auto_execute: true, prompt: 'Run autonomously.' },
        t0,
        fetchSpy,
      ),
    ).rejects.toMatchObject({ statusCode: 403, code: 'PROVIDER_NOT_AUTHORIZED' });

    // Register provider with auto_execute: false -> still blocked
    await handleRegisterAiProvider(
      env,
      { provider: 'openai', key_ref: 'OPENAI_API_KEY', auto_execute: false },
      t0,
    );
    await expect(
      handleDispatchAiMessage(
        env,
        { provider: 'openai', auto_execute: true, prompt: 'Run autonomously.' },
        t0,
        fetchSpy,
      ),
    ).rejects.toMatchObject({ statusCode: 403, code: 'PROVIDER_NOT_AUTHORIZED' });

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('rejects raw API keys in register_ai_provider and never echoes secrets', async () => {
    const { env } = createTestEnv({ OPENAI_API_KEY: 'sk-live-secret-9999999999999999999999' });
    const t0 = new Date('2026-07-01T10:00:00.000Z');

    await expect(
      handleRegisterAiProvider(
        env,
        {
          provider: 'openai',
          key_ref: 'OPENAI_API_KEY',
          api_key: 'sk-live-secret-9999999999999999999999',
        },
        t0,
      ),
    ).rejects.toMatchObject({ statusCode: 400 });

    await expect(
      handleRegisterAiProvider(
        env,
        {
          provider: 'openai',
          key_ref: 'sk-live-secret-9999999999999999999999',
        },
        t0,
      ),
    ).rejects.toMatchObject({ statusCode: 400 });

    const registered = await handleRegisterAiProvider(
      env,
      { provider: 'openai', key_ref: 'OPENAI_API_KEY', auto_execute: true, max_dispatches: 2 },
      t0,
    );
    expect(registered.has_server_key).toBe(true);
    expect(JSON.stringify(registered)).not.toContain('sk-live-secret');
  });

  it('dispatches to OpenAI Responses API, Anthropic Claude Messages API, and Google Gemini GenerateContent API with budget enforcement', async () => {
    const requests: Array<{ url: string; headers: Record<string, string>; body: unknown }> = [];
    const mockFetch: FetchLike = async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const headers: Record<string, string> = {};
      if (init?.headers) {
        new Headers(init.headers).forEach((v, k) => {
          headers[k] = v;
        });
      }
      const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
      requests.push({ url, headers, body });

      if (url.includes('api.openai.com/v1/responses')) {
        return new Response(
          JSON.stringify({ id: 'resp_openai_1', output_text: 'OpenAI sprint recap ready.' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('api.anthropic.com/v1/messages')) {
        return new Response(
          JSON.stringify({
            id: 'msg_claude_1',
            content: [{ type: 'text', text: 'Claude sprint recap ready.' }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('generativelanguage.googleapis.com')) {
        return new Response(
          JSON.stringify({
            responseId: 'gem_resp_1',
            candidates: [{ content: { parts: [{ text: 'Gemini sprint recap ready.' }] } }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('unexpected', { status: 404 });
    };

    const { env } = createTestEnv(
      {
        OPENAI_API_KEY: 'sk-openai-secret-test-value-11111111',
        ANTHROPIC_API_KEY: 'sk-ant-api03-secret-test-value-22222222',
        GEMINI_API_KEY: 'AIzaSyFakeGeminiSecretTestKey1234567890',
      },
      mockFetch,
    );
    const t0 = new Date('2026-07-01T10:00:00.000Z');

    await handleRegisterAiProvider(
      env,
      { provider: 'openai', key_ref: 'OPENAI_API_KEY', auto_execute: true, max_dispatches: 1, max_tokens: 400 },
      t0,
    );
    await handleRegisterAiProvider(
      env,
      { provider: 'claude', key_ref: 'ANTHROPIC_API_KEY', auto_execute: true, max_dispatches: 2 },
      t0,
    );
    await handleRegisterAiProvider(
      env,
      { provider: 'gemini', key_ref: 'GEMINI_API_KEY', auto_execute: true, max_dispatches: 2 },
      t0,
    );

    // 1. OpenAI Responses API
    const openaiJob = await handleDispatchAiMessage(
      env,
      { provider: 'openai', auto_execute: true, prompt: 'Wrap up OpenAI sprint.' },
      t0,
      mockFetch,
    );
    expect(openaiJob.status).toBe('completed');
    expect(openaiJob.provider_response_id).toBe('resp_openai_1');
    expect(openaiJob.result_summary).toBe('OpenAI sprint recap ready.');
    expect(requests[0]?.url).toBe('https://api.openai.com/v1/responses');
    expect(requests[0]?.headers['authorization']).toBe('Bearer sk-openai-secret-test-value-11111111');
    expect(JSON.stringify(openaiJob)).not.toContain('sk-openai-secret');

    // OpenAI budget exhausted on 2nd dispatch
    await expect(
      handleDispatchAiMessage(
        env,
        { provider: 'openai', auto_execute: true, prompt: 'Second call.' },
        t0,
        mockFetch,
      ),
    ).rejects.toMatchObject({ statusCode: 429, code: 'DISPATCH_BUDGET_EXCEEDED' });

    // 2. Claude Messages API
    const claudeJob = await handleDispatchAiMessage(
      env,
      { provider: 'claude', auto_execute: true, prompt: 'Wrap up Claude sprint.' },
      t0,
      mockFetch,
    );
    expect(claudeJob.status).toBe('completed');
    expect(claudeJob.provider_response_id).toBe('msg_claude_1');
    expect(claudeJob.result_summary).toBe('Claude sprint recap ready.');
    expect(requests[1]?.url).toBe('https://api.anthropic.com/v1/messages');
    expect(requests[1]?.headers['x-api-key']).toBe('sk-ant-api03-secret-test-value-22222222');
    expect(requests[1]?.headers['anthropic-version']).toBe('2023-06-01');

    // 3. Gemini GenerateContent API (key passed in header, NOT query string)
    const geminiJob = await handleDispatchAiMessage(
      env,
      { provider: 'gemini', auto_execute: true, prompt: 'Wrap up Gemini sprint.' },
      t0,
      mockFetch,
    );
    expect(geminiJob.status).toBe('completed');
    expect(geminiJob.provider_response_id).toBe('gem_resp_1');
    expect(geminiJob.result_summary).toBe('Gemini sprint recap ready.');
    expect(requests[2]?.url).toContain('generativelanguage.googleapis.com/v1beta/models/');
    expect(requests[2]?.url).toContain(':generateContent');
    expect(requests[2]?.url).not.toContain('AIzaSy');
    expect(requests[2]?.headers['x-goog-api-key']).toBe('AIzaSyFakeGeminiSecretTestKey1234567890');
  });

  it('cancels a queued alarm-backed dispatch and prevents Durable Object execution', async () => {
    const fetchSpy = vi.fn<FetchLike>(async () => new Response(JSON.stringify({ id: 'resp_never' }), { status: 200 }));
    const { env, doInstances } = createTestEnv(
      { OPENAI_API_KEY: 'sk-openai-cancel-test-1234567890abcdef' },
      fetchSpy,
      true,
    );
    const t0 = new Date('2026-07-01T10:00:00.000Z');

    await handleRegisterAiProvider(
      env,
      { provider: 'openai', key_ref: 'OPENAI_API_KEY', auto_execute: true },
      t0,
    );

    const alarm = await handleScheduleAlarm(
      env,
      {
        duration_minutes: 15,
        prompt: 'Auto-dispatch recap at deadline',
        target_ai: 'chatgpt',
        delivery_mode: 'api_dispatch',
        auto_execute: true,
      },
      t0,
    );
    expect(alarm.dispatch_id).toBeTruthy();

    const beforeCancel = await handleGetDispatchStatus(env, { dispatch_id: alarm.dispatch_id! });
    expect(beforeCancel.status).toBe('queued');

    const cancelled = await handleCancelDispatch(env, { dispatch_id: alarm.dispatch_id! }, t0);
    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.cancelled).toBe(true);

    // Durable Object alarm was deleted and invoking alarm() does nothing
    const inst = doInstances.get(alarm.alarm_id)!;
    expect(inst.scheduledAlarmMs).toBeNull();
    await inst.doInstance.alarm(new Date('2026-07-01T10:15:00.000Z'));
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('Timebox Relay — REST & MCP Endpoint Parity', () => {
  it('exposes all 6 Relay tools consistently over REST (/api/*) and MCP (/mcp)', async () => {
    const { env } = createTestEnv({ OPENAI_API_KEY: 'sk-openai-parity-test-1234567890abcdef' });
    const t0 = new Date('2026-07-01T12:00:00.000Z');

    // REST: POST /api/providers
    const regRes = await handleFetch(
      new Request('https://timebox.test/api/providers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: 'openai', key_ref: 'OPENAI_API_KEY', auto_execute: true }),
      }),
      env,
      t0,
    );
    expect(regRes.status).toBe(200);

    // REST: POST /api/alarms (with api_dispatch queued so we can query & cancel over REST/MCP)
    const alarmRes = await handleFetch(
      new Request('https://timebox.test/api/alarms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          duration_minutes: 5,
          prompt: 'REST alarm test',
          target_ai: 'chatgpt',
          delivery_mode: 'api_dispatch',
          auto_execute: true,
        }),
      }),
      env,
      t0,
    );
    expect(alarmRes.status).toBe(200);
    const alarmJson = (await alarmRes.json()) as {
      alarm_id: string;
      resume_token: string;
      dispatch_id: string;
    };
    expect(alarmJson.resume_token).toMatch(/^tb_res_/);
    expect(alarmJson.dispatch_id).toBeTruthy();

    // REST: GET /api/resume/:resume_token
    const resumeRes = await handleFetch(
      new Request(`https://timebox.test/api/resume/${alarmJson.resume_token}`),
      env,
      t0,
    );
    expect(resumeRes.status).toBe(200);

    // REST: GET /api/dispatch/:dispatch_id
    const statusRes = await handleFetch(
      new Request(`https://timebox.test/api/dispatch/${alarmJson.dispatch_id}`),
      env,
      t0,
    );
    expect(statusRes.status).toBe(200);

    // MCP: tools/call -> get_resume_context
    const mcpResumeRes = await handleFetch(
      new Request('https://timebox.test/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 43,
          method: 'tools/call',
          params: {
            name: 'get_resume_context',
            arguments: { resume_token: alarmJson.resume_token },
          },
        }),
      }),
      env,
      t0,
    );
    expect(mcpResumeRes.status).toBe(200);
    const mcpResumeJson = (await mcpResumeRes.json()) as {
      result: { isError: boolean; structuredContent: { resume_token: string } };
    };
    expect(mcpResumeJson.result.isError).toBe(false);
    expect(mcpResumeJson.result.structuredContent.resume_token).toBe(alarmJson.resume_token);

    // MCP: tools/call -> cancel_dispatch
    const mcpCancelRes = await handleFetch(
      new Request('https://timebox.test/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 44,
          method: 'tools/call',
          params: {
            name: 'cancel_dispatch',
            arguments: { dispatch_id: alarmJson.dispatch_id },
          },
        }),
      }),
      env,
      t0,
    );
    expect(mcpCancelRes.status).toBe(200);
    const mcpCancelJson = (await mcpCancelRes.json()) as {
      result: { isError: boolean; structuredContent: { cancelled: boolean; status: string } };
    };
    expect(mcpCancelJson.result.isError).toBe(false);
    expect(mcpCancelJson.result.structuredContent.cancelled).toBe(true);
    expect(mcpCancelJson.result.structuredContent.status).toBe('cancelled');
  });
});
