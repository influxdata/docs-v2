#!/usr/bin/env bash
set -euo pipefail

version=$1
arch=$2
destination=$3
archive="hugo_extended_${version}_linux-${arch}.tar.gz"
checksums="hugo_${version}_checksums.txt"
release="https://github.com/gohugoio/hugo/releases/download/v${version}"
download_dir=$(mktemp -d)
trap 'rm -rf "$download_dir"' EXIT

for asset in "$archive" "$checksums"; do
  curl --fail --location --silent --show-error \
    --retry 3 --retry-all-errors --retry-delay 2 \
    --connect-timeout 15 --max-time 120 \
    --output "$download_dir/$asset" "$release/$asset"
done

(
  cd "$download_dir"
  awk -v archive="$archive" '$2 == archive { print; found = 1 } END { if (!found) exit 1 }' "$checksums" \
    | sha256sum --check --strict
)
mkdir -p "$destination"
tar --extract --gzip --file "$download_dir/$archive" --directory "$destination" hugo
