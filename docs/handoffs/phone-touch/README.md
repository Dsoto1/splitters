# PHONE-TOUCH and MINIMAP-GROUND

Base: `wip/lane-b-round-20261231` at `ae93b920b7`. Two patches, in this order with `git am` (both add to the top of CHANGELOG's Unreleased). Nothing in `maps/`, no format change, not landed, no CI check.

| Patch | What it does |
|---|---|
| `0001-The-minimap-…patch` | MINIMAP-GROUND: heights are measured from the ground under a piece |
| `0002-Phones-…patch` | PHONE-TOUCH: ability button, Reroll by tap, a death screen without overlaps, glide lines without a key |

## Checked

On the last state of both patches together:

- Types in every package: clean.
- `testChanged --base ae93b920b7`: 61 files, 594 tests, all pass. (Not the whole round against main: that is 1,269 files, most of them for other work.)
- Browser flows `mobilehud` (40 checks), `roulette` (18) and `classes` (23): all pass.
- `setPieceLighter` failed once while a build and a browser ran beside it; alone, 40 of 40 pass.

## 1. MINIMAP-GROUND

A piece shows if it stands within 1 m of the map's zero, as before, **or** within 1 m of the ground under its middle where that ground is higher. A wall goes by the floor of the piece it belongs to. Ground below zero changes nothing, so cellars, bridges and dug-out passages stay as they are, and nothing drawn today is lost.

All 90 official maps were drawn with the old and the new rule in the browser and compared pixel by pixel:

- **73 are identical.**
- **17 change**, each looked at (`map-1.jpg` to `map-3.jpg`, cut to the part that changes): apex_ring, backwoods, cinder_foundry, dustwater, eagle_spires, fernwood_moon, frost_basin, glacier_line, iron_coast, norman_shores, primeval_park, sandsweep, shingle_point, st_johns, sunken_kingdom, the_spillway, whiteout_station. What appears is houses, walls, floors and props on raised ground. The largest is iron_coast (187,977 px), the smallest sandsweep (8 px). In backwoods the passage under the new house stays open.

| Drawing it at match start (middle of five) | Before | After |
|---|---|---|
| All 90 maps added up | 1,555.9 ms | 1,569.5 ms |
| st_johns | 54.7 ms | 60.5 ms |
| iron_coast, the slowest | 104.8 ms | 110.6 ms |

**Left as it is:** the small plans on the menu's map cards (`frontend/mapPlan.ts`, lane A's) still measure from zero, so they miss the same houses.

## 2. PHONE-TOUCH

Pictures: `roulette.jpg` (844 × 390, 667 × 375, 1024 × 768), `classes.jpg` (844 × 390), `narrow.jpg` (667 and 568 wide, after only).

| | Before | Now |
|---|---|---|
| **(a) Classes** | No Throw button without a grenade, so no ability; with one, a button called Throw used the ability | The same button is always there for a Mechanic, Medic or Shade. It says Sentry, Overcharge, Cloak or Uncloak and how far it is ("40%", "ready", "up", "on"), and is dim while it waits |
| **(b) Reroll** | A tap did nothing (it landed on the look area) | It rerolls; the view does not turn and nothing is fired |
| **(c) Roulette, down** | Damage list, next character, whom you watch and the watch buttons over one another at all three sizes; the damage list over the streak pick | None of them touch; the pick stands alone |
| **(d) Parachute, gliding, falling** | "USE" or "F" in front | No key in front, on every device |

Two more things of the same kind, mended with it: the **class screen's cards** could not be tapped on a phone either, and lay under the buttons; and the kill cam said "Click or Space: skip" (now "Camera: skip").

**The match gets nothing new.** The button sends the same throw press as G. `packages/shared` is untouched, so there is no hub question.

### Three facts on ability classes and grenades (read only)

1. **Where they can pick one up.** Classes run in every mode with weapons except co-op, Zombies, Fort Wars and the restricted-weapon rules. The three start without a grenade, but any grenade pickup goes into their hand: **68 of the 88 official maps** (the two test maps left out) have at least one placed, mostly the plain grenades (155 of 195 pickups). The 20 without: breakyard, creature_lab, env_showcase, erosion, express_lobby, grid_rings, ironworks, jungle_steps, m3_vault, m4_outpost, phase0_arena, razor_edge, sandgate, sandsweep, sky_islands, skyward, step_temple, sushi_belt_sumo, the_spillway, void_yard. A kill streak's airstrike goes there too, and so can a resupply when the match has a weapon set. None of these ask for the class.
2. **What they see for it.** "● 2" beside the ammo (mines "◎ 2"), with the hint "Grenades (hold G to aim, let go to throw)". Holding the button draws the throw's curve as well. Then G uses the ability, or does nothing while that recharges, and the grenade stays. This is so on every device; tried on the phone page: sentry built, still 2 grenades.
3. **What is written.** `docs/GAME_MODES.md`, Classes: "**Abilities (G, instead of a grenade).**", there since classes came in (e4fec4a75f); its class table gives each class one thing on G: a frag, mines or the ability. The class cards say "G builds a sentry gun…", "an overcharge (G)", "G cloaks you". `docs/CONTROLS.md`: "G (also the class ability)". So the ability is meant to take the grenade's place. I found nothing that says what should happen to a grenade picked up later.

### `style.css`, in-match lines only

(Lane A's MENU-NAVIGATION is in `frontend/**`.) `#touch-ui .tc-throw.tc-ability`, `.tc-throw small` and `.tc-throw.out`; `#spectating`, `#banner.own`, `#powerups`, `#vitals`, `#killcam`, `#rl-next`, `.rl-reroll`, `.tc-dodge` under `html.touch`; `#death-recap`, `#spectating` and `#banner.own` hidden while `#rl-pick` or `#class-menu` is up (every device); `z-index` of `#rl-next` and `#class-menu` under `html.touch`. Also two rules in `deathRecap.css`.

### Tests that fail without it

- Unit: 6 tests in 4 files (`hudPlainPrompt`, new; `touchCancel`, `statusLines`, `usePrompt`). MINIMAP-GROUND has 1 in `planGround` (new).
- Browser, `roulette` flow: a new phone part at the end. On the base 7 of its 8 checks fail. It adds about 2.5 minutes on this machine.
- The class cards' tap, the ability by finger on the real page and the kill cam's words were tried by hand and have no browser test of their own.

### Open

- A Shade overcharged by a Medic reads "Uncloak" for those seconds: the snapshot has one mark for both. The status line has the same mistake today.
- At 667 and 568 wide a long line in the middle ("Parachute: …", "Gliding: …") still runs under Weapons, Both or Melee, as before.
- Not tried: a real phone, and Breakthrough's death screen on a phone (its strip is left out of the new rules).
- In `roulette.jpg` the "before" pictures at 667 and 1024 are from the development page, the others from finished builds.
