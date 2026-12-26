import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { StateStore } from '../src/store.js';
import {
  TOOL_DEFINITIONS,
  dispatchTool,
  handleCancelCheckin,
  handleCheckTimebox,
  handleGetTime,
  handleScheduleCheckin,
  handleStartTimebox,
} from '../src/tools.js';
import { TimeboxError } from '../src/types.js';

const tempDirs: string[] = [];

function createTempStore(): StateStore {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'timebox-tools-test-'));
  tempDirs.push(dir);
  return new StateStore(path.join(dir, 'state.json'));
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('Timebox CLI tools', () => {
  it('exposes the 15 Timebox + Relay tool definitions (preserving all 9 core tools)', () => {
    expect(TOOL_DEFINITIONS.map((t) => t.name)).toEqual([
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
  });

  it('get_time returns UTC and localized timezone details', () => {
    const now = new Date('2026-06-15T14:30:00.000Z');
    const result = handleGetTime({ timezone: 'America/New_York' }, now);

    expect(result.utc).toBe('2026-06-15T14:30:00.000Z');
    expect(result.timezone).toBe('America/New_York');
    expect(result.local_date).toBe('2026-06-15');
    expect(result.local_time).toBe('10:30:00');
    expect(result.utc_offset).toBe('UTC-4');
  });

  it('get_time rejects invalid timezones', () => {
    expect(() => handleGetTime({ timezone: 'Mars/Olympus_Mons' })).toThrowError(TimeboxError);
  });

  it('start_timebox and check_timebox progress through all 4 pacing phases', () => {
    const store = createTempStore();
    const t0 = new Date('2026-06-15T10:00:00.000Z');

    const started = handleStartTimebox(
      store,
      { title: 'Architecture Review', duration_minutes: 20, goal: 'Finalize API contract' },
      t0,
    );

    expect(started.session_id).toMatch(/^tb_/);
    expect(started.phase).toBe('roadmap');
    expect(started.phase_band).toBe('0-15%');
    expect(started.remaining_seconds).toBe(1200);

    // 10 min elapsed -> 50% (Focus)
    const mid = handleCheckTimebox(
      store,
      { session_id: started.session_id },
      new Date(t0.getTime() + 10 * 60 * 1000),
    );
    expect(mid.phase).toBe('focus');
    expect(mid.phase_band).toBe('15-70%');
    expect(mid.percent_elapsed).toBe(50);

    // 16 min elapsed -> 80% (Wrap-Up)
    const wrap = handleCheckTimebox(
      store,
      { session_id: started.session_id },
      new Date(t0.getTime() + 16 * 60 * 1000),
    );
    expect(wrap.phase).toBe('wrapup');
    expect(wrap.phase_band).toBe('70-90%');

    // 19 min elapsed -> 95% (Finalization)
    const finalization = handleCheckTimebox(
      store,
      { session_id: started.session_id },
      new Date(t0.getTime() + 19 * 60 * 1000),
    );
    expect(finalization.phase).toBe('finalization');
    expect(finalization.phase_band).toBe('90-100%');
    expect(finalization.is_overtime).toBe(false);

    // 22 min elapsed -> 100% (Hard Stop + 120s overtime)
    const hardStop = handleCheckTimebox(
      store,
      { session_id: started.session_id },
      new Date(t0.getTime() + 22 * 60 * 1000),
    );
    expect(hardStop.phase).toBe('hard_stop');
    expect(hardStop.phase_band).toBe('100%');
    expect(hardStop.is_overtime).toBe(true);
    expect(hardStop.overtime_seconds).toBe(120);
  });

  it('schedule_checkin and cancel_checkin persist and update state', () => {
    const store = createTempStore();
    const now = new Date('2026-06-15T10:00:00.000Z');

    const scheduled = handleScheduleCheckin(
      store,
      {
        message: 'Check CI build status',
        delay_minutes: 30,
        ai_client: 'claude',
        channel: 'terminal',
      },
      now,
    );

    expect(scheduled.checkin_id).toMatch(/^chk_/);
    expect(scheduled.status).toBe('scheduled');
    expect(scheduled.channel).toBe('terminal');
    expect(scheduled.trigger_at).toBe('2026-06-15T10:30:00.000Z');
    expect(scheduled.deep_link).toMatch(/^https:\/\/claude\.ai\/new\?q=/);

    const cancelled = handleCancelCheckin(
      store,
      { checkin_id: scheduled.checkin_id },
      new Date('2026-06-15T10:05:00.000Z'),
    );
    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.cancelled_at).toBe('2026-06-15T10:05:00.000Z');
  });

  it('dispatchTool throws UNKNOWN_TOOL for unrecognized tool names', () => {
    const store = createTempStore();
    expect(() => dispatchTool(store, 'nonexistent_tool')).toThrowError(/Unknown tool/);
  });
});
