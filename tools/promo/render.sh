#!/usr/bin/env bash
# Re-render the promo video: deterministic 60fps capture + synthesised sound.
#
# Needs: Node 18+, Playwright with Chromium (npm i -D playwright && npx playwright install chromium),
#        Python 3 with numpy, and ffmpeg.
# Usage:  tools/promo/render.sh [output.mp4]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
OUT="${1:-$ROOT/lucius-promo-1080p60.mp4}"
WORK="$(mktemp -d)"
trap 'kill ${PREVIEW_PID:-0} 2>/dev/null || true; rm -rf "$WORK"' EXIT

cd "$ROOT"
npm run build
npx vite preview --port 4173 --strictPort >/dev/null 2>&1 &
PREVIEW_PID=$!
sleep 2

node "$HERE/prep.cjs" "$WORK/profile"                 # sample data, setup done
node "$HERE/capture.cjs" "$WORK/profile" "$WORK/frames" # ~5 min: 1 frame = exactly 1/60 s
python3 "$HERE/sound.py" "$WORK/events.json" "$WORK/soundtrack.wav"

DUR=$(python3 -c "import json;e=json.load(open('$WORK/events.json'));print(e['frames']/e['fps'])")
FO=$(python3 -c "print(round($DUR-1.4,3))")
ffmpeg -y -hide_banner -v error -framerate 60 -i "$WORK/frames/f%05d.png" -i "$WORK/soundtrack.wav" \
  -filter_complex "[0:v]fade=t=in:st=0:d=0.4,fade=t=out:st=$FO:d=1.4,format=yuv420p[v]" \
  -map "[v]" -map 1:a -c:v libx264 -preset slow -crf 17 -profile:v high -level 4.2 -r 60 \
  -c:a aac -b:a 256k -ar 48000 -movflags +faststart -shortest "$OUT"
echo "Wrote $OUT"
