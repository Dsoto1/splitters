# ABILITY-NO-GRENADE

One patch on `wip/lane-b-next-20261231` at `38d904ffd4` (`git am`). `packages/server` and `maps/` untouched, `bots/brain.ts` untouched, nothing new in the snapshot or the record. Not landed, no CI check.

**The rule** (docs/GAME_MODES.md: "G, instead of a grenade"), now kept by one function, `classCarries` in `sim/classes.ts`: a Mechanic, Medic or Shade holds no throwable but an airstrike.

## What changes

1. **Grenades stay lying.** They walk over grenades, mines, sandbags and every other throwable without taking it; a teammate still can. Their bots are not shown those pickups, so they don't walk to one, and they don't go to a resupply just for grenades. A resupply gives them ammo only.
2. **An earned airstrike goes first.** While they hold one, G calls it in; the next press is the ability again. The class line says `SENTRY READY · AIRSTRIKE (G)`, the phone's button says Airstrike (`air-phone.png`), and the count and hint by the ammo show only then. No protocol change was needed.
3. **Changing class: as today.** The new class starts with its own throwables and the old one's are gone, whichever way round. That goes for an airstrike too: whoever changes class on the spot (only just after a spawn, unhurt) gives it up, as any class does today.

Four other ways a grenade could have reached their hand are closed: a sandbag or an ammo box kit that comes back because it couldn't be set down, a restored match record, and the breather between waves in Horde (switched off today).

An airstrike that lies on the map (only iron_compound has one) they can take, since they can throw it.

## Numbers

Classes TDM, bots only, 12 matches of 8 minutes (twin_spires, fernwood_moon, cinder_foundry, iron_coast; seeds 1 to 3; 12 to 48 bots), same maps and seeds before and after:

| All 12 matches | Before | After |
|---|---|---|
| Throwables taken by these three classes | 20 | 0 |
| Throwables taken by everyone else | 79 | 103 |
| Taken in all, per match | 8.3 | 8.6 |
| Share of the time a throwable pickup lies there, by match | 75 to 98 % | 73 to 98 % |
| Thrown by these three classes | 0 | 2 (airstrikes) |
| Seconds these three carried one | 1,897 | 201 (airstrikes) |
| Kills, all / by these three | 2,201 / 419 | 2,214 / 426 |
| Sentries, overcharges, cloaks | 49, 20, 578 | 46, 25, 585 |

So the maps don't fill up: teammates take what is left.

## To know

- **Bots are slow to call an airstrike in.** Over the 12 matches theirs held one for 201 seconds in all and threw two; meanwhile they do without the ability. When a bot throws is decided in `bots/brain.ts` (lane A's), so I left it. Before, such a bot never threw it at all.
- A cloaked Shade who holds an airstrike can't uncloak with G until it is thrown (firing still ends the cloak).

## Checked

- Types in every package: clean.
- 7 new tests fail on the old source and pass now (6 in `classes.test.ts`, 1 in `statusLines.test.ts`). The class-change case passes on both, since that rule stays.
- 112 test files that touch classes, throwables, pickups, resupply, records or the bots' view: 1,946 tests pass, 5 skipped. `test:changed` as a whole was not run (`match.ts` pulls in nearly every test).
- Browser flow `classes`: passes on this build.
- By hand on the phone page (844 x 390): one tap called the airstrike in, the next built the sentry.
- By hand on the desktop page with G: the airstrike went. That page runs very slowly here and loses some presses; over six each, a frag went 5 times, a sentry 4, an airstrike 5, so it is the page and not this rule.
- No test of its own: the Horde breather's guard. Not tried: a real phone.
