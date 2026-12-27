#!/usr/bin/env bash
# 重建 jdoc 依赖的两个绝对路径软链（幂等，可重复执行）。
# 换机或仓库目录移动后，如软链失效，请按实际路径修改下面两个目标。
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# 1) Hugo 主题目录：blog / official 位于 aboutworks 共享主题仓
THEMES_TARGET="/Volumes/About/github/aboutworks/themes"
# 2) jeminw 应用全局样式目录（文档站与应用物理同源）
CSS_TARGET="/Volumes/About/jeminw/src/css"

ln -sfn "$THEMES_TARGET" "$ROOT/themes"
mkdir -p "$ROOT/static"
ln -sfn "$CSS_TARGET" "$ROOT/static/jeminw-css"

echo "links ready:"
ls -l "$ROOT/themes" "$ROOT/static/jeminw-css"
