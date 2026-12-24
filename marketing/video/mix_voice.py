"""Put an AI voiceover line by line onto a video's scenes.

Usage:
  python3 -I mix_voice.py <voice.mp3> <video.mp4> <out.mp4> <scene starts, comma separated> [total seconds]

The voice file must read the script's lines in order, one per scene. The script
finds the pauses and picks N-1 of them as line breaks (N = number of scenes)
so that every line fits its scene, preferring the longest pauses, and starts each line 0.2 s after its scene begins. It stops with an
error if a line would run into the next scene, so you can lengthen that scene.
"""
import re, subprocess, sys

voice, video, out, starts_arg = sys.argv[1:5]
starts = [float(x) for x in starts_arg.split(",")]
total = float(sys.argv[5]) if len(sys.argv) > 5 else float(subprocess.run(
    ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video],
    capture_output=True, text=True).stdout)
dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", voice],
                           capture_output=True, text=True).stdout)
log = subprocess.run(["ffmpeg", "-hide_banner", "-i", voice, "-af", "silencedetect=noise=-38dB:d=0.2", "-f", "null", "-"],
                     capture_output=True, text=True).stderr
gaps = list(zip(map(float, re.findall(r"silence_start: ([\d.]+)", log)), map(float, re.findall(r"silence_end: ([\d.]+)", log))))
gaps = [g for g in gaps if g[0] > 0.05 and g[1] < dur - 0.05]
n = len(starts)
if len(gaps) < n - 1:
    sys.exit(f"Found {len(gaps)+1} spoken parts but the video has {n} scenes: put each line on its own line and generate again.")
# choose n-1 pauses in order so every line fits its scene, preferring long pauses
room = [(starts[i + 1] if i + 1 < n else total) - starts[i] - 0.16 for i in range(n)]
pts = [(0.0, 0.0)] + gaps + [(dur, dur)]          # (speech ends, next speech starts)
G = len(pts)
best = {(0, 0): (0.0, None)}                        # (point index, lines used) -> (score, prev point)
for j in range(1, G):
    for k in range(1, n + 1):
        cand = None
        for i in range(j):
            if (i, k - 1) not in best: continue
            if (k == n) != (j == G - 1): continue
            length = pts[j][0] - pts[i][1]
            if length > room[k - 1]: continue
            score = best[(i, k - 1)][0] + (pts[j][1] - pts[j][0] if j < G - 1 else 0)
            if cand is None or score > cand[0]: cand = (score, i)
        if cand: best[(j, k)] = cand
if (G - 1, n) not in best:
    sys.exit("The voice cannot be split so that every line fits its scene: check the line count or lengthen scenes.")
idx, j = [], G - 1
for k in range(n, 0, -1):
    idx.append(j); j = best[(j, k)][1]
idx.append(0); idx.reverse()
lines = [(pts[idx[m]][1], pts[idx[m + 1]][0]) for m in range(n)]
parts, labels = [], []
for i, ((a, b), st) in enumerate(zip(lines, starts)):
    a2, b2 = max(0, a - 0.05), min(dur, b + 0.1)
    end = starts[i + 1] if i + 1 < n else total
    at = st + max(0.0, min(0.05 if i == 0 else 0.2, end - st - (b2 - a2) - 0.01))
    print(f"line {i+1}: voice {a2:.2f}-{b2:.2f} -> video {at:.2f}-{at+b2-a2:.2f} (scene ends {end:.2f})")
    if at + b2 - a2 > end + 0.01:
        sys.exit(f"Line {i+1} is {at+b2-a2-end:.2f}s too long for its scene: lengthen that scene.")
    ms = int(at * 1000)
    parts.append(f"[0:a]atrim={a2}:{b2},asetpts=PTS-STARTPTS,afade=t=in:d=0.03,afade=t=out:st={b2-a2-0.06:.3f}:d=0.06,adelay={ms}|{ms}[l{i}]")
    labels.append(f"[l{i}]")
fc = ";".join(parts) + ";" + "".join(labels) + f"amix=inputs={n}:normalize=0,apad,atrim=0:{total},loudnorm=I=-16:TP=-1.5:LRA=11[a]"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", voice, "-i", video, "-filter_complex", fc, "-map", "1:v", "-map", "[a]",
                "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", out], check=True)
print("saved", out)
