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
