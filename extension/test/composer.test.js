import { describe, expect, it, vi } from 'vitest';
import {
  findSendButton,
  insertPromptIntoComposer,
  isAiStreaming,
  submitComposerPrompt,
} from '../src/core/composer.js';

function createMockDoc(selectorMap) {
  return {
    querySelector(selector) {
      return selectorMap[selector] || null;
    },
    createElement(tag) {
      const node = {
        tagName: tag.toUpperCase(),
        textContent: '',
        children: [],
        appendChild(child) {
          this.children.push(child);
          return child;
        },
      };
      return node;
    },
  };
}

describe('composer prompt insertion', () => {
  it('inserts into ChatGPT textarea composer', () => {
    const dispatchEvent = vi.fn();
    const focus = vi.fn();
    const textarea = { tagName: 'TEXTAREA', value: '', focus, dispatchEvent };
    const doc = createMockDoc({ '#prompt-textarea': textarea });

    const res = insertPromptIntoComposer('chatgpt', 'Wrap up now', doc);
    expect(res).toEqual({ inserted: true, method: 'textarea' });
    expect(textarea.value).toBe('Wrap up now');
    expect(focus).toHaveBeenCalled();
    expect(dispatchEvent).toHaveBeenCalled();
  });

  it('inserts multi-line prompt into Claude ProseMirror contenteditable composer', () => {
    const children = [];
    const el = {
      tagName: 'DIV',
      innerHTML: 'old',
      focus: vi.fn(),
      dispatchEvent: vi.fn(),
      appendChild(node) {
        children.push(node);
      },
    };
    const doc = createMockDoc({ 'div.ProseMirror[contenteditable="true"]': el });

    const res = insertPromptIntoComposer('claude', 'Line 1\n\nLine 3', doc);
    expect(res).toEqual({ inserted: true, method: 'contenteditable' });
    expect(el.innerHTML).toBe('');
    expect(children).toHaveLength(3);
    expect(children[0].textContent).toBe('Line 1');
    expect(children[1].children[0].tagName).toBe('BR');
    expect(children[2].textContent).toBe('Line 3');
  });

  it('returns inserted: false when composer is not present so caller falls back to clipboard', () => {
    const doc = createMockDoc({});
    const res = insertPromptIntoComposer('gemini', 'Wrap up', doc);
    expect(res).toEqual({ inserted: false, reason: 'composer_not_found' });
  });

  it('skips hidden or disabled composers and selects the visible active composer', () => {
    const hiddenEl = {
      tagName: 'DIV',
      hidden: true,
      focus: vi.fn(),
      dispatchEvent: vi.fn(),
    };
    const visibleEl = {
      tagName: 'DIV',
      innerHTML: '',
      focus: vi.fn(),
      dispatchEvent: vi.fn(),
      appendChild: vi.fn(),
      getBoundingClientRect: () => ({ width: 520, height: 48 }),
    };
    const doc = {
      querySelectorAll(selector) {
        if (selector === 'rich-textarea .ql-editor[contenteditable="true"]') {
          return [hiddenEl, visibleEl];
        }
        return [];
      },
      createElement(tag) {
        return { tagName: tag.toUpperCase(), textContent: '', appendChild: vi.fn() };
      },
    };

    const res = insertPromptIntoComposer('gemini', 'Hard stop recap', doc);
    expect(res).toEqual({ inserted: true, method: 'contenteditable' });
    expect(hiddenEl.focus).not.toHaveBeenCalled();
    expect(visibleEl.focus).toHaveBeenCalled();
  });
});

describe('composer auto-submit & streaming detection', () => {
  it('injects and clicks Send across ChatGPT, Claude, and Gemini selectors', async () => {
    const cases = [
      {
        client: 'chatgpt',
        composerSelector: '#prompt-textarea',
        sendSelector: 'button[data-testid="send-button"]',
      },
      {
        client: 'claude',
        composerSelector: 'div.ProseMirror[contenteditable="true"]',
        sendSelector: 'button[aria-label="Send Message"]',
      },
      {
        client: 'gemini',
        composerSelector: 'rich-textarea .ql-editor[contenteditable="true"]',
        sendSelector: 'button.send-button',
      },
    ];

    for (const tc of cases) {
      const click = vi.fn();
      const composer = {
        tagName: tc.client === 'chatgpt' ? 'TEXTAREA' : 'DIV',
        value: '',
        innerHTML: '',
        focus: vi.fn(),
        dispatchEvent: vi.fn(),
        appendChild: vi.fn(),
      };
      const sendBtn = { tagName: 'BUTTON', disabled: false, click };
      const doc = createMockDoc({
        [tc.composerSelector]: composer,
        [tc.sendSelector]: sendBtn,
      });

      const res = await submitComposerPrompt(tc.client, 'Hard stop message', doc, {
        submitDelayMs: 0,
      });
      expect(res.sent).toBe(true);
      expect(res.inserted).toBe(true);
      expect(click).toHaveBeenCalledTimes(1);
    }
  });

  it('waits briefly for Send button to enable after input event', async () => {
    const click = vi.fn();
    const sendBtn = { tagName: 'BUTTON', disabled: true, click };
    const composer = {
      tagName: 'TEXTAREA',
      value: '',
      focus: vi.fn(),
      dispatchEvent: vi.fn(),
    };
    const doc = createMockDoc({
      '#prompt-textarea': composer,
      'button[data-testid="send-button"]': sendBtn,
    });

    const wait = vi.fn(async () => {
      sendBtn.disabled = false;
    });

    const res = await submitComposerPrompt('chatgpt', 'Hard stop message', doc, {
      submitDelayMs: 50,
      wait,
    });
    expect(wait).toHaveBeenCalledWith(50);
    expect(res).toEqual({ sent: true, inserted: true, method: 'textarea' });
    expect(click).toHaveBeenCalledTimes(1);
  });

  it('detects active AI streaming and does not touch composer or send', async () => {
    const focus = vi.fn();
    const click = vi.fn();
    const composer = { tagName: 'TEXTAREA', value: 'draft', focus, dispatchEvent: vi.fn() };
    const stopBtn = { tagName: 'BUTTON', disabled: false, hidden: false };
    const sendBtn = { tagName: 'BUTTON', disabled: false, click };
    const doc = createMockDoc({
      '#prompt-textarea': composer,
      'button[data-testid="stop-button"]': stopBtn,
      'button[data-testid="send-button"]': sendBtn,
    });

    expect(isAiStreaming('chatgpt', doc)).toBe(true);
    const res = await submitComposerPrompt('chatgpt', 'Hard stop message', doc, {
      submitDelayMs: 0,
    });
    expect(res).toEqual({ sent: false, inserted: false, reason: 'ai_streaming' });
    expect(composer.value).toBe('draft');
    expect(focus).not.toHaveBeenCalled();
    expect(click).not.toHaveBeenCalled();
  });

  it('gracefully falls back when send button is missing or disabled', async () => {
    const composer = {
      tagName: 'TEXTAREA',
      value: '',
      focus: vi.fn(),
      dispatchEvent: vi.fn(),
    };
    const disabledSend = { tagName: 'BUTTON', disabled: true, click: vi.fn() };
    const doc = createMockDoc({
      '#prompt-textarea': composer,
      'button[data-testid="send-button"]': disabledSend,
    });

    expect(findSendButton('chatgpt', doc)).toBeNull();
    const res = await submitComposerPrompt('chatgpt', 'Hard stop message', doc, {
      submitDelayMs: 0,
    });
    expect(res).toEqual({
      sent: false,
      inserted: true,
      method: 'textarea',
      reason: 'send_button_unavailable',
    });
    expect(composer.value).toBe('Hard stop message');
    expect(disabledSend.click).not.toHaveBeenCalled();
  });

  it('gracefully handles send button click errors without throwing', async () => {
    const composer = {
      tagName: 'TEXTAREA',
      value: '',
      focus: vi.fn(),
      dispatchEvent: vi.fn(),
    };
    const throwingSend = {
      tagName: 'BUTTON',
      disabled: false,
      click() {
        throw new Error('click blocked');
      },
    };
    const doc = createMockDoc({
      '#prompt-textarea': composer,
      'button[data-testid="send-button"]': throwingSend,
    });

    const res = await submitComposerPrompt('chatgpt', 'Hard stop message', doc, {
      submitDelayMs: 0,
    });
    expect(res).toEqual({
      sent: false,
      inserted: true,
      method: 'textarea',
      reason: 'click blocked',
    });
  });
});
