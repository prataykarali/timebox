import { describe, expect, it, vi } from 'vitest';
import { processDueCheckins } from '../src/notifications.js';
import { handleCancelCheckin, handleScheduleCheckin } from '../src/tools.js';
import { Env } from '../src/types.js';
import { createMockKV } from './mock-kv.js';

function createEnv(overrides: Partial<Env> = {}): Env {
  return {
    TIMEBOX_KV: createMockKV(),
    ...overrides,
  };
}

describe('scheduled check-ins & delivery', () => {
  it('delivers due Telegram check-in with inline 1-tap button and skips future ones', async () => {
    const env = createEnv({
      TELEGRAM_BOT_TOKEN: 'bot-token-123',
      TELEGRAM_CHAT_ID: '999888',
    });
    const t0 = new Date('2026-06-15T10:00:00.000Z');

    const dueCheckin = await handleScheduleCheckin(
      env,
      {
        message: 'Review architecture doc',
        delay_minutes: 30,
        ai_client: 'claude',
        channel: 'telegram',
      },
      t0,
    );

    await handleScheduleCheckin(
      env,
      {
        message: 'Evening retro',
        delay_minutes: 120,
        ai_client: 'chatgpt',
        channel: 'telegram',
      },
      t0,
    );

    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    // Run cron 45 minutes later — only the first check-in is due
    const t45 = new Date(t0.getTime() + 45 * 60 * 1000);
    const summary = await processDueCheckins(env, t45, fetchMock);

    expect(summary).toEqual({ checked: 2, due: 1, delivered: 1, failed: 0 });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.telegram.org/botbot-token-123/sendMessage');
    const body = JSON.parse(String(init.body));
    expect(body.chat_id).toBe('999888');
    expect(body.reply_markup.inline_keyboard[0][0].url).toBe(dueCheckin.deep_link);
    expect(body.reply_markup.inline_keyboard[0][0].text).toBe('Continue in Claude');

    // Second run at same timestamp should not re-deliver
    const secondRun = await processDueCheckins(env, t45, fetchMock);
    expect(secondRun.delivered).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('delivers Discord, ntfy, and generic webhook check-ins', async () => {
    const env = createEnv({
      DISCORD_WEBHOOK_URL: 'https://discord.com/api/webhooks/1/abc',
      NTFY_URL: 'https://ntfy.sh/timebox-test-topic',
      WEBHOOK_URL: 'https://example.com/hook',
      WEBHOOK_AUTH_HEADER: 'Bearer hook-secret',
    });
    const t0 = new Date('2026-06-15T10:00:00.000Z');

    await handleScheduleCheckin(env, { message: 'Discord ping', delay_minutes: 5, channel: 'discord', ai_client: 'chatgpt' }, t0);
    await handleScheduleCheckin(env, { message: 'ntfy ping', delay_minutes: 5, channel: 'ntfy', ai_client: 'gemini' }, t0);
    await handleScheduleCheckin(env, { message: 'Webhook ping', delay_minutes: 5, channel: 'webhook', ai_client: 'claude' }, t0);

    const fetchMock = vi.fn().mockResolvedValue(new Response('ok', { status: 200 }));
    const t10 = new Date(t0.getTime() + 10 * 60 * 1000);
    const summary = await processDueCheckins(env, t10, fetchMock);

    expect(summary).toEqual({ checked: 3, due: 3, delivered: 3, failed: 0 });
    expect(fetchMock).toHaveBeenCalledTimes(3);

    const urls = fetchMock.mock.calls.map((c) => c[0]);
    expect(urls).toContain('https://discord.com/api/webhooks/1/abc');
    expect(urls).toContain('https://ntfy.sh/timebox-test-topic');
    expect(urls).toContain('https://example.com/hook');

    const webhookCall = fetchMock.mock.calls.find((c) => c[0] === 'https://example.com/hook');
    expect((webhookCall?.[1]?.headers as Record<string, string>).Authorization).toBe('Bearer hook-secret');
  });

  it('cancels a scheduled check-in so Cron never delivers it', async () => {
    const env = createEnv({
      NTFY_URL: 'https://ntfy.sh/timebox-cancel-test',
    });
    const t0 = new Date('2026-06-15T10:00:00.000Z');

    const scheduled = await handleScheduleCheckin(
      env,
      { message: 'Cancel me', delay_minutes: 10, channel: 'ntfy' },
      t0,
    );

    const cancelled = await handleCancelCheckin(env, { checkin_id: scheduled.checkin_id }, t0);
    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.cancelled_at).toBeDefined();

    const fetchMock = vi.fn();
    const t20 = new Date(t0.getTime() + 20 * 60 * 1000);
    const summary = await processDueCheckins(env, t20, fetchMock);

    expect(summary.delivered).toBe(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('marks check-in as failed when downstream channel returns an error', async () => {
    const env = createEnv({
      WEBHOOK_URL: 'https://example.com/failing-hook',
    });
    const t0 = new Date('2026-06-15T10:00:00.000Z');

    await handleScheduleCheckin(env, { message: 'Will fail', delay_minutes: 1, channel: 'webhook' }, t0);

    const fetchMock = vi.fn().mockResolvedValue(new Response('Server Error', { status: 500 }));
    const t5 = new Date(t0.getTime() + 5 * 60 * 1000);
    const summary = await processDueCheckins(env, t5, fetchMock);

    expect(summary).toEqual({ checked: 1, due: 1, delivered: 0, failed: 1 });
  });
});
