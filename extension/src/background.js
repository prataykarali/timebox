/**
 * Timebox MV3 Background Service Worker
 * - Manages chrome.alarms for Hard-Stop alerts and local proactive check-ins
 * - Fires Chrome desktop notifications with 1-tap click to open ChatGPT / Claude / Gemini
 * - Optionally forwards proactive check-ins to the user's Timebox Cloudflare Worker
 */

import {
  HARD_STOP_ALARM_NAME,
  buildCheckinAlarmName,
  createLocalCheckin,
  parseCheckinIdFromAlarm,
  scheduleWorkerCheckin,
  testWorkerConnection,
} from './core/checkin.js';
import { getClientDisplayName } from './core/deeplink.js';
import {
  STORAGE_KEYS,
  addCheckinRecord,
  loadCheckins,
  loadSettings,
  loadTimerState,
  removeCheckinRecord,
  saveSettings,
  saveTimerState,
} from './core/storage.js';
import {
  createTimerState,
  getTimerSessionKey,
  pauseTimer,
  resetTimer,
  resumeTimer,
} from './core/timer.js';

const NOTIFICATION_LINK_PREFIX = 'timebox_notif_link_';

function getSettingsStorage() {
  return chrome.storage.sync || chrome.storage.local;
}

async function syncHardStopAlarm(timerState) {
  await chrome.alarms.clear(HARD_STOP_ALARM_NAME);
  if (timerState && timerState.status === 'running' && typeof timerState.endsAtMs === 'number') {
    if (timerState.endsAtMs > Date.now()) {
      await chrome.alarms.create(HARD_STOP_ALARM_NAME, {
        when: timerState.endsAtMs,
      });
    }
  }
}

async function storeNotificationDeepLink(notificationId, deepLink) {
  await chrome.storage.local.set({
    [`${NOTIFICATION_LINK_PREFIX}${notificationId}`]: deepLink,
  });
}

async function consumeNotificationDeepLink(notificationId) {
  const key = `${NOTIFICATION_LINK_PREFIX}${notificationId}`;
  const data = await chrome.storage.local.get(key);
  const deepLink = data?.[key] || null;
  if (deepLink) {
    await chrome.storage.local.remove(key);
  }
  return deepLink;
}

chrome.runtime.onInstalled.addListener(async () => {
  const settings = await loadSettings(getSettingsStorage());
  await saveSettings(getSettingsStorage(), settings);
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (!alarm?.name) return;

  if (alarm.name === HARD_STOP_ALARM_NAME) {
    const [settings, timerState] = await Promise.all([
      loadSettings(getSettingsStorage()),
      loadTimerState(chrome.storage.local),
    ]);

    if (timerState.status === 'running' && !timerState.hardStopNotified) {
      await saveTimerState(chrome.storage.local, {
        ...timerState,
        hardStopNotified: true,
      });

      if (settings.notifyOnHardStop) {
        const topicSuffix = timerState.topic ? ` — "${timerState.topic}"` : '';
        chrome.notifications.create(`timebox_hardstop_${Date.now()}`, {
          type: 'basic',
          iconUrl: chrome.runtime.getURL('icons/icon-128.png'),
          title: 'Timebox: Hard Stop (00:00)',
          message: `Time is up${topicSuffix}. Click "Wrap Up & New Chat" to recap and hand off cleanly.`,
          priority: 2,
        });
      }
    }
    return;
  }

  const checkinId = parseCheckinIdFromAlarm(alarm.name);
  if (!checkinId) return;

  const checkins = await loadCheckins(chrome.storage.local);
  const record = checkins.find((item) => item.id === checkinId);
  if (!record) return;

  const notificationId = `timebox_checkin_${record.id}`;
  const clientName = getClientDisplayName(record.aiClient);

  await storeNotificationDeepLink(notificationId, record.deepLink);
  await removeCheckinRecord(chrome.storage.local, record.id);

  chrome.notifications.create(notificationId, {
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icons/icon-128.png'),
    title: `Timebox Check-In — Open in ${clientName}`,
    message: record.message,
    contextMessage: `Click to resume in ${clientName} with pre-filled context`,
    priority: 2,
  });
});

chrome.notifications.onClicked.addListener(async (notificationId) => {
  const deepLink = await consumeNotificationDeepLink(notificationId);
  chrome.notifications.clear(notificationId);
  if (deepLink) {
    chrome.tabs.create({ url: deepLink });
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  handleMessage(message)
    .then((result) => sendResponse({ ok: true, ...result }))
    .catch((err) => {
      sendResponse({
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
    });
  return true; // keep channel open for async response
});

async function handleMessage(msg) {
  if (!msg || typeof msg !== 'object') {
    throw new Error('Invalid message payload.');
  }

  switch (msg.type) {
    case 'GET_STATE': {
      const [settings, timerState, checkins] = await Promise.all([
        loadSettings(getSettingsStorage()),
        loadTimerState(chrome.storage.local),
        loadCheckins(chrome.storage.local),
      ]);
      return { settings, timerState, checkins };
    }

    case 'START_TIMER': {
      const nextState = createTimerState({
        durationMinutes: msg.durationMinutes,
        topic: msg.topic || '',
      });
      await saveTimerState(chrome.storage.local, nextState);
      await syncHardStopAlarm(nextState);
      return { timerState: nextState };
    }

    case 'PAUSE_TIMER': {
      const current = await loadTimerState(chrome.storage.local);
      const nextState = pauseTimer(current);
      await saveTimerState(chrome.storage.local, nextState);
      await syncHardStopAlarm(nextState);
      return { timerState: nextState };
    }

    case 'RESUME_TIMER': {
      const current = await loadTimerState(chrome.storage.local);
      const nextState = resumeTimer(current);
      await saveTimerState(chrome.storage.local, nextState);
      await syncHardStopAlarm(nextState);
      return { timerState: nextState };
    }

    case 'RESET_TIMER': {
      const current = await loadTimerState(chrome.storage.local);
      const nextState = resetTimer(current);
      await saveTimerState(chrome.storage.local, nextState);
      await syncHardStopAlarm(nextState);
      return { timerState: nextState };
    }

    case 'SCHEDULE_CHECKIN': {
      const settings = await loadSettings(getSettingsStorage());
      const checkin = createLocalCheckin({
        message: msg.message,
        topic: msg.topic || '',
        delayMinutes: msg.delayMinutes,
        aiClient: msg.aiClient || settings.defaultClient,
        prompt: msg.prompt || '',
      });

      // Always schedule local chrome.alarms check-in so it works zero-config offline
      await chrome.alarms.create(buildCheckinAlarmName(checkin.id), {
        when: checkin.triggerAtMs,
      });

      let serverScheduled = false;
      let serverError = null;

      if (settings.workerUrl && msg.useWorker !== false) {
        try {
          const workerRes = await scheduleWorkerCheckin({
            workerUrl: settings.workerUrl,
            apiKey: settings.apiKey,
            message: checkin.message,
            prompt: checkin.prompt,
            delayMinutes: checkin.delayMinutes,
            aiClient: checkin.aiClient,
          });
          checkin.mode = 'local+worker';
          checkin.serverCheckinId = workerRes?.checkin_id || null;
          serverScheduled = true;
        } catch (err) {
          serverError = err instanceof Error ? err.message : 'Worker check-in failed';
        }
      }

      const checkins = await addCheckinRecord(chrome.storage.local, checkin);
      return { checkin, checkins, serverScheduled, serverError };
    }

    case 'CANCEL_CHECKIN': {
      const checkinId = String(msg.checkinId || '').trim();
      if (!checkinId) {
        throw new Error('checkinId is required.');
      }
      await chrome.alarms.clear(buildCheckinAlarmName(checkinId));
      const checkins = await removeCheckinRecord(chrome.storage.local, checkinId);
      return { checkins };
    }

    case 'TEST_WORKER': {
      const result = await testWorkerConnection({
        workerUrl: msg.workerUrl,
        apiKey: msg.apiKey,
      });
      return { result };
    }

    case 'UPDATE_SETTINGS': {
      const patch = msg.settings && typeof msg.settings === 'object' ? msg.settings : {};
      const updated = await saveSettings(getSettingsStorage(), patch);
      return { settings: updated };
    }

    case 'CLAIM_HARD_STOP_AUTO_SENT': {
      const requestedKey = typeof msg.sessionKey === 'string' ? msg.sessionKey.trim() : '';
      const current = await loadTimerState(chrome.storage.local);
      const currentKey = getTimerSessionKey(current);
      if (!currentKey || (requestedKey && currentKey !== requestedKey) || current.hardStopAutoSent) {
        return { claimed: false, timerState: current };
      }
      const nextState = {
        ...current,
        hardStopAutoSent: true,
      };
      await saveTimerState(chrome.storage.local, nextState);
      return { claimed: true, timerState: nextState };
    }

    case 'OPEN_OPTIONS': {
      await chrome.runtime.openOptionsPage();
      return {};
    }

    default:
      throw new Error(`Unsupported message type: ${String(msg.type)}`);
  }
}

export { STORAGE_KEYS };
