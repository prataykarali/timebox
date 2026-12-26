/**
 * Composer detection and prompt injection for ChatGPT, Claude, and Gemini.
 * Safely handles both contenteditable editors (ProseMirror / Quill / ChatGPT) and <textarea>.
 */

const CLIENT_SELECTORS = Object.freeze({
  chatgpt: [
    '#prompt-textarea',
    'div.ProseMirror#prompt-textarea',
    'div[contenteditable="true"][id="prompt-textarea"]',
    'div[contenteditable="true"][data-testid="prompt-textarea"]',
    'form div[contenteditable="true"][role="textbox"]',
    'form div[contenteditable="true"]',
    'form textarea',
  ],
  claude: [
    'div.ProseMirror[contenteditable="true"]',
    '[data-testid="chat-input"][contenteditable="true"]',
    'fieldset div[contenteditable="true"]',
    'div[contenteditable="true"][role="textbox"]',
    'div[contenteditable="true"][data-placeholder]',
    'div[contenteditable="true"]',
  ],
  gemini: [
    'rich-textarea .ql-editor[contenteditable="true"]',
    '.ql-editor[contenteditable="true"]',
    'rich-textarea div[contenteditable="true"]',
    'div[contenteditable="true"][role="textbox"][aria-label]',
    'div[contenteditable="true"][role="textbox"]',
    'textarea',
  ],
  default: [
    '#prompt-textarea',
    'div.ProseMirror[contenteditable="true"]',
    '.ql-editor[contenteditable="true"]',
    'div[contenteditable="true"][role="textbox"]',
    'textarea',
  ],
});

const SEND_BUTTON_SELECTORS = Object.freeze({
  chatgpt: [
    'button[data-testid="send-button"]',
    'button#composer-submit-button',
    'button[aria-label="Send prompt"]',
    'button[aria-label="Send message"]',
    'form button[type="submit"]',
  ],
  claude: [
    'button[aria-label="Send Message"]',
    'button[aria-label="Send message"]',
    'button[data-testid="send-button"]',
    'fieldset button[type="submit"]',
    'form button[type="submit"]',
  ],
  gemini: [
    'button.send-button',
    'button[aria-label="Send message"]',
    'button[aria-label="Submit"]',
    'button[data-testid="send-button"]',
    'form button[type="submit"]',
  ],
  default: [
    'button[data-testid="send-button"]',
    'button[aria-label="Send prompt"]',
    'button[aria-label="Send message"]',
    'button[aria-label="Send Message"]',
    'button.send-button',
    'form button[type="submit"]',
  ],
});

const STOP_BUTTON_SELECTORS = Object.freeze({
  chatgpt: [
    'button[data-testid="stop-button"]',
    'button[aria-label="Stop streaming"]',
    'button[aria-label="Stop generating"]',
    'button[aria-label="Stop response"]',
  ],
  claude: [
    'button[aria-label="Stop response"]',
    'button[aria-label="Stop Response"]',
    'button[aria-label="Stop generating"]',
    'button[data-testid="stop-button"]',
  ],
  gemini: [
    'button[aria-label="Stop response"]',
    'button[aria-label="Stop generating"]',
    'button.stop-button',
    'button[data-testid="stop-button"]',
  ],
  default: [
    'button[data-testid="stop-button"]',
    'button[aria-label="Stop streaming"]',
    'button[aria-label="Stop response"]',
    'button[aria-label="Stop generating"]',
    'button.stop-button',
  ],
});

function isVisibleControl(el) {
  if (!el) return false;
  if (el.hidden === true) return false;
  if (typeof el.getBoundingClientRect === 'function') {
    const rect = el.getBoundingClientRect();
    if (rect && rect.width === 0 && rect.height === 0) {
      return false;
    }
  }
  return true;
}

function isUsableComposer(el) {
  if (!isVisibleControl(el)) return false;
  if (el.disabled === true) return false;
  if (typeof el.getAttribute === 'function' && el.getAttribute('aria-disabled') === 'true') {
    return false;
  }
  return true;
}

function queryFirstMatching(doc, selectors, predicate) {
  if (!doc || !Array.isArray(selectors)) return null;
  for (const selector of selectors) {
    if (typeof doc.querySelectorAll === 'function') {
      const matches = doc.querySelectorAll(selector);
      for (const el of matches) {
        if (predicate(el)) {
          return el;
        }
      }
    } else if (typeof doc.querySelector === 'function') {
      const el = doc.querySelector(selector);
      if (predicate(el)) {
        return el;
      }
    }
  }
  return null;
}

/**
 * Finds the active prompt composer element for the given AI client.
 * @param {'chatgpt'|'claude'|'gemini'|null} client
 * @param {Document} [doc=document]
 * @returns {HTMLElement|null}
 */
export function findComposerElement(client, doc = globalThis.document) {
  const selectors = CLIENT_SELECTORS[client] || CLIENT_SELECTORS.default;
  return queryFirstMatching(doc, selectors, isUsableComposer);
}

/**
 * Returns true if the host AI client appears to be actively streaming a response
 * (e.g. a visible Stop / Stop streaming / Stop response button is rendered).
 *
 * @param {'chatgpt'|'claude'|'gemini'|null} client
 * @param {Document} [doc=document]
 * @returns {boolean}
 */
export function isAiStreaming(client, doc = globalThis.document) {
  const selectors = STOP_BUTTON_SELECTORS[client] || STOP_BUTTON_SELECTORS.default;
  const stopBtn = queryFirstMatching(doc, selectors, isUsableComposer);
  return Boolean(stopBtn);
}

/**
 * Finds the active, enabled Send/Submit button for the given AI client.
 *
 * @param {'chatgpt'|'claude'|'gemini'|null} client
 * @param {Document} [doc=document]
 * @returns {HTMLElement|null}
 */
export function findSendButton(client, doc = globalThis.document) {
  const selectors = SEND_BUTTON_SELECTORS[client] || SEND_BUTTON_SELECTORS.default;
  return queryFirstMatching(doc, selectors, isUsableComposer);
}

function defaultWait(ms) {
  if (!ms || ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Injects `text` into the composer and clicks the host Send/Submit button.
 * Safely aborts without modifying the composer if the AI is mid-stream, and
 * degrades cleanly without throwing if the composer or send button is unavailable.
 *
 * @param {'chatgpt'|'claude'|'gemini'|null} client
 * @param {string} text
 * @param {Document} [doc=document]
 * @param {{ submitDelayMs?: number, wait?: (ms: number) => Promise<void> }} [options]
 * @returns {Promise<{ sent: boolean, inserted: boolean, method?: string, reason?: string }>}
 */
export async function submitComposerPrompt(
  client,
  text,
  doc = globalThis.document,
  options = {},
) {
  const submitDelayMs =
    typeof options.submitDelayMs === 'number' && options.submitDelayMs >= 0
      ? options.submitDelayMs
      : 80;
  const wait = typeof options.wait === 'function' ? options.wait : defaultWait;

  if (isAiStreaming(client, doc)) {
    return { sent: false, inserted: false, reason: 'ai_streaming' };
  }

  const insertResult = insertPromptIntoComposer(client, text, doc);
  if (!insertResult.inserted) {
    return { sent: false, inserted: false, reason: insertResult.reason };
  }

  // Allow host SPA frameworks (React / ProseMirror / Quill) a brief tick to enable Send.
  let sendBtn = findSendButton(client, doc);
  if (!sendBtn && submitDelayMs > 0) {
    await wait(submitDelayMs);
    if (isAiStreaming(client, doc)) {
      return { sent: false, inserted: true, method: insertResult.method, reason: 'ai_streaming' };
    }
    sendBtn = findSendButton(client, doc);
  }

  if (!sendBtn || typeof sendBtn.click !== 'function') {
    return {
      sent: false,
      inserted: true,
      method: insertResult.method,
      reason: 'send_button_unavailable',
    };
  }

  try {
    sendBtn.click();
    return { sent: true, inserted: true, method: insertResult.method };
  } catch (err) {
    return {
      sent: false,
      inserted: true,
      method: insertResult.method,
      reason: err instanceof Error ? err.message : 'submit_failed',
    };
  }
}

/**
 * Reads the current plain-text content from a textarea or contenteditable composer.
 * @param {HTMLElement|null} el
 * @returns {string}
 */
export function readComposerText(el) {
  if (!el) return '';
  const tagName = String(el.tagName || '').toUpperCase();
  if (tagName === 'TEXTAREA' || tagName === 'INPUT') {
    return String(el.value || '');
  }
  if (typeof el.innerText === 'string') {
    return el.innerText;
  }
  return String(el.textContent || '');
}

/**
 * Inserts `text` into the detected ChatGPT, Claude, or Gemini composer.
 * Returns `{ inserted: true, method }` on success, or `{ inserted: false, reason }` if
 * no composer was found so callers can fall back to clipboard copy + toast.
 *
 * @param {'chatgpt'|'claude'|'gemini'|null} client
 * @param {string} text
 * @param {Document} [doc=document]
 */
export function insertPromptIntoComposer(client, text, doc = globalThis.document) {
  const promptText = String(text || '');
  if (!promptText.trim()) {
    return { inserted: false, reason: 'empty_prompt' };
  }

  const el = findComposerElement(client, doc);
  if (!el) {
    return { inserted: false, reason: 'composer_not_found' };
  }

  try {
    if (typeof el.focus === 'function') {
      el.focus();
    }

    const tagName = String(el.tagName || '').toUpperCase();
    if (tagName === 'TEXTAREA' || tagName === 'INPUT') {
      const proto =
        tagName === 'TEXTAREA'
          ? globalThis.HTMLTextAreaElement?.prototype
          : globalThis.HTMLInputElement?.prototype;
      const nativeSetter = proto
        ? Object.getOwnPropertyDescriptor(proto, 'value')?.set
        : null;
      if (nativeSetter && el instanceof (tagName === 'TEXTAREA' ? globalThis.HTMLTextAreaElement : globalThis.HTMLInputElement)) {
        nativeSetter.call(el, promptText);
      } else {
        el.value = promptText;
      }
      dispatchInputEvent(el, promptText);
      return { inserted: true, method: 'textarea' };
    }

    // Contenteditable composer (ChatGPT ProseMirror, Claude ProseMirror, Gemini Quill)
    const paragraphs = promptText.split('\n');
    if (typeof doc.createElement === 'function') {
      el.innerHTML = '';
      for (const line of paragraphs) {
        const p = doc.createElement('p');
        if (line.length > 0) {
          p.textContent = line;
        } else {
          p.appendChild(doc.createElement('br'));
        }
        el.appendChild(p);
      }
    } else {
      el.textContent = promptText;
    }

    dispatchInputEvent(el, promptText);
    return { inserted: true, method: 'contenteditable' };
  } catch (err) {
    return {
      inserted: false,
      reason: err instanceof Error ? err.message : 'insertion_failed',
    };
  }
}

function dispatchInputEvent(el, data = '') {
  if (typeof el.dispatchEvent !== 'function') return;
  try {
    const EventCtor = globalThis.InputEvent || globalThis.Event;
    if (EventCtor) {
      el.dispatchEvent(
        new EventCtor('input', {
          bubbles: true,
          cancelable: true,
          inputType: 'insertText',
          data,
        }),
      );
    }
    if (globalThis.Event) {
      el.dispatchEvent(new globalThis.Event('change', { bubbles: true }));
    }
  } catch {
    // Non-fatal in minimal DOM environments
  }
}
