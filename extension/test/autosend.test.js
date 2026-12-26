import { describe, expect, it, vi } from 'vitest';
import { createHardStopAutoSender } from '../src/core/autosend.js';
import { detectClientFromUrl } from '../src/core/deeplink.js';
import { DEFAULT_SETTINGS } from '../src/core/storage.js';
import { computeTimerSnapshot, createTimerState } from '../src/core/timer.js';

function createMockDoc(selectorMap) {
  return {
    querySelector(selector) {
      return selectorMap[selector] || null;
    },
    createElement(tag) {
      return {
        tagName: tag.toUpperCase(),
        textContent: '',
        children: [],
        appendChild(child) {
          this.children.push(child);
          return child;
        },
      };
    },
  };
}

describe('Hard Stop Auto-Send coordinator', () => {
  it('defaults autoSendHardStop to true in DEFAULT_SETTINGS', () => {
    expect(DEFAULT_SETTINGS.autoSendHardStop).toBe(true);
  });

  it('auto-injects and submits the hard-stop prompt at 100% Hard Stop across supported hosts', async () => {
    const hostCases = [
      {
        url: 'https://chatgpt.com/c/123',
        composerSelector: '#prompt-textarea',
        sendSelector: 'button[data-testid="send-button"]',
        isTextarea: true,
      },
      {
        url: 'https://chat.openai.com/c/legacy',
        composerSelector: '#prompt-textarea',
        sendSelector: 'button[data-testid="send-button"]',
        isTextarea: true,
      },
      {
        url: 'https://claude.ai/chat/abc',
        composerSelector: 'div.ProseMirror[contenteditable="true"]',
        sendSelector: 'button[aria-label="Send Message"]',
        isTextarea: false,
      },
      {
        url: 'https://gemini.google.com/app',
        composerSelector: 'rich-textarea .ql-editor[contenteditable="true"]',
        sendSelector: 'button.send-button',
        isTextarea: false,
      },
    ];

    for (const host of hostCases) {
      const client = detectClientFromUrl(host.url);
      const startMs = 1_700_000_000_000;
      const timerState = createTimerState({ durationMinutes: 25, nowMs: startMs });
      const snapshot = computeTimerSnapshot(timerState, startMs + 25 * 60 * 1000);

      const children = [];
      const composer = host.isTextarea
        ? { tagName: 'TEXTAREA', value: '', focus: vi.fn(), dispatchEvent: vi.fn() }
        : {
            tagName: 'DIV',
            innerHTML: '',
            focus: vi.fn(),
            dispatchEvent: vi.fn(),
            appendChild: (node) => children.push(node),
          };
      const sendBtn = { tagName: 'BUTTON', disabled: false, click: vi.fn() };
      const doc = createMockDoc({
        [host.composerSelector]: composer,
        [host.sendSelector]: sendBtn,
      });

      const onComplete = vi.fn();
      const autoSender = createHardStopAutoSender({
        submitDelayMs: 0,
        streamingRetryDelayMs: 0,
        onComplete,
      });

      const res = await autoSender.maybeTrigger({
        timerState,
        snapshot,
        settings: { ...DEFAULT_SETTINGS },
        client,
        doc,
      });

      expect(res.status).toBe('sent');
      expect(res.sent).toBe(true);
      expect(res.inserted).toBe(true);
      expect(sendBtn.click).toHaveBeenCalledTimes(1);
      expect(onComplete).toHaveBeenCalledTimes(1);

      const expectedText =
        '[Clock: 25:00/25:00 | 100% — HARD STOP] Time is up! Please stop immediately, give the 3-bullet Done / Open / Next recap, and provide the Continue in New Chat prompt.';
      if (host.isTextarea) {
        expect(composer.value).toBe(expectedText);
      } else {
        expect(children[0].textContent).toBe(expectedText);
      }
    }
  });

  it('skips auto-send when autoSendHardStop is false or timer has not hit 100% Hard Stop', async () => {
    const startMs = 1_700_000_000_000;
    const timerState = createTimerState({ durationMinutes: 25, nowMs: startMs });
    const midSnapshot = computeTimerSnapshot(timerState, startMs + 20 * 60 * 1000);
    const hardStopSnapshot = computeTimerSnapshot(timerState, startMs + 25 * 60 * 1000);
    const submitPrompt = vi.fn();

    const autoSender = createHardStopAutoSender({ submitPrompt, submitDelayMs: 0 });

    const beforeRes = await autoSender.maybeTrigger({
      timerState,
      snapshot: midSnapshot,
      settings: { autoSendHardStop: true },
      client: 'chatgpt',
      doc: createMockDoc({}),
    });
    expect(beforeRes).toEqual({ status: 'skipped', reason: 'not_hard_stop' });

    const disabledRes = await autoSender.maybeTrigger({
      timerState,
      snapshot: hardStopSnapshot,
      settings: { autoSendHardStop: false },
      client: 'chatgpt',
      doc: createMockDoc({}),
    });
    expect(disabledRes).toEqual({ status: 'skipped', reason: 'disabled' });
    expect(submitPrompt).not.toHaveBeenCalled();
  });

  it('prevents duplicate sends for the same session across ticks, re-renders, and reconnects', async () => {
    const startMs = 1_700_000_000_000;
    const timerState = createTimerState({
      durationMinutes: 15,
      nowMs: startMs,
      sessionId: 'sess_1',
    });
    const snapshot = computeTimerSnapshot(timerState, startMs + 15 * 60 * 1000);
    const submitPrompt = vi.fn().mockResolvedValue({ sent: true, inserted: true, method: 'textarea' });

    const autoSender = createHardStopAutoSender({
      submitPrompt,
      checkStreaming: () => false,
      submitDelayMs: 0,
    });

    // Simulate concurrent/repeated ticks on the same session
    const [r1, r2, r3] = await Promise.all([
      autoSender.maybeTrigger({
        timerState,
        snapshot,
        settings: { autoSendHardStop: true },
        client: 'chatgpt',
        doc: createMockDoc({}),
      }),
      autoSender.maybeTrigger({
        timerState,
        snapshot,
        settings: { autoSendHardStop: true },
        client: 'chatgpt',
        doc: createMockDoc({}),
      }),
      autoSender.maybeTrigger({
        timerState,
        snapshot,
        settings: { autoSendHardStop: true },
        client: 'chatgpt',
        doc: createMockDoc({}),
      }),
    ]);

    expect(r1.status).toBe('sent');
    expect(r2.status).toBe('skipped');
    expect(r3.status).toBe('skipped');
    expect(submitPrompt).toHaveBeenCalledTimes(1);

    // Subsequent tick after completion also skips
    const r4 = await autoSender.maybeTrigger({
      timerState,
      snapshot,
      settings: { autoSendHardStop: true },
      client: 'chatgpt',
      doc: createMockDoc({}),
    });
    expect(r4.status).toBe('skipped');
    expect(submitPrompt).toHaveBeenCalledTimes(1);

    // Fresh coordinator instance after reload/reconnect respects persisted hardStopAutoSent
    const reloadedSender = createHardStopAutoSender({
      submitPrompt,
      checkStreaming: () => false,
    });
    const rReloaded = await reloadedSender.maybeTrigger({
      timerState: { ...timerState, hardStopAutoSent: true },
      snapshot,
      settings: { autoSendHardStop: true },
      client: 'chatgpt',
      doc: createMockDoc({}),
    });
    expect(rReloaded.status).toBe('skipped');
    expect(rReloaded.reason).toBe('already_sent');
    expect(submitPrompt).toHaveBeenCalledTimes(1);

    // Another tab where claimSession returns false also skips
    const otherTabSender = createHardStopAutoSender({
      claimSession: async () => false,
      submitPrompt,
      checkStreaming: () => false,
    });
    const rOtherTab = await otherTabSender.maybeTrigger({
      timerState,
      snapshot,
      settings: { autoSendHardStop: true },
      client: 'claude',
      doc: createMockDoc({}),
    });
    expect(rOtherTab.status).toBe('skipped');
    expect(rOtherTab.reason).toBe('already_claimed');
    expect(submitPrompt).toHaveBeenCalledTimes(1);

    // Starting a new timer session allows auto-send again
    const nextTimer = createTimerState({
      durationMinutes: 15,
      nowMs: startMs + 20 * 60 * 1000,
      sessionId: 'sess_2',
    });
    const nextSnap = computeTimerSnapshot(nextTimer, startMs + 35 * 60 * 1000);
    const rNext = await autoSender.maybeTrigger({
      timerState: nextTimer,
      snapshot: nextSnap,
      settings: { autoSendHardStop: true },
      client: 'chatgpt',
      doc: createMockDoc({}),
    });
    expect(rNext.status).toBe('sent');
    expect(submitPrompt).toHaveBeenCalledTimes(2);
  });

  it('gracefully falls back when AI stays mid-stream without corrupting the active stream', async () => {
    const startMs = 1_700_000_000_000;
    const timerState = createTimerState({ durationMinutes: 25, nowMs: startMs });
    const snapshot = computeTimerSnapshot(timerState, startMs + 25 * 60 * 1000);

    const composer = { tagName: 'TEXTAREA', value: 'existing draft', focus: vi.fn(), dispatchEvent: vi.fn() };
    const stopBtn = { tagName: 'BUTTON', disabled: false, hidden: false };
    const sendBtn = { tagName: 'BUTTON', disabled: false, click: vi.fn() };
    const doc = createMockDoc({
      '#prompt-textarea': composer,
      'button[data-testid="stop-button"]': stopBtn,
      'button[data-testid="send-button"]': sendBtn,
    });

    const wait = vi.fn().mockResolvedValue(undefined);
    const onComplete = vi.fn();
    const autoSender = createHardStopAutoSender({
      maxStreamingRetries: 2,
      streamingRetryDelayMs: 10,
      wait,
      onComplete,
    });

    const res = await autoSender.maybeTrigger({
      timerState,
      snapshot,
      settings: { autoSendHardStop: true },
      client: 'chatgpt',
      doc,
    });

    expect(wait).toHaveBeenCalledTimes(2);
    expect(res.status).toBe('fallback');
    expect(res.sent).toBe(false);
    expect(res.inserted).toBe(false);
    expect(res.reason).toBe('ai_streaming');
    expect(composer.value).toBe('existing draft');
    expect(sendBtn.click).not.toHaveBeenCalled();
    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ reason: 'ai_streaming' }));
  });

  it('gracefully falls back when send button or composer is missing', async () => {
    const startMs = 1_700_000_000_000;
    const timerState = createTimerState({ durationMinutes: 25, nowMs: startMs });
    const snapshot = computeTimerSnapshot(timerState, startMs + 25 * 60 * 1000);

    // Case 1: Composer exists but send button is missing
    const composer = { tagName: 'TEXTAREA', value: '', focus: vi.fn(), dispatchEvent: vi.fn() };
    const docNoSend = createMockDoc({ '#prompt-textarea': composer });
    const sender1 = createHardStopAutoSender({ submitDelayMs: 0 });
    const res1 = await sender1.maybeTrigger({
      timerState,
      snapshot,
      settings: { autoSendHardStop: true },
      client: 'chatgpt',
      doc: docNoSend,
    });
    expect(res1.status).toBe('fallback');
    expect(res1.inserted).toBe(true);
    expect(res1.sent).toBe(false);
    expect(res1.reason).toBe('send_button_unavailable');

    // Case 2: Composer is missing entirely
    const sender2 = createHardStopAutoSender({ submitDelayMs: 0 });
    const res2 = await sender2.maybeTrigger({
      timerState,
      snapshot,
      settings: { autoSendHardStop: true },
      client: 'gemini',
      doc: createMockDoc({}),
    });
    expect(res2.status).toBe('fallback');
    expect(res2.inserted).toBe(false);
    expect(res2.sent).toBe(false);
    expect(res2.reason).toBe('composer_not_found');
  });
});
