#!/usr/bin/env bash
# Stop hook: run the quick checks when Claude finishes a turn and send failures back.
# Blocks once only: when Claude is already continuing because of this hook, let it stop.
if [ "$(jq -r '.stop_hook_active' <<<"$(cat)")" = true ]; then exit 0; fi
cd "$CLAUDE_PROJECT_DIR" || exit 0
if ! out=$(npm run check:quick 2>&1); then
  printf 'npm run check:quick failed. Fix what it found:\n%s\n' "$(tail -n 80 <<<"$out")" >&2
  exit 2
fi
