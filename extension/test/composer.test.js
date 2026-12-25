import { describe, expect, it, vi } from 'vitest';
import { insertPromptIntoComposer } from '../src/core/composer.js';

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
});
