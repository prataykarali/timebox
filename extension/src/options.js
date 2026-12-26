import { loadSettings, sanitizeWorkerUrl, saveSettings } from './core/storage.js';

const form = document.getElementById('settings-form');
const defaultDurationInput = document.getElementById('default-duration');
const defaultClientSelect = document.getElementById('default-client');
const notifyHardStopCheckbox = document.getElementById('notify-hardstop');
const autoSendHardStopCheckbox = document.getElementById('auto-send-hardstop');
const turnHeaderReanchorCheckbox = document.getElementById('turn-header-reanchor');
const showFloatingPillCheckbox = document.getElementById('show-floating-pill');
const workerUrlInput = document.getElementById('worker-url');
const apiKeyInput = document.getElementById('api-key');
const testBtn = document.getElementById('test-btn');
const statusEl = document.getElementById('status');

const isExtension = typeof chrome !== 'undefined' && Boolean(chrome.storage);

function getSettingsStorage() {
  return chrome.storage.sync || chrome.storage.local;
}

function setStatus(message, variant = 'info') {
  statusEl.textContent = message;
  statusEl.className = `status${variant === 'error' ? ' is-error' : variant === 'success' ? ' is-success' : ''}`;
}

async function load() {
  if (!isExtension) return;
  const settings = await loadSettings(getSettingsStorage());
  defaultDurationInput.value = String(settings.defaultDuration);
  defaultClientSelect.value = settings.defaultClient;
  notifyHardStopCheckbox.checked = settings.notifyOnHardStop;
  if (autoSendHardStopCheckbox) {
    autoSendHardStopCheckbox.checked = settings.autoSendHardStop !== false;
  }
  if (turnHeaderReanchorCheckbox) {
    turnHeaderReanchorCheckbox.checked = settings.turnHeaderReanchor !== false;
  }
  if (showFloatingPillCheckbox) {
    showFloatingPillCheckbox.checked = settings.showFloatingPill !== false;
  }
  workerUrlInput.value = settings.workerUrl;
  apiKeyInput.value = settings.apiKey;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const cleanUrl = sanitizeWorkerUrl(workerUrlInput.value);
    if (isExtension) {
      await saveSettings(getSettingsStorage(), {
        defaultDuration: Number(defaultDurationInput.value),
        defaultClient: defaultClientSelect.value,
        notifyOnHardStop: notifyHardStopCheckbox.checked,
        autoSendHardStop: autoSendHardStopCheckbox ? autoSendHardStopCheckbox.checked : true,
        turnHeaderReanchor: turnHeaderReanchorCheckbox ? turnHeaderReanchorCheckbox.checked : true,
        showFloatingPill: showFloatingPillCheckbox ? showFloatingPillCheckbox.checked : true,
        workerUrl: cleanUrl,
        apiKey: apiKeyInput.value.trim(),
      });
    }
    workerUrlInput.value = cleanUrl;
    setStatus('Settings saved.', 'success');
  } catch (err) {
    setStatus(err instanceof Error ? err.message : 'Failed to save settings.', 'error');
  }
});

testBtn.addEventListener('click', async () => {
  try {
    const cleanUrl = sanitizeWorkerUrl(workerUrlInput.value);
    if (!cleanUrl) {
      setStatus('Enter your Timebox Cloudflare Worker URL first.', 'error');
      return;
    }
    setStatus('Testing Worker /health endpoint...');
    if (!isExtension) {
      setStatus('Preview mode: enter a live Worker URL inside Chrome to test.', 'info');
      return;
    }
    chrome.runtime.sendMessage(
      {
        type: 'TEST_WORKER',
        workerUrl: cleanUrl,
        apiKey: apiKeyInput.value.trim(),
      },
      (res) => {
        if (chrome.runtime.lastError) {
          setStatus(chrome.runtime.lastError.message, 'error');
          return;
        }
        if (res?.ok) {
          setStatus(`Connected to ${res.result?.service || 'timebox-server'}!`, 'success');
        } else {
          setStatus(res?.error || 'Could not reach Worker.', 'error');
        }
      },
    );
  } catch (err) {
    setStatus(err instanceof Error ? err.message : 'Invalid Worker URL.', 'error');
  }
});

load();
