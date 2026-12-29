#!/usr/bin/env bash

# Required parameters:
# @raycast.schemaVersion 1
# @raycast.title Timebox Status
# @raycast.mode compact
# Tip: Switch @raycast.mode to "inline" and uncomment @raycast.refreshTime below
# to see your live countdown directly in Raycast's root search.
# @raycast.refreshTime 1m

# Optional parameters:
# @raycast.icon ⏱️
# @raycast.packageName Timebox

# Documentation:
# @raycast.description Display the active Timebox sprint remaining time and 4-phase pacing band via npx timebox-mcp status.
# @raycast.author prataykarali
# @raycast.authorURL https://github.com/prataykarali/timebox

set -euo pipefail

export PATH="${PATH:-/usr/bin:/bin}:/opt/homebrew/bin:/usr/local/bin"

if ! command -v npx >/dev/null 2>&1; then
  echo "Error: npx not found. Install Node.js 18+ to run timebox-mcp."
  exit 1
fi

if ! OUTPUT="$(npx -y timebox-mcp status 2>&1)"; then
  echo "Timebox status error: ${OUTPUT}"
  exit 1
fi

if [[ "$OUTPUT" == No\ active\ timeboxes* ]]; then
  echo "⏱️ No active Timebox sprint"
  exit 0
fi

FIRST_LINE=""
PHASE=""
TIME_LINE=""

while IFS= read -r line; do
  if [[ -z "$line" ]]; then
    # Stop after the most recently started active sprint block
    if [[ -n "$FIRST_LINE" ]]; then
      break
    fi
    continue
  fi
  if [[ -z "$FIRST_LINE" ]]; then
    FIRST_LINE="$line"
  elif [[ "$line" == *"Phase:"* ]]; then
    PHASE="${line#*Phase:}"
    PHASE="${PHASE#"${PHASE%%[![:space:]]*}"}"
  elif [[ "$line" == *"Time:"* ]]; then
    TIME_LINE="${line#*Time:}"
    TIME_LINE="${TIME_LINE#"${TIME_LINE%%[![:space:]]*}"}"
    TIME_LINE="${TIME_LINE%% (*}"
  fi
done <<< "$OUTPUT"

# Strip trailing " (tb_...)" session ID from the title line
TITLE="${FIRST_LINE% (tb_*)}"

if [[ -n "$TIME_LINE" && -n "$PHASE" ]]; then
  echo "⏱️ ${TIME_LINE} | ${PHASE} — ${TITLE}"
else
  echo "⏱️ ${FIRST_LINE}"
fi
