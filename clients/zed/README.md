# Timebox for Zed

Give **Zed's Agent Panel** real wall-clock awareness, 4-phase sprint pacing (`0–15%` Roadmap → `15–70%` Focus → `70–90%` Wrap-Up → `90–100%` Finalization & Hard Stop), and local `~/.timebox/state.json` persistence via Zed's built-in `context_servers` MCP support.

## 1-Command Setup (Recommended)

Run the built-in CLI setup helper to merge Timebox cleanly into your Zed `settings.json` (preserving all other editor settings and context servers):

```bash
npx -y timebox-mcp init --client zed --write
```

Or print the snippet without editing files:

```bash
npx -y timebox-mcp init --client zed --print
```

---

## Manual Setup (Copy or Merge [`settings.json`](./settings.json))

1. Open Zed settings (`⌘ ,` on macOS or `Ctrl ,` on Linux/Windows) — or edit your config file directly:
   - **macOS / Linux:** `~/.config/zed/settings.json`
   - **Windows:** `%APPDATA%\Zed\settings.json`
2. Merge the `"timebox"` entry into `"context_servers"`:

```json
{
  "context_servers": {
    "timebox": {
      "command": "npx",
      "args": ["-y", "timebox-mcp"]
    }
  }
}
```

3. Save `settings.json` — Zed automatically starts the `timebox` MCP context server and exposes all 15 Timebox tools in the Agent Panel.

## Quick Verification

Open Zed's Agent Panel and try:

> *"Call `get_time`, then start a 25-minute timebox to implement the parser refactor."*
