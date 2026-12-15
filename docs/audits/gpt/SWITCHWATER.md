# Switchwater · The last shift

[Master](MASTER.md) · [World](WORLD-COHESION.md) · [UX](EXPERIENCE-PROPOSAL.md)

**Proposal for owner review · 15 December 2026** · Source review of [main at 43d6a48f](https://github.com/Dsoto1/splitters/commit/43d6a48fc7054d708ec0a5efc022886d4926d456). All placements, timings for the event and acceptance thresholds below are design targets. No map has been built or played.

From the top of the mill stairs, a sign reads “07” above the last pallet. Across the water, the same number glows beneath an empty yellow crane. The load missed its boat. At shift change the bridge drops and a truck could finally drive it across. That empty road is the new route through the middle.

**Recommendation** — reserve this as an experimental, stock-only 8v8 Team Deathmatch study. Prove two permanent dry crossings first. Keep the timed shortcut only if both sides can read it and it works safely. This leaves the [terrain session's order, including Omaha first](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/docs/QUEUE.md#L99), intact. No story slot, format claim, asset order or lane assignment.

![Switchwater plan with two permanent crossings and the lifted bridge](design/switchwater.png)

[See the bridge down](design/bridge-down.png). The sketches show the route concept. Use the placement table for scale, building footprints and stock pieces.

## Before committing a real map

Obtain owner authorization for a separate local build. First verify the integrated editor on a disposable document. Set two teams of eight, TDM and a distinctive match default. Exercise normal save, a newer unsaved draft, reload and recovery, a failed write and a second tab. Reopen the saved version and recover the draft separately. Verify team sizes, default mode, timer targets, object positions and the last readable save. Check the [Logic limits concern](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/docs/QUEUE.md#L159) and [recovery controls](MAP-RECOVERY.md) before relying on them. Verify the current editor still exposes the pieces below as tiles, structures or presets. If an item has moved, record its current name. Use [MapMaker exclusively](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/CLAUDE.md#L47-L51).

## Ground plan

Start on [Medium, empty site](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/editor/newMapSetup.ts#L33-L74). Its 160 m square leaves scenery beyond a [112 × 64 m boundary](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/editor/mapProperties.ts#L430-L459). Set X from −56 to +56 and Z from −32 to +32. Use metres in [Plan view](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/editor/planView.ts#L6-L17), east +X and north +Z. Pairs below are (X, Z). Y is height. The 4 m bays form 8 m classic cells. Floor tops start at Y 0 with the new ground at −0.15.

```text
                      North ↑       millrace ↓
 Z +16     gate ── stairs ═════ HIGH WALK ═════ stairs ── gate
   +8       │             Press yard  ││      cargo court    │
    0   WEST ▸ MILL ┐      bend ───── ╪╪ ───── bend    ◂ EAST
   −8       │       └─ quay steps     ││       WAREHOUSE     │
  −16       └─────────── TIMBER PIER ═╧╧═════════╪──────────┘
  −24                      shingle  ~ lake ~   crane
              X −28         −8         0        +24
```

| Place | First placement and purpose |
|---|---|
| West mill | [Factory Hall](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/map/packTilesIndustrial.ts#L30-L54) at (−32, −8), unturned. Its four cells fill X −36…−20, Z −12…+4. South opening faces the pier. Keep the east stairs clear and rail any unused upper exits. |
| East warehouse | [Harbour Warehouse](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/map/packTilesHarbor.ts#L269-L275) at (+24, −8), unturned. One row fills X +20…+36, Z −12…−4. Reserve the equal-sized strip immediately north for a staggered loading yard and blue cargo. Leave two ways around it. |
| North crossing | At Z +16, face two [Catwalk Bridge (Up)](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/content/setpieces/catwalk.json#L6-L28) pieces inward. Stair cells centre at X ±24 and upper landings at ±16. Span the remaining 24 m with three east–west bridge decks at X −8, 0, +8, level one. Keep a 3 m clear railed walk at Y +4. Check both joins before adding a short canopy over the middle deck. |
| South crossing | Turn five [Timber Pier](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/map/packTilesHarbor.ts#L80-L90) cells east–west, centres X −16, −8, 0, +8, +16 at Z −16. Run the deck flush to dry land at ±20. Keep its centre clear, with bollards at the sides. |
| Middle | Leave 8 m between vertical quay faces at X ±4 near Z 0. Bring two short service roads to separate aprons. Offset their approaches around stock crate stacks near (−12, +2) and (+12, −2). Never lay a ground-forming road through the gap. |
| Skyline | Place one [Yellow Gantry Crane](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/content/props.generated.ts#L1192) at (+24, −22), quarter-turned. Its rotated envelope is about 9.04 × 3.3 m, height 6 m. Reserve a dry 12 × 6 m pad. Try the [silo](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/map/packTilesIndustrial.ts#L185-L192) at (−16, +8) last. Remove it if the 8 m deck overlooks both east exits. |

### The millrace

Use the [harbor levels](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/map/packTilesHarbor.ts#L9-L34), with the bed at −4 and water at −1.5. First sculpt a continuous channel running south from beyond the north boundary. Widen it below Z −12 to meet the pier ends. Close the basin inside the 160 m terrain, keeping the dry crane pad. Start with **one Lake fill** at (0, −24). This gives the millrace and lake a shared level. In a later copy, try a [River path meeting the lake](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/docs/MAPMAKER_TERRAIN.md#L125-L147) upstream. Shape the river surface guide before carving, since [it follows sampled ground](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/map/paths.ts#L29-L49). Reject doubled water, uphill warnings or flooding of dry exits.

Try [Shingle Beach and Slipway](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/map/packTilesHarbor.ts#L151-L168) at (−8, −24) and (+8, −24), descending toward the centre. Connect their high ends at X ±12 to shore with dry aprons, extending the east apron to X +30 for the crane. Add ladders on both channel walls near Z +8 and −8. Check every climb, the air gap under the pier and the water perimeter. Extend the channel past the north boundary so the bank never forms an accidental dry bypass.

### Shift change

Select **All** or **Coastal Harbor** in the [pack picker](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/index.html#L303-L316). Choose **Gameplay → Objects → [Lifts & Movers](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/editor/paletteCatalog.ts#L365-L371) → Drawbridge**. Industrial Factory may hide the card. Use the global Logic drawer for the timer and target the mover. See [UX01](EXPERIENCE-PROPOSAL.md#inspect-the-crossing-without-losing-your-place).

Use the [stock drawbridge](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/editor/operations.ts#L895-L897) pointing east, hinge at (−4, 0). Its 3 × 8 m deck reaches X +4. Test Y −0.30 for the marker and block base, because [block height starts at its bottom](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/map/geometry.ts#L892-L903). Check the actual top against both aprons. Reserve the whole swing including the thickness behind the hinge. Test the hinge recess before dressing the banks.

1. **Match starts** → start a hidden [non-repeating timer](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/editor/logicPanel.ts#L211-L224) for 55 seconds.
2. **Timer runs out** → light two [steady amber lamps](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/editor/entityInspector.ts#L527-L529), show “Shift change · Bridge lowering in 5”, wait five seconds, then [Move mover to point 2](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/map/logic.ts#L138-L165). Use one-shot rules. The stock 90° turn at 30°/s implies [three seconds](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/sim/movers.ts#L127-L135) of travel.
3. **Mover arrives** → extinguish the lamps. A [trigger mover stays parked](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/sim/scenario.ts#L429-L449). Confirm the bridge resets on restart.

**Critical constraint.** [Bot navigation](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/sim/mapNav.ts#L58-L84) uses the carried block's [starting pose](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/map/geometry.ts#L811-L822). [Lift links](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/sim/movers.ts#L364-L382) skip triggered and rotating movers. Treat the shortcut as optional and swimming as human-only escape. If the event creates traps, persistent bot detours or a decisive player-only advantage, remove mover and rules and retest a fixed deck from round start.

## Build and review sequence

1. **Greybox.** Set [Teams](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/editor/mapProperties.ts#L213-L235) to 8 + 8 and TDM capacity to 16. Move the starter spawn out of the channel. Use eight assigned spawn points per side at X magnitudes 44 and 52, each with Z −12, −4, +4 and +12. Face inward toward offset passages. Leave two independent exits from each yard. Place the permanent crossings and building masses before any event.
2. **Check sight and time.** Run [Check spawns](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/editor/mapTestPanel.ts#L291-L305). Require zero exposure warnings. Inspect every 50 m line, particularly stair to stair, down the pier and along the open service road. Screen all direct views from either spawn group into the other and from the high walk midpoint to any spawn. Repeat by eye with the bridge down. Time three unopposed runs per side to each crossing midpoint from mirrored starts, with the same movement settings. Seek median differences within one second per crossing.
3. **Add water, then motion.** Test walking both ways before, during and after lowering. Check entry at each lip, standing under the arc, dropping at each bank and restarting during the warning. Reject trapping, involuntary damage or inaccessible exits. Restore the previous saved stage if any control fails.
4. **Compare variants.** Run MapMaker Bot test, TDM, eight bots a side, five minutes, on the two-route control, moving version and fixed deck. The [panel fixes seed 1](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/editor/mapTestPanel.ts#L155-L165). Save heatmaps and investigate recurring stuck or failed-route clusters. Observe both teams using both permanent routes. Repeats on that seed cannot establish balance. Confirm an actual 8v8 roster in Custom match, then two local seats plus 14 bots. Swap sides and controller order. [Play test Auto](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/editor/playTestBots.ts#L1-L14) would supply only three bots.
5. **Dress only after traversal works.** [Industrial Factory](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/editor/stylePacks.ts#L575-L605) supplies a sheet-steel hall. [Coastal Harbor](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/editor/stylePacks.ts#L495-L530) supplies a brick warehouse with a rusty roof. Get the warm west and cool east through brick side walls, blue cargo panels and readable MILL / WHARF signs. Pair “07” sign lights beside a pallet and its destination. Use [Dusk](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/map/timeOfDay.ts#L13-L23), a few warm work lights, one coil of rope and an empty handoff bay. Keep the crane visible from the upper walk. Compare identical views at noon and dusk, Low and normal, single and split, with Reduce flashing on. Check readability, frame-time tails, memory and [map budgets](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/map/validate.ts#L673-L687) before retaining details.

**Exit criteria** — reopen and validate each stage with zero errors and every warning resolved or explained. Keep the map experimental until the owner reviews the evidence. For a later CTF copy, try flags at (±22, +8), clear their surroundings and verify [20 m spawn clearance](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/sim/constants.ts#L122), returns in both directions and the fixed bridge comparison.

## Candidate gaps to log during construction

| Priority if observed | Where to look | Stock attempt first | Reusable request only if it fails |
|---|---|---|---|
| Traversal | West hinge and east landing | Recess, trim aprons or use fixed deck | Adjustable bridge abutment with hinge clearance |
| Traversal | Hall sill and pier ends | Grade the approach, short tapered ramp | Threshold wedge with corner returns |
| Visual | Mouth and quay | Shape the basin, use shingle and granite | Angled bank-to-quay cap, inner and outer corners |
| Editing | Repeated joins | Reuse a grouped assembly | Alignment preview if fit is the issue |

For each gap keep the build SHA, map revision, coordinates, Plan and player-eye views, attempted workaround, repeat count, collision result and time spent. Separate missing parts from tool friction. Request no new artwork before this pass.
