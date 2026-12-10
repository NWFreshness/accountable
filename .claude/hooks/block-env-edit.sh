#!/usr/bin/env bash
# PreToolUse hook: refuse file edits to .env and .env.* (secrets), except .env.example.
path=$(jq -r '.tool_input.file_path // .tool_input.notebook_path // empty')
name=$(basename -- "$path")
if [[ $name == .env || ($name == .env.* && $name != .env.example) ]]; then
  echo "Editing $name is blocked: it holds secrets. Ask the user to change it." >&2
  exit 2
fi
