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
import { detectClientFromUrl, getClientDisplayName } from './core/deeplink.js';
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
  extendTimer,
  finishTimer,
  getTimerSessionKey,
  pauseTimer,
  replanTimer,
  resetTimer,
  resumeTimer,
} from './core/timer.js';

const NOTIFICATION_LINK_PREFIX = 'timebox_notif_link_';
const SUPPORTED_AI_URL_PATTERNS = [
  'https://chatgpt.com/*',
  'https://chat.openai.com/*',
  'https://claude.ai/*',
  'https://gemini.google.com/*',
];

const openSidePanelWindows = new Set();

function getSettingsStorage() {
  return chrome.storage.sync || chrome.storage.local;
}

async function broadcastStateUpdate(payload) {
  try {
    chrome.runtime.sendMessage({ type: 'TIMEBOX_STATE_UPDATED', ...payload }).catch(() => {});
  } catch {
    // No extension view listening
  }

  if (!chrome.tabs?.query) return;
  try {
    const tabs = await chrome.tabs.query({ url: SUPPORTED_AI_URL_PATTERNS });
    for (const tab of tabs) {
      if (typeof tab.id === 'number') {
        chrome.tabs.sendMessage(tab.id, { type: 'TIMEBOX_STATE_UPDATED', ...payload }).catch(() => {});
      }
    }
  } catch {
    // Non-fatal
  }
}

async function saveLastPreset(preset) {
  await chrome.storage.local.set({
    [STORAGE_KEYS.LAST_PRESET]: {
      durationMinutes: preset.durationMinutes || 25,
      topic: preset.topic || '',
      profile: preset.profile || 'general_sprint',
      definitionOfDone: preset.definitionOfDone || '',
      scopeTier: preset.scopeTier || 'standard',
    },
  });
}

async function loadLastPreset(fallbackDuration = 25) {
  const data = await chrome.storage.local.get(STORAGE_KEYS.LAST_PRESET);
  const stored = data?.[STORAGE_KEYS.LAST_PRESET];
  if (stored && typeof stored === 'object') {
    return stored;
  }
  return {
    durationMinutes: fallbackDuration,
    topic: '',
    profile: 'general_sprint',
    definitionOfDone: '',
    scopeTier: 'standard',
  };
}

async function toggleSidePanelForWindow(windowId) {
  if (typeof chrome.sidePanel?.open !== 'function') {
    return { opened: false, supported: false };
  }
  let targetWindowId = windowId;
  if (typeof targetWindowId !== 'number' && chrome.windows?.getLastFocused) {
    const win = await chrome.windows.getLastFocused();
    targetWindowId = win?.id;
  }
  if (typeof targetWindowId !== 'number') {
    return { opened: false, supported: true };
  }

  if (openSidePanelWindows.has(targetWindowId)) {
    openSidePanelWindows.delete(targetWindowId);
    try {
      chrome.runtime.sendMessage({ type: 'CLOSE_SIDE_PANEL', windowId: targetWindowId }).catch(() => {});
    } catch {
      // ignore
    }
    return { opened: false, toggled: 'closed', supported: true };
  }

  await chrome.sidePanel.open({ windowId: targetWindowId });
  openSidePanelWindows.add(targetWindowId);
  return { opened: true, toggled: 'opened', supported: true };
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

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender)
    .then((result) => sendResponse({ ok: true, ...result }))
    .catch((err) => {
      sendResponse({
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
    });
  return true; // keep channel open for async response
});

if (chrome.commands?.onCommand) {
  chrome.commands.onCommand.addListener(async (command, tab) => {
    try {
      if (command === 'toggle-side-panel') {
        await toggleSidePanelForWindow(tab?.windowId);
        return;
      }

      if (command === 'toggle-pause-timebox') {
        const current = await loadTimerState(chrome.storage.local);
        let nextState = current;
        if (current.status === 'running') {
          nextState = pauseTimer(current);
        } else if (current.status === 'paused') {
          nextState = resumeTimer(current);
        } else {
          return;
        }
        await saveTimerState(chrome.storage.local, nextState);
        await syncHardStopAlarm(nextState);
        await broadcastStateUpdate({ timerState: nextState });
        return;
      }

      if (command === 'quick-start-timebox') {
        const [settings, current] = await Promise.all([
          loadSettings(getSettingsStorage()),
          loadTimerState(chrome.storage.local),
        ]);
        let nextState;
        if (current.status === 'paused') {
          nextState = resumeTimer(current);
        } else {
          const preset = await loadLastPreset(settings.defaultDuration || 25);
          nextState = createTimerState({
            durationMinutes: current.durationMinutes || preset.durationMinutes || settings.defaultDuration || 25,
            topic: current.topic || preset.topic || '',
            profile: current.profile || preset.profile || 'general_sprint',
            definitionOfDone: current.definitionOfDone || preset.definitionOfDone || '',
            scopeTier: current.scopeTier || preset.scopeTier || 'standard',
          });
        }
        await saveTimerState(chrome.storage.local, nextState);
        await saveLastPreset(nextState);
        await syncHardStopAlarm(nextState);
        await broadcastStateUpdate({ timerState: nextState });
      }
    } catch {
      // Non-fatal shortcut error
    }
  });
}

async function handleMessage(msg, sender = null) {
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
        topic: msg.topic ?? msg.objective ?? '',
        profile: msg.profile || 'general_sprint',
        definitionOfDone: msg.definitionOfDone || '',
        scopeTier: msg.scopeTier || 'standard',
      });
      await saveTimerState(chrome.storage.local, nextState);
      await saveLastPreset(nextState);
      await syncHardStopAlarm(nextState);
      await broadcastStateUpdate({ timerState: nextState });
      return { timerState: nextState };
    }

    case 'PAUSE_TIMER': {
      const current = await loadTimerState(chrome.storage.local);
      const nextState = pauseTimer(current);
      await saveTimerState(chrome.storage.local, nextState);
      await syncHardStopAlarm(nextState);
      await broadcastStateUpdate({ timerState: nextState });
      return { timerState: nextState };
    }

    case 'RESUME_TIMER': {
      const current = await loadTimerState(chrome.storage.local);
      const nextState = resumeTimer(current);
      await saveTimerState(chrome.storage.local, nextState);
      await syncHardStopAlarm(nextState);
      await broadcastStateUpdate({ timerState: nextState });
      return { timerState: nextState };
    }

    case 'EXTEND_TIMER': {
      const current = await loadTimerState(chrome.storage.local);
      const extraMinutes = Number(msg.extraMinutes) || 5;
      const nextState = extendTimer(current, extraMinutes);
      await saveTimerState(chrome.storage.local, nextState);
      await syncHardStopAlarm(nextState);
      await broadcastStateUpdate({ timerState: nextState });
      return { timerState: nextState };
    }

    case 'REPLAN_TIMER': {
      const current = await loadTimerState(chrome.storage.local);
      const nextState = replanTimer(current, {
        scopeTier: msg.scopeTier,
        topic: msg.topic,
        definitionOfDone: msg.definitionOfDone,
        profile: msg.profile,
      });
      await saveTimerState(chrome.storage.local, nextState);
      await saveLastPreset(nextState);
      await broadcastStateUpdate({ timerState: nextState });
      return { timerState: nextState };
    }

    case 'FINISH_TIMER': {
      const current = await loadTimerState(chrome.storage.local);
      const nextState = finishTimer(current, {
        completionState: msg.completionState,
        doneSummary: msg.doneSummary,
        nextSummary: msg.nextSummary,
      });
      await saveTimerState(chrome.storage.local, nextState);
      await syncHardStopAlarm(nextState);
      await broadcastStateUpdate({ timerState: nextState });
      return { timerState: nextState };
    }

    case 'RESET_TIMER': {
      const current = await loadTimerState(chrome.storage.local);
      const nextState = resetTimer(current);
      await saveTimerState(chrome.storage.local, nextState);
      await syncHardStopAlarm(nextState);
      await broadcastStateUpdate({ timerState: nextState });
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
      await broadcastStateUpdate({ settings: updated });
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
      await broadcastStateUpdate({ timerState: nextState });
      return { claimed: true, timerState: nextState };
    }

    case 'OPEN_SIDE_PANEL': {
      if (typeof chrome.sidePanel?.open !== 'function') {
        return { opened: false, supported: false };
      }
      let windowId = typeof msg.windowId === 'number' ? msg.windowId : sender?.tab?.windowId;
      if (typeof windowId !== 'number' && chrome.windows?.getLastFocused) {
        const win = await chrome.windows.getLastFocused();
        windowId = win?.id;
      }
      if (typeof windowId === 'number') {
        await chrome.sidePanel.open({ windowId });
        openSidePanelWindows.add(windowId);
        return { opened: true, supported: true };
      }
      return { opened: false, supported: true };
    }

    case 'REGISTER_SIDEPANEL': {
      if (typeof msg.windowId === 'number') {
        openSidePanelWindows.add(msg.windowId);
      }
      return {};
    }

    case 'UNREGISTER_SIDEPANEL': {
      if (typeof msg.windowId === 'number') {
        openSidePanelWindows.delete(msg.windowId);
      }
      return {};
    }

    case 'INJECT_ACTIVE_TAB_PROMPT': {
      const prompt = String(msg.prompt || '').trim();
      if (!prompt || !chrome.tabs?.query) {
        return { inserted: false };
      }
      const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
      const activeTab = tabs[0];
      if (!activeTab || typeof activeTab.id !== 'number') {
        return { inserted: false };
      }
      try {
        const res = await chrome.tabs.sendMessage(activeTab.id, {
          type: 'TIMEBOX_INJECT_PROMPT',
          prompt,
        });
        return { inserted: Boolean(res?.inserted), client: res?.client || null };
      } catch {
        return { inserted: false };
      }
    }

    case 'OPEN_FRESH_CHAT_RESTART': {
      const targetUrl = typeof msg.url === 'string' ? msg.url.trim() : '';
      const detected = detectClientFromUrl(targetUrl);
      if (!detected || !chrome.tabs?.create) {
        return { opened: false };
      }
      await chrome.tabs.create({ url: targetUrl });
      return { opened: true, client: detected };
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
