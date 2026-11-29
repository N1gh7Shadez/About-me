# need ffmpeg
# python3 scripts/peak.py

import json
import struct
import subprocess
import sys

src = sys.argv[1] if len(sys.argv) > 1 else "assets/audios/favmusic.mp3"
out = sys.argv[2] if len(sys.argv) > 2 else "assets/data/peaks.json"
count = 160

raw = subprocess.run(
    ["ffmpeg", "-v", "error", "-i", src, "-ac", "1", "-ar", "8000", "-f", "s16le", "-"],
    check=True, capture_output=True,
).stdout
samples = struct.unpack(f"<{len(raw) // 2}h", raw)
block = len(samples) // count
levels = [(sum(s * s for s in samples[i * block:(i + 1) * block]) / block) ** 0.5 for i in range(count)]
low, high = min(levels), max(levels)
span = (high - low) or 1
data = [round(0.14 + 0.86 * ((v - low) / span) ** 2.2, 3) for v in levels]

with open(out, "w") as f:
    json.dump({"peaks": data}, f, separators=(",", ":"))
