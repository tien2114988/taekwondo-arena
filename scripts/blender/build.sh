#!/bin/sh
# Dựng lại toàn bộ nhân vật (khoảng 4 phút). Cần Blender 5.2, tiện ích MPFB 2 và gói makehuman_system_assets đã cài trong hồ sơ Blender (ASSETS.md).
# Chạy: scripts/blender/build.sh
set -e
cd "$(dirname "$0")/../.."
B=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
b() { f=$1; shift; "$B" -b --python-exit-code 1 -P "scripts/blender/$f.py" -- "$@"; }
node scripts/blender/helmet.mjs
b body chung hong referee
b uniform pants
b uniform jacket
b gear all
b cloth all
b coat
for w in chung hong referee; do b skin $w; done
node scripts/build-character.mjs
