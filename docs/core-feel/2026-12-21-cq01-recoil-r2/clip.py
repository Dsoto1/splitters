# CQ01-RECOIL R2: before beside after at real speed, from the probe's frozen 60 fps frames (CLEAN=1 runs), the
# watcher's view (split-screen seat 1, the shooter in seat 2 about 4 m away), enlarged. MP4 (H.264) out, 60 fps.
#   python3 clip.py <before dir> <after dir> <first frame> <last frame> <out.mp4> [scale] [x0,y0,x1,y1]
import json, subprocess, sys
from PIL import Image, ImageDraw
bdir, adir, f0, f1, out = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
scale = float(sys.argv[6]) if len(sys.argv) > 6 else 2.0
box = tuple(int(v) for v in sys.argv[7].split(',')) if len(sys.argv) > 7 else (560, 100, 780, 330)
name = 'B-seat2-shoots'
def load(d):
    j = json.load(open(f'{d}/{name}.json')); sh = j['shooter']; rows = j['rows']
    rounds = [f for f in range(1, len(rows)) if rows[f]['mag'][sh] < rows[f - 1]['mag'][sh]]
    return rounds, [rows[f]['av'][sh].get('kick', 0) for f in range(len(rows))]
rb, kb = load(bdir); ra, ka = load(adir)
assert rb == ra, (rb, ra)
w = int((box[2] - box[0]) * scale); h = int((box[3] - box[1]) * scale); gap = 12; top = 40
W = (2 * w + gap + 1) // 2 * 2; H = (h + top + 1) // 2 * 2
ff = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '60',
                       '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '16', '-preset', 'slow',
                       '-movflags', '+faststart', out], stdin=subprocess.PIPE)
for f in range(f0, f1 + 1):
    canvas = Image.new('RGB', (W, H), 'white'); d = ImageDraw.Draw(canvas)
    n = sum(1 for r in ra if r <= f)
    for i, (dd, label, kick) in enumerate([(bdir, "before: main's animation (the R2 kick off)", None),
                                           (adir, 'after: R2 kick (c3819ad5b)', ka[f])]):
        im = Image.open(f'{dd}/{name}-f{f:03d}.png').convert('RGB').crop(box).resize((w, h), Image.LANCZOS)
        x = i * (w + gap); canvas.paste(im, (x, top))
        d.text((x + 4, 4), label, fill='black')
        line = f'frame {f}   round {n} of {len(ra)}' + ('   SHOT' if f in ra else '')
        if kick is not None: line += f'   kick {kick:.2f}'
        d.text((x + 4, 21), line, fill=(190, 0, 0) if f in ra else 'black')
    ff.stdin.write(canvas.tobytes())
ff.stdin.close(); assert ff.wait() == 0
print(out, f'{W}x{H}', f1 - f0 + 1, 'frames at 60 fps (real speed),', f'{scale}x')
