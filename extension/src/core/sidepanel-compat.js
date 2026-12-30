/**
 * Cross-browser Side Panel / Firefox Sidebar compatibility helpers.
 *
 * Chrome/Edge MV3 exposes `chrome.sidePanel` (`open`, `setPanelBehavior`),
 * while Firefox MV3 exposes `browser.sidebarAction` (`open`, `toggle`, `close`).
 * All calls are guarded with optional chaining and never throw on unsupported browsers.
 */

function getSidebarActionApi(env) {
  return env?.browser?.sidebarAction || env?.chrome?.sidebarAction || null;
}

function getChromeSidePanelApi(env) {
  return env?.chrome?.sidePanel || null;
}

/**
 * Safely configures Chromium sidePanel behavior when available.
 * No-ops cleanly on Firefox or older Chromium builds without throwing.
 */
export async function configureSidePanelBehaviorCompat(behavior = { openPanelOnActionClick: false }, env = globalThis) {
  const sidePanel = getChromeSidePanelApi(env);
  if (typeof sidePanel?.setPanelBehavior !== 'function') {
    return { configured: false, supported: false };
  }
  try {
    await sidePanel.setPanelBehavior(behavior);
    return { configured: true, supported: true };
  } catch (err) {
    return {
      configured: false,
      supported: true,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Opens the Side Panel on Chromium or Sidebar Action on Firefox without throwing.
 */
export async function openSidePanelCompat({ windowId, onOpen } = {}, env = globalThis) {
  const sidePanel = getChromeSidePanelApi(env);
  if (typeof sidePanel?.open === 'function') {
    let targetWindowId = windowId;
    if (typeof targetWindowId !== 'number' && typeof env?.chrome?.windows?.getLastFocused === 'function') {
      try {
        const win = await env.chrome.windows.getLastFocused();
        targetWindowId = win?.id;
      } catch {
        targetWindowId = undefined;
      }
    }
    if (typeof targetWindowId === 'number') {
      try {
        await sidePanel.open({ windowId: targetWindowId });
        if (typeof onOpen === 'function') onOpen(targetWindowId);
        return { opened: true, supported: true, engine: 'sidePanel' };
      } catch (err) {
        return {
          opened: false,
          supported: true,
          engine: 'sidePanel',
          error: err instanceof Error ? err.message : String(err),
        };
      }
    }
    return { opened: false, supported: true, engine: 'sidePanel' };
  }

  const sidebarAction = getSidebarActionApi(env);
  if (typeof sidebarAction?.open === 'function') {
    try {
      await sidebarAction.open();
      return { opened: true, supported: true, engine: 'sidebarAction' };
    } catch (err) {
      return {
        opened: false,
        supported: true,
        engine: 'sidebarAction',
        fallback: 'popup',
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  return { opened: false, supported: false, fallback: 'popup' };
}

/**
 * Toggles the Side Panel on Chromium or Sidebar Action on Firefox without throwing.
 */
export async function toggleSidePanelCompat(
  { windowId, openSidePanelWindows, onClose } = {},
  env = globalThis,
) {
  const sidePanel = getChromeSidePanelApi(env);
  if (typeof sidePanel?.open === 'function') {
    let targetWindowId = windowId;
    if (typeof targetWindowId !== 'number' && typeof env?.chrome?.windows?.getLastFocused === 'function') {
      try {
        const win = await env.chrome.windows.getLastFocused();
        targetWindowId = win?.id;
      } catch {
        targetWindowId = undefined;
      }
    }
    if (typeof targetWindowId !== 'number') {
      return { opened: false, supported: true, engine: 'sidePanel' };
    }

    if (openSidePanelWindows?.has(targetWindowId)) {
      openSidePanelWindows.delete(targetWindowId);
      if (typeof onClose === 'function') {
        onClose(targetWindowId);
      }
      return { opened: false, toggled: 'closed', supported: true, engine: 'sidePanel' };
    }

    try {
      await sidePanel.open({ windowId: targetWindowId });
      openSidePanelWindows?.add(targetWindowId);
      return { opened: true, toggled: 'opened', supported: true, engine: 'sidePanel' };
    } catch (err) {
      return {
        opened: false,
        supported: true,
        engine: 'sidePanel',
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  const sidebarAction = getSidebarActionApi(env);
  if (typeof sidebarAction?.toggle === 'function') {
    try {
      await sidebarAction.toggle();
      return { opened: true, toggled: 'toggled', supported: true, engine: 'sidebarAction' };
    } catch (err) {
      return {
        opened: false,
        supported: true,
        engine: 'sidebarAction',
        fallback: 'popup',
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  if (typeof sidebarAction?.open === 'function') {
    try {
      await sidebarAction.open();
      return { opened: true, toggled: 'opened', supported: true, engine: 'sidebarAction' };
    } catch (err) {
      return {
        opened: false,
        supported: true,
        engine: 'sidebarAction',
        fallback: 'popup',
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  return { opened: false, supported: false, fallback: 'popup' };
}
