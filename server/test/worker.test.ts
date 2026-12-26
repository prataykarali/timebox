import { describe, expect, it } from 'vitest';
import { handleFetch } from '../src/index.js';
import { Env } from '../src/types.js';
import { createMockKV } from './mock-kv.js';

function createEnv(overrides: Partial<Env> = {}): Env {
  return {
    TIMEBOX_KV: createMockKV(),
    ...overrides,
  };
}

describe('Cloudflare Worker REST & OpenAPI endpoints', () => {
  it('serves a valid OpenAPI 3.1.0 schema at /openapi.json', async () => {
    const env = createEnv();
    const res = await handleFetch(new Request('https://timebox.example.workers.dev/openapi.json'), env);
    expect(res.status).toBe(200);

    const spec = (await res.json()) as {
      openapi: string;
      servers: Array<{ url: string }>;
      paths: Record<string, Record<string, { operationId: string }>>;
    };

    expect(spec.openapi).toBe('3.1.0');
    expect(spec.servers[0]?.url).toBe('https://timebox.example.workers.dev');

    const operationIds = Object.values(spec.paths).flatMap((methods) =>
      Object.values(methods).map((op) => op.operationId),
    );
    expect(operationIds).toEqual(
      expect.arrayContaining(['getTime', 'startTimebox', 'checkTimebox', 'scheduleCheckin', 'cancelCheckin']),
    );
  });

  it('runs a complete timebox lifecycle over REST across all 4 pacing phases', async () => {
    const env = createEnv();
    const t0 = new Date('2026-06-15T12:00:00.000Z');

    // 1. Start 20-minute timebox
    const startRes = await handleFetch(
      new Request('https://timebox.test/api/timebox/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Write RFC',
          duration_minutes: 20,
          goal: 'Draft architecture section',
          timezone: 'UTC',
        }),
      }),
      env,
      t0,
    );
    expect(startRes.status).toBe(200);
    const started = (await startRes.json()) as { session_id: string; phase: string; phase_band: string };
    expect(started.session_id).toMatch(/^tb_/);
    expect(started.phase).toBe('roadmap');
    expect(started.phase_band).toBe('0-15%');

    // 2. Check at 10 min (50% -> focus)
    const t10 = new Date(t0.getTime() + 10 * 60 * 1000);
    const midRes = await handleFetch(new Request(`https://timebox.test/api/timebox/${started.session_id}`), env, t10);
    const mid = (await midRes.json()) as { phase: string; phase_band: string; percent_elapsed: number };
    expect(mid.phase).toBe('focus');
    expect(mid.phase_band).toBe('15-70%');
    expect(mid.percent_elapsed).toBe(50);

    // 3. Check at 16 min (80% -> wrapup)
    const t16 = new Date(t0.getTime() + 16 * 60 * 1000);
    const wrapRes = await handleFetch(new Request(`https://timebox.test/api/timebox/${started.session_id}`), env, t16);
    const wrap = (await wrapRes.json()) as { phase: string; phase_band: string };
    expect(wrap.phase).toBe('wrapup');
    expect(wrap.phase_band).toBe('70-90%');

    // 4. Check at 19 min (95% -> finalization)
    const t19 = new Date(t0.getTime() + 19 * 60 * 1000);
    const finRes = await handleFetch(new Request(`https://timebox.test/api/timebox/${started.session_id}`), env, t19);
    const fin = (await finRes.json()) as { phase: string; phase_band: string; is_overtime: boolean };
    expect(fin.phase).toBe('finalization');
    expect(fin.phase_band).toBe('90-100%');
    expect(fin.is_overtime).toBe(false);

    // 5. Check at 20 min (100% -> hard_stop)
    const t20 = new Date(t0.getTime() + 20 * 60 * 1000);
    const stopRes = await handleFetch(new Request(`https://timebox.test/api/timebox/${started.session_id}`), env, t20);
    const stop = (await stopRes.json()) as { phase: string; phase_band: string; is_overtime: boolean };
    expect(stop.phase).toBe('hard_stop');
    expect(stop.phase_band).toBe('100%');
    expect(stop.is_overtime).toBe(true);
  });

  it('schedules and cancels a check-in via REST', async () => {
    const env = createEnv({ NTFY_URL: 'https://ntfy.sh/demo' });
    const t0 = new Date('2026-06-15T12:00:00.000Z');

    const createRes = await handleFetch(
      new Request('https://timebox.test/api/checkins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: 'Follow up on launch checklist',
          delay_minutes: 60,
          ai_client: 'chatgpt',
        }),
      }),
      env,
      t0,
    );
    expect(createRes.status).toBe(200);
    const created = (await createRes.json()) as { checkin_id: string; deep_link: string; status: string };
    expect(created.checkin_id).toMatch(/^chk_/);
    expect(created.deep_link).toContain('https://chatgpt.com/?q=');
    expect(created.status).toBe('scheduled');

    const cancelRes = await handleFetch(
      new Request(`https://timebox.test/api/checkins/${created.checkin_id}`, { method: 'DELETE' }),
      env,
      t0,
    );
    expect(cancelRes.status).toBe(200);
    const cancelled = (await cancelRes.json()) as { status: string };
    expect(cancelled.status).toBe('cancelled');
  });

  it('enforces optional TIMEBOX_API_KEY while keeping /openapi.json and /health public', async () => {
    const env = createEnv({ TIMEBOX_API_KEY: 'super-secret-key' });

    const healthRes = await handleFetch(new Request('https://timebox.test/health'), env);
    expect(healthRes.status).toBe(200);

    const openApiRes = await handleFetch(new Request('https://timebox.test/openapi.json'), env);
    expect(openApiRes.status).toBe(200);

    const unauthRes = await handleFetch(new Request('https://timebox.test/api/time'), env);
    expect(unauthRes.status).toBe(401);

    const bearerRes = await handleFetch(
      new Request('https://timebox.test/api/time', {
        headers: { Authorization: 'Bearer super-secret-key' },
      }),
      env,
    );
    expect(bearerRes.status).toBe(200);

    const headerKeyRes = await handleFetch(
      new Request('https://timebox.test/api/time', {
        headers: { 'X-API-Key': 'super-secret-key' },
      }),
      env,
    );
    expect(headerKeyRes.status).toBe(200);
  });
});

describe('MCP Streamable HTTP endpoint (/mcp)', () => {
  it('supports initialize, tools/list, and tools/call over JSON-RPC 2.0', async () => {
    const env = createEnv();
    const t0 = new Date('2026-06-15T12:00:00.000Z');

    // initialize
    const initRes = await handleFetch(
      new Request('https://timebox.test/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
      }),
      env,
      t0,
    );
    expect(initRes.status).toBe(200);
    const initJson = (await initRes.json()) as { result: { serverInfo: { name: string } } };
    expect(initJson.result.serverInfo.name).toBe('timebox-mcp');

    // tools/list
    const listRes = await handleFetch(
      new Request('https://timebox.test/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
      }),
      env,
      t0,
    );
    const listJson = (await listRes.json()) as { result: { tools: Array<{ name: string }> } };
    expect(listJson.result.tools.map((t) => t.name)).toEqual([
      'get_time',
      'start_timebox',
      'check_timebox',
      'schedule_checkin',
      'cancel_checkin',
      'update_timebox',
      'finish_timebox',
      'create_resume_snapshot',
      'resume_timebox',
      'schedule_alarm',
      'dispatch_ai_message',
      'get_dispatch_status',
      'cancel_dispatch',
      'register_ai_provider',
      'get_resume_context',
    ]);

    // tools/call -> get_time
    const callRes = await handleFetch(
      new Request('https://timebox.test/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 3,
          method: 'tools/call',
          params: { name: 'get_time', arguments: { timezone: 'Asia/Tokyo' } },
        }),
      }),
      env,
      t0,
    );
    const callJson = (await callRes.json()) as {
      result: { isError: boolean; structuredContent: { timezone: string; local_time: string } };
    };
    expect(callJson.result.isError).toBe(false);
    expect(callJson.result.structuredContent.timezone).toBe('Asia/Tokyo');
    expect(callJson.result.structuredContent.local_time).toBe('21:00:00');
  });

  it('returns SSE response when client requests Accept: text/event-stream', async () => {
    const env = createEnv();
    const res = await handleFetch(
      new Request('https://timebox.test/mcp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
        },
        body: JSON.stringify({ jsonrpc: '2.0', id: 9, method: 'ping' }),
      }),
      env,
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('text/event-stream');
    const text = await res.text();
    expect(text).toContain('event: message');
    expect(text).toContain('"id":9');
  });
});
