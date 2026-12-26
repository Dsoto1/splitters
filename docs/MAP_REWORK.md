# The map rework: groups, order and readiness (2026-12-12)

QUEUE plan item 5. Asked for by the owner on 2026-12-12: "start ordering and thematically grouping… assess and review and create the best maps we can with what we have. Also keep in mind what we still are waiting on to feel 'ready'"; and: "find where thematically and logically the map groups fit together for campaign. We would have about 3 maps per theme/time period and convergence maps."

**The owner answered its questions on 2026-12-12 (section 9), so the roster, the pairs, the order and when building starts are decided; what is still open is marked ◆. Nothing here changes a map.** The owner's words stay in docs/STORY_CAMPAIGN.md (later lines win). This page brings together that file, docs/STORY_MAP_AUDIT.md (2026-11-25), docs/CAMPAIGN_GDD.md, docs/CAMPAIGN.md, QUEUE's Maps section, the briefs in docs/map-briefs/, the idea bank (docs/MAP_IDEAS.md) and a fresh count of every map file. Section 1 replaces the audit's cluster table as the working roster: the audit was written before the Wars sector, the merges, the Playhouse and the film maps' move.

Marks: **◆** = proposed here, not yet the owner's (after the answers of 2026-12-12 only the points still open carry it). No mark = decided by the owner or carried from the audit. ★ = the answer that was recommended (section 9).

## In short

- **Decided 2026-12-12.** The owner took the recommended answer on ten of the eleven questions (section 9): the roster, three modern sectors, the canyon in Battlegrounds, the Wars as one sector of six, the seven pairs, the waves with Cradle of Idols as the pilot, groundwork now, bosses proposed in the briefs, Jade Sanctum retired. Different from the recommendation: **Rome is a full sector with two new maps**. In the Wars, **Shingle Point and Omaha (Iron Coast) merge**, and Rorke's Drift is second after a Civil War style map. Underdrain stays in the sewers. And the owner's word on the fast track (2.4): **"run terrain as a second track"**.
- **67 live maps.** 46 of them fit the story, as **40 maps in 15 sectors** once the owner's eight merges are made. Thirteen sectors can be filled from maps we already have; the Wars needs five new maps and Rome two. 21 files stay outside the story (Arenas, Arcade, Battlegrounds, Community, one retired).
- **About 3 maps a sector**: an opener (small), an escalation (bigger, or a different mode), a boss map. 10 sectors reach three from what exists; Victorian Gothic, Frozen and the Playhouse have two; Rome has its boss arena and gets two new maps. The Wars sector is the owner's longer one (six in time order), five of them new.
- **The sectors pair up along fault lines**: one partner each, linked by the timeline or by a story conflict, one convergence map a pair (section 1.2). Seven pairs cover fourteen sectors (owner, 2026-12-12); Rome, now a full sector, has no partner yet ◆.
- **Nothing is broken.** `pnpm quality-gates` on 2026-12-12 (main a8558060): all 64 core maps pass all six gates (loads, navigation, spawns, budgets, card, a bots-only match). The rework is about quality, not repair.
- **No shipped map uses the rebuilt MapMaker yet.** Not one map file holds a Build-tool building (format v60 and later): the suite is classic tiles, pack tiles, set pieces and hand-placed blocks, and 43 of the 67 files are still on format v50. The first reworked map is also the first real test of the new tools, so it should be a small one (the pilot: Cradle of Idols).
- **Order** (owner, 2026-12-12): groundwork now (no map edits) → wave 1 the two ancient sectors and their convergence → wave 2 one medieval, one modern, one space sector → wave 3 the interior-heavy sectors (after MapMaker 3 and 4) → wave 4 the terrain-heavy sectors (after MapMaker 5) → wave 5 the sectors that need new content (the Wars, the Playhouse) → wave 6 the maps outside the story.
- **Still waiting before building starts**: the building-feel bugs from the house walkthrough, core-feel's guns, movement and bots (lanes and cover are tuned to them), split screen (two on a screen landed in slices on 2026-12-12; three and four, and online, are still to come), and the catch-up rule. Campaign phase 2 (allies, enemy rosters, waves, boss rules) is needed before a boss map can be judged. Section 2 has the whole list, and what the owner is asked for.

## 1. How the campaign fits together

### 1.1 The timeline: sectors of about 3 maps

Each sector plays 1 → 2 → 3: discovery (small teams, the new-player ramp of 2026-11-29), escalation (bigger, or another mode), then the boss map. Names are provisional until the owner names them (the GDD's names are used where the owner has used them). Sizes are the map's bounds in metres and its recommended players.

| Era | Sector | 1 Discovery | 2 Escalation | 3 Boss map | Boss |
|---|---|---|---|---|---|
| **Ancient suns** | **The Jade Empire** (Mesoamerica) | Cradle of Idols (96×72, 4-12) | Vinefall Sanctum (104×120, 8-24) | Step Temple (80×90, 4-12) | Balam Nightclaw with Talon Skycrest, Aurelio and Tetl Stonewarden (Tetl in the Sun Warrior's place: to confirm) |
| | **The Sunken Dynasty** (desert kingdoms) | Qasr Medina (104×136, 8-24) | Sunken Kingdom (192×176, 16-32) | Sunstone Crag (298×298, 12-24) | Pharaoh Mummy Warrior at the summit, Anoobys at his side; Nebka the Unwrapped is this sector's too |
| | **The Iron Republic** (Rome; a full sector: owner, 2026-12-12) | new, to brief ◆ (the GDD's "Forum") | new, to brief ◆ (the GDD's "Legion's Crossing") | Flavius Rule (296×306, 8-24): the GDD's "Grand Colosseum" | Julius Caesar in the emperor box |
| **Crown and frontier** | **The Broken Crown** (medieval, the Crusades) | Market Town (104×140, 8-24) | Eagle Spires (298×298, 12-24) | Gallows Yard (80×48, 2-10): a duel | Iron Knight (audit); Kaiser Ironhelm is the other candidate |
| | **The Last Frontier** (Wild West) | Rail Stockyard as the railhead (99×72, 6-12) | Backwoods Lodge as the outlaws' hideout (144×176, 8-16) | Dustwater (188×140, 6-16): the showdown at the bank | Cutter McCrae |
| | **Victorian Gothic** | a small clock tower duel (new, from the gothic clock tower tiles; MAP_IDEAS "Clockwork"), only if a third is wanted | Underdrain: the sewers only, its wide tunnels kept and smaller ones added (214×90 today, 6-14) | the Manor: Hollowmere + Ravenscroft merged (124×128, 6-14) | Count Bonesworth in the great hall |
| **The Wars** | **The Wars** (one map a war, in time order: longer by the owner's decision) | a Civil War style map (new) → Rorke's Drift 1879 (new, owner's blueprint) | Omaha Beach: Iron Coast + Shingle Point merged (380×320 today, 16-64) → Hamburger Hill (new) | the burning oil fields 1991 (new) → a future battlefield (new, the boss) | Dog Tag Doyle (audit: "keeps marching back"; he has a look in four of the wars) |
| **Home front and city** | **Suburbia** (1950s to 80s) | the Cul-de-sac: Atomic Court + Maple Court merged (112×144, 8-16) | Grand Marquee as the town's picture house (112×112, 8-16) | Neon Galleria (144×115, 6-16): the fountain court | to name (Teddy, the audit's pick, is in the Toys row now) |
| | **Urban Breakdown** (the city today) | Crossroads (89×89, 8-16) | Riot Junction (216×216, 16-32) | Mercy Ward (80×48, 2-12): the city of the dead | to name; the four zombies of 2026-11-26 are its enemy side |
| | **Lockdown** (secure sites today) | Runway Nine (216×184, 8-20) | Midnight Keel (240×280, 12-24) | Cormorant Isle (116×124, 8-20): the control booth | to name (Customs Agent Zhao was removed; Azure Sentinel stands in) |
| **Iron and ice** | **The Machines** | Undergate Transit (168×120, 6-14) | Cinder Foundry (114×102, 6-12) | Iron Maw (408×408, 16-64): on the excavator | Fuse Hollister, gone over to the Machines |
| | **Frozen** | Frostbite Station = Whiteout Station (120×98, 8-16) | | Frost Basin (300×300, 4-16): longships in the ice | Frostmane |
| **Tomorrow** | **Neon Tomorrow** (future city) | Express Lobby (72×48, 8-16) | Sushi Belt Sumo as a Disc Arena stage (122×78, 4-8) | the City: Neon Spire + Serene City merged, with the cryo vault | Inquisitor Vesk Tockley (parked boss; joins the crew as its 14th when the story completes) |
| | **Beyond the Stars** (space) | Halcyon Station (64×72, 4-12) | Twin Spires (4-14), in Fernwood Moon's place | the Void decks: Grid Rings + Void Yard merged | The Unhour (parked boss) |
| **Outside time** | **The Playhouse** (toys) | Pantry Raid redone: the kitchen and the living room at Christmas (100×68 today) | Fort Meadow as the backyard, Fort Wars with toy blocks (124×140, 4-12) | (new, later, only if wanted) | to name, from the Toys row |
| **The end** | **End of the Line** (finale) | | | new map | Emperor Kronax (parked boss) |

How it adds up: Jade Empire, Sunken Dynasty, Broken Crown, Lockdown and The Machines are the audit's clusters unchanged. The others changed with the owner's later decisions (the Wars sector, the merges, the film maps to Community, the Playhouse) and are filled here from existing maps first, as the owner asked (2026-11-25: "utilize some of what we have already built"; 2026-11-29: "its ok to distill what we have").

- **Urban Breakdown** is the GDD's modern-city sector, and the owner gave it characters on 2026-11-26 (Cleo Groovestone, Rad Rootley, Rourke, and "a city of the dead"), but the audit had no cluster for it. Three finished maps fit it as they are.
- **Rome is a full sector** (owner, 2026-12-12, answer 4c: "A full sector with two new maps"; the recommendation was a one-map sector): Flavius Rule is the boss arena and its first two maps are new. The GDD's catalog has the row already ("Forum → Legion's Crossing → Grand Colosseum"); what the two maps are is for their briefs ◆. The Imperial kit is the richest we have (20 props, 15 tiles, 31 set pieces) and seven Roman characters are on the roster. The owner on Flavius Rule (2026-11-05): "I really like the emperor box… make sure that comes back."
- **Later, only if wanted**: The Age Before (prehistoric: Primeval Park is a film homage in Community for now, and the roster has no caveman or dinosaur look), After the End and The Unwritten (GDD catalog only: no maps, no kit).

### 1.2 The fault lines: which sectors meet

A convergence joins two sectors "linked by the timeline or story conflict" (owner, 2026-11-25), one new map each, the fault line splitting it. Story's row for a sector has one fourth tile, so each sector gets **one partner** (owner, 2026-12-12). The pairs below are chosen so each has a reason in the story and can be built from kits we already have.

| Pair | Why these two | The convergence map | Built from | From |
|---|---|---|---|---|
| Jade Empire × Sunken Dynasty | two pyramid builders, two sun cults (Aurelio the sun priest; the pharaoh's sun) | **Two Suns**: a stepped temple and a pyramid face each other across the fault | Jungle Ruins and Desert City packs, hypogeum and sunken arena set pieces, kit domes | audit |
| Broken Crown × Frozen | the Norse: Frostmane is a valkyrie, two Vikings are on the medieval roster, Frost Basin gets longships | the knights' harbour town meets a Viking fjord | Medieval, Snow and Harbor packs, courtyard gate and fort set pieces | audit |
| Last Frontier × The Machines | steam: the railroad is where the Machine Age reaches the frontier | the railhead against the machine foundry | Frontier Dust and Industrial packs, the steam train, loading dock and catwalk set pieces | audit |
| The Wars × Suburbia | the bomb: Atomic Court is a 1950s test town | the 1944 bunkers against the atomic test town | Military and Suburban packs, trench, casemate and bunker set pieces | audit |
| Lockdown × Neon Tomorrow | Vesk: his prison today and his cryo vault in 2032 | **The Cold Cells** (in the data; Glasswork Office stands in) | Urban and Neon packs, Cormorant Isle's cells, server vault and power core set pieces | audit, data |
| Urban Breakdown × The Playhouse | scale: the toys get loose in the city | a street where one half is toy-sized ("Neighborhood Watch" in the GDD) | city and suburban tiles, household props scaled up | GDD |
| Victorian Gothic × Beyond the Stars | the rift: The Unhour is "a thing from the rift between times", and gothic horror is where it belongs | the manor's observatory, half of it adrift in the void | Gothic Estate and Orbital packs, low-gravity zones | new |
| (Iron Republic × Age Before ◆: Rome is a full sector now and has no partner; this pair needs a prehistoric sector, which does not exist) | the arena and its beasts | "Jurassic Games" in the GDD: beasts up the cage lifts | Imperial kit's hypogeum, cage block and lift riser | GDD |

Pairs from the audit not used above, kept as alternates: Victorian Gothic × Medieval (the manor over a ruined keep), Future City × Space (a neon city under a space elevator), Desert Kingdoms × Space (a pyramid as a landing pad), and the Crusades pair Broken Crown × Sunken Dynasty (Emir Tariq Falconsword is already on the Broken Crown's roster).

**The fault line is one MapMaker piece** every convergence uses (the ground theme, sky and light change across a seam with a steady glowing crack; no crackle or flashing: it needs a moment in the flicker check). It does not exist yet; it is the one thing wave 1 needs that the palette lacks. The finale is where every fault meets.

Threads that already run through the roster and tie the sectors together without new work: **Doyle** the skeleton soldier has a look in the Civil War, WW2, Vietnam and 1979; **Ziggy** the chimp has ten era looks, one a sector, each earned by a challenge; the **Machines** have a robot in several eras (Mummy Bot, Disco T-350, Lifeguard T-350); **Fuse Hollister** left the crew for the Machines and **Blix Orrin** for Outer Space.

### 1.3 What each sector shows off

The story maps are "the showcase" of what the game brings (owner, 2026-11-30), and "each map in a sector has its own mode and size" (2026-11-25). Spread over the sectors so no two show the same thing. The pieces named are on those maps today, unless marked ◆.

| Sector | Modes it leads with | Pieces it shows |
|---|---|---|
| Jade Empire | TDM, CTF | ziplines, vine ladders, waterfalls, a wave on the boss map |
| Sunken Dynasty | King of the Hill on the pyramid, CTF | water (the flooded city), domes, jump pads |
| Iron Republic | TDM and King of the Hill in the arena | the tunnels under the sand, the gates, the emperor box |
| Broken Crown | CTF across the mesas, a duel | the medieval weapon set, ladders and ziplines, siege props |
| Last Frontier | King of the Hill and CTF in town, Bomb at the railhead ◆ | the train, saloon doors, breakables |
| Victorian Gothic | Deathmatch, King of the Hill | traps, secret passages, falling floors, levers (map logic) |
| The Wars | Breakthrough, big battles with waves ◆ | trenches, casemates, landing craft, the last stand ◆ |
| Suburbia | TDM, Zombies at the picture house and the mall | breakable things (56 on Maple Court, 59 in the Galleria), doors and buttons |
| Urban Breakdown | Bomb, Zombies and Co-op | a big street fight, the hospital at night |
| Lockdown | Hostage and Bomb on all three | the airliner, the ship, prison doors |
| The Machines | TDM, Forts on Iron Maw | lava, jump pads, movers, a 16-64 battle |
| Frozen | TDM with vehicles | sleds, long sight lines, the drop plane |
| Neon Tomorrow | King of the Hill, Disc Arena | elevators, moving belts, the sci-fi weapon set |
| Beyond the Stars | TDM, Disc Arena on the decks | low gravity (Halcyon Station), jump pads, the void |
| The Playhouse | CTF at toy scale, Fort Wars | portals (the mouse holes), green toy soldiers as waves ◆ |

## 2. Ready or not

### 2.1 What the rework waits for

The plan says the rework "starts after MapMaker 2a-2d and split screen" (owner, 2026-12-07). The states below are QUEUE's on 2026-12-12.

| What | State | What it holds back |
|---|---|---|
| MapMaker 2a-2d | landed 2026-12-07/11 | nothing now |
| The building feel (owner, 2026-12-11: "we are so close, just need to optimize and smooth out the user experience") | the house walkthrough ran on 2026-12-12 and found four bigger bugs (a Room over an upper level leaves the stair's side open; a play test starts a deathmatch with bots; the Building card hides the roof behind jargon; checks name things by internal id) and a list of small ones. To land: `wip/mapmaker-walkthrough`, `wip/mapmaker-below-ground`, `wip/mapmaker-stairs` (porch steps and roof access still to do), `wip/fix-stair-landing-walls` | every building made with the Build tool, so every reworked map |
| Core-feel pass | the review and both speed cuts landed 2026-12-12; movement and guns each went red in a train that day and are back with their branch; bots come after `wip/bot-notice`; gun tuning after | a map's lanes and cover are tuned to gun ranges and movement speeds, and its bot numbers to the bots: no map's fights should be finalised before these land |
| Split screen | steps 0 and 1 landed 2026-12-11; step 2 (two on a screen) landed in slices up to `wip/split-screen-2l` on 2026-12-12 (train dcf07cf2), and QUEUE's plan line still reads "step 2 in flight": lane B says when it is whole; step 3 waits for the owner's `?views=4` run on the Mac; step 4 (online) after | the plan's gate. ★ Let wave 1 start once split screen for two is in (question 8) |
| Catch-up first (owner, 2026-11-30) | QUEUE's Ready to land list still holds finished branches; the lead says when the backlog is clear | any new build work; planning and measuring are fine |
| Campaign phase 2 | not built: the expedition picker, local allies by look, enemy rosters, waves, boss rules; then challenges, the discovery notice, briefings; the unlock-by-play rules and character locks | a boss map can't be judged without boss rules and waves; a story map's match data |
| The mode review | queued for lane B after `wip/bot-fixes-3` lands | the "before" numbers a rework is measured against (match length, comebacks, spawn kills, objective play) |
| The Map Manager | queued (owner, 2026-11-30) | nothing: section 5 is the tracker until it exists, then the notes move there |
| MapMaker 3 Styles (Dress), G Gameplay, 4 Building blocks | waiting behind the core-feel pass | wave 3: prop groups, room fit-outs and linked copies are what interiors need (houses, the manor, the future city, St. Jasper's shells apart from interiors) |
| MapMaker 5 Terrain (Ground) | after phase 4 | wave 4: brushes, ramps, rivers and lakes for the canyon and terrain maps |
| MapMaker on St. Jasper's | out of memory on that map (fixes 2-5 open); Back to map redraws the whole map; the owner's 15-minute memory check not done | St. Jasper's from parts |
| The fault line piece | not built | every convergence map |
| Smaller engine pieces | slippery ice; prop scale above 4× (true toy scale); a race-car vehicle class; Horde is hidden until it is fleshed out | Frozen's ice, the Playhouse, Apex Ring, big zombie waves |
| Content in the making | `wip/british-soldier` (claim only); the owner's highway parts, helicopter and wreck | Rorke's Drift, The Overpass, Hamburger Hill and the oil fields |

### 2.2 Waiting on the owner

1. ~~The answers in section 9~~ given 2026-12-12. Opened by them: what Rome's two new maps are, Rome's partner, which map is the base of the Omaha merge, and the fast track's steps 1 to 4 (2.4).
2. Names: the sectors (all provisional), the bosses still to name (Lockdown, Suburbia, Urban Breakdown, the Playhouse), Tetl in the Sun Warrior's place, the Inquisitor's good-guy name and bio.
3. The starting ~25 characters (owner, 2026-11-29: "the owner will name them"; the lead drafts the list and the unlock list).
4. Rorke's Drift: the blueprint's follow-ups (about 40 × 32 cells, every building, wall heights and openings, the objectives in order, river crossings, ridge heights, whether the hospital roof is walkable).
5. Map notes nobody has asked about yet: **Underdrain** (2026-11-04: "not what I thought it would be. layout strange": what was expected?); Sunken Kingdom's three (a real dome, 8 m tiers, flags 190 m apart); Iron Maw's excavator deck as a hill; Sandgate's walk-in dome drums; Dustwater's expansion (train type, rideable, size, name); Capitol Mall ("it feels strange", and its unmerged rework batch 3).
6. Tests and recordings already asked for: St. Jasper's after each speed landing, `?views=4` on the Mac, the 15-minute MapMaker memory check, the playtest checklist.
7. Models the owner is making: The Overpass's highway parts, the helicopter and its wreck; the Shingle Point landing craft's community link.
8. Per map, at the very end: the owner's vetting and Publish (2026-11-16: no map is official before that).

### 2.3 What can start now, without touching a map

- ~~This page's answers~~ given 2026-12-12: **groundwork may start** (answer 8a).
- **A report card for every map** from tools we have: the quality gates (run today, all green), the navigation audit's pictures (`pnpm nav-audit --pictures`), spawn exposure and sight lines by range band (MapMaker's Fights view, `shared/editor/spawnExposure.ts`), bot reach by level (the measure that found 75 % of St. Jasper's roofs unreachable), then the mode review's bot matches. One table, run again after each rework for before and after.
- **Briefs for wave 1** in docs/map-briefs/, to the blueprint guide (docs/MAP_BLUEPRINT_GUIDE.md): the pilot first, each signed off by the owner before its map is opened.
- **The fault line piece's design** (it needs a map format number, claimed in HANDOFF first) and the list of in-house palette pieces wave 1 needs (section 6).
- Once the lead calls the backlog clear: campaign phase 2, which is code and changes no map.

### 2.4 Fast-tracking MapMaker 3, G, 4 and 5 ◆

Asked by the owner on 2026-12-12 ("how do we fast track the mapmaker work 3, g, 4, 5, and terrain?"; 5 is the terrain phase). A proposal: the order in QUEUE's plan stays the owner's until they move it. Today the four phases are queued one after the other on lane A, behind the building feel, and "MapMaker 3 onward waits" for the core-feel pass (owner, 2026-12-07). Five ways to shorten that, cheapest first. The first four cost no extra usage.

**Decided (owner, 2026-12-12): "run terrain as a second track".** Step 5 is the owner's; steps 1 to 4 are still proposals. The track's spec is **docs/MAPMAKER_TERRAIN.md**: what the terrain tools do today, six slices (brushes, ramps and plateaus, auto-paint rules, lakes, rivers, the Ground workspace), the files claimed, seven questions.

1. **Lift the wait.** The rule dates from when lane A had the core-feel pass too; it has been lane B's since 2026-12-11. Lane A could start phase 3 onward the day the building-feel branches land.
2. **One design batch, one set of answers.** Each phase so far stopped for a spec, a mock and the owner's answers. Write the four specs together (docs only, it can start now), with one list of questions. Much is written already: prop groups and room fit-outs have their briefs (QUEUE Features), linked copies their split (docs/STRUCTURE_DESIGNER.md), terrain its list (docs/EXPERIENCE_REVIEW.md section 8).
3. **Tools first, tidying once.** Each phase is two things: new tools, and moving today's panels into the Dress, Gameplay and Ground workspaces. The tools live in their own files (`terrainTools` and `envBrush`; `stylePacks` and the paint files; `structures` and `setPieceEdit`). The moves touch the same shell files every time (`editorApp`, the palette, `topBar`, the Map card, the MapMaker e2e flows). No map waits for a move, and G is nearly all moves. Land the tools as each is ready, in today's tabs, and do the three workspace moves as one landing at the end.
4. **Order by what the maps need**, not by number:
   - a) Prop groups, then room fit-outs: wave 3's interiors and St. Jasper's shells wait for them, and neither needs the style system.
   - b) Terrain's core: flatten without the lip, ramps, the storey plateau, auto-paint rules, rivers and lakes. The first sectors are outdoor maps, and Vinefall Sanctum, Qasr Medina and Market Town are flat today.
   - c) Styles: the one style system and Change style.
   - d) Linked copies with overrides, repeat rules and per-copy styles (they build on c).
   - e) The workspaces landing, with G in it.
   - Off the path, later: terraces, erosion, noise, the slope clamp, the text size setting, the Trim pass, and retiring the Tiles tab (it waits for every tile to have a parts preset or convert, and need not hold phase 4).
5. **A second track for terrain.** Terrain shares almost no files with the building work, so it can run beside lane A's building blocks on another lane, with its claims in HANDOFF. This is the only step that costs more usage a week.

For scale: 2a to 2d (S-M, M-L, S-M, M) landed in five days on one lane (2026-12-07 to 12-11). The four phases left are about that size (M-L, M, M, M-L), so about a week in the queue's order once they start. A rough guess, not a promise: with steps 3 and 4 the tools the maps need are in after about half of that on the same lane, and step 5 takes terrain off that path altogether.

Not sped up by any of this: MapMaker's memory on St. Jasper's (its own fixes) and the final tuning of fights (the core-feel pass).

## 3. The bar: what "reworked" means

A story map is "the very best map we can come up with from the tools already established" (owner, 2026-11-30). Done means all of these:

1. **Made in MapMaker only.** No map script, no hand edit, no code for one map; a piece the map needs joins the palette for everyone (CLAUDE.md, Maps).
2. **On the grid** (docs/DIRECTION.md): buildings are Build-tool buildings or structures on 4 m bays and storeys; old tiles converted as they are touched; hand-placed blocks left only where they are cover or scenery, not walls.
3. **Fights that read**: lanes of known length in range bands, cover at known heights, at least two routes between any two fights, a way up and down every level that bots use too; spawns out of sight of the enemy's (the Fights view clean).
4. **Its modes play**: its story match, and Deathmatch, TDM and CTF where its size suits them (the bread and butter: owner, 2026-11-30), with the mode review's numbers in range.
5. **It shows something**: the pieces named for its sector in 1.3 are on it and matter in the fight.
6. **Today's look**: ground painting, generated plants and rocks, lights, a sky, a time of day and an ambience bed; calm under Reduce flashing; pictures top-down, from inside and at every level of detail, looked at before it is called done (owner, 2026-11-18).
7. **Inside its budgets** (docs/MAP_BUDGETS.md) on the perf flows, tablets included; nothing tuned per map that the engine should do for every map (owner, 2026-12-07).
8. **Story data set**: its mode, team sizes, allies, enemies, waves, the boss's spot, its challenges and its unlock (`content/campaign.json`).
9. **Original**: a game homage has its own layout and landmarks and loses its "Inspired by" line (owner, 2026-11-23 and 2026-11-25).
10. **The owner has vetted it and Published it.**

Maps outside the story are held to 1-4, 6, 7, 9 and 10.

## 4. The order: waves

Maps follow the campaign: a map is reworked when its sector is built, and the maps outside the story are decided after (owner, 2026-11-25). The waves (owner, 2026-12-12) put the sectors in the order the tools and content become ready, cheapest and most complete first, so the best maps come out of what we have at each point.

| Wave | What | Why here | Needs |
|---|---|---|---|
| **0** | Groundwork (2.3): answers, report cards, briefs, the fault line's design | changes no map | nothing |
| **1** | **The pilot: Cradle of Idols**, then the rest of **The Jade Empire**, **The Sunken Dynasty**, and their convergence **Two Suns** | the strongest kits we have (32 jungle tiles and 42 props; 29 desert tiles and 35 props; kit domes), open-air maps with few interiors, bosses and allies already on the roster, six maps that exist; it proves the whole loop (two sectors repaired, a convergence found) | the gate in 2.1; campaign phase 2 for the two boss maps; the fault line piece |
| **2** | **The Broken Crown**, **Lockdown**, **Beyond the Stars** | one medieval, one modern, one future: with wave 1 every era has a sector and the GDD's first slice exists; mostly polish and small maps | Lockdown's boss named |
| **3** | **Neon Tomorrow** with **The Cold Cells**, **Suburbia**, **Victorian Gothic**, **Urban Breakdown**; **St. Jasper's from parts** as its own track, one building a landing | interiors: houses, a mall, a manor, a city of rooms | MapMaker 3 and 4 (styles, prop groups, room fit-outs, linked copies); for St. Jasper's the memory fixes |
| **4** | **The Last Frontier**, **The Machines**, **Frozen**, and their two convergences | terrain: a town in the desert, an open-pit mine, ice and vehicles | MapMaker 5 (terrain); slippery ice if wanted |
| **5** | **The Wars** (in play order a Civil War style map is first and Rorke's Drift second; to build, the Omaha merge goes first, on Iron Coast as the base, then Rorke's Drift: owner, 2026-12-15), **The Playhouse**, **The Iron Republic** (two new maps), the last convergences, the finale; The Overpass | the sectors that need new maps, models and set pieces | the British soldier, the downed helicopter set piece, toy-scale props, big-battle waves |
| **6** | The maps outside the story, one by one: the homage arenas' new layouts, Arcade, Battlegrounds, Community, the retire decisions | decided after every story map is set (owner, 2026-11-25) | the Map Manager helps |

Inside a wave: brief → owner's sign-off → build in MapMaker → report card and pictures before and after → the owner vets and Publishes. One map a landing; two maps of one wave may be in work at once when they share no tiles or set pieces (claims in HANDOFF).

**Why Cradle of Idols is the pilot**: it is the first map of the first sector in the data, so the first thing a new player sees in Story; it is small (72×96 m, 70 core tiles, 196 props) and plainly dated (no lights, no sky set, still a Counter-Strike Aztec layout); and a small map is the right size to find what the rebuilt MapMaker still lacks, as the house walkthrough did, before a large map depends on it. *(Done on 26 December 2026: the owner's own Cradle, made with MapMaker, is built in as revision 9. These are the old one's numbers.)*

## 5. Every live map (67)

"Built from" is what the file holds today: T classic tiles, P style-pack tiles, S set pieces, B hand-placed blocks. Work words are the audit's: **Polish** (it fits; look, props, story setup), **Refresh** (layout kept, today's kits), **Rework** (layout changes), **Reimagine** (a homage made original), **Merge**, **Rebuild**. The notes are for the map's brief; none is a fix to queue (owner, 2026-11-30).

### In the story

| Map (id) | Built from | Home | Work | Notes for its rework |
|---|---|---|---|---|
| Cradle of Idols (`jungle_steps`) | P46 S15 B32, 270 props, 8 lights, water, its own ground and hour | Jade Empire 1 · wave 1, the pilot | done, the owner's own map (revision 9, 26 December 2026) | a new layout, no longer Aztec's; 6 v 6; flags for Capture the Flag and Fort Wars; on High more to draw than our limit in places (COI01-DRAWS); five props of the old packs (rn_urn, rn_urn_broken, dg_coin_pile), for its next rework |
| Vinefall Sanctum (`vinefall_sanctum`) | P125 T4 S11 B8, 277 props, 15 lights, 5 waters, its own ground and hour | Jade Empire 2 | done, the owner's own map (revision 4, 26 December 2026) | 104×120 as before; plays the same modes; one prop hangs 0.58 m over the ground; 18 props of the old packs (pot, rn_urn, rn_urn_broken), for its next rework |
| Step Temple (`step_temple`) | P102 S3 B22, 167 props, 13 lights, its own ground and hour | Jade Empire 3 | done, the owner's own map (revision 7, 26 December 2026) | a new layout, no longer GoldenEye's; its card's picture comes from the map's own camera; Story plays 14 v 14 on a map made for 12 at most; one soldier has the plain body, no figure of its own |
| Qasr Medina | P57 T138, flat | Sunken Dynasty 1 | Polish only | owner, 2026-11-12: it stays as it is; stand-in props (stall, well, crane); the minaret and dome are landmarks, not climbable; speed never measured |
| Sunken Kingdom | T55 P67 (three packs), S2 | Sunken Dynasty 2 | Refresh | a real dome from the kit's dome pieces (the dome today is four round arcades); tiers 8 m, not 4; flags 190 m apart and bots never capture; never played by a person |
| Sunstone Crag | B544, no tiles, 8 jump pads, 10 mounts | Sunken Dynasty 3 | Polish | the boss at the summit; the pyramid is hand blocks |
| Flavius Rule (`sandfall_colosseum`) | T420 S69 | Iron Republic 3: the boss arena | Polish | octagon phase 5 left (stuck spots at the gate passage, the middle gallery has no way in); tunnels rebuilt with the tunnel kit; 22,240 collision boxes against 2,700-3,900 elsewhere; the emperor box stays |
| Market Town | P54 T141, flat, S1 | Broken Crown 1 | Polish | bots can't reach the belfry or the north-west lookout; spawn line of fire never tested; stand-in props (forge, hay cart, well, tent) |
| Eagle Spires | T9 B212, 36 jump pads, 4 ziplines, the drop plane | Broken Crown 2 | Refresh | old-world towers; the sci-fi dropships and pads go |
| Gallows Yard | T68 | Broken Crown 3 | Reimagine | Halo Hang 'Em High's layout, as a castle yard; a duel with the boss |
| Rail Stockyard | T95, 100 Kenney train props | Last Frontier 1 | Reimagine | Half-Life Stalkyard's layout, as a frontier railhead with the steam train; ideas to fold in: Low Bridge's trestle, Motherlode's ore carts |
| Backwoods Lodge (`backwoods`) | T60, 782 props | Last Frontier 2 | Reimagine | cs_militia's layout; its tiles already use the saloon look; the creek drain becomes a brick sewer with its refresh |
| Dustwater | P47 T11, 1 light, the train | Last Frontier 3 | Refresh, then the expansion | bigger town (hotel, church, bank, jail, livery), the mines, two trains tunnel to tunnel (owner, 2026-10-27; open: train type, rideable, size, name); ideas: Matchstick Hotel's shootable walls |
| Underdrain | B853 T15 | Victorian Gothic 2 | Rework | owner, 2026-12-12: "only in the sewers, not up on city streets, the props were odd. i liked the tunnels themselves, they were wide, but need more smaller ones. this could be good use of our in house tunnel system or the tile layout system in general". So: all below ground, the wide tunnels kept, smaller ones added, the props chosen again, rebuilt from the tunnel kit or tiles in place of 853 hand blocks. The audit's gaslit street is dropped. (2026-11-04: "not what I thought it would be. layout strange") |
| Hollowmere Manor + Ravenscroft Hall | T91, 17 traps · T24 P16 | Victorian Gothic 3 | Merge | one manor, both gimmicks kept: secret passages and falling floors, the trap levers (owner, 2026-11-29) |
| Iron Coast + Shingle Point | P52 T17 S24, 3 sectors · T11 S5, 502 props | The Wars: Omaha Beach | Merge | owner, 2026-12-12: "shingle point/omaha merged" (on 2026-11-05 Shingle Point was kept as its own map; its reference picture became Iron Coast). Iron Coast as the base (owner, 2026-12-15), Shingle Point's best pieces folded in: for the brief. Iron Coast's notes: the Sea Wall and its breach to place; B and C defence balance ("leave for now"); the cliff beside each route is sheer; a dark lip on the coast border; never played on the beach by people; the landing craft model to compare |
| Concrete Annex + Pump Tower | T78 · T68 | The Wars: the bunker | Merge | GoldenEye Complex's and Stack's layouts, as one concrete bunker (owner, 2026-11-29) |
| Sandgate | T66, no lights, 13 pickups | The Wars: the gold map | Reimagine | Counter-Strike Dust's layout; the owner's gold idea (2026-11-29: a village with hidden gold, our own story and layout) needs a close-quarters desert map: this one must change anyway |
| Atomic Court + Maple Court | T73 · T222 B179, 56 breakables | Suburbia 1 | Merge | Nuketown's layout made original; the houses want room fit-outs (MapMaker 4) |
| Grand Marquee | T230 B219 (v66) | Suburbia 2 | Polish | the 1930s picture palace still standing in the 1950s; plays Zombies |
| Neon Galleria | T240, 45 doors, 59 breakables (v66) | Suburbia 3 | Polish | the boss in the fountain court |
| Crossroads | T82 S2 | Urban Breakdown 1 | Polish | |
| Riot Junction | T590 S1 (v66) | Urban Breakdown 2 | Polish | |
| Mercy Ward | T51 B415, the hospital pack | Urban Breakdown 3 | Refresh | owner, 2026-11-17: "relatively bland": more to see and do, zombies on the roof |
| Runway Nine | T69 B244, the airliner | Lockdown 1 | Polish | the airliner sharper (split into parts), with its refresh |
| Midnight Keel (`iron_tide`) | T271 | Lockdown 2 | Reimagine | the Assault Ship's layout |
| Cormorant Isle (`ironhold_prison`) | T243 B442, 30 doors (v66) | Lockdown 3 | Polish | the boss in the control booth |
| Undergate Transit | T292 B403 | The Machines 1 | Reimagine | Half-Life's transit system |
| Cinder Foundry | T39 B190, lava (v66) | The Machines 2 | Polish (look only) | a tuned arena: layout left alone |
| Iron Maw | T35 B346 S4, experimental | The Machines 3 | Refresh | place the walkable excavator deck and a hill on it; the haul truck remade lower; one ladder is down only |
| Whiteout Station | P18 T20 S7, no lights | Frozen 1 | Rework | the brief says it was rebuilt from the Frostbite sheet (2026-11-05, follow-ups 11-09): check what is left; bots stall the sleds in the hangar; the tunnel waits for the owner's go; slippery ice isn't in the engine |
| Frost Basin | T35, 18 mounts, 12 jump pads | Frozen 3 | Reimagine | Tribes Katabatic's layout; longships in the ice |
| Express Lobby | B236, 6 elevators | Neon Tomorrow 1 | Refresh | hand blocks: rebuilt on the grid |
| Sushi Belt Sumo | B157, 18 jump pads, 8 movers | Neon Tomorrow 2 | Refresh | on the older-maps list; already uses the neon megacity look |
| Neon Spire + Serene City | T141 B456 · T178 B131 | Neon Tomorrow 3 | Merge | one future city with Vesk's cryo vault; Serene City (a film homage) comes back reimagined; the largest build among existing maps |
| Halcyon Station | T22 | Beyond the Stars 1 | Refresh | small and plain; idea: Meltdown Protocol's four timed stages |
| Twin Spires | T56 | Beyond the Stars 2 | Reimagine | Unreal Tournament Facing Worlds' layout; a tuned arena, but its layout changes anyway (owner's answer 3, 2026-11-25) |
| Grid Rings + Void Yard | B64 · B35 | Beyond the Stars 3 | Merge | neon decks adrift in the void, Disc Arena and Deathmatch (owner, 2026-11-29); Quake's Longest Yard made original |
| Pantry Raid | B330, 2 portals | The Playhouse 1 | Rebuild | owner, 2026-11-29: the kitchen grows into the living room at Christmas; bases on the fridge and high in the climbable tree; a mouse-hole network of portals; 32 enemies, the toys first then green toy soldiers; the microwave (`prop_316`) is too small |
| Fort Meadow | no tiles, 48 props | The Playhouse 2 | Refresh | Fort Wars' one map; on the older-maps list |

### Outside the story (decided one by one, wave 6)

| Map (id) | Built from | Section | Work | Notes |
|---|---|---|---|---|
| Rockfall Canyon + Coldwater Gulch (`canyon`, `coldwater_gulch`) | T22 · T30, 12 mounts each | Battlegrounds (owner, 2026-12-12) | Merge | owner, 2026-11-29: one map that "should still feel like the Halo map's layout", a long grassy canyon with vehicles; neither a red-rock nor a frozen sector suits that, so it sits outside the story. With the merge, set the two rocks `prop_197` and `prop_195` of Coldwater Gulch on the ground (3.5 and 3.4 m deep in the slope today: GULCH-ROCKS, docs/QUEUE.md) |
| Bunker Cross | T155 | Arenas | Reimagine | "rebuilt to the original's layout" (Half-Life Crossfire): the closest copy we have |
| Glasswork Office + Dockside Depot | T136 · T107 | Arenas | Merge | the office wins (owner, 2026-11-29); CS Office and cs_assault made original; the office stands in for The Cold Cells until that has its map |
| Razor Edge | T78 | Arenas | Reimagine | Quake II's The Edge |
| Silo Complex | T54 | Arenas | Reimagine | GoldenEye Complex, like Concrete Annex: one of the two is enough |
| Apex Ring | B1859, no tiles | Arcade | wait | needs a race-car vehicle class before it can be reworked |
| Diamond Park | B1204 | Arcade | Refresh | the most hand blocks after Apex Ring |
| Erosion | B182 | Arcade | keep | the crumbling floor works; its temple look suits a Jade Empire challenge. Seen in bot matches (12-23): 22 of 137 falls are a flight from one of its jump pads that ends in nothing; look at where the pads throw |
| Flatpack Depot | T240 B355 (v66) | Arcade | Polish | |
| Capitol Mall | T105 B582 | Battlegrounds | ask | a real place; owner, 2026-11-03: "it feels strange"; rework batch 3 was pushed, never merged |
| Norman Shores | T157, 956 props | Battlegrounds | Polish | a real place; bot snipers bunch up; stuck spots at 64 bots |
| St. Jasper's (`st_johns`) | S121 B523 | Battlegrounds, its own track (campus session since 2026-12-21) | from parts | the order now is `docs/map-briefs/st_johns/RESTORATION_PLAN.md`, section 3, and the live list is STATUS.md beside it (the gym and the cairn buildings are built); ways up for bots (75 % of the roofs have no route) come with the rebuild |
| The Spillway | T27, 2,239 props, experimental | Battlegrounds | Rework | TDM only; stuck spots on the long stair; the crest's east end hangs over the ground; the gatehouses (check the owner's last word) |
| Breakyard, Ironworks, Saltmarsh Harbor | small samples | Community | keep | MapMaker samples (owner's answer 4) |
| Fernwood Moon, Primeval Park | B697 · 702 props | Community, for now | later | film homages (owner's answer 5); Serene City returns through the merge above |
| Jade Sanctum | T60 | retired (owner, 2026-12-12) | | a second GoldenEye Temple homage beside Step Temple; taking it off the map list is a small landing of its own (`retired.ts`, the tests, the baselines), queued |

After the eight merges and the one retirement: 67 files become 58 maps.

## 6. What we have to build with, and the gaps

**On hand today**: 58 prop packs with 1,340 props, plus 202 in-house kit variants (31 of them domes); 407 tile definitions in 16 families; 120 set pieces in 15 themed packs; 45 plant and rock species; 12 skies, 6 weather presets; 15 vehicles, 2 turrets, 2 sentries; 230 playable characters and 3 parked bosses; 13 playable modes (Horde hidden); 6 weapon sets; map logic with 32 kinds of action.

**Strong enough to start**: jungle, desert and Egypt, medieval, Rome, gothic (65 set pieces), military for WW2, the frontier's props (154 + 14 + 21 train pieces).

**Gaps, in-house first** (owner, 2026-12-01), to confirm in each sector's brief:

| Sector | Missing from the palette |
|---|---|
| Every convergence | the fault line piece |
| Jade Empire | temple steps as a part (only the ziggurat tile), a jaguar or stone-mask statue |
| Sunken Dynasty | tents and a caravan camp |
| Broken Crown | siege-damaged walls, a church interior |
| Last Frontier | frontier set pieces (a town street, a mine-cart track), telegraph poles, a stagecoach; no western weapon set |
| Victorian Gothic | a gaslit cobbled street as a set piece, a carriage |
| The Wars | a cannon line and muskets (Civil War); a kraal and mealie-bag walls (Rorke's Drift); hedgerows; oil wells and the downed helicopter (Desert Storm); a Huey and paddies (Vietnam); anything for a future battlefield |
| Suburbia | 1950s cars, a jukebox and arcade cabinets, a cul-de-sac house as a structure |
| Lockdown | cell-block pieces, airport pieces (check-in, luggage belt, jet bridge), a ship's deck set |
| The Machines | boilers, a furnace and smokestack |
| Frozen | an ice cave and ice bridge; slippery ice in the engine; few characters beside Frostmane |
| Neon Tomorrow | only 6 neon and 5 city tiles; holo billboards; club and bar interiors |
| Beyond the Stars | alien ground themes, an asteroid backdrop |
| The Playhouse | toy props (blocks, crayons, a toy train), props scaled above 4×, a toybox |

## 7. Measured today

`pnpm quality-gates --maps` on main a8558060, 2026-12-12: **64 of 64 core maps pass every gate** (the 63 live core maps and the Training Range); the five experimental maps (Breakyard, Iron Maw, Ironworks, The Spillway, Practice Range) only report, and only Practice Range has a note (5 spawns for 8 players). The gates are the floor (it loads, bots can reach everything, the budgets hold, a 15-second bot match runs). They say nothing about how a map fights or looks: that is the report card of 2.3 and the mode review.

From the 67 map files: 43 are still on format v50, 14 on v57-v59 and 10 on v66; 14 place set pieces; 38 have terrain, 25 of them with generated plants; 12 have no lights at all; 10 have no tiles and 15 hold more than 300 hand-placed blocks; none has a Build-tool building.

## 8. Stale lines found (for the lead to tidy)

- QUEUE Maps, "Sandsweep plays weak as a battle map": Sandsweep Circuit is retired (`retired.ts`).
- QUEUE Maps, "No Man's Field (still Kenney kits)": MAP_IDEAS says the map was built and then deleted on 2026-11-09; check.
- St. Jasper's: settled 2026-12-22. The campus session's STATUS.md and RESTORATION_PLAN.md (docs/map-briefs/st_johns/) hold the current state and order.
- QUEUE Maps, Iron Maw: one line says the old excavator isn't aliased to the walkable one, another that the alias exists.
- QUEUE Maps, "Shingle Point layout from the owner's reference picture": that picture was built as Iron Coast (owner, 2026-11-07: "Yes follow the image, call it Iron Coast"); check what is left for Shingle Point itself.
- QUEUE Maps, "Whiteout Station → Frostbite Station rebuild": the brief says it was rebuilt from MAP 03 already; check what is left.
- The Spillway's gatehouses: QUEUE has "two gatehouses" (2026-11-17), the map's QA report has "no gatehouses"; check which is the later word.
- STAGED_IDEAS and a QUEUE line plan work on Blackout, which is retired.
- docs/map-briefs/README.md is out of date (Whiteout, Vinefall's zipline; The Spillway, Iron Coast and Flavius Rule are missing).
- `content/campaign.json`: Lockdown's allies are Wars characters (paratrooper, Vietnam soldier, German para): placeholders to replace when the sector is built.

## 9. The owner's answers (2026-12-12; ★ = what was recommended)

**Answered by the owner on 2026-12-12**, as written: "1a · 2a · 3a · 4c · 5a (rorkes drift is 2nd after a civil war style map, shingle point/omaha merged) · 6a · 7a · 8a · 9a · 10a · 11: only in the sewers, not up on city streets, the props were odd. i liked the tunnels themselves, they were wide, but need more smaller ones. this could. be good use of our in house tunnel system or the tile layout system in general". So every ★ below is taken except question 4, where the answer is c (Rome as a full sector with two new maps), and question 5's two notes. The sections above are updated to match; the questions are kept as they were asked.

**Opened by the answers** (none holds wave 0 or wave 1):
- Rome's two new maps: what they are (the GDD's row is "Forum → Legion's Crossing → Grand Colosseum"); and Rome's partner, since none of the seven pairs includes it.
- The Omaha merge: Iron Coast as the base, Shingle Point's best pieces folded in ◆.
- The Wars' build order: **decided (owner, 2026-12-15: "yes, Omaha merge first on Iron Coast, then Rorke's Drift")**. Built first: Omaha Beach, the merge of Iron Coast and Shingle Point on Iron Coast as the base (Shingle Point's best pieces folded in), then Rorke's Drift from the owner's blueprint. The play order stays a Civil War style map, Rorke's Drift, Omaha. Next for it: the Omaha brief (docs/map-briefs/), after the terrain queue; no map is edited before the brief.
- Jade Sanctum comes off the map list in a small landing of its own (QUEUE, Maps).

1. **The roster in 1.1**, with the slots filled from existing maps (Backwoods Lodge in the Last Frontier, Grand Marquee in Suburbia, Sushi Belt Sumo in Neon Tomorrow, Twin Spires in Beyond the Stars, Fort Meadow in the Playhouse).
   a) ★ As proposed.  b) As proposed, except the ones you name.  c) Keep the audit's clusters and leave the freed slots empty.
2. **The modern sectors.**
   a) ★ Three: Suburbia, Urban Breakdown, Lockdown (nine finished maps, mostly polish).  b) Two: Suburbia folded into Urban Breakdown.  c) Lockdown only, as the audit had it.
3. **The merged canyon** (Coldwater Gulch + Rockfall Canyon, still the long grassy canyon).
   a) ★ Outside the story, in Battlegrounds.  b) The Last Frontier's second map.  c) Frozen's second map.
4. **Rome.**
   a) ★ A one-map sector now: Flavius Rule as the boss arena.  b) Flavius Rule stays in Arenas.  c) A full sector with two new maps.
5. **The Wars.**
   a) ★ One sector of six in time order as decided; Omaha (Iron Coast) first, then Rorke's Drift; Shingle Point a side map; Sandgate reworked into the gold map.  b) Two rows of three (1861-1879 and 1944-1991), the future battlefield their convergence.  c) Other.
6. **The pairs in 1.2.**
   a) ★ As proposed: one partner a sector, seven convergences.  b) As proposed, except the pairs you name.  c) Only the first three for 1.0 (Two Suns, The Cold Cells, the Norse pair).
7. **The order.**
   a) ★ The waves of section 4: the pilot Cradle of Idols, then the Jade Empire, the Sunken Dynasty and Two Suns.  b) The data's slice first: the Jade Empire, Lockdown, Neon Tomorrow and The Cold Cells.  c) Other.
8. **When building starts.**
   a) ★ Groundwork now. Wave 1 once split screen for two, the walkthrough's bugs and core-feel's guns, movement and bots have landed; split screen's steps 3 and 4 and MapMaker 3-5 don't hold waves 1 and 2.  b) After all of split screen.  c) After MapMaker is done (3, G, 4, 5).
9. **Bosses still to name** (Lockdown, Suburbia, Urban Breakdown, the Playhouse; Tetl in the Sun Warrior's place).
   a) ★ The lead proposes them from the roster in each sector's brief.  b) You name them now.
10. **Jade Sanctum.**
    a) ★ Retire it.  b) Keep it as an Arena and rework its layout.
11. **Underdrain**: what did you expect it to be? (No recommendation: the audit's idea is a gaslit street over the sewer.)
