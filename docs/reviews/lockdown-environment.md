# Lockdown: environment and asset audit

**Status: Complete.** Studied 22 December 2026, rechecked 24 December 2026 (UTC).

| | |
|---|---|
| Maps | Runway Nine (`runway_nine`), Midnight Keel (`iron_tide`), Cormorant Isle (`ironhold_prison`) |
| Read at | main [6a523e4c2](https://github.com/Dsoto1/splitters/commit/6a523e4c27f3e3f25521c3e840acc203aee38d11), first studied at f2d779bb1. The three map files are the same at both |
| Design bible | "Lockdown" in `docs/audits/gpt/PLAN.md`, `wip/gpt-engine-audit` bc11ca084 |
| Method | Map files, code, content tables and existing pictures. Nothing was rendered, played, built or changed |
| Authority | None. This report claims no files, orders no work and lifts no hold. The owner and Astra direct the look |

Statements under "Findings" are observations. Everything under "Proposals" is a suggestion.

## Summary

1. **Runway Nine and Cormorant Isle are held back mainly by composition, lighting and unused pieces.** Midnight Keel is the only one with a large gap in models.
2. **The bible's interchangeable frame is close to possible already.** A doorway's frame is only drawn, so a different frame can't reduce clearance.
3. **343 props on the three maps are Kenney's or Quaternius's** (71 models). 209 have an in-house counterpart of some kind, 118 need something built and 16 don't suit the ship and could simply go. Few counterparts match the old size.
4. **Start with Cormorant Isle.** It has the most reuse and the lowest risk.

## Findings

### What causes the shortcomings

| Cause | Runway Nine | Midnight Keel | Cormorant Isle |
|---|---|---|---|
| Composition | **Main** | Large | **Main** |
| Lighting | Some | Large | Large |
| Materials | Little | Some | Some |
| Missing models | Some | **Main** | Little |
| MapMaker limits | Little | Some | Some |

None of the 329 `kit.*` props on these maps uses a colour variant, so each shows its default look. None of the maps uses a `sign` light or a set piece.

| | Runway | Keel | Cormorant | Budget |
|---|---|---|---|---|
| Different prop models | 63 | 77 | 67 | 120 |
| Lights | 114 | 152 | 140 | 256 |
| Blocks | 244 | 100 | 442 | 3,000 |

### Runway Nine (polish)

- **Scanners:** the two `kit.machine.scanner` face east and west, but the jet bridge is to the south. They can't frame the airliner today.
- **Possible axis:** x = −16 runs straight from security to Gate 9. A turned scanner there would narrow a 5 m opening to 2.42 m. That passes the bots' 2 m lane but changes a route.
- **Belts:** the six `kit.conveyor.belt` are on the floor below the scanners, so security and baggage aren't next to each other in play.
- **Stand-ins:** gate seats and baggage carts are hand-made blocks, and the luggage is 12 backpacks.
- **Aircraft interior:** already ours. The cabin sections, seats, bins, galley, lavatories and boarding stairs are the `prop.ac_*` kit.
- **Airliner, two plans that disagree:** QUEUE has the shell split into parts, each with its own 2048 map. `docs/PROP_QUALITY.md` recommends in-house panels with a tiling skin if it must hold up close. Each extra 2048 map adds about 21 MiB of card memory uncompressed.

### Midnight Keel (reimagine)

- **Openings:** 46 identical 3 × 3 m doorways. Nothing separates a hatch from any other opening.
- **Hazard trim:** on 111 of 271 tiles, so it no longer signals anything.
- **Lights:** 84 of the 152 are the same cool white.
- **Hull:** plain slabs, with no ribs, seams or portholes.
- **Unused pieces:** none of our harbour props is placed, while two fireplaces, a chandelier and dressers are.
- **Nearest clipped hatch:** the tile `orbital.airlock_tube`. It is 3 m clear, its upper corners are cut from about 2.3 m up, and it has ribs outside. Its white panels look fixed in code; test recolouring first.

### Cormorant Isle (polish)

- **Hazard trim:** 167 of 243 tiles show it, 146 of them only because it is the `core.bunker` theme's default.
- **Booth:** its doors face the cells, and its unglazed windows face north and south. Glazing toward the cells would mean changing doors.
- **Doors:** each already has a lamp: red locked, green automatic, amber "press Use".
- **Tiers:** nothing marks which level you are on.
- **Cell fronts:** 360 hand-placed blocks, 15 a cell.

### Objectives

- **Hostages against chalk:** the hostage colour `#cfc4a8` nearly matches the bible's chalk `#DED4BF` (contrast 1.18). Against petrol blue it is 5.0 and against graphite 6.9.
- **Ochre against the bomb:** a dropped bomb's marker `#ffb03b` is close to ochre `#DCA441` (contrast 1.22).
- **Amber:** on a door lamp it already means "press Use", so amber marks on a locked door would mislead.
- **Lights at rescue zones:** the nearest lamp to Runway Nine's outdoor zone is 14.1 m away. On the Keel the two are 8.5 and 12.8 m away, on Cormorant 6.6 and 11.3 m.
- **Distance to rescue** (straight line): Keel 155 to 187 m, Cormorant 47 to 108 m, Runway 33 to 77 m.
- **Rescuers' round wins with bots** (`docs/bots/2026-12-24-bomb-guards.md`, three matches a map, before and after the new guards): Keel 16 and 24 %, Cormorant 14 and 23 %, Runway 79 and 85 %. That page doesn't say how many of the Keel's wins were rescues. In the review of 12 December no hostage was rescued there in its matches.

### Water, scenery and light

- **Reflections:** only High with one view gets a mirror, and only for the largest still water. Medium and split screen reflect the sky; Low reflects nothing.
- **Steel:** level tiles and blocks barely pick up sky reflections, so a hull needs shape and paint more than shine.
- **People by lamps:** a lamp lights the ground but hardly a dark character beside it. Lane B measured this as LAMP-FADE and left it as it is.
- **Horizon:** the Keel has nothing at sea for scale.

### Small faults to fix with each map's rework

From `docs/reviews/2026-12-23-buried-things.md` and the starts study of 24 December:

- **Midnight Keel:** the sniper rifle `pickup_500` lies inside a column, and `pickup_504`, `529`, `530` and `546` sit in thin slabs.
- **Runway Nine:** `pickup_961` lies in a wall; four response starts and two pickups are 5 cm into a floor.
- **Cormorant Isle:** `spawn_741` is 10 cm into a floor. `spawn_744` faces a wall and is better turned by hand.

## Proposals

### Asset checklist: ours, ready to use

Sizes are width × height × depth in metres. Triangles are at full detail and vary a little by variant.

| ID | Use | Fit | Triangles | Second use |
|---|---|---|---|---|
| Door style `vault` | Cormorant "Vault door" | Same 3 × 3 collision, keeps its lamp | n/a | The Cold Cells |
| Door style `blast` | "Armoury door", "Dock gate" | Same collision, keeps its lamp | n/a | Riot Junction |
| `kit.machine.scanner` (white, dark) | Checkpoint | 1.14 × 3 × 4.19; 2.42 clear | 148–208 | Capitol Mall |
| `kit.conveyor.belt` (cartons, worn) | Reclaim, baggage | 5 × 1 × 2.5 | 584–692 | Flatpack Depot |
| `kit.table.desk` | Check-in row | 1.53 × 0.8 × 0.82 | 126 | Glasswork Office |
| `kit.console.panel` | Booth desk, ship's bridge | 1.94 × 1.6 × 1.06 | 240–256 | Glasswork Office |
| `kit.bed.bunk` (barracks, bare) | Berths, cells | 1.14 × 1.7 × 2.19 | 242 | The Cold Cells |
| `kit.table.mess`, `kit.shop.serving_line` | Mess | 3.9 × 0.9 × 1.46; 3.6 × 1.5 × 1.1 | 668; 184 | St. Jasper's |
| `kit.seat.bleacher`, `kit.sport.*` | Yard | 8 × 1.16 × 3.2 | 98 | St. Jasper's |
| `kit.fence.chainlink`, `chainlink_gate` | Yard | 3 × 2.4 × 0.08 | 312; 446 | Dockside Depot |
| `prop.razor_wire` | Yard wall tops, sparingly | 3.23 × 1 × 0.84 | 1,416 | Riot Junction |
| `prop.hb_bollard`, `hb_capstan`, `hb_anchor`, `hb_life_ring` | Keel deck, Cormorant dock | Up to 1.92 wide | 120–328 | Dockside Depot |
| `prop.so_pipe_run`, `so_antenna_mast`, `so_radio_console` | Engine room, mast, bridge | 4 long; 7.4 high; 2 wide | 508; 572; 386 | Cinder Foundry |
| `prop.hb_marker_buoy`, `hb_fishing_boat` | Keel horizon | 2.81 and 6.36 high | 212; 920 | Dockside Depot |

**Left out on purpose.** `prop.display_wall`, `prop.supply_truck` and `prop.os_airlock_frame` are Kenney's, and `prop.sf_decal_*` are Quaternius's. `prop.mt_bench`, `mt_ticket_gate`, `ds_windsock`, `hp_exit_sign`, `hp_doorway_wide` and `hh_monitor` come from other makers. The rule doesn't bar those six, but the owner prefers in-house pieces.

### Assemble from what is there

| Result | From | Watch |
|---|---|---|
| Cell fronts | `bars_gate` edge on the 24 cell sides | Lines up exactly and frees 360 blocks. Bots see through this edge, so it needs a bot comparison first |
| Clipped hatch | `door` edge with two blocks rolled 45° in the top corners | Keep them above 2.3 m; a jumping player may touch them |
| Check-in row | `kit.table.desk`, `kit.console.panel`, `kit.conveyor.belt` | Keep 2 m between collision boxes |
| Gate, tier and hull names | `sign` light | 24 characters at most, always lit, counts as a light |
| Booth band | Pale blocks above 3 m with a `strip` light | Test glare against players behind it |

### Old pieces and their nearest in-house counterpart

The agreed route is lane A's: build our piece at the old one's size and collision, then alias the old ID, so no map needs editing. The table shows how far today's pieces are from that. **Only the wooden chair is close, and the wall shelf is already aliased.**

| Old piece | Placed | Its size | Nearest of ours | Our size |
|---|---|---|---|---|
| `hm_bunk_bed` | 42 | 1.29 × 1.8 × 2.37 | `kit.bed.bunk` | 1.14 × 1.7 × 2.19 |
| `sf_chest` | 25 | 1.5 × 0.73 × 0.75 | `kit.crate.factory_long` | 1.8 × 0.9 × 0.82 |
| `lightpost`, `lightpost_double` | 18 | 3 high | `prop.hb_lamp_post` | 4.31 high |
| `hm_chair_wood` | 15 | 0.41 × 0.95 × 0.44 | `kit.seat.chair` | 0.4 × 0.95 × 0.4 |
| `hm_chair_office` | 13 | 0.45 × 1 × 0.49 | `kit.seat.office` | 0.7 × 1.26 × 0.65 |
| `barrier` | 9 | 1.21 × 1.1 × 1.21 | `kit.barrier.concrete` | 2 × 1 × 0.75 |
| `sf_computer`, `computer` | 11 | 0.74 × 1.59 × 0.56 | `kit.console.panel` | 1.94 × 1.6 × 1.06 |
| `computer_bank` | 8 | 3 × 2 × 2.32 | `kit.console.panel` | 1.94 × 1.6 × 1.06 |
| `hm_wall_shelf` | 7 | | `kit.shelf.wall` | Already drawn as ours |

By map: Runway Nine 55 old pieces (34 with a counterpart, 21 to build), Midnight Keel 164 (118, 30, and 16 to remove), Cormorant Isle 124 (57, 67). The Keel's Skyfighter is also Quaternius's and isn't in these counts; lane B has it.

**To remove from the Keel:** 6 shields, 3 floor lamps, 2 fireplaces, 2 carts, 2 skulls and the chandelier. Some may be cover, so check before removing.

### Sets to build in-house

Lane A keeps the kit list, and a family that isn't on it isn't built. These are suggestions for it, with nothing claimed.

| Set | Pieces | Why | On lane A's list? | Second use |
|---|---|---|---|---|
| 1. Wash units | Steel toilet and basin unit, shower | 62 placements, mostly Cormorant's cells | Washroom pieces, for St. Jasper's. A steel cell unit isn't named | The Cold Cells |
| 2. Consoles | Small terminal, wide bank, monitor wall, desk screen | Booth, ship's bridge, check-in | Station machines, for Halcyon Station and Twin Spires | Glasswork Office |
| 3. Ship shell | Bulkhead rib, hull plate, clipped hatch frame, caged lamp, overhead pipes and cables, vent | The Keel's largest gap | No | Dockside Depot |
| 4. Checkpoint | Check-in counter with scale, queue post, boarding gate, gate seats | Replaces Runway's barriers and hand-made seats | No | Capitol Mall |
| 5. Baggage | Cases, trolley, cart, tug | Replaces 12 backpacks and block-built carts | No | Undergate Transit |
| 6. Small fittings | Single cot, stool, fuel can, indoor plant, desk lamp | About 35 leftover placements | Partly, under home interiors and St. Jasper's | Most modern maps |

Also missing, for later: a security camera, and a lifeboat with its davit (`prop.dory` is the only small boat). If sets 1 and 2 are designed once for the campus, the stations and Lockdown together, they save the most work.

### Needs engine or content support

| Need | Why | Size |
|---|---|---|
| Clipped doorway with its own frame colour | Trim paints frame, skirting and cornice together. In `content/tiles/edges.json`, `door_room` already has a separate frame surface and `door_arched` a shaped head | Small, mostly data |
| Sliding barred door with a lamp | The `portcullis` style rises 2.7 m, into the tier above. It has no lamp and has sandstone piers | Small to medium |
| Painted wall lettering | Props only turn about the vertical, and the old floor letters are Quaternius's | Medium |
| Ribs without collision | Drawn-only blocks are planned in `docs/MAPMAKER_BLOCKS.md`, for thin blocks only (0.4 m at most two ways). Ribs fit; wide hull plates don't. No format number is reserved | Already planned |
| Salt and damp on tiles | Only Build-tool buildings support them | Medium |

### Look and light

- **Hatch:** judge it without reflections first, since most players won't have them.
- **Light roles:** try warm for interiors, cool for circulation and one accent per objective. Keep every light steady for Reduce flashing, and judge each with a dark character standing in it.
- **Colours:** put graphite or petrol blue behind hostages, and keep ochre off bomb-site floors.

### Suggested order

Ancient Suns stays first, and all map holds stand.

1. **On paper, any time:** Astra compares three frames on the same 3 × 3 m opening: plain, `airlock_tube`, and `door` with corner blocks.
2. **Before wave 2:** settle the airliner's method. Scope the clipped doorway if the study supports it.
3. **Cormorant Isle:** colour variants, three door styles, trim and lights, then sets 1 and 2.
4. **Runway Nine:** belts, signs and check-in, then sets 4 and 5, then the airliner.
5. **Midnight Keel:** set 3, thin drawn-only blocks and a layout decision come first.
6. **Separately:** `bars_gate` cell fronts, with matched bot matches before and after.

### Keep as it is

- Cormorant's 30 doors, their levers and the uneven starts.
- Rescue balance, unless the owner opens it.
- **Runway Nine's layout while it is in use as evidence.** It is the first Lockdown mission, and both lanes are proving the Story's path from Atlas to save on it.

## What changed since 22 December

| First report | Now |
|---|---|
| Lane B was using Cormorant for door routing and Runway Nine for mines | Both are finished. The mine rules are on main (0405fcfc8). The door study closed with nothing to build: doors past the 14th cost bots 0.8 % of their time on Cormorant |
| "No bot match has ever rescued a hostage" on the Keel | Too strong. It rested on the review of 12 December alone; see "Objectives" for newer figures |
| Some Kenney and Quaternius pieces were listed for reuse | Removed. The owner ruled both out on 22 December, and MapMaker no longer offers them for new placement |
| Swap old pieces in MapMaker | Superseded by lane A's aliases at the old size |
| Drawn-only blocks were "format v82" | No number is reserved |
| The airliner cabin kit wasn't mentioned | Added; it is ours and already on Runway Nine |

## Uncertainties

- How any proposal looks in the game, at any quality setting.
- Frame rate and bot behaviour with these changes.
- Colour contrast under dusk and night grading. Only the raw colours were compared.
- The split into "counterpart", "build" and "remove" is a judgement from names, sizes and thumbnails.
- The airliner's licence is recorded as CC0 on the owner's word, and its page link is still pending.

## Recommended next checks

1. The three-frame comparison, in greyscale, with an objective carrier and a long gun.
2. Count actual rescues on the Keel with the new guards, before anyone touches its layout.
3. Which of the Keel's 16 pieces to remove are used as cover.
4. Whether `orbital.airlock_tube` takes another colour.

## Decisions for the owner and Astra

- **Runway Nine:** may a scanner stand on the Gate 9 axis, narrowing that route to 2.42 m?
- **Runway Nine:** should the airliner get several 2048 maps, or in-house panels with a tiling skin?
- **Midnight Keel:** does "reimagine" include moving the brig or the rescue zones?
- **Cormorant Isle:** is a lit band above the booth doors enough, or must there be real glazing toward the cells?
