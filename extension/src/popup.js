import { getClientDisplayName } from './core/deeplink.js';
import {
  buildLinkedInPostText,
  buildRecapSvg,
  buildShareOnXUrl,
  renderRecapToCanvas,
} from './core/recap-card.js';
import { computeTimerSnapshot, createIdleTimerState } from './core/timer.js';

const timerCard = document.getElementById('timer-card');
const phasePill = document.getElementById('phase-pill');
const pctLabel = document.getElementById('pct-label');
const timerClock = document.getElementById('timer-clock');
const guidanceEl = document.getElementById('guidance');
const customMinInput = document.getElementById('custom-min');
const topicInput = document.getElementById('topic-input');
const startBtn = document.getElementById('start-btn');
const resetBtn = document.getElementById('reset-btn');
const autoSendHardStopInput = document.getElementById('auto-send-hardstop');
const turnHeaderReanchorInput = document.getElementById('turn-header-reanchor');
const showFloatingPillInput = document.getElementById('show-floating-pill');
const openSidePanelBtn = document.getElementById('open-sidepanel');
const openOptionsBtn = document.getElementById('open-options');
const workerBadge = document.getElementById('worker-badge');
const checkinMsgInput = document.getElementById('checkin-msg');
const checkinDelaySelect = document.getElementById('checkin-delay');
const checkinClientSelect = document.getElementById('checkin-client');
const checkinBtn = document.getElementById('checkin-btn');
const statusMsg = document.getElementById('status-msg');
const checkinListEl = document.getElementById('checkin-list');
const toggleRecapBtn = document.getElementById('toggle-recap-btn');
const closeRecapBtn = document.getElementById('close-recap-btn');
const recapDrawer = document.getElementById('recap-drawer');
const popupRecapCanvas = document.getElementById('popup-recap-canvas');
const popupRecapMilestones = document.getElementById('popup-recap-milestones');
const popupDlPngBtn = document.getElementById('popup-dl-png');
const popupDlSvgBtn = document.getElementById('popup-dl-svg');
const popupCopyImgBtn = document.getElementById('popup-copy-img');
const popupShareXBtn = document.getElementById('popup-share-x');
const popupCopyLiBtn = document.getElementById('popup-copy-li');
const presetBtns = Array.from(document.querySelectorAll('.preset-btn'));
const segmentEls = Array.from(document.querySelectorAll('.seg'));

let timerState = createIdleTimerState(25);
let checkins = [];
let selectedPreset = 25;

const isExtension = typeof chrome !== 'undefined' && Boolean(chrome.runtime?.sendMessage);

function sendMessage(payload) {
  if (!isExtension) {
    return Promise.resolve({ ok: true, timerState, checkins, settings: { workerUrl: '' } });
  }
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(payload, (res) => {
      if (chrome.runtime.lastError) {
        resolve({ ok: false, error: chrome.runtime.lastError.message });
        return;
      }
      resolve(res || { ok: false, error: 'No response' });
    });
  });
}

function renderTimer() {
  const snap = computeTimerSnapshot(timerState, Date.now());
  document.documentElement.style.setProperty('--accent', snap.phaseColor);
  document.documentElement.style.setProperty('--accent-bg', snap.phaseBg);

  timerClock.textContent = snap.formattedRemaining;
  phasePill.textContent = snap.status === 'idle' ? 'Ready' : `${snap.phaseLabel} (${snap.phaseBand})`;
  pctLabel.textContent = `${snap.percentElapsed}%`;
  guidanceEl.textContent =
    snap.status === 'idle'
      ? 'Pick a duration and start a focused AI session.'
      : snap.guidance;
  timerCard.classList.toggle('is-hardstop', snap.isHardStop);

  if (snap.status === 'running') {
    startBtn.textContent = '⏸ Pause';
  } else if (snap.status === 'paused') {
    startBtn.textContent = '▶ Resume';
  } else {
    startBtn.textContent = `▶ Start ${selectedPreset}m`;
  }

  const order = ['roadmap', 'focus', 'wrapup', 'finalization'];
  const currentIdx =
    snap.status === 'idle'
      ? -1
      : snap.phase === 'hard_stop'
        ? order.length
        : order.indexOf(snap.phase);
  segmentEls.forEach((el) => {
    const idx = order.indexOf(el.dataset.seg);
    el.classList.toggle('expired', snap.isHardStop);
    el.classList.toggle('active', !snap.isHardStop && idx === currentIdx);
    el.classList.toggle('passed', !snap.isHardStop && idx >= 0 && idx < currentIdx);
  });
}

function renderCheckins() {
  checkinListEl.innerHTML = '';
  const upcoming = checkins.filter((c) => c.triggerAtMs > Date.now() - 60000).slice(0, 5);
  for (const item of upcoming) {
    const li = document.createElement('li');
    li.className = 'checkin-item';

    const meta = document.createElement('div');
    meta.className = 'checkin-meta';
    const title = document.createElement('strong');
    title.textContent = item.message;
    const sub = document.createElement('span');
    const dueTime = new Date(item.triggerAtMs).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    sub.textContent = `${dueTime} · ${getClientDisplayName(item.aiClient)}${item.mode === 'local+worker' ? ' · Worker' : ''}`;
    meta.append(title, sub);

    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'cancel-btn';
    cancel.textContent = 'Cancel';
    cancel.addEventListener('click', async () => {
      const res = await sendMessage({ type: 'CANCEL_CHECKIN', checkinId: item.id });
      if (res.ok && res.checkins) {
        checkins = res.checkins;
        renderCheckins();
      }
    });

    li.append(meta, cancel);
    checkinListEl.appendChild(li);
  }
}

presetBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    selectedPreset = Number(btn.dataset.min) || 25;
    customMinInput.value = '';
    presetBtns.forEach((b) => b.classList.toggle('is-selected', b === btn));
    if (timerState.status === 'idle') {
      timerState = createIdleTimerState(selectedPreset);
    }
    renderTimer();
  });
});

customMinInput.addEventListener('input', () => {
  const val = Number(customMinInput.value);
  if (Number.isFinite(val) && val >= 1 && val <= 1440) {
    selectedPreset = val;
    presetBtns.forEach((b) => b.classList.remove('is-selected'));
    if (timerState.status === 'idle') {
      timerState = createIdleTimerState(selectedPreset);
    }
    renderTimer();
  }
});

startBtn.addEventListener('click', async () => {
  if (timerState.status === 'running') {
    const res = await sendMessage({ type: 'PAUSE_TIMER' });
    if (res.ok && res.timerState) timerState = res.timerState;
  } else if (timerState.status === 'paused') {
    const res = await sendMessage({ type: 'RESUME_TIMER' });
    if (res.ok && res.timerState) timerState = res.timerState;
  } else {
    const customVal = Number(customMinInput.value);
    const durationMinutes =
      Number.isFinite(customVal) && customVal >= 1 && customVal <= 1440
        ? customVal
        : selectedPreset;
    const res = await sendMessage({
      type: 'START_TIMER',
      durationMinutes,
      topic: topicInput.value.trim(),
    });
    if (res.ok && res.timerState) timerState = res.timerState;
  }
  renderTimer();
});

resetBtn.addEventListener('click', async () => {
  const res = await sendMessage({ type: 'RESET_TIMER' });
  if (res.ok && res.timerState) timerState = res.timerState;
  renderTimer();
});

autoSendHardStopInput?.addEventListener('change', async () => {
  const enabled = Boolean(autoSendHardStopInput.checked);
  const res = await sendMessage({
    type: 'UPDATE_SETTINGS',
    settings: { autoSendHardStop: enabled },
  });
  if (res.ok) {
    statusMsg.textContent = enabled
      ? 'Auto-Send at 100% Hard Stop enabled.'
      : 'Auto-Send at 100% Hard Stop disabled.';
  } else {
    autoSendHardStopInput.checked = !enabled;
    statusMsg.textContent = res.error || 'Could not update Auto-Send setting.';
  }
});

turnHeaderReanchorInput?.addEventListener('change', async () => {
  const enabled = Boolean(turnHeaderReanchorInput.checked);
  const res = await sendMessage({
    type: 'UPDATE_SETTINGS',
    settings: { turnHeaderReanchor: enabled },
  });
  if (res.ok) {
    statusMsg.textContent = enabled
      ? 'Turn-Header Re-Anchor enabled.'
      : 'Turn-Header Re-Anchor disabled.';
  } else {
    turnHeaderReanchorInput.checked = !enabled;
    statusMsg.textContent = res.error || 'Could not update Re-Anchor setting.';
  }
});

showFloatingPillInput?.addEventListener('change', async () => {
  const enabled = Boolean(showFloatingPillInput.checked);
  const res = await sendMessage({
    type: 'UPDATE_SETTINGS',
    settings: { showFloatingPill: enabled },
  });
  if (res.ok) {
    statusMsg.textContent = enabled ? 'Floating Pill shown.' : 'Floating Pill hidden (Side Panel mode).';
  } else {
    showFloatingPillInput.checked = !enabled;
    statusMsg.textContent = res.error || 'Could not update Floating Pill setting.';
  }
});

openSidePanelBtn?.addEventListener('click', async () => {
  const sidebarAction = globalThis.browser?.sidebarAction || globalThis.chrome?.sidebarAction;
  if (typeof sidebarAction?.open === 'function') {
    try {
      await sidebarAction.open();
      window.close();
      return;
    } catch {
      // Fall through to background message or helpful status note
    }
  }
  const res = await sendMessage({ type: 'OPEN_SIDE_PANEL' });
  if (res.ok && res.opened) {
    window.close();
  } else {
    statusMsg.textContent = 'Open Side Panel in Chrome/Edge 114+ or Firefox Sidebar (Alt+Shift+T / Ctrl+B).';
  }
});

openOptionsBtn.addEventListener('click', () => {
  sendMessage({ type: 'OPEN_OPTIONS' });
});

function getPopupRecapInput() {
  const snap = computeTimerSnapshot(timerState, Date.now());
  return {
    title: topicInput.value.trim() || snap.topic || 'Deep Work Sprint',
    durationMinutes: snap.durationMinutes || selectedPreset || 25,
    client: checkinClientSelect.value || 'chatgpt',
    milestones: popupRecapMilestones.value,
    percentElapsed: snap.status === 'idle' ? 100 : snap.percentElapsed,
  };
}

function updatePopupRecap() {
  renderRecapToCanvas(popupRecapCanvas, getPopupRecapInput());
}

function downloadUrl(url, filename) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

toggleRecapBtn.addEventListener('click', () => {
  const willOpen = recapDrawer.hidden;
  recapDrawer.hidden = !willOpen;
  if (willOpen) {
    if (!popupRecapMilestones.value.trim()) {
      const topic = topicInput.value.trim() || timerState.topic || 'Deep Work Sprint';
      popupRecapMilestones.value = [
        `Locked goal & roadmap for ${topic}`,
        'Completed focused interactive sprint chunks',
        'Stopped cleanly at 00:00 with zero drift',
      ].join('\n');
    }
    updatePopupRecap();
  }
});

closeRecapBtn.addEventListener('click', () => {
  recapDrawer.hidden = true;
});

popupRecapMilestones.addEventListener('input', updatePopupRecap);
topicInput.addEventListener('input', () => {
  if (!recapDrawer.hidden) updatePopupRecap();
});

popupDlPngBtn.addEventListener('click', () => {
  const data = renderRecapToCanvas(popupRecapCanvas, getPopupRecapInput());
  const slug = data.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sprint';
  downloadUrl(popupRecapCanvas.toDataURL('image/png'), `timebox-recap-${slug}.png`);
  statusMsg.textContent = 'Downloaded Sprint Recap Card (PNG).';
});

popupDlSvgBtn.addEventListener('click', () => {
  const input = getPopupRecapInput();
  const svg = buildRecapSvg(input);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const slug = input.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sprint';
  downloadUrl(url, `timebox-recap-${slug}.svg`);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  statusMsg.textContent = 'Downloaded Sprint Recap Card (SVG).';
});

popupCopyImgBtn.addEventListener('click', async () => {
  renderRecapToCanvas(popupRecapCanvas, getPopupRecapInput());
  try {
    if (navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
      const blob = await new Promise((resolve) => popupRecapCanvas.toBlob(resolve, 'image/png'));
      if (blob) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        statusMsg.textContent = 'Copied Recap Card PNG to clipboard!';
        return;
      }
    }
  } catch {
    // fallback to text
  }
  await navigator.clipboard?.writeText?.(buildLinkedInPostText(getPopupRecapInput()));
  statusMsg.textContent = 'Copied sprint recap text to clipboard!';
});

popupShareXBtn.addEventListener('click', () => {
  window.open(buildShareOnXUrl(getPopupRecapInput()), '_blank', 'noopener,noreferrer');
});

popupCopyLiBtn.addEventListener('click', async () => {
  await navigator.clipboard?.writeText?.(buildLinkedInPostText(getPopupRecapInput()));
  statusMsg.textContent = 'Copied LinkedIn recap post!';
});

checkinBtn.addEventListener('click', async () => {
  const message = checkinMsgInput.value.trim() || 'Continue my Timebox session';
  const delayMinutes = Number(checkinDelaySelect.value) || 30;
  const aiClient = checkinClientSelect.value || 'chatgpt';

  const res = await sendMessage({
    type: 'SCHEDULE_CHECKIN',
    message,
    topic: topicInput.value.trim() || timerState.topic,
    delayMinutes,
    aiClient,
  });

  if (res.ok) {
    checkinMsgInput.value = '';
    if (res.checkins) checkins = res.checkins;
    statusMsg.textContent = res.serverScheduled
      ? `Scheduled in ${delayMinutes}m (Chrome + Worker).`
      : `Scheduled Chrome notification in ${delayMinutes}m.`;
    renderCheckins();
  } else {
    statusMsg.textContent = res.error || 'Could not schedule check-in.';
  }
});

async function bootstrap() {
  const res = await sendMessage({ type: 'GET_STATE' });
  if (res.ok) {
    if (res.settings) {
      selectedPreset = res.settings.defaultDuration || 25;
      checkinClientSelect.value = res.settings.defaultClient || 'chatgpt';
      if (autoSendHardStopInput) {
        autoSendHardStopInput.checked = res.settings.autoSendHardStop !== false;
      }
      if (turnHeaderReanchorInput) {
        turnHeaderReanchorInput.checked = res.settings.turnHeaderReanchor !== false;
      }
      if (showFloatingPillInput) {
        showFloatingPillInput.checked = res.settings.showFloatingPill !== false;
      }
      if (res.settings.workerUrl) {
        workerBadge.textContent = 'Worker Connected';
        workerBadge.classList.add('is-connected');
      }
    }
    if (res.timerState) {
      timerState = res.timerState;
      if (timerState.topic) topicInput.value = timerState.topic;
    }
    if (Array.isArray(res.checkins)) {
      checkins = res.checkins;
    }
  }
  renderTimer();
  renderCheckins();
  window.setInterval(renderTimer, 1000);
}

bootstrap();
