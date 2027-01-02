#!/usr/bin/env bash
set -euo pipefail
source "$(dirname -- "${BASH_SOURCE[0]}")/setup.sh"
case "$(uname -m)" in
  x86_64) arch=amd64 ;;
  aarch64) arch=arm64 ;;
  *) echo "Unsupported Hugo architecture: $(uname -m)" >&2; exit 1 ;;
esac
if [[ -z "${HUGO_BIN_PATH:-}" ]]; then
  bash "$DOCS_WORKTREE/.github/actions/setup-docs-env/install-hugo.sh" \
    "$DOCS_HUGO_VERSION" "$arch" "$DOCS_HUGO_CACHE"
  HUGO_BIN_PATH="$DOCS_HUGO_CACHE/hugo"
fi
version=$("$HUGO_BIN_PATH" version)
expected=${DOCS_HUGO_VERSION//./\\.}
if [[ ! "$version" =~ ^hugo\ v$expected([[:space:]]|[-+]) || "$version" != *+extended* ]]; then
  echo "Expected Hugo Extended $DOCS_HUGO_VERSION, found $version" >&2
  exit 1
fi
echo "$version"
