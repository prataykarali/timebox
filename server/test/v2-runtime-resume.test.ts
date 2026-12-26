import { describe, expect, it } from 'vitest';
import { handleFetch } from '../src/index.js';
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
  Env,
  HONEST_COMPLETION_STATES,
  RUNTIME_STATES,
  TimeboxError,
  computeRuntimeState,
  isRuntimeState,
} from '../src/types.js';
import { createMockKV } from './mock-kv.js';

function createEnv(overrides: Partial<Env> = {}): Env {
  return {
    TIMEBOX_KV: createMockKV(),
    NTFY_URL: 'https://ntfy.sh/timebox-test',
    ...overrides,
  };
}

describe('Timebox V2.1 Connected Runtime (server)', () => {
  it('returns structured V2 check_timebox fields alongside backward-compatible v1 fields', async () => {
    const env = createEnv();
    const t0 = new Date('2026-06-15T12:00:00.000Z');

    const started = await handleStartTimebox(
      env,
      {
        title: 'Ship API v2',
        duration_minutes: 20,
        objective: 'Implement V2.1 Connected Runtime',
        definition_of_done: 'All unit tests and OpenAPI validation pass',
        scope_level: 'standard',
        profile: 'developer',
        timezone: 'UTC',
      },
      t0,
    );

    expect(started.server_now).toBe('2026-06-15T12:00:00.000Z');
    expect(started.now).toBe('2026-06-15T12:00:00.000Z');
    expect(started.objective).toBe('Implement V2.1 Connected Runtime');
    expect(started.definition_of_done).toBe('All unit tests and OpenAPI validation pass');
    expect(started.scope_level).toBe('standard');
    expect(started.profile).toBe('developer');
    expect(started.elapsed_percent).toBe(0);
    expect(started.percent_elapsed).toBe(0);
    expect(started.phase).toBe('roadmap');
    expect(started.canonical_phase).toBe('roadmap');
    expect(started.runtime_state).toBe('connected');
    expect(started.connection_state).toBe('connected');
    expect(started.paused).toBe(false);
    expect(started.status_header).toContain('[Timebox:');

    // At 16 min (80% -> wrapup / canonical wrap_up)
    const t16 = new Date(t0.getTime() + 16 * 60 * 1000);
    const wrap = await handleCheckTimebox(env, { session_id: started.session_id }, t16);
    expect(wrap.server_now).toBe(t16.toISOString());
    expect(wrap.remaining_seconds).toBe(240);
    expect(wrap.elapsed_percent).toBe(80);
    expect(wrap.phase).toBe('wrapup');
    expect(wrap.canonical_phase).toBe('wrap_up');
    expect(wrap.runtime_state).toBe('connected');
    expect(wrap.connection_state).toBe('connected');
    expect(wrap.status_header).toBe('[Timebox: 4m left | 80% — Wrap-Up & Verification]');

    // At 20 min (100% -> hard_stop / expired)
    const t20 = new Date(t0.getTime() + 20 * 60 * 1000);
    const expired = await handleCheckTimebox(env, { session_id: started.session_id }, t20);
    expect(expired.remaining_seconds).toBe(0);
    expect(expired.elapsed_percent).toBe(100);
    expect(expired.phase).toBe('hard_stop');
    expect(expired.canonical_phase).toBe('expired');
    expect(expired.runtime_state).toBe('expired');
    expect(expired.connection_state).toBe('expired');
    expect(expired.status_header).toBe('[Timebox: EXPIRED]');
  });

  it('defaults V2 metadata cleanly when start_timebox is called with v1 arguments only', async () => {
    const env = createEnv();
    const t0 = new Date('2026-06-15T12:00:00.000Z');
    const started = await handleStartTimebox(env, { title: 'Quick Draft', duration_minutes: 15 }, t0);

    expect(started.objective).toBe('Quick Draft');
    expect(started.scope_level).toBe('standard');
    expect(started.profile).toBe('general_sprint');
    expect(started.runtime_state).toBe('connected');
  });

  it('supports update_timebox pause and resume while preserving exact remaining time', async () => {
    const env = createEnv();
    const t0 = new Date('2026-06-15T12:00:00.000Z');
    const started = await handleStartTimebox(env, { title: 'Deep Work', duration_minutes: 20 }, t0);

    // Pause at +5 min (15 min remaining)
    const t5 = new Date(t0.getTime() + 5 * 60 * 1000);
    const paused = await handleUpdateTimebox(env, { session_id: started.session_id, action: 'pause' }, t5);
    expect(paused.paused).toBe(true);
    expect(paused.paused_at).toBe(t5.toISOString());
    expect(paused.remaining_seconds).toBe(900);
    expect(paused.elapsed_seconds).toBe(300);
    expect(paused.runtime_state).toBe('connected');

    // Check at +12 min (still paused -> remaining must STILL be 900s)
    const t12 = new Date(t0.getTime() + 12 * 60 * 1000);
    const stillPaused = await handleCheckTimebox(env, { session_id: started.session_id }, t12);
    expect(stillPaused.paused).toBe(true);
    expect(stillPaused.remaining_seconds).toBe(900);
    expect(stillPaused.elapsed_seconds).toBe(300);
    expect(stillPaused.elapsed_percent).toBe(25);

    // Resume at +15 min (paused for 10 min -> ends_at shifts from 12:20 to 12:30)
    const t15 = new Date(t0.getTime() + 15 * 60 * 1000);
    const resumed = await handleUpdateTimebox(env, { session_id: started.session_id, action: 'resume' }, t15);
    expect(resumed.paused).toBe(false);
    expect(resumed.paused_at).toBeUndefined();
    expect(resumed.ends_at).toBe('2026-06-15T12:30:00.000Z');
    expect(resumed.remaining_seconds).toBe(900);
    expect(resumed.elapsed_seconds).toBe(300);
    expect(resumed.elapsed_percent).toBe(25);

    // Check 5 min after resume (+20 min wall-clock -> 10 min elapsed, 10 min remaining, 50%)
    const t20 = new Date(t0.getTime() + 20 * 60 * 1000);
    const afterResume = await handleCheckTimebox(env, { session_id: started.session_id }, t20);
    expect(afterResume.elapsed_seconds).toBe(600);
    expect(afterResume.remaining_seconds).toBe(600);
    expect(afterResume.elapsed_percent).toBe(50);
    expect(afterResume.phase).toBe('focus');
  });

  it('supports update_timebox extend and replan and rejects invalid state transitions', async () => {
    const env = createEnv();
    const t0 = new Date('2026-06-15T12:00:00.000Z');
    const started = await handleStartTimebox(env, { title: 'Refactor', duration_minutes: 20 }, t0);

    // At +16 min (80% -> wrapup), extend by 20 min -> total 40 min -> 16/40 = 40% (focus)
    const t16 = new Date(t0.getTime() + 16 * 60 * 1000);
    const extended = await handleUpdateTimebox(
      env,
      { session_id: started.session_id, action: 'extend', extend_minutes: 20 },
      t16,
    );
    expect(extended.duration_minutes).toBe(40);
    expect(extended.ends_at).toBe('2026-06-15T12:40:00.000Z');
    expect(extended.elapsed_percent).toBe(40);
    expect(extended.phase).toBe('focus');

    // Replan scope_level and objective
    const replanned = await handleUpdateTimebox(
      env,
      {
        session_id: started.session_id,
        action: 'replan',
        objective: 'Ship minimum viable refactor',
        definition_of_done: 'Core module tests pass',
        scope_level: 'minimum_viable',
      },
      t16,
    );
    expect(replanned.objective).toBe('Ship minimum viable refactor');
    expect(replanned.definition_of_done).toBe('Core module tests pass');
    expect(replanned.scope_level).toBe('minimum_viable');
    expect(replanned.replan_count).toBe(1);

    // Invalid transition: resuming a non-paused session
    await expect(
      handleUpdateTimebox(env, { session_id: started.session_id, action: 'resume' }, t16),
    ).rejects.toThrowError(TimeboxError);

    // Invalid extend_minutes
    await expect(
      handleUpdateTimebox(env, { session_id: started.session_id, action: 'extend', extend_minutes: -5 }, t16),
    ).rejects.toThrowError(TimeboxError);

    // Finish session, then pausing a finished session must fail cleanly
    await handleFinishTimebox(
      env,
      { session_id: started.session_id, honest_completion: 'verified_complete' },
      t16,
    );
    await expect(
      handleUpdateTimebox(env, { session_id: started.session_id, action: 'pause' }, t16),
    ).rejects.toThrowError(/already finished/);
  });

  it('supports finish_timebox across all 5 Honest Completion states with structured summary', async () => {
    const env = createEnv();
    const t0 = new Date('2026-06-15T12:00:00.000Z');

    for (const state of HONEST_COMPLETION_STATES) {
      const started = await handleStartTimebox(
        env,
        { title: `Sprint ${state}`, duration_minutes: 15, profile: 'developer' },
        t0,
      );
      const finished = await handleFinishTimebox(
        env,
        {
          session_id: started.session_id,
          honest_completion: state,
          completed: ['Implemented core handler'],
          unfinished: state === 'verified_complete' ? [] : ['Add integration test'],
          decisions: ['Keep KV schema backward compatible'],
          next_action: state === 'verified_complete' ? '' : 'Run integration test suite',
        },
        new Date(t0.getTime() + 10 * 60 * 1000),
      );

      expect(finished.finished).toBe(true);
      expect(finished.honest_completion).toBe(state);
      expect(finished.runtime_state).toBe('expired');
      expect(finished.connection_state).toBe('expired');
      expect(finished.status_header).toBe('[Timebox: EXPIRED]');
      expect(finished.summary.completed).toEqual(['Implemented core handler']);
      expect(finished.summary.decisions).toEqual(['Keep KV schema backward compatible']);

      if (state === 'verified_complete') {
        expect(finished.verified).toBe(true);
        expect(finished.resume_token).toBeUndefined();
      } else {
        expect(finished.resume_token).toMatch(/^tb_res_[A-Za-z0-9_-]{32}$/);
        expect(finished.resume_snapshot?.honest_completion).toBe(state);
      }
    }
  });

  it('exports and surfaces explicit connected, degraded, and expired runtime states', async () => {
    expect(RUNTIME_STATES).toEqual(['connected', 'degraded', 'expired']);
    expect(isRuntimeState('connected')).toBe(true);
    expect(isRuntimeState('degraded')).toBe(true);
    expect(isRuntimeState('expired')).toBe(true);
    expect(isRuntimeState('unknown')).toBe(false);

    expect(computeRuntimeState()).toBe('connected');
    expect(computeRuntimeState({ degraded: true })).toBe('degraded');
    expect(computeRuntimeState({ isOvertime: true })).toBe('expired');
    expect(computeRuntimeState({ finished: true })).toBe('expired');

    // Health endpoint returns connected when KV is bound, degraded when unbound
    const healthyRes = await handleFetch(new Request('https://timebox.test/health'), createEnv());
    const healthyJson = (await healthyRes.json()) as { runtime_state: string; connection_state: string };
    expect(healthyJson.runtime_state).toBe('connected');
    expect(healthyJson.connection_state).toBe('connected');

    const degradedEnv = { TIMEBOX_KV: undefined as unknown as KVNamespace };
    const degradedRes = await handleFetch(new Request('https://timebox.test/health'), degradedEnv);
    const degradedJson = (await degradedRes.json()) as { runtime_state: string; status: string };
    expect(degradedJson.runtime_state).toBe('degraded');
    expect(degradedJson.status).toBe('degraded');

    // Tool call without KV returns degraded runtime_state in error payload
    const errRes = await handleFetch(
      new Request('https://timebox.test/api/timebox/tb_missing'),
      degradedEnv,
    );
    expect(errRes.status).toBe(500);
    const errJson = (await errRes.json()) as { code: string; runtime_state: string };
    expect(errJson.code).toBe('KV_NOT_CONFIGURED');
    expect(errJson.runtime_state).toBe('degraded');
  });

  it('deduplicates scheduled check-ins by dedupe_id and clears dedupe key on cancel', async () => {
    const env = createEnv();
    const t0 = new Date('2026-06-15T12:00:00.000Z');

    const first = await handleScheduleCheckin(
      env,
      {
        message: 'Wrap up sprint',
        delay_minutes: 30,
        session_id: 'tb_session1',
        dedupe_id: 'wrapup-reminder-1',
      },
      t0,
    );
    expect(first.dedupe_id).toBe('wrapup-reminder-1');
    expect(first.deduplicated).toBe(false);

    const second = await handleScheduleCheckin(
      env,
      {
        message: 'Wrap up sprint (duplicate call)',
        delay_minutes: 30,
        session_id: 'tb_session1',
        dedupe_id: 'wrapup-reminder-1',
      },
      new Date(t0.getTime() + 5000),
    );
    expect(second.checkin_id).toBe(first.checkin_id);
    expect(second.deduplicated).toBe(true);

    // Cancel clears dedupe lock so a fresh reminder with same dedupe_id can be created
    await handleCancelCheckin(env, { checkin_id: first.checkin_id }, new Date(t0.getTime() + 10000));
    const third = await handleScheduleCheckin(
      env,
      {
        message: 'Wrap up sprint (rescheduled)',
        delay_minutes: 45,
        session_id: 'tb_session1',
        dedupe_id: 'wrapup-reminder-1',
      },
      new Date(t0.getTime() + 15000),
    );
    expect(third.checkin_id).not.toBe(first.checkin_id);
    expect(third.deduplicated).toBe(false);
  });

  it('generates opaque random resume tokens without leaking private snapshot data and enforces TTL expiration', async () => {
    const env = createEnv();
    const t0 = new Date('2026-06-15T12:00:00.000Z');
    const secretObjective = 'SUPER_SECRET_MERGER_PROJECT_ALPHA';

    const created = await handleCreateResumeSnapshot(
      env,
      {
        objective: secretObjective,
        definition_of_done: 'Confidential board deck reviewed',
        completed: ['Drafted financials'],
        unfinished: ['Finalize risk section'],
        decisions: ['Use conservative projections'],
        next_action: 'Review slide 12 with CFO',
        profile: 'general_sprint',
        scope_level: 'minimum_viable',
        ttl_hours: 2,
      },
      t0,
    );

    // Token must be opaque random format and must NOT contain or base64-encode private fields
    expect(created.resume_token).toMatch(/^tb_res_[A-Za-z0-9_-]{32}$/);
    expect(created.resume_token).not.toContain(secretObjective);
    expect(created.resume_token).not.toContain('SUPER_SECRET');
    expect(Buffer.from(created.resume_token.slice('tb_res_'.length), 'base64url').toString('utf8')).not.toContain(
      'SECRET',
    );
    expect(created.expires_at).toBe('2026-06-15T14:00:00.000Z');

    // Resume within TTL starts a fresh timebox session pre-populated with snapshot context
    const t1 = new Date('2026-06-15T13:00:00.000Z');
    const resumed = await handleResumeTimebox(
      env,
      {
        resume_token: created.resume_token,
        duration_minutes: 30,
      },
      t1,
    );
    expect(resumed.resumed).toBe(true);
    expect(resumed.snapshot.objective).toBe(secretObjective);
    expect(resumed.snapshot.next_action).toBe('Review slide 12 with CFO');
    expect(resumed.session).toBeDefined();
    expect(resumed.session?.objective).toBe(secretObjective);
    expect(resumed.session?.definition_of_done).toBe('Confidential board deck reviewed');
    expect(resumed.session?.scope_level).toBe('minimum_viable');
    expect(resumed.session?.profile).toBe('general_sprint');
    expect(resumed.session?.duration_minutes).toBe(30);

    // Fetch-only mode (start_new_session: false)
    const fetchedOnly = await handleResumeTimebox(
      env,
      { resume_token: created.resume_token, start_new_session: false },
      t1,
    );
    expect(fetchedOnly.session).toBeUndefined();
    expect(fetchedOnly.snapshot.objective).toBe(secretObjective);

    // After TTL expiration -> rejected with RESUME_TOKEN_EXPIRED
    const tExpired = new Date('2026-06-15T14:00:01.000Z');
    await expect(
      handleResumeTimebox(env, { resume_token: created.resume_token }, tExpired),
    ).rejects.toThrowError(/expired/i);

    // Unknown token -> rejected with RESUME_TOKEN_NOT_FOUND
    await expect(
      handleResumeTimebox(env, { resume_token: 'tb_res_nonexistent_token_value' }, t1),
    ).rejects.toThrowError(/not found/i);
  });

  it('exposes update, finish, and resume flows cleanly over REST endpoints', async () => {
    const env = createEnv();
    const t0 = new Date('2026-06-15T12:00:00.000Z');

    const startRes = await handleFetch(
      new Request('https://timebox.test/api/timebox/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'REST V2 Sprint',
          duration_minutes: 25,
          profile: 'developer',
          scope_level: 'standard',
        }),
      }),
      env,
      t0,
    );
    expect(startRes.status).toBe(200);
    const started = (await startRes.json()) as { session_id: string };

    const updateRes = await handleFetch(
      new Request(`https://timebox.test/api/timebox/${started.session_id}/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'pause' }),
      }),
      env,
      new Date(t0.getTime() + 5 * 60 * 1000),
    );
    expect(updateRes.status).toBe(200);
    const updated = (await updateRes.json()) as { paused: boolean };
    expect(updated.paused).toBe(true);

    const finishRes = await handleFetch(
      new Request(`https://timebox.test/api/timebox/${started.session_id}/finish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          honest_completion: 'partial_verified',
          completed: ['Wired REST routes'],
          unfinished: ['Deploy to staging'],
          next_action: 'Run wrangler deploy',
          create_resume_token: true,
        }),
      }),
      env,
      new Date(t0.getTime() + 10 * 60 * 1000),
    );
    expect(finishRes.status).toBe(200);
    const finished = (await finishRes.json()) as { resume_token: string; honest_completion: string };
    expect(finished.honest_completion).toBe('partial_verified');
    expect(finished.resume_token).toMatch(/^tb_res_/);

    const resumeRes = await handleFetch(
      new Request('https://timebox.test/api/timebox/resume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resume_token: finished.resume_token,
          duration_minutes: 20,
        }),
      }),
      env,
      new Date(t0.getTime() + 20 * 60 * 1000),
    );
    expect(resumeRes.status).toBe(200);
    const resumed = (await resumeRes.json()) as { resumed: boolean; session: { duration_minutes: number } };
    expect(resumed.resumed).toBe(true);
    expect(resumed.session.duration_minutes).toBe(20);
  });
});
