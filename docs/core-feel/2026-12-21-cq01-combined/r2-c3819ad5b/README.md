# CQ01 combined check, repeated on R2 c3819ad5b (R1 0ae6fc352)

`proto/cq01-recoil-combined`, never lands. Same probe and settings as `../README.md`, the other two fighters disarmed.
Solo, split seat 1 and split seat 2 on Balam, then Ser Brannock; seat 1 in first person watched by seat 2 on Balam.
**Verdict: passes.** Data: `*.json.gz` (`check.py`, `crosshair.py` read them unpacked).

| Check | Balam: c150335ce → c3819ad5b | Ser Brannock |
|---|---|---|
| Clips for 11 rounds, doubles | 11, 0 in every mode | 11, 0 in every mode |
| Muzzle, a single shot from rest | 3.3–3.7 → **4.2–5.1 cm**, up 1.7° | 2.5–2.6 → **3.6–4.0 cm** |
| Each later burst round, from the frame before | 1.2–1.7 → **2.3–3.2 cm**, up 0.9–1.3° | 1.0–1.6 → **2.3–2.7 cm** |
| Furthest from rest in the burst (it levels off by the second round) | 3.2 → **5.1 cm**, up 1.7 → 2.05° | 2.4 → **4.2–4.4 cm** |
| Left 0.2 s after the last shot | 0.1–0.2 → 0.1–0.2 cm | 0.1 cm |
| First frame of the kick | the frame after the shot's → **the shot's own frame** | same |
| Right / left palm to its grip point | 4.0 / 5.1, now 4.0 / 5.0–5.1 cm | 2.5 / 2.4 cm, unchanged |
| Flash to the drawn muzzle | 0 → 0 cm | 0 cm |
| Stock point to the shoulder joint, at rest / shooting | 17.7 / 16.1–18.0 cm (not measured before) | 14.1 / 12.7–14.3 cm |

- **Stock, by eye** (`stock-close.jpg`: main, a single shot's peak, a burst's peak): seated on both; no gap, no jump,
  not sunk into the chest. It rides back with the shoulder and closes on the joint by at most 1.6 cm.
- **Crosshair, measured by itself against main** (Balam: solo, both split orders, seat 1 in first person; 296 frames
  each): every crosshair's place, size, class and style are identical on every frame. So are the camera's whole matrix
  (both seats), the pitch, the recoil offset and the third-person aim point. Difference: 0.
- **Online, both changes in** (`observer.txt`: a hosted match, a second client through a local hub, pistols): host shoots:
  11 clips on the host's page, 11 on the friend's. Friend shoots: 11 on the host's page, 0 on the friend's own, whose
  body wasn't drawn (camera squeezed to 0.3 m): R1's rule, 9 of 11 in the earlier run where it was drawn for most.
- Not run: the flicker flows (the flash's lit frames are main's, 84); first person seat 1 on Brannock.

## The size, at real speed

`../clip/kick-size-watching.mp4`: main, as built, about 2x, about 3x; five single shots then a six-round burst, 60 fps,
3.9 s, three loops; seen by a player about 4 m away in a two-player 1280x720 split, at the size drawn, the same enlarged
2x underneath. `kick-size-own-view.mp4` is the shooter's own view: Balam's back and headdress hide the gun, so only the
right arm shows a little. 2x and 3x scale back, rise and their limits (and the collarbone's limit) in `shotKick3p.ts`;
the time and the burst's cap are untouched.

| Balam / Brannock | as built | 2x | 3x |
|---|---|---|---|
| Single shot, muzzle | 4.2 / 3.6 cm, 1.7° | 8.4 / 7.1 cm, 3.4° | 12.6 / 10.5 cm, 5.0° |
| Burst, furthest from rest | 5.1 / 4.4 cm, 2.1° | 10.3 / 8.6 cm, 4.1° | 15.5 / 12.7 cm, 6.1° |
| Burst bounded (level from the third round) | yes | yes | yes |
| Left 0.2 s after the last shot | 0.1 / 0.1 cm | 0.2 / 0.2–0.3 cm | 0.3 / 0.3–0.6 cm |
| Both palms keep their distance to the grips | yes | yes (within 0.2 cm) | yes (within 0.2 cm) |
| Stock moves back at most | 4.0 / 3.2 cm | 7.5 / 6.4 cm | 11.2 / 9.4 cm |
| Stock by eye | seated | a little into the chest at the peak | **visibly into the chest at the peak** |
