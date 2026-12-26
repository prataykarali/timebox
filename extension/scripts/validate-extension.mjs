#!/usr/bin/env node
/**
 * Validates:
 * 1. extension/manifest.json (valid JSON, manifest_version === 3, required fields, referenced files & PNG icons exist)
 * 2. All JSON files under clients/ (valid JSON and expected top-level MCP keys)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const extensionDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(extensionDir, '..');

const errors = [];

function fail(msg) {
  errors.push(msg);
}

function readJsonFile(filePath, label) {
  if (!fs.existsSync(filePath)) {
    fail(`Missing required file: ${label} (${filePath})`);
    return null;
  }
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    fail(`Invalid JSON in ${label}: ${err.message}`);
    return null;
  }
}

function assertFileExists(relPath, context) {
  const fullPath = path.join(extensionDir, relPath);
  if (!fs.existsSync(fullPath)) {
    fail(`Missing file referenced by ${context}: extension/${relPath}`);
  }
  return fullPath;
}

function assertValidPng(filePath, label) {
  if (!fs.existsSync(filePath)) return;
  const buf = fs.readFileSync(filePath);
  const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buf.length < 24 || !buf.subarray(0, 8).equals(pngSig)) {
    fail(`Invalid PNG header in ${label}`);
  }
}

// 1. Validate extension/manifest.json
const manifestPath = path.join(extensionDir, 'manifest.json');
const manifest = readJsonFile(manifestPath, 'extension/manifest.json');

if (manifest) {
  if (manifest.manifest_version !== 3) {
    fail(`Expected manifest_version === 3, got ${JSON.stringify(manifest.manifest_version)}`);
  }

  for (const field of ['name', 'version', 'description']) {
    if (typeof manifest[field] !== 'string' || !manifest[field].trim()) {
      fail(`manifest.json missing non-empty string field "${field}"`);
    }
  }

  for (const perm of ['storage', 'alarms', 'notifications', 'sidePanel']) {
    if (!Array.isArray(manifest.permissions) || !manifest.permissions.includes(perm)) {
      fail(`manifest.json missing required permission "${perm}"`);
    }
  }

  if (manifest.side_panel?.default_path) {
    assertFileExists(manifest.side_panel.default_path, 'manifest.side_panel.default_path');
  } else {
    fail('manifest.json missing side_panel.default_path');
  }

  for (const cmd of ['toggle-side-panel', 'toggle-pause-timebox', 'quick-start-timebox']) {
    if (!manifest.commands?.[cmd]?.suggested_key?.default) {
      fail(`manifest.json missing command "${cmd}" with suggested_key.default`);
    }
  }

  // Icons
  if (!manifest.icons || typeof manifest.icons !== 'object') {
    fail('manifest.json missing "icons" object');
  } else {
    for (const size of ['16', '32', '48', '128']) {
      if (!manifest.icons[size]) {
        fail(`manifest.json missing icon size "${size}"`);
      } else {
        const iconPath = assertFileExists(manifest.icons[size], `manifest.icons["${size}"]`);
        assertValidPng(iconPath, `extension/${manifest.icons[size]}`);
      }
    }
  }

  // Background service worker
  if (!manifest.background?.service_worker) {
    fail('manifest.json missing background.service_worker');
  } else {
    assertFileExists(manifest.background.service_worker, 'manifest.background.service_worker');
  }

  // Action popup & options page
  if (manifest.action?.default_popup) {
    assertFileExists(manifest.action.default_popup, 'manifest.action.default_popup');
  } else {
    fail('manifest.json missing action.default_popup');
  }

  if (manifest.options_page) {
    assertFileExists(manifest.options_page, 'manifest.options_page');
  } else {
    fail('manifest.json missing options_page');
  }

  // Content scripts & required host matches
  if (!Array.isArray(manifest.content_scripts) || manifest.content_scripts.length === 0) {
    fail('manifest.json missing content_scripts');
  } else {
    const allMatches = new Set();
    for (const cs of manifest.content_scripts) {
      for (const m of cs.matches || []) allMatches.add(m);
      for (const jsFile of cs.js || []) {
        assertFileExists(jsFile, 'manifest.content_scripts[].js');
      }
    }
    for (const requiredHost of [
      'https://chatgpt.com/*',
      'https://claude.ai/*',
      'https://gemini.google.com/*',
    ]) {
      if (!allMatches.has(requiredHost)) {
        fail(`manifest.json content_scripts missing match "${requiredHost}"`);
      }
    }
  }
}

// 2. Validate all JSON files in clients/
const clientsDir = path.join(repoRoot, 'clients');
if (!fs.existsSync(clientsDir)) {
  fail('Missing clients/ directory');
} else {
  const expectedConfigs = [
    { rel: 'claude-desktop/claude_desktop_config.json', rootKey: 'mcpServers' },
    { rel: 'cursor/mcp.json', rootKey: 'mcpServers' },
    { rel: 'windsurf/mcp_config.json', rootKey: 'mcpServers' },
    { rel: 'vscode/mcp.json', rootKey: 'servers' },
  ];

  for (const cfg of expectedConfigs) {
    const full = path.join(clientsDir, cfg.rel);
    const data = readJsonFile(full, `clients/${cfg.rel}`);
    if (data && (!data[cfg.rootKey] || typeof data[cfg.rootKey] !== 'object')) {
      fail(`clients/${cfg.rel} missing expected top-level key "${cfg.rootKey}"`);
    }
  }

  // Also recursively validate any other .json files under clients/
  function walkJson(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walkJson(full);
      } else if (entry.name.endsWith('.json')) {
        readJsonFile(full, path.relative(repoRoot, full));
      }
    }
  }
  walkJson(clientsDir);
}

if (errors.length > 0) {
  console.error('❌ Extension & clients validation failed:');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log('✅ Validated extension/manifest.json (MV3, icons, scripts) and all clients/**/*.json configs.');
