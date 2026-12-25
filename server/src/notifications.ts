import { getClientDisplayName } from './deeplink.js';
import { CHECKIN_KEY_PREFIX, PENDING_CHECKIN_PREFIX } from './tools.js';
import { CheckinDeliverySummary, Env, ScheduledCheckin } from './types.js';

export type FetchLike = typeof fetch;

/**
 * Delivers a single check-in notification to Telegram, Discord, ntfy, or a generic webhook.
 */
export async function deliverNotification(
  env: Env,
  checkin: ScheduledCheckin,
  fetchImpl: FetchLike = fetch,
): Promise<void> {
  const clientName = getClientDisplayName(checkin.ai_client);

  switch (checkin.channel) {
    case 'telegram': {
      const token = env.TELEGRAM_BOT_TOKEN?.trim();
      const chatId = checkin.target?.trim() || env.TELEGRAM_CHAT_ID?.trim();
      if (!token || !chatId) {
        throw new Error('Telegram channel requires TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID (or target).');
      }

      const response = await fetchImpl(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: `⏱️ Timebox Check-In\n\n${checkin.message}`,
          reply_markup: {
            inline_keyboard: [
              [
                {
                  text: `Continue in ${clientName}`,
                  url: checkin.deep_link,
                },
              ],
            ],
          },
        }),
      });

      if (!response.ok) {
        const body = await response.text();
        throw new Error(`Telegram API error (${response.status}): ${body}`);
      }
      return;
    }

    case 'discord': {
      const webhookUrl = checkin.target?.trim() || env.DISCORD_WEBHOOK_URL?.trim();
      if (!webhookUrl) {
        throw new Error('Discord channel requires DISCORD_WEBHOOK_URL (or target).');
      }

      const response = await fetchImpl(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: `⏱️ **Timebox Check-In**`,
          embeds: [
            {
              title: checkin.message,
              description: `[Continue in ${clientName} →](${checkin.deep_link})`,
              color: 0x5865f2,
              timestamp: checkin.trigger_at,
              footer: { text: `Check-in ID: ${checkin.checkin_id}` },
            },
          ],
        }),
      });

      if (!response.ok) {
        const body = await response.text();
        throw new Error(`Discord webhook error (${response.status}): ${body}`);
      }
      return;
    }

    case 'ntfy': {
      const ntfyUrl = checkin.target?.trim() || env.NTFY_URL?.trim();
      if (!ntfyUrl) {
        throw new Error('ntfy channel requires NTFY_URL (or target).');
      }

      const response = await fetchImpl(ntfyUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          Title: 'Timebox Check-In',
          Click: checkin.deep_link,
          Actions: `view, Open ${clientName}, ${checkin.deep_link}`,
          Tags: 'stopwatch',
        },
        body: checkin.message,
      });

      if (!response.ok) {
        const body = await response.text();
        throw new Error(`ntfy delivery error (${response.status}): ${body}`);
      }
      return;
    }

    case 'webhook': {
      const webhookUrl = checkin.target?.trim() || env.WEBHOOK_URL?.trim();
      if (!webhookUrl) {
        throw new Error('Webhook channel requires WEBHOOK_URL (or target).');
      }

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (env.WEBHOOK_AUTH_HEADER?.trim()) {
        headers.Authorization = env.WEBHOOK_AUTH_HEADER.trim();
      }

      const response = await fetchImpl(webhookUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          event: 'timebox.checkin',
          checkin_id: checkin.checkin_id,
          message: checkin.message,
          prompt: checkin.prompt,
          ai_client: checkin.ai_client,
          deep_link: checkin.deep_link,
          trigger_at: checkin.trigger_at,
          session_id: checkin.session_id,
        }),
      });

      if (!response.ok) {
        const body = await response.text();
        throw new Error(`Webhook delivery error (${response.status}): ${body}`);
      }
      return;
    }
  }
}

/**
 * Cron worker task: scans pending check-ins in KV, delivers any that are due,
 * updates their status, and cleans up processed pending keys.
 */
export async function processDueCheckins(
  env: Env,
  now: Date = new Date(),
  fetchImpl: FetchLike = fetch,
): Promise<CheckinDeliverySummary> {
  const summary: CheckinDeliverySummary = {
    checked: 0,
    due: 0,
    delivered: 0,
    failed: 0,
  };

  if (!env.TIMEBOX_KV) {
    return summary;
  }

  const nowMs = now.getTime();
  let cursor: string | undefined;

  do {
    const listed = await env.TIMEBOX_KV.list({
      prefix: PENDING_CHECKIN_PREFIX,
      cursor,
    });

    for (const key of listed.keys) {
      summary.checked += 1;

      const suffix = key.name.slice(PENDING_CHECKIN_PREFIX.length);
      const separatorIdx = suffix.indexOf(':');
      if (separatorIdx === -1) {
        await env.TIMEBOX_KV.delete(key.name);
        continue;
      }

      const triggerMs = Number(suffix.slice(0, separatorIdx));
      const checkinId = suffix.slice(separatorIdx + 1);

      // Keys are lexicographically sorted by zero-padded trigger timestamp.
      if (Number.isFinite(triggerMs) && triggerMs > nowMs) {
        return summary;
      }

      const recordKey = `${CHECKIN_KEY_PREFIX}${checkinId}`;
      const raw = await env.TIMEBOX_KV.get(recordKey);
      if (!raw) {
        await env.TIMEBOX_KV.delete(key.name);
        continue;
      }

      const checkin = JSON.parse(raw) as ScheduledCheckin;
      if (checkin.status !== 'scheduled') {
        await env.TIMEBOX_KV.delete(key.name);
        continue;
      }

      summary.due += 1;

      try {
        await deliverNotification(env, checkin, fetchImpl);
        const sentRecord: ScheduledCheckin = {
          ...checkin,
          status: 'sent',
          sent_at: now.toISOString(),
        };
        await env.TIMEBOX_KV.put(recordKey, JSON.stringify(sentRecord), { expirationTtl: 86400 * 7 });
        await env.TIMEBOX_KV.delete(key.name);
        summary.delivered += 1;
      } catch (err) {
        const failedRecord: ScheduledCheckin = {
          ...checkin,
          status: 'failed',
          error: err instanceof Error ? err.message : String(err),
        };
        await env.TIMEBOX_KV.put(recordKey, JSON.stringify(failedRecord), { expirationTtl: 86400 * 7 });
        await env.TIMEBOX_KV.delete(key.name);
        summary.failed += 1;
      }
    }

    cursor = listed.list_complete ? undefined : listed.cursor;
  } while (cursor);

  return summary;
}
