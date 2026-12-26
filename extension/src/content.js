/**
 * Timebox Content Script — Draggable Shadow DOM Floating Countdown Pill
 * Injected cleanly onto chatgpt.com, claude.ai, and gemini.google.com.
 * Uses Shadow DOM so host AI chat CSS is never affected and cannot break Timebox UI.
 */

(async function initTimeboxPill() {
  if (window.__TIMEBOX_PILL_MOUNTED__) return;
  window.__TIMEBOX_PILL_MOUNTED__ = true;

  const isExtensionEnv =
    typeof chrome !== 'undefined' &&
    chrome.runtime &&
    typeof chrome.runtime.getURL === 'function';

  // Dynamically load core ESM modules (works in MV3 via web_accessible_resources,
  // and supports local preview testing via window.__TIMEBOX_CORE_URL__).
  const coreUrl = isExtensionEnv
    ? chrome.runtime.getURL('src/core/index.js')
    : window.__TIMEBOX_CORE_URL__ || './core/index.js';

  let core;
  try {
    core = await import(coreUrl);
  } catch (err) {
    console.warn('[Timebox] Failed to load core modules:', err);
    return;
  }

  const {
    PRESET_MINUTES,
    CHECKIN_PRESET_MINUTES,
    STORAGE_KEYS,
    computeTimerSnapshot,
    createIdleTimerState,
    createTimerState,
    getTimerSessionKey,
    pauseTimer,
    resumeTimer,
    resetTimer,
    detectClientFromUrl,
    getClientDisplayName,
    buildWrapUpPrompt,
    findComposerElement,
    findSendButton,
    readComposerText,
    insertPromptIntoComposer,
    createHardStopAutoSender,
    applyTurnHeaderReanchor,
    buildRecapSvg,
    renderRecapToCanvas,
    buildShareOnXUrl,
    buildLinkedInPostText,
  } = core;

  const detectedClient = detectClientFromUrl(window.location.href) || 'chatgpt';

  // Local state (synced with chrome.storage.local when running in extension)
  let timerState = createIdleTimerState(25);
  let settings = {
    workerUrl: '',
    defaultClient: detectedClient,
    defaultDuration: 25,
    autoSendHardStop: true,
    turnHeaderReanchor: true,
    showFloatingPill: true,
  };
  let selectedPreset = 25;
  let isExpanded = false;
  let showCheckinForm = false;
  let selectedCheckinDelay = 30;
  let toastTimer = null;
  let dismissedHardStopKey = null;
  let isRecapModalOpen = false;
  let lastAutoSendOutcome = null;

  // Send message helper (falls back to in-memory local state in standalone preview mode)
  async function sendBackgroundMessage(payload) {
    if (isExtensionEnv && chrome.runtime?.sendMessage) {
      return new Promise((resolve) => {
        chrome.runtime.sendMessage(payload, (response) => {
          if (chrome.runtime.lastError) {
            resolve({ ok: false, error: chrome.runtime.lastError.message });
            return;
          }
          resolve(response || { ok: false, error: 'No response' });
        });
      });
    }

    // Standalone local fallback for preview/testing
    switch (payload.type) {
      case 'START_TIMER':
        timerState = createTimerState({
          durationMinutes: payload.durationMinutes,
          topic: payload.topic,
        });
        return { ok: true, timerState };
      case 'PAUSE_TIMER':
        timerState = pauseTimer(timerState);
        return { ok: true, timerState };
      case 'RESUME_TIMER':
        timerState = resumeTimer(timerState);
        return { ok: true, timerState };
      case 'RESET_TIMER':
        timerState = resetTimer(timerState);
        return { ok: true, timerState };
      case 'UPDATE_SETTINGS':
        settings = { ...settings, ...(payload.settings || {}) };
        return { ok: true, settings };
      case 'CLAIM_HARD_STOP_AUTO_SENT': {
        const currentKey = getTimerSessionKey(timerState);
        if (
          !currentKey ||
          (payload.sessionKey && payload.sessionKey !== currentKey) ||
          timerState.hardStopAutoSent
        ) {
          return { ok: true, claimed: false, timerState };
        }
        timerState = { ...timerState, hardStopAutoSent: true };
        return { ok: true, claimed: true, timerState };
      }
      case 'SCHEDULE_CHECKIN':
        return { ok: true, serverScheduled: false };
      default:
        return { ok: true, timerState, settings };
    }
  }

  // Create Shadow DOM host
  const host = document.createElement('div');
  host.id = 'timebox-extension-root';
  host.style.cssText =
    'position:fixed;z-index:2147483646;bottom:20px;right:20px;font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;';
  document.documentElement.appendChild(host);

  const shadow = host.attachShadow({ mode: 'open' });

  const styleEl = document.createElement('style');
  styleEl.textContent = `
    :host {
      all: initial;
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #f8fafc;
    }

    *, *::before, *::after {
      box-sizing: border-box;
    }

    .tb-wrap {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 10px;
      user-select: none;
    }

    /* Floating Countdown Pill */
    .tb-pill {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 7px 12px;
      border-radius: 999px;
      background: rgba(15, 23, 42, 0.94);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border: 1.5px solid var(--tb-accent, #38bdf8);
      box-shadow: 0 10px 30px rgba(2, 6, 23, 0.45), 0 0 0 1px rgba(255, 255, 255, 0.06) inset;
      color: #f8fafc;
      cursor: grab;
      transition: border-color 0.25s ease, box-shadow 0.25s ease, transform 0.15s ease;
    }

    .tb-pill:active {
      cursor: grabbing;
    }

    .tb-pill.is-hardstop {
      animation: tb-pulse 1.3s ease-in-out infinite;
    }

    @keyframes tb-pulse {
      0%, 100% {
        box-shadow: 0 0 0 0 rgba(244, 63, 94, 0.65), 0 10px 28px rgba(2, 6, 23, 0.5);
      }
      50% {
        box-shadow: 0 0 0 9px rgba(244, 63, 94, 0), 0 10px 28px rgba(244, 63, 94, 0.35);
      }
    }

    .tb-dot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: var(--tb-accent, #38bdf8);
      flex-shrink: 0;
    }

    .tb-time {
      font-variant-numeric: tabular-nums;
      font-weight: 700;
      font-size: 14px;
      letter-spacing: 0.02em;
      color: #ffffff;
    }

    .tb-phase-chip {
      font-size: 11px;
      font-weight: 600;
      padding: 2px 7px;
      border-radius: 999px;
      background: var(--tb-accent-bg, rgba(56, 189, 248, 0.16));
      color: var(--tb-accent, #38bdf8);
      white-space: nowrap;
    }

    .tb-icon-btn {
      appearance: none;
      border: none;
      background: rgba(255, 255, 255, 0.08);
      color: #e2e8f0;
      width: 24px;
      height: 24px;
      border-radius: 999px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      font-size: 12px;
      line-height: 1;
      transition: background 0.15s ease, color 0.15s ease;
    }

    .tb-icon-btn:hover {
      background: rgba(255, 255, 255, 0.18);
      color: #ffffff;
    }

    /* Expandable Control Panel */
    .tb-panel {
      width: 316px;
      background: rgba(15, 23, 42, 0.97);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border: 1px solid rgba(148, 163, 184, 0.24);
      border-radius: 16px;
      padding: 14px;
      box-shadow: 0 20px 50px rgba(2, 6, 23, 0.6);
      color: #f8fafc;
      display: flex;
      flex-direction: column;
      gap: 11px;
    }

    .tb-panel[hidden] {
      display: none;
    }

    .tb-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .tb-brand {
      display: flex;
      align-items: center;
      gap: 6px;
      font-weight: 700;
      font-size: 13px;
      color: #f8fafc;
    }

    .tb-header-actions {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .tb-link-btn {
      appearance: none;
      border: none;
      background: transparent;
      color: #94a3b8;
      font-size: 11px;
      font-weight: 500;
      cursor: pointer;
      padding: 3px 6px;
      border-radius: 6px;
    }

    .tb-link-btn:hover {
      color: #f8fafc;
      background: rgba(255, 255, 255, 0.08);
    }

    /* Segmented 4-Phase Bar */
    .tb-progress-wrap {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .tb-progress-meta {
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      color: #94a3b8;
    }

    .tb-progress-meta strong {
      color: var(--tb-accent, #38bdf8);
      font-weight: 600;
    }

    .tb-segments {
      display: grid;
      grid-template-columns: 15fr 55fr 20fr 10fr;
      gap: 3px;
      height: 6px;
    }

    .tb-seg {
      border-radius: 999px;
      background: rgba(148, 163, 184, 0.2);
      transition: background 0.25s ease, opacity 0.25s ease;
    }

    .tb-seg.roadmap.active, .tb-seg.roadmap.passed { background: #38bdf8; }
    .tb-seg.focus.active, .tb-seg.focus.passed { background: #818cf8; }
    .tb-seg.wrapup.active, .tb-seg.wrapup.passed { background: #f59e0b; }
    .tb-seg.finalization.active, .tb-seg.finalization.passed { background: #f97316; }
    .tb-seg.expired { background: #f43f5e; }
    .tb-seg.passed { opacity: 0.55; }

    .tb-guidance {
      font-size: 11.5px;
      line-height: 1.4;
      color: #cbd5e1;
      background: rgba(30, 41, 59, 0.72);
      border-left: 3px solid var(--tb-accent, #38bdf8);
      padding: 6px 8px;
      border-radius: 6px;
    }

    /* Presets & Topic */
    .tb-presets {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 5px;
    }

    .tb-preset-btn {
      appearance: none;
      border: 1px solid rgba(148, 163, 184, 0.25);
      background: rgba(30, 41, 59, 0.75);
      color: #e2e8f0;
      font-size: 11.5px;
      font-weight: 600;
      padding: 6px 4px;
      border-radius: 8px;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .tb-preset-btn:hover {
      border-color: #38bdf8;
      color: #ffffff;
    }

    .tb-preset-btn.is-selected {
      background: rgba(56, 189, 248, 0.2);
      border-color: #38bdf8;
      color: #38bdf8;
    }

    .tb-custom-min {
      width: 100%;
      border: 1px solid rgba(148, 163, 184, 0.25);
      background: rgba(30, 41, 59, 0.75);
      color: #f8fafc;
      font-size: 11.5px;
      padding: 5px 6px;
      border-radius: 8px;
      text-align: center;
      outline: none;
    }

    .tb-custom-min:focus, .tb-input:focus, .tb-select:focus {
      border-color: #38bdf8;
    }

    .tb-input, .tb-select {
      width: 100%;
      border: 1px solid rgba(148, 163, 184, 0.25);
      background: rgba(30, 41, 59, 0.8);
      color: #f8fafc;
      font-size: 12px;
      padding: 7px 9px;
      border-radius: 8px;
      outline: none;
      user-select: text;
    }

    .tb-input::placeholder {
      color: #64748b;
    }

    /* Action Buttons */
    .tb-controls {
      display: flex;
      gap: 6px;
    }

    .tb-btn {
      appearance: none;
      border: none;
      border-radius: 9px;
      font-size: 12px;
      font-weight: 600;
      padding: 8px 10px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      transition: filter 0.15s ease, background 0.15s ease, transform 0.1s ease;
    }

    .tb-btn:hover {
      filter: brightness(1.08);
    }

    .tb-btn:active {
      transform: scale(0.98);
    }

    .tb-btn-primary {
      flex: 1;
      background: linear-gradient(135deg, #38bdf8, #818cf8);
      color: #0f172a;
    }

    .tb-btn-secondary {
      background: rgba(148, 163, 184, 0.18);
      color: #e2e8f0;
    }

    .tb-btn-wrapup {
      width: 100%;
      background: rgba(244, 63, 94, 0.18);
      border: 1px solid rgba(244, 63, 94, 0.5);
      color: #fda4af;
    }

    .tb-btn-wrapup.is-urgent {
      background: #f43f5e;
      border-color: #f43f5e;
      color: #ffffff;
    }

    .tb-divider {
      height: 1px;
      background: rgba(148, 163, 184, 0.16);
    }

    /* Auto-Send Toggle Row */
    .tb-toggle-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 7px 9px;
      border-radius: 9px;
      background: rgba(30, 41, 59, 0.72);
      border: 1px solid rgba(148, 163, 184, 0.2);
      cursor: pointer;
    }

    .tb-toggle-copy {
      display: flex;
      flex-direction: column;
      gap: 1px;
      min-width: 0;
    }

    .tb-toggle-title {
      font-size: 11.5px;
      font-weight: 600;
      color: #f8fafc;
    }

    .tb-toggle-sub {
      font-size: 10.5px;
      color: #94a3b8;
      line-height: 1.3;
    }

    .tb-switch {
      position: relative;
      display: inline-flex;
      align-items: center;
      flex-shrink: 0;
    }

    .tb-switch input {
      position: absolute;
      opacity: 0;
      width: 1px;
      height: 1px;
      margin: 0;
    }

    .tb-switch-track {
      width: 34px;
      height: 19px;
      border-radius: 999px;
      background: rgba(148, 163, 184, 0.35);
      position: relative;
      transition: background 0.18s ease;
    }

    .tb-switch-track::after {
      content: '';
      position: absolute;
      top: 2px;
      left: 2px;
      width: 15px;
      height: 15px;
      border-radius: 50%;
      background: #ffffff;
      box-shadow: 0 1px 3px rgba(2, 6, 23, 0.45);
      transition: transform 0.18s ease;
    }

    .tb-switch input:checked + .tb-switch-track {
      background: linear-gradient(135deg, #38bdf8, #818cf8);
    }

    .tb-switch input:checked + .tb-switch-track::after {
      transform: translateX(15px);
    }

    .tb-switch input:focus-visible + .tb-switch-track {
      outline: 2px solid #38bdf8;
      outline-offset: 2px;
    }

    /* Remind Me Later Drawer */
    .tb-checkin-toggle {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      background: transparent;
      border: none;
      color: #cbd5e1;
      font-size: 12px;
      font-weight: 600;
      padding: 2px 0;
      cursor: pointer;
    }

    .tb-checkin-toggle:hover {
      color: #ffffff;
    }

    .tb-checkin-body {
      display: flex;
      flex-direction: column;
      gap: 7px;
      padding-top: 4px;
    }

    .tb-checkin-body[hidden] {
      display: none;
    }

    .tb-row {
      display: flex;
      gap: 6px;
      align-items: center;
    }

    .tb-delay-pills {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 4px;
    }

    .tb-toast {
      font-size: 11.5px;
      font-weight: 500;
      color: #f8fafc;
      background: rgba(15, 23, 42, 0.96);
      border: 1px solid rgba(56, 189, 248, 0.45);
      border-radius: 10px;
      padding: 7px 11px;
      box-shadow: 0 8px 24px rgba(2, 6, 23, 0.45);
      max-width: 316px;
      text-align: right;
    }

    .tb-toast[hidden] {
      display: none;
    }

    /* 100% Hard Stop Banner */
    .tb-hardstop-banner {
      width: 316px;
      background: linear-gradient(160deg, rgba(30, 10, 22, 0.97), rgba(15, 23, 42, 0.98));
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border: 1.5px solid rgba(244, 63, 94, 0.72);
      border-radius: 16px;
      padding: 13px 14px;
      box-shadow: 0 18px 44px rgba(244, 63, 94, 0.28), 0 8px 24px rgba(2, 6, 23, 0.6);
      color: #f8fafc;
      display: flex;
      flex-direction: column;
      gap: 9px;
    }

    .tb-hardstop-banner[hidden] {
      display: none;
    }

    .tb-hardstop-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .tb-hardstop-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: #fda4af;
      background: rgba(244, 63, 94, 0.22);
      padding: 3px 9px;
      border-radius: 999px;
    }

    .tb-hardstop-title {
      font-size: 13px;
      font-weight: 700;
      color: #ffffff;
      line-height: 1.35;
    }

    .tb-hardstop-sub {
      font-size: 11.5px;
      color: #cbd5e1;
      line-height: 1.4;
    }

    .tb-hardstop-actions {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .tb-btn-recap {
      width: 100%;
      background: linear-gradient(135deg, #38bdf8, #818cf8);
      color: #0f172a;
      font-weight: 700;
    }

    .tb-btn-outline {
      background: rgba(30, 41, 59, 0.8);
      border: 1px solid rgba(148, 163, 184, 0.3);
      color: #e2e8f0;
    }

    .tb-btn-outline:hover {
      border-color: #38bdf8;
      color: #ffffff;
    }

    /* Sprint Recap Card Modal */
    .tb-modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 2147483647;
      background: rgba(2, 6, 23, 0.78);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }

    .tb-modal-backdrop[hidden] {
      display: none;
    }

    .tb-modal {
      width: min(640px, 100%);
      max-height: 92vh;
      overflow-y: auto;
      background: #0b1120;
      border: 1px solid rgba(148, 163, 184, 0.28);
      border-radius: 18px;
      padding: 18px;
      box-shadow: 0 28px 70px rgba(0, 0, 0, 0.7);
      display: flex;
      flex-direction: column;
      gap: 12px;
      color: #f8fafc;
      user-select: text;
    }

    .tb-modal-canvas-wrap {
      width: 100%;
      border-radius: 12px;
      overflow: hidden;
      border: 1px solid rgba(148, 163, 184, 0.2);
      background: #070b14;
      aspect-ratio: 1200 / 630;
    }

    .tb-modal-canvas {
      width: 100%;
      height: 100%;
      display: block;
    }

    .tb-modal-fields {
      display: grid;
      grid-template-columns: 1fr 88px;
      gap: 8px;
    }

    .tb-textarea {
      width: 100%;
      min-height: 68px;
      resize: vertical;
      border: 1px solid rgba(148, 163, 184, 0.25);
      background: rgba(30, 41, 59, 0.8);
      color: #f8fafc;
      font-family: inherit;
      font-size: 12px;
      line-height: 1.45;
      padding: 8px 10px;
      border-radius: 8px;
      outline: none;
      user-select: text;
    }

    .tb-textarea:focus {
      border-color: #38bdf8;
    }

    .tb-share-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 7px;
    }

    .tb-share-grid .tb-btn {
      flex: 1 1 110px;
      font-size: 11.5px;
      padding: 8px 10px;
    }
  `;

  const container = document.createElement('div');
  container.className = 'tb-wrap';
  container.innerHTML = `
    <div class="tb-toast" id="tb-toast" role="status" aria-live="polite" hidden></div>

    <section class="tb-hardstop-banner" id="tb-hardstop-banner" role="alert" aria-label="100% Hard Stop" hidden>
      <div class="tb-hardstop-top">
        <span class="tb-hardstop-badge">● 100% Hard Stop · 00:00</span>
        <button type="button" class="tb-icon-btn" id="tb-hardstop-dismiss" aria-label="Dismiss hard stop banner">✕</button>
      </div>
      <div class="tb-hardstop-title" id="tb-hardstop-title">Sprint complete — stop yapping &amp; wrap up!</div>
      <div class="tb-hardstop-sub" id="tb-hardstop-sub">Insert a 3-bullet recap prompt or generate your shareable Sprint Recap Card.</div>
      <div class="tb-hardstop-actions">
        <button type="button" class="tb-btn tb-btn-recap" id="tb-hardstop-recap-btn">🎨 Share Recap Card</button>
        <div class="tb-controls">
          <button type="button" class="tb-btn tb-btn-wrapup is-urgent" id="tb-hardstop-wrapup-btn" style="flex:1;">⚡ Insert Wrap-Up</button>
          <button type="button" class="tb-btn tb-btn-outline" id="tb-hardstop-copy-btn" title="Copy Wrap-Up prompt to clipboard">📋 Copy</button>
        </div>
      </div>
    </section>

    <section class="tb-panel" id="tb-panel" aria-label="Timebox Controls" hidden>
      <div class="tb-header">
        <div class="tb-brand">
          <span aria-hidden="true">⏱</span>
          <span>Timebox</span>
        </div>
        <div class="tb-header-actions">
          <button type="button" class="tb-link-btn" id="tb-sidepanel-btn" title="Open Side Panel Control Center">Side Panel</button>
          <button type="button" class="tb-link-btn" id="tb-options-btn" title="Extension settings">Settings</button>
          <button type="button" class="tb-icon-btn" id="tb-close-btn" aria-label="Collapse panel">✕</button>
        </div>
      </div>

      <div class="tb-progress-wrap">
        <div class="tb-progress-meta">
          <strong id="tb-panel-phase">Roadmap (0–15%)</strong>
          <span id="tb-panel-pct">0% elapsed</span>
        </div>
        <div class="tb-segments" aria-hidden="true">
          <div class="tb-seg roadmap" data-seg="roadmap"></div>
          <div class="tb-seg focus" data-seg="focus"></div>
          <div class="tb-seg wrapup" data-seg="wrapup"></div>
          <div class="tb-seg finalization" data-seg="finalization"></div>
        </div>
      </div>

      <div class="tb-guidance" id="tb-guidance">
        Pick a preset and start a focused timebox.
      </div>

      <div class="tb-presets" id="tb-presets">
        ${PRESET_MINUTES.map(
          (m) =>
            `<button type="button" class="tb-preset-btn${m === 25 ? ' is-selected' : ''}" data-min="${m}">${m}m</button>`,
        ).join('')}
        <input
          type="number"
          class="tb-custom-min"
          id="tb-custom-min"
          min="1"
          max="1440"
          placeholder="min"
          aria-label="Custom minutes"
          title="Custom minutes"
        />
      </div>

      <input
        type="text"
        class="tb-input"
        id="tb-topic-input"
        maxlength="120"
        placeholder="Optional topic (e.g. SaaS Auth Flow)"
        aria-label="Session topic"
      />

      <div class="tb-controls">
        <button type="button" class="tb-btn tb-btn-primary" id="tb-start-btn">▶ Start 25m</button>
        <button type="button" class="tb-btn tb-btn-secondary" id="tb-reset-btn" title="Reset timer">↺ Reset</button>
      </div>

      <label class="tb-toggle-row" for="tb-autosend-toggle">
        <span class="tb-toggle-copy">
          <span class="tb-toggle-title">Auto-Send at 100% Hard Stop</span>
          <span class="tb-toggle-sub">Auto-inject &amp; submit recap at 00:00</span>
        </span>
        <span class="tb-switch">
          <input type="checkbox" id="tb-autosend-toggle" checked aria-label="Auto-Send at 100% Hard Stop" />
          <span class="tb-switch-track" aria-hidden="true"></span>
        </span>
      </label>

      <label class="tb-toggle-row" for="tb-reanchor-toggle">
        <span class="tb-toggle-copy">
          <span class="tb-toggle-title">Turn-Header Re-Anchor</span>
          <span class="tb-toggle-sub">Prefix outgoing turns with [Timebox: …]</span>
        </span>
        <span class="tb-switch">
          <input type="checkbox" id="tb-reanchor-toggle" checked aria-label="Turn-Header / Context Re-Anchor" />
          <span class="tb-switch-track" aria-hidden="true"></span>
        </span>
      </label>

      <button type="button" class="tb-btn tb-btn-wrapup" id="tb-wrapup-btn">
        ⚡ Wrap Up &amp; New Chat
      </button>

      <button type="button" class="tb-btn tb-btn-outline" id="tb-panel-recap-btn" style="width:100%;">
        🎨 Share Recap Card
      </button>

      <div class="tb-divider"></div>

      <div>
        <button type="button" class="tb-checkin-toggle" id="tb-checkin-toggle" aria-expanded="false">
          <span>🔔 Remind Me Later</span>
          <span id="tb-checkin-chevron">▸</span>
        </button>
        <div class="tb-checkin-body" id="tb-checkin-body" hidden>
          <input
            type="text"
            class="tb-input"
            id="tb-checkin-msg"
            maxlength="200"
            placeholder="What should I ping you about?"
            aria-label="Check-in reminder message"
          />
          <div class="tb-delay-pills" id="tb-checkin-delays">
            ${CHECKIN_PRESET_MINUTES.map(
              (m) =>
                `<button type="button" class="tb-preset-btn${m === 30 ? ' is-selected' : ''}" data-delay="${m}">${m >= 60 ? `${m / 60}h` : `${m}m`}</button>`,
            ).join('')}
          </div>
          <div class="tb-row">
            <select class="tb-select" id="tb-checkin-client" aria-label="Target AI client">
              <option value="chatgpt"${detectedClient === 'chatgpt' ? ' selected' : ''}>Open in ChatGPT</option>
              <option value="claude"${detectedClient === 'claude' ? ' selected' : ''}>Open in Claude</option>
              <option value="gemini"${detectedClient === 'gemini' ? ' selected' : ''}>Open in Gemini</option>
            </select>
            <button type="button" class="tb-btn tb-btn-primary" id="tb-checkin-submit" style="flex:0 0 auto;">Schedule</button>
          </div>
        </div>
      </div>
    </section>

    <div class="tb-pill" id="tb-pill" role="button" tabindex="0" aria-label="Timebox Countdown Pill">
      <span class="tb-dot" id="tb-dot"></span>
      <span class="tb-time" id="tb-time">25:00</span>
      <span class="tb-phase-chip" id="tb-phase-chip">Ready</span>
      <button type="button" class="tb-icon-btn" id="tb-pill-play" title="Start / Pause" aria-label="Start or pause timer">▶</button>
      <button type="button" class="tb-icon-btn" id="tb-pill-expand" title="Expand Timebox controls" aria-label="Expand Timebox controls">▲</button>
    </div>

    <div class="tb-modal-backdrop" id="tb-recap-backdrop" hidden>
      <div class="tb-modal" role="dialog" aria-modal="true" aria-label="Share Sprint Recap Card">
        <div class="tb-header">
          <div class="tb-brand">
            <span aria-hidden="true">🎨</span>
            <span>Share Sprint Recap Card</span>
          </div>
          <button type="button" class="tb-icon-btn" id="tb-recap-close" aria-label="Close recap card modal">✕</button>
        </div>
        <div class="tb-modal-canvas-wrap">
          <canvas id="tb-recap-canvas" class="tb-modal-canvas" width="1200" height="630"></canvas>
        </div>
        <div class="tb-modal-fields">
          <input type="text" class="tb-input" id="tb-recap-title" maxlength="72" placeholder="Sprint title (e.g. Deep Work Sprint)" aria-label="Sprint title" />
          <input type="number" class="tb-input" id="tb-recap-duration" min="1" max="1440" value="25" aria-label="Duration minutes" title="Duration in minutes" />
        </div>
        <textarea class="tb-textarea" id="tb-recap-milestones" placeholder="One completed milestone or takeaway per line (up to 3)..." aria-label="Completed milestones"></textarea>
        <div class="tb-share-grid">
          <button type="button" class="tb-btn tb-btn-primary" id="tb-recap-download-png">⬇ Download PNG</button>
          <button type="button" class="tb-btn tb-btn-outline" id="tb-recap-download-svg">⬇ SVG</button>
          <button type="button" class="tb-btn tb-btn-outline" id="tb-recap-copy-img">📋 Copy Image</button>
          <button type="button" class="tb-btn tb-btn-outline" id="tb-recap-share-x">𝕏 Share on X</button>
          <button type="button" class="tb-btn tb-btn-outline" id="tb-recap-copy-li">in Copy for LinkedIn</button>
        </div>
      </div>
    </div>
  `;

  shadow.appendChild(styleEl);
  shadow.appendChild(container);

  // Elements
  const pillEl = shadow.getElementById('tb-pill');
  const timeEl = shadow.getElementById('tb-time');
  const phaseChipEl = shadow.getElementById('tb-phase-chip');
  const pillPlayBtn = shadow.getElementById('tb-pill-play');
  const pillExpandBtn = shadow.getElementById('tb-pill-expand');
  const panelEl = shadow.getElementById('tb-panel');
  const closeBtn = shadow.getElementById('tb-close-btn');
  const sidePanelBtn = shadow.getElementById('tb-sidepanel-btn');
  const optionsBtn = shadow.getElementById('tb-options-btn');
  const panelPhaseEl = shadow.getElementById('tb-panel-phase');
  const panelPctEl = shadow.getElementById('tb-panel-pct');
  const guidanceEl = shadow.getElementById('tb-guidance');
  const customMinInput = shadow.getElementById('tb-custom-min');
  const topicInput = shadow.getElementById('tb-topic-input');
  const startBtn = shadow.getElementById('tb-start-btn');
  const resetBtn = shadow.getElementById('tb-reset-btn');
  const autoSendToggle = shadow.getElementById('tb-autosend-toggle');
  const reanchorToggle = shadow.getElementById('tb-reanchor-toggle');
  const wrapUpBtn = shadow.getElementById('tb-wrapup-btn');
  const checkinToggleBtn = shadow.getElementById('tb-checkin-toggle');
  const checkinBodyEl = shadow.getElementById('tb-checkin-body');
  const checkinChevronEl = shadow.getElementById('tb-checkin-chevron');
  const checkinMsgInput = shadow.getElementById('tb-checkin-msg');
  const checkinClientSelect = shadow.getElementById('tb-checkin-client');
  const checkinSubmitBtn = shadow.getElementById('tb-checkin-submit');
  const toastEl = shadow.getElementById('tb-toast');
  const hardStopBannerEl = shadow.getElementById('tb-hardstop-banner');
  const hardStopTitleEl = shadow.getElementById('tb-hardstop-title');
  const hardStopSubEl = shadow.getElementById('tb-hardstop-sub');
  const hardStopDismissBtn = shadow.getElementById('tb-hardstop-dismiss');
  const hardStopRecapBtn = shadow.getElementById('tb-hardstop-recap-btn');
  const hardStopWrapUpBtn = shadow.getElementById('tb-hardstop-wrapup-btn');
  const hardStopCopyBtn = shadow.getElementById('tb-hardstop-copy-btn');
  const panelRecapBtn = shadow.getElementById('tb-panel-recap-btn');
  const recapBackdropEl = shadow.getElementById('tb-recap-backdrop');
  const recapCloseBtn = shadow.getElementById('tb-recap-close');
  const recapCanvasEl = shadow.getElementById('tb-recap-canvas');
  const recapTitleInput = shadow.getElementById('tb-recap-title');
  const recapDurationInput = shadow.getElementById('tb-recap-duration');
  const recapMilestonesInput = shadow.getElementById('tb-recap-milestones');
  const recapDownloadPngBtn = shadow.getElementById('tb-recap-download-png');
  const recapDownloadSvgBtn = shadow.getElementById('tb-recap-download-svg');
  const recapCopyImgBtn = shadow.getElementById('tb-recap-copy-img');
  const recapShareXBtn = shadow.getElementById('tb-recap-share-x');
  const recapCopyLiBtn = shadow.getElementById('tb-recap-copy-li');
  const segmentEls = Array.from(shadow.querySelectorAll('.tb-seg'));
  const presetBtns = Array.from(shadow.querySelectorAll('#tb-presets .tb-preset-btn'));
  const delayBtns = Array.from(shadow.querySelectorAll('#tb-checkin-delays .tb-preset-btn'));

  function showToast(text, durationMs = 3200) {
    toastEl.textContent = text;
    toastEl.hidden = false;
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastEl.hidden = true;
    }, durationMs);
  }

  async function copyToClipboard(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // fall through
    }
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.cssText = 'position:fixed;opacity:0;pointer-events:none;';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(area);
      return ok;
    } catch {
      return false;
    }
  }

  const autoSender = createHardStopAutoSender({
    async claimSession(sessionKey) {
      const res = await sendBackgroundMessage({
        type: 'CLAIM_HARD_STOP_AUTO_SENT',
        sessionKey,
      });
      if (res.ok) {
        if (res.timerState) timerState = res.timerState;
        return Boolean(res.claimed);
      }
      return true;
    },
    onComplete(result) {
      lastAutoSendOutcome = result;
      const clientName = getClientDisplayName(detectedClient);
      if (result.sent) {
        showToast(`Auto-sent 100% Hard Stop recap prompt to ${clientName}!`, 4500);
      } else if (result.reason === 'ai_streaming') {
        showToast(`${clientName} is mid-stream — click Insert Wrap-Up when ready.`, 4500);
      } else if (result.inserted) {
        showToast(`Hard Stop prompt inserted in ${clientName} — click Send when ready!`, 4500);
      } else {
        showToast('100% Hard Stop! Use Insert Wrap-Up or Copy from the banner.', 4500);
      }
      render();
    },
  });

  function render() {
    // Re-attach host if host SPA replaced documentElement children
    if (!host.isConnected && document.documentElement) {
      document.documentElement.appendChild(host);
    }

    const snap = computeTimerSnapshot(timerState, Date.now());
    container.style.setProperty('--tb-accent', snap.phaseColor);
    container.style.setProperty('--tb-accent-bg', snap.phaseBg);

    timeEl.textContent = snap.formattedRemaining;
    phaseChipEl.textContent = snap.status === 'idle' ? 'Ready' : `${snap.phaseBand} ${snap.phaseLabel}`;
    pillEl.classList.toggle('is-hardstop', snap.isHardStop);

    if (autoSendToggle) {
      autoSendToggle.checked = settings.autoSendHardStop !== false;
    }
    if (reanchorToggle) {
      reanchorToggle.checked = settings.turnHeaderReanchor !== false;
    }
    host.style.display = settings.showFloatingPill === false ? 'none' : '';

    const hardStopKey =
      getTimerSessionKey(timerState) || `${timerState.startedAtMs || 'idle'}_${timerState.durationMinutes}`;
    const showBanner = snap.isHardStop && dismissedHardStopKey !== hardStopKey && !isRecapModalOpen;
    hardStopBannerEl.hidden = !showBanner;
    if (showBanner) {
      const label = (topicInput.value.trim() || snap.topic || 'Deep Work Sprint');
      hardStopTitleEl.textContent = `${snap.durationMinutes}m "${label}" complete!`;
      if (hardStopSubEl) {
        if (lastAutoSendOutcome?.sessionKey === hardStopKey) {
          if (lastAutoSendOutcome.sent) {
            hardStopSubEl.textContent =
              'Auto-sent your 100% Hard Stop recap prompt. Generate your shareable Sprint Recap Card below.';
          } else if (lastAutoSendOutcome.reason === 'ai_streaming') {
            hardStopSubEl.textContent =
              'AI was mid-stream at 00:00 — click Insert Wrap-Up when ready or share your Sprint Recap Card.';
          } else if (lastAutoSendOutcome.inserted) {
            hardStopSubEl.textContent =
              'Hard Stop prompt inserted into the composer — click Send or share your Sprint Recap Card.';
          } else {
            hardStopSubEl.textContent =
              'Insert a 3-bullet recap prompt or generate your shareable Sprint Recap Card.';
          }
        } else {
          hardStopSubEl.textContent =
            'Insert a 3-bullet recap prompt or generate your shareable Sprint Recap Card.';
        }
      }
    }

    if (snap.isHardStop && timerState.status === 'running') {
      autoSender
        .maybeTrigger({
          timerState,
          snapshot: snap,
          settings,
          client: detectedClient,
          doc: document,
          getLatestTimerState: () => timerState,
        })
        .catch(() => {
          // Never surface uncaught errors from auto-send fallback paths
        });
    }

    if (snap.status === 'running') {
      pillPlayBtn.textContent = '⏸';
      pillPlayBtn.title = 'Pause timer';
      startBtn.textContent = '⏸ Pause';
    } else if (snap.status === 'paused') {
      pillPlayBtn.textContent = '▶';
      pillPlayBtn.title = 'Resume timer';
      startBtn.textContent = '▶ Resume';
    } else {
      pillPlayBtn.textContent = '▶';
      pillPlayBtn.title = 'Start timer';
      startBtn.textContent = `▶ Start ${selectedPreset}m`;
    }

    panelPhaseEl.textContent =
      snap.status === 'idle'
        ? `Ready (${selectedPreset}m budget)`
        : `${snap.phaseLabel} (${snap.phaseBand})`;
    panelPctEl.textContent = `${snap.percentElapsed}% elapsed`;
    guidanceEl.textContent =
      snap.status === 'idle'
        ? 'Pick a duration, add an optional topic, and click Start.'
        : snap.guidance;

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

    wrapUpBtn.classList.toggle(
      'is-urgent',
      snap.phase === 'wrapup' || snap.phase === 'finalization' || snap.isHardStop,
    );
    pillExpandBtn.textContent = isExpanded ? '▼' : '▲';
    panelEl.hidden = !isExpanded;
  }

  function setExpanded(next) {
    isExpanded = Boolean(next);
    render();
  }

  // Preset buttons
  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedPreset = Number(btn.dataset.min) || 25;
      customMinInput.value = '';
      presetBtns.forEach((b) => b.classList.toggle('is-selected', b === btn));
      if (timerState.status === 'idle') {
        timerState = createIdleTimerState(selectedPreset);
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
        timerState = createIdleTimerState(selectedPreset);
      }
      render();
    }
  });

  async function handleStartPauseResume() {
    if (timerState.status === 'running') {
      const res = await sendBackgroundMessage({ type: 'PAUSE_TIMER' });
      if (res.ok && res.timerState) timerState = res.timerState;
    } else if (timerState.status === 'paused') {
      const res = await sendBackgroundMessage({ type: 'RESUME_TIMER' });
      if (res.ok && res.timerState) timerState = res.timerState;
    } else {
      const customVal = Number(customMinInput.value);
      const durationMinutes =
        Number.isFinite(customVal) && customVal >= 1 && customVal <= 1440
          ? customVal
          : selectedPreset;
      const res = await sendBackgroundMessage({
        type: 'START_TIMER',
        durationMinutes,
        topic: topicInput.value.trim(),
      });
      if (res.ok && res.timerState) {
        timerState = res.timerState;
        showToast(`Started ${durationMinutes}m Timebox`);
      } else if (res.error) {
        showToast(res.error);
      }
    }
    render();
  }

  startBtn.addEventListener('click', handleStartPauseResume);
  pillPlayBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    handleStartPauseResume();
  });

  resetBtn.addEventListener('click', async () => {
    const res = await sendBackgroundMessage({ type: 'RESET_TIMER' });
    if (res.ok && res.timerState) {
      timerState = res.timerState;
      lastAutoSendOutcome = null;
      showToast('Timer reset');
    }
    render();
  });

  autoSendToggle?.addEventListener('change', async () => {
    const enabled = Boolean(autoSendToggle.checked);
    settings = { ...settings, autoSendHardStop: enabled };
    const res = await sendBackgroundMessage({
      type: 'UPDATE_SETTINGS',
      settings: { autoSendHardStop: enabled },
    });
    if (res.ok) {
      if (res.settings) settings = res.settings;
      showToast(
        enabled
          ? 'Auto-Send at 100% Hard Stop enabled'
          : 'Auto-Send at 100% Hard Stop disabled',
      );
    } else {
      settings = { ...settings, autoSendHardStop: !enabled };
      autoSendToggle.checked = !enabled;
      showToast(res.error || 'Could not save Auto-Send setting.');
    }
    render();
  });

  reanchorToggle?.addEventListener('change', async () => {
    const enabled = Boolean(reanchorToggle.checked);
    settings = { ...settings, turnHeaderReanchor: enabled };
    const res = await sendBackgroundMessage({
      type: 'UPDATE_SETTINGS',
      settings: { turnHeaderReanchor: enabled },
    });
    if (res.ok) {
      if (res.settings) settings = res.settings;
      showToast(
        enabled ? 'Turn-Header Re-Anchor enabled' : 'Turn-Header Re-Anchor disabled',
      );
    } else {
      settings = { ...settings, turnHeaderReanchor: !enabled };
      reanchorToggle.checked = !enabled;
      showToast(res.error || 'Could not save Re-Anchor setting.');
    }
    render();
  });

  pillExpandBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setExpanded(!isExpanded);
  });

  closeBtn.addEventListener('click', () => setExpanded(false));

  sidePanelBtn?.addEventListener('click', () => {
    sendBackgroundMessage({ type: 'OPEN_SIDE_PANEL' });
  });

  optionsBtn.addEventListener('click', () => {
    sendBackgroundMessage({ type: 'OPEN_OPTIONS' });
  });

  // Optional Turn-Header / Context Re-Anchor on chat submit (Enter or Send click)
  function maybeReanchorComposerDraft() {
    if (settings.turnHeaderReanchor === false) return;
    const composerEl = findComposerElement(detectedClient, document);
    if (!composerEl) return;
    const draft = readComposerText(composerEl);
    const snap = computeTimerSnapshot(timerState, Date.now());
    const result = applyTurnHeaderReanchor({
      text: draft,
      timerState,
      snapshot: snap,
      settings,
      nowMs: Date.now(),
    });
    if (result.modified) {
      insertPromptIntoComposer(detectedClient, result.text, document);
    }
  }

  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Enter' || e.shiftKey || e.isComposing || e.altKey || e.ctrlKey || e.metaKey) {
        return;
      }
      if (settings.turnHeaderReanchor === false) return;
      const composerEl = findComposerElement(detectedClient, document);
      if (!composerEl) return;
      const active = document.activeElement;
      if (active === composerEl || composerEl.contains(active)) {
        maybeReanchorComposerDraft();
      }
    },
    true,
  );

  document.addEventListener(
    'click',
    (e) => {
      if (settings.turnHeaderReanchor === false) return;
      const sendBtn = findSendButton(detectedClient, document);
      if (!sendBtn) return;
      if (e.target === sendBtn || (e.target instanceof Node && sendBtn.contains(e.target))) {
        maybeReanchorComposerDraft();
      }
    },
    true,
  );

  // 1-Click Wrap Up & New Chat
  async function triggerWrapUp({ copyOnly = false } = {}) {
    const snap = computeTimerSnapshot(timerState, Date.now());
    const prompt = buildWrapUpPrompt({
      topic: topicInput.value.trim() || snap.topic,
      durationMinutes: snap.durationMinutes,
      remainingMinutes: Math.round(snap.remainingMs / 60000),
      nextDurationMinutes: selectedPreset,
    });

    if (copyOnly) {
      const copied = await copyToClipboard(prompt);
      showToast(copied ? 'Copied Wrap-Up prompt to clipboard!' : 'Could not copy prompt.');
      return;
    }

    const result = insertPromptIntoComposer(detectedClient, prompt, document);
    if (result.inserted) {
      showToast(`Inserted Wrap-Up prompt into ${getClientDisplayName(detectedClient)}!`);
    } else {
      const copied = await copyToClipboard(prompt);
      showToast(
        copied
          ? 'Copied Wrap-Up prompt — paste into chat!'
          : 'Could not detect composer; please copy manually.',
      );
    }
  }

  wrapUpBtn.addEventListener('click', () => triggerWrapUp());
  hardStopWrapUpBtn.addEventListener('click', () => triggerWrapUp());
  hardStopCopyBtn.addEventListener('click', () => triggerWrapUp({ copyOnly: true }));

  hardStopDismissBtn.addEventListener('click', () => {
    dismissedHardStopKey =
      getTimerSessionKey(timerState) || `${timerState.startedAtMs || 'idle'}_${timerState.durationMinutes}`;
    hardStopBannerEl.hidden = true;
  });

  // Sprint Recap Card Modal
  function getRecapInput() {
    const snap = computeTimerSnapshot(timerState, Date.now());
    return {
      title: recapTitleInput.value.trim() || topicInput.value.trim() || snap.topic || 'Deep Work Sprint',
      durationMinutes: Number(recapDurationInput.value) || snap.durationMinutes || selectedPreset || 25,
      client: detectedClient,
      milestones: recapMilestonesInput.value,
      percentElapsed: snap.status === 'idle' ? 100 : snap.percentElapsed,
    };
  }

  function updateRecapPreview() {
    renderRecapToCanvas(recapCanvasEl, getRecapInput());
  }

  function openRecapModal() {
    const snap = computeTimerSnapshot(timerState, Date.now());
    const topic = topicInput.value.trim() || snap.topic || 'Deep Work Sprint';
    recapTitleInput.value = topic;
    recapDurationInput.value = String(snap.durationMinutes || selectedPreset || 25);
    if (!recapMilestonesInput.value.trim()) {
      recapMilestonesInput.value = [
        `Locked goal & roadmap for ${topic}`,
        'Completed focused interactive sprint chunks without drift',
        'Stopped cleanly at 00:00 with a Continue-in-New-Chat handoff',
      ].join('\n');
    }
    isRecapModalOpen = true;
    recapBackdropEl.hidden = false;
    hardStopBannerEl.hidden = true;
    updateRecapPreview();
  }

  function closeRecapModal() {
    isRecapModalOpen = false;
    recapBackdropEl.hidden = true;
    render();
  }

  panelRecapBtn.addEventListener('click', openRecapModal);
  hardStopRecapBtn.addEventListener('click', openRecapModal);
  recapCloseBtn.addEventListener('click', closeRecapModal);
  recapBackdropEl.addEventListener('click', (e) => {
    if (e.target === recapBackdropEl) closeRecapModal();
  });
  recapTitleInput.addEventListener('input', updateRecapPreview);
  recapDurationInput.addEventListener('input', updateRecapPreview);
  recapMilestonesInput.addEventListener('input', updateRecapPreview);

  function triggerDownload(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  recapDownloadPngBtn.addEventListener('click', () => {
    const data = renderRecapToCanvas(recapCanvasEl, getRecapInput());
    const slug = data.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sprint';
    triggerDownload(recapCanvasEl.toDataURL('image/png'), `timebox-recap-${slug}.png`);
    showToast('Downloaded Sprint Recap Card (PNG)!');
  });

  recapDownloadSvgBtn.addEventListener('click', () => {
    const input = getRecapInput();
    const svg = buildRecapSvg(input);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const slug = input.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sprint';
    triggerDownload(url, `timebox-recap-${slug}.svg`);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast('Downloaded Sprint Recap Card (SVG)!');
  });

  recapCopyImgBtn.addEventListener('click', async () => {
    renderRecapToCanvas(recapCanvasEl, getRecapInput());
    try {
      if (navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
        const blob = await new Promise((resolve) => recapCanvasEl.toBlob(resolve, 'image/png'));
        if (blob) {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          showToast('Copied Recap Card PNG to clipboard!');
          return;
        }
      }
    } catch {
      // fall back to text summary
    }
    const copied = await copyToClipboard(buildLinkedInPostText(getRecapInput()));
    showToast(copied ? 'Copied sprint recap text to clipboard!' : 'Could not copy image.');
  });

  recapShareXBtn.addEventListener('click', () => {
    const url = buildShareOnXUrl(getRecapInput());
    window.open(url, '_blank', 'noopener,noreferrer');
  });

  recapCopyLiBtn.addEventListener('click', async () => {
    const copied = await copyToClipboard(buildLinkedInPostText(getRecapInput()));
    showToast(copied ? 'Copied LinkedIn recap post!' : 'Could not copy LinkedIn text.');
  });

  // Remind Me Later drawer
  checkinToggleBtn.addEventListener('click', () => {
    showCheckinForm = !showCheckinForm;
    checkinBodyEl.hidden = !showCheckinForm;
    checkinChevronEl.textContent = showCheckinForm ? '▾' : '▸';
    checkinToggleBtn.setAttribute('aria-expanded', String(showCheckinForm));
  });

  delayBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedCheckinDelay = Number(btn.dataset.delay) || 30;
      delayBtns.forEach((b) => b.classList.toggle('is-selected', b === btn));
    });
  });

  checkinSubmitBtn.addEventListener('click', async () => {
    const msg =
      checkinMsgInput.value.trim() ||
      (topicInput.value.trim()
        ? `Resume "${topicInput.value.trim()}"`
        : 'Continue my Timebox session');
    const aiClient = checkinClientSelect.value || detectedClient;

    const res = await sendBackgroundMessage({
      type: 'SCHEDULE_CHECKIN',
      message: msg,
      topic: topicInput.value.trim() || timerState.topic,
      delayMinutes: selectedCheckinDelay,
      aiClient,
    });

    if (res.ok) {
      checkinMsgInput.value = '';
      const via = res.serverScheduled ? ' (Chrome + Worker)' : ' (Chrome notification)';
      showToast(`Check-in set for ${selectedCheckinDelay}m${via}`);
    } else {
      showToast(res.error || 'Could not schedule check-in.');
    }
  });

  // Dragging logic with viewport clamping and persisted position
  let dragState = null;

  function applyPosition(left, top) {
    const rect = host.getBoundingClientRect();
    const maxLeft = Math.max(8, window.innerWidth - Math.max(rect.width, 180) - 8);
    const maxTop = Math.max(8, window.innerHeight - Math.max(rect.height, 44) - 8);
    const clampedLeft = Math.min(Math.max(8, left), maxLeft);
    const clampedTop = Math.min(Math.max(8, top), maxTop);
    host.style.left = `${clampedLeft}px`;
    host.style.top = `${clampedTop}px`;
    host.style.right = 'auto';
    host.style.bottom = 'auto';
    return { left: clampedLeft, top: clampedTop };
  }

  pillEl.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    const rect = host.getBoundingClientRect();
    dragState = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originLeft: rect.left,
      originTop: rect.top,
      moved: false,
    };
    pillEl.setPointerCapture(e.pointerId);
  });

  pillEl.addEventListener('pointermove', (e) => {
    if (!dragState) return;
    const dx = e.clientX - dragState.startX;
    const dy = e.clientY - dragState.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragState.moved = true;
    }
    if (dragState.moved) {
      applyPosition(dragState.originLeft + dx, dragState.originTop + dy);
    }
  });

  pillEl.addEventListener('pointerup', (e) => {
    if (!dragState) return;
    const wasMoved = dragState.moved;
    try {
      pillEl.releasePointerCapture(dragState.pointerId);
    } catch {
      // ignore
    }
    if (wasMoved) {
      const rect = host.getBoundingClientRect();
      if (isExtensionEnv && chrome.storage?.local) {
        chrome.storage.local.set({
          [STORAGE_KEYS.PILL_POSITION]: { left: rect.left, top: rect.top },
        });
      }
    } else {
      setExpanded(!isExpanded);
    }
    dragState = null;
  });

  // Load saved state & subscribe to cross-tab updates
  if (isExtensionEnv) {
    const init = await sendBackgroundMessage({ type: 'GET_STATE' });
    if (init.ok) {
      if (init.settings) {
        settings = init.settings;
        selectedPreset = settings.defaultDuration || 25;
      }
      if (init.timerState) {
        timerState = init.timerState;
        if (timerState.topic) topicInput.value = timerState.topic;
      }
    }

    chrome.storage.local.get(STORAGE_KEYS.PILL_POSITION, (data) => {
      const pos = data?.[STORAGE_KEYS.PILL_POSITION];
      if (pos && typeof pos.left === 'number' && typeof pos.top === 'number') {
        applyPosition(pos.left, pos.top);
      }
    });

    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === 'local' && changes[STORAGE_KEYS.TIMER_STATE]?.newValue) {
        timerState = changes[STORAGE_KEYS.TIMER_STATE].newValue;
        render();
      }
      if ((areaName === 'sync' || areaName === 'local') && changes[STORAGE_KEYS.SETTINGS]?.newValue) {
        settings = { ...settings, ...changes[STORAGE_KEYS.SETTINGS].newValue };
        render();
      }
    });

    chrome.runtime.onMessage?.addListener((msg, _sender, sendResponse) => {
      if (msg?.type === 'TIMEBOX_STATE_UPDATED') {
        if (msg.timerState) timerState = msg.timerState;
        if (msg.settings) settings = { ...settings, ...msg.settings };
        render();
        return;
      }
      if (msg?.type === 'TIMEBOX_INJECT_PROMPT' && typeof msg.prompt === 'string') {
        const res = insertPromptIntoComposer(detectedClient, msg.prompt, document);
        if (res.inserted) {
          showToast(`Inserted handoff prompt into ${getClientDisplayName(detectedClient)}!`);
        }
        sendResponse({ inserted: res.inserted, client: detectedClient });
      }
    });
  }

  pillEl.addEventListener('keydown', (e) => {
    if (e.target !== pillEl) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setExpanded(!isExpanded);
    }
  });

  window.addEventListener('resize', () => {
    if (host.style.left && host.style.top) {
      const rect = host.getBoundingClientRect();
      applyPosition(rect.left, rect.top);
    }
  });

  // Expose lightweight debug hook for local headless screenshot verification
  window.__TIMEBOX_PILL_API__ = {
    setExpanded,
    openRecapModal,
    closeRecapModal,
    setState(next) {
      timerState = next;
      dismissedHardStopKey = null;
      lastAutoSendOutcome = null;
      if (next.topic) topicInput.value = next.topic;
      render();
    },
    setSettings(next) {
      settings = { ...settings, ...(next || {}) };
      render();
    },
    setShowCheckin(flag) {
      showCheckinForm = Boolean(flag);
      checkinBodyEl.hidden = !showCheckinForm;
      checkinChevronEl.textContent = showCheckinForm ? '▾' : '▸';
      render();
    },
  };

  render();
  window.setInterval(render, 1000);
})();
