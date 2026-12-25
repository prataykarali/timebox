/**
 * Composer detection and prompt injection for ChatGPT, Claude, and Gemini.
 * Safely handles both contenteditable editors (ProseMirror / Quill / ChatGPT) and <textarea>.
 */

const CLIENT_SELECTORS = Object.freeze({
  chatgpt: [
    '#prompt-textarea',
    'div[contenteditable="true"][id="prompt-textarea"]',
    'form div[contenteditable="true"]',
    'form textarea',
  ],
  claude: [
    'div.ProseMirror[contenteditable="true"]',
    'fieldset div[contenteditable="true"]',
    'div[contenteditable="true"][data-placeholder]',
    'div[contenteditable="true"]',
  ],
  gemini: [
    'rich-textarea .ql-editor[contenteditable="true"]',
    '.ql-editor[contenteditable="true"]',
    'rich-textarea div[contenteditable="true"]',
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

/**
 * Finds the active prompt composer element for the given AI client.
 * @param {'chatgpt'|'claude'|'gemini'|null} client
 * @param {Document} [doc=document]
 * @returns {HTMLElement|null}
 */
export function findComposerElement(client, doc = globalThis.document) {
  if (!doc || typeof doc.querySelector !== 'function') return null;
  const selectors = CLIENT_SELECTORS[client] || CLIENT_SELECTORS.default;
  for (const selector of selectors) {
    const el = doc.querySelector(selector);
    if (el) {
      return el;
    }
  }
  return null;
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
      el.value = promptText;
      dispatchInputEvent(el);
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

    dispatchInputEvent(el);
    return { inserted: true, method: 'contenteditable' };
  } catch (err) {
    return {
      inserted: false,
      reason: err instanceof Error ? err.message : 'insertion_failed',
    };
  }
}

function dispatchInputEvent(el) {
  if (typeof el.dispatchEvent !== 'function') return;
  try {
    const EventCtor = globalThis.InputEvent || globalThis.Event;
    if (EventCtor) {
      el.dispatchEvent(new EventCtor('input', { bubbles: true }));
    }
    if (globalThis.Event) {
      el.dispatchEvent(new globalThis.Event('change', { bubbles: true }));
    }
  } catch {
    // Non-fatal in minimal DOM environments
  }
}
