# FIRE-IN-AIR: a fire patch that hangs in the air, compared

**Decided (owner, 29 Dec): "Let the fire fall", and built: see the end.** The comparison itself: main 1df666afe, the match's own code, no rule changed.

**Today's rule** (`sim/match.ts` `spawnZone`): a patch looks for a floor from 0.3 m above the burst, 8 m down. It finds one up to **7.7 m**
over the floor and lies there at once. From 7.8 m on it stays where it burst. The rule doesn't ask whether the shot was loose or stuck.

![Loose and stuck](fire-in-air.jpg)

The pictures have the patch put where the rule puts it (top right: where a settling rule would), not a shot filmed in flight.

## Where it hurts

A patch hurts feet from 0.6 m below it to 1.5 m above. One hanging 14 m up hurts nobody on the ground; somebody on a roof or
ledge at that height, inside its circle, does burn.

## Which weapons

| weapon | goes off loose after | from level ground | sets |
|---|---|---|---|
| Flare gun (patch 1.8 m, 4 s); sticks to walls, ceilings, people | 5 s | hangs when shot at about 60° or steeper: 19 to 39 m up | Chaos, Mixed |
| Oil Slicker's flare (1.5 m, 3 s); doesn't stick | 3 s | hangs from about 40° up: 16 to 43 m up | Chaos, Mixed, the class that carries it |
| Incendiary grenade (4 m, 7 s) | 1.6 s | never: 7.6 m at the steepest; over an edge or from a roof it can | Medieval, Mixed |

Pitches tried: 0, 20, 40, 50, 60, 70, 80, 89°. Smoke follows the same rule (hangs from about 80°), where a cloud in the air looks natural.

## What a change would mean

| | loose burst | stuck to a wall or ceiling |
|---|---|---|
| today | over 7.7 m: hangs | over 7.7 m: hangs by the wall; under: on the floor below, no longer on the wall |
| **settle (proposal)** | falls to the floor below, however deep | as today |

**Its two costs, as GPT lists them:**
1. **The fire starts later**, if it is seen to fall: about 1.8 s from 14 m, 2.1 s from 20 m, 2.9 s from 39 m (at the flare's own gravity).
   Put on the floor at once it would start at once, but appear from nowhere.
2. **It can land a floor below** the fight it was meant for: off a roof's edge, down a stairwell or a shaft, and burn people there who
   never saw the shot. Today that ends at 7.7 m.

**Recommendation:** loose bursts settle, with the fall seen; stuck flares stay as they are. The other way is no patch at all from a
burst that high: simplest, nobody below is hurt, and a flare shot into the sky is only a light. The owner decides.

## Built (29 Dec, `wip/fire-settles` 14b37bfea on main fd0ea6319)

![The fall](fall.jpg)

- A loose burst with no floor within reach drops a flame that falls straight down at its shot's own gravity, to the first floor it gets to
  (a lift coming up included). There it is today's patch: reach, damage, credit, side, its full time from landing. Over a void it goes out.
- On its way it hurts nobody, lights and breaks nothing, and nothing pushes it. (The cone that throws grenades back did, until 0c74079c3.)
- Falling flames and patches together stay within the 48 a match may have.
- Up to 7.7 m, stuck flares, oil, goo and smoke: as before.
- **No protocol change:** it flies in the snapshot with the flare's look, so older pages draw it and late joiners get it. A handed-over match
  loses one on its way, as it loses lit patches today.
- **Its size:** a flare's fireball at 15 m is a dot against a bright sky, so fire that falls straight down is drawn 1.8 times as large.
- **Reduce flashing:** the moment `firefall` in `flashing3`: no flash with it on or off; with it on the flame is held still.
  ![On above, off below](fall-flicker.jpg)
- **Bots** don't see it coming; they avoid the patch once it lies there, as today.

`packages/shared/test/fireFalls.test.ts`: 12 cases, those with a fall red on the old code. Four matches of ten bots, 45 s each, without
such a burst: the same tick for tick. `arsenal` passes.
