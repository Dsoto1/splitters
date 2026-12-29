# FIRE-IN-AIR: a fire patch that hangs in the air, compared

Main 1df666afe, the match's own code; no rule changed. Nothing here is decided.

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
