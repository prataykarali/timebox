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
      band: '0–25%',
      color: '#38bdf8',
    },
    focus: {
      label: 'Focus',
      band: '25–75%',
      color: '#818cf8',
    },
    wrapup: {
      label: 'Wrap-Up',
      band: '75–95%',
      color: '#f59e0b',
    },
    hard_stop: {
      label: 'Hard Stop',
      band: '100%',
      color: '#f43f5e',
    },
  };

  function getPhase(percent) {
    if (percent >= 95) return 'hard_stop';
    if (percent >= 75) return 'wrapup';
    if (percent >= 25) return 'focus';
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
  const jumpButtons = Array.from(document.querySelectorAll('.jump-btn'));
  const segments = {
    roadmap: document.querySelector('.segment.roadmap'),
    focus: document.querySelector('.segment.focus'),
    wrapup: document.querySelector('.segment.wrapup'),
    hard_stop: document.querySelector('.segment.hardstop'),
  };

  let playTimer = null;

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
    scenarioSelect.addEventListener('change', renderDemo);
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
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const area = document.createElement('textarea');
        area.value = text;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        document.body.removeChild(area);
      }
      button.textContent = '✓ Copied!';
      button.classList.add('copied');
      window.setTimeout(() => {
        button.textContent = original;
        button.classList.remove('copied');
      }, 1800);
    } catch {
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

  // Initial render
  renderDemo();
})();
