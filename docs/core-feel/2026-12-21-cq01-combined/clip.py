# The real-speed comparison clip: clip.py <clip runs folder> <out.mp4> <watch|own>. Four panels (main, as built, 2x, 3x),
# the shooter at the size the game drew them (1280x720, two halves) and the same enlarged 2x underneath; 60 fps, 3 loops.
import json, subprocess, sys
from PIL import Image, ImageDraw, ImageFont
root, out, which = sys.argv[1:4]
V = [('main', 'TODAY'), ('1x', 'R2 AS BUILT'), ('2x', 'ABOUT 2x'), ('3x', 'ABOUT 3x')]
real = (556, 462, 796, 702) if which == 'watch' else (452, 150, 692, 360)
big = (604, 500, 724, 600) if which == 'watch' else (512, 180, 632, 280)
W, H1, H2, T = 240, real[3] - real[1], (big[3] - big[1]) * 2, 22
font = ImageFont.load_default(14)
n = min(len(json.load(open(f'{root}/{v}/A-seat1-shoots.json'))['rows']) for v, _ in V)
ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W*4}x{T+H1+T+H2}', '-r', '60', '-i', '-', '-c:v', 'libx264', '-crf', '14', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], stdin=subprocess.PIPE)
frames = []
for f in range(n):
    s = Image.new('RGB', (W * 4, T + H1 + T + H2), (24, 24, 28)); g = ImageDraw.Draw(s)
    for i, (v, lab) in enumerate(V):
        im = Image.open(f'{root}/{v}/A-seat1-shoots-f{f:03d}.png').convert('RGB')
        s.paste(im.crop(real), (i * W, T)); s.paste(im.crop(big).resize((W, H2), Image.LANCZOS), (i * W, T + H1 + T))
        g.text((i * W + 6, 3), lab, fill='white', font=font); g.text((i * W + 6, T + H1 + 3), 'same, enlarged 2x', fill=(190, 190, 190), font=font)
        if i: g.line([(i * W, 0), (i * W, s.height)], fill=(24, 24, 28), width=2)
    frames.append(s.tobytes())
    if f == 23: s.save(out.replace('.mp4', '-still.png'))
for _ in range(3):
    for b in frames: ff.stdin.write(b)
ff.stdin.close(); print(ff.wait(), n, 'frames,', round(n / 60, 2), 's a loop')
