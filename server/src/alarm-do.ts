import { FetchLike } from './dispatch.js';
import { fireAlarmRecord } from './relay.js';
import { Env, ScheduledAlarm } from './types.js';

const STORAGE_ALARM_KEY = 'alarm_record';

/**
 * Cloudflare Durable Object that holds an authoritative session deadline and
 * schedules a real Durable Object `alarm()` independent of incoming HTTP requests
 * or active LLM chat sessions.
 */
export class TimeboxAlarmDO {
  private readonly state: DurableObjectState;
  private readonly env: Env;
  private readonly fetchImpl: FetchLike;

  constructor(state: DurableObjectState, env: Env, fetchImpl: FetchLike = fetch) {
    this.state = state;
    this.env = env;
    this.fetchImpl = fetchImpl;
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'POST' && url.pathname === '/schedule') {
      const alarm = (await request.json()) as ScheduledAlarm;
      const deadlineMs = Date.parse(alarm.deadline_at);
      if (Number.isNaN(deadlineMs)) {
        return new Response(JSON.stringify({ error: 'Invalid deadline_at timestamp.' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      await this.state.storage.put(STORAGE_ALARM_KEY, alarm);
      await this.state.storage.setAlarm(deadlineMs);

      return new Response(JSON.stringify({ scheduled: true, alarm_id: alarm.alarm_id, deadline_at: alarm.deadline_at }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (request.method === 'POST' && url.pathname === '/cancel') {
      const existing = await this.state.storage.get<ScheduledAlarm>(STORAGE_ALARM_KEY);
      await this.state.storage.deleteAlarm();
      if (existing) {
        const cancelled: ScheduledAlarm = {
          ...existing,
          status: 'cancelled',
          cancelled_at: new Date().toISOString(),
        };
        await this.state.storage.put(STORAGE_ALARM_KEY, cancelled);
        return new Response(JSON.stringify({ cancelled: true, alarm: cancelled }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ cancelled: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (request.method === 'GET' && url.pathname === '/status') {
      const existing = await this.state.storage.get<ScheduledAlarm>(STORAGE_ALARM_KEY);
      if (!existing) {
        return new Response(JSON.stringify({ error: 'Alarm not found in Durable Object storage.' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify(existing), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ error: 'Not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  /**
   * Real Durable Object alarm handler — fires `timebox.session.expired` even when
   * the user's browser or AI chat is completely closed, with bounded retry backoff.
   */
  async alarm(now: Date = new Date()): Promise<void> {
    const stored = await this.state.storage.get<ScheduledAlarm>(STORAGE_ALARM_KEY);
    if (!stored || stored.status === 'cancelled' || stored.status === 'fired') {
      return;
    }

    const outcome = await fireAlarmRecord(this.env, stored, now, this.fetchImpl);
    await this.state.storage.put(STORAGE_ALARM_KEY, outcome.alarm);

    if (outcome.shouldRetry && outcome.retryAtMs) {
      await this.state.storage.setAlarm(outcome.retryAtMs);
    }
  }
}
