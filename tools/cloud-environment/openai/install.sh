#!/usr/bin/env bash
set -euo pipefail
source "$(dirname -- "${BASH_SOURCE[0]}")/setup.sh"
cd -- "$DOCS_WORKTREE"
mkdir -p "$DOCS_CACHE_ROOT/bin" "$DOCS_ENVIRONMENT_ARTIFACTS" "$HUGO_RESOURCEDIR" "$XDG_CONFIG_HOME"
if [[ "${1:-}" == --playwright ]]; then
  export CYPRESS_INSTALL_BINARY=0
elif ! command -v Xvfb >/dev/null; then
  echo "Install xvfb and xauth in the base environment through Edit Environment before running setup." >&2
  exit 1
fi
command -v corepack >/dev/null
corepack enable --install-directory "$DOCS_CACHE_ROOT/bin"
bash tools/cloud-environment/openai/install-hugo.sh
source tools/cloud-environment/openai/setup.sh
# Installs dependencies with the pinned package manager.
yarn install --frozen-lockfile
yarn hugo version
if [[ "${1:-}" == --playwright ]]; then
  "$PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH" --version
  yarn playwright --version
  exit 0
fi
if [[ ! -x "$PUPPETEER_EXECUTABLE_PATH" ]]; then
  echo "Install Chromium and its system dependencies in the base environment, or set PUPPETEER_EXECUTABLE_PATH." >&2
  exit 1
fi
cypress install
cypress verify
if [[ "${DOCS_CONFIGURE_BROWSER_TRUST:-0}" == 1 ]]; then
  bash tools/cloud-environment/openai/browser-trust.sh
fi
bash tools/cloud-environment/openai/maintenance.sh
