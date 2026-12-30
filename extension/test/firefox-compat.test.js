import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import {
  FIREFOX_GECKO_SETTINGS,
  buildFirefoxExtension,
  transformManifestForFirefox,
} from '../scripts/build-firefox.mjs';
import {
  configureSidePanelBehaviorCompat,
  openSidePanelCompat,
  toggleSidePanelCompat,
} from '../src/core/sidepanel-compat.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const extensionDir = path.resolve(__dirname, '..');
const chromeManifest = JSON.parse(
  fs.readFileSync(path.join(extensionDir, 'manifest.json'), 'utf8'),
);

describe('Firefox MV3 manifest transformation', () => {
  it('bumps extension/manifest.json to v2.2.0 and transforms cleanly for Firefox AMO', () => {
    expect(chromeManifest.version).toBe('2.2.0');

    const snapshotBefore = JSON.stringify(chromeManifest);
    const ff = transformManifestForFirefox(chromeManifest);

    // Must not mutate source Chrome manifest
    expect(JSON.stringify(chromeManifest)).toBe(snapshotBefore);

    // Gecko metadata for AMO
    expect(ff.manifest_version).toBe(3);
    expect(ff.version).toBe('2.2.0');
    expect(ff.browser_specific_settings?.gecko?.id).toBe(FIREFOX_GECKO_SETTINGS.id);
    expect(ff.browser_specific_settings?.gecko?.strict_min_version).toBe('121.0');
    expect(ff.browser_specific_settings?.gecko?.data_collection_permissions).toEqual({
      required: ['none'],
    });

    // Strips Chrome-only sidePanel permission & side_panel key
    expect(ff.permissions).not.toContain('sidePanel');
    expect(ff.permissions).toEqual(expect.arrayContaining(['storage', 'alarms', 'notifications']));
    expect(ff.side_panel).toBeUndefined();

    // Replaces with Firefox sidebar_action
    expect(ff.sidebar_action).toEqual({
      default_panel: 'src/sidepanel.html',
      default_title: 'Timebox Control Center',
      default_icon: chromeManifest.icons,
    });

    // Adds background.scripts alongside service_worker with type: module
    expect(ff.background?.scripts).toEqual(['src/background.js']);
    expect(ff.background?.service_worker).toBe('src/background.js');
    expect(ff.background?.type).toBe('module');
  });

  it('builds an unpacked Firefox directory and valid ZIP archive', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'timebox-ff-test-'));
    try {
      const outDir = path.join(tmpDir, 'firefox');
      const zipPath = path.join(tmpDir, 'timebox-firefox.zip');
      const result = buildFirefoxExtension({ extensionDir, outDir, zipPath });

      expect(result.fileCount).toBeGreaterThan(10);
      expect(fs.existsSync(path.join(outDir, 'manifest.json'))).toBe(true);
      expect(fs.existsSync(path.join(outDir, 'src', 'background.js'))).toBe(true);
      expect(fs.existsSync(path.join(outDir, 'src', 'sidepanel.html'))).toBe(true);
      expect(fs.existsSync(zipPath)).toBe(true);

      const zipBuf = fs.readFileSync(zipPath);
      expect(zipBuf.subarray(0, 4)).toEqual(Buffer.from([0x50, 0x4b, 0x03, 0x04]));
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('Firefox-safe sidePanel / sidebarAction guards', () => {
  it('uses chrome.sidePanel.open on Chromium and records opened window', async () => {
    const open = vi.fn().mockResolvedValue(undefined);
    const onOpen = vi.fn();
    const res = await openSidePanelCompat(
      { windowId: 42, onOpen },
      { chrome: { sidePanel: { open } } },
    );

    expect(open).toHaveBeenCalledWith({ windowId: 42 });
    expect(onOpen).toHaveBeenCalledWith(42);
    expect(res).toEqual({ opened: true, supported: true, engine: 'sidePanel' });
  });

  it('falls back cleanly to browser.sidebarAction.open on Firefox when chrome.sidePanel is absent', async () => {
    const open = vi.fn().mockResolvedValue(undefined);
    const res = await openSidePanelCompat(
      { windowId: 7 },
      { chrome: {}, browser: { sidebarAction: { open } } },
    );

    expect(open).toHaveBeenCalledTimes(1);
    expect(res).toEqual({ opened: true, supported: true, engine: 'sidebarAction' });
  });

  it('falls back cleanly to browser.sidebarAction.toggle on Firefox', async () => {
    const toggle = vi.fn().mockResolvedValue(undefined);
    const res = await toggleSidePanelCompat(
      { windowId: 7, openSidePanelWindows: new Set() },
      { chrome: {}, browser: { sidebarAction: { toggle } } },
    );

    expect(toggle).toHaveBeenCalledTimes(1);
    expect(res).toEqual({
      opened: true,
      toggled: 'toggled',
      supported: true,
      engine: 'sidebarAction',
    });
  });

  it('never throws when neither sidePanel nor sidebarAction exists', async () => {
    await expect(openSidePanelCompat({}, { chrome: {} })).resolves.toEqual({
      opened: false,
      supported: false,
      fallback: 'popup',
    });
    await expect(toggleSidePanelCompat({}, { chrome: {} })).resolves.toEqual({
      opened: false,
      supported: false,
      fallback: 'popup',
    });
    await expect(configureSidePanelBehaviorCompat(undefined, { chrome: {} })).resolves.toEqual({
      configured: false,
      supported: false,
    });
  });

  it('catches Firefox user-gesture errors from sidebarAction.open without throwing', async () => {
    const open = vi.fn().mockRejectedValue(new Error('sidebarAction.open may only be called from a user input handler'));
    const res = await openSidePanelCompat({}, { browser: { sidebarAction: { open } } });

    expect(res.opened).toBe(false);
    expect(res.fallback).toBe('popup');
    expect(res.error).toContain('user input handler');
  });

  it('guards chrome.sidePanel.setPanelBehavior on Chromium and catches errors cleanly', async () => {
    const setPanelBehavior = vi.fn().mockResolvedValue(undefined);
    const okRes = await configureSidePanelBehaviorCompat(
      { openPanelOnActionClick: false },
      { chrome: { sidePanel: { setPanelBehavior } } },
    );
    expect(setPanelBehavior).toHaveBeenCalledWith({ openPanelOnActionClick: false });
    expect(okRes).toEqual({ configured: true, supported: true });
  });
});
