# STJ-BODIES: what the "ragdolls" part of a picture is made of

St. Jasper's, 32v32 CTF, Chaos weapons, High; the lead's round (10b692796), software browser with the draw calls left out, about 40 pictures a second. Seven stretches of 20 to 25 s. My machine is not the owner's: read the shares, not the milliseconds. No game code changed.

**In short:** it is hardly the ragdolls. Most of it is **chunks of blast debris**: 160 to 180 lie about, 30 to 50 of them moving, and most are too far off to be seen. On top of that, every step after a chunk, a spent case or a body has *left* the world costs about 1 ms more than any other: the trap core-feel found, in another form.

## The table, the dearest first

The part takes 1.1 to 1.5 ms a picture here (the owner's recording: 0.9 in CTF). Two stretches (`a / b`):

| what | ms a picture | share |
| --- | --- | --- |
| steps while nothing leaves: 34 / 43 chunks, 11 cases and 4 / 5 ragdoll parts awake | 0.54 / 0.63 | about half |
| steps just after a chunk or case was taken out (one step in nine) | 0.23 / 0.28 | a fifth |
| moving the chunks' boxes, looking through the dead | 0.19 / 0.21 | a sixth |
| writing the ragdolls' bones | 0.09 / 0.11 | a twelfth |
| steps just after a ragdoll stopped or began | 0.05 / 0.06 | 4 % |
| the whole walk through the world, once in 600 steps (10 s) | 0.01 / 0.21 | but all in one picture: 4 to 13 ms, once 170 |

Taking bodies from the pool and making chunks happens outside this part: 0.02 ms.

## What a step costs on this map, alone

Node, the real map (19,397 collision shapes), medians:

| since the last step | ms |
| --- | --- |
| nothing, or 12 sets of spare bodies lying switched off | 0.004 |
| a body or a chunk put in | 0.03 to 0.06 |
| **a chunk taken out, or a body switched off (one or ten, the same)** | **0.9** |
| a chunk sent far below the world and put to sleep instead, still switched on | **0.02** |
| the same for a whole body with its joints | **0.04** |
| a kept body's size or density set again | 0.05 to 0.1 |
| groups changed so that it touches nothing | 0.9 (no way out) |

So spare bodies in the pool cost nothing while they lie there, and none is moved while switched off. What costs is the moment of switching off or taking out. Your own gun does it too: with 40 cases lying, each shot takes one out.

## Who sees the chunks

Measured from the places of ten living fighters at a time, moving chunks, on a screen 1,080 pixels high with no scope:

| a chunk is | share |
| --- | --- |
| under 1 pixel | 57 to 60 % |
| 1 to 2 pixels | 23 % |
| 2 to 5 pixels | 13 % |
| more | 5 % |
| nearer than 40 m | 23 to 26 % |

Nearly all are the dirt and stone thrown by blasts (`blastMarks.ts`): 8 to 14 a blast, wherever on the map it is.

## What I would change, each with its own switch

1. **Nothing taken out: spares kept on, far below the world, asleep.** For chunks, cases, shards and ragdolls' parts (`effectsPhysics.ts`; the callers stay as they are). Tried in the page: the step after a chunk leaves falls from a median of 1.5 to 1.6 ms to 0.6 to 1.1, against 0.4 to 0.6 for a quiet one. About 0.2 ms a picture. **The whole part did not get smaller in that trial** (1.1 and 1.5 as today, 1.3 and 1.4 kept): the fights differed by more than that, with more chunks awake in the kept stretches. A fair proof needs the same fight twice, which I would build as a replay of the same chunks. Nothing seen changes.
2. **No body for a chunk nobody can see:** under about one pixel from every view as it is thrown, scopes counted (none is thrown at all). It would take away over half of the chunks, so up to about 0.3 to 0.4 ms (an estimate, not tried). It also leaves less to do in the third row. Seen: nothing at one pixel; pictures would be looked at first.
3. **The whole walk through the world:** a safety net that costs one slow picture every 10 s. Ask first whether it ever finds anything; if not, do it at the start of a match only.

1 is the core-feel finding's sister and safe; 2 gives the most; 3 is one line and takes away a stutter.

Not covered: TDM (no deaths came about in my try, so its numbers are left out).

## Built (05:07 UTC 12-29, `wip/bodies-cost`): 1 and 3

- **1, spares kept on** (`?perfoff=sparebodies`): a chunk or case no longer needed, and a ragdoll's parts, stay on, asleep 1,000 m below the world, and are the next ones. At most 256 chunks are kept.
- **3, no walk every ten seconds** (`?perfoff=worldwalk`): it only puts right the page's lists of what is in the world. A test plays 1,500 steps of a fight's coming and going without it and compares the lists of bodies, shapes and joints with Rapier's own: the same, with 1 and without.

The proof asked for, the same fight twice: 25 s of what the page saw (29 bursts of 13 chunks, cases from your own gun, 70 ragdolls), replayed in Node on the real map at 45 pictures a second, three rounds in turns, medians:

| ms a picture | mean | 95 of 100 under | worst |
| --- | --- | --- | --- |
| before | 1.09 | 2.28 | 5.3 |
| without the walk (3) | 1.08 | 2.28 | 3.4 |
| both | **0.79** | **1.59** | **2.0** |

(The first round of 3 alone had a worst picture of 21.6 ms; the two after it 3.4. Something else on the machine, I think.)

A used chunk, and a used pair of parts with a joint, falls, bounces and lies within 2 mm of a new one over four seconds. In a crowd, where chunks bump into each other, up to a tenth of the places differ by more than 2 cm: Rapier takes those that meet in the order they were made. It is all for the eye only.

## 2 tried and not kept: no body for a chunk nobody can see

Tried with the care it needs: a chunk is left out only if it fills no pixel at its widest, on a screen 1,350 pixels high, from 15 m nearer than it is thrown (it lives six seconds and you walk on), and by the closest look the gun in hand can give, scoped or not.

| left out, seen from where twelve living fighters stand, all chunks of a minute | share |
| --- | --- |
| with those margins, a gun with plain sights | **12 %** |
| the same, a 4x optic in hand | 0 % |
| 5 m nearer, no thought of sights or scopes | 27 % |
| no margin at all | 46 % |
| no margin, 1,080 pixels (the count this began with, 57 to 60 %) | 56 % |

With the eye in the thick of the fight it left out 1 to 24 in a hundred, and the part cost no less (1.6 to 2.2 ms with it, 0.9 to 1.5 without; the stretches with it had more going on). My estimate of 0.3 to 0.4 ms was too high: it took the chunks as they are at that moment, by the naked eye. Taken out again, nothing of it is on the branch; no pictures were made, as there is nothing to gain.

**What would reach those chunks instead:** a small one far off is still thrown and seen, but flies along a worked-out arc and comes to lie on the ground found by one ray, with no body in the physics. The page has such an arc already, for when there is no physics. Nothing goes missing when somebody looks through a scope, so it can begin at three or four pixels rather than one, which should be well over half of them. Tried next:

## Far chunks on an arc (07:22 UTC 12-29, `wip/far-chunks`, `?perfoff=farchunks`)

A chunk under three pixels in every view of the page as it is thrown, each view at its zoom of that moment, has no body. It flies along an arc, one ray finds where it comes down (3 a picture, or a sixth of those waiting), and it lies there. Count, lifetime and clean-up are as before. When a breakable wall or floor goes, every such chunk lying about is asked again and falls on, as Rapier wakes bodies; doors, lifts and vehicles aren't in the page's debris physics today either, so nothing changes there. What it lacks is bouncing, and walls in its way.

The same 30 bursts of 13 chunks, replayed in a quiet match on a picture 1,350 high, as far off as fighters were from them (28 % under 40 m, 34 to 80, 19 to 120, 19 beyond), four rounds each in turns in one page:

| ms a picture | a body each | arcs |
| --- | --- | --- |
| the debris and ragdoll part, with the throwing | 0.31 / 0.41 / 0.41 / 0.40 | **0.11 / 0.14 / 0.13 / 0.13** |
| the worst physics in a picture | 1.5 / 5.5 / 4.0 / 4.7 | 1.7 / 1.8 / 1.1 / 1.3 |
| bodies of debris at a time | 79 to 84 | 9 to 16 |

**0.25 ms a picture less**, over the 0.2 asked for. A fight has about twice the chunks lying about, but also takes the oldest away; I expect about as much there, not measured.

Pictures at 5, 15 and 40 m, 40 m through a scope, and two views; in each the 5th, 13th and 38th picture after the burst at 30 a second, bodies left, arcs right. The picture is only 450 high, so at 15 m all of them fly along arcs already, which on the owner's screen begins at about three times that distance. The chunks were made pale to be seen at all. I see no difference that would tell one from the other.

![Bodies and arcs](far-chunks.jpg)

`farChunks.test.ts`: an arc keeps within 15 cm of a body till it lands; on a table, off a ledge, the floor broken under twelve of them, the rays spread, the largest view decides. 81 test files (981 tests), `physicsfx` and `blastview` pass.
