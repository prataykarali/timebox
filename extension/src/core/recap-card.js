/**
 * Shareable "Sprint Recap Card" Generator (Canvas PNG + Clean SVG + Social Share Helpers)
 * Zero external dependencies — works natively in Chrome MV3 Extension and Node/Vitest.
 */

export const RECAP_CARD_WIDTH = 1200;
export const RECAP_CARD_HEIGHT = 630;
export const RECAP_BRAND_FOOTER = 'Powered by Timebox • prataykarali.github.io/timebox';

const CLIENT_DISPLAY = Object.freeze({
  chatgpt: 'ChatGPT',
  claude: 'Claude',
  gemini: 'Gemini',
  vscode: 'VS Code',
  cli: 'Timebox CLI',
});

const PHASE_SEGMENTS = Object.freeze([
  { id: 'roadmap', label: '15%', name: 'Roadmap', color: '#38bdf8', weight: 15 },
  { id: 'focus', label: '70%', name: 'Focus', color: '#818cf8', weight: 55 },
  { id: 'wrapup', label: '90%', name: 'Wrap-up', color: '#f59e0b', weight: 20 },
  { id: 'finalization', label: '100% Hard Stop', name: 'Finalization', color: '#f43f5e', weight: 10 },
]);

/**
 * Normalizes user/session input into clean Sprint Recap Card fields.
 * @param {object} [input]
 */
export function normalizeRecapData(input = {}) {
  const durationNum = Number(input.durationMinutes);
  const durationMinutes =
    Number.isFinite(durationNum) && durationNum >= 1 && durationNum <= 1440
      ? Math.round(durationNum)
      : 25;

  const rawTitle = String(input.title || '').trim();
  const title = (rawTitle || 'Deep Work Sprint').slice(0, 72);

  const rawClient = String(input.client || 'chatgpt').trim().toLowerCase();
  const clientLabel = CLIENT_DISPLAY[rawClient] || (rawClient ? rawClient.slice(0, 24) : 'ChatGPT');

  let rawMilestones = [];
  if (Array.isArray(input.milestones)) {
    rawMilestones = input.milestones;
  } else if (typeof input.milestones === 'string') {
    rawMilestones = input.milestones.split('\n');
  }

  const milestones = rawMilestones
    .map((item) => String(item || '').replace(/^[•\-✓✔*\s]+/, '').trim())
    .filter(Boolean)
    .slice(0, 3)
    .map((item) => item.slice(0, 96));

  if (milestones.length === 0) {
    milestones.push(
      `Locked goal & roadmap for ${title}`,
      'Completed focused interactive sprint chunks without drift',
      'Stopped cleanly at 00:00 with a Continue-in-New-Chat handoff',
    );
  }

  const percentNum = Number(input.percentElapsed);
  const percentElapsed =
    Number.isFinite(percentNum) && percentNum >= 0
      ? Math.min(100, Math.round(percentNum))
      : 100;

  const dateLabel =
    String(input.dateLabel || '').trim() ||
    new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

  return {
    title,
    durationMinutes,
    headline: `${durationMinutes}m ${title}`,
    client: rawClient,
    clientLabel,
    milestones,
    percentElapsed,
    dateLabel,
    footer: RECAP_BRAND_FOOTER,
  };
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function truncateText(str, maxChars) {
  const s = String(str || '').trim();
  if (s.length <= maxChars) return s;
  return `${s.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

/**
 * Generates a clean, standalone 1200x630 SVG Sprint Recap Card.
 * @param {object} [input]
 * @returns {string}
 */
export function buildRecapSvg(input = {}) {
  const data = normalizeRecapData(input);
  const titleText = escapeXml(truncateText(data.title, 44));
  const durationBadge = escapeXml(`${data.durationMinutes}m SPRINT`);
  const clientBadge = escapeXml(data.clientLabel);
  const dateText = escapeXml(data.dateLabel);
  const statusText = data.percentElapsed >= 100 ? '100% HARD STOP' : `${data.percentElapsed}% COMPLETE`;

  // Progress bar geometry
  const barX = 64;
  const barY = 264;
  const barW = 1072;
  const barH = 14;
  const gap = 8;
  const usableW = barW - gap * 3;
  let cursorX = barX;
  const segRects = PHASE_SEGMENTS.map((seg) => {
    const w = Math.round((usableW * seg.weight) / 100);
    const rect = `<rect x="${cursorX}" y="${barY}" width="${w}" height="${barH}" rx="7" fill="${seg.color}" />`;
    cursorX += w + gap;
    return rect;
  }).join('\n    ');

  const milestoneRows = data.milestones
    .map((m, idx) => {
      const y = 368 + idx * 54;
      const safe = escapeXml(truncateText(m, 76));
      return `
    <g transform="translate(64, ${y})">
      <rect x="0" y="-22" width="28" height="28" rx="8" fill="rgba(16, 185, 129, 0.16)" stroke="rgba(16, 185, 129, 0.45)" stroke-width="1.5" />
      <path d="M8 -8 L12.5 -3.5 L20 -12" fill="none" stroke="#34d399" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
      <text x="42" y="-1" fill="#e2e8f0" font-family="Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif" font-size="22" font-weight="500">${safe}</text>
    </g>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${RECAP_CARD_WIDTH}" height="${RECAP_CARD_HEIGHT}" viewBox="0 0 ${RECAP_CARD_WIDTH} ${RECAP_CARD_HEIGHT}" role="img" aria-label="Timebox Sprint Recap Card: ${escapeXml(data.headline)}">
  <defs>
    <linearGradient id="tb-bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#070b14" />
      <stop offset="55%" stop-color="#0e172a" />
      <stop offset="100%" stop-color="#111c34" />
    </linearGradient>
    <radialGradient id="tb-glow-sky" cx="15%" cy="10%" r="50%">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.22" />
      <stop offset="100%" stop-color="#38bdf8" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="tb-glow-rose" cx="90%" cy="15%" r="48%">
      <stop offset="0%" stop-color="#f43f5e" stop-opacity="0.18" />
      <stop offset="100%" stop-color="#f43f5e" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="tb-brand-grad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#38bdf8" />
      <stop offset="100%" stop-color="#818cf8" />
    </linearGradient>
  </defs>

  <rect width="${RECAP_CARD_WIDTH}" height="${RECAP_CARD_HEIGHT}" rx="28" fill="url(#tb-bg)" />
  <rect width="${RECAP_CARD_WIDTH}" height="${RECAP_CARD_HEIGHT}" rx="28" fill="url(#tb-glow-sky)" />
  <rect width="${RECAP_CARD_WIDTH}" height="${RECAP_CARD_HEIGHT}" rx="28" fill="url(#tb-glow-rose)" />
  <rect x="1.5" y="1.5" width="${RECAP_CARD_WIDTH - 3}" height="${RECAP_CARD_HEIGHT - 3}" rx="27" fill="none" stroke="rgba(148, 163, 184, 0.25)" stroke-width="2" />

  <!-- Top Bar -->
  <g transform="translate(64, 54)">
    <rect x="0" y="0" width="44" height="44" rx="12" fill="url(#tb-brand-grad)" />
    <circle cx="22" cy="23" r="11" fill="none" stroke="#070b14" stroke-width="2.6" />
    <path d="M22 17 L22 23 L26.5 25.5" fill="none" stroke="#070b14" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
    <text x="58" y="30" fill="#f8fafc" font-family="Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif" font-size="24" font-weight="800" letter-spacing="-0.02em">TIMEBOX</text>

    <rect x="196" y="6" width="132" height="32" rx="16" fill="rgba(56, 189, 248, 0.14)" stroke="rgba(56, 189, 248, 0.4)" stroke-width="1.2" />
    <text x="262" y="27" text-anchor="middle" fill="#7dd3fc" font-family="Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif" font-size="14" font-weight="700">${clientBadge}</text>

    <rect x="854" y="4" width="218" height="36" rx="18" fill="rgba(244, 63, 94, 0.18)" stroke="rgba(244, 63, 94, 0.55)" stroke-width="1.5" />
    <circle cx="876" cy="22" r="5" fill="#f43f5e" />
    <text x="971" y="27" text-anchor="middle" fill="#fda4af" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" font-weight="700" letter-spacing="0.04em">${statusText}</text>
  </g>

  <!-- Sprint Duration & Title -->
  <g transform="translate(64, 154)">
    <rect x="0" y="-26" width="142" height="32" rx="8" fill="rgba(129, 140, 248, 0.18)" stroke="rgba(129, 140, 248, 0.45)" stroke-width="1.2" />
    <text x="71" y="-5" text-anchor="middle" fill="#a5b4fc" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" font-weight="700">${durationBadge}</text>
    <text x="160" y="-5" fill="#94a3b8" font-family="Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif" font-size="16" font-weight="500">Completed ${dateText}</text>
    <text x="0" y="54" fill="#ffffff" font-family="Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif" font-size="44" font-weight="800" letter-spacing="-0.03em">${titleText}</text>
  </g>

  <!-- 4-Phase Completion Bar -->
  <g>
    ${segRects}
    <text x="64" y="302" fill="#7dd3fc" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" font-weight="700">15% Roadmap</text>
    <text x="274" y="302" fill="#a5b4fc" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" font-weight="700">• 70% Focus</text>
    <text x="760" y="302" fill="#fcd34d" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" font-weight="700">• 90% Wrap-up</text>
    <text x="1136" y="302" text-anchor="end" fill="#fda4af" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" font-weight="700">• 100% Hard Stop</text>
  </g>

  <!-- Milestones / Takeaways -->
  <line x1="64" y1="324" x2="1136" y2="324" stroke="rgba(148, 163, 184, 0.16)" stroke-width="1.5" />
  ${milestoneRows}

  <!-- Branding Footer -->
  <line x1="64" y1="546" x2="1136" y2="546" stroke="rgba(148, 163, 184, 0.16)" stroke-width="1.5" />
  <text x="64" y="586" fill="#94a3b8" font-family="Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif" font-size="17" font-weight="600">${escapeXml(data.footer)}</text>
  <text x="1136" y="586" text-anchor="end" fill="#64748b" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="15" font-weight="600">00:00 · Zero Drift</text>
</svg>`;
}

/**
 * Draws the 1200x630 Sprint Recap Card directly onto an HTML5 Canvas 2D context.
 * @param {HTMLCanvasElement} canvas
 * @param {object} [input]
 */
export function renderRecapToCanvas(canvas, input = {}) {
  const data = normalizeRecapData(input);
  if (!canvas || typeof canvas.getContext !== 'function') {
    return data;
  }

  canvas.width = RECAP_CARD_WIDTH;
  canvas.height = RECAP_CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return data;

  const fontSans = 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const fontMono = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

  // Helper: rounded rect
  function roundRectPath(x, y, w, h, r) {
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

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, RECAP_CARD_WIDTH, RECAP_CARD_HEIGHT);
  bg.addColorStop(0, '#070b14');
  bg.addColorStop(0.55, '#0e172a');
  bg.addColorStop(1, '#111c34');
  ctx.fillStyle = bg;
  roundRectPath(0, 0, RECAP_CARD_WIDTH, RECAP_CARD_HEIGHT, 28);
  ctx.fill();

  // Subtle glows
  const skyGlow = ctx.createRadialGradient(180, 60, 10, 180, 60, 520);
  skyGlow.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
  skyGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = skyGlow;
  ctx.fillRect(0, 0, RECAP_CARD_WIDTH, RECAP_CARD_HEIGHT);

  const roseGlow = ctx.createRadialGradient(1080, 90, 10, 1080, 90, 480);
  roseGlow.addColorStop(0, 'rgba(244, 63, 94, 0.18)');
  roseGlow.addColorStop(1, 'rgba(244, 63, 94, 0)');
  ctx.fillStyle = roseGlow;
  ctx.fillRect(0, 0, RECAP_CARD_WIDTH, RECAP_CARD_HEIGHT);

  // Outer border
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 2;
  roundRectPath(1.5, 1.5, RECAP_CARD_WIDTH - 3, RECAP_CARD_HEIGHT - 3, 27);
  ctx.stroke();

  // Top bar: Brand icon + TIMEBOX
  const brandGrad = ctx.createLinearGradient(64, 54, 108, 98);
  brandGrad.addColorStop(0, '#38bdf8');
  brandGrad.addColorStop(1, '#818cf8');
  ctx.fillStyle = brandGrad;
  roundRectPath(64, 54, 44, 44, 12);
  ctx.fill();

  // Clock icon inside badge
  ctx.strokeStyle = '#070b14';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(86, 77, 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(86, 71);
  ctx.lineTo(86, 77);
  ctx.lineTo(90.5, 79.5);
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = `800 24px ${fontSans}`;
  ctx.fillText('TIMEBOX', 122, 84);

  // Client pill
  ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
  ctx.lineWidth = 1.2;
  roundRectPath(260, 60, 132, 32, 16);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7dd3fc';
  ctx.font = `700 14px ${fontSans}`;
  ctx.textAlign = 'center';
  ctx.fillText(data.clientLabel, 326, 81);

  // Status pill (100% HARD STOP)
  const statusText = data.percentElapsed >= 100 ? '100% HARD STOP' : `${data.percentElapsed}% COMPLETE`;
  ctx.fillStyle = 'rgba(244, 63, 94, 0.18)';
  ctx.strokeStyle = 'rgba(244, 63, 94, 0.55)';
  ctx.lineWidth = 1.5;
  roundRectPath(918, 58, 218, 36, 18);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f43f5e';
  ctx.beginPath();
  ctx.arc(940, 76, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fda4af';
  ctx.font = `700 14px ${fontMono}`;
  ctx.fillText(statusText, 1035, 81);
  ctx.textAlign = 'left';

  // Sprint duration badge & date
  ctx.fillStyle = 'rgba(129, 140, 248, 0.18)';
  ctx.strokeStyle = 'rgba(129, 140, 248, 0.45)';
  ctx.lineWidth = 1.2;
  roundRectPath(64, 128, 142, 32, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#a5b4fc';
  ctx.font = `700 14px ${fontMono}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${data.durationMinutes}m SPRINT`, 135, 149);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#94a3b8';
  ctx.font = `500 16px ${fontSans}`;
  ctx.fillText(`Completed ${data.dateLabel}`, 224, 149);

  // Main title
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 44px ${fontSans}`;
  ctx.fillText(truncateText(data.title, 44), 64, 208);

  // 4-phase completion bar
  const barX = 64;
  const barY = 264;
  const barW = 1072;
  const barH = 14;
  const gap = 8;
  const usableW = barW - gap * 3;
  let cursorX = barX;
  for (const seg of PHASE_SEGMENTS) {
    const w = Math.round((usableW * seg.weight) / 100);
    ctx.fillStyle = seg.color;
    roundRectPath(cursorX, barY, w, barH, 7);
    ctx.fill();
    cursorX += w + gap;
  }

  ctx.font = `700 14px ${fontMono}`;
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText('15% Roadmap', 64, 302);
  ctx.fillStyle = '#a5b4fc';
  ctx.fillText('• 70% Focus', 274, 302);
  ctx.fillStyle = '#fcd34d';
  ctx.fillText('• 90% Wrap-up', 760, 302);
  ctx.fillStyle = '#fda4af';
  ctx.textAlign = 'right';
  ctx.fillText('• 100% Hard Stop', 1136, 302);
  ctx.textAlign = 'left';

  // Divider above milestones
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(64, 324);
  ctx.lineTo(1136, 324);
  ctx.stroke();

  // Milestones
  data.milestones.forEach((m, idx) => {
    const y = 368 + idx * 54;
    ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.45)';
    ctx.lineWidth = 1.5;
    roundRectPath(64, y - 22, 28, 28, 8);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(72, y - 8);
    ctx.lineTo(76.5, y - 3.5);
    ctx.lineTo(84, y - 12);
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = `500 22px ${fontSans}`;
    ctx.fillText(truncateText(m, 76), 106, y - 1);
  });

  // Footer divider
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(64, 546);
  ctx.lineTo(1136, 546);
  ctx.stroke();

  // Footer text
  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 17px ${fontSans}`;
  ctx.fillText(data.footer, 64, 586);

  ctx.fillStyle = '#64748b';
  ctx.font = `600 15px ${fontMono}`;
  ctx.textAlign = 'right';
  ctx.fillText('00:00 · Zero Drift', 1136, 586);
  ctx.textAlign = 'left';

  return data;
}

/**
 * Builds a pre-filled X (Twitter) intent URL for sharing a completed sprint.
 * @param {object} [input]
 * @returns {string}
 */
export function buildShareOnXUrl(input = {}) {
  const data = normalizeRecapData(input);
  const topWin = data.milestones[0] ? `\n✓ ${data.milestones[0]}` : '';
  const text = `⏱ Just wrapped a ${data.durationMinutes}m "${data.title}" sprint with ${data.clientLabel} — 100% Hard Stop, zero AI rambling.${topWin}\n\nPowered by Timebox:\nhttps://prataykarali.github.io/timebox/`;
  return `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
}

/**
 * Builds clean copy-ready LinkedIn post text for a completed sprint.
 * @param {object} [input]
 * @returns {string}
 */
export function buildLinkedInPostText(input = {}) {
  const data = normalizeRecapData(input);
  const bullets = data.milestones.map((m) => `✅ ${m}`).join('\n');
  return [
    `⏱ Just completed a focused ${data.durationMinutes}-minute "${data.title}" sprint in ${data.clientLabel} using Timebox.`,
    '',
    'Key takeaways before the 100% Hard Stop:',
    bullets,
    '',
    '4-phase AI pacing (15% Roadmap • 70% Focus • 90% Wrap-up • 100% Hard Stop) keeps sessions sharp and prevents endless rambling.',
    '',
    'Try Timebox (free & open source): https://prataykarali.github.io/timebox/',
  ].join('\n');
}
