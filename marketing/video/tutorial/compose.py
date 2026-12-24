import os, subprocess, math, shutil
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter

import sys
HERE = os.path.dirname(os.path.abspath(__file__))
KIT = os.path.dirname(HERE)
# Usage: python3 -I compose.py <screen-recording.mp4> <out.mp4> [work-dir]
SRC = sys.argv[1] if len(sys.argv) > 1 else ""
D = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, "work")
FB = f"{KIT}/fonts/NotoSansBengali-Bold.ttf"
FS = f"{KIT}/fonts/NotoSansBengali-SemiBold.ttf"
FI = "/usr/share/fonts/opentype/inter/Inter-Bold.otf"
LOGO = f"{KIT}/assets/tut-logo.png"
os.makedirs(D, exist_ok=True)
W = H = 1080
FPS = 30
INK = (7, 30, 23); GREEN = (15, 118, 110); GREEN2 = (16, 185, 129); MUTED = (75, 91, 85)
SW = 900                      # source frames are scaled to this width
CROP_TOP = 0.055              # hide the phone's status bar (clock, recording dot)

def font(p, s): return ImageFont.truetype(p, s, layout_engine=ImageFont.Layout.RAQM)

# segments: (start, end, speed); scenes group segments under one caption and camera
SCENES = [
    dict(kind="intro", dur=2.6),
    dict(segs=[(19.6, 22.6, 1.0)], text="নিচের মেনু থেকে \"ঝুঁকি চেক\" চাপুন", zoom=1.0, fy=0.75),
    dict(segs=[(22.6, 23.5, 1.0), (25.0, 30.2, 2.0)], text="কাস্টমারের ফোন নম্বরটি লিখুন", zoom=1.55, fy=0.27, blur_input=True),
    dict(segs=[(30.2, 34.4, 1.15)], text="\"ঝুঁকি চেক করুন\" চাপুন", zoom=1.45, fy=0.33, blur_input=True),
    dict(segs=[(34.4, 36.6, 0.88)], text="সবুজ: নিশ্চিন্তে ক্যাশ অন ডেলিভারিতে পাঠান", zoom=1.4, fy=0.42),
    dict(segs=[(36.6, 41.0, 1.35)], text="কোন কুরিয়ারে কতটা সফল, সব এক জায়গায়", zoom=1.15, fy=0.5),
    dict(segs=[(70.6, 77.3, 2.2)], text="আরেকটা নম্বর চেক করে দেখি", zoom=1.45, fy=0.3),
    dict(segs=[(77.3, 81.0, 1.0)], text="কম রেশিও: আগে অগ্রিম নিয়ে তারপর পাঠান", zoom=1.4, fy=0.38),
    dict(segs=[(82.0, 90.2, 1.5)], text="কুরিয়ারের হিসাব আর ফ্রড রিপোর্টও দেখতে পাবেন", zoom=1.15, fy=0.55),
    dict(kind="outro", dur=3.4),
]

TPL = [(cv2.imread(f"{HERE}/tpl_input.png", 0), 4 / 11), (cv2.imread(f"{HERE}/tpl_line.png", 0), 4 / 12)]

def extract():
    out = f"{D}/src"
    if os.path.isdir(out): shutil.rmtree(out)
    os.makedirs(out)
    for si, sc in enumerate(SCENES):
        for gi, (a, b, sp) in enumerate(sc.get("segs", [])):
            d = f"{out}/{si}_{gi}"; os.makedirs(d)
            subprocess.run(["ffmpeg", "-v", "error", "-ss", str(a), "-to", str(b), "-i", SRC,
                            "-vf", f"setpts=(PTS-STARTPTS)/{sp},fps={FPS},scale={SW}:-2", "-q:v", "2", f"{d}/%05d.jpg"], check=True)

def blur_box(img, x0, y0, x1, y1):
    x0, y0 = max(0, int(x0)), max(0, int(y0)); x1, y1 = min(img.shape[1], int(x1)), min(img.shape[0], int(y1))
    if x1 - x0 < 4 or y1 - y0 < 4: return
    roi = img[y0:y1, x0:x1]
    img[y0:y1, x0:x1] = cv2.GaussianBlur(roi, (0, 0), 9)

def mask(img, blur_input):
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    for tpl, cut in TPL:
        res = cv2.matchTemplate(gray, tpl, cv2.TM_CCOEFF_NORMED)
        ys, xs = np.where(res > 0.72)
        done = []
        for y, x in sorted(zip(ys, xs), key=lambda p: -res[p[0], p[1]]):
            if any(abs(x - a) < 20 and abs(y - b) < 20 for a, b in done): continue
            done.append((x, y))
            th, tw = tpl.shape
            blur_box(img, x + tw * cut, y - 4, x + tw + 6, y + th + 4)
    if blur_input:
        k = SW / 640
        # the input box before scrolling: digits after "0171"
        blur_box(img, 160 * k, 393 * k, 300 * k, 442 * k)
    return img

def load(path, blur_input):
    img = cv2.imread(path)
    img = mask(img, blur_input)
    img = img[int(img.shape[0] * CROP_TOP):]
    return Image.fromarray(cv2.cvtColor(img, cv2.COLOR_BGR2RGB))

def background():
    bg = Image.new("RGB", (W, H), (248, 250, 249))
    d = ImageDraw.Draw(bg)
    for y in range(H):
        c = int(249 - 10 * y / H); d.line([(0, y), (W, y)], fill=(c - 2, c, c - 1))
    wave = Image.new("RGBA", (W, H), (0, 0, 0, 0)); wd = ImageDraw.Draw(wave)
    wd.ellipse([-420, 700, W + 420, 1960], fill=GREEN + (255,))
    wd.ellipse([-240, 760, W + 600, 2020], fill=GREEN2 + (70,))
    bg.paste(wave, (0, 0), wave)
    return bg.convert("RGBA")

BG = background()
LOGO_IM = Image.open(LOGO).convert("RGBA").resize((50, 50), Image.LANCZOS)

def brand(canvas, alpha=1.0):
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    lay.alpha_composite(LOGO_IM, (W - 290, 30))
    ImageDraw.Draw(lay).text((W - 230, 36), "SalesRescue", font=font(FI, 32), fill=INK)
    if alpha < 1: lay.putalpha(lay.getchannel("A").point(lambda v: int(v * alpha)))
    canvas.alpha_composite(lay)

def ease_out(t): t = max(0., min(1., t)); return 1 - (1 - t) ** 3
def ease_io(t): t = max(0., min(1., t)); return 4 * t * t * t if t < .5 else 1 - (-2 * t + 2) ** 3 / 2

BASE_H = 860                  # phone screen height on the canvas at zoom 1
_mask_cache = {}
def round_mask(w, h, r):
    key = (w, h, r)
    if key not in _mask_cache:
        if len(_mask_cache) > 60: _mask_cache.clear()
        m = Image.new("L", (w, h), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, w - 1, h - 1], radius=r, fill=255)
        _mask_cache[key] = m
    return _mask_cache[key]

def place_phone(canvas, screen, zoom, fy):
    sh = int(BASE_H * zoom); sw = int(sh * screen.width / screen.height)
    scr = screen.resize((sw, sh), Image.BILINEAR)
    bez = int(13 * zoom); fw, fh = sw + 2 * bez, sh + 2 * bez
    # centred at zoom 1; when zoomed, the focus line sits at y=600
    cx = W / 2
    top_centered = 205 + (BASE_H + 26 - fh) / 2
    top_focus = 600 - (bez + fy * sh)
    s = max(0., min(1., (zoom - 1) / 0.35))
    top = top_centered * (1 - s) + top_focus * s
    top = min(top, 205)
    top = max(top, H - fh + 30)
    x = int(cx - fw / 2); y = int(top)
    sh_l = Image.new("RGBA", (fw + 80, fh + 80), (0, 0, 0, 0))
    ImageDraw.Draw(sh_l).rounded_rectangle([40, 40, fw + 40, fh + 40], radius=int(56 * zoom), fill=(0, 0, 0, 80))
    sh_l = sh_l.filter(ImageFilter.GaussianBlur(20))
    canvas.alpha_composite(sh_l, (x - 30, y - 18))
    frame = Image.new("RGBA", (fw, fh), (0, 0, 0, 0))
    ImageDraw.Draw(frame).rounded_rectangle([0, 0, fw - 1, fh - 1], radius=int(52 * zoom), fill=(20, 20, 22, 255))
    frame.paste(scr, (bez, bez), round_mask(sw, sh, int(40 * zoom)))
    canvas.alpha_composite(frame, (x, y))

def header(canvas, text, t, prev_text=None):
    plate = Image.new("RGBA", (W, H), (0, 0, 0, 0)); pd = ImageDraw.Draw(plate)
    pd.rectangle([0, 0, W, 190], fill=(248, 250, 249, 255))
    for i in range(26): pd.line([(0, 190 + i), (W, 190 + i)], fill=(248, 250, 249, int(255 * (1 - i / 26))))
    canvas.alpha_composite(plate)
    brand(canvas)
    f = font(FB, 42)
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    a = ease_out(t / 0.28)
    tw = d.textlength(text, font=f)
    d.text(((W - tw) / 2, 112 + 18 * (1 - a)), text, font=f, fill=INK + (int(255 * a),))
    if prev_text and a < 1:
        pw = d.textlength(prev_text, font=f)
        d.text(((W - pw) / 2, 112 - 18 * a), prev_text, font=f, fill=INK + (int(255 * (1 - a) ** 2),))
    canvas.alpha_composite(lay)

def intro(t, first_screen):
    c = BG.copy()
    brand(c, ease_out(t / 0.4))
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    for i, (line, col) in enumerate([("ফেক অর্ডার?", INK), ("এক নম্বরেই", INK), ("ধরে ফেলুন", GREEN)]):
        a = ease_out((t - 0.1 - i * 0.14) / 0.35)
        d.text((80 + 30 * (1 - a), 330 + i * 80), line, font=font(FB, 56), fill=col + (int(255 * a),))
    a = ease_out((t - 0.6) / 0.35)
    d.text((80, 600), "SalesRescue অ্যাপে ঝুঁকি চেক", font=font(FS, 30), fill=MUTED + (int(255 * a),))
    c.alpha_composite(lay)
    a = ease_out(t / 0.5)
    ph = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    place_phone(ph, first_screen, 0.82, 0.5)
    ph = ph.transform(ph.size, Image.AFFINE, (1, 0, -260 - 120 * (1 - a), 0, 1, 0))
    ph.putalpha(ph.getchannel("A").point(lambda v: int(v * a)))
    c.alpha_composite(ph)
    return c

def outro(t):
    c = BG.copy()
    a = ease_out(t / 0.4)
    lg = Image.open(LOGO).convert("RGBA").resize((160, 160), Image.LANCZOS)
    sc = 0.85 + 0.15 * a
    lg = lg.resize((int(160 * sc), int(160 * sc)), Image.LANCZOS)
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); lay.alpha_composite(lg, ((W - lg.width) // 2, 300 + (160 - lg.height) // 2))
    lay.putalpha(lay.getchannel("A").point(lambda v: int(v * a)))
    c.alpha_composite(lay)
    d = ImageDraw.Draw(c)
    for text, y, size, col, delay in [("হয়ে গেল ঝুঁকি চেক!", 510, 50, INK, 0.2), ("ফেক অর্ডারের লস কমান, নিশ্চিন্তে পাঠান", 585, 32, MUTED, 0.35), ("salesrescue.com · ১৪ দিন ফ্রি", 650, 34, GREEN, 0.5)]:
        b = ease_out((t - delay) / 0.35)
        f = font(FB if size > 40 or col == GREEN else FS, size)
        lay2 = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d2 = ImageDraw.Draw(lay2)
        tw = d2.textlength(text, font=f)
        d2.text(((W - tw) / 2, y + 14 * (1 - b)), text, font=f, fill=col + (int(255 * b),))
        c.alpha_composite(lay2)
    return c

def render(out):
    extract()
    frames_dir = f"{D}/frames"
    if os.path.isdir(frames_dir): shutil.rmtree(frames_dir)
    os.makedirs(frames_dir)
    n = 0
    starts = []
    prev_cam = (1.0, 0.5); prev_text = None; last = None
    first_screen = None
    for si, sc in enumerate(SCENES):
        starts.append(n / FPS)
        if sc.get("segs"):
            files = []
            for gi in range(len(sc["segs"])):
                d = f"{D}/src/{si}_{gi}"
                # the empty input (placeholder) needs no blur, only once digits are typed
                files += [(f"{d}/{f}", sc.get("blur_input", False) and not (si == 2 and gi == 0)) for f in sorted(os.listdir(d))]
            if first_screen is None: first_screen = load(files[0][0], False)
            cam_from = prev_cam; cam_to = (sc["zoom"], sc["fy"])
            for i, (path, blur) in enumerate(files):
                t = i / FPS
                k = ease_io(t / 0.45)
                zoom = cam_from[0] + (cam_to[0] - cam_from[0]) * k
                fy = cam_from[1] + (cam_to[1] - cam_from[1]) * k
                canvas = BG.copy()
                place_phone(canvas, load(path, blur), zoom, fy)
                header(canvas, sc["text"], t, prev_text)
                img = canvas.convert("RGB")
                img.save(f"{frames_dir}/{n:05d}.jpg", quality=92); n += 1; last = img
            prev_cam = cam_to; prev_text = sc["text"]
        else:
            frames = int(sc["dur"] * FPS)
            for i in range(frames):
                t = i / FPS
                if sc["kind"] == "intro":
                    if first_screen is None:
                        d0 = f"{D}/src/1_0"; first_screen = load(f"{d0}/{sorted(os.listdir(d0))[0]}", False)
                    img = intro(t, first_screen).convert("RGB")
                    # hand off to the first scene: quick 0.2s dissolve at the end
                else:
                    img = outro(t).convert("RGB")
                    if last is not None and i < 6: img = Image.blend(last, img, (i + 1) / 7)
                img.save(f"{frames_dir}/{n:05d}.jpg", quality=92); n += 1; last = img
    import json
    json.dump({"starts": starts, "total": n / FPS}, open(f"{D}/timing.json", "w"))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", str(FPS), "-i", f"{frames_dir}/%05d.jpg",
                    "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo", "-shortest",
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "19", "-preset", "medium", "-c:a", "aac", "-movflags", "+faststart", out], check=True)
    print("frames", n, "seconds", n / FPS)

if __name__ == "__main__":
    import sys
    render(sys.argv[2])
