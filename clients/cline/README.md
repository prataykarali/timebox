# Timebox for Cline & Roo Code (VS Code / Cursor)

Give **Cline** and **Roo Code** real wall-clock awareness, 4-phase sprint pacing (`0–15%` Roadmap → `15–70%` Focus → `70–90%` Wrap-Up → `90–100%` Finalization & Hard Stop), and local `~/.timebox/state.json` sync with the VS Code / Cursor status bar.

## 1-Command Setup (Recommended)

Run the built-in CLI setup helper to merge Timebox cleanly into your **Cline** MCP config (preserving all existing MCP servers):

```bash
npx -y timebox-mcp init --client cline --write
```

For **Roo Code** (or **Cursor** instead of VS Code), pass `--path` pointing to your Roo Code / Cursor MCP settings file:

```bash
# Roo Code in VS Code (macOS):
npx -y timebox-mcp init --client cline --write \
  --path "$HOME/Library/Application Support/Code/User/globalStorage/rooveterinaryinc.roo-cline/settings/mcp_settings.json"

# Cline in Cursor (macOS):
npx -y timebox-mcp init --client cline --write \
  --path "$HOME/Library/Application Support/Cursor/User/globalStorage/saoudrizwan.claude-dev/settings/cline_mcp_settings.json"
```

---

## Manual Setup (Copy or Merge [`mcp_settings.json`](./mcp_settings.json))

1. In **Cline** or **Roo Code**, open the **MCP Servers** panel → **Configure MCP Servers** (which opens your JSON settings file directly).
2. Merge the `"timebox"` entry into `"mcpServers"`:

```json
{
  "mcpServers": {
    "timebox": {
      "command": "npx",
      "args": ["-y", "timebox-mcp"],
      "disabled": false,
      "autoApprove": []
    }
  }
}
```

### Default Config File Locations

| Extension | macOS | Windows | Linux |
| --- | --- | --- | --- |
| **Cline (VS Code)** | `~/Library/Application Support/Code/User/globalStorage/saoudrizwan.claude-dev/settings/cline_mcp_settings.json` | `%APPDATA%\Code\User\globalStorage\saoudrizwan.claude-dev\settings\cline_mcp_settings.json` | `~/.config/Code/User/globalStorage/saoudrizwan.claude-dev/settings/cline_mcp_settings.json` |
| **Roo Code (VS Code)** | `~/Library/Application Support/Code/User/globalStorage/rooveterinaryinc.roo-cline/settings/mcp_settings.json` | `%APPDATA%\Code\User\globalStorage\rooveterinaryinc.roo-cline\settings\mcp_settings.json` | `~/.config/Code/User/globalStorage/rooveterinaryinc.roo-cline/settings/mcp_settings.json` |

> **Using Cursor?** Replace `Code` with `Cursor` in the paths above (e.g. `~/Library/Application Support/Cursor/User/globalStorage/...`).

---

## Optional: Remote Cloudflare Worker (Streamable HTTP)

If you deployed the free [Timebox Cloudflare Worker](../../server/README.md) for cross-device mobile check-ins, configure a remote Streamable HTTP entry instead:

```json
{
  "mcpServers": {
    "timebox": {
      "url": "https://<your-worker>.workers.dev/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_TIMEBOX_API_KEY"
      },
      "disabled": false,
      "autoApprove": []
    }
  }
}
```

## Quick Verification

In Cline or Roo Code, run:

> *"Call `get_time`, then start a 25-minute timebox to refactor the auth module."*
