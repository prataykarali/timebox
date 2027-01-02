(() => {
  const SCENARIOS = {
    auth: {
      title: 'SaaS Auth Architecture',
      duration: 25,
      roadmap: {
        summary:
          'Goal locked: finalize the auth flow for your SaaS before our 25-minute clock runs out.',
        bullets: [
          '<strong>Milestone 1 (0–8m):</strong> Pick session cookies vs. JWT for web + API clients.',
          '<strong>Milestone 2 (8–18m):</strong> Map OAuth + magic-link edge cases & token expiry.',
          '<strong>Milestone 3 (18–25m):</strong> Draft the <code>users</code> & <code>sessions</code> schema.',
        ],
        prompt:
          'Jumping straight into Milestone 1: are you targeting browser-only users first, or native mobile apps too?',
      },
      focus: {
        summary:
          'HTTP-only SameSite=Lax cookies + Google OAuth is the cleanest path for web-first. Parking SAML SSO for later so we protect the clock.',
        bullets: [
          '<strong>Decision locked:</strong> Opaque 32-byte session tokens stored hashed in KV/DB.',
          '<strong>Drafted schema:</strong> <code>users(id, email, created_at)</code> + <code>sessions(id, user_id, expires_at)</code>.',
          '<strong>Parking lot:</strong> Enterprise SAML & multi-tenant org switching.',
        ],
        prompt:
          'Quick decision to keep momentum: 14-day sliding sessions or 30-day fixed expiry with refresh?',
      },
      wrapup: {
        summary:
          'Time check — we are in the final stretch. No new threads; locking our last high-value decision now.',
        bullets: [
          '<strong>Locked:</strong> 14-day sliding cookie sessions + Google OAuth + core DB tables.',
          '<strong>Closing out:</strong> CSRF double-submit header check on state-changing routes.',
          '<strong>Deferring cleanly:</strong> Magic-link rate limits & <code>/auth/callback</code> middleware.',
        ],
        prompt:
          'Confirm CSRF header middleware looks good and we will checkpoint cleanly at 100%.',
      },
      hardStop: {
        done: 'Selected HTTP-only cookie sessions + Google OAuth, locked 14-day sliding expiry, and drafted users/sessions tables.',
        open: 'Passwordless magic-link rate limiting and /auth/callback route handler.',
        next: 'Implement /auth/callback and session validation middleware in the Worker.',
        handoff: `Continue my Timebox session on "SaaS Auth Architecture".\nCompleted so far: Selected HTTP-only cookie sessions + Google OAuth, 14-day sliding expiry, and drafted users/sessions tables.\nKey context: Web-first Next.js app + Cloudflare Worker API.\nNext step: Implement /auth/callback and magic-link rate limiting.\nStart a new 25-minute timebox and jump straight into it.`,
      },
    },
    interview: {
      title: 'System Design Interview Prep',
      duration: 20,
      roadmap: {
        summary:
          'Goal locked: drill a crisp 20-minute rate-limiter system design walkthrough.',
        bullets: [
          '<strong>Milestone 1 (0–5m):</strong> Clarify QPS, latency budget, and functional scope.',
          '<strong>Milestone 2 (5–15m):</strong> Compare Token Bucket vs. Sliding Window Log in Redis.',
          '<strong>Milestone 3 (15–20m):</strong> Walk through race conditions & multi-region failover.',
        ],
        prompt:
          'Starting Milestone 1: give me your 30-second requirements pitch (scale, strictness, and client key).',
      },
      focus: {
        summary:
          'Strong scoping (100k RPS, <5ms p99, per-API-key limits). Moving to core algorithm tradeoffs.',
        bullets: [
          '<strong>Chosen algorithm:</strong> Token Bucket via Redis Lua script for atomic check-and-decrement.',
          '<strong>Memory footprint:</strong> ~64 bytes/key — fits comfortably in a single Redis shard.',
          '<strong>Parking lot:</strong> Dynamic ML-based anomaly throttling.',
        ],
        prompt:
          'Interviewer follow-up: what happens if Redis is unreachable for 3 seconds — fail open or fail closed?',
      },
      wrapup: {
        summary:
          'Wrapping up — strong fail-open answer with local in-memory fallback. Let us nail the closing summary.',
        bullets: [
          '<strong>Strong signals:</strong> Atomic Lua script, clear fail-open fallback, clean metrics.',
          '<strong>Tighten in 2 minutes:</strong> Mention response headers (<code>X-RateLimit-Remaining</code>, <code>Retry-After</code>).',
        ],
        prompt:
          'Deliver your 20-second closing summary as if the interviewer just said "any final thoughts?"',
      },
      hardStop: {
        done: 'Scoped 100k RPS rate limiter, justified Redis Lua Token Bucket, and handled fail-open + headers.',
        open: 'Multi-region synchronization lag and hot-key sharding edge cases.',
        next: 'Run a 15-minute follow-up drill on distributed multi-region rate limiting.',
        handoff: `Continue my Timebox session on "System Design Interview Prep".\nCompleted so far: Scoped 100k RPS rate limiter with Redis Lua Token Bucket and fail-open strategy.\nKey context: Preparing for senior backend system design round.\nNext step: Drill multi-region sync lag and hot-key sharding.\nStart a new 15-minute timebox and jump straight into it.`,
      },
    },
    launch: {
      title: 'Product Launch Outline',
      duration: 15,
      roadmap: {
        summary:
          'Goal locked: draft a high-converting launch angle and channel plan in 15 minutes.',
        bullets: [
          '<strong>Milestone 1 (0–4m):</strong> Nail the 1-line hook & core pain point.',
          '<strong>Milestone 2 (4–11m):</strong> Draft Show HN + X thread structure.',
          '<strong>Milestone 3 (11–15m):</strong> Lock launch-day checklist and CTA.',
        ],
        prompt:
          'Milestone 1: what is the single most frustrating moment your user hits right before trying your product?',
      },
      focus: {
        summary:
          'Great pain point ("AI never stops talking when I only have 15 minutes"). Shaping the hook & proof.',
        bullets: [
          '<strong>Headline:</strong> "Give ChatGPT, Claude & Gemini a real clock + hard stop."',
          '<strong>Proof asset:</strong> 20-second GIF of 0% → 100% hard stop with 1-tap handoff.',
          '<strong>Parking lot:</strong> Paid newsletter sponsorships (save for Week 2).',
        ],
        prompt:
          'Pick your primary Day-1 channel: Show HN first, or X thread + Product Hunt simultaneously?',
      },
      wrapup: {
        summary:
          'Final 3 minutes — locking Show HN + Reddit Day-1 sequence and finalizing your CTA.',
        bullets: [
          '<strong>Channel order:</strong> Show HN morning → r/ClaudeAI & r/ChatGPT afternoon → X thread.',
          '<strong>Primary CTA:</strong> Star the repo + try the 30-second interactive demo.',
        ],
        prompt:
          'Ready to freeze the outline and generate your handoff prompt for writing the actual posts?',
      },
      hardStop: {
        done: 'Locked 1-line hook, 20-second demo GIF concept, and Day-1 Show HN → Reddit → X launch sequence.',
        open: 'Drafting the final Show HN founder comment and 30-second Shorts script.',
        next: 'Write the Show HN post and record the 20-second demo clip.',
        handoff: `Continue my Timebox session on "Product Launch Outline".\nCompleted so far: Locked 1-line hook, demo GIF concept, and Show HN -> Reddit -> X launch sequence.\nKey context: Open-source developer tool launching this week.\nNext step: Draft the Show HN post and founder first comment.\nStart a new 15-minute timebox and jump straight into it.`,
      },
    },
  };

  const PHASE_META = {
    roadmap: {
      label: 'Roadmap',
      band: '0–15%',
      color: '#38bdf8',
    },
    focus: {
      label: 'Focus',
      band: '15–70%',
      color: '#818cf8',
    },
    wrapup: {
      label: 'Wrap-Up',
      band: '70–90%',
      color: '#f59e0b',
    },
    hard_stop: {
      label: 'Finalization & Hard Stop',
      band: '90–100%',
      color: '#f43f5e',
    },
  };

  function getPhase(percent) {
    if (percent >= 90) return 'hard_stop';
    if (percent >= 70) return 'wrapup';
    if (percent >= 15) return 'focus';
    return 'roadmap';
  }

  function buildDeepLinks(prompt) {
    const encoded = encodeURIComponent(prompt);
    return {
      chatgpt: `https://chatgpt.com/?q=${encoded}`,
      claude: `https://claude.ai/new?q=${encoded}`,
      gemini: `https://gemini.google.com/app?q=${encoded}`,
    };
  }

  // Elements
  const scenarioSelect = document.getElementById('demo-scenario');
  const slider = document.getElementById('demo-slider');
  const playBtn = document.getElementById('demo-play');
  const resetBtn = document.getElementById('demo-reset');
  const statusBadge = document.getElementById('demo-status-badge');
  const statusDot = document.getElementById('demo-status-dot');
  const statusText = document.getElementById('demo-status-text');
  const chatTag = document.getElementById('demo-chat-tag');
  const chatResponse = document.getElementById('demo-chat-response');
  const handoffBox = document.getElementById('demo-handoff');
  const handoffPrompt = document.getElementById('demo-handoff-prompt');
  const copyHandoffBtn = document.getElementById('demo-copy-handoff');
  const linkChatgpt = document.getElementById('deeplink-chatgpt');
  const linkClaude = document.getElementById('deeplink-claude');
  const linkGemini = document.getElementById('deeplink-gemini');
  const toggleRecapBtn = document.getElementById('demo-toggle-recap');
  const recapStudio = document.getElementById('recap-studio');
  const recapCanvas = document.getElementById('docs-recap-canvas');
  const recapTitleInput = document.getElementById('docs-recap-title');
  const recapDurationInput = document.getElementById('docs-recap-duration');
  const recapClientSelect = document.getElementById('docs-recap-client');
  const recapMilestonesInput = document.getElementById('docs-recap-milestones');
  const recapPngBtn = document.getElementById('docs-recap-png');
  const recapSvgBtn = document.getElementById('docs-recap-svg');
  const recapCopyImgBtn = document.getElementById('docs-recap-copy-img');
  const recapXBtn = document.getElementById('docs-recap-x');
  const recapLiBtn = document.getElementById('docs-recap-li');
  const recapStatusEl = document.getElementById('docs-recap-status');
  const jumpButtons = Array.from(document.querySelectorAll('.jump-btn'));
  const segments = {
    roadmap: document.querySelector('.segment.roadmap'),
    focus: document.querySelector('.segment.focus'),
    wrapup: document.querySelector('.segment.wrapup'),
    hard_stop: document.querySelector('.segment.hardstop'),
  };

  let playTimer = null;
  let recapManualOpen = false;
  let lastSyncedScenarioKey = null;

  function syncRecapFromScenario(key, force = false) {
    if (!recapTitleInput || !recapDurationInput || !recapMilestonesInput) return;
    if (!force && lastSyncedScenarioKey === key) return;
    const scenario = SCENARIOS[key] || SCENARIOS.auth;
    lastSyncedScenarioKey = key;
    recapTitleInput.value = scenario.title;
    recapDurationInput.value = String(scenario.duration);
    recapMilestonesInput.value = [
      scenario.hardStop.done,
      `Next step queued: ${scenario.hardStop.next}`,
      'Stopped cleanly at 00:00 with 1-tap Continue in New Chat handoff',
    ].join('\n');
    renderRecapCard();
  }

  function getDocsRecapInput() {
    const key = scenarioSelect ? scenarioSelect.value : 'auth';
    const scenario = SCENARIOS[key] || SCENARIOS.auth;
    return {
      title: recapTitleInput ? recapTitleInput.value.trim() || scenario.title : scenario.title,
      durationMinutes: recapDurationInput ? Number(recapDurationInput.value) || scenario.duration : scenario.duration,
      client: recapClientSelect ? recapClientSelect.value : 'chatgpt',
      milestones: recapMilestonesInput ? recapMilestonesInput.value : '',
      percentElapsed: 100,
    };
  }

  function renderRecapCard() {
    if (!recapCanvas || !window.TimeboxRecapCard) return;
    window.TimeboxRecapCard.renderRecapToCanvas(recapCanvas, getDocsRecapInput());
  }

  function setRecapStatus(msg) {
    if (!recapStatusEl) return;
    recapStatusEl.textContent = msg;
    window.setTimeout(() => {
      if (recapStatusEl.textContent === msg) recapStatusEl.textContent = '';
    }, 2600);
  }

  function renderDemo() {
    const key = scenarioSelect ? scenarioSelect.value : 'auth';
    const scenario = SCENARIOS[key] || SCENARIOS.auth;
    const pct = Number(slider ? slider.value : 10);
    const phase = getPhase(pct);
    const meta = PHASE_META[phase];
    const remainingMin = Math.max(0, Math.round((scenario.duration * (100 - pct)) / 100));
    const displayPct = phase === 'hard_stop' ? 100 : pct;

    if (statusDot) statusDot.style.background = meta.color;
    if (statusBadge) statusBadge.style.borderColor = meta.color;
    if (statusText) {
      statusText.textContent = `${remainingMin}m left · ${displayPct}% — ${meta.label}`;
    }
    if (chatTag) {
      chatTag.style.color = meta.color;
      chatTag.textContent = `[Timebox: ${remainingMin}m left | ${displayPct}% — ${meta.label}]`;
    }

    // Update segmented bar
    const order = ['roadmap', 'focus', 'wrapup', 'hard_stop'];
    const currentIdx = order.indexOf(phase);
    order.forEach((p, idx) => {
      const el = segments[p];
      if (!el) return;
      el.classList.toggle('active', idx === currentIdx);
      el.classList.toggle('passed', idx < currentIdx);
    });

    // Update jump buttons
    jumpButtons.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.phase === phase);
    });

    // Render simulated AI message
    if (phase === 'hard_stop') {
      const hs = scenario.hardStop;
      chatResponse.innerHTML = `
        <p><strong>Time is up — stopping immediately (no yapping).</strong> Here is your 3-bullet recap:</p>
        <ul>
          <li><strong>Done:</strong> ${hs.done}</li>
          <li><strong>Open:</strong> ${hs.open}</li>
          <li><strong>Next:</strong> ${hs.next}</li>
        </ul>
      `;
      handoffBox.hidden = false;
      handoffPrompt.textContent = hs.handoff;
      const links = buildDeepLinks(hs.handoff);
      linkChatgpt.href = links.chatgpt;
      linkClaude.href = links.claude;
      linkGemini.href = links.gemini;
      if (recapStudio) {
        recapStudio.hidden = false;
        syncRecapFromScenario(key);
        renderRecapCard();
      }
    } else {
      const content =
        phase === 'roadmap'
          ? scenario.roadmap
          : phase === 'focus'
            ? scenario.focus
            : scenario.wrapup;
      chatResponse.innerHTML = `
        <p>${content.summary}</p>
        <ul>${content.bullets.map((b) => `<li>${b}</li>`).join('')}</ul>
        <p><strong>Next prompt:</strong> ${content.prompt}</p>
      `;
      handoffBox.hidden = true;
      if (recapStudio) {
        recapStudio.hidden = !recapManualOpen;
        if (recapManualOpen) {
          syncRecapFromScenario(key);
          renderRecapCard();
        }
      }
    }
  }

  function stopPlayback() {
    if (playTimer) {
      window.clearInterval(playTimer);
      playTimer = null;
    }
    if (playBtn) {
      playBtn.textContent = '▶ Auto-Play Session';
      playBtn.setAttribute('aria-pressed', 'false');
    }
  }

  if (playBtn) {
    playBtn.addEventListener('click', () => {
      if (playTimer) {
        stopPlayback();
        return;
      }
      if (Number(slider.value) >= 100) {
        slider.value = '0';
      }
      playBtn.textContent = '⏸ Pause Simulation';
      playBtn.setAttribute('aria-pressed', 'true');
      playTimer = window.setInterval(() => {
        const next = Math.min(100, Number(slider.value) + 2);
        slider.value = String(next);
        renderDemo();
        if (next >= 100) {
          stopPlayback();
        }
      }, 140);
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      stopPlayback();
      slider.value = '10';
      renderDemo();
    });
  }

  if (slider) {
    slider.addEventListener('input', () => {
      stopPlayback();
      renderDemo();
    });
  }

  if (scenarioSelect) {
    scenarioSelect.addEventListener('change', () => {
      syncRecapFromScenario(scenarioSelect.value, true);
      renderDemo();
    });
  }

  if (toggleRecapBtn && recapStudio) {
    toggleRecapBtn.addEventListener('click', () => {
      recapManualOpen = recapStudio.hidden;
      recapStudio.hidden = !recapManualOpen;
      if (recapManualOpen) {
        syncRecapFromScenario(scenarioSelect ? scenarioSelect.value : 'auth');
        renderRecapCard();
        recapStudio.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
  }

  [recapTitleInput, recapDurationInput, recapClientSelect, recapMilestonesInput].forEach((el) => {
    if (el) {
      el.addEventListener('input', renderRecapCard);
      el.addEventListener('change', renderRecapCard);
    }
  });

  function triggerDownload(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  if (recapPngBtn) {
    recapPngBtn.addEventListener('click', () => {
      if (!recapCanvas || !window.TimeboxRecapCard) return;
      const data = window.TimeboxRecapCard.renderRecapToCanvas(recapCanvas, getDocsRecapInput());
      const slug = data.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sprint';
      triggerDownload(recapCanvas.toDataURL('image/png'), `timebox-recap-${slug}.png`);
      setRecapStatus('✓ Downloaded 1200×630 Sprint Recap Card (PNG).');
    });
  }

  if (recapSvgBtn) {
    recapSvgBtn.addEventListener('click', () => {
      if (!window.TimeboxRecapCard) return;
      const input = getDocsRecapInput();
      const svg = window.TimeboxRecapCard.buildRecapSvg(input);
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const slug = input.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sprint';
      triggerDownload(url, `timebox-recap-${slug}.svg`);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setRecapStatus('✓ Downloaded Sprint Recap Card (SVG).');
    });
  }

  if (recapCopyImgBtn) {
    recapCopyImgBtn.addEventListener('click', async () => {
      if (!recapCanvas || !window.TimeboxRecapCard) return;
      window.TimeboxRecapCard.renderRecapToCanvas(recapCanvas, getDocsRecapInput());
      try {
        if (navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
          const blob = await new Promise((resolve) => recapCanvas.toBlob(resolve, 'image/png'));
          if (blob) {
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
            setRecapStatus('✓ Copied Sprint Recap Card PNG to clipboard!');
            return;
          }
        }
      } catch {
        // fallback to text
      }
      const text = window.TimeboxRecapCard.buildLinkedInPostText(getDocsRecapInput());
      await copyText(text, recapCopyImgBtn);
      setRecapStatus('✓ Copied sprint recap summary to clipboard.');
    });
  }

  if (recapXBtn) {
    recapXBtn.addEventListener('click', () => {
      if (!window.TimeboxRecapCard) return;
      const url = window.TimeboxRecapCard.buildShareOnXUrl(getDocsRecapInput());
      window.open(url, '_blank', 'noopener,noreferrer');
    });
  }

  if (recapLiBtn) {
    recapLiBtn.addEventListener('click', async () => {
      if (!window.TimeboxRecapCard) return;
      const text = window.TimeboxRecapCard.buildLinkedInPostText(getDocsRecapInput());
      await copyText(text, recapLiBtn);
      setRecapStatus('✓ Copied LinkedIn recap post to clipboard!');
    });
  }

  jumpButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      stopPlayback();
      slider.value = btn.dataset.pct || '10';
      renderDemo();
    });
  });

  // Setup Tabs
  const tabButtons = Array.from(document.querySelectorAll('[role="tab"]'));
  const tabPanels = Array.from(document.querySelectorAll('[role="tabpanel"]'));

  function activateTab(tabId) {
    tabButtons.forEach((btn) => {
      const selected = btn.id === tabId;
      btn.setAttribute('aria-selected', String(selected));
      btn.tabIndex = selected ? 0 : -1;
    });
    tabPanels.forEach((panel) => {
      panel.hidden = panel.getAttribute('aria-labelledby') !== tabId;
    });
  }

  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => activateTab(btn.id));
  });

  // 1-Click Copy buttons
  async function copyText(text, button) {
    const original = button.textContent;
    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      try {
        const area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        area.style.pointerEvents = 'none';
        document.body.appendChild(area);
        area.select();
        copied = Boolean(document.execCommand('copy'));
        document.body.removeChild(area);
      } catch {
        copied = false;
      }
    }

    if (copied) {
      button.textContent = '✓ Copied!';
      button.classList.add('copied');
      window.setTimeout(() => {
        button.textContent = original;
        button.classList.remove('copied');
      }, 1800);
    } else {
      button.textContent = 'Copy failed';
      window.setTimeout(() => {
        button.textContent = original;
      }, 1800);
    }
  }

  document.querySelectorAll('[data-copy-target]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-copy-target');
      const el = targetId ? document.getElementById(targetId) : null;
      if (el) {
        copyText(el.textContent || '', btn);
      }
    });
  });

  if (copyHandoffBtn) {
    copyHandoffBtn.addEventListener('click', () => {
      copyText(handoffPrompt.textContent || '', copyHandoffBtn);
    });
  }

  // 1-Click No-Install Launcher Widget + Shareable Timer Links
  const launchCard = document.getElementById('quick-launch');
  const launchSharedBanner = document.getElementById('quick-launch-shared-banner');
  const launchDurationButtons = Array.from(document.querySelectorAll('.duration-pill[data-duration]'));
  const launchDurationCustom = document.getElementById('launch-duration-custom');
  const launchGoalInput = document.getElementById('launch-goal');
  const launchChatgpt = document.getElementById('launch-chatgpt');
  const launchClaude = document.getElementById('launch-claude');
  const launchGemini = document.getElementById('launch-gemini');
  const launchCopyBtn = document.getElementById('launch-copy-btn');
  const launchShareLinkBtn = document.getElementById('launch-share-link-btn');
  const launchShareUrlHint = document.getElementById('launch-share-url-hint');
  const launchPromptPreview = document.getElementById('launch-prompt-preview');
  const embedAiButtons = Array.from(document.querySelectorAll('[data-embed-ai]'));
  const embedFormatButtons = Array.from(document.querySelectorAll('[data-embed-format]'));
  const embedBadgeSnippet = document.getElementById('embed-badge-snippet');
  const embedBadgeCopyBtn = document.getElementById('embed-badge-copy-btn');
  const embedBadgePreviewRight = document.getElementById('embed-badge-preview-right');

  const LAUNCH_AI_MAP = {
    chatgpt: { id: 'chatgpt', label: 'ChatGPT', color: '10B981', el: launchChatgpt },
    claude: { id: 'claude', label: 'Claude', color: 'D97706', el: launchClaude },
    gemini: { id: 'gemini', label: 'Gemini', color: '0284C7', el: launchGemini },
  };

  let selectedEmbedFormat = 'markdown';

  const LAUNCH_AI_ALIASES = {
    chatgpt: 'chatgpt',
    gpt: 'chatgpt',
    openai: 'chatgpt',
    claude: 'claude',
    anthropic: 'claude',
    gemini: 'gemini',
    google: 'gemini',
  };

  let selectedLaunchDuration = 25;
  let selectedLaunchAi = 'chatgpt';

  function clampLaunchDuration(rawVal) {
    if (rawVal === null || rawVal === undefined || String(rawVal).trim() === '') return null;
    const parsed = Number(rawVal);
    if (!Number.isFinite(parsed)) return null;
    return Math.min(240, Math.max(1, Math.round(parsed)));
  }

  function normalizeLaunchAi(rawAi) {
    if (!rawAi) return null;
    const cleaned = String(rawAi).trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    return LAUNCH_AI_ALIASES[cleaned] || null;
  }

  function sanitizeLaunchGoal(rawGoal) {
    if (!rawGoal) return '';
    return String(rawGoal)
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 140);
  }

  function setLaunchDuration(minutes) {
    const mins = clampLaunchDuration(minutes) || 25;
    selectedLaunchDuration = mins;
    const presetMatch = launchDurationButtons.find(
      (btn) => btn !== launchDurationCustom && Number(btn.dataset.duration) === mins,
    );

    if (launchDurationCustom) {
      if (presetMatch) {
        launchDurationCustom.hidden = true;
        launchDurationCustom.dataset.duration = '';
      } else {
        launchDurationCustom.hidden = false;
        launchDurationCustom.dataset.duration = String(mins);
        launchDurationCustom.textContent = `${mins}m`;
      }
    }

    launchDurationButtons.forEach((btn) => {
      const isActive = presetMatch ? btn === presetMatch : btn === launchDurationCustom;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });
  }

  function setLaunchAiTarget(aiKey, highlight = false) {
    const normalized = normalizeLaunchAi(aiKey);
    if (normalized) {
      selectedLaunchAi = normalized;
    }
    Object.values(LAUNCH_AI_MAP).forEach(({ id, el }) => {
      if (!el) return;
      el.classList.toggle('is-target-ai', Boolean(highlight && id === selectedLaunchAi));
    });
  }

  function buildShareableSprintUrl() {
    const isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';
    const base = isHttp
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://prataykarali.github.io/timebox/';
    const params = new URLSearchParams();
    params.set('t', String(selectedLaunchDuration));
    params.set('ai', selectedLaunchAi);
    const goal = sanitizeLaunchGoal(launchGoalInput ? launchGoalInput.value : '');
    if (goal) {
      params.set('goal', goal);
    }
    return `${base}?${params.toString()}`;
  }

  function buildQuickLaunchPrompt(durationMinutes, rawGoal) {
    const mins = clampLaunchDuration(durationMinutes) || 25;
    const goal = sanitizeLaunchGoal(rawGoal);
    const intro = goal
      ? `Start a ${mins}-minute Timebox sprint on: "${goal}". Follow this strict 4-phase protocol and prefix every reply with [Timebox: Xm left | Y% — Phase]:`
      : `Start a ${mins}-minute Timebox sprint with me. First ask me for my single goal, then follow this strict 4-phase protocol and prefix every reply with [Timebox: Xm left | Y% — Phase]:`;
    return [
      intro,
      `1. 0–15% Roadmap: Lock one concrete goal and 2–3 deliverables for this ${mins}-minute sprint, then jump straight into Step 1.`,
      '2. 15–70% Focus: Deep execution in concise, scannable turns (<30s read) with brief progress check-ins and zero scope creep (park tangents).',
      '3. 70–90% Wrap-Up: Flag remaining time explicitly, stop opening new threads, finalize deliverables, and cut low-priority items.',
      '4. 90–100% Finalization & Hard Stop: At 00:00 prefix with [Timebox: EXPIRED] and stop immediately. Deliver a 3-bullet Sprint Recap (Done / Open / Next) and a copy-paste "Continue in New Chat" handoff prompt.',
    ].join('\n');
  }

  function escapeShieldsSegment(text) {
    return encodeURIComponent(
      String(text || '')
        .replace(/-/g, '--')
        .replace(/_/g, '__'),
    );
  }

  function escapeHtmlAttr(text) {
    return String(text || '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function buildPublicSprintUrl() {
    const params = new URLSearchParams();
    params.set('t', String(selectedLaunchDuration));
    params.set('ai', selectedLaunchAi);
    const goal = sanitizeLaunchGoal(launchGoalInput ? launchGoalInput.value : '');
    if (goal) {
      params.set('goal', goal);
    }
    return `https://prataykarali.github.io/timebox/?${params.toString()}`;
  }

  function buildEmbedBadgeData() {
    const aiMeta = LAUNCH_AI_MAP[selectedLaunchAi] || LAUNCH_AI_MAP.chatgpt;
    const goal = sanitizeLaunchGoal(launchGoalInput ? launchGoalInput.value : '');
    const shortGoal = goal.length > 36 ? `${goal.slice(0, 33).trim()}...` : goal;
    const message = shortGoal
      ? `${selectedLaunchDuration}m ${aiMeta.label}: ${shortGoal}`
      : `${selectedLaunchDuration}m ${aiMeta.label} Sprint`;
    const altText = shortGoal
      ? `Start ${selectedLaunchDuration}m ${aiMeta.label} Timebox Sprint: ${shortGoal}`
      : `Start ${selectedLaunchDuration}m ${aiMeta.label} Timebox Sprint`;
    const badgeImgUrl = `https://img.shields.io/badge/Timebox-${escapeShieldsSegment(message)}-${aiMeta.color}?style=for-the-badge`;
    const targetUrl = buildPublicSprintUrl();
    const markdown = `[![${altText}](${badgeImgUrl})](${targetUrl})`;
    const html = `<a href="${escapeHtmlAttr(targetUrl)}"><img src="${escapeHtmlAttr(badgeImgUrl)}" alt="${escapeHtmlAttr(altText)}" /></a>`;

    return {
      aiMeta,
      message,
      markdown,
      html,
      snippet: selectedEmbedFormat === 'html' ? html : markdown,
    };
  }

  function updateEmbedBadgeBox() {
    const data = buildEmbedBadgeData();
    if (embedBadgeSnippet) {
      embedBadgeSnippet.textContent = data.snippet;
    }
    if (embedBadgePreviewRight) {
      embedBadgePreviewRight.textContent = data.message;
      embedBadgePreviewRight.style.background = `#${data.aiMeta.color}`;
    }
    embedAiButtons.forEach((btn) => {
      const isActive = btn.dataset.embedAi === selectedLaunchAi;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });
    embedFormatButtons.forEach((btn) => {
      const isActive = btn.dataset.embedFormat === selectedEmbedFormat;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });
    if (embedBadgeCopyBtn && !embedBadgeCopyBtn.classList.contains('copied')) {
      embedBadgeCopyBtn.textContent =
        selectedEmbedFormat === 'html' ? '📋 Copy HTML Badge' : '📋 Copy Markdown Badge';
    }
  }

  function updateQuickLauncher() {
    const goal = launchGoalInput ? launchGoalInput.value : '';
    const prompt = buildQuickLaunchPrompt(selectedLaunchDuration, goal);
    const links = buildDeepLinks(prompt);
    if (launchChatgpt) launchChatgpt.href = links.chatgpt;
    if (launchClaude) launchClaude.href = links.claude;
    if (launchGemini) launchGemini.href = links.gemini;
    if (launchPromptPreview) launchPromptPreview.textContent = prompt;
    if (launchShareUrlHint) {
      const cleanGoal = sanitizeLaunchGoal(goal);
      const previewParams = new URLSearchParams();
      previewParams.set('t', String(selectedLaunchDuration));
      previewParams.set('ai', selectedLaunchAi);
      if (cleanGoal) previewParams.set('goal', cleanGoal);
      const qs = `?${previewParams.toString()}`;
      const displayQs = qs.length > 52 ? `${qs.slice(0, 49)}…` : qs;
      launchShareUrlHint.innerHTML = '';
      launchShareUrlHint.append('Shareable 1-click URL: ');
      const codeEl = document.createElement('code');
      codeEl.textContent = displayQs;
      launchShareUrlHint.append(codeEl);
    }
    updateEmbedBadgeBox();
  }

  function applyQueryParamsToQuickLaunch() {
    let params;
    try {
      params = new URLSearchParams(window.location.search || '');
    } catch {
      return;
    }

    const rawDuration = params.get('t') ?? params.get('minutes');
    const rawAi = params.get('ai') ?? params.get('tool');
    const rawGoal = params.get('goal') ?? params.get('task');

    const parsedDuration = clampLaunchDuration(rawDuration);
    const parsedAi = normalizeLaunchAi(rawAi);
    const parsedGoal = sanitizeLaunchGoal(rawGoal);

    const hasAnyParam = parsedDuration !== null || parsedAi !== null || parsedGoal.length > 0;
    if (!hasAnyParam) return;

    if (parsedDuration !== null) {
      setLaunchDuration(parsedDuration);
    }
    if (parsedAi !== null) {
      setLaunchAiTarget(parsedAi, true);
    }
    if (parsedGoal && launchGoalInput) {
      launchGoalInput.value = parsedGoal;
    }

    updateQuickLauncher();

    if (launchSharedBanner) {
      const parts = [`${selectedLaunchDuration}m sprint`];
      if (parsedAi && LAUNCH_AI_MAP[parsedAi]) {
        parts.push(LAUNCH_AI_MAP[parsedAi].label);
      }
      if (parsedGoal) {
        parts.push(`"${parsedGoal}"`);
      }
      launchSharedBanner.textContent = `🔗 Loaded from shared sprint link: ${parts.join(' · ')} — ready to launch in 1 click below.`;
      launchSharedBanner.hidden = false;
    }

    if (launchCard) {
      launchCard.classList.add('is-shared-highlight');
      window.setTimeout(() => {
        if (!window.location.hash) {
          launchCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        const targetEl = parsedAi && LAUNCH_AI_MAP[parsedAi] ? LAUNCH_AI_MAP[parsedAi].el : null;
        if (targetEl && typeof targetEl.focus === 'function') {
          try {
            targetEl.focus({ preventScroll: true });
          } catch {
            // ignore focus errors
          }
        }
      }, 120);
    }
  }

  launchDurationButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mins = clampLaunchDuration(btn.dataset.duration);
      if (mins !== null) {
        setLaunchDuration(mins);
        updateQuickLauncher();
      }
    });
  });

  Object.values(LAUNCH_AI_MAP).forEach(({ id, el }) => {
    if (!el) return;
    el.addEventListener('click', () => {
      setLaunchAiTarget(id, false);
      updateQuickLauncher();
    });
    el.addEventListener('focus', () => {
      selectedLaunchAi = id;
      updateQuickLauncher();
    });
  });

  if (launchGoalInput) {
    launchGoalInput.addEventListener('input', updateQuickLauncher);
  }

  if (launchCopyBtn) {
    launchCopyBtn.addEventListener('click', () => {
      const prompt = buildQuickLaunchPrompt(
        selectedLaunchDuration,
        launchGoalInput ? launchGoalInput.value : '',
      );
      copyText(prompt, launchCopyBtn);
    });
  }

  if (launchShareLinkBtn) {
    launchShareLinkBtn.addEventListener('click', () => {
      const shareUrl = buildShareableSprintUrl();
      copyText(shareUrl, launchShareLinkBtn);
    });
  }

  embedAiButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const aiKey = normalizeLaunchAi(btn.dataset.embedAi);
      if (aiKey) {
        setLaunchAiTarget(aiKey, false);
        updateQuickLauncher();
      }
    });
  });

  embedFormatButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedEmbedFormat = btn.dataset.embedFormat === 'html' ? 'html' : 'markdown';
      updateEmbedBadgeBox();
    });
  });

  if (embedBadgeCopyBtn) {
    embedBadgeCopyBtn.addEventListener('click', () => {
      const { snippet } = buildEmbedBadgeData();
      copyText(snippet, embedBadgeCopyBtn);
    });
  }

  // =========================================================================
  // Interactive 15-Second "Vanilla AI vs. Timebox 2.0" Live Simulator
  // =========================================================================
  const SIM_DURATION_MS = 15000;
  const SIM_OVERRUN_SECONDS = 5;

  const SIM_PRESETS = {
    'auth-bug': {
      id: 'auth-bug',
      name: 'Debug Auth Bug',
      realWorldLabel: '25m Real-World Sprint',
      relayTarget: 'iPhone + Apple Watch · Telegram / ntfy',
      deliverable:
        'Fixed 401 refresh-token race condition with mutex lock + regression test merged.',
      vanillaSteps: [
        {
          atMs: 400,
          type: 'normal',
          tag: '00:01 · Vanilla AI',
          text: 'Great question! Before we look at the 401 error, let me give you a comprehensive 9-paragraph history of OAuth 2.0, OIDC, and PKCE...',
        },
        {
          atMs: 3600,
          type: 'tangent',
          tag: '00:04 · Tangent Drift',
          text: 'Actually, have you considered migrating your entire backend from Node.js to Rust? Here is a 60-line Cargo.toml comparison...',
        },
        {
          atMs: 7400,
          type: 'tangent',
          tag: '00:08 · Rabbit Hole',
          text: 'Wait — let us also rewrite your CORS headers, add GraphQL federation, and debate JWT vs. PASETO cryptography for 12 more minutes...',
        },
        {
          atMs: 11600,
          type: 'tangent',
          tag: '00:12 · Still Rambling',
          text: 'Here are 14 more possible edge cases in browser cookie partitioning. Let me explain SameSite=None in extreme detail...',
        },
        {
          atMs: 15000,
          type: 'overrun',
          tag: '+00:05 OVERRUN · Still Talking',
          text: 'No hard stop! Still generating wall of text #6 with zero root-cause fix, no test, and your 25-minute block is blown.',
        },
      ],
      timeboxSteps: [
        {
          atMs: 250,
          phase: 'roadmap',
          tag: '[Timebox: 00:15 left | 0–15% Roadmap]',
          text: 'Goal locked: isolate & patch the 401 refresh race in 3 steps — (1) inspect token interceptor, (2) add single-flight mutex, (3) add test.',
        },
        {
          atMs: 2600,
          phase: 'focus',
          tag: '[Timebox: 00:12 left | 15–70% Focus]',
          text: 'Root cause found: concurrent API calls trigger duplicate /refresh requests, invalidating the rotated token. Parking OAuth refactor.',
        },
        {
          atMs: 6800,
          phase: 'focus',
          tag: '[Timebox: 00:08 left | 15–70% Focus]',
          text: 'Applied shared refreshPromise mutex in authClient.ts (14 lines). Concurrent 401s now queue cleanly behind one refresh call.',
        },
        {
          atMs: 10800,
          phase: 'wrapup',
          tag: '[Timebox: 00:04 left | 70–90% Wrap-Up]',
          text: 'Wrap-Up: No new threads. Added 2-request race regression test — green in 180ms. Freezing diff for final checkpoint.',
        },
        {
          atMs: 13600,
          phase: 'final',
          tag: '[Timebox: 00:01 left | 90–100% Finalization]',
          text: 'Finalizing commit message & Cross-Chat Resume token (tb_res_9f4a) before 00:00 hard stop...',
        },
        {
          atMs: 15000,
          phase: 'expired',
          tag: '00:00 Auto-Send → [Timebox: EXPIRED]',
          text: 'Hard stop enforced! Done: patched 401 race + passing test. Next: deploy hotfix. TIMEBOXED Sprint Receipt generated.',
        },
      ],
    },
    'sql-joins': {
      id: 'sql-joins',
      name: 'Study SQL Joins',
      realWorldLabel: '20m Real-World Sprint',
      relayTarget: 'Phone + Watch · 24h Spaced-Repetition Ping',
      deliverable:
        'Mastered INNER/LEFT/ANTI joins + 3/3 recall quiz passed + 3-bullet SQL cheatsheet.',
      vanillaSteps: [
        {
          atMs: 400,
          type: 'normal',
          tag: '00:01 · Vanilla AI',
          text: 'SQL joins originate from Edgar F. Codd’s 1970 relational algebra paper! Let us start with 800 words of set-theory notation...',
        },
        {
          atMs: 3600,
          type: 'tangent',
          tag: '00:04 · Tangent Drift',
          text: 'Before we write a single query, let us compare PostgreSQL B-Tree internals, LSM-trees, and columnar warehouse compression...',
        },
        {
          atMs: 7400,
          type: 'tangent',
          tag: '00:08 · Wall of Text',
          text: 'Here is a 12-table enterprise ERP schema with 90 lines of boilerplate DDL to read through first...',
        },
        {
          atMs: 11600,
          type: 'tangent',
          tag: '00:12 · Still Lecturing',
          text: 'You have not practiced a single query yet, but let me also explain window frames, materialized views, and vacuum tuning...',
        },
        {
          atMs: 15000,
          type: 'overrun',
          tag: '+00:05 OVERRUN · Passive Lecture',
          text: 'Blew past the timer with 2,400 words read, zero practice queries written, and no recall check.',
        },
      ],
      timeboxSteps: [
        {
          atMs: 250,
          phase: 'roadmap',
          tag: '[Timebox: 00:15 left | 0–15% Roadmap]',
          text: 'Goal locked: master INNER, LEFT, and LEFT-NULL anti-joins in 3 drills + a 3-question recall quiz before 00:00.',
        },
        {
          atMs: 2600,
          phase: 'focus',
          tag: '[Timebox: 00:12 left | 15–70% Focus]',
          text: 'Drill 1 complete: orders INNER JOIN users returns matched rows only. Moving straight to Drill 2 (unmatched rows).',
        },
        {
          atMs: 6800,
          phase: 'focus',
          tag: '[Timebox: 00:08 left | 15–70% Focus]',
          text: 'Drill 2 complete: LEFT JOIN ... WHERE o.id IS NULL finds users with zero orders. Parked query-planner tuning for later.',
        },
        {
          atMs: 10800,
          phase: 'wrapup',
          tag: '[Timebox: 00:04 left | 70–90% Wrap-Up]',
          text: 'Wrap-Up: Running rapid 3-question recall check — 3/3 nailed! Locking your 3-bullet SQL cheatsheet.',
        },
        {
          atMs: 13600,
          phase: 'final',
          tag: '[Timebox: 00:01 left | 90–100% Finalization]',
          text: 'Queuing 24h spaced-repetition Relay check-in and preparing final summary...',
        },
        {
          atMs: 15000,
          phase: 'expired',
          tag: '00:00 Auto-Send → [Timebox: EXPIRED]',
          text: 'Hard stop enforced! 3/3 recall quiz passed + cheatsheet saved + 24h review ping scheduled via Timebox Relay.',
        },
      ],
    },
    'landing-page': {
      id: 'landing-page',
      name: 'Ship Landing Page',
      realWorldLabel: '15m Real-World Sprint',
      relayTarget: 'Phone + Watch · Launch Follow-Up Ping',
      deliverable:
        'Shipped above-the-fold hero copy, 3-tier pricing CTA, and responsive HTML/CSS ready to deploy.',
      vanillaSteps: [
        {
          atMs: 400,
          type: 'normal',
          tag: '00:01 · Vanilla AI',
          text: 'Let us begin with a complete 12-stage brand archetype discovery workshop and 25 mission statement variations...',
        },
        {
          atMs: 3600,
          type: 'tangent',
          tag: '00:04 · Tangent Drift',
          text: 'Should we build a custom WebGL 3D shader background and debate Next.js vs. Astro vs. SvelteKit routing first?',
        },
        {
          atMs: 7400,
          type: 'tangent',
          tag: '00:08 · Scope Creep',
          text: 'Here are 18 color palettes, 10 typography pairings, and a 400-word essay on conversion psychology...',
        },
        {
          atMs: 11600,
          type: 'tangent',
          tag: '00:12 · Still Brainstorming',
          text: 'We still have not written the hero headline or HTML, so let me generate 15 more tagline drafts...',
        },
        {
          atMs: 15000,
          type: 'overrun',
          tag: '+00:05 OVERRUN · Nothing Shipped',
          text: 'Overrun! 30 brainstormed slogans, zero lines of deployable HTML/CSS, and launch window missed.',
        },
      ],
      timeboxSteps: [
        {
          atMs: 250,
          phase: 'roadmap',
          tag: '[Timebox: 00:15 left | 0–15% Roadmap]',
          text: 'Goal locked: ship 1 crisp hero, 3 benefit cards, and 1 primary CTA in plain HTML/CSS. No framework detours.',
        },
        {
          atMs: 2600,
          phase: 'focus',
          tag: '[Timebox: 00:12 left | 15–70% Focus]',
          text: 'Hero locked: sharp value-prop headline + subcopy + 1-click CTA button. Parked 3D animations to backlog.',
        },
        {
          atMs: 6800,
          phase: 'focus',
          tag: '[Timebox: 00:08 left | 15–70% Focus]',
          text: 'Responsive CSS grid & social-proof strip written and verified at 1280px desktop + 390px mobile.',
        },
        {
          atMs: 10800,
          phase: 'wrapup',
          tag: '[Timebox: 00:04 left | 70–90% Wrap-Up]',
          text: 'Wrap-Up: Cutting secondary FAQ accordion to protect deadline. Finalizing OpenGraph meta tags & CTA link.',
        },
        {
          atMs: 13600,
          phase: 'final',
          tag: '[Timebox: 00:01 left | 90–100% Finalization]',
          text: 'Packaging final index.html snippet & post-launch Relay reminder...',
        },
        {
          atMs: 15000,
          phase: 'expired',
          tag: '00:00 Auto-Send → [Timebox: EXPIRED]',
          text: 'Hard stop enforced! Hero + responsive grid + CTA shipped and ready to deploy. TIMEBOXED Sprint Receipt ready.',
        },
      ],
    },
  };

  const simPresetBtns = Array.from(document.querySelectorAll('.speedrun-preset-btn[data-sim-preset]'));
  const simRunBtn = document.getElementById('sim-run-btn');
  const simResetBtn = document.getElementById('sim-reset-btn');
  const simRelayToast = document.getElementById('sim-relay-toast');
  const simRelayDetail = document.getElementById('sim-relay-detail');
  const simVanillaCol = document.querySelector('.sim-col-vanilla');
  const simTbCol = document.querySelector('.sim-col-timebox');
  const simVanillaClock = document.getElementById('sim-vanilla-clock');
  const simVanillaBadge = document.getElementById('sim-vanilla-badge');
  const simVanillaBar = document.getElementById('sim-vanilla-bar');
  const simVanillaFeed = document.getElementById('sim-vanilla-feed');
  const simVanillaFooter = document.getElementById('sim-vanilla-footer');
  const simTbClock = document.getElementById('sim-tb-clock');
  const simTbBadge = document.getElementById('sim-tb-badge');
  const simTbFeed = document.getElementById('sim-tb-feed');
  const simTbFooter = document.getElementById('sim-tb-footer');
  const simFillRoadmap = document.getElementById('sim-fill-roadmap');
  const simFillFocus = document.getElementById('sim-fill-focus');
  const simFillWrapup = document.getElementById('sim-fill-wrapup');
  const simFillFinal = document.getElementById('sim-fill-final');
  const simLegendEls = Array.from(document.querySelectorAll('[data-sim-legend]'));
  const simReceiptCard = document.getElementById('sim-receipt-card');
  const simReceiptDuration = document.getElementById('sim-receipt-duration');
  const simReceiptGoal = document.getElementById('sim-receipt-goal');
  const simReceiptPhases = document.getElementById('sim-receipt-phases');
  const simReceiptRelay = document.getElementById('sim-receipt-relay');
  const simReceiptDeliverable = document.getElementById('sim-receipt-deliverable');
  const simShareXBtn = document.getElementById('sim-share-x-btn');
  const simDownloadPngBtn = document.getElementById('sim-download-png-btn');
  const simReceiptStatus = document.getElementById('sim-receipt-status');

  let activeSimPresetKey = 'auth-bug';
  let simRunId = 0;
  let simState = 'idle'; // 'idle' | 'running' | 'completed'
  let simRafId = null;
  let simOverrunTimer = null;

  function formatMmSs(totalSeconds) {
    const clamped = Math.max(0, Math.floor(totalSeconds));
    const mins = String(Math.floor(clamped / 60)).padStart(2, '0');
    const secs = String(clamped % 60).padStart(2, '0');
    return `${mins}:${secs}`;
  }

  function clearSimTimers() {
    if (simRafId !== null) {
      window.cancelAnimationFrame(simRafId);
      simRafId = null;
    }
    if (simOverrunTimer !== null) {
      window.clearInterval(simOverrunTimer);
      simOverrunTimer = null;
    }
  }

  function appendSimMessage(container, { tag, text, className }) {
    if (!container) return;
    const item = document.createElement('div');
    item.className = `sim-msg ${className}`;
    const tagEl = document.createElement('span');
    tagEl.className = 'sim-msg-tag';
    tagEl.textContent = tag;
    const bodyEl = document.createElement('div');
    bodyEl.textContent = text;
    item.appendChild(tagEl);
    item.appendChild(bodyEl);
    container.appendChild(item);
    container.scrollTop = container.scrollHeight;
  }

  function setSimSegmentedProgress(pct) {
    const p = Math.max(0, Math.min(100, pct));
    const roadmapFill = Math.min(100, (p / 15) * 100);
    const focusFill = p <= 15 ? 0 : Math.min(100, ((p - 15) / 55) * 100);
    const wrapupFill = p <= 70 ? 0 : Math.min(100, ((p - 70) / 20) * 100);
    const finalFill = p <= 90 ? 0 : Math.min(100, ((p - 90) / 10) * 100);

    if (simFillRoadmap) simFillRoadmap.style.width = `${roadmapFill}%`;
    if (simFillFocus) simFillFocus.style.width = `${focusFill}%`;
    if (simFillWrapup) simFillWrapup.style.width = `${wrapupFill}%`;
    if (simFillFinal) simFillFinal.style.width = `${finalFill}%`;
  }

  function updateSimPhaseUi(pct, isExpired = false) {
    if (!simTbBadge) return;
    simTbBadge.className = 'sim-phase-badge';
    let activePhase = 'roadmap';

    if (isExpired) {
      simTbBadge.classList.add('sim-badge-expired');
      simTbBadge.textContent = '00:00 Auto-Send · [Timebox: EXPIRED]';
      activePhase = 'final';
    } else if (pct >= 90) {
      simTbBadge.classList.add('sim-badge-final');
      simTbBadge.textContent = '90–100% Finalization';
      activePhase = 'final';
    } else if (pct >= 70) {
      simTbBadge.classList.add('sim-badge-wrapup');
      simTbBadge.textContent = '70–90% Wrap-Up';
      activePhase = 'wrapup';
    } else if (pct >= 15) {
      simTbBadge.classList.add('sim-badge-focus');
      simTbBadge.textContent = '15–70% Focus';
      activePhase = 'focus';
    } else {
      simTbBadge.classList.add('sim-badge-roadmap');
      simTbBadge.textContent = '0–15% Roadmap';
      activePhase = 'roadmap';
    }

    simLegendEls.forEach((el) => {
      el.classList.toggle('is-active', el.dataset.simLegend === activePhase);
    });
  }

  function buildSimShareOnXUrl(preset) {
    const text = [
      `⏱ Just watched Timebox 2.0 finish "${preset.name}" on a 00:00 Hard Stop (while Vanilla AI blew past into +00:05 OVERRUN).`,
      `✓ ${preset.deliverable}`,
      '',
      'Try the 15s live simulator:',
      'https://prataykarali.github.io/timebox/',
      'https://github.com/prataykarali/timebox',
    ].join('\n');
    return `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
  }

  function populateSimReceipt(preset) {
    if (simReceiptGoal) simReceiptGoal.textContent = preset.name;
    if (simReceiptDuration) {
      simReceiptDuration.textContent = `15s Simulated · ${preset.realWorldLabel}`;
    }
    if (simReceiptPhases) {
      simReceiptPhases.textContent = '4/4 (Roadmap → Focus → Wrap-Up → 00:00 Auto-Send)';
    }
    if (simReceiptRelay) {
      simReceiptRelay.textContent = `📱⌚ Delivered (${preset.relayTarget})`;
    }
    if (simReceiptDeliverable) {
      simReceiptDeliverable.textContent = preset.deliverable;
    }
    if (simShareXBtn) {
      simShareXBtn.href = buildSimShareOnXUrl(preset);
    }
    if (simRelayDetail) {
      simRelayDetail.innerHTML = `<code>timebox.session.expired</code> fired for <strong>${preset.name}</strong> — ping delivered to ${preset.relayTarget} with 1-tap <code>resume_link</code>.`;
    }
  }

  function renderSimReceiptPng(preset) {
    const logicalW = 1200;
    const logicalH = 675;
    const scale = 2; // High-DPI 2400x1350 output
    const canvas = document.createElement('canvas');
    canvas.width = logicalW * scale;
    canvas.height = logicalH * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.scale(scale, scale);

    const fontSans = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif';
    const fontMono = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

    function roundRect(x, y, w, h, r) {
      const radius = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.lineTo(x + w - radius, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
      ctx.lineTo(x + w, y + h - radius);
      ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
      ctx.lineTo(x + radius, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
      ctx.lineTo(x, y + radius);
      ctx.quadraticCurveTo(x, y, x + radius, y);
      ctx.closePath();
    }

    function drawWrappedText(text, x, y, maxWidth, lineHeight, maxLines) {
      const words = String(text || '').split(/\s+/);
      let line = '';
      let linesDrawn = 0;
      for (let i = 0; i < words.length; i += 1) {
        const testLine = line ? `${line} ${words[i]}` : words[i];
        if (ctx.measureText(testLine).width > maxWidth && line) {
          linesDrawn += 1;
          if (linesDrawn >= maxLines) {
            ctx.fillText(`${line.slice(0, Math.max(1, line.length - 1))}…`, x, y);
            return y + lineHeight;
          }
          ctx.fillText(line, x, y);
          line = words[i];
          y += lineHeight;
        } else {
          line = testLine;
        }
      }
      if (line) {
        ctx.fillText(line, x, y);
      }
      return y + lineHeight;
    }

    // Background gradient
    const bg = ctx.createLinearGradient(0, 0, logicalW, logicalH);
    bg.addColorStop(0, '#070b14');
    bg.addColorStop(0.55, '#0e172a');
    bg.addColorStop(1, '#121f3b');
    ctx.fillStyle = bg;
    roundRect(0, 0, logicalW, logicalH, 28);
    ctx.fill();

    // Ambient brand glows
    const glowSky = ctx.createRadialGradient(180, 70, 10, 180, 70, 500);
    glowSky.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
    glowSky.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glowSky;
    ctx.fillRect(0, 0, logicalW, logicalH);

    const glowGreen = ctx.createRadialGradient(1040, 120, 10, 1040, 120, 480);
    glowGreen.addColorStop(0, 'rgba(16, 185, 129, 0.2)');
    glowGreen.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = glowGreen;
    ctx.fillRect(0, 0, logicalW, logicalH);

    // Outer card border
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
    ctx.lineWidth = 2.5;
    roundRect(2, 2, logicalW - 4, logicalH - 4, 26);
    ctx.stroke();

    // Brand mark
    const markGrad = ctx.createLinearGradient(56, 48, 100, 92);
    markGrad.addColorStop(0, '#38bdf8');
    markGrad.addColorStop(1, '#818cf8');
    ctx.fillStyle = markGrad;
    roundRect(56, 48, 44, 44, 12);
    ctx.fill();

    ctx.strokeStyle = '#070b14';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(78, 70, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(78, 64);
    ctx.lineTo(78, 70);
    ctx.lineTo(83, 73);
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 24px ${fontSans}`;
    ctx.fillText('TIMEBOX 2.0', 114, 78);

    // TIMEBOXED stamp pill
    ctx.fillStyle = 'rgba(16, 185, 129, 0.2)';
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.7)';
    ctx.lineWidth = 1.6;
    roundRect(844, 50, 300, 40, 20);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6ee7b7';
    ctx.font = `800 15px ${fontMono}`;
    ctx.textAlign = 'center';
    ctx.fillText('✓ TIMEBOXED · 00:00 HARD STOP', 994, 75);
    ctx.textAlign = 'left';

    // Subtitle + Goal
    ctx.fillStyle = '#7dd3fc';
    ctx.font = `700 15px ${fontMono}`;
    ctx.fillText(`15s SIMULATED SPEEDRUN  •  ${preset.realWorldLabel.toUpperCase()}`, 56, 138);

    ctx.fillStyle = '#ffffff';
    ctx.font = `800 44px ${fontSans}`;
    ctx.fillText(preset.name, 56, 194);

    // 4-phase progress bar (15 / 55 / 20 / 10)
    const segs = [
      { label: '0–15% Roadmap', color: '#38bdf8', weight: 15 },
      { label: '15–70% Focus', color: '#818cf8', weight: 55 },
      { label: '70–90% Wrap-Up', color: '#f59e0b', weight: 20 },
      { label: '90–100% Hard Stop', color: '#f43f5e', weight: 10 },
    ];
    const barX = 56;
    const barY = 230;
    const barW = 1088;
    const gap = 8;
    const usableW = barW - gap * 3;
    let cx = barX;
    segs.forEach((seg) => {
      const w = Math.round((usableW * seg.weight) / 100);
      ctx.fillStyle = seg.color;
      roundRect(cx, barY, w, 14, 7);
      ctx.fill();
      cx += w + gap;
    });

    ctx.font = `700 14px ${fontMono}`;
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText('✓ 0–15% Roadmap', 56, 268);
    ctx.fillStyle = '#a5b4fc';
    ctx.fillText('✓ 15–70% Focus', 280, 268);
    ctx.fillStyle = '#fcd34d';
    ctx.fillText('✓ 70–90% Wrap-Up', 760, 268);
    ctx.fillStyle = '#fda4af';
    ctx.textAlign = 'right';
    ctx.fillText('✓ 00:00 Auto-Send', 1144, 268);
    ctx.textAlign = 'left';

    // Receipt detail boxes
    ctx.fillStyle = 'rgba(10, 16, 29, 0.85)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.4;
    roundRect(56, 296, 1088, 252, 16);
    ctx.fill();
    ctx.stroke();

    // Deliverable row
    ctx.fillStyle = '#94a3b8';
    ctx.font = `700 13px ${fontMono}`;
    ctx.fillText('SHIPPED DELIVERABLE', 84, 334);
    ctx.fillStyle = '#f8fafc';
    ctx.font = `600 24px ${fontSans}`;
    drawWrappedText(preset.deliverable, 84, 372, 1030, 34, 2);

    // Divider
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.beginPath();
    ctx.moveTo(84, 434);
    ctx.lineTo(1116, 434);
    ctx.stroke();

    // Bottom 2 columns inside box: Relay + Vanilla comparison
    ctx.fillStyle = '#94a3b8';
    ctx.font = `700 13px ${fontMono}`;
    ctx.fillText('TIMEBOX RELAY STATUS', 84, 468);
    ctx.fillStyle = '#6ee7b7';
    ctx.font = `700 19px ${fontSans}`;
    ctx.fillText(`Delivered · ${preset.relayTarget}`, 84, 502);

    ctx.fillStyle = '#94a3b8';
    ctx.font = `700 13px ${fontMono}`;
    ctx.fillText('VS. VANILLA AI', 640, 468);
    ctx.fillStyle = '#fda4af';
    ctx.font = `700 19px ${fontSans}`;
    ctx.fillText('+00:05 OVERRUN · 0 Deliverables Shipped', 640, 502);

    // Footer
    ctx.fillStyle = '#94a3b8';
    ctx.font = `600 16px ${fontSans}`;
    ctx.fillText('prataykarali.github.io/timebox  •  github.com/prataykarali/timebox', 56, 616);

    ctx.fillStyle = '#64748b';
    ctx.font = `700 15px ${fontMono}`;
    ctx.textAlign = 'right';
    ctx.fillText('[Timebox: EXPIRED] · Zero Rambling', 1144, 616);
    ctx.textAlign = 'left';

    return canvas;
  }

  function resetSimulator(presetKey = activeSimPresetKey) {
    simRunId += 1;
    clearSimTimers();
    simState = 'idle';
    activeSimPresetKey = SIM_PRESETS[presetKey] ? presetKey : 'auth-bug';
    const preset = SIM_PRESETS[activeSimPresetKey];

    simPresetBtns.forEach((btn) => {
      const active = btn.dataset.simPreset === activeSimPresetKey;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    if (simRunBtn) {
      simRunBtn.textContent = '▶ Run 15s Live Demo';
      simRunBtn.classList.remove('is-running');
    }
    if (simResetBtn) simResetBtn.hidden = true;
    if (simRelayToast) simRelayToast.hidden = true;
    if (simReceiptCard) simReceiptCard.hidden = true;
    if (simReceiptStatus) simReceiptStatus.textContent = '';

    if (simVanillaCol) simVanillaCol.classList.remove('is-overrun');
    if (simTbCol) simTbCol.classList.remove('is-complete');

    if (simVanillaClock) {
      simVanillaClock.textContent = '00:00';
      simVanillaClock.classList.remove('is-overrun');
    }
    if (simVanillaBadge) {
      simVanillaBadge.className = 'sim-phase-badge sim-badge-idle';
      simVanillaBadge.textContent = 'Idle · No Deadline';
    }
    if (simVanillaBar) simVanillaBar.style.width = '0%';
    if (simVanillaFeed) {
      simVanillaFeed.innerHTML = `<p class="sim-empty-note">Preset: <strong>${preset.name}</strong> — press <strong>Run 15s Live Demo</strong> to watch Vanilla AI drift off-topic with no clock.</p>`;
    }
    if (simVanillaFooter) {
      simVanillaFooter.innerHTML = '<span>Status: Waiting to start — no hard stop configured.</span>';
    }

    if (simTbClock) {
      simTbClock.textContent = '00:15';
      simTbClock.classList.remove('is-expired');
    }
    updateSimPhaseUi(0, false);
    if (simTbBadge) simTbBadge.textContent = 'Ready · 0–15% Roadmap';
    setSimSegmentedProgress(0);

    if (simTbFeed) {
      simTbFeed.innerHTML = `<p class="sim-empty-note">Preset: <strong>${preset.name}</strong> (${preset.realWorldLabel}) — Timebox 2.0 will step through all 4 phases and fire <code>[Timebox: EXPIRED]</code> at <code>00:00</code>.</p>`;
    }
    if (simTbFooter) {
      simTbFooter.innerHTML =
        '<span>Ready: Click &ldquo;Run 15s Live Demo&rdquo; to watch all 4 phases + 00:00 Auto-Send.</span>';
    }

    populateSimReceipt(preset);
  }

  function finishSimulator(runId, preset) {
    if (runId !== simRunId) return;
    clearSimTimers();
    simState = 'completed';

    if (simRunBtn) {
      simRunBtn.textContent = '↺ Replay 15s Demo';
      simRunBtn.classList.remove('is-running');
    }
    if (simResetBtn) simResetBtn.hidden = false;

    // Finalize Timebox 2.0 column at 00:00
    if (simTbClock) {
      simTbClock.textContent = '00:00';
      simTbClock.classList.add('is-expired');
    }
    setSimSegmentedProgress(100);
    updateSimPhaseUi(100, true);
    if (simTbCol) simTbCol.classList.add('is-complete');
    if (simTbFooter) {
      simTbFooter.innerHTML =
        '<span>✓ Auto-Sent <code>[Timebox: EXPIRED]</code> at 00:00 · Deliverable shipped &amp; Relay alert fired.</span>';
    }

    // Fire simulated Timebox Relay alert toast & reveal TIMEBOXED Sprint Receipt
    populateSimReceipt(preset);
    if (simRelayToast) simRelayToast.hidden = false;
    if (simReceiptCard) simReceiptCard.hidden = false;

    // Push Vanilla AI past 00:00 into +00:05 OVERRUN
    if (simVanillaCol) simVanillaCol.classList.add('is-overrun');
    if (simVanillaClock) simVanillaClock.classList.add('is-overrun');
    if (simVanillaBadge) {
      simVanillaBadge.className = 'sim-phase-badge sim-badge-overrun';
      simVanillaBadge.textContent = '+00:05 OVERRUN';
    }
    if (simVanillaBar) simVanillaBar.style.width = '100%';
    if (simVanillaFooter) {
      simVanillaFooter.innerHTML =
        '<span>✗ Overrun (+00:05) — still rambling with no concrete deliverable shipped.</span>';
    }

    let overrunSec = 1;
    if (simVanillaClock) simVanillaClock.textContent = '+00:01 OVERRUN';
    simOverrunTimer = window.setInterval(() => {
      if (runId !== simRunId) {
        clearSimTimers();
        return;
      }
      overrunSec += 1;
      if (simVanillaClock) {
        simVanillaClock.textContent = `+00:0${Math.min(SIM_OVERRUN_SECONDS, overrunSec)} OVERRUN`;
      }
      if (overrunSec >= SIM_OVERRUN_SECONDS) {
        window.clearInterval(simOverrunTimer);
        simOverrunTimer = null;
      }
    }, 260);
  }

  function startSimulator() {
    const preset = SIM_PRESETS[activeSimPresetKey] || SIM_PRESETS['auth-bug'];
    resetSimulator(activeSimPresetKey);

    const runId = simRunId;
    simState = 'running';

    if (simRunBtn) {
      simRunBtn.textContent = '⏹ Stop Simulation';
      simRunBtn.classList.add('is-running');
    }
    if (simResetBtn) simResetBtn.hidden = false;
    if (simVanillaFeed) simVanillaFeed.innerHTML = '';
    if (simTbFeed) simTbFeed.innerHTML = '';
    if (simVanillaBadge) {
      simVanillaBadge.className = 'sim-phase-badge sim-badge-wrapup';
      simVanillaBadge.textContent = 'Rambling · No Clock';
    }
    if (simVanillaFooter) {
      simVanillaFooter.innerHTML = '<span>Streaming unbounded response (zero time awareness)...</span>';
    }
    if (simTbFooter) {
      simTbFooter.innerHTML = '<span>Live 15s countdown running — pacing through 4 deterministic phases...</span>';
    }

    const startTime = performance.now();
    let vanillaIdx = 0;
    let tbIdx = 0;

    function tick(now) {
      if (runId !== simRunId) return;
      const elapsedMs = Math.max(0, now - startTime);
      const clampedMs = Math.min(SIM_DURATION_MS, elapsedMs);
      const pct = (clampedMs / SIM_DURATION_MS) * 100;
      const remainingSec = Math.ceil((SIM_DURATION_MS - clampedMs) / 1000);
      const elapsedSec = Math.floor(clampedMs / 1000);

      // Update clocks & bars
      if (simVanillaClock) simVanillaClock.textContent = formatMmSs(elapsedSec);
      if (simVanillaBar) simVanillaBar.style.width = `${Math.min(100, pct)}%`;
      if (simTbClock) simTbClock.textContent = formatMmSs(remainingSec);
      setSimSegmentedProgress(pct);
      updateSimPhaseUi(pct, false);

      // Stream Vanilla AI messages
      while (
        vanillaIdx < preset.vanillaSteps.length &&
        elapsedMs >= preset.vanillaSteps[vanillaIdx].atMs
      ) {
        const step = preset.vanillaSteps[vanillaIdx];
        const cls =
          step.type === 'overrun'
            ? 'sim-msg-vanilla is-overrun'
            : step.type === 'tangent'
              ? 'sim-msg-vanilla is-tangent'
              : 'sim-msg-vanilla';
        appendSimMessage(simVanillaFeed, { tag: step.tag, text: step.text, className: cls });
        vanillaIdx += 1;
      }

      // Stream Timebox 2.0 messages
      while (tbIdx < preset.timeboxSteps.length && elapsedMs >= preset.timeboxSteps[tbIdx].atMs) {
        const step = preset.timeboxSteps[tbIdx];
        appendSimMessage(simTbFeed, {
          tag: step.tag,
          text: step.text,
          className: `sim-msg-${step.phase}`,
        });
        tbIdx += 1;
      }

      if (elapsedMs >= SIM_DURATION_MS) {
        // Flush any remaining messages scheduled at 15000ms
        while (vanillaIdx < preset.vanillaSteps.length) {
          const step = preset.vanillaSteps[vanillaIdx];
          appendSimMessage(simVanillaFeed, {
            tag: step.tag,
            text: step.text,
            className: 'sim-msg-vanilla is-overrun',
          });
          vanillaIdx += 1;
        }
        while (tbIdx < preset.timeboxSteps.length) {
          const step = preset.timeboxSteps[tbIdx];
          appendSimMessage(simTbFeed, {
            tag: step.tag,
            text: step.text,
            className: `sim-msg-${step.phase}`,
          });
          tbIdx += 1;
        }
        finishSimulator(runId, preset);
        return;
      }

      simRafId = window.requestAnimationFrame(tick);
    }

    simRafId = window.requestAnimationFrame(tick);
  }

  simPresetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextKey = btn.dataset.simPreset;
      if (!nextKey || !SIM_PRESETS[nextKey]) return;
      resetSimulator(nextKey);
    });
  });

  if (simRunBtn) {
    simRunBtn.addEventListener('click', () => {
      if (simState === 'running') {
        resetSimulator(activeSimPresetKey);
      } else {
        startSimulator();
      }
    });
  }

  if (simResetBtn) {
    simResetBtn.addEventListener('click', () => {
      resetSimulator(activeSimPresetKey);
    });
  }

  if (simDownloadPngBtn) {
    simDownloadPngBtn.addEventListener('click', () => {
      const preset = SIM_PRESETS[activeSimPresetKey] || SIM_PRESETS['auth-bug'];
      const canvas = renderSimReceiptPng(preset);
      if (!canvas) return;
      try {
        const dataUrl = canvas.toDataURL('image/png');
        triggerDownload(dataUrl, 'timebox-sprint-receipt.png');
        if (simReceiptStatus) {
          simReceiptStatus.textContent = '✓ Downloaded timebox-sprint-receipt.png (2400×1350 HiDPI PNG).';
          window.setTimeout(() => {
            if (simReceiptStatus.textContent.includes('timebox-sprint-receipt.png')) {
              simReceiptStatus.textContent = '';
            }
          }, 3000);
        }
      } catch {
        if (simReceiptStatus) {
          simReceiptStatus.textContent = 'Could not export PNG in this browser.';
        }
      }
    });
  }

  // Initial render
  updateQuickLauncher();
  applyQueryParamsToQuickLaunch();
  resetSimulator(activeSimPresetKey);
  renderDemo();
})();
