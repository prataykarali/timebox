import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { LocalScheduler } from '../src/scheduler.js';
import { StateStore } from '../src/store.js';
import {
  handleCancelCheckin,
  handleCheckTimebox,
  handleCreateResumeSnapshot,
  handleFinishTimebox,
  handleResumeTimebox,
  handleScheduleCheckin,
  handleStartTimebox,
  handleUpdateTimebox,
} from '../src/tools.js';
import {
  HONEST_COMPLETION_STATES,
  RUNTIME_STATES,
  TimeboxError,
  computeRuntimeState,
} from '../src/types.js';

const tempDirs: string[] = [];

function createTempStore(): StateStore {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'timebox-v2-test-'));
  tempDirs.push(dir);
  return new StateStore(path.join(dir, 'state.json'));
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('Timebox V2.1 Connected Runtime & Resume (CLI)', () => {
  it('returns structured V2 check_timebox fields alongside backward-compatible fields', () => {
    const store = createTempStore();
    const t0 = new Date('2026-06-15T10:00:00.000Z');

    const started = handleStartTimebox(
      store,
      {
        title: 'Study Systems',
        duration_minutes: 20,
        objective: 'Master Raft consensus',
        definition_of_done: 'Pass 5 active-recall questions',
        scope_level: 'stretch',
        profile: 'study',
      },
      t0,
    );

    expect(started.server_now).toBe(t0.toISOString());
    expect(started.objective).toBe('Master Raft consensus');
    expect(started.definition_of_done).toBe('Pass 5 active-recall questions');
    expect(started.scope_level).toBe('stretch');
    expect(started.profile).toBe('study');
    expect(started.elapsed_percent).toBe(0);
    expect(started.canonical_phase).toBe('roadmap');
    expect(started.runtime_state).toBe('connected');
    expect(started.connection_state).toBe('connected');
    expect(started.paused).toBe(false);
    expect(started.status_header).toContain('[Timebox:');

    const expired = handleCheckTimebox(
      store,
      { session_id: started.session_id },
      new Date(t0.getTime() + 20 * 60 * 1000),
    );
    expect(expired.remaining_seconds).toBe(0);
    expect(expired.elapsed_percent).toBe(100);
    expect(expired.canonical_phase).toBe('expired');
    expect(expired.runtime_state).toBe('expired');
    expect(expired.status_header).toBe('[Timebox: EXPIRED]');
  });

  it('supports update_timebox pause/resume (freezing countdown), extend, and replan', () => {
    const store = createTempStore();
    const t0 = new Date('2026-06-15T10:00:00.000Z');

    const started = handleStartTimebox(store, { title: 'CLI Sprint', duration_minutes: 20 }, t0);

    // Pause at +5 min
    const t5 = new Date(t0.getTime() + 5 * 60 * 1000);
    const paused = handleUpdateTimebox(store, { session_id: started.session_id, action: 'pause' }, t5);
    expect(paused.paused).toBe(true);
    expect(paused.remaining_seconds).toBe(900);

    // Check 8 min later while paused: remaining_seconds stays frozen at 900
    const t13 = new Date(t0.getTime() + 13 * 60 * 1000);
    const checked = handleCheckTimebox(store, { session_id: started.session_id }, t13);
    expect(checked.paused).toBe(true);
    expect(checked.remaining_seconds).toBe(900);
    expect(checked.elapsed_seconds).toBe(300);

    // Resume at +15 min (paused 10 min)
    const t15 = new Date(t0.getTime() + 15 * 60 * 1000);
    const resumed = handleUpdateTimebox(store, { session_id: started.session_id, action: 'resume' }, t15);
    expect(resumed.paused).toBe(false);
    expect(resumed.remaining_seconds).toBe(900);
    expect(resumed.ends_at).toBe('2026-06-15T10:30:00.000Z');

    // Extend by 10 min
    const extended = handleUpdateTimebox(
      store,
      { session_id: started.session_id, action: 'extend', extend_minutes: 10 },
      t15,
    );
    expect(extended.duration_minutes).toBe(30);
    expect(extended.ends_at).toBe('2026-06-15T10:40:00.000Z');

    // Replan
    const replanned = handleUpdateTimebox(
      store,
      {
        session_id: started.session_id,
        action: 'replan',
        objective: 'Ship MVP tests',
        scope_level: 'minimum_viable',
      },
      t15,
    );
    expect(replanned.objective).toBe('Ship MVP tests');
    expect(replanned.scope_level).toBe('minimum_viable');
  });

  it('supports finish_timebox across all 5 Honest Completion states and prevents further updates', () => {
    const store = createTempStore();
    const t0 = new Date('2026-06-15T10:00:00.000Z');

    for (const state of HONEST_COMPLETION_STATES) {
      const started = handleStartTimebox(store, { title: `Task ${state}`, duration_minutes: 15 }, t0);
      const finished = handleFinishTimebox(
        store,
        {
          session_id: started.session_id,
          honest_completion: state,
          completed: ['Step 1'],
          unfinished: state === 'verified_complete' ? [] : ['Step 2'],
          decisions: ['Keep minimal diff'],
          next_action: state === 'verified_complete' ? '' : 'Complete Step 2',
        },
        new Date(t0.getTime() + 12 * 60 * 1000),
      );
      expect(finished.honest_completion).toBe(state);
      expect(finished.runtime_state).toBe('expired');
      expect(finished.status_header).toBe('[Timebox: EXPIRED]');

      expect(() =>
        handleUpdateTimebox(store, { session_id: started.session_id, action: 'pause' }, t0),
      ).toThrowError(TimeboxError);
    }
  });

  it('skips hard-stop scheduler notifications for paused or finished sessions', async () => {
    const store = createTempStore();
    const t0 = new Date('2026-06-15T10:00:00.000Z');

    const pausedSession = handleStartTimebox(store, { title: 'Paused', duration_minutes: 10 }, t0);
    handleUpdateTimebox(store, { session_id: pausedSession.session_id, action: 'pause' }, new Date(t0.getTime() + 2 * 60 * 1000));

    const finishedSession = handleStartTimebox(store, { title: 'Finished', duration_minutes: 10 }, t0);
    handleFinishTimebox(
      store,
      { session_id: finishedSession.session_id, honest_completion: 'verified_complete' },
      new Date(t0.getTime() + 3 * 60 * 1000),
    );

    const scheduler = new LocalScheduler(store, { enableBell: false });
    const tick = await scheduler.tick(new Date(t0.getTime() + 15 * 60 * 1000));
    expect(tick).toEqual({ checkinsFired: 0, timeboxesNotified: 0 });
  });

  it('deduplicates check-ins by dedupe_id and supports explicit runtime states', () => {
    expect(RUNTIME_STATES).toEqual(['connected', 'degraded', 'expired']);
    expect(computeRuntimeState({ degraded: true })).toBe('degraded');

    const store = createTempStore();
    const t0 = new Date('2026-06-15T10:00:00.000Z');

    const first = handleScheduleCheckin(
      store,
      { message: 'Check PR', delay_minutes: 20, session_id: 'tb_1', dedupe_id: 'pr-check' },
      t0,
    );
    expect(first.deduplicated).toBe(false);

    const second = handleScheduleCheckin(
      store,
      { message: 'Check PR duplicate', delay_minutes: 20, session_id: 'tb_1', dedupe_id: 'pr-check' },
      t0,
    );
    expect(second.checkin_id).toBe(first.checkin_id);
    expect(second.deduplicated).toBe(true);

    // Cancelling allows a new check-in with the same dedupe_id
    handleCancelCheckin(store, { checkin_id: first.checkin_id }, t0);
    const third = handleScheduleCheckin(
      store,
      { message: 'Check PR again', delay_minutes: 25, session_id: 'tb_1', dedupe_id: 'pr-check' },
      t0,
    );
    expect(third.checkin_id).not.toBe(first.checkin_id);
    expect(third.deduplicated).toBe(false);
  });

  it('generates opaque random resume tokens, enforces TTL expiration, and restores context on resume_timebox', () => {
    const store = createTempStore();
    const t0 = new Date('2026-06-15T10:00:00.000Z');
    const privateObjective = 'PRIVATE_CLIENT_CONTRACT_XYZ';

    const created = handleCreateResumeSnapshot(
      store,
      {
        objective: privateObjective,
        definition_of_done: 'Redlines finalized',
        completed: ['Reviewed section 1'],
        unfinished: ['Review liability cap'],
        decisions: ['Escalate indemnity clause'],
        next_action: 'Draft indemnity counterproposal',
        profile: 'general_sprint',
        scope_level: 'standard',
        ttl_hours: 1,
      },
      t0,
    );

    expect(created.resume_token).toMatch(/^tb_res_[A-Za-z0-9_-]{32}$/);
    expect(created.resume_token).not.toContain('PRIVATE');
    expect(created.resume_token).not.toContain('CONTRACT');

    const resumed = handleResumeTimebox(
      store,
      { resume_token: created.resume_token, duration_minutes: 15 },
      new Date(t0.getTime() + 30 * 60 * 1000),
    );
    expect(resumed.resumed).toBe(true);
    expect(resumed.snapshot.objective).toBe(privateObjective);
    expect(resumed.session?.objective).toBe(privateObjective);
    expect(resumed.session?.definition_of_done).toBe('Redlines finalized');
    expect(resumed.session?.duration_minutes).toBe(15);

    // Expired token rejected
    expect(() =>
      handleResumeTimebox(
        store,
        { resume_token: created.resume_token },
        new Date(t0.getTime() + 61 * 60 * 1000),
      ),
    ).toThrowError(/expired/i);
  });
});
