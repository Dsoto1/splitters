# Swimming at the surface: built for people, `wip/swim-surface`

**511fc9f17b** (five commits; the last adds one test and one line of the spec) on `wip/lane-b-next-17` 42d9d6482e. Not checked on GitHub, not joined: the lead reads it first. The trial it came from (`proto/swim-surface` 994684d253) and its page (this file at 173bd1cae5) stay as the record; **the trial came up by itself from any depth and rose faster, this does neither.**

## What it does

In water only, for people only. Swamp, acid, lava and bots swim as today, to the last digit.

1. **At the surface you float:** let go and you lie still, eyes out.
2. **Crouch held dives**, 2 m/s, stretched out until you stand on the bed. Held whatever Options says; no crouch is left over ashore. On a controller B held; on a phone the pad's middle held, and the finger steers as it slides.
3. **Jump hops once a press.** Held, you rise and then lie still; it hops again only under way with footing just ahead, or while the feet are still wet.
4. **Deep down with nothing held you sink, as today.**

## The rise is today's

![Jump held from 7 m down, three body sizes](2027-01-02-swim-surface/rise.png)

Position and speed are equal tick for tick, sizes 0.8 / 1 / 1.25, from 3 m (103 / 114 / 127 ticks) and from 7 m (232 / 243 / 256), until the chest is about 0.35 m under. Eyes out after 1.77 s from 3 m at every size (today 1.73 / 1.77 / 1.77).

## In numbers

Three sizes, 0.8 / 1 / 1.25.

| | Today | Built |
|---|---|---|
| Nothing held at the surface, 10 s | sinks; eyes 3.9 m under | still, eyes 0.21 / 0.52 / 0.92 m out, no air used |
| Jump held at the surface | bobs 0.63 m, twice a second | still |
| One press of jump, from a tap to held | feet up 0.64 m from rest | the same |
| Crouch held 2 s from the surface | sinks a little | 2.7 m down |
| Ladders out, Midnight Keel (6) and Saltmarsh Harbor (6) | all, 1.78 to 1.97 s | all, 1.73 to 1.87 s |
| Banks out in 5 s, Saltmarsh Harbor (86 tries, many too high for anyone) | 33 / 41 / 67 | 36 / 44 / 67 |
| time for it | 1.07 / 1.08 / 0.88 s | 0.97 / 1.00 / 0.90 s |
| Banks, Midnight Keel (16) | 0 / 0 / 16, 0.73 s | the same |
| A fall of 2 m, nothing held | sinks | floats up: it never leaves the surface's zone |
| A fall of 5, 10, 20 m, nothing held | sinks on | sinks on |
| Water 1.1, 1.5, 2 m deep | walks on the bed | swims, as fast (14.6 m in 4 s) |
| Forward with jump held | 4.6 m/s by bobbing | 3.6 m/s |

Three single banks miss the 5 s in this table: two at size 0.8, one at size 1. Played from shifted starts in the trial's round they all got out; it is the time limit, not a lost bank.

## Speed with jump (owner, 13:28 UTC 2 Jan)

Still, open water, the same start, gun and full stamina, 6 s forward. Steady speed is the distance from second 1 to second 6; the first second, with its hop, stands apart. The three sizes are equal to the centimetre.

| | Steady, today | Steady, built | First second, today | First second, built |
|---|---|---|---|---|
| **Swimming, jump let go** | 3.66 m/s | 3.66 | 3.66 m | 3.66 |
| **jump held** | 4.62 | **3.66** | 4.31 | 4.14 |
| jump pressed once | 3.66 | 3.66 | 3.66 | 4.02 |
| **Sprinting, jump let go** | 5.46 | 5.46 | 5.46 | 5.46 |
| **jump held** | 6.41 | **5.46** | 6.22 | 5.93 |
| jump pressed once | 5.46 | 5.46 | 5.46 | 6.02 |
| Swimming, a press every 0.6 s | 3.66 | **4.26** | 3.66 | 4.28 |
| a press every 0.3 s | 4.26 | 4.26 | 3.91 | 4.28 |
| a press every 0.1 s | 4.61 | 4.44 | 4.20 | 4.42 |
| Sprinting, a press every 0.6 s | 5.46 | **6.38** | 5.46 | 6.42 |
| a press every 0.3 s | 6.38 | 6.38 | 5.84 | 6.42 |
| a press every 0.1 s | 6.39 | 6.21 | 6.01 | 6.35 |

**Held, the gain is gone.** One hop gives about half a metre, once (sprinting too).

**Pressed again and again, it is not gone,** and a slow rhythm that gained nothing today now gains 16 %: today you sink between presses, now you lie ready at the surface for the next one. The approval names holding, so I built nothing for this. The likely cure is that a hop out of the water keeps swimming speed until you have footing; it touches the climb ashore, so it needs its own measuring and a yes.

At a bank 0.5 m high, size 1, seconds until you stand on it:

| | Jump held all the way: today / built | Jump held for the last 2 m: today / built |
|---|---|---|
| from 2 m, swimming | 0.82 / 0.78 | 0.82 / 0.78 |
| from 2 m, sprinting | 0.77 / 0.72 | 0.77 / 0.72 |
| from 7 m, swimming | 1.88 / 2.20 | 2.53 / 2.15 |
| from 7 m, sprinting | 1.75 / 1.77 | 2.00 / 1.67 |
| from 15 m, swimming | 3.67 / 4.40 | 5.57 / 4.33 |
| from 15 m, sprinting | 2.75 / 3.20 | 3.98 / 3.13 |

The climb is as quick as today; what is slower is only the way there with jump held, by the speed that was to go.

## By hand

On an unpushed merge with lane A's `wip/swim-look-20270101` (one conflict, a sentence in docs/CONTROLS.md).

- **Phone**, real touches: the button reads Rise above and under water; the pad's middle dives and steers; Rise held comes up and lies still; 10 taps of 10 hop.
- **Controller and keyboard:** B, A, C and Space as above, never prone.
- **Two real pages, 100 ms each way:** float, swim, dive, sink, rise, hop: **0 corrections** each.
- **Split screen:** one dives, rises and hops while the other lies still, and neither feels the other's buttons.
- **From outside and in third person:** chest and head out, legs treading below; diving, the body is stretched out.

![Third person: floating, swimming, diving, at Shingle Point](2027-01-02-swim-surface/outside.jpg)
![Phone: floating and diving, off Midnight Keel](2027-01-02-swim-surface/phone.jpg)

**Two faults found this way, both mended with a test:**

- A dive from the surface began with a 0.6 m jerk upwards. Crouching off the ground tucks the legs up, for jumps over sills; that lifted the chest out of the water. People in water now stay stretched out.
- On a phone too busy to see the lift in time, a tap lost its hop.

**Portals and pads:** page and host agree exactly. A jump pad on a bed 1.5 m down throws whoever walks that bed today; floating you pass over it, and with crouch held it still throws you. No shipped map has one.

## Flows and tests

On the unpushed merge, one at a time here, each at the first go: `splitwater`, `mobile`, `iphone`, `setpieces`, `splitscreen`, `online`: **all pass**. The plan for GitHub asks for every flow (movement is shared code); the flicker flows and the rest were not run here.

On the branch itself: 880 tests in the 71 files that touch water, movement and input pass, 1 is skipped, types clean. Four tests that said what happened before (let go and you sink, held jump hops) are rewritten, each with a word why: `breathPrediction` (2), `deepWaterJump`, `setpieces`. New: `swimSurface.test.ts` (11, the last one after that run), one in `padInput`, four in `touchCancel`. Also docs/CONTROLS.md, GUNPLAY_SPEC.md, SET_PIECES.md and a changelog line.

## What gets worse, or is open

- **Open: tapping jump still beats swimming** (table above). For the lead and the owner.
- In 1 to 2 m of water you stay under only with crouch held. Pickups on a bed: Cedar Lane's large armour (1.6 m) is still taken floating; Primeval Park's ammo (2.6 m) needs a short dive.
- **A new page on a host from before this** (100 ms each way) is off by up to 0.87 m while swimming; both new, 0. An old page on a new host was not measured.
- The pad's label still says "hold: crouch" while swimming. "hold: dive" would be lane A's line, beside their Rise.
- `touchControls.ts` is changed in the pad's part; lane A's Rise changes the Dodge button in the same file. They merge cleanly.
