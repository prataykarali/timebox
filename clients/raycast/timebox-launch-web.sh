#!/usr/bin/env bash

# Required parameters:
# @raycast.schemaVersion 1
# @raycast.title Launch Timebox Web Sprint
# @raycast.mode silent

# Optional parameters:
# @raycast.icon 🚀
# @raycast.packageName Timebox
# @raycast.argument1 { "type": "text", "placeholder": "Duration in minutes (e.g. 25)" }
# @raycast.argument2 { "type": "dropdown", "placeholder": "AI Client", "data": [{"title": "ChatGPT", "value": "chatgpt"}, {"title": "Claude", "value": "claude"}, {"title": "Gemini", "value": "gemini"}] }
# @raycast.argument3 { "type": "text", "placeholder": "Sprint goal (optional)", "optional": true }

# Documentation:
# @raycast.description 1-click launch a Timebox 2.0 sprint in ChatGPT, Claude, or Gemini via the Timebox web launcher.
# @raycast.author prataykarali
# @raycast.authorURL https://github.com/prataykarali/timebox

set -euo pipefail

DURATION="${1:-25}"
CLIENT="$(printf '%s' "${2:-chatgpt}" | tr '[:upper:]' '[:lower:]')"
GOAL="${3:-}"

if ! [[ "$DURATION" =~ ^[0-9]+$ ]] || (( DURATION < 1 || DURATION > 1440 )); then
  echo "Error: Duration must be a whole number between 1 and 1440 minutes."
  exit 1
fi

case "$CLIENT" in
  chatgpt|claude|gemini) ;;
  *)
    echo "Error: Client must be chatgpt, claude, or gemini."
    exit 1
    ;;
esac

urlencode() {
  local raw="$1"
  local encoded=""
  local i char hex
  LC_ALL=C
  for (( i = 0; i < ${#raw}; i++ )); do
    char="${raw:i:1}"
    case "$char" in
      [a-zA-Z0-9.~_-]) encoded+="$char" ;;
      ' ') encoded+="%20" ;;
      *)
        printf -v hex '%%%02X' "'$char"
        encoded+="$hex"
        ;;
    esac
  done
  printf '%s' "$encoded"
}

URL="https://prataykarali.github.io/timebox/?t=${DURATION}&ai=${CLIENT}"
if [[ -n "${GOAL// }" ]]; then
  ENCODED_GOAL="$(urlencode "$GOAL")"
  URL="${URL}&goal=${ENCODED_GOAL}"
fi

if command -v open >/dev/null 2>&1; then
  open "$URL"
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "$URL" >/dev/null 2>&1 &
else
  echo "$URL"
  exit 0
fi

echo "🚀 Launched ${DURATION}m Timebox sprint (${CLIENT})"
