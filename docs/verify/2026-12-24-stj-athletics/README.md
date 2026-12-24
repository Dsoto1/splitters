# The gym and the pool as one building (STJ-ACCESS): the plan

St. Jasper's, 24 December 2026, for lane B's lead. **A proposal: no piece is changed, nothing is on a map.** Measured on the common
copy (`4-base.json`) and on a throwaway copy with the proposal laid over it. No pictures from the game yet, only this plan.

![Today beside proposed, with ways and costs](plan-today-and-proposed.png)

## What is wrong today

- **There is no way in from the street to the pool.** The shortest goes in by the south bathroom's outside door and through the lockers
  and the hall: 47.4 m.
- **The steps up to the pool are too low at the top.** There the floor of the spectators' seats leaves 2.00 m of room, and a large body is
  2.12 m tall. Upright it stops, going up and coming down (311 of its 840 walks, all at that one spot); crouched it gets through. Small
  and usual bodies get everywhere (840 of 840 each).
- From the court one reaches the lockers only through the hall, and from the lockers the pool only over the hall's steps.
- The south bathroom has a doorway 3.0 m wide straight onto the lawn.

## What I propose

1. **An entrance from the street:** a round-arched doorway, 3.0 m wide and 3.6 m high, in the pool hall's south wall at x 168. Behind it a
   landing at floor level and six rises of 0.25 m straight up to the dry deck.
2. **Small doorways from each locker room to the pool,** 2.0 m wide and 3.2 m high, beside the showers.
3. **A doorway from the court into each locker room,** 2.0 m wide and 2.6 m high.
4. **The link's steps move out from under the seats into the pool hall:** one flight along the wall, 13 m wide, under the 8 m roof, for all three doorways.
   The 5.0 m openings between court, hall and pool stay as wide as they are.
5. **The south bathroom's outside doorway is walled up;** the bathrooms open inwards.
6. What stands in the way moves a little and nothing goes: in each locker room one bank of lockers and its bench go to the end wall, the
   toilet goes behind the shower wall (out of sight from the pool), and the pool's damage boost moves 0.6 m, off the new steps.

Every one of these is an open doorway without a leaf, as all of them are today. The stair to the seats, the ladder out of the water, the
balcony's two ladders and the link between gym and pool stay.

**What it costs in play:** from the street to the south lockers it is 31.5 m instead of 25.4, because the outside door is gone. Between the
new steps and the water 1.30 m of deck are left (3.0 m today).

## What I tested on the throwaway copy

| | Today | Proposed |
|---|---|---|
| Walks between 21 places, both ways, walking and running: small body | 840 of 840 | 840 of 840 |
| the same, usual body | 840 of 840 | 840 of 840 |
| the same, large body, upright | 529 of 840 | 840 of 840 |
| Out of the water to every side and into the court, three bodies | large body stops at the link | all arrive |
| Least room on 25 ways, both ways: large body (needs 2.12 m) | 2.00 m | 2.20 m |
| the same, small and usual body | 2.00 m (1) | 2.45 m |
| The map's 1,888 ways from starts to goals | all there | all there |
| Places a bot can't leave (`nav-audit`) | 0 | 0 |

(1) Beside a maple on the lawn the tool read 1.31 m for the usual body today. That body walks past it without stopping, so I take it for
the trunk and not for a ceiling.

Of the 1,888 ways 7 grow by more than 5 m (at most 9.5 m, of 76) and 12 shrink by more than 5 m; those to flags and hills stay the same to
0.2 m. An earlier version with 2.6 m high pool doorways failed: a large body already stands on the second step while its back is under the
lintel. That is why they are 3.2 m high.

Cost, by the game's own count: **12 blocks** (2,745 to 2,757), no prop, kind, light or draw. My share is 70 blocks.

## The gym's curved roof

Confirmed on the copy: a line straight down over centre court goes through it to the floor. It can be made solid in two ways.

- **The roof prop carries its own solids (my recommendation): 0 blocks.** Lantern Hall's timber roof does this since 30 November
  (`kit.roof.ridge_bay`: steps of thin slabs just under the shingles, with a test that drops a player on it). Nothing looks different.
  It needs three files that aren't mine: `content/kitprops/roof.json`, `tools/content/kit/campus.mjs`,
  `packages/shared/test/kitProps.test.ts`, and the tables made from them. Only St. Jasper's and the coverage map use this roof.
- **Straight slabs over it in the gym's pieces: about 24 blocks.** They would show from outside, since the drawn roof is 6 cm thick.

## The other way: no steps at all

The deck at floor level and the water sunk into the ground would make the whole building level, which is the only version one could cross
on wheels. I tried it on a throwaway: the lawn stands 0.18 m high inside the basin, because no floor tile cuts the ground away under it.
That tile would be lane A's work. I don't recommend waiting for it; the doorways above would stay the same with it.

## Not proven, not done

- How any of it looks. Pictures come with the pieces.
- The entrance outside: stone surround, path and ramp to the street. My guess is 8 blocks and 2 lights, not counted above. No described
  photo shows this side, so I'd follow the gym's front (pale limestone round a tall arch). The owner's photo folder opens for me; I'll
  look there before I draw it.
- A match with bots on it, and the drawing cost.
- The spectators' stair already has a roof on this copy and red pads stand along the court's south wall, by their solids. I'll look at
  both in pictures before I call those two points closed. The glass bands high on the long walls come after the ways.

## For the lead to decide

| | My recommendation |
|---|---|
| The ways as drawn | yes |
| The two doorways from the court | build them now, place them only after core-feel's flag comparison: they are new ways into the court |
| Wall up the south bathroom's outside doorway | yes, although the way from the street to those lockers grows by 6 m |
| The roof | open the three files above to me for one commit |

## The scripts

`scripts/walkall.sh` (three bodies over `places.json`) and `scripts/headroom.mts` (over `ways.json`); each says at its top how to run it.
Three things for whoever measures next:

- `botways.mts` looks up from the middle of the way, 0.35 m to each side. It read 2.35 m where the large body got stuck; `headroom.mts`
  measures over the body's whole width.
- `walkers.mts` doesn't hand ladders to the movement, so walks up the gym balcony's ladders fail there. `walk.mts` does.
- The content number `counts.ts` prints contains the copy's own version id and time (`metadata.release`), so it differs on every run.
  Without that field all my runs give the same number for `4-base.json`: `2ebb23f7d7da`.
