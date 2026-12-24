# LADDER-CLIPS: what the old branch still gives us (lane A, 24 December 2026)

The owner asked on 24 December, 01:14 UTC (GPT's list 95fb3ca00, "Branch recovery"), to assess the ladder animations on
`wip/british-soldier` against today's animator and clip set, and to take over only what fits. Read and tried on main
9f8429ea4 at 02:10 UTC; nothing changed, nothing claimed for building yet.

**Short answer: most of it survives.** The five clips, the tools that made them, the rule that picks a clip and its tests
work on today's main as they are (19 of 19 tests). The four places where the match draws a body are set by hand. Two
things the old version left open have to be solved before it can ship: hands that keep up with the climb, and a body that
stays where shots are tested. **Size M, a feature of its own; no movement rule changes.**

## What is there (3a207c63c, 30 November)

| Part | On today's main |
|---|---|
| Five clips, taken over to our skeleton: getting on (2.0 s), loop (1.6 s), slow (3.0 s), fast (0.73 s), stepping off at the top (4.0 s); `content/clip-sets/shooter.json`, its lock, `characters/shooter_clips.glb` (105 → 255 kB) | applies as it is; the five walking and shooting clips in the file are the same ones |
| The tools: `clip-set.mjs` (keeps clips whose download isn't at hand, measures the rise), `retarget.mjs` (`climbInPlace`, `faceAhead`), their tests | apply as they are, 11 of 11 |
| `game/ladderClips.ts`: which clip at what pace (on at the foot, loop, slow, fast when sprinting, off at the top; the same backwards going down; still when holding on), and where a body stands before the rungs | a new file, applies; 8 of 8 tests |
| `game/characterAnimator.ts` (`driveClimb`), `game/view.ts` (`climbOf`) | 12 of 16 places fit by themselves, 4 by hand |
| The character (Lt. Thistlewood), his tables, roulette | **not taken:** the Royal Engineer came to main separately as Lt. Percival Thornbury |

**Whose they are:** Meshy, owned (the owner's upload of 29 November, from the officer's file); to be recorded in
provenance with the clip set.

**Today** a climbing body has no pose of its own: it walks or falls in the air, gun raised.

## What has to be solved

1. **Hands against rungs.** The game climbs at 3.2 m/s for everybody. The clips climb at 0.34 (loop), 0.36 (slow) and 0.62 m/s
   (fast), and the old rule plays them at most three times as fast: 1.0 and 1.9 m/s. So hands and feet slide over the
   rungs for two thirds of the way. Played faster still the loop would run at nine times its pace. **Proposal:** tie the
   clip to the height climbed, not to time, give one cycle more height (about 1.2 m, two to three cycles a second at full
   pace), and set each hand on the nearest rung (they are drawn every 30 cm, 10 cm off the wall) with the arm solver the
   guns use. That also answers the different body sizes.
2. **The body stays where it is.** The old version drew a climber at a fixed distance before the rungs and turned to the
   wall. On the ladder a body may be anywhere from 30 cm behind it to 75 cm in front, and shots are tested where the host has
   it: moved, one would see a head half a metre from where it can be hit. **Proposal:** leave the place, turn the body, and
   let the arms reach.
3. **Shooting from a ladder is allowed** (tried: six rounds in a second on the way up). The old version put both hands on the
   rungs and took the aim away. **Proposal:**
   while someone fires or aims, the upper body keeps the gun as today, the legs and the free hand stay on the ladder.
4. **Newer states since then:** leaning, rolling, lying down, vaulting over an edge, riding. A climb gives way to each.

## How it would be proven

The eight old tests; new ones for each point above (a hand within 5 cm of a rung over a whole climb, small, standard and
large; the drawn body where the host has it; the gun raised while firing). Pictures up, down, holding on, on and off at both
ends, sprinting, firing, for the three sizes, near and at the far level of detail; vines too (`style: vines`). Bots climb by
the same code. The download grows by 150 kB for everybody who sees a character: against the size limit. Not for bodies
that float or roll.

## The dance "Indoor Swing"

Separate, and not on that branch: only a claim, no clip. It is in the same file of the owner's (docs/CHARACTERS.md, "The
eight from the subfolder"); it needs that file once more, our skeleton's version of it, and a place in the end-of-match
dances. Size S, on its own.

## Order

After Match Setup's landing at the earliest (one feature at a time per lane), beside the repairs already in hand. The old
branch stays as it is, for reference; it is never merged whole.
