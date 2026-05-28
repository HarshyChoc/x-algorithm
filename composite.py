import cv2
import numpy as np
import subprocess

VID1 = "/root/.claude/uploads/a29f87ec-5353-481e-ba44-06602bfcffa1/8970afe9-05284.mp4"  # screen recording
VID2 = "/root/.claude/uploads/a29f87ec-5353-481e-ba44-06602bfcffa1/38ab4bdf-05282.mp4"  # green screen phone
OUTPUT = "/tmp/output.mp4"

# Phone screen corners in vid2 at full 1080x2210
# Detected from first frame of vid2 via minAreaRect on green screen
# Ordered: TL, TR, BR, BL
DST_CORNERS = np.float32([
    [546, 364],   # TL
    [1039, 634],  # TR
    [427, 1752],  # BR
    [-65, 1481],  # BL - extends off left edge of frame
])

VID1_W, VID1_H = 1080, 2384
SRC_CORNERS = np.float32([
    [0, 0],
    [VID1_W, 0],
    [VID1_W, VID1_H],
    [0, VID1_H],
])

M = cv2.getPerspectiveTransform(SRC_CORNERS, DST_CORNERS)

cap2_probe = cv2.VideoCapture(VID2)
out_w = int(cap2_probe.get(cv2.CAP_PROP_FRAME_WIDTH))
out_h = int(cap2_probe.get(cv2.CAP_PROP_FRAME_HEIGHT))
fps = cap2_probe.get(cv2.CAP_PROP_FPS)
n_frames = int(cap2_probe.get(cv2.CAP_PROP_FRAME_COUNT))
cap2_probe.release()

print(f"Output: {out_w}x{out_h} @ {fps}fps, {n_frames} frames")

# ── Build static reference green mask from first frame of vid2 ──────────────
cap2_ref = cv2.VideoCapture(VID2)
ret, ref_frame = cap2_ref.read()
cap2_ref.release()

hsv_ref = cv2.cvtColor(ref_frame, cv2.COLOR_BGR2HSV)
lower_green = np.array([50, 130, 80])
upper_green = np.array([80, 255, 255])
ref_mask = cv2.inRange(hsv_ref, lower_green, upper_green)
kernel_big = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25))
ref_mask = cv2.morphologyEx(ref_mask, cv2.MORPH_CLOSE, kernel_big)
ref_mask = cv2.morphologyEx(ref_mask, cv2.MORPH_OPEN, kernel_big)

# Keep only the LARGEST connected component (phone screen)
num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(ref_mask, connectivity=8)
largest_label = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
static_mask = (labels == largest_label).astype(np.uint8) * 255

print(f"Static phone screen mask: {np.sum(static_mask > 0)} pixels")

# Dilate slightly to cover any edge spill from the green screen
dilate_k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
static_mask_eroded = cv2.dilate(static_mask, dilate_k, iterations=1)

cap1 = cv2.VideoCapture(VID1)
cap2 = cv2.VideoCapture(VID2)

fourcc = cv2.VideoWriter_fourcc(*'mp4v')
writer = cv2.VideoWriter('/tmp/output_noaudio.mp4', fourcc, fps, (out_w, out_h))

kernel_frame = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))

frame_idx = 0
while True:
    ret2, frame2 = cap2.read()
    if not ret2:
        break

    ret1, frame1 = cap1.read()
    if not ret1:
        # Loop or hold last frame
        cap1.set(cv2.CAP_PROP_POS_FRAMES, int(cap1.get(cv2.CAP_PROP_FRAME_COUNT)) - 1)
        ret1, frame1 = cap1.read()

    # Warp the screen recording into the phone screen shape
    warped = cv2.warpPerspective(frame1, M, (out_w, out_h))

    # Per-frame green detection (handles fingers passing over screen)
    hsv2 = cv2.cvtColor(frame2, cv2.COLOR_BGR2HSV)
    per_frame_green = cv2.inRange(hsv2, lower_green, upper_green)
    per_frame_green = cv2.morphologyEx(per_frame_green, cv2.MORPH_CLOSE, kernel_frame)
    per_frame_green = cv2.morphologyEx(per_frame_green, cv2.MORPH_OPEN, kernel_frame)

    # Composite mask:
    # - Use static_mask_eroded as base (phone screen region)
    # - Subtract areas where finger covers screen (per_frame_green shrinks when finger is over it)
    # - The static mask ensures we never bleed outside the phone screen area
    composite_mask = cv2.bitwise_and(static_mask_eroded, per_frame_green)

    # Feathered float mask for smooth blending
    mask_f = cv2.GaussianBlur(composite_mask.astype(np.float32), (15, 15), 0) / 255.0
    mask_3 = np.stack([mask_f] * 3, axis=2)

    composite = (warped.astype(np.float32) * mask_3 +
                 frame2.astype(np.float32) * (1.0 - mask_3)).astype(np.uint8)

    writer.write(composite)
    frame_idx += 1
    if frame_idx % 10 == 0:
        print(f"  Frame {frame_idx}/{n_frames}")

cap1.release()
cap2.release()
writer.release()
print(f"Done: {frame_idx} frames")

# Mux with vid2 audio
cmd = [
    'ffmpeg', '-y',
    '-i', '/tmp/output_noaudio.mp4',
    '-i', VID2,
    '-c:v', 'libx264', '-crf', '18', '-preset', 'slow',
    '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '192k',
    '-map', '0:v:0',
    '-map', '1:a:0',
    '-shortest',
    OUTPUT
]
result = subprocess.run(cmd, capture_output=True, text=True)
if result.returncode == 0:
    import os
    size = os.path.getsize(OUTPUT)
    print(f"Output: {OUTPUT} ({size/1e6:.1f} MB)")
else:
    print("FFmpeg error:", result.stderr[-600:])
