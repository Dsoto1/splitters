# Group 2 weapon presentation: Barrier Foam, Rewind Mine, EMP (`g2-presentation`)

**Status: Complete** · 2026-12-22 23:15 UTC · topic **G2-DESIGN** (presentation only) · parallel review session B · Fable 5.2 ·
branch `claude/upbeat-wozniak-vx0rhp`.

A text-only design study the owner approved (MASTER, "Parallel Claude reviews"). It answers one question: how will players
recognise Barrier Foam, the Rewind Mine and EMP in motion? It changes no rule and no starting value. Nothing was built, run,
captured or generated, and no asset was opened. It grants no feature start and nothing lands from this branch.

## What was reviewed

| Source | Revision | What was read |
|---|---|---|
| [G2-DESIGN](https://github.com/Dsoto1/splitters/blob/8db5f91c521f35cbd0656c44bdd2da5cac3c70ce/docs/weapons/2026-12-20-group2-design.md) | main 8db5f91c5 (same text on `wip/notes-b` 7880c5159) | The three looks: [foam](https://github.com/Dsoto1/splitters/blob/8db5f91c521f35cbd0656c44bdd2da5cac3c70ce/docs/weapons/2026-12-20-group2-design.md#L53-L58), [mine](https://github.com/Dsoto1/splitters/blob/8db5f91c521f35cbd0656c44bdd2da5cac3c70ce/docs/weapons/2026-12-20-group2-design.md#L118-L125), [EMP](https://github.com/Dsoto1/splitters/blob/8db5f91c521f35cbd0656c44bdd2da5cac3c70ce/docs/weapons/2026-12-20-group2-design.md#L180-L186); Reduce flashing notes |
| [The choices page](https://github.com/Dsoto1/splitters/blob/7880c5159f761b6bd3bfa37405944f943fcea777/docs/weapons/2026-12-22-group2-choices.md) | `wip/notes-b` 7880c5159 (first read at b1893d901, same text) | Starting values, the [asset table](https://github.com/Dsoto1/splitters/blob/7880c5159f761b6bd3bfa37405944f943fcea777/docs/weapons/2026-12-22-group2-choices.md#L48-L62), cases F1–F19, E1–E19, B1–B19, R1–R22, T1–T24 ([F12](https://github.com/Dsoto1/splitters/blob/7880c5159f761b6bd3bfa37405944f943fcea777/docs/weapons/2026-12-22-group2-choices.md#L96), [E18](https://github.com/Dsoto1/splitters/blob/7880c5159f761b6bd3bfa37405944f943fcea777/docs/weapons/2026-12-22-group2-choices.md#L139)) |
| [MASTER.md](https://github.com/Dsoto1/splitters/blob/613d8862a35779304dfc18c263ceecbc11f0cf63/docs/audits/gpt/MASTER.md) | `wip/gpt-engine-audit` 613d8862a ("Group 2 gameplay" unchanged from 63c7c6d88) | "Parallel Claude reviews", "Group 2 gameplay", the G2-DESIGN line under "Lane coordination" |
| [docs/LOOK.md](https://github.com/Dsoto1/splitters/blob/8db5f91c521f35cbd0656c44bdd2da5cac3c70ce/docs/LOOK.md) | main 8db5f91c5 | "Reduce flashing", "Colour vision", "Pickup glows" |
| [The new kinds brainstorm](https://github.com/Dsoto1/splitters/blob/8db5f91c521f35cbd0656c44bdd2da5cac3c70ce/docs/weapons/2026-12-14-new-kinds-brainstorm.md), [group 1 plan](https://github.com/Dsoto1/splitters/blob/8db5f91c521f35cbd0656c44bdd2da5cac3c70ce/docs/weapons/2026-12-14-group1-plan.md), [owner models audit](https://github.com/Dsoto1/splitters/blob/8db5f91c521f35cbd0656c44bdd2da5cac3c70ce/docs/content/2026-12-14-owner-models-audit.md) | main 8db5f91c5 | Families, the neighbours' looks, the owner's models on Drive |

**Not looked at:** the owner's three Drive models, any code, any picture, the game running. Every statement about cost or
fit below is therefore unmeasured.

## Observations (what the sources already say)

1. **The rules are settled.** Five rules plus E18 and F12, approved by the owner on 22 December (MASTER, "Group 2
   gameplay"). This report keeps all of them.
2. **Reduce flashing is on by default** (LOOK.md). So the calm look is the look most players see; the setting off is the
   variant.
3. **G2-DESIGN and case E16 disagree on the EMP's static.** G2-DESIGN: a steady static texture faded in over 0.3 s, a still
   low-contrast overlay with the setting on. Case E16: with the setting on "the displays just go and return: no flicker, no
   static, no flash". Rule 5 itself says the elements are hidden.
4. **"Turrets droop their barrel" is already ruled out** unless the new turrets have a barrel of their own: today's three
   turrets and nine vehicle models are from the two packs and will be replaced (asset table).
5. **The owner has a model on Drive for each of the three** (models audit): Barrier Foam Cannon (row 9, 11-22), Temporal
   Rewind Mine (rows 62 and 70, two uploads), EMP Pulse Disruptor (row 64, a folder copy). The choices page plans the foam
   gun from "an unassigned launcher of the owner's own, if one fits" and the mine as "our own flat disc … drawn in code";
   it does not name these three files.
6. **The owner's words that models are theirs** ("pretty sure they're mine, I made them in Meshy", 2026-12-14) are recorded
   in the group 1 plan for group 1's models. CLAUDE.md's default for a shared Meshy model is community CC0 unless the owner
   says they made it.
7. **Neighbours the mine must not be mistaken for:** the Gravity Inverter (the amber cube), the Proximity Mine (a blinking
   light), and group 3's Stasis Trap (a brass-and-glass hourglass lantern with a blue-violet crystal, the same Chrono
   family).
8. **Split screen shares one set of speakers**, and quarter views start without a minimap (docs/SPLIT_SCREEN.md). A cue
   that is only a sound, or only a thin line, does not reach every seat.
9. **Foam's box is solid at once while its mesh eases up over about 0.4 s** (G2-DESIGN): for a moment a shot can be stopped
   by foam that is not drawn yet.
10. **The pickup sounds are Kenney's today** and should be replaced before group 2 lands (choices page). That belongs to
    the `in-house-replacements` review; noted here only as a dependency.

## Proposals

Everything from here on is this review's proposal unless marked **[A]**: an owner-approved rule, an existing decision or a
starting value. **[P]** marks a proposed presentation detail. No [P] changes a rule.

### The one idea: a shape for each weapon

Each weapon owns one shape, and that shape appears on the gun, in the world, on the HUD, in the kill feed and in its caption:

| Weapon | Shape | What the shape says without colour |
|---|---|---|
| Barrier Foam | A grid of 8 cells | How many cells are still smooth is how much health is left |
| Rewind Mine | A three-mark dial whose hand runs backwards, under an iris | Iris shut: safe. Iris open and hand stepping: armed. Three marks: 3 seconds |
| EMP | A broken ring | Closing: charging. Dashed and spreading: the pulse. Draining round a device: switched off, and for how long |

### 1. Barrier Foam Cannon: "the wall you can count"

**Rules kept [A].** Stops everyone's shots; anyone can break it. 2 × 1 m, 120 health, 4 charges, one back every 8 s. 2
standing per player, a third removes your oldest. Full collision at once, the mesh eased up over about 0.4 s. Off-white
foam that cracks, no bright moment, our own debris. Fire burns it twice as fast, later.

**Silhouette and personality [P].** The slab cures into **8 pillow cells**, 4 wide by 2 high, 0.5 m each: a block of
rounded tiles with deep seams. Cover built out of tiles is what makes it Tile Trigger's. Matte off-white with a faint warm
tint, dark grey seams, no glow and **no team colour**: it is neutral cover and should look neutral. The cannon is a fat,
short launcher with a wide soft-edged muzzle and a side canister showing 4 foam pucks. Personality: a friendly
construction tool, slightly comic, never menacing.

| State | Seen and heard |
|---|---|
| Pickup [P] | The cannon on the pickup disc, canister up. Icon: a 4 × 2 cell grid |
| Equipped, first person [P] | The canister low in view; a puck drops out per shot, one rises back every 8 s with a soft glug |
| Equipped, third person [P] | The widest muzzle in the game; the canister on the hip side |
| Firing [A]+[P] | An arcing glob [A]: a wobbling off-white blob about 30 cm across with a short stringy tail, a hollow "thoomp" [P] |
| Setting [A]+[P] | The mesh eases up [A]. A thin skin reaches full height and width in about 0.15 s, then the cells fatten until 0.4 s [P], so nobody's shot is stopped by foam they cannot see yet (observation 9). A rising squeak ending in a dry click |
| Standing, damaged [P] | **One cell crazes per 15 damage.** Seams darken, crumbs fall. A cell dents; it never opens. The slab stays opaque and keeps its full outline until it goes |
| Destroyed [A]+[P] | A grey-white crumble, our own debris [A]; one dry crunch, no light [P] |
| Replaced by a third [P] | The oldest sags and slumps quietly over 0.5 s with a wet sigh: clearly not shot down |
| Refunded [A]+[P] | It doesn't set where someone stands [A]; the glob splats flat and a puck pops back with a "bloop" [P] |
| Burning, later [A]+[P] | Double burn [A]; cells brown from the base up and craze twice as fast under the existing calmed fire [P] |

**Reading and counterplay.** The grid says "foam wall"; the smooth cells say how much is left (8 smooth is 120 health, 2
smooth is one more burst). Counter [A]: shoot it from either side, explosives at 1.5 times, go round; fire later. A
blocked teammate (case B7) sees the same count, and no friendly tint suggests it can't be broken [P].

**Sound [P].** Wet when fired, squeaky setting, dry when hit, crunchy when it dies; a dull "pock" for hits, unlike the
sandbags' thud. Captions: "Foam setting", "Foam breaks".

**Split screen, colour, Reduce flashing.** The health cue is a count and a texture. Seams thick enough for a quarter view;
beyond the detail range the crazing becomes one cue, a ragged top edge. Reduce flashing changes nothing: nothing is bright
(as G2-DESIGN says).

**Assets.** Existing: the owner's Barrier Foam Cannon model, the first candidate for the gun. In-house: the cell slab,
glob, crazing blend, foam-coloured debris, the pucks if the model has none. Not to be borrowed: `launcher.glb`,
`disc_launcher.glb`, `props/debris.glb` (asset table).

### 2. Rewind Mine: "the clock that runs the wrong way"

**Rules kept [A].** Anyone who steps on it goes back, its layer too once it is armed. Place and health from 3 s ago, not
ammunition. 1.5 m, armed after 1 s. 2 down, a third removes the oldest. A shot pops it. An EMP switches it off and it arms
again without going off. Flags: the same flag is kept only after 3 s of continuous carry; a shorter carry drops it at the
trigger; a lost flag is never restored. F12: only the rewound carrier must leave the pickup radius once before taking it
again, no cooldown. The look so far: a brass disc with a blue-violet clock face, one tick a second, a ghost trail fading
over 0.4 s, a steady tint, no flash.

**Silhouette and personality [P].** A flat brass disc about 30 cm wide with a toothed rim. The dial has only three marks
and **one hand that steps anticlockwise, one mark a second**: the object teaches "3 seconds, backwards". A brass iris
covers violet glass. It is the only flat disc with a moving hand (observation 7: the Stasis Trap stands upright, the
Inverter is a cube, the Proximity Mine blinks). Personality: a pocket watch with bad intentions.

| State | Seen and heard |
|---|---|
| Pickup [A]+[P] | A pickup of 2 [A]: two stacked discs under the existing violet gear glow. Icon: a dial with an anticlockwise arrow [P] |
| Equipped, first person [P] | Flat in the palm like a coaster, iris shut; the thumb winds the rim as the throw winds up |
| Thrown, third person [P] | Spins flat like a skimmed coin; a grenade tumbles |
| Arming, 1 s [A]+[P] | Can't trigger [A]. Iris **shut**, one ratchet turn [P] |
| Armed [A]+[P] | One tick a second [A]. Iris **open**; the hand steps anticlockwise with a "tock-tick", a tick played backwards. A still, low hourglass of motes 0.4 m over the disc, sinking into it, as the cue that stands up off the floor for quarter views [P] |
| Triggered [A]+[P] | A ghost trail fading over 0.4 s [A]. The hand whips one turn back; **three afterimages** of the one rewound, one per remembered second, along the line to the old place [P] |
| Their own screen [A]+[P] | A steady violet tint for 0.4 s [A], at the edges only; "⟲ 3 s" by the health bar, which slides to its old value with a small arrow, up or down, since health can fall (case R3) [P] |
| No free place (R13–R18) [P] | The hand judders, a dull clunk, no trail. Fits whichever way case R18 is settled |
| Shot [A]+[P] | It pops [A]: springs and cogs as brass debris, an unwinding "sproing", no light [P] |
| Hit by an EMP [A]+[P] | Off, then arms again [A]: iris shut, hand stopped, the EMP's broken-ring mark; then the ordinary 1 s arming [P] |
| Replaced by a third [P] | The oldest winds down, shuts and sinks flat |

**Flags, [P] on top of [A].**
- A short carry: the flag stays at the mine with its ordinary drop marker; the carrier gets one line, "Flag dropped:
  carried under 3 s".
- **F12:** if the rewound carrier stands inside the pickup radius, they alone see that radius as a **dashed ring** round
  the flag, "step out to retake". It goes the moment they have left once. Teammates see nothing: they can take it at once [A].
- Optional: a thin ring round the carrier's flag icon that closes over the first 3 s of a carry ("rewind-safe"), only in
  matches that hold the mine.

**Reading and counterplay.** Iris open and a backwards hand: armed. The afterimages show everybody where the rewound
player went, so a rewind always gives its destination away. Counter [A]: see it, shoot it, EMP it, step round it. The
known costs [A] (a wounded enemy gets health back, fresh healing is lost) are shown by the health arrow instead of
puzzling the player [P].

**Sound [P].** A reversed tick when armed; a fast reversed "zip" and a soft bell played backwards on the snap; the one
rewound hears their last second of footsteps backwards, quietly. Captions: "Rewind Mine ticking", "Rewind!".

**Split screen, colour, Reduce flashing.** Without colour: iris open or shut, the hand's direction, the afterimages, the
arrows. The tint stays inside the affected seat's view and at its edges, so two seats rewound in one tick (case R12)
still change little of the whole screen. Every sound has a visual twin (observation 8). With the setting on [A]: a steady
tint, at most one pulse a second; added [P]: motes held still, afterimages eased in and out as flat dim shapes. Flicker
moments: the snap for the one rewound and a bystander [A]; the pop as well [P].

**Assets.** Existing: the owner's Temporal Rewind Mine model, a candidate for the body in the hand, on the pickup and on
the ground. Drawn in code either way [P]: dial, hand, iris and motes, so the states stay exact. In-house: the afterimages,
the F12 ring, the glyphs, brass debris. If the owner's model reads as a flat brass disc, it and the choices page's "our own
flat disc" agree; if it is tall or busy, the in-house disc should be the one on the ground.

### 3. EMP Pulse Disruptor: "the broken ring"

**Rules kept [A].** Charged in 0.6 s, 3 to 6 m, 5 damage; a slow orb (25 m/s in the brainstorm), no drop. Both teams'
vehicles stop for 4 s, turrets for 6 s; both teams' mines switch off and arm again without going off. An affected enemy
loses minimap, hit markers and ammo count for 3 s; teammates' displays are untouched. **E18:** live player markers leave
the big map for the same 3 s, its fixed layout stays readable with M, damage numbers, sights and scopes stay usable. A
repeated hit starts the time again and doesn't add up; everything returns in the same frame. The look so far: restrained
cyan, a ring spreading over 0.5 s with no white core, brightness capped and eased, at most one spark a second.

**Silhouette and personality [P].** A stubby emitter whose muzzle is an **open ring you can see through**, made of three
arcs with gaps. Cyan stays a line colour on dark gunmetal, never a fill, never white. Personality: a cold, quiet
off-switch, where the Stormvolt crackles.

| State | Seen and heard |
|---|---|
| Pickup [P] | The emitter with its ring muzzle upright. Icon: a ring with three gaps |
| Charging, first and third person [A]+[P] | 0.6 s [A]. The three arcs slide shut into a **closed ring**, a hum rising a fifth [P]: enemies see and hear it coming |
| Fired [A]+[P] | A slow cyan orb [A] with a dashed ring orbiting it, sized by the charge, so 3 m and 6 m look different in flight; a low "whum" [P] |
| Burst [A]+[P] | The ring spreads over 0.5 s to the true radius [A]; it is **dashed** and runs along the ground; a soft thump, then quiet, as if the room lost power [P] |
| Recovery, the shooter [P] | The muzzle's arcs spring open again |

**Switched off: one mark for everything [P].** Every affected thing wears the same **broken-ring halo that empties
clockwise over its own time**: 4 s on a vehicle, 6 s on a turret, until re-arming on a mine. A repeated hit refills it,
as the time starts again [A].
- Vehicles: lamps and glowing parts out, the engine winding down, one spark a second at most [A]; coming back, a rising
  whirr and the lamps eased in.
- Turrets: lights out and the halo. **No droop** (observation 4).
- Mines: each one's own off look (iris shut, glow out) and a small halo.
- The mark fits any model, so it outlives the replacement of the turret and vehicle models.

**The affected enemy's screen, [P] on top of [A].** Minimap, hit markers and ammo count **go cleanly** [A]. Where the ammo
count was, one still tag: the broken-ring glyph, "JAMMED" and a bar draining over 3 s; it tells nothing about ammo or
positions. The empty minimap frame shows the glyph. Everything returns in one frame [A] with one soft chime.
- **E18:** the big map opens as always with its layout readable [A]; its header carries the same tag and bar, "Live
  tracking offline" [P]; markers go and come back without animation [A].
- **No static, with the setting on or off** (observation 3; recommendation 3).

**Reading and counterplay.** The closing ring and rising hum: a charge. The orb's size: the reach. The dashed ring on the
ground: who was caught. Counter: step aside from the slow orb and spread gadgets out (brainstorm); get out of a stopped
vehicle (case T15, proposed there); wait for the halo to empty; keep fighting, since sights and scopes work [A]. The cost
to one's own side [A] (your tank stops too) is visible before a teammate drives in.

**Sound [P].** Power leaving: a falling tone cut short. Power returning: a rising one. The jammed player hears a thin
steady whine for 3 s, kept low. Captions: "EMP charging", "EMP pulse", "Systems back".

**Split screen, colour, Reduce flashing.** Without colour: ring closed or broken, the dashes, the draining halo, the word
"JAMMED". Only the affected seat's HUD changes [A, case E11]; on the shared panel only that seat's arrow goes (case E18g,
proposed there) and its seat chip takes the glyph [P]. The burst can be in four views at once, so its brightness cap has
to hold over the whole screen. Flicker moments: burst and jam, for the one hit and a bystander, and in split [A]; the
vehicle's spark as well [P].

**Assets.** Existing: the owner's EMP Pulse Disruptor model. In code: orb, rings, halo, sparks, the HUD tag. Not to be
borrowed: `plasma.glb`. Sounds for all three weapons: Sonniss or made in-house, none of the Kenney sounds (asset table).

## Recommendations, strongest first

1. **One shape per weapon, used everywhere:** cell grid, backwards three-mark dial, broken ring. It is each weapon's cue
   that doesn't depend on colour, and it survives a quarter view.
2. **Foam never shows a hole and never wears a team colour.** It stops everyone until it is gone, so cells dent and craze
   but stay opaque; health is a count of 8.
3. **Drop the EMP's static with the setting on and off.** A still "JAMMED" tag with a draining bar says more, agrees with
   case E16 and rule 5, can't be taken for a drawing fault in a small view, and leaves one look to check, not two.
4. **Let the Rewind Mine show its own rule:** three marks, afterimages, the health arrow and the F12 ring make the settled
   rules readable with no tutorial.
5. **"Switched off" is a mark, not a pose:** one draining halo on every vehicle, turret and mine, now and after the model
   replacements.
6. **Open the owner's three Drive models before modelling anything,** and ask the owner, for each, whether they made it
   (observation 6), so its provenance can say "Meshy, owned" and not community CC0.

## Uncertainties

- The three Drive models were not opened: their shape, size and fit to these silhouettes are unknown.
- Nothing was measured: the motes over a mine and the halo against the caps on lasting effects, the cell slab's cost, the
  afterimages in four views.
- Whether a preview of where a glob lands exists or is wanted was not checked; none is proposed.
- Cases F14 and R18 (no free place to go back to) are still "proposed" on the choices page; they decide what the "no move"
  cue stands for.
- The proposed sounds are descriptions; no sound in Sonniss was looked up.

## Outstanding decisions

For lane B's weapons session and its lead (presentation, within the settled rules):
- **The foam canister under an EMP.** It shows the charges on the gun while rule 5 hides the ammo count. Recommended: it
  goes dim while jammed. Otherwise it stays as a small advantage, as sights do.
- **Three marks or a full clock face** on the mine. Three teach "3 s"; twelve look more like a clock. Recommended: three.
- **The in-world mine:** the owner's model or the in-house disc, once the model has been seen.
- **The optional "rewind-safe" ring** on the carrier's flag icon: recommended only in matches that hold the mine.

For the owner (only if the lead wants it; not recommended here):
- **A jam mark over an affected enemy that the shooter's team can see.** Left out: the 5 damage already gives the shooter
  a hit marker, and a mark would hand out knowledge rule 5 didn't grant.
- **Provenance of the three Drive models** (recommendation 6): a question of fact for the owner, not a design choice.

## Next checks for the responsible lead (lane B weapons)

1. Open the three models; go in-house only where one fails the silhouette.
2. Before building, draw the 8-cell slab and the "JAMMED" tag at quarter-view size and under the three colour vision
   settings.
3. Plan the flicker moments with each weapon's branch: the rewind's snap and pop; the EMP's burst, jam and spark, in the
   `flashingSplit` flows too.
4. The pickup sounds' replacement lands before group 2 does (already on the choices page; `in-house-replacements`).
