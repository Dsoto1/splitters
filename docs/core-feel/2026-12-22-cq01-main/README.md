# CQ01 R1 + R2 together, on main itself (ab42c360f)

R1 (kick clips) and R2 (the third-person kick) both landed; this is the last check of the two together, on a build of
main `ab42c360f`. `proto/cq01-main-check`, never lands. Same probe and settings as the combined check on R2 c3819ad5b
(`proto/cq01-recoil-combined`, docs/core-feel/2026-12-21-cq01-combined/r2-c3819ad5b/), the other fighters disarmed.
11 rounds in each run: five single shots, then a burst of six. 296 frames each, no page errors.

**Verdict: passes. One kick per visible shot, and every size is the one the owner chose (1x).**

| Check | Balam | Ser Brannock |
|---|---|---|
| Kicks for 11 rounds, doubles: solo | 11, 0 | 11, 0 |
| Split, seat 1 shoots / seat 2 shoots | 11, 0 / 11, 0 | 11, 0 / 11, 0 |
| Split, seat 1 in first person, watched by seat 2 | 11, 0 | not run |
| Muzzle, a single shot from rest | 4.2–5.1 cm, up 1.7° | 3.6–4.0 cm, up 1.7° |
| Furthest from rest in the burst | 5.1 cm, up 2.05° | 4.4 cm, up 2.05° |
| Left 0.2 s after the last shot | 0.1–0.2 cm | 0.1 cm |
| Right / left palm to its grip point | 4.0 / 5.0–5.1 cm | 2.5 / 2.4 cm |
| Flash to the drawn muzzle | 0 cm | 0 cm |

All as in the combined check on c3819ad5b.

- **Crosshair and camera** against main before the kick (Balam: solo and the three split runs, 296 frames each): the
  crosshairs' place, size and style, both cameras' matrices, the pitch, the recoil offset and the third-person aim point
  are the same on every frame. Brannock solo was compared with the combined check's run: the same too.
- **Remote view** (`observer.txt`: a hosted match, a second client through a local hub, pistols): the host shoots 11 rounds,
  11 kicks on the host's page and 11 on the friend's; the friend shoots 11, 11 on the host's page and 11 on their own.
  In the combined check the friend's own body wasn't drawn (camera squeezed to 0.3 m), so their own page read 0; this
  time it was drawn, 2.8 m from the camera.
- **By eye** (`both-seats.jpg`, the burst's start in both seats): gun seated at the shoulder, hands on it, no jump.
- Not run: the flicker flows (the flash's lit frames are main's, 84).

Read a run: `gunzip -k balam-A-seat1-shoots.json.gz; python3 check.py balam-A-seat1-shoots.json`.
