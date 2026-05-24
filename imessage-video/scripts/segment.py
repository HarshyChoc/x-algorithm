import os
import sys
import time
from rembg import remove, new_session
from PIL import Image

session = new_session("u2net_human_seg")
src_dir = "work/frames"
dst_dir = "work/cutout"
os.makedirs(dst_dir, exist_ok=True)

files = sorted(os.listdir(src_dir))
total = len(files)
t0 = time.time()
for i, f in enumerate(files, 1):
    img = Image.open(os.path.join(src_dir, f))
    out = remove(img, session=session)
    out.save(os.path.join(dst_dir, f))
    if i % 10 == 0 or i == total:
        elapsed = time.time() - t0
        rate = i / elapsed
        eta = (total - i) / rate if rate > 0 else 0
        print(f"{i}/{total}  {rate:.2f} fps  eta {eta:.0f}s", flush=True)
print("done")
