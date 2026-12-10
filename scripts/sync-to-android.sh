#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ASSETS_DIR="$ROOT_DIR/android/app/src/main/assets"

rm -rf "$ASSETS_DIR/platform" "$ASSETS_DIR/games"
mkdir -p "$ASSETS_DIR/platform" "$ASSETS_DIR/games"

cp -R "$ROOT_DIR/platform"/* "$ASSETS_DIR/platform"/
cp -R "$ROOT_DIR/games"/* "$ASSETS_DIR/games"/

echo "✅ 已同步 platform/ 与 games/ 到 android/app/src/main/assets/"
