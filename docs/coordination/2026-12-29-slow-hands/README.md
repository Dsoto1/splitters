# The single slow hands: the finger search of a two-handed handgun

29 December 2026, core-feel, for lane A (the hands are yours). Measured only, nothing changed. Code: `wip/pose-cap` cba91d0e84,
which holds your HAND-SPIKE cure f8391ab366.

**What they do in that call:** `holdPistol3p` closes the fingers of both hands afresh (`closeKept` runs its `pose`). Each finger's
place is searched for step by step (`padOnTrigger`'s `golden`, for the support hand by way of `wrapSupport`), and every step turns the
finger's joints and works out their places again (`setRot`, `freshWorld`). One hand takes about 1.4 ms here, both about 3. A hold
whose fingers are kept takes 0.05 ms in the small repro.

## In a fight of 64 (St. Jasper's, 11,000 pictures a run)

- With the profiler: of the time in 1,224 calls over 2 ms, 78 % is inside `closeKept` and 12 % is the browser clearing memory.
- Without it, a second run: 551 calls over 2.5 ms, 517 of them (94 %) in a picture with a finger search.
- The two longest calls (55 and 51 ms, with the profiler) are the browser clearing memory while a hand happened to be at work, not the hands.
- The searches are 0.27 and 0.29 ms of the hands' 0.95 ms a picture.

## Why it searches again

| reason | run 1 | run 2 |
| --- | ---: | ---: |
| nothing kept for this gun: first time in these hands, or a change of gun | 1,364 (1,713 ms) | 1,311 (1,751 ms) |
| shown in full, every eighth pose (`FINGERS_FULL_EVERY`) | 618 (753 ms) | 754 (1,059 ms) |
| the hands on their way to the gun or off it | 371 (462 ms) | 266 (330 ms) |

Each hand is counted by itself. The times are for this machine.

**The third is the one that looks unintended.** `closeKept` keeps the fingers only while the hold's weight is the same as last time. On
the way up or down (`ik`, a sixth of a second) it differs at every pose, so both hands are searched at every pose, **on `coarse` and
`cached` too**, where fingers are otherwise never closed afresh. In the fight one fighter's raise had up to 18 searches in 9
pictures, 23 ms.

## Repro

`handgunRaise.test.txt` here: put it into `packages/client/test` as `handgunRaise.test.ts` and run
`vitest run packages/client/test/handgunRaise.test.ts --disable-console-intercept=true`. One body, one pistol, ten poses each, two runs:

| | hands searched | time |
| --- | ---: | ---: |
| `coarse`, held | 0 | 0.5 ms |
| `coarse`, on the way up | 20 | 14.4 to 14.8 ms |
| `coarse`, on the way down | 20 | 14.2 to 14.6 ms |
| `full`, held | 4 | 2.2 to 2.4 ms |
| `full`, on the way up or down | 20 | 14.3 to 14.7 ms |

## Not known

- Whether fingers found once at full weight can be blended in by the weight on the way up and look the same. Not tried.
- Whether one look's fingers on one gun could be kept for the next body with the same two, which would meet the first reason. The
  comment in `holdPistol3p` says the pose on the hand does not change while held fully; across bodies I have not checked it.
- Long guns: in the profile their hands were not looked at apart.

The scripts are `hands-profile.txt` and `finger-searches.txt`.
