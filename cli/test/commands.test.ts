import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  formatDuration,
  renderProgressBar,
  runCheckinCommand,
  runStartCommand,
  runStatusCommand,
} from '../src/commands.js';
import { handleJsonRpcLine } from '../src/mcp-stdio.js';
import { StateStore } from '../src/store.js';

const tempDirs: string[] = [];

function createTempStore(): StateStore {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'timebox-cmd-test-'));
  tempDirs.push(dir);
  return new StateStore(path.join(dir, 'state.json'));
}

function createCaptureIO(store: StateStore, now?: () => Date) {
  let stdout = '';
  let stderr = '';
  return {
    io: {
      store,
      now,
      stdout: {
        write: (chunk: string | Uint8Array) => {
          stdout += String(chunk);
          return true;
        },
      },
      stderr: {
        write: (chunk: string | Uint8Array) => {
          stderr += String(chunk);
          return true;
        },
      },
    },
    getStdout: () => stdout,
    getStderr: () => stderr,
  };
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('CLI formatting helpers', () => {
  it('renders clean ASCII progress bars', () => {
    expect(renderProgressBar(0, 20)).toBe('[--------------------] 0.0%');
    expect(renderProgressBar(50, 20)).toBe('[##########----------] 50.0%');
    expect(renderProgressBar(100, 20)).toBe('[####################] 100.0%');
    expect(renderProgressBar(125, 10)).toBe('[##########] 100.0%');
  });

  it('formats durations cleanly', () => {
    expect(formatDuration(45)).toBe('45s');
    expect(formatDuration(1500)).toBe('25m 00s');
    expect(formatDuration(3665)).toBe('1h 01m');
  });
});

describe('direct CLI subcommands (start, status, checkin)', () => {
  it('starts a timebox, persists to state.json, and shares state with status and MCP tools', () => {
    const store = createTempStore();
    const t0 = new Date('2026-06-15T12:00:00.000Z');
    const startCap = createCaptureIO(store, () => t0);

    const startCode = runStartCommand(
      ['25', 'Refactor auth flow', '--goal', 'Ship PR with passing tests'],
      startCap.io,
    );
    expect(startCode).toBe(0);
    expect(startCap.getStderr()).toBe('');
    expect(startCap.getStdout()).toContain('Timebox started: Refactor auth flow');
    expect(startCap.getStdout()).toContain('25m 00s');
    expect(startCap.getStdout()).toContain('0-15% — Roadmap & Goal Lock');
    expect(startCap.getStdout()).toContain('Ship PR with passing tests');

    const idMatch = startCap.getStdout().match(/Session ID:\s+(tb_[a-z0-9]+)/);
    expect(idMatch).toBeTruthy();
    const sessionId = idMatch![1]!;

    // 12.5 minutes later -> 50% Focus
    const tFocus = new Date(t0.getTime() + 12.5 * 60 * 1000);
    const statusCap = createCaptureIO(store, () => tFocus);
    const statusCode = runStatusCommand([], statusCap.io);
    expect(statusCode).toBe(0);
    expect(statusCap.getStdout()).toContain(sessionId);
    expect(statusCap.getStdout()).toContain('[##########----------] 50.0%');
    expect(statusCap.getStdout()).toContain('15-70% — Focused Execution');
    expect(statusCap.getStdout()).toContain('12m 30s remaining');

    // Verify STDIO MCP check_timebox reads the exact same session from state.json
    const mcpRes = handleJsonRpcLine(
      JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'check_timebox', arguments: { session_id: sessionId } },
      }),
      { store, now: () => tFocus },
    );
    const mcpResult = mcpRes?.result as { isError: boolean; structuredContent: { phase: string } };
    expect(mcpResult.isError).toBe(false);
    expect(mcpResult.structuredContent.phase).toBe('focus');

    // 30 minutes later -> 100% Hard Stop (overtime)
    const tOver = new Date(t0.getTime() + 30 * 60 * 1000);
    const specificCap = createCaptureIO(store, () => tOver);
    const specificCode = runStatusCommand([sessionId], specificCap.io);
    expect(specificCode).toBe(0);
    expect(specificCap.getStdout()).toContain('[####################] 100.0%');
    expect(specificCap.getStdout()).toContain('100% — Hard Stop (EXPIRED)');
    expect(specificCap.getStdout()).toContain('overtime +5m 00s');

    // Listing without --all hides overtime sessions and prints hint
    const emptyActiveCap = createCaptureIO(store, () => tOver);
    expect(runStatusCommand([], emptyActiveCap.io)).toBe(0);
    expect(emptyActiveCap.getStdout()).toContain('No active timeboxes');
    expect(emptyActiveCap.getStdout()).toContain('--all');

    // Listing with --all shows overtime sessions
    const allCap = createCaptureIO(store, () => tOver);
    expect(runStatusCommand(['--all'], allCap.io)).toBe(0);
    expect(allCap.getStdout()).toContain(sessionId);
  });

  it('prints helpful message when no timeboxes exist', () => {
    const store = createTempStore();
    const cap = createCaptureIO(store);
    expect(runStatusCommand([], cap.io)).toBe(0);
    expect(cap.getStdout()).toContain('No active timeboxes');
    expect(cap.getStdout()).toContain('npx timebox-mcp start');
  });

  it('schedules a check-in with confirmation and 1-tap AI deep link', () => {
    const store = createTempStore();
    const t0 = new Date('2026-06-15T12:00:00.000Z');
    const cap = createCaptureIO(store, () => t0);

    const code = runCheckinCommand(['60', 'Review PR #42', '--client', 'claude'], cap.io);
    expect(code).toBe(0);
    expect(cap.getStderr()).toBe('');
    expect(cap.getStdout()).toContain('Check-in scheduled: Review PR #42');
    expect(cap.getStdout()).toContain('AI Client:   claude');
    expect(cap.getStdout()).toContain('https://claude.ai/new?q=');

    const checkins = store.listCheckins();
    expect(checkins).toHaveLength(1);
    expect(checkins[0]?.ai_client).toBe('claude');
    expect(checkins[0]?.status).toBe('scheduled');
  });

  it('returns exit code 1 for invalid arguments across start, status, and checkin', () => {
    const store = createTempStore();

    const badStart = createCaptureIO(store);
    expect(runStartCommand(['abc', 'Title'], badStart.io)).toBe(1);
    expect(badStart.getStderr()).toContain('Invalid duration');

    const missingTitle = createCaptureIO(store);
    expect(runStartCommand(['25'], missingTitle.io)).toBe(1);
    expect(missingTitle.getStderr()).toContain('Missing required arguments');

    const missingSession = createCaptureIO(store);
    expect(runStatusCommand(['tb_doesnotexist'], missingSession.io)).toBe(1);
    expect(missingSession.getStderr()).toContain('SESSION_NOT_FOUND');

    const badClient = createCaptureIO(store);
    expect(runCheckinCommand(['30', 'Ping me', '--client', 'invalid'], badClient.io)).toBe(1);
    expect(badClient.getStderr()).toContain('Invalid --client');
  });
});
