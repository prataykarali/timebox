import {
  buildContinueHandoffSnippet,
  buildReceiptMarkdown,
  normalizeReceiptData,
  renderReceiptToCanvas,
} from './core/receipt.js';
import {
  createRelayController,
  normalizeDispatchStatus,
} from './core/relay.js';
import { buildSelfRestartDeepLink } from './core/self-restart.js';
import { DEFAULT_SETTINGS, STORAGE_KEYS } from './core/storage.js';
import {
  HONEST_COMPLETION_STATES,
  computeTimerSnapshot,
  createIdleTimerState,
  createTimerState,
  extendTimer,
  finishTimer,
  getTimerSessionKey,
  pauseTimer,
  replanTimer,
  resetTimer,
  resumeTimer,
  stepDownScopeTier,
} from './core/timer.js';

const runtimeBadge = document.getElementById('sp-runtime-badge');
const runtimeLabel = document.getElementById('sp-runtime-label');
const openOptionsBtn = document.getElementById('sp-open-options');
const tabControl = document.getElementById('tab-control');
const tabReceipt = document.getElementById('tab-receipt');
const viewControl = document.getElementById('view-control');
const viewReceipt = document.getElementById('view-receipt');

const timerCard = document.getElementById('sp-timer-card');
const phasePill = document.getElementById('sp-phase-pill');
const pctEl = document.getElementById('sp-pct');
const clockEl = document.getElementById('sp-clock');
const clockSubEl = document.getElementById('sp-clock-sub');
const guidanceEl = document.getElementById('sp-guidance');
const segmentEls = Array.from(document.querySelectorAll('.sp-seg'));

const scopeBadge = document.getElementById('sp-scope-badge');
const startPauseBtn = document.getElementById('sp-start-pause-btn');
const extendBtn = document.getElementById('sp-extend-btn');
const replanBtn = document.getElementById('sp-replan-btn');
const finishToggleBtn = document.getElementById('sp-finish-toggle-btn');
const finishDrawer = document.getElementById('sp-finish-drawer');
const completionSelect = document.getElementById('sp-completion-select');
const doneInput = document.getElementById('sp-done-input');
const nextInput = document.getElementById('sp-next-input');
const confirmFinishBtn = document.getElementById('sp-confirm-finish-btn');
const cancelFinishBtn = document.getElementById('sp-cancel-finish-btn');

const resetBtn = document.getElementById('sp-reset-btn');
const presetBtns = Array.from(document.querySelectorAll('.sp-preset-btn'));
const customMinInput = document.getElementById('sp-custom-min');
const objectiveInput = document.getElementById('sp-objective-input');
const profileSelect = document.getElementById('sp-profile-select');
const scopeSelect = document.getElementById('sp-scope-select');
const dodInput = document.getElementById('sp-dod-input');
const copyHandoffBtn = document.getElementById('sp-copy-handoff-btn');
const insertHandoffBtn = document.getElementById('sp-insert-handoff-btn');
const freshChatRestartBtn = document.getElementById('sp-fresh-chat-restart-btn');

const toggleAutoSend = document.getElementById('sp-toggle-autosend');
const toggleReanchor = document.getElementById('sp-toggle-reanchor');
const togglePill = document.getElementById('sp-toggle-pill');

const receiptCanvas = document.getElementById('sp-receipt-canvas');
const receiptStatusPill = document.getElementById('sp-receipt-status-pill');
const receiptObjectiveEl = document.getElementById('sp-receipt-objective');
const receiptProfileEl = document.getElementById('sp-receipt-profile');
const receiptTimeEl = document.getElementById('sp-receipt-time');
const receiptScopeEl = document.getElementById('sp-receipt-scope');
const receiptCompletionSelect = document.getElementById('sp-receipt-completion');
const receiptDoneInput = document.getElementById('sp-receipt-done');
const receiptNextInput = document.getElementById('sp-receipt-next');
const copyMdBtn = document.getElementById('sp-copy-md-btn');
const dlPngBtn = document.getElementById('sp-dl-png-btn');
const statusEl = document.getElementById('sp-status');

// Timebox Relay DOM references
const relayModeBadge = document.getElementById('sp-relay-mode-badge');
const relayConfigToggle = document.getElementById('sp-relay-config-toggle');
const relayConfigDrawer = document.getElementById('sp-relay-config-drawer');
const relayUrlInput = document.getElementById('sp-relay-url');
const relayApiKeyInput = document.getElementById('sp-relay-apikey');
const relaySaveConfigBtn = document.getElementById('sp-relay-save-config-btn');
const relayClearConfigBtn = document.getElementById('sp-relay-clear-config-btn');
const relayTargetAiSelect = document.getElementById('sp-relay-target-ai');
const relayDeliveryModeSelect = document.getElementById('sp-relay-delivery-mode');
const relayAutoExecBox = document.getElementById('sp-relay-autoexec-box');
const relayAutoExecCheck = document.getElementById('sp-relay-autoexec-check');
const relayScheduleBtn = document.getElementById('sp-relay-schedule-btn');
const relayStatusPanel = document.getElementById('sp-relay-status-panel');
const relayStatusBadge = document.getElementById('sp-relay-status-badge');
const relayIdLabel = document.getElementById('sp-relay-id-label');
const relayMetaLine = document.getElementById('sp-relay-meta-line');
const relayResultBox = document.getElementById('sp-relay-result-box');
const relayErrorBox = document.getElementById('sp-relay-error-box');
const relayOpenLinkBtn = document.getElementById('sp-relay-open-link-btn');
const relayCopyLinkBtn = document.getElementById('sp-relay-copy-link-btn');
const relayRefreshBtn = document.getElementById('sp-relay-refresh-btn');
const relayCancelBtn = document.getElementById('sp-relay-cancel-btn');

const isExtension = typeof chrome !== 'undefined' && Boolean(chrome.runtime?.sendMessage);
const localStorageArea =
  typeof chrome !== 'undefined' && chrome.storage?.local ? chrome.storage.local : null;
const relayController = createRelayController({ localStorageArea });

let timerState = createIdleTimerState(25);
let settings = { ...DEFAULT_SETTINGS };
let selectedPreset = 25;
let runtimeHealthy = true;
let activeView = 'control';
let currentWindowId = null;

function setStatus(message) {
  statusEl.textContent = message;
}

function sendMessage(payload) {
  if (!isExtension) {
    // Standalone preview fallback (used for headless screenshot verification & local preview)
    switch (payload.type) {
      case 'START_TIMER':
        timerState = createTimerState({
          durationMinutes: payload.durationMinutes,
          topic: payload.topic,
          profile: payload.profile,
          definitionOfDone: payload.definitionOfDone,
          scopeTier: payload.scopeTier,
        });
        return Promise.resolve({ ok: true, timerState });
      case 'PAUSE_TIMER':
        timerState = pauseTimer(timerState);
        return Promise.resolve({ ok: true, timerState });
      case 'RESUME_TIMER':
        timerState = resumeTimer(timerState);
        return Promise.resolve({ ok: true, timerState });
      case 'EXTEND_TIMER':
        timerState = extendTimer(timerState, payload.extraMinutes || 5);
        return Promise.resolve({ ok: true, timerState });
      case 'REPLAN_TIMER':
        timerState = replanTimer(timerState, payload);
        return Promise.resolve({ ok: true, timerState });
      case 'FINISH_TIMER':
        timerState = finishTimer(timerState, payload);
        return Promise.resolve({ ok: true, timerState });
      case 'RESET_TIMER':
        timerState = resetTimer(timerState);
        return Promise.resolve({ ok: true, timerState });
      case 'UPDATE_SETTINGS':
        settings = { ...settings, ...(payload.settings || {}) };
        return Promise.resolve({ ok: true, settings });
      default:
        return Promise.resolve({ ok: true, timerState, settings });
    }
  }

  return new Promise((resolve) => {
    chrome.runtime.sendMessage(payload, (res) => {
      if (chrome.runtime.lastError) {
        runtimeHealthy = false;
        resolve({ ok: false, error: chrome.runtime.lastError.message });
        return;
      }
      runtimeHealthy = true;
      resolve(res || { ok: false, error: 'No response from background worker' });
    });
  });
}

function setActiveView(view) {
  activeView = view === 'receipt' ? 'receipt' : 'control';
  viewControl.hidden = activeView !== 'control';
  viewReceipt.hidden = activeView !== 'receipt';
  tabControl.classList.toggle('is-active', activeView === 'control');
  tabReceipt.classList.toggle('is-active', activeView === 'receipt');
  tabControl.setAttribute('aria-selected', String(activeView === 'control'));
  tabReceipt.setAttribute('aria-selected', String(activeView === 'receipt'));
  if (activeView === 'receipt') {
    renderReceipt();
  }
}

function getReceiptInput() {
  const snap = computeTimerSnapshot(timerState, Date.now());
  return {
    objective: objectiveInput.value.trim() || snap.topic || 'Focused Timebox Sprint',
    profile: profileSelect.value || snap.profile,
    durationMinutes: snap.durationMinutes || selectedPreset || 25,
    actualElapsedMs: snap.status === 'idle' ? snap.totalMs : snap.elapsedMs,
    percentElapsed: snap.status === 'idle' ? 100 : snap.percentElapsed,
    completionState:
      receiptCompletionSelect.value ||
      snap.completionState ||
      (snap.isHardStop ? 'stopped_unverified' : 'verified_complete'),
    scopeTier: scopeSelect.value || snap.scopeTier,
    definitionOfDone: dodInput.value.trim() || snap.definitionOfDone,
    doneSummary: receiptDoneInput.value.trim() || snap.doneSummary,
    nextSummary: receiptNextInput.value.trim() || snap.nextSummary,
  };
}

function renderReceipt() {
  const data = normalizeReceiptData(getReceiptInput());
  renderReceiptToCanvas(receiptCanvas, data);

  receiptObjectiveEl.textContent = data.objective;
  receiptProfileEl.textContent = data.profileLabel;
  receiptTimeEl.textContent = `${data.actualElapsedLabel} / ${data.plannedLabel}`;
  receiptScopeEl.textContent = data.scopeLabel;

  const meta = HONEST_COMPLETION_STATES[data.completionState];
  receiptStatusPill.textContent = data.completionLabel;
  if (meta) {
    receiptStatusPill.style.color = meta.color;
    receiptStatusPill.style.background = meta.bg;
    receiptStatusPill.style.borderColor = meta.color;
  }
}

function syncRuntimeBadge(snap) {
  runtimeBadge.classList.remove('is-connected', 'is-degraded', 'is-expired');
  if (snap.isHardStop) {
    runtimeBadge.classList.add('is-expired');
    runtimeLabel.textContent = 'Expired';
  } else if (!runtimeHealthy) {
    runtimeBadge.classList.add('is-degraded');
    runtimeLabel.textContent = 'Degraded';
  } else {
    runtimeBadge.classList.add('is-connected');
    runtimeLabel.textContent = 'Connected';
  }
}

function syncFormFromState() {
  if (timerState.topic && document.activeElement !== objectiveInput) {
    objectiveInput.value = timerState.topic;
  }
  if (timerState.profile && document.activeElement !== profileSelect) {
    profileSelect.value = timerState.profile;
  }
  if (timerState.scopeTier && document.activeElement !== scopeSelect) {
    scopeSelect.value = timerState.scopeTier;
  }
  if (timerState.definitionOfDone !== undefined && document.activeElement !== dodInput) {
    dodInput.value = timerState.definitionOfDone || '';
  }
  if (timerState.completionState) {
    completionSelect.value = timerState.completionState;
    receiptCompletionSelect.value = timerState.completionState;
  }
  if (timerState.doneSummary && document.activeElement !== receiptDoneInput) {
    receiptDoneInput.value = timerState.doneSummary;
  }
  if (timerState.nextSummary && document.activeElement !== receiptNextInput) {
    receiptNextInput.value = timerState.nextSummary;
  }
}

function render() {
  const snap = computeTimerSnapshot(timerState, Date.now());
  document.documentElement.style.setProperty('--accent', snap.phaseColor);
  document.documentElement.style.setProperty('--accent-bg', snap.phaseBg);

  syncRuntimeBadge(snap);

  clockEl.textContent = snap.formattedRemaining;
  clockSubEl.textContent = `${snap.formattedElapsed} elapsed · ${snap.durationMinutes}m planned`;
  pctEl.textContent = `${snap.percentElapsed}% elapsed`;

  if (snap.status === 'idle') {
    phasePill.textContent = 'Ready';
  } else if (snap.status === 'paused') {
    phasePill.textContent = `Paused · ${snap.phaseLabel}`;
  } else if (snap.status === 'finished') {
    const label = HONEST_COMPLETION_STATES[snap.completionState]?.label || 'Finished';
    phasePill.textContent = `Finished · ${label}`;
  } else {
    phasePill.textContent = `${snap.phaseLabel} (${snap.phaseBand})`;
  }

  guidanceEl.textContent =
    snap.status === 'idle'
      ? 'Lock 1 concrete objective, choose a Task Profile, and start your sprint.'
      : snap.guidance;

  timerCard.classList.toggle('is-hardstop', snap.isHardStop);
  scopeBadge.textContent = snap.scopeLabel;

  if (snap.status === 'running') {
    startPauseBtn.textContent = snap.isHardStop ? '↺ Restart' : '⏸ Pause';
  } else if (snap.status === 'paused') {
    startPauseBtn.textContent = '▶ Resume';
  } else {
    startPauseBtn.textContent = `▶ Start ${selectedPreset}m`;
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

  toggleAutoSend.checked = settings.autoSendHardStop !== false;
  toggleReanchor.checked = settings.turnHeaderReanchor !== false;
  togglePill.checked = settings.showFloatingPill !== false;

  renderRelay();

  if (activeView === 'receipt') {
    renderReceipt();
  }
}

function renderRelay() {
  const cfg = relayController.getConfig();
  const state = relayController.getState();
  const connected = Boolean(cfg.workerUrl);

  relayModeBadge.classList.toggle('is-connected', connected);
  relayModeBadge.classList.toggle('is-local', !connected);
  relayModeBadge.textContent = connected ? 'Relay Connected' : 'Local-Only';

  const isApiDispatch = relayDeliveryModeSelect.value === 'api_dispatch';
  relayAutoExecBox.hidden = !isApiDispatch;
  if (!isApiDispatch) {
    relayAutoExecCheck.checked = false;
  }

  const alarm = state.activeAlarm;
  const dispatch = state.activeDispatch;
  if (!alarm && !dispatch) {
    relayStatusPanel.hidden = true;
    return;
  }

  relayStatusPanel.hidden = false;
  const badgeStatus = normalizeDispatchStatus(dispatch?.status || alarm?.status || 'queued');
  relayStatusBadge.textContent = badgeStatus;
  relayStatusBadge.className = `sp-dispatch-badge is-${badgeStatus}`;

  relayIdLabel.textContent = dispatch?.dispatch_id || alarm?.alarm_id || 'alm_—';

  const parts = [];
  if (dispatch?.provider || alarm?.provider) {
    const provider = dispatch?.provider || alarm?.provider;
    const model = dispatch?.model || alarm?.model;
    parts.push(model ? `${provider} (${model})` : provider);
  } else if (alarm?.target_ai) {
    parts.push(`Target: ${alarm.target_ai}`);
  }
  const modeLabel = (dispatch?.delivery_mode || alarm?.delivery_mode) === 'api_dispatch'
    ? 'Level 3 api_dispatch'
    : 'Level 2 resume_link';
  parts.push(modeLabel);
  if (alarm?.deadline_at) {
    const deadlineDate = new Date(alarm.deadline_at);
    if (!Number.isNaN(deadlineDate.getTime())) {
      parts.push(`Due ${deadlineDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
    }
  }
  relayMetaLine.textContent = parts.join(' · ');

  const summaryText = dispatch?.result_summary || '';
  relayResultBox.hidden = !summaryText;
  relayResultBox.textContent = summaryText;

  const errorText = dispatch?.error || '';
  relayErrorBox.hidden = !errorText;
  relayErrorBox.textContent = errorText;

  const hasResumeLink = Boolean(alarm?.resume_link);
  relayOpenLinkBtn.disabled = !hasResumeLink;
  relayCopyLinkBtn.disabled = !hasResumeLink;

  const hasDispatchId = Boolean(dispatch?.dispatch_id || alarm?.dispatch_id);
  relayRefreshBtn.disabled = !connected || !hasDispatchId;

  const isTerminal = badgeStatus === 'completed' || badgeStatus === 'failed' || badgeStatus === 'cancelled';
  relayCancelBtn.disabled = isTerminal;
}

tabControl.addEventListener('click', () => setActiveView('control'));
tabReceipt.addEventListener('click', () => setActiveView('receipt'));

openOptionsBtn.addEventListener('click', () => {
  sendMessage({ type: 'OPEN_OPTIONS' });
});

presetBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    selectedPreset = Number(btn.dataset.min) || 25;
    customMinInput.value = '';
    presetBtns.forEach((b) => b.classList.toggle('is-selected', b === btn));
    if (timerState.status === 'idle') {
      timerState = { ...createIdleTimerState(selectedPreset), topic: objectiveInput.value.trim() };
    }
    render();
  });
});

customMinInput.addEventListener('input', () => {
  const val = Number(customMinInput.value);
  if (Number.isFinite(val) && val >= 1 && val <= 1440) {
    selectedPreset = val;
    presetBtns.forEach((b) => b.classList.remove('is-selected'));
    if (timerState.status === 'idle') {
      timerState = { ...createIdleTimerState(selectedPreset), topic: objectiveInput.value.trim() };
    }
    render();
  }
});

startPauseBtn.addEventListener('click', async () => {
  const snap = computeTimerSnapshot(timerState, Date.now());
  if (snap.status === 'running' && !snap.isHardStop) {
    const res = await sendMessage({ type: 'PAUSE_TIMER' });
    if (res.ok && res.timerState) timerState = res.timerState;
    setStatus('Sprint paused.');
  } else if (snap.status === 'paused') {
    const res = await sendMessage({ type: 'RESUME_TIMER' });
    if (res.ok && res.timerState) timerState = res.timerState;
    setStatus('Sprint resumed.');
  } else {
    const customVal = Number(customMinInput.value);
    const durationMinutes =
      Number.isFinite(customVal) && customVal >= 1 && customVal <= 1440
        ? customVal
        : selectedPreset;
    const res = await sendMessage({
      type: 'START_TIMER',
      durationMinutes,
      topic: objectiveInput.value.trim(),
      profile: profileSelect.value,
      definitionOfDone: dodInput.value.trim(),
      scopeTier: scopeSelect.value,
    });
    if (res.ok && res.timerState) {
      timerState = res.timerState;
      setStatus(`Started ${durationMinutes}m sprint.`);
    }
  }
  render();
});

extendBtn.addEventListener('click', async () => {
  const res = await sendMessage({ type: 'EXTEND_TIMER', extraMinutes: 5 });
  if (res.ok && res.timerState) {
    timerState = res.timerState;
    setStatus('Extended sprint by +5m.');
  }
  render();
});

replanBtn.addEventListener('click', async () => {
  const currentTier = scopeSelect.value || timerState.scopeTier || 'standard';
  const nextTier = stepDownScopeTier(currentTier);
  scopeSelect.value = nextTier;
  const res = await sendMessage({
    type: 'REPLAN_TIMER',
    scopeTier: nextTier,
    topic: objectiveInput.value.trim(),
    definitionOfDone: dodInput.value.trim(),
    profile: profileSelect.value,
  });
  if (res.ok && res.timerState) {
    timerState = res.timerState;
    setStatus(`Replanned scope ladder to ${computeTimerSnapshot(timerState).scopeLabel}.`);
  }
  render();
});

finishToggleBtn.addEventListener('click', () => {
  finishDrawer.hidden = !finishDrawer.hidden;
  if (!finishDrawer.hidden) {
    doneInput.value = receiptDoneInput.value || timerState.doneSummary || '';
    nextInput.value = receiptNextInput.value || timerState.nextSummary || '';
  }
});

cancelFinishBtn.addEventListener('click', () => {
  finishDrawer.hidden = true;
});

confirmFinishBtn.addEventListener('click', async () => {
  const completionState = completionSelect.value;
  const doneSummary = doneInput.value.trim();
  const nextSummary = nextInput.value.trim();
  const res = await sendMessage({
    type: 'FINISH_TIMER',
    completionState,
    doneSummary,
    nextSummary,
  });
  if (res.ok && res.timerState) {
    timerState = res.timerState;
    receiptCompletionSelect.value = completionState;
    receiptDoneInput.value = doneSummary;
    receiptNextInput.value = nextSummary;
    finishDrawer.hidden = true;
    setActiveView('receipt');
    setStatus('Sprint finished — TIMEBOXED Receipt ready.');
  }
  render();
});

resetBtn.addEventListener('click', async () => {
  const res = await sendMessage({ type: 'RESET_TIMER' });
  if (res.ok && res.timerState) {
    timerState = res.timerState;
    finishDrawer.hidden = true;
    setStatus('Timer reset.');
  }
  render();
});

async function persistContractUpdate() {
  if (timerState.status === 'idle') return;
  const res = await sendMessage({
    type: 'REPLAN_TIMER',
    scopeTier: scopeSelect.value,
    topic: objectiveInput.value.trim(),
    definitionOfDone: dodInput.value.trim(),
    profile: profileSelect.value,
  });
  if (res.ok && res.timerState) {
    timerState = res.timerState;
    render();
  }
}

profileSelect.addEventListener('change', persistContractUpdate);
scopeSelect.addEventListener('change', persistContractUpdate);
objectiveInput.addEventListener('blur', persistContractUpdate);
dodInput.addEventListener('blur', persistContractUpdate);

copyHandoffBtn.addEventListener('click', async () => {
  const snippet = buildContinueHandoffSnippet(getReceiptInput());
  await navigator.clipboard?.writeText?.(snippet);
  setStatus('Copied Continue in New Chat handoff snippet!');
});

insertHandoffBtn.addEventListener('click', async () => {
  const snippet = buildContinueHandoffSnippet(getReceiptInput());
  const res = await sendMessage({ type: 'INJECT_ACTIVE_TAB_PROMPT', prompt: snippet });
  if (res.ok && res.inserted) {
    setStatus('Inserted handoff snippet into active AI chat!');
  } else {
    await navigator.clipboard?.writeText?.(snippet);
    setStatus('Copied handoff snippet — paste into your AI chat!');
  }
});

freshChatRestartBtn?.addEventListener('click', async () => {
  const targetClient = relayTargetAiSelect?.value || settings.defaultClient || 'chatgpt';
  const handoff = buildSelfRestartDeepLink(targetClient, getReceiptInput());
  try {
    await navigator.clipboard?.writeText?.(handoff.prompt);
  } catch {
    // Clipboard write is best-effort backup
  }
  if (isExtension) {
    const res = await sendMessage({
      type: 'OPEN_FRESH_CHAT_RESTART',
      client: handoff.client,
      url: handoff.url,
    });
    if (res.ok && res.opened) {
      setStatus(`Opened fresh ${handoff.client} chat with [Timebox Resume] (${handoff.card.resume_token})!`);
      return;
    }
  } else if (typeof window.open === 'function') {
    window.open(handoff.url, '_blank', 'noopener,noreferrer');
  }
  setStatus(`Copied [Timebox Resume] (${handoff.card.resume_token}) for fresh ${handoff.client} chat!`);
});

async function updateSetting(key, value, label) {
  settings = { ...settings, [key]: value };
  const res = await sendMessage({
    type: 'UPDATE_SETTINGS',
    settings: { [key]: value },
  });
  if (res.ok) {
    if (res.settings) settings = res.settings;
    setStatus(`${label} ${value ? 'enabled' : 'disabled'}.`);
  } else {
    settings = { ...settings, [key]: !value };
    setStatus(res.error || `Could not update ${label}.`);
  }
  render();
}

toggleAutoSend.addEventListener('change', () =>
  updateSetting('autoSendHardStop', Boolean(toggleAutoSend.checked), 'Auto-Send at 100% Hard Stop'),
);
toggleReanchor.addEventListener('change', () =>
  updateSetting('turnHeaderReanchor', Boolean(toggleReanchor.checked), 'Turn-Header Re-Anchor'),
);
togglePill.addEventListener('change', () =>
  updateSetting('showFloatingPill', Boolean(togglePill.checked), 'Floating Pill'),
);

receiptCompletionSelect.addEventListener('change', renderReceipt);
receiptDoneInput.addEventListener('input', renderReceipt);
receiptNextInput.addEventListener('input', renderReceipt);

copyMdBtn.addEventListener('click', async () => {
  const md = buildReceiptMarkdown(getReceiptInput());
  await navigator.clipboard?.writeText?.(md);
  setStatus('Copied TIMEBOXED Sprint Receipt as Markdown!');
});

dlPngBtn.addEventListener('click', () => {
  const data = renderReceiptToCanvas(receiptCanvas, getReceiptInput());
  const slug = data.objective.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sprint';
  const a = document.createElement('a');
  a.href = receiptCanvas.toDataURL('image/png');
  a.download = `timeboxed-receipt-${slug}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setStatus('Downloaded TIMEBOXED Sprint Receipt (PNG)!');
});

// Timebox Relay event handlers
relayConfigToggle.addEventListener('click', () => {
  const nextHidden = !relayConfigDrawer.hidden;
  relayConfigDrawer.hidden = nextHidden;
  relayConfigToggle.setAttribute('aria-expanded', String(!nextHidden));
  if (!nextHidden) {
    const cfg = relayController.getConfig();
    relayUrlInput.value = cfg.workerUrl || '';
    relayApiKeyInput.value = cfg.apiKey || '';
  }
});

relaySaveConfigBtn.addEventListener('click', async () => {
  try {
    const saved = await relayController.updateConfig({
      workerUrl: relayUrlInput.value,
      apiKey: relayApiKeyInput.value,
    });
    relayConfigDrawer.hidden = true;
    relayConfigToggle.setAttribute('aria-expanded', 'false');
    setStatus(saved.workerUrl ? 'Saved Timebox Relay server config locally.' : 'Switched to Local-Only Relay mode.');
  } catch (err) {
    setStatus(err instanceof Error ? err.message : 'Invalid Relay server URL.');
  }
  renderRelay();
});

relayClearConfigBtn.addEventListener('click', async () => {
  await relayController.updateConfig({ workerUrl: '', apiKey: '' });
  relayUrlInput.value = '';
  relayApiKeyInput.value = '';
  relayConfigDrawer.hidden = true;
  relayConfigToggle.setAttribute('aria-expanded', 'false');
  setStatus('Relay switched to Local-Only mode.');
  renderRelay();
});

relayDeliveryModeSelect.addEventListener('change', () => {
  renderRelay();
});

relayScheduleBtn.addEventListener('click', async () => {
  const snap = computeTimerSnapshot(timerState, Date.now());
  const title = objectiveInput.value.trim() || snap.topic || 'Focused Timebox Sprint';
  const sessionId = getTimerSessionKey(timerState) || `tb_${Date.now().toString(36)}`;
  const deliveryMode = relayDeliveryModeSelect.value;
  const autoExecute = deliveryMode === 'api_dispatch' && Boolean(relayAutoExecCheck.checked);
  const targetAi = relayTargetAiSelect.value;

  const deadlineAt =
    snap.status === 'running' && typeof timerState.endsAtMs === 'number' && timerState.endsAtMs > Date.now()
      ? new Date(timerState.endsAtMs).toISOString()
      : new Date(Date.now() + (selectedPreset || 25) * 60 * 1000).toISOString();

  const dedupeId = `${sessionId}_${Date.parse(deadlineAt)}`;

  try {
    const { alarm } = await relayController.scheduleAlarm({
      sessionId,
      title,
      deadlineAt,
      dedupeId,
      targetAi,
      deliveryMode,
      autoExecute,
      objective: title,
      nextAction: dodInput.value.trim() || '',
    });
    const modeNote = alarm.mode === 'local' ? ' (local-only mode)' : '';
    setStatus(`Scheduled Relay alarm ${alarm.alarm_id}${modeNote}.`);
  } catch (err) {
    setStatus(err instanceof Error ? err.message : 'Could not schedule Relay alarm.');
  }
  renderRelay();
});

relayOpenLinkBtn.addEventListener('click', () => {
  const link = relayController.getState().activeAlarm?.resume_link;
  if (!link) return;
  if (isExtension && chrome.tabs?.create) {
    chrome.tabs.create({ url: link });
  } else {
    window.open(link, '_blank', 'noopener,noreferrer');
  }
});

relayCopyLinkBtn.addEventListener('click', async () => {
  const link = relayController.getState().activeAlarm?.resume_link;
  if (!link) return;
  await navigator.clipboard?.writeText?.(link);
  setStatus('Copied Level 2 Resume Link!');
});

relayRefreshBtn.addEventListener('click', async () => {
  try {
    const { dispatch } = await relayController.refreshDispatchStatus();
    setStatus(`Dispatch ${dispatch.dispatch_id}: ${dispatch.status}.`);
  } catch (err) {
    setStatus(err instanceof Error ? err.message : 'Could not refresh dispatch status.');
  }
  renderRelay();
});

relayCancelBtn.addEventListener('click', async () => {
  try {
    await relayController.cancelActive();
    setStatus('Cancelled active Relay alarm / dispatch.');
  } catch (err) {
    setStatus(err instanceof Error ? err.message : 'Cancelled locally; server cancel returned an error.');
  }
  renderRelay();
});

if (isExtension) {
  chrome.windows?.getCurrent?.((win) => {
    if (typeof win?.id === 'number') {
      currentWindowId = win.id;
      sendMessage({ type: 'REGISTER_SIDEPANEL', windowId: currentWindowId });
    }
  });

  window.addEventListener('unload', () => {
    if (typeof currentWindowId === 'number') {
      chrome.runtime.sendMessage({ type: 'UNREGISTER_SIDEPANEL', windowId: currentWindowId });
    }
  });

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === 'CLOSE_SIDE_PANEL') {
      if (msg.windowId === undefined || msg.windowId === currentWindowId) {
        window.close();
      }
      return;
    }
    if (msg?.type === 'TIMEBOX_STATE_UPDATED') {
      if (msg.timerState) {
        timerState = msg.timerState;
        syncFormFromState();
      }
      if (msg.settings) {
        settings = { ...settings, ...msg.settings };
      }
      render();
    }
  });

  chrome.storage?.onChanged?.addListener((changes, areaName) => {
    if (areaName === 'local' && changes[STORAGE_KEYS.TIMER_STATE]?.newValue) {
      timerState = changes[STORAGE_KEYS.TIMER_STATE].newValue;
      syncFormFromState();
      render();
    }
    if ((areaName === 'sync' || areaName === 'local') && changes[STORAGE_KEYS.SETTINGS]?.newValue) {
      settings = { ...settings, ...changes[STORAGE_KEYS.SETTINGS].newValue };
      render();
    }
  });
}

// Debug hook for local preview / headless screenshot verification
window.__TIMEBOX_SIDEPANEL_API__ = {
  setView: setActiveView,
  setState(next) {
    timerState = next;
    syncFormFromState();
    render();
  },
  setSettings(next) {
    settings = { ...settings, ...(next || {}) };
    render();
  },
  async setRelayPreview({ config, alarm, dispatch } = {}) {
    if (config) {
      await relayController.updateConfig(config);
    }
    if (alarm) {
      await relayController.scheduleAlarm(alarm);
    }
    if (dispatch) {
      const current = relayController.getState();
      if (localStorageArea?.set) {
        await localStorageArea.set({
          [STORAGE_KEYS.RELAY_STATE]: {
            activeAlarm: current.activeAlarm,
            activeDispatch: dispatch,
            lastUpdatedAt: new Date().toISOString(),
          },
        });
        await relayController.load();
      }
    }
    renderRelay();
  },
};

async function bootstrap() {
  const [res] = await Promise.all([
    sendMessage({ type: 'GET_STATE' }),
    relayController.load(),
  ]);
  if (res.ok) {
    if (res.settings) {
      settings = { ...DEFAULT_SETTINGS, ...res.settings };
      selectedPreset = settings.defaultDuration || 25;
      if (settings.defaultClient) {
        relayTargetAiSelect.value = settings.defaultClient;
      }
    }
    if (res.timerState) {
      timerState = res.timerState;
      syncFormFromState();
    }
  }
  render();
  window.setInterval(render, 1000);
}

bootstrap();
