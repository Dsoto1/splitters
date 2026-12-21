# CQ01 combined check: R1 (0ae6fc352) + R2 (c150335ce)

`proto/cq01-recoil-combined`, never lands. Same settings as the study (docs/core-feel/2026-12-21-cq01-recoil.md): rifle,
arena, frozen 60 fps clock, 5 single shots and a 6-round burst. "Before" is main f96af5d8a. Read with `check.py`.

**Verdict: passes. One question of feel: is it big enough?**

| Check | Balam | Ser Brannock |
|---|---|---|
| Clips for 11 rounds, doubles (solo; split seat 1; split seat 2) | 11, 0 in each | 11, 0 in each |
| Seat 1 shooting in first person, seat 2 watching | 11, 0 | not run |
| Muzzle travel, a single shot from rest | 3.3–3.7 cm, up 1.7° | 2.5–2.6 cm, up 1.7° |
| Each later burst round, from the frame before it | 1.2–1.7 cm | 1.0–1.6 cm |
| Furthest from rest in the burst | 3.2 cm | 2.4 cm |
| Left 12 frames (0.2 s) after the last shot | 0.1–0.2 cm | 0.1 cm |
| Right / left palm to its grip point, idle and through every shot | 4.0 / 5.1 cm, unchanged | 2.5 / 2.4 cm, unchanged |
| Flash to the drawn muzzle, 84 lit frames | 0 cm | 0 cm |

- **Camera and aim:** solo on Balam, camera pitch, input pitch, recoil offset and third-person aim equal main's on all
  296 frames. The crosshair wasn't measured by itself; neither branch touches its code.
- **First person:** the shooter's camera is identical with R1 alone and with both. Gun and arms differ by at most 6.6 mm;
  two runs of the same build differ by up to 6.2 mm.
- **Reduce flashing:** on or off, the flash is lit on the same frames and the kick is the same (within 0.1 mm). The
  flicker flows were not run here.
- **Size on screen:** 1280x720 in two halves, the shooter about 4 m away: the front sight lifts about 3 px on a single
  shot, 1–3 px on a burst round. Clear in the enlarged strips, easy to miss at speed. The size is R2's (`SHOT_KICK_3P`).

**Two things that look like faults and aren't the kick**
- *Hit reaction:* in the first Balam run as seat 2 the gun jumped up to 9 cm. Another fighter was hitting them: it starts
  one frame after that fighter's shot and goes on after the shooter has stopped and the kick is at 0
  (`hit-reaction-balam-B.json`, frames 250–260). With the others disarmed (`CLEAN=1`) it is gone.
- *Late first shot:* Brannock as seat 2, the first phase on a fresh page: the first kick comes whole but 7 frames after
  the round. Main does the same (the study's `diag` runs). It has its own investigation.

Strips (`*-single.jpg`, `*-burst.jpg`): the other seat's view, enlarged 4x, before above after; the red line is a fixed
height. The blood in Balam seat 2's "before" row is that same hit.
