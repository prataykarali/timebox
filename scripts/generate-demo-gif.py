#!/usr/bin/env python3
"""
Reproducible high-FPS animated GIF generator for Timebox (docs/assets/timebox-demo.gif).
Renders crisp HTML/CSS frames via headless Chromium (Playwright) and assembles an
optimized, lean animated GIF via Pillow.

Usage:
  python3 scripts/generate-demo-gif.py
"""

from __future__ import annotations

import io
import os
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_GIF = REPO_ROOT / "docs" / "assets" / "timebox-demo.gif"
WIDTH = 860
HEIGHT = 500

HTML_TEMPLATE = r"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 860px;
    height: 500px;
    overflow: hidden;
    background: #070b14;
    font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    color: #f8fafc;
    -webkit-font-smoothing: antialiased;
  }

  .stage {
    position: relative;
    width: 860px;
    height: 500px;
    background:
      radial-gradient(circle at 12% 8%, rgba(56, 189, 248, 0.16), transparent 44%),
      radial-gradient(circle at 88% 12%, rgba(129, 140, 248, 0.18), transparent 45%),
      radial-gradient(circle at 82% 88%, rgba(244, 63, 94, 0.14), transparent 45%),
      #070b14;
    padding: 18px 20px 14px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  /* Browser chrome */
  .browser {
    flex: 1;
    background: rgba(14, 21, 37, 0.96);
    border: 1px solid rgba(148, 163, 184, 0.24);
    border-radius: 16px;
    box-shadow: 0 22px 54px rgba(0, 0, 0, 0.55);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    position: relative;
  }

  .chrome-bar {
    height: 40px;
    background: rgba(11, 17, 32, 0.98);
    border-bottom: 1px solid rgba(148, 163, 184, 0.16);
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 14px;
    gap: 12px;
  }

  .dots { display: flex; gap: 6px; }
  .dot { width: 10px; height: 10px; border-radius: 50%; }
  .dot.r { background: #ef4444; }
  .dot.y { background: #f59e0b; }
  .dot.g { background: #10b981; }

  .client-tabs {
    display: flex;
    gap: 6px;
    background: rgba(15, 23, 42, 0.9);
    border: 1px solid rgba(148, 163, 184, 0.16);
    border-radius: 999px;
    padding: 3px;
  }

  .client-tab {
    font-size: 11px;
    font-weight: 700;
    padding: 3px 10px;
    border-radius: 999px;
    color: #94a3b8;
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }

  .client-tab.active-chatgpt { background: rgba(16, 185, 129, 0.2); color: #6ee7b7; }
  .client-tab.active-claude { background: rgba(245, 158, 11, 0.2); color: #fcd34d; }
  .client-tab.active-gemini { background: rgba(56, 189, 248, 0.2); color: #7dd3fc; }

  .url-chip {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    color: #64748b;
  }

  .chat-body {
    flex: 1;
    padding: 18px 22px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    position: relative;
  }

  /* Segmented phase header */
  .phase-strip {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .phase-strip-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 11.5px;
  }

  .phase-strip-label {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-weight: 700;
    color: var(--accent, #38bdf8);
  }

  .phase-strip-pct {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    color: #94a3b8;
    font-weight: 600;
  }

  .seg-track {
    display: grid;
    grid-template-columns: 25fr 50fr 20fr 5fr;
    gap: 5px;
    height: 8px;
  }

  .seg {
    border-radius: 999px;
    background: rgba(148, 163, 184, 0.16);
    overflow: hidden;
    position: relative;
  }

  .seg-fill {
    height: 100%;
    border-radius: 999px;
    width: 0%;
  }

  .seg.roadmap .seg-fill { background: #38bdf8; }
  .seg.focus .seg-fill { background: #818cf8; }
  .seg.wrapup .seg-fill { background: #f59e0b; }
  .seg.hardstop .seg-fill { background: #f43f5e; }

  /* Chat bubbles */
  .user-msg {
    align-self: flex-end;
    background: rgba(56, 189, 248, 0.14);
    border: 1px solid rgba(56, 189, 248, 0.32);
    color: #e0f2fe;
    padding: 9px 14px;
    border-radius: 14px 14px 4px 14px;
    font-size: 13px;
    font-weight: 500;
    max-width: 72%;
  }

  .ai-card {
    background: rgba(18, 27, 47, 0.92);
    border: 1px solid rgba(148, 163, 184, 0.22);
    border-left: 3.5px solid var(--accent, #38bdf8);
    border-radius: 12px;
    padding: 13px 16px;
    max-width: 68%;
    display: flex;
    flex-direction: column;
    gap: 7px;
  }

  .ai-tag {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11.5px;
    font-weight: 700;
    color: var(--accent, #38bdf8);
  }

  .ai-text {
    font-size: 12.5px;
    line-height: 1.48;
    color: #e2e8f0;
  }

  .ai-list {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 5px;
    font-size: 12px;
    color: #cbd5e1;
  }

  .ai-list li strong { color: #f8fafc; }

  /* Floating Pill & Hard Stop Banner */
  .floating-stack {
    position: absolute;
    right: 18px;
    bottom: 16px;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 10px;
  }

  .hardstop-banner {
    width: 266px;
    background: linear-gradient(160deg, rgba(45, 12, 28, 0.98), rgba(15, 23, 42, 0.98));
    border: 1.5px solid rgba(244, 63, 94, 0.8);
    border-radius: 14px;
    padding: 12px;
    box-shadow: 0 16px 36px rgba(244, 63, 94, 0.3);
    display: flex;
    flex-direction: column;
    gap: 7px;
  }

  .hs-badge {
    align-self: flex-start;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.04em;
    color: #fda4af;
    background: rgba(244, 63, 94, 0.24);
    padding: 2px 8px;
    border-radius: 999px;
  }

  .hs-title { font-size: 12.5px; font-weight: 700; color: #fff; }
  .hs-sub { font-size: 11px; color: #cbd5e1; line-height: 1.35; }

  .hs-cta {
    background: linear-gradient(135deg, #38bdf8, #818cf8);
    color: #070b14;
    font-size: 11.5px;
    font-weight: 800;
    text-align: center;
    padding: 7px 10px;
    border-radius: 9px;
  }

  .hs-cta.clicked {
    box-shadow: 0 0 0 4px rgba(56, 189, 248, 0.45);
    transform: scale(0.97);
  }

  .pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 7px 13px;
    border-radius: 999px;
    background: rgba(15, 23, 42, 0.96);
    border: 1.8px solid var(--accent, #38bdf8);
    box-shadow: 0 10px 26px rgba(2, 6, 23, 0.55);
  }

  .pill.pulse {
    box-shadow: 0 0 0 7px rgba(244, 63, 94, 0.28), 0 10px 26px rgba(244, 63, 94, 0.4);
  }

  .pill-dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--accent, #38bdf8);
  }

  .pill-time {
    font-variant-numeric: tabular-nums;
    font-weight: 800;
    font-size: 14px;
    color: #ffffff;
  }

  .pill-chip {
    font-size: 10.5px;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 999px;
    background: var(--accent-bg, rgba(56, 189, 248, 0.16));
    color: var(--accent, #38bdf8);
  }

  /* Recap Card Overlay */
  .recap-overlay {
    position: absolute;
    inset: 0;
    background: rgba(4, 8, 18, 0.86);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 18px;
  }

  .recap-card {
    width: 670px;
    background:
      radial-gradient(circle at 12% 10%, rgba(56, 189, 248, 0.22), transparent 48%),
      radial-gradient(circle at 90% 15%, rgba(244, 63, 94, 0.18), transparent 46%),
      linear-gradient(135deg, #070b14 0%, #0e172a 55%, #111c34 100%);
    border: 1.5px solid rgba(148, 163, 184, 0.34);
    border-radius: 18px;
    padding: 20px 24px 16px;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.72);
    display: flex;
    flex-direction: column;
    gap: 11px;
  }

  .rc-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .rc-brand {
    display: flex;
    align-items: center;
    gap: 9px;
    font-weight: 800;
    font-size: 14px;
    letter-spacing: -0.01em;
  }

  .rc-logo {
    width: 26px;
    height: 26px;
    border-radius: 8px;
    background: linear-gradient(135deg, #38bdf8, #818cf8);
    color: #070b14;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 13px;
    font-weight: 900;
  }

  .rc-client {
    font-size: 11px;
    font-weight: 700;
    color: #7dd3fc;
    background: rgba(56, 189, 248, 0.14);
    border: 1px solid rgba(56, 189, 248, 0.4);
    padding: 2px 9px;
    border-radius: 999px;
  }

  .rc-status {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    font-weight: 800;
    color: #fda4af;
    background: rgba(244, 63, 94, 0.2);
    border: 1px solid rgba(244, 63, 94, 0.55);
    padding: 3px 10px;
    border-radius: 999px;
  }

  .rc-title {
    font-size: 24px;
    font-weight: 850;
    letter-spacing: -0.03em;
    color: #ffffff;
  }

  .rc-meta {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 11.5px;
    color: #94a3b8;
  }

  .rc-dur {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-weight: 700;
    color: #a5b4fc;
    background: rgba(129, 140, 248, 0.2);
    border: 1px solid rgba(129, 140, 248, 0.42);
    padding: 2px 8px;
    border-radius: 6px;
  }

  .rc-bar {
    display: grid;
    grid-template-columns: 25fr 50fr 20fr 5fr;
    gap: 5px;
    height: 9px;
  }

  .rc-bar div { border-radius: 999px; }

  .rc-labels {
    display: flex;
    justify-content: space-between;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 10.5px;
    font-weight: 700;
  }

  .rc-milestones {
    display: flex;
    flex-direction: column;
    gap: 7px;
    padding: 8px 0;
    border-top: 1px solid rgba(148, 163, 184, 0.16);
    border-bottom: 1px solid rgba(148, 163, 184, 0.16);
  }

  .rc-item {
    display: flex;
    align-items: center;
    gap: 9px;
    font-size: 12.5px;
    color: #e2e8f0;
    font-weight: 500;
  }

  .rc-check {
    width: 18px;
    height: 18px;
    border-radius: 5px;
    background: rgba(16, 185, 129, 0.18);
    border: 1px solid rgba(16, 185, 129, 0.5);
    color: #34d399;
    font-size: 11px;
    font-weight: 800;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .rc-footer {
    display: flex;
    justify-content: space-between;
    font-size: 11px;
    color: #94a3b8;
    font-weight: 600;
  }

  .rc-share-row {
    display: flex;
    gap: 8px;
  }

  .rc-btn {
    font-size: 11px;
    font-weight: 700;
    padding: 6px 12px;
    border-radius: 8px;
    border: 1px solid rgba(148, 163, 184, 0.3);
    background: rgba(15, 23, 42, 0.92);
    color: #e2e8f0;
  }

  .rc-btn.primary {
    background: linear-gradient(135deg, #38bdf8, #818cf8);
    color: #070b14;
    border-color: transparent;
  }

  /* Bottom parity bar */
  .parity-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 11px;
    color: #94a3b8;
    padding: 0 4px;
  }

  .parity-left strong { color: #f8fafc; }
  .parity-right {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    color: #7dd3fc;
    font-size: 10.5px;
  }
</style>
</head>
<body>
  <div class="stage" id="stage"></div>
  <script>
    window.renderFrame = function(state) {
      const stage = document.getElementById('stage');
      stage.style.setProperty('--accent', state.accent);
      stage.style.setProperty('--accent-bg', state.accentBg);

      const seg1 = Math.min(100, (state.pct / 25) * 100);
      const seg2 = state.pct > 25 ? Math.min(100, ((state.pct - 25) / 50) * 100) : 0;
      const seg3 = state.pct > 75 ? Math.min(100, ((state.pct - 75) / 20) * 100) : 0;
      const seg4 = state.pct >= 95 ? Math.min(100, ((state.pct - 95) / 5) * 100) : 0;

      const tabs = [
        { id: 'chatgpt', label: 'ChatGPT', url: 'chatgpt.com' },
        { id: 'claude', label: 'Claude', url: 'claude.ai' },
        { id: 'gemini', label: 'Gemini', url: 'gemini.google.com' },
      ];
      const activeTab = tabs.find(t => t.id === state.client) || tabs[0];

      const bannerHtml = state.showBanner ? `
        <div class="hardstop-banner">
          <div class="hs-badge">● 100% HARD STOP · 00:00</div>
          <div class="hs-title">25m "Deep Work Sprint" complete!</div>
          <div class="hs-sub">AI stopped on time. Export your Sprint Recap Card or copy the handoff prompt.</div>
          <div class="hs-cta ${state.ctaClicked ? 'clicked' : ''}">🎨 Share Recap Card</div>
        </div>
      ` : '';

      const overlayHtml = state.showRecap ? `
        <div class="recap-overlay" style="opacity:${state.recapOpacity};">
          <div class="recap-card" style="transform:scale(${state.recapScale});">
            <div class="rc-top">
              <div class="rc-brand">
                <span class="rc-logo">⏱</span>
                <span>TIMEBOX</span>
                <span class="rc-client">ChatGPT · Claude · Gemini</span>
              </div>
              <div class="rc-status">● 100% HARD STOP</div>
            </div>
            <div class="rc-meta">
              <span class="rc-dur">25m SPRINT</span>
              <span>Completed in 4 structured phases · Zero AI drift</span>
            </div>
            <div class="rc-title">25m Deep Work Sprint</div>
            <div class="rc-bar">
              <div style="background:#38bdf8;"></div>
              <div style="background:#818cf8;"></div>
              <div style="background:#f59e0b;"></div>
              <div style="background:#f43f5e;"></div>
            </div>
            <div class="rc-labels">
              <span style="color:#7dd3fc;">25% Roadmap</span>
              <span style="color:#a5b4fc;">• 50% Focus</span>
              <span style="color:#fcd34d;">• 75% Wrap-Up</span>
              <span style="color:#fda4af;">• 100% Hard Stop</span>
            </div>
            <div class="rc-milestones">
              <div class="rc-item"><span class="rc-check">✓</span><span>Locked HTTP-only cookie sessions + Google OAuth architecture</span></div>
              <div class="rc-item"><span class="rc-check">✓</span><span>Drafted users &amp; sessions schema with 14-day sliding expiry</span></div>
              <div class="rc-item"><span class="rc-check">✓</span><span>Generated 1-tap "Continue in New Chat" handoff prompt at 00:00</span></div>
            </div>
            <div class="rc-footer">
              <span>Powered by Timebox • prataykarali.github.io/timebox</span>
              <span style="font-family:ui-monospace,monospace;color:#64748b;">00:00 · Zero Drift</span>
            </div>
          </div>
          <div class="rc-share-row">
            <div class="rc-btn primary">⬇ Download PNG</div>
            <div class="rc-btn">⬇ SVG</div>
            <div class="rc-btn">📋 Copy Image</div>
            <div class="rc-btn">𝕏 Share on X</div>
            <div class="rc-btn">in Copy for LinkedIn</div>
          </div>
        </div>
      ` : '';

      stage.innerHTML = `
        <div class="browser">
          <div class="chrome-bar">
            <div class="dots"><span class="dot r"></span><span class="dot y"></span><span class="dot g"></span></div>
            <div class="client-tabs">
              ${tabs.map(t => `<span class="client-tab ${t.id === state.client ? 'active-' + t.id : ''}">${t.label}</span>`).join('')}
            </div>
            <div class="url-chip">${activeTab.url}</div>
          </div>
          <div class="chat-body">
            <div class="phase-strip">
              <div class="phase-strip-top">
                <span class="phase-strip-label">[Timebox: ${state.timeStr} left | ${Math.round(state.pct)}% — ${state.phaseLabel}]</span>
                <span class="phase-strip-pct">4-Phase Real-Clock Pacing</span>
              </div>
              <div class="seg-track">
                <div class="seg roadmap"><div class="seg-fill" style="width:${seg1}%"></div></div>
                <div class="seg focus"><div class="seg-fill" style="width:${seg2}%"></div></div>
                <div class="seg wrapup"><div class="seg-fill" style="width:${seg3}%"></div></div>
                <div class="seg hardstop"><div class="seg-fill" style="width:${seg4}%"></div></div>
              </div>
            </div>

            <div class="user-msg">Start a 25-minute timebox to design the SaaS auth flow — hard stop at 00:00.</div>

            <div class="ai-card">
              <div class="ai-tag">${state.aiTag}</div>
              <div class="ai-text">${state.aiLead}</div>
              <ul class="ai-list">
                ${state.bullets.map(b => `<li>${b}</li>`).join('')}
              </ul>
            </div>

            <div class="floating-stack">
              ${bannerHtml}
              <div class="pill ${state.pulse ? 'pulse' : ''}">
                <span class="pill-dot"></span>
                <span class="pill-time">${state.timeStr}</span>
                <span class="pill-chip">${state.pillChip}</span>
              </div>
            </div>
          </div>
          ${overlayHtml}
        </div>
        <div class="parity-bar">
          <div class="parity-left"><strong>Timebox</strong> · Everyday Web &amp; App (ChatGPT, Claude, Gemini) + Developers</div>
          <div class="parity-right">Chrome/Edge Extension · VS Code · Cursor · npx timebox-mcp</div>
        </div>
      `;
    };
  </script>
</body>
</html>
"""


def build_timeline() -> list[tuple[dict, int]]:
    """Returns list of (frame_state, duration_ms)."""
    frames: list[tuple[dict, int]] = []

    def fmt_time(pct: float) -> str:
        rem_sec = max(0, int(round((1.0 - pct / 100.0) * 25 * 60)))
        return f"{rem_sec // 60:02d}:{rem_sec % 60:02d}"

    # 1. Roadmap (0 -> 24%) on ChatGPT — 12 frames @ 95ms
    for i in range(12):
        pct = 2 + (22 * i / 11)
        frames.append((
            {
                "client": "chatgpt",
                "pct": pct,
                "timeStr": fmt_time(pct),
                "accent": "#38bdf8",
                "accentBg": "rgba(56, 189, 248, 0.16)",
                "phaseLabel": "Roadmap",
                "pillChip": "0–25% Roadmap",
                "aiTag": "ChatGPT · Phase 1 (0–25% Roadmap)",
                "aiLead": "Goal locked: finalize SaaS auth architecture before 00:00.",
                "bullets": [
                    "<strong>1. (0–8m):</strong> Pick HTTP-only session cookies vs. JWT.",
                    "<strong>2. (8–18m):</strong> Map Google OAuth &amp; sliding expiry rules.",
                    "<strong>3. (18–25m):</strong> Draft users &amp; sessions schema.",
                ],
                "showBanner": False,
                "ctaClicked": False,
                "pulse": False,
                "showRecap": False,
                "recapOpacity": 0,
                "recapScale": 0.94,
            },
            95,
        ))

    # 2. Focus (26 -> 74%) on Claude — 14 frames @ 95ms
    for i in range(14):
        pct = 26 + (48 * i / 13)
        frames.append((
            {
                "client": "claude",
                "pct": pct,
                "timeStr": fmt_time(pct),
                "accent": "#818cf8",
                "accentBg": "rgba(129, 140, 248, 0.16)",
                "phaseLabel": "Focus",
                "pillChip": "25–75% Focus",
                "aiTag": "Claude · Phase 2 (25–75% Focus)",
                "aiLead": "Tight interactive chunk — parking enterprise SAML to protect the clock.",
                "bullets": [
                    "<strong>Locked:</strong> Opaque 32-byte HTTP-only cookies + Google OAuth.",
                    "<strong>Schema:</strong> <code>users(id, email)</code> + <code>sessions(id, user_id, expires_at)</code>.",
                    "<strong>Decision:</strong> 14-day sliding expiry or 30-day fixed?",
                ],
                "showBanner": False,
                "ctaClicked": False,
                "pulse": False,
                "showRecap": False,
                "recapOpacity": 0,
                "recapScale": 0.94,
            },
            95,
        ))

    # 3. Wrap-Up (76 -> 94%) on Gemini — 10 frames @ 95ms
    for i in range(10):
        pct = 76 + (18 * i / 9)
        frames.append((
            {
                "client": "gemini",
                "pct": pct,
                "timeStr": fmt_time(pct),
                "accent": "#f59e0b",
                "accentBg": "rgba(245, 158, 11, 0.18)",
                "phaseLabel": "Wrap-Up",
                "pillChip": "75–95% Wrap-Up",
                "aiTag": "Gemini · Phase 3 (75–95% Wrap-Up)",
                "aiLead": "Final stretch — no new threads. Closing our last high-value decision.",
                "bullets": [
                    "<strong>Locked:</strong> 14-day sliding sessions + CSRF double-submit header.",
                    "<strong>Deferred cleanly:</strong> Magic-link rate limits for next sprint.",
                    "<strong>Ready:</strong> Checkpointing cleanly before 00:00 Hard Stop.",
                ],
                "showBanner": False,
                "ctaClicked": False,
                "pulse": False,
                "showRecap": False,
                "recapOpacity": 0,
                "recapScale": 0.94,
            },
            95,
        ))

    # 4. 100% Hard Stop + Banner + CTA click — 14 frames @ 110ms
    for i in range(14):
        frames.append((
            {
                "client": "chatgpt",
                "pct": 100,
                "timeStr": "00:00",
                "accent": "#f43f5e",
                "accentBg": "rgba(244, 63, 94, 0.22)",
                "phaseLabel": "Hard Stop",
                "pillChip": "100% Hard Stop",
                "aiTag": "Timebox · 100% Hard Stop (No Yapping!)",
                "aiLead": "<strong>Time is up — stopping immediately.</strong> 3-bullet recap:",
                "bullets": [
                    "<strong>Done:</strong> HTTP-only cookies + Google OAuth + DB schema.",
                    "<strong>Open:</strong> Magic-link rate limiting &amp; /auth/callback route.",
                    "<strong>Next:</strong> 1-tap Continue in New Chat handoff prompt ready.",
                ],
                "showBanner": True,
                "ctaClicked": i >= 11,
                "pulse": (i % 2 == 0),
                "showRecap": False,
                "recapOpacity": 0,
                "recapScale": 0.94,
            },
            110,
        ))

    # 5. Shareable Sprint Recap Card reveal & hold — 6 transition + 1 hold frame
    for i in range(6):
        t = (i + 1) / 6
        frames.append((
            {
                "client": "chatgpt",
                "pct": 100,
                "timeStr": "00:00",
                "accent": "#f43f5e",
                "accentBg": "rgba(244, 63, 94, 0.22)",
                "phaseLabel": "Hard Stop",
                "pillChip": "100% Hard Stop",
                "aiTag": "Timebox · 100% Hard Stop (No Yapping!)",
                "aiLead": "<strong>Time is up — stopping immediately.</strong> 3-bullet recap:",
                "bullets": [
                    "<strong>Done:</strong> HTTP-only cookies + Google OAuth + DB schema.",
                    "<strong>Open:</strong> Magic-link rate limiting &amp; /auth/callback route.",
                    "<strong>Next:</strong> 1-tap Continue in New Chat handoff prompt ready.",
                ],
                "showBanner": False,
                "ctaClicked": False,
                "pulse": False,
                "showRecap": True,
                "recapOpacity": round(t, 2),
                "recapScale": round(0.93 + 0.07 * t, 3),
            },
            70 if i < 5 else 2100,
        ))

    return frames


def main() -> None:
    OUT_GIF.parent.mkdir(parents=True, exist_ok=True)
    timeline = build_timeline()
    rgb_frames: list[Image.Image] = []
    durations: list[int] = []

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, args=["--no-sandbox"])
        page = browser.new_page(viewport={"width": WIDTH, "height": HEIGHT}, device_scale_factor=1)
        page.set_content(HTML_TEMPLATE, wait_until="load")

        for idx, (state, dur) in enumerate(timeline):
            page.evaluate("window.renderFrame", state)
            raw_png = page.screenshot(type="png")
            img = Image.open(io.BytesIO(raw_png)).convert("RGB")
            rgb_frames.append(img)
            durations.append(dur)

            # Save key inspection frames to /tmp
            if idx in (6, 40, len(timeline) - 1):
                img.save(f"/tmp/timebox-demo-frame-{idx}.png")

        browser.close()

    # Build a single shared 128-color palette across key scenes for clean UI gradients & lean GIF compression
    sample_indices = [0, 14, 28, 40, len(rgb_frames) - 1]
    sheet = Image.new("RGB", (WIDTH, HEIGHT * len(sample_indices)))
    for i, s_idx in enumerate(sample_indices):
        sheet.paste(rgb_frames[s_idx], (0, i * HEIGHT))
    master_palette = sheet.quantize(colors=128, method=Image.Quantize.MEDIANCUT)

    pil_frames = [
        frame.quantize(palette=master_palette, dither=Image.Dither.NONE)
        for frame in rgb_frames
    ]

    pil_frames[0].save(
        OUT_GIF,
        save_all=True,
        append_images=pil_frames[1:],
        duration=durations,
        loop=0,
        optimize=True,
        disposal=1,
    )

    size_kb = os.path.getsize(OUT_GIF) / 1024.0
    print(f"Generated {OUT_GIF} ({WIDTH}x{HEIGHT}, {len(pil_frames)} frames, {size_kb:.1f} KB)")


if __name__ == "__main__":
    main()
