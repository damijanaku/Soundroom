#!/usr/bin/env bash
set -euo pipefail

file=${1:?missing file path}
[[ -f "$file" ]] || exit 0

repo_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)

case "$file" in
  */backend/*.py|backend/*.py)
    ruff_bin=""
    for candidate in \
      "$repo_root/backend/.venv/bin/ruff" \
      "$HOME/.pyenv/versions/soundroom-backend/bin/ruff"
    do
      if [[ -x "$candidate" ]]; then
        ruff_bin="$candidate"
        break
      fi
    done
    if [[ -z "$ruff_bin" ]]; then
      ruff_bin=$(command -v ruff || true)
    fi
    if [[ -z "$ruff_bin" ]]; then
      echo "[format-on-edit] ruff not found; skipping $file" >&2
      exit 0
    fi
    "$ruff_bin" format "$file" >/dev/null 2>&1 || true
    "$ruff_bin" check --fix "$file" >/dev/null 2>&1 || true
    ;;
  */frontend/*.ts|*/frontend/*.tsx|*/frontend/*.js|*/frontend/*.jsx|frontend/*.ts|frontend/*.tsx|frontend/*.js|frontend/*.jsx)
    eslint_bin="$repo_root/frontend/node_modules/.bin/eslint"
    if [[ ! -x "$eslint_bin" ]]; then
      echo "[format-on-edit] eslint not found; skipping $file" >&2
      exit 0
    fi
    (cd "$repo_root/frontend" && "$eslint_bin" --fix "$file" >/dev/null 2>&1 || true)
    ;;
esac
