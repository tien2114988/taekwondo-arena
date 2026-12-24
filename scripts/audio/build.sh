#!/bin/sh
# Dựng src/assets/crowd.m4a và theme.m4a. Cần: vite đang chạy (npm run dev), Google Chrome, ffmpeg, Node 20+.
set -e
cd "$(dirname "$0")"
T=$(mktemp -d)
for n in crowd theme; do node --experimental-websocket render.mjs "$n" "$T/$n.wav" & done
wait
ffmpeg -v error -y -i "$T/crowd.wav" -c:a aac -b:a 80k ../../src/assets/crowd.m4a
ffmpeg -v error -y -i "$T/theme.wav" -c:a aac -b:a 112k ../../src/assets/theme.m4a
ls -l ../../src/assets/*.m4a
