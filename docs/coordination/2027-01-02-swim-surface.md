# Swimming: float, dive, one hop a press. A trial to look at

**Second round, 13:30 UTC 01-02, `proto/swim-surface` 994684d253: both flaws mended.** The rows marked (2) are new; the clip's bank half is recorded again.

Branch `proto/swim-surface` 994684d253 on `wip/water-fight` 2ee64fb3b7: **never to be joined as it is.** Movement is the owner's decision. Six files, 66 lines; no server, map, format or message change.

**What it does, in water only, for people only:**

1. Let go and you drift up from any depth, about a metre a second, and lie still with your eyes out. (2)
2. Crouch dives, only while its key, B or the touch button is down, whatever Options says. Whoever comes in crouched by the toggle floats; no crouch is left over ashore.
3. Jump hops once a press. Held, you rise and lie still, and hop again only going forward with something to stand on just ahead. Held on, it hops again while your feet are still wet, not once ashore. (2)

**Bots keep today's swimming, without a line in `brain.ts`.** They do not hold jump to stay up, as we thought: they sink and walk along the bed, and press jump only when short of air (`upForAir`). Their routes lie on the bed.

## The clip

`2027-01-02-swim-surface/swim-before-after.mp4`: today on the left, the trial on the right, the same keys at the same tick, drawn frame by frame on a stopped clock, so its speed is right and says nothing about frame rate. Midnight Keel (file `iron_tide`) with a day sky put in for the clip only, then Saltmarsh Harbor's quay.

22 s, looked at whole as a sheet of frames (`sheet.jpg`). Let go: the left sinks at once, the right lies still. Crouch: only the right dives. Jump: both come up, the left bobs. Then forward to the ladder: the left sinks past it and ends under the hull, the right climbs aboard. At the quay both get out, **the left about a third of a second sooner**, because it bobs there faster; the climb itself is level. (2)

The bank part was recorded twice: the first time the map's bots shot the swimmer dead. In the second they are held still. The bank half on the right is this round's page; the sea half is the first round's, whose keys meet neither change.

## In numbers

Three body sizes, 0.8 / 1 / 1.25; "the same" means all three.

| | Today | Trial |
|---|---|---|
| Nothing held for 10 s: eyes over the water | -3.9 / -3.9 / -3.8 m, going down | 0.21 / 0.52 / 0.92 m, still; no air used |
| Jump held | bobs 0.63 m, twice a second | still |
| From 3 m under, jump held: eyes out | 1.7 to 1.8 s | 1.1 s |
| Air back after that | 2.2 s | 1.3 s (it was under for less long; the air rules are untouched) |
| Crouch held 2 s | nothing but the slow sinking | 3.9 to 4.0 m down |
| Every ladder out of the water, Midnight Keel (6) and Saltmarsh Harbor (6) | all, 1.8 to 2.0 s | all, 1.7 to 1.9 s |
| Banks, Saltmarsh Harbor (86 tries, many too high for anyone), 5 s each (2) | out of 33 / 41 / 67 | out of **36 / 44 / 67** |
| the time it takes, from 2 m off (2) | 1.07 / 1.08 / 0.88 s | **0.97 / 1.00 / 0.90 s** |
| Banks, Midnight Keel (16 tries) | 0 / 0 / 16 | 0 / 0 / 16 |
| Jump kept held ashore | no second hop | no second hop (at most 7 cm of a step up) |
| A fall of 2, 5, 9 m in, nothing held (2) | sinks to the bed | comes up and floats; at 9 m the eyes go 1.4 m under (size 1) |
| Dive 2 s with crouch, then let go (2) | never comes up; out of air, hurt | down to 3.8 m, eyes out 4 s after letting go |
| Crouch held on (2) | on the bed, air gone after 15 s, then hurt | the same: hiding on the bed still works, and still costs air |
| Swimming forward | 3.6 m/s, sprinting 5.4 | the same |
| **Swimming forward with jump held (2)** | **4.6 m/s, sprinting 6.4**: each bob leaves the water | 3.6 and 5.4 |
| A fall with jump held | comes up, bobs | comes up, still |
| Water 0.5 and 0.9 m deep | stands, walks, jumps 1.17 m | the same |
| Water 1.1, 1.5, 2 m deep | walks on the bed | swims at the surface, as fast (14.6 m in 4 s) |
| A current of 2 m/s, 6 s | 11.9 m with it, sinking | 11.9 m with it, floating |
| Swamp, acid, lava | | the same to the last digit, 9 runs of 9 |

**Page and host** (the page's own prediction against the match, no browser, a minute of floating, swimming, diving, hopping and climbing out at Saltmarsh Harbor's quay): **0 corrections** at 0, 100 and 200 ms each way, as today. A first run said 25. They were all ashore, at a rowing boat my test had left out of the page's world; with the boat in, the same route gives 0. On dry land there, today's movement and the trial gave the same count, 343 and 343.

**Bots**, 10 matches of Capture the Flag at Saltmarsh Harbor, 24 bots, 4 minutes each, the same seeds:

| | Today, and the trial as built | If bots swam the new way too |
|---|---|---|
| Went in over their depth | 100 | 115 |
| Came out again | 89 | 87 |
| Died in it | 9 | 27 |
| Time in it a trip | 3.0 s | 5.9 s |
| Stuck in the water | 14 | 55 |
| Stuck in all | 1,292 | 1,353 |
| Drowned | 0 | 0 |

As built, a bot match is the same as before: two seeds run both ways gave identical results. Elsewhere bots hardly swim (none in one match each at The Spillway, Shingle Point and Iron Coast).

**Existing tests (2):** 849 of 855 in the 69 files that touch water or movement pass, 1 is skipped, 5 fail, each because it says what happens today (let go and you sink; held jump hops): `breathPrediction` (2), `deepWaterJump`, `setpieces`, and new in this round `breath`: its held diver loses air and health as before, but its second swimmer, left alone, now floats up and has used no air. They would be rewritten with a yes.

**What cost the time at a bank (2).** Not the look ahead. The small and middle bodies landed on the quay's steep stones with their feet still in the water; there my rule against a stray hop ashore held the jump back, and they crawled up the slope for a second. Now a held jump works while the feet are wet.

**No bank is lost (2).** Four single tries still failed in 5 s. Played 50 times each from shifted starts: two are 50 of 50 and 49 of 50 (today 50 and 50). The other two are long swims along a quay, smallest body: all out in 10 s, 4.6 and 4.9 s today, 5.3 and 5.8 s with the trial.

## What gets worse

- **Crossing water with jump held is a fifth slower (2).** Bobbing is a speed trick today. From further off than the 2 m above, you reach a bank later for it: a third of a second in the clip, from 7 m.
- **Nobody can lie still just under the surface**, or walk the bed in 1 to 2 m of water to stay hidden, except by holding crouch.
- **Players and bots swim differently.** A bot still goes to the bed.
- The way up is quicker (3.2 m/s). That came with the trial, and can go back to today's.

## Not looked at

A controller and touch by hand (the key and its toggle are tested, B only read), two real pages online, split screen, third person and how the body looks while it floats, portals and jump pads in water, vehicles, the flicker flows. Keeping `swim` among the things the page remembers between the host's answers made no difference in any run.

## Recommendation

I would build it, for people only, with today's swimming kept for bots: lying still at the surface and diving on purpose answer what the numbers show is wrong today, and every ladder and nearly every bank still works. What is left to decide is whether losing the bobbing's extra speed is right (I think so).
