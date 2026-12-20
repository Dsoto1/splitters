# Ancient Suns · The missing third bell

[Campaign story](STORY.md) · [Claude engineering support](#engineering-support) · [Master list](MASTER.md#campaign-and-mapmaker-additions)

**Owner and GPT design room · 20 December 2026 · First treatment.** The owner and GPT keep the story, layouts, art direction, encounters, balance targets, map authoring and revisions in this session. The owner decides what advances. The Claude leads supply reusable tools, technical implementation and evidence under existing claims. This document grants no map work, release or new engineering scope.

[Cradle of Idols](#cradle-of-idols) → [Vinefall Sanctum](#vinefall-sanctum) → [Step Temple](#step-temple)

[Qasr Medina](#qasr-medina) → [Sunken Kingdom](#sunken-kingdom) → [Sunstone Crag](#sunstone-crag)

Both repaired → [Two Suns](#two-suns)

## Two people trying to save their cities

At first light, three bells usually sound. The first wakes the market. The second turns the gate wheels. At the third, sunlight hits the lock and the flood drains through a spillway into an empty basin. The Crew hears only two bells in either sector. Look closely at the waterline. The paint on the third mark is still wet.

**Balam Nightclaw** saw the Dynasty’s flood come roaring out of his temple at dawn. He stole tomorrow’s sunrise before it could trigger the flood. He keeps replaying the last safe day. Every morning his daughter runs down to the water with a little clay boat. Every evening he puts it back beside her bed. She has sailed it a hundred times and never seen where it goes.

**The Pharaoh** has a city full of people waiting on rooftops. Dawn powers the gates. Without it, the water backs up. He has built an artificial second sun on the pyramid to force the gates open. He thinks the jungle on the other side is uninhabited. Then a little clay boat washes up in his tomb.

**Kronax’s trick.** He has blocked the original spillway and connected two emergency exits to each other. His system offers a perfect forecast for saving either city at the expense of the other. The two rulers are each right about what will happen. The player can prove the forecast incomplete by finding the missing outlet.

**Payoff.** A clay boat, three notches on a water gauge and a missing beat carry the puzzle. All three mean something in a fight. Follow the boat to a route, read the notches to predict an opening, hear the bells to time the crossing. When the third bell finally sounds, the player has made it happen.

## What we have

The private Jade exports are separate playtests. Their morning and afternoon settings use jungle ambience and the default cycle, with no authored rain, fog or separate indoor bed. Visual and sound quality remain unverified. Counts below come from reading their settings, entities and logic. The desert counts come from the three map files on [main at 9b987c761](https://github.com/Dsoto1/splitters/commit/9b987c7616f5b795b1e28a9833313d95c498d057). Starts are authored points for Embers / Tide / shared. These counts do not establish bot reachability, balanced teams or a safe performance limit.

| Reference | Suggested players · starts | Keep or resolve before building |
|---|---|---|
| Cradle III · private | 4–12 · 6 / 6 / 14 | Crossbow opens two portals for 12 seconds. Single optional Boglurker. The Lock of the Twin Suns already exists as a local piece. |
| Vinefall II · private | 8–24 · 12 / 12 / 24 | Stormvolt starts an 18-second gate window. Two river guardians. Four ladders, two ziplines and two pads. |
| Step Temple · private | 4–12 · 6 / 6 / 12 | 38 seconds of daylight logic, 17 of totality. A Heavy and two Boglurkers in the court. Replace any generic mannequin presentation before official use. |
| [Qasr Medina](https://github.com/Dsoto1/splitters/blob/9b987c7616f5b795b1e28a9833313d95c498d057/maps/qasr_medina.json) · polish | 8–24 · 12 / 12 / 12 | Keep the layout, minaret and dome. Check shared starts above 12. |
| [Sunken Kingdom](https://github.com/Dsoto1/splitters/blob/9b987c7616f5b795b1e28a9833313d95c498d057/maps/sunken_kingdom.json) · refresh | 16–32 · 16 / 16 / 24 | Three surface loops, buried cistern, four hills. Check shared starts above 24. |
| [Sunstone Crag](https://github.com/Dsoto1/splitters/blob/9b987c7616f5b795b1e28a9833313d95c498d057/maps/sunstone_crag.json) · polish | 12–24 · 12 / 12 / 8 | Seven tiers, eight pads, ten mounts and five hill points. Check shared starts above eight. |
| Two Suns · concept | First comparison at 6 v 6 | Original convergence. No current map file or measured capacity. |

The [provisional campaign data](https://github.com/Dsoto1/splitters/blob/9b987c7616f5b795b1e28a9833313d95c498d057/content/campaign.json#L5-L18) uses Team Deathmatch for all three Jade maps. **Step Temple calls for 10 picks plus 4 allies against 14 enemies, then a wave.** The private arena is sized for 12 total. Start at 6 v 6 with named fighters counted within each side. Test the larger proposal separately only if spawns, routes and play space support it. Count surviving NPCs and reinforcements as well. Never silently force 28 into this build.

The Dynasty and Two Suns are outside the current Story data. All encounters, mode changes, rewards, environmental treatments and dialogue below are pitches. Keep the [existing map treatments](https://github.com/Dsoto1/splitters/blob/9b987c7616f5b795b1e28a9833313d95c498d057/docs/MAP_REWORK.md#L201-L206) and [campaign decisions](https://github.com/Dsoto1/splitters/blob/9b987c7616f5b795b1e28a9833313d95c498d057/docs/STORY_CAMPAIGN.md#L100-L107) intact.

## The Jade Empire

### Cradle of Idols

*“Rocco’s found something in the river. He wants us to throw it back upstream.”*

**The first decision.** A 6 v 6 Team Deathmatch in bright morning light. The crossbow is also a door key. Its pickup gives both sides twelve seconds to use the falls and shrine gates. Do you race through while the Crossbow reloads, or leave the opening to a teammate and cover the far exit? Keep the river and stair routes open to players on foot. A respawn should let you see the gate state before committing.

**Art and combat.** Keep the repaired bank, dark silt under the waterline and a pale dry path. Put the small clay boat beside the Lock of the Twin Suns. Give the player a close Obsidian Rifle fight under the arcade and a distant Crossbow shot across the gorge. An optional Boglurker guards a heal. Leave a way past it.

**The wrong detail.** One shaded niche has crickets at breakfast. Above it, thirteen figures surround a scratched-out fourteenth. Two of three gate teeth move. On victory, Rocco brings the same dry boat back from the far bank. Keep the provisional Aztec look for Ziggy Bananas as the first reward.

**Watch in play.** Check prone and standing water contact, safe exits, a gate closing during a crossing and the ability to finish without ever claiming the Crossbow.

### Vinefall Sanctum

*“Someone has repaired this aqueduct. The wet cement is under six hundred years of roots.”*

**The first decision.** Test Capture the Flag against the current Team Deathmatch control at 8 picked plus 2 allies versus 12. Stormvolt opens the river shortcuts for eighteen seconds. The exposed canopy line can intercept a carrier. The intact aqueduct offers predictable cover. The river is short and loud. Time a return against the closing gates. Check whether a carrier can take the portal before relying on a shortcut.

**Art and combat.** The Quetzal marks height. Indigo pots and red dye mark opposite return routes at eye level. The aqueduct should look freshly patched below its oldest stonework. Compare rain against clear afternoon. Keep the waterfall audible outside and soften the rain under the potters’ roof. Give the silent route a clear silhouette even with audio off.

**The wrong detail.** Open the optional river encounter and the two Boglurkers defend two identical boats. One carries a child’s muddy thumbprint. The other has the same print baked into the clay. Silas recognizes the seal under the new arch. Keep Silas Coilwhisper as the provisional reward.

**Watch in play.** Both teams must complete a return without a special weapon. Test ladder exits, zipline dismounts, bot recovery after a missed window and the cost of taking the river twice. If the bots cannot play the objective reliably, keep Team Deathmatch for the comparison.

### Step Temple

*“You have seen her launch that little boat once. I have watched her do it every day of my life.”* — Balam

**The first decision.** Use the existing eclipse cadence as the fight’s clock. At the second bell you can breach a marked shutter to expose Balam’s lane. That also gives Aurelio a clear firing line. Alternatively, keep the shutter intact and contest the lower court while the roof is dangerous. The upper flank always has a walkable return. The Railgun rewards a clean line above. The Singularity Cannon pulls defenders off a comfortable angle during totality. A close-range push still needs a way in when both pickups are gone.

| Proposed Story role | Warning and advantage | Counter and recovery |
|---|---|---|
| Balam Nightclaw | Jaguar teeth rise at totality. His next spear rush benefits from a short speed boost on the marked lane. | Open the shutter to cancel the lane bonus or sidestep into cover. A missed throw leaves him retrieving the spear. |
| Aurelio Dawnmantle | A raised sun disc points along the lit gallery before a charged shot. | Cross under its blind side during the tell. Push while he reloads. |
| Talon Skycrest | A feather vane tilts toward a landing before a high flank. | Watch the landing from the lower arch. His return is on foot. |
| Tetl Stonewarden · pending owner choice | A stone lintel lowers as he takes a choke. | Flank through the court or breach the marked side panel. Restore only when clear. |

One lesson at a time. Begin with Balam and Aurelio. Keep the Boglurker optional. Introduce another champion only if the player can read the first two. Use authored lane states, independent of shadow quality or the host’s sun setting. Never draw an ally and the same unique champion against each other.

**The repair.** Defeat Balam to break the repeating day. He releases the stolen light into the temple lock while the Crew braces the outlet. The city has time to evacuate. The exposed face of the lock bears a lapis fan and a royal seal. The boat is gone. If the Pharaoh already gave it to us, Balam recognizes the thumbprint on the boat in our hands. Keep Talon’s provisional reward. Hold companion unlocks for the roster decision.

**Watch in play.** Check totality on Low, the counter with muted sound, a fixed clock, respawns in either phase and a round reset during the breach. The existing timer controls gameplay events. A whole-sky eclipse remains a visual proposal.

## The Sunken Dynasty

### Qasr Medina

*“Three thousand years in a box. First one up. Where’s the sun?”* — Nebka the Unwrapped

**The first decision.** Start at 6 v 6. Try Capture the Flag as a market delivery, with the ordinary flag still recognizable. Play the covered bazaar with a Desert Carbine, or take the rope bridges with a Scorpio and expose yourself above the portcullis. A defender leaving the gate to pursue a runner gives up the high street. Compare against Team Deathmatch on the same geometry.

**Art and combat.** Keep the current streets, roofs, collision and skyline. The minaret and dome stay off limits. Replace stand-ins only where silhouette, footprint and sightlines match. The well rope is taut, every stall is open, the baker has stacked three mornings of bread. Test a clear blue hour with warm lamps, shutters clacking and a single vendor still calling. No sandstorm to hide the alleys.

**The wrong detail.** Mags finds a delivery owed to a place that cannot appear on the map. The crate contains wet jungle leaves and an invoice for one sunrise, collected yesterday and due tomorrow. [Nebka](https://github.com/Dsoto1/splitters/blob/9b987c7616f5b795b1e28a9833313d95c498d057/content/characters/meshy_ankhmummy.json#L6-L11), our witness, has kept every receipt since the first missed dawn. Offer his case file on the first win.

**Watch in play.** Check the two delivery times, flag visibility against cloth, rooftop spawn sightlines and clear returns for bots. If a story prop changes cover, move the detail onto an existing surface or into the incident report.

### Sunken Kingdom

*“The palace is dry. That’s why everyone else is on the roof.”* — Doc

**The first decision.** Compare King of the Hill at 8 v 8 and 12 v 12. Rotate the fight through the palace, market, fountain and temple. Hold the high arcade to see the next shift, or duck into the cistern for rockets and a concealed approach. The western colonnade and eastern gatehouse need different safe exits. Preserve the asymmetry. Keep the city on foot.

**Art and combat.** One white chalk line on the columns shows yesterday’s flood. A second, higher line runs across the market awnings. Turn the dome into a recognizable landmark from below. Compare still, hot afternoon with a light haze. Let the sound of open water give way to drips and a hollow echo underground. Use the existing flooded hall. No moving water simulation is needed.

**The wrong detail.** Three notches are cut into the [buried cistern](https://github.com/Dsoto1/splitters/blob/9b987c7616f5b795b1e28a9833313d95c498d057/docs/map-briefs/sunken_kingdom/DECISIONS_AND_DEVIATIONS.md#L32-L46). The third channel is bone dry behind a brand-new plate bearing a Crew repair stamp. A short optional defense protects the evacuation. Trial a finite reinforcement budget from one of the existing streets, separate from hill scoring. A successful rescue records the missing outlet on the case file.

**Watch in play.** Verify a bot can leave each stair court, reach every hill and rejoin after a respawn. Measure time to contest from both bases. The [older flag-distance concern](https://github.com/Dsoto1/splitters/blob/9b987c7616f5b795b1e28a9833313d95c498d057/docs/MAP_REWORK.md#L204-L206) needs a fresh baseline before relying on CTF here. Compare the proposed taller terraces against current climbs before changing scale.

### Sunstone Crag

*“My people asked for daylight. I have built them a sun. You may applaud on the way up.”* — Pharaoh Mummy Warrior

**The first decision.** Preserve the hand-built pyramid. Start with 6 v 6 King of the Hill, then compare 12 v 12. Challenge the beacon now via exposed pads, walk the zigzag stairs under cover, or risk the catacombs and lava crossing for an advantage on the next contest. The vehicles shorten the run to the base. The last climb belongs to the player.

**Two opponents.** The Pharaoh charges the summit beacon while his side controls it. A sector-shaped vane points toward one approach before a short barrage. Advance behind a step or switch faces, then push during the cooldown. Anoobys weighs two approaches. His scales tip toward the crowded side before a net shot. Split the push or bait the shot with one runner. Use a movement slowdown only if it leaves a fair escape. The railgun vault stays tempting. Keep explosives clear of spawn exits.

**Art and combat.** A low copper sun sits on a stand high above the desert. Its rings turn by one notch per warning. Warm stone outside gives way to cool vaults and a steady lava glow. Compare against plain daylight for aim clarity. Use the real summit among the five existing hills as the closing beat only if hill sequencing supports it.

**The repair.** Win the summit and uncouple the artificial sun before the flood is forced through the wrong gate. The Crew braces this side too. The Pharaoh silently produces the little boat from his tomb. In the clay is a print from a child he has been assured does not exist. The scales settle level for the first time. Record his testimony. Keep permanent rewards open.

**Watch in play.** Check pad landings from both ends, stairs-only bot attacks, the walk back after a fall, warning visibility looking up into the sky and a summit retake after the defending team earns the railgun.

## Two Suns

*“Dispatch, confirm which city we’re saving.”*

*“Yes.”*

**The reveal.** Once both repairs are recorded, the database overlays the temple’s carving and the cistern’s water marks. They fit. The two sunrise discs are handles for the same lock. The sliver between them is a third channel, wide enough for the boat.

### The arena

[First scaled route study and playtest plan](TWO-SUNS.md) · Owner and GPT draft. The distances are planning estimates.

From one spawn, a stepped temple and a broken aqueduct frame a sandstone pyramid. From the other, its matching aqueduct has been repaired in copper. The same cut stone appears under different ornament. At the fault the two halves fit together, right down to a chip on the third step. The player can recognize the route at a sprint.

| Crossing | Advantage | Price and counter |
|---|---|---|
| The aqueduct above | Fast, exposed crossing with a view of both gate handles. | A single removable screen gives cover. Break it from the side galleries to deny a permanent firing nest. |
| The sunken bowl | Short route to the central objective. A contested Singularity Cannon makes the rim dangerous. | Two opposed stairs and a side ramp give an escape. Never put the only counter or return inside the pull zone. |
| The spillway below | The dry notch gives away a flank through the hypogeum. A second outlet opens late. | Longer approach, few sightlines and a close Obsidian Rifle fight. Give the original exit daylight and a visible stair. |

Leave a route to the bowl open from each spawn in every state. The two sides need comparable arrival times and cover choices. Preserve different shapes and sounds. Team markings must work when either faction starts in either era.

### What the player does

1. **Wake both sides.** At the first bell, contest either outer control. Capturing one control latches that side for the team and lights a corresponding tooth on the lock. The other side stays available. A solo player can complete them in sequence with bots. No simultaneous button presses or mandatory named picks.
2. **Break the forecast.** At the second bell, both handles point toward the other city. A fresh metal plate lifts into view below the joined gauge. The objective explicitly marks it. Break the brace from the gallery or take the spillway flank for a closer shot. Breaching the plate exposes the original drain and opens a real third approach to the bowl.
3. **Hold the outlet.** Defend the bowl for one bounded final contest while a finite relief wave arrives. Test a single squad first. If the Crew loses the bowl, pause the countdown until they retake it. Latched progress survives a death. Only the final successful defense awards the repair. A restart clears the mechanisms. Use a single round result so a late elimination cannot award a second win.
4. **The third bell.** A little boat passes through the opening. A child’s hand catches it on the opposite bank. Hundreds of other boats follow. Every discarded morning sent one.

> **Mags** “We’ve got two customers, one invoice and three hundred boats.”
>
> **Lyra** “I remember making the first one.”

Inside the plate is the serial number of the Crew’s wrecked transport. Its maintenance record lists a completed rescue that Clio never authorized. That clue belongs in the larger mystery regardless of which convergence the player tackles next.

**First visual pass.** Start with one sky, two physical solar discs, a steady line through the masonry and three moving teeth. Use a distinct shape and a short sound for every state. Compare the planned sky and lighting seam later. Test the player standing astride it and two players on opposite sides. No flashing, full-world rewind, weather swap or dynamic flooding. An authored boat tableau at the exit can carry the ending if a moving prop looks unconvincing.

**First playable comparison.** Compare a normal 6 v 6 central hill with both flanks permanently open against the staged Story fight. Keep the ordinary arena independently playable. If the staged objective cannot be expressed safely yet, prove the sightlines, three crossings and breakable opening on a neutral test fixture. Leave the campaign result unwired.

### Either discovery order

| State | What the player learns | What the database does |
|---|---|---|
| Jade repaired first | Someone built a second sunrise. “Find the owner of this seal.” | Record Jade. The other sector retains its normal progression. Keep the fourth tile Unknown. |
| Dynasty repaired first | Somebody lives beyond the floodgate. “Find who made this boat.” | Record Dynasty. Preserve the same Unknown state. |
| Both repaired in either order | Wren aligns the marks. “There’s a third outlet.” | Reveal the same Two Suns entry once. Reopening or replaying either boss never grants a duplicate reward. |
| Convergence won | Both cities see morning. The signed repair record survives. | Propose a mirrored sun emblem and the incident report. No early Crew unlock, compulsory cosmetic or permanent boss buff. |

### What stays with our design session

| Pass | What we will bring back to the owner |
|---|---|
| Jade | Preserve the three private versions. Compare the existing gate rhythm with the boat and waterline clues. Test one shutter and two rival champions before adding more. |
| Dynasty | Start with a player-height prop and lighting study on the approved Medina footprint when released. Verify the cistern routes and summit sightlines before committing encounter sizes. |
| Two Suns | Draw the high, central and underground crossings together. Block out the contact points, then compare an ordinary hill match with the full rescue. |
| Review | A short blind playtest followed by feedback on where the player went, what surprised them, which fight felt unfair and which moment they want to replay. Use that feedback for the next pass here. |

## Engineering support

**The owner and GPT design all seven maps.** We supply the floor plan, exact reference views and dimensions, visual targets, story writing, encounter beats and iteration decisions. We author the maps here through MapMaker when released. Claude A and B handle repeatable production work and verification. Return a measured constraint or a small reproducible example when the brief cannot work. Keep decisions about changing a route, motif, cast, weather, rules or reward in this session.

### First handoff

**Owner kickoff · 20 December 2026.** Start the technical studies in parallel within the [existing ART01–03 scope](MASTER.md#mapmaker-art-collections). The leads still control claims, capacity and implementation order. A study can start alongside engineering under the [study rules](https://github.com/Dsoto1/splitters/blob/eb4cb180a167866bc141ea10d26c8b69c9c0ef19/docs/QUEUE.md#L142-L143). Preserve P0/P1 coverage, save safety and all owner holds. No duplicated work, new map, private export, asset order, release or format change. The [first route sketch](TWO-SUNS.md) is for the owner and GPT. Neither lane needs to build it.

**First evidence back.** Use the same item ID in the existing lane notes. Name the responsible person, revision, work already covered, first result or specific blocker and next action. Tag the other lane’s dependency by ID. Use GPT review for conflicts or a design trade-off. Keep approved fixes moving while awaiting an answer.

#### Lane A

Own the catalog and MapMaker work. Start by checking the actual state of ART01-a, including any existing study, check or landing. Reuse the [comparison courtyard](PLAN.md#mapmaker-art-direction) and B’s existing camera stops. Keep its watercourse, three steps, pale walking surface, gateway and shaded gallery. No private map is required.

**Reference supplied here.** Vinefall’s private Aqueduct of the Rainbird has one cell across two levels. Its 25 fixed-material blocks use seven finishes. The feet leave 3.80 m between them. The flat underside at the centre is 6.20 m above the anchor and the upper surface is at 8 m. These are geometry measurements using [block coordinates](https://github.com/Dsoto1/splitters/blob/9b987c7616f5b795b1e28a9833313d95c498d057/packages/shared/src/map/geometry.ts#L902-L914). Clearance still needs a movement test. A plain arch matching the opening is enough. Keep the centerline, floor, collision and camera fixed while comparing the finishes.

| Region | First comparison | What to preserve |
|---|---|---|
| Structural piers and span | Use the existing stone role. Compare [Jungle Ruins](https://github.com/Dsoto1/splitters/blob/9b987c7616f5b795b1e28a9833313d95c498d057/content/styles/jungle.json#L5-L23) carved stone with [Desert City](https://github.com/Dsoto1/splitters/blob/9b987c7616f5b795b1e28a9833313d95c498d057/content/styles/desert.json#L5-L24) ashlar. | The silhouette, foot gap and overhang. Check material effects on penetration and impacts separately. |
| Cap, edge and water lip | Compare trim and floor roles against a fixed pale path. Test clean and worn edges separately. | Keep readable steps and the waterline clear at prone height. |
| Three inset diamonds | Treat as a removable accent group. Keep their 45° roll, hand paint and facing on the reference. A simple angled test block suffices. | Check that an intentional placement override survives restyling and that trim never becomes an accidental ramp. |

1. Return a short list of working palette IDs, unavailable controls and the exact steps for changing style, overriding one accent, undoing, saving, reopening and importing. [Per-part paint wins](https://github.com/Dsoto1/splitters/blob/9b987c7616f5b795b1e28a9833313d95c498d057/packages/shared/src/map/setPieces.ts#L451-L456). [Literal block materials and roles resolve differently](https://github.com/Dsoto1/splitters/blob/9b987c7616f5b795b1e28a9833313d95c498d057/packages/shared/src/map/setPieces.ts#L566-L578). Identify the first actual missing editor operation before recommending a new field.
2. Give B the neutral fixture revision, dimensions, host settings, camera coordinates and paired views early. Then demonstrate a pickup opening a timed shortcut and a separate encounter clearing an objective with current tools. Keep an unconditional route through the sample. Record the smallest reproducible gap.

#### Lane B

Own the runtime checks. Start independently with existing fixtures and prior ART01 measurements. While A prepares its comparison, test a real passage with a standalone barricade present, broken and reset. Compare against a permanently open passage. A broken tile wall is a useful negative control because its navigation may stay closed. Record what a bot can see, shoot through and actually traverse, including when a player occupies the doorway at reset.

**One failure to look for.** The private Crossbow and Stormvolt pickups open shortcuts for 12 and 18 seconds. Neither pickup is fixed. [Weapon sets can change the item](https://github.com/Dsoto1/splitters/blob/9b987c7616f5b795b1e28a9833313d95c498d057/packages/shared/src/sim/weaponSets.ts#L154-L175) while the [event identifies the pickup](https://github.com/Dsoto1/splitters/blob/9b987c7616f5b795b1e28a9833313d95c498d057/packages/shared/src/sim/match.ts#L8358-L8367). Compare normal, mixed, unavailable and bot-claimed pickups on a neutral sample. Confirm a player can still finish the objective. Test a different team collecting the prize and a full-health winner unable to take a heal. Track encounter completion separately from reward collection.

When A’s settings arrive, reuse that exact comparison. Record both solo and split seat orders, Low and High, with a clear quiet control and one weather preset. Put one listener outdoors and the other under cover. Check the same warnings with sound off and Reduce flashing on. Report actual hardware, memory, frame times, readability and audio limits. Separate software runs from hardware evidence. Return one reproducible example per gap. Leave the catalog to A.


### Next work in dependency order

1. **A · asset preparation.** Inventory existing parts before creating any. Compare the [pylon, hall, tomb and quay kit](https://github.com/Dsoto1/splitters/blob/9b987c7616f5b795b1e28a9833313d95c498d057/packages/shared/src/map/packTilesAncient.ts#L437-L615), [tiered pit](https://github.com/Dsoto1/splitters/blob/9b987c7616f5b795b1e28a9833313d95c498d057/content/setpieces/sunkenarena.json#L6-L30) and [hypogeum](https://github.com/Dsoto1/splitters/blob/9b987c7616f5b795b1e28a9833313d95c498d057/content/setpieces/hypogeum.json#L80-L105) with our dimensions. Where an approved part is missing, supply snap points, collision, material slots, breakable variants, thumbnails and provenance to spec. Keep the boat, gauge and lock faces replaceable. A owns the one catalog. B checks texture memory and cover readability.
2. **A · editor support.** Demonstrate pickup → timed opening → safe closure and destroyed brace → objective → encounter clear with current [events](https://github.com/Dsoto1/splitters/blob/9b987c7616f5b795b1e28a9833313d95c498d057/packages/shared/src/map/logic.ts#L41-L58) and [actions](https://github.com/Dsoto1/splitters/blob/9b987c7616f5b795b1e28a9833313d95c498d057/packages/shared/src/map/logic.ts#L117-L166). Report any missing authoring control before proposing new fields. Current logic offers alarm, chime, buzzer and boom. Test the chime with an independent moving marker first. Bespoke sound, localized ambience and the [two-theme seam](https://github.com/Dsoto1/splitters/blob/9b987c7616f5b795b1e28a9833313d95c498d057/docs/MAP_REWORK.md#L68) are separate gaps to evaluate.
3. **B · test harness and simulation.** Measure first contact, two exits per team where intended, enemy sightlines into starts, objective returns by bots, time to contest, respawn kills and missed route recovery. Compare side swaps, shared FFA starts, split players and late joins where supported. [Broken tile walls can leave bots routing around the opening](https://github.com/Dsoto1/splitters/blob/9b987c7616f5b795b1e28a9833313d95c498d057/docs/BUILDING_KIT.md#L403-L429). Use an actual passage for mandatory traversal. Test with the only pickup already gone, the operator dead and a player in the closing gate.
4. **B · named encounters and waves.** Check a specified look and kit against the existing [Boglurker](https://github.com/Dsoto1/splitters/blob/9b987c7616f5b795b1e28a9833313d95c498d057/content/npcs.json#L226-L233) and [Hyena Warrior](https://github.com/Dsoto1/splitters/blob/9b987c7616f5b795b1e28a9833313d95c498d057/content/npcs.json#L264-L271) controls. Test one temporary effect with its tell, counter, expiry and reset. Keep player traits separate. Count allies, named opponents, active NPCs and reinforcements independently. Compare a capped squad before exploring 12 versus 72 opponents spread across several waves. Share Holdout work. No standalone Horde expansion. No mannequins outside Training Yard or testing without explicit owner direction.
5. **Shared campaign work · later.** One claimed writer per shared field. A checks authoring and serialization. B checks actor, objective and reset behavior. Leave expedition selection, progression and screens with the eventual campaign lead under a single claim. Verify both orders, duplicate victories, offline resume, a loss, fault discovery and replay. [Today’s framework](https://github.com/Dsoto1/splitters/blob/9b987c7616f5b795b1e28a9833313d95c498d057/docs/CAMPAIGN.md#L83-L92) launches ordinary matches. It still needs named rosters, waves, boss rules and briefings. Character locks remain off. Avoid hard-coded map IDs in gameplay.

**Evidence back to this session.** Use the existing item ID in lane notes. Include revision, exact setup, expected and observed behavior, comparable captures or timings, missing evidence and the smallest technical change that could help. Follow the [environment checks](PLAN.md#campaign-design-and-playtests) for fixed hours, cycles, shelter audio, host overrides, Reduce flashing and muted play. Keep untested hardware explicit.

**Decisions held here.** First compare the twelve-player Temple with a separate larger fixture. Decide on Tetl after players can identify and counter both principal champions. Keep Qasr’s layout. Defer a new rendering system until the simple lock and fixed lighting have been judged in play. The [master list](MASTER.md#campaign-and-mapmaker-additions) preserves priority and claims. No official map edits or releases follow from this treatment.
