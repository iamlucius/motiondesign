#!/usr/bin/env bash
# Re-render the promo video: deterministic 60fps capture + synthesised sound.
#
# Needs: Node 18+, Playwright with Chromium (npm i -D playwright && npx playwright install chromium),
#        Python 3 with numpy, and ffmpeg.
# Usage:  tools/promo/render.sh [output.mp4]                  full cut with sound
#         STORY=trades tools/promo/render.sh [output.mp4]     short silent cut: home → cards → Trades replay
set -euo pipefail
STORY="${STORY:-full}"
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
if [ "$STORY" = "trades" ]; then DEFAULT_OUT="$ROOT/lucius-trades-1080p60.mp4"; else DEFAULT_OUT="$ROOT/lucius-promo-1080p60.mp4"; fi
OUT="${1:-$DEFAULT_OUT}"
WORK="$(mktemp -d)"
trap 'kill ${PREVIEW_PID:-0} 2>/dev/null || true; rm -rf "$WORK"' EXIT

cd "$ROOT"
npm run build
npx vite preview --port 4173 --strictPort >/dev/null 2>&1 &
PREVIEW_PID=$!
sleep 2

if [ "$STORY" = "trades" ]; then
  node "$HERE/prep.cjs" "$WORK/profile" --oath        # sample data, setup done, all four cards
else
  node "$HERE/prep.cjs" "$WORK/profile"               # sample data, setup done
fi
if [ "$STORY" = "trades" ]; then
  node "$HERE/capture-trades.cjs" "$WORK/profile" "$WORK/frames"
else
  node "$HERE/capture.cjs" "$WORK/profile" "$WORK/frames"   # ~5 min: 1 frame = exactly 1/60 s
  python3 "$HERE/sound.py" "$WORK/events.json" "$WORK/soundtrack.wav"
fi

DUR=$(python3 -c "import json;e=json.load(open('$WORK/events.json'));print(e['frames']/e['fps'])")
FO=$(python3 -c "print(round($DUR-1.2,3))")
VF="[0:v]fade=t=in:st=0:d=0.4,fade=t=out:st=$FO:d=1.2,format=yuv420p[v]"
X264=(-c:v libx264 -preset slow -crf 17 -profile:v high -level 4.2 -r 60 -movflags +faststart)
if [ "$STORY" = "trades" ]; then
  ffmpeg -y -hide_banner -v error -framerate 60 -i "$WORK/frames/f%05d.png" -filter_complex "$VF" -map "[v]" -an "${X264[@]}" "$OUT"
else
  ffmpeg -y -hide_banner -v error -framerate 60 -i "$WORK/frames/f%05d.png" -i "$WORK/soundtrack.wav" -filter_complex "$VF" \
    -map "[v]" -map 1:a "${X264[@]}" -c:a aac -b:a 256k -ar 48000 -shortest "$OUT"
fi
echo "Wrote $OUT"
