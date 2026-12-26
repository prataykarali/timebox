import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { afterEach, describe, expect, it } from 'vitest';
import { handleJsonRpcLine, startStdioServer } from '../src/mcp-stdio.js';
import { sendLocalNotification } from '../src/notifications.js';
import { LocalScheduler } from '../src/scheduler.js';
import { StateStore } from '../src/store.js';
import { handleScheduleCheckin, handleStartTimebox } from '../src/tools.js';

const tempDirs: string[] = [];

function createTempStore(): StateStore {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'timebox-mcp-test-'));
  tempDirs.push(dir);
  return new StateStore(path.join(dir, 'state.json'));
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('STDIO MCP protocol handler', () => {
  it('handles initialize, notifications/initialized, ping, tools/list, and tools/call', () => {
    const store = createTempStore();
    const fixedNow = () => new Date('2026-06-15T12:00:00.000Z');
    const ctx = { store, now: fixedNow };

    const initRes = handleJsonRpcLine(
      JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: { protocolVersion: '2025-03-26' },
      }),
      ctx,
    );
    expect(initRes?.id).toBe(1);
    expect((initRes?.result as Record<string, unknown>).protocolVersion).toBe('2025-03-26');
    expect(((initRes?.result as Record<string, unknown>).serverInfo as Record<string, unknown>).name).toBe(
      'timebox-mcp',
    );

    // Notification without id MUST return null (no response)
    const notifRes = handleJsonRpcLine(
      JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
      ctx,
    );
    expect(notifRes).toBeNull();

    const pingRes = handleJsonRpcLine(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'ping' }), ctx);
    expect(pingRes?.result).toEqual({});

    const listRes = handleJsonRpcLine(
      JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/list' }),
      ctx,
    );
    const tools = (listRes?.result as { tools: Array<{ name: string }> }).tools;
    expect(tools).toHaveLength(15);
    expect(tools.map((t) => t.name)).toContain('start_timebox');
    expect(tools.map((t) => t.name)).toContain('update_timebox');
    expect(tools.map((t) => t.name)).toContain('finish_timebox');
    expect(tools.map((t) => t.name)).toContain('resume_timebox');
    expect(tools.map((t) => t.name)).toContain('schedule_alarm');
    expect(tools.map((t) => t.name)).toContain('dispatch_ai_message');
    expect(tools.map((t) => t.name)).toContain('get_dispatch_status');
    expect(tools.map((t) => t.name)).toContain('cancel_dispatch');
    expect(tools.map((t) => t.name)).toContain('register_ai_provider');
    expect(tools.map((t) => t.name)).toContain('get_resume_context');

    const startRes = handleJsonRpcLine(
      JSON.stringify({
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: {
          name: 'start_timebox',
          arguments: { title: 'Write Tests', duration_minutes: 15 },
        },
      }),
      ctx,
    );
    const startResult = startRes?.result as {
      isError: boolean;
      structuredContent: { session_id: string; phase: string };
    };
    expect(startResult.isError).toBe(false);
    expect(startResult.structuredContent.phase).toBe('roadmap');

    const checkRes = handleJsonRpcLine(
      JSON.stringify({
        jsonrpc: '2.0',
        id: 5,
        method: 'tools/call',
        params: {
          name: 'check_timebox',
          arguments: { session_id: startResult.structuredContent.session_id },
        },
      }),
      { store, now: () => new Date('2026-06-15T12:10:00.000Z') },
    );
    const checkResult = checkRes?.result as {
      isError: boolean;
      structuredContent: { phase: string; elapsed_seconds: number };
    };
    expect(checkResult.isError).toBe(false);
    expect(checkResult.structuredContent.phase).toBe('focus');
    expect(checkResult.structuredContent.elapsed_seconds).toBe(600);
  });

  it('returns standard JSON-RPC error codes for parse errors, invalid requests, unknown methods, and tool errors', () => {
    const store = createTempStore();
    const ctx = { store };

    const parseErr = handleJsonRpcLine('{broken-json', ctx);
    expect(parseErr?.error?.code).toBe(-32700);

    const invalidReq = handleJsonRpcLine(JSON.stringify({ id: 1 }), ctx);
    expect(invalidReq?.error?.code).toBe(-32600);

    const unknownMethod = handleJsonRpcLine(
      JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'resources/unknown' }),
      ctx,
    );
    expect(unknownMethod?.error?.code).toBe(-32601);

    const missingToolName = handleJsonRpcLine(
      JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: {} }),
      ctx,
    );
    expect(missingToolName?.error?.code).toBe(-32602);

    const toolErr = handleJsonRpcLine(
      JSON.stringify({
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: { name: 'check_timebox', arguments: { session_id: 'tb_missing' } },
      }),
      ctx,
    );
    const toolResult = toolErr?.result as { isError: boolean; content: Array<{ text: string }> };
    expect(toolResult.isError).toBe(true);
    expect(toolResult.content[0]?.text).toContain('SESSION_NOT_FOUND');
  });

  it('streams newline-delimited JSON-RPC responses over STDIO streams', async () => {
    const store = createTempStore();
    const input = new PassThrough();
    const output = new PassThrough();
    let captured = '';
    output.on('data', (chunk) => {
      captured += String(chunk);
    });

    const server = startStdioServer({
      store,
      input,
      output,
      enableScheduler: false,
      now: () => new Date('2026-06-15T12:00:00.000Z'),
    });

    input.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize' })}\n`);
    input.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
    input.write(
      `${JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: { name: 'get_time', arguments: { timezone: 'UTC' } },
      })}\n`,
    );
    input.end();

    await server.done;

    const lines = captured
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as { id: number; result: Record<string, unknown> });

    expect(lines).toHaveLength(2);
    expect(lines[0]?.id).toBe(1);
    expect(lines[1]?.id).toBe(2);
    expect(lines[1]?.result.isError).toBe(false);
  });
});

describe('Local notifications & scheduler', () => {
  it('gracefully degrades to stderr terminal notification when desktop notification command fails', async () => {
    let stderrOutput = '';
    const res = await sendLocalNotification(
      {
        title: 'Timebox Check-In',
        body: 'Review PR #4',
        deepLink: 'https://claude.ai/new?q=test',
      },
      {
        platform: 'linux',
        execCommand: async () => {
          throw new Error('spawn notify-send ENOENT');
        },
        stderr: {
          write: (chunk: string | Uint8Array) => {
            stderrOutput += String(chunk);
            return true;
          },
        },
        enableBell: false,
      },
    );

    expect(res.delivered).toBe(true);
    expect(res.channel).toBe('terminal');
    expect(res.fallbackUsed).toBe(true);
    expect(stderrOutput).toContain('[Timebox] Timebox Check-In: Review PR #4');
    expect(stderrOutput).toContain('https://claude.ai/new?q=test');
  });

  it('LocalScheduler fires due check-ins and hard-stop timeboxes once and persists state', async () => {
    const store = createTempStore();
    const t0 = new Date('2026-06-15T10:00:00.000Z');

    const session = handleStartTimebox(store, { title: 'Sprint', duration_minutes: 10 }, t0);
    const checkin = handleScheduleCheckin(
      store,
      { message: 'Standup', delay_minutes: 5, channel: 'terminal' },
      t0,
    );

    let alerts = '';
    const scheduler = new LocalScheduler(store, {
      stderr: {
        write: (chunk: string | Uint8Array) => {
          alerts += String(chunk);
          return true;
        },
      },
      enableBell: false,
      execCommand: async () => {
        throw new Error('no desktop');
      },
    });

    // At +6 min: check-in fires, timebox not yet expired
    const tick1 = await scheduler.tick(new Date(t0.getTime() + 6 * 60 * 1000));
    expect(tick1).toEqual({ checkinsFired: 1, timeboxesNotified: 0 });
    expect(store.getCheckin(checkin.checkin_id)?.status).toBe('sent');
    expect(alerts).toContain('Standup');

    // At +11 min: timebox hard-stop fires, check-in does NOT re-fire
    const tick2 = await scheduler.tick(new Date(t0.getTime() + 11 * 60 * 1000));
    expect(tick2).toEqual({ checkinsFired: 0, timeboxesNotified: 1 });
    expect(store.getSession(session.session_id)?.hard_stop_notified_at).toBeTruthy();
    expect(alerts).toContain('Timebox Hard Stop: Sprint');

    // At +12 min: neither fires again
    const tick3 = await scheduler.tick(new Date(t0.getTime() + 12 * 60 * 1000));
    expect(tick3).toEqual({ checkinsFired: 0, timeboxesNotified: 0 });
  });
});
