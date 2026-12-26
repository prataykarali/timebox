import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FetchLike } from '../src/dispatch.js';
import { handleJsonRpcLineAsync } from '../src/mcp-stdio.js';
import {
  handleCancelDispatch,
  handleDispatchAiMessage,
  handleGetDispatchStatus,
  handleGetResumeContext,
  handleRegisterAiProvider,
  handleScheduleAlarm,
} from '../src/relay.js';
import { StateStore } from '../src/store.js';

const tempDirs: string[] = [];

function createTempStore(): StateStore {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'timebox-relay-cli-test-'));
  tempDirs.push(dir);
  return new StateStore(path.join(dir, 'state.json'));
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('CLI Timebox Relay — Local Store & STDIO MCP', () => {
  it('supports schedule_alarm with dedupe_id idempotency and get_resume_context with secret redaction', () => {
    const store = createTempStore();
    const t0 = new Date('2026-07-01T10:00:00.000Z');

    const first = handleScheduleAlarm(
      store,
      {
        duration_minutes: 10,
        title: 'Local Sprint sk-proj-secret1234567890abcdefghij',
        prompt: 'Wrap up local work cleanly.',
        target_ai: 'claude',
        dedupe_id: 'local-alarm-1',
      },
      t0,
    );
    expect(first.deduplicated).toBe(false);
    expect(first.delivery_mode).toBe('resume_link');
    expect(first.resume_token).toMatch(/^tb_res_/);
    expect(first.resume_link).not.toContain('sk-proj-secret');

    const second = handleScheduleAlarm(
      store,
      {
        duration_minutes: 10,
        title: 'Local Sprint',
        prompt: 'Wrap up local work cleanly.',
        target_ai: 'claude',
        dedupe_id: 'local-alarm-1',
      },
      t0,
    );
    expect(second.deduplicated).toBe(true);
    expect(second.alarm_id).toBe(first.alarm_id);

    const resume = handleGetResumeContext(
      store,
      { resume_token: first.resume_token },
      new Date('2026-07-01T11:00:00.000Z'),
    );
    expect(resume.resume_token).toBe(first.resume_token);
    expect(resume.valid).toBe(true);
    const serialized = JSON.stringify(resume);
    expect(serialized).not.toContain('sk-proj-secret');
    expect(serialized).toContain('[REDACTED');
  });

  it('enforces strict opt-in guardrails, rejects raw API keys, and dispatches via mocked official provider APIs', async () => {
    const store = createTempStore();
    const t0 = new Date('2026-07-01T10:00:00.000Z');
    const envMap: Record<string, string | undefined> = {
      OPENAI_API_KEY: 'sk-local-openai-test-1234567890abcdef',
      ANTHROPIC_API_KEY: 'sk-ant-api03-local-claude-test-1234567890',
      GEMINI_API_KEY: 'AIzaSyLocalGeminiSecretKey1234567890123',
    };

    const mockFetch = vi.fn<FetchLike>(async (input) => {
      const url = String(input);
      if (url.includes('api.openai.com/v1/responses')) {
        return new Response(JSON.stringify({ id: 'resp_cli_openai', output_text: 'OpenAI CLI ok.' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('api.anthropic.com/v1/messages')) {
        return new Response(
          JSON.stringify({ id: 'msg_cli_claude', content: [{ type: 'text', text: 'Claude CLI ok.' }] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('generativelanguage.googleapis.com')) {
        return new Response(
          JSON.stringify({
            responseId: 'gem_cli_1',
            candidates: [{ content: { parts: [{ text: 'Gemini CLI ok.' }] } }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('not found', { status: 404 });
    });

    // Reject raw api_key
    expect(() =>
      handleRegisterAiProvider(
        store,
        { provider: 'openai', key_ref: 'OPENAI_API_KEY', api_key: 'sk-local-openai-test-1234567890abcdef' },
        t0,
        { envMap },
      ),
    ).toThrow(/forbidden/i);

    // Without auto_execute: true -> rejected
    await expect(
      handleDispatchAiMessage(
        store,
        { provider: 'openai', prompt: 'Summarize sprint.' },
        t0,
        { envMap, fetchImpl: mockFetch },
      ),
    ).rejects.toMatchObject({ statusCode: 403, code: 'OPT_IN_REQUIRED' });
    expect(mockFetch).not.toHaveBeenCalled();

    // Register providers & dispatch
    handleRegisterAiProvider(
      store,
      { provider: 'openai', key_ref: 'OPENAI_API_KEY', auto_execute: true, max_dispatches: 2 },
      t0,
      { envMap },
    );
    handleRegisterAiProvider(
      store,
      { provider: 'claude', key_ref: 'ANTHROPIC_API_KEY', auto_execute: true, max_dispatches: 2 },
      t0,
      { envMap },
    );
    handleRegisterAiProvider(
      store,
      { provider: 'gemini', key_ref: 'GEMINI_API_KEY', auto_execute: true, max_dispatches: 2 },
      t0,
      { envMap },
    );

    const openaiJob = await handleDispatchAiMessage(
      store,
      { provider: 'openai', auto_execute: true, prompt: 'Run OpenAI' },
      t0,
      { envMap, fetchImpl: mockFetch },
    );
    expect(openaiJob.status).toBe('completed');
    expect(openaiJob.result_summary).toBe('OpenAI CLI ok.');
    expect(JSON.stringify(openaiJob)).not.toContain('sk-local-openai');

    const claudeJob = await handleDispatchAiMessage(
      store,
      { provider: 'claude', auto_execute: true, prompt: 'Run Claude' },
      t0,
      { envMap, fetchImpl: mockFetch },
    );
    expect(claudeJob.status).toBe('completed');
    expect(claudeJob.result_summary).toBe('Claude CLI ok.');

    const geminiJob = await handleDispatchAiMessage(
      store,
      { provider: 'gemini', auto_execute: true, prompt: 'Run Gemini' },
      t0,
      { envMap, fetchImpl: mockFetch },
    );
    expect(geminiJob.status).toBe('completed');
    expect(geminiJob.result_summary).toBe('Gemini CLI ok.');

    // Schedule an alarm-backed dispatch & cancel it
    const queuedAlarm = handleScheduleAlarm(
      store,
      {
        duration_minutes: 10,
        prompt: 'Queued local dispatch',
        target_ai: 'chatgpt',
        delivery_mode: 'api_dispatch',
        auto_execute: true,
      },
      t0,
    );
    expect(queuedAlarm.dispatch_id).toBeTruthy();
    expect(handleGetDispatchStatus(store, { dispatch_id: queuedAlarm.dispatch_id! }).status).toBe('queued');

    const cancelled = handleCancelDispatch(store, { dispatch_id: queuedAlarm.dispatch_id! }, t0);
    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.cancelled).toBe(true);
  });

  it('handles Relay tools over STDIO MCP handleJsonRpcLineAsync', async () => {
    const store = createTempStore();
    const fixedNow = () => new Date('2026-07-01T12:00:00.000Z');
    const ctx = { store, now: fixedNow };

    const alarmRes = await handleJsonRpcLineAsync(
      JSON.stringify({
        jsonrpc: '2.0',
        id: 101,
        method: 'tools/call',
        params: {
          name: 'schedule_alarm',
          arguments: { duration_minutes: 5, prompt: 'STDIO alarm', target_ai: 'gemini' },
        },
      }),
      ctx,
    );
    const alarmResult = alarmRes?.result as {
      isError: boolean;
      structuredContent: { alarm_id: string; resume_token: string };
    };
    expect(alarmResult.isError).toBe(false);
    expect(alarmResult.structuredContent.resume_token).toMatch(/^tb_res_/);

    const resumeRes = await handleJsonRpcLineAsync(
      JSON.stringify({
        jsonrpc: '2.0',
        id: 102,
        method: 'tools/call',
        params: {
          name: 'get_resume_context',
          arguments: { resume_token: alarmResult.structuredContent.resume_token },
        },
      }),
      ctx,
    );
    const resumeResult = resumeRes?.result as {
      isError: boolean;
      structuredContent: { resume_token: string };
    };
    expect(resumeResult.isError).toBe(false);
    expect(resumeResult.structuredContent.resume_token).toBe(alarmResult.structuredContent.resume_token);
  });
});
