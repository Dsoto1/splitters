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
| Split, seat 1 in first person, watched by seat 2 | 11, 0 | 11, 0 (added 10:35 UTC; same sizes) |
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
- Flicker flows: not run here; all 17 passed in CI on this code (lane B's lead).

## Shots beside a gun swap (added 10:35 UTC; `swap.mjs`, `swap.py`; split screen, Balam, rifle and pistol)

Four swaps a run: asked for on the frame after a round (rifle to pistol, pistol to rifle), and on the same frame as a round
(both ways); then two rounds from the new gun. **9 rounds give 9 kicks and no doubles in both seats.**
- **Seat 1 shooting: every kick is on the gun that fired, at that gun's size (9 of 9).**
- **Seat 2 shooting: 8 of 9.** A pistol round on frame 39, the rifle asked for on frame 40: the kick came on frame 41, on the
  rifle, at the rifle's size (3.6 cm back instead of 2.1). The shots just after a swap were right.
- **Cause:** seat 1's own body starts its kick with the predicted shot (view.ts:4223, `seat.index === 0`). Seat 2's body
  waits for the match's shot event (session.ts:3652), 1 or 2 frames later (2 on main before R1 and R2), and that call doesn't
  say which gun fired, so the kick is sized for the one in hand by then. By the same code another player's body online
  should do it too when their shot and swap arrive together; not tested.
- **Size of it:** cosmetic, on the third-person body only, and only when the swap follows the shot by a frame or two. No round
  goes without a kick or gets two. If it is ever fixed: the call carries the gun that fired, and a kick for a gun no longer
  in hand is left out. Nothing built.

Read a run: `gunzip -k balam-A-seat1-shoots.json.gz; python3 check.py balam-A-seat1-shoots.json`.
