#!/usr/bin/env bash
# Composites a person-cutout video onto the iMessage render.
# Usage: ./compose-overlay.sh <reaction_video.mp4> [out_path]
#
# Pipeline:
#   1. Extract frames at 24fps from the reaction video (scaled to 512w)
#   2. Run rembg (u2net_human_seg) to remove background -> RGBA PNGs
#   3. Encode as VP9 WebM with alpha
#   4. Overlay onto out/imessage.mp4 at bottom-left, looped to length
set -euo pipefail

SRC="${1:?usage: compose-overlay.sh <reaction.mp4> [out]}"
OUT="${2:-out/imessage_overlay.mp4}"
WORK="work"

rm -rf "$WORK/frames" "$WORK/cutout"
mkdir -p "$WORK/frames" "$WORK/cutout" out

ffmpeg -y -i "$SRC" -vf "fps=24,scale=512:-2" "$WORK/frames/f_%04d.png"

python3 scripts/segment.py

# ProRes 4444 reliably preserves the alpha channel; VP9 webm in ffmpeg
# silently strips it even with -auto-alt-ref 0 / -lag-in-frames 0.
ffmpeg -y -framerate 24 -i "$WORK/cutout/f_%04d.png" \
  -c:v prores_ks -profile:v 4444 -pix_fmt yuva444p10le \
  "$WORK/cutout.mov"

ffmpeg -y -i out/imessage.mp4 -stream_loop -1 -i "$WORK/cutout.mov" \
  -filter_complex "[1:v]scale=500:-1[ov];[0:v][ov]overlay=20:main_h-overlay_h-10:shortest=1" \
  -c:v libx264 -pix_fmt yuv420p -preset fast -crf 20 \
  "$OUT"

echo "wrote $OUT"
