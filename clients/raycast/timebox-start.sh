#!/usr/bin/env bash

# Required parameters:
# @raycast.schemaVersion 1
# @raycast.title Start Timebox Sprint
# @raycast.mode compact

# Optional parameters:
# @raycast.icon ⏱️
# @raycast.packageName Timebox
# @raycast.argument1 { "type": "text", "placeholder": "Duration in minutes (e.g. 25)" }
# @raycast.argument2 { "type": "text", "placeholder": "Sprint title (e.g. Refactor auth flow)" }
# @raycast.argument3 { "type": "text", "placeholder": "Goal (optional)", "optional": true }

# Documentation:
# @raycast.description Start a timed Timebox sprint via npx timebox-mcp (updates ~/.timebox/state.json for VS Code, Cursor & MCP clients).
# @raycast.author prataykarali
# @raycast.authorURL https://github.com/prataykarali/timebox

set -euo pipefail

export PATH="${PATH:-/usr/bin:/bin}:/opt/homebrew/bin:/usr/local/bin"

DURATION="${1:-}"
TITLE="${2:-}"
GOAL="${3:-}"

if ! [[ "$DURATION" =~ ^[0-9]+$ ]] || (( DURATION < 1 || DURATION > 1440 )); then
  echo "Error: Duration must be a whole number between 1 and 1440 minutes."
  exit 1
fi

if [[ -z "${TITLE// }" ]]; then
  echo "Error: Sprint title is required."
  exit 1
fi

if ! command -v npx >/dev/null 2>&1; then
  echo "Error: npx not found. Install Node.js 18+ to run timebox-mcp."
  exit 1
fi

ARGS=(-y timebox-mcp start "$DURATION" "$TITLE")
if [[ -n "${GOAL// }" ]]; then
  ARGS+=(--goal "$GOAL")
fi

if ! OUTPUT="$(npx "${ARGS[@]}" 2>&1)"; then
  echo "Failed to start Timebox: ${OUTPUT}"
  exit 1
fi

echo "⏱️ Started ${DURATION}m Timebox: ${TITLE}"
