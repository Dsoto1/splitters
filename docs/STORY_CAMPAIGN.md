# Story campaign: the owner's notes

Owner's notes, 2026-11-24. A direction to build toward, not yet a plan: the owner is writing the story, and the maps get "mapped out" against it (current maps and future ones).

## What the story maps are for (owner, 2026-11-30)

The story maps are **the showcase** of what the game brings the player: its modes, characters, themes, vehicles, weapons, power-ups and abilities, jump pads and every other piece. Each is built to be the very best map we can come up with **from the tools already established**: MapMaker's sets, themes and tiles, set pieces, props, characters, vehicles, weapons, power-ups and map pieces, all from the palette, so a player sees the same pieces they have and can build maps like them. Custom models and set pieces are fine when a map needs them; they join MapMaker's palette for everyone (no one-off code for a map, no map files edited by hand).

## The shape

- **A storyline across time periods and themes.** About **3 maps per period or theme** (for example Aztec / Mesoamerican, ancient Egypt, medieval, modern, future, space).
- **Map challenges unlock the next map** in the story or timeline. Each map has its own challenges.
- **Bosses.** Each period's thematic characters are harder to kill, and some are bosses. Example: the Aztec maps lead to a boss fight with the sun characters (Aurelio, the Sun Warrior).
- **Start:** 5 maps unlocked, and only the Chrono Crew.

## The Chrono Crew is the player's team

- The player uses the Chrono Crew through the whole storyline.
- Today there are **13**, with a 14th place kept (owner, 2026-11-25): **Clio Everwhen** and **Sarge Tobias Crane**, the team's #1 and #2 (first in Character Select's Chrono Crew section), then Dex Calloway, Doc Seraphine Vale, Flicker, Gears Okafor, Juno Hartwell (the pilot), Lyra Vantis, Mags Petrov, Nova Kade, **Rocco Tickwell** (the K9: "the K9 is new chrono member"), Vesper Quill and Wren Halloway. Fuse Hollister left the crew for Machines, and Blix Orrin (the alien recruit) for Outer Space. **The 14th place is the Inquisitor's**: Character Select shows it as an **Unknown** tile until the story unlocks him (a data hook, `COLLECTION_RESERVED_PLACES` in looks.ts; the unlock comes with the campaign's rules).
- **Team management:** the player swaps team members out for characters they've unlocked.

## Bosses (owner, 2026-11-25)

The story's bosses, from the owner's Drive uploads of 2026-11-25 ("boss chrono tyrant", "boss void rift entity", "boss temporal inquisitor"). **Names are provisional** (the lead's; the owner names them for the story). Built into the game like any character (manifest, model, hit shape, grips), but **out of play for now**: each is an NPC-only manifest (`use: "npc"`, `tier: "experimental"`) that no NPC role names, so none is on Character Select, a bot's, a random or a Roulette pick, and a saved id falls back to the default look. To bring one into a fight, an NPC role or a boss rule names its look (docs/CHARACTERS.md, "Bosses, parked").

| Boss (provisional) | Look id | Model | Size | Ideas from the model |
|---|---|---|---|---|
| Emperor Kronax | `core.bosstyrant` | boss chrono tyrant rigged | large | the Chrono Tyrant: the crew's arch-enemy, the end of the line |
| The Unhour | `core.bossvoid` | boss void rift entity rigged | large | a thing from the rift between times; bleeds spirit |
| Inquisitor Vesk Tockley | `core.bossinquisitor` | boss temporal inquisitor 15k | standard | the time police: hunts unlicensed travellers, a mid-story boss |

**The crew's 14th (owner, 2026-11-25: "Maybe their 14th is unlocked. We have a boss that is humanish, maybe the story completes and he joins the crew as a good guy").** Owner's answer (2026-11-25, with the K9): Blix Orrin leaves for Outer Space, so the crew is 13 and the Inquisitor is its 14th. The humanish boss, Inquisitor Vesk Tockley (`core.bossinquisitor`, standard size), turns good when the story completes and joins the crew as its 14th, unlocked by finishing the campaign. Until the campaign's unlocks exist he stays NPC-only as above; the unlock then gives him a roster place in the Chrono Crew section, with a good-guy name and bio from the owner.

## Characters by sector (owner, 2026-11-25)

Until the campaign's sector data exists, the sectors' own characters are listed here (the campaign framework moves them
into its data):
- **Mesoamerica:** Balam Nightclaw, Talon Skycrest and Aurelio Dawnmantle (the boss encounter; owner 2026-11-25; the
  Sun Warrior, a community model, was removed 2026-11-26 and Tetl Stonewarden takes his place there: an owner question), and **Tetl Stonewarden** (`core.basaltguardian`, the Basalt Guardian: "Basalt guardian is for
  mesoamerica"), large, bleeds stone: a sector ally, an unlock or a guard on the boss map.
- **Wars:** Civil War: Capt. Elias Harrowgate (`core.unionofficer`) and Col. Josiah Beaumont (`core.rebelcommander`);
  Vietnam: Pfc. Danny Okerlund (`core.vietnamsoldier`) and Lien Vo (`core.vcscout`) (2026-11-25); WW2: WWII Infantry and
  the Army soldiers already on the roster.
  **2026-11-26 (owner's batch):** WW2 adds Gefr. Otto Brandt (`core.germanpara`, the German paratrooper) and Sgt. Mickey
  Callahan (`core.paratrooper`); Desert Storm Pvt. Hank Dowling (`core.usgrunt`, desert camouflage).
- **Medieval / Crusades (The Broken Crown), 2026-11-26:** Ser Godric Vale (`core.templar`), Kaiser Ironhelm
  (`core.gothickaiser`), Ser Aldous Lionmane (`core.lionheart`) and Emir Tariq Falconsword (`core.emir`).
- **Founders and famous minds (Legends), 2026-11-26; Historical since 2026-11-27, by their real names since 2026-11-28:**
  Benjamin Franklin (`core.franklin`), George Washington (`core.washington`), Theodore Roosevelt (`core.roosevelt`) and
  Albert Einstein (`core.einstein`), with Abraham Lincoln (`core.abe`).
- **The Sunken Dynasty, 2026-11-26:** Nebka the Unwrapped (`core.ankhmummy`).
- **Urban Breakdown, 2026-11-26:** Cleo Groovestone (`core.afropi`), Rad Rootley (`core.radishman`) and Rourke; and a
  city of the dead: Marla Quarterly (`core.officeworker`), Dez Kickley (`core.hoodieguy`), Linda Refundsworth
  (`core.karen`) and Hiro Overtime (`core.salaryman`), four zombies (Horrors & Creatures).
- **The Playhouse, 2026-11-26:** its local allies come from Character Select's Toys row (docs/CHARACTERS.md): Cpl.
  Tinwhistle, Pvt. Pete Plastic, Teddy, Tik Winderly, Bricksby, Clangers, Jolly Springjack and Patchwork Polly.
- **The chimp, Ziggy Bananas (`core.chimp`), 2026-11-26:** ten variant looks, one per era, each unlocked by a challenge
  in its sector once the unlock rules exist (docs/CHARACTERS.md, "Variants").

## Unlocking characters (ideas, any or all)

- By playing different maps.
- A weapon or gadget that "catches" characters.
- A number of kills of a character earns that character.

## Map pass and clusters (owner, 2026-11-25)

The owner's direction, condensed: "we have a considerable amount of maps and i would like to utilize some of what we have already built to plug into our story line. others can be relegated to community maps or another named section."
- **The big map pass builds the story.** The pass that goes over every map once the features are in (docs/QUEUE.md, Maps) is also the one that builds out the storyline, based on the maps.
- **Clusters of 3 by theme.** The final map of each 3 is the boss or challenge map (for example Mesoamerica ending with the Jaguar King, with buffs or power-ups).
- **Convergence maps**, all new, unlock when two sections linked by the timeline or story conflict. Each combines the two themes, with a convergence line that clearly splits one half of the map and shows the fracture ("like a celestial fault line of time and space").
- **Audit first**, so this is coordinated without extra work where it isn't needed: docs/STORY_MAP_AUDIT.md (every live map, 12 proposed clusters, the maps outside the story, convergence candidates, and the owner's questions).

## How it fits what exists

- Maps are already one file each, built in MapMaker. Story maps stay ordinary maps, and the campaign is data around them (order, challenges, unlocks).
- Map-by-map rework (docs/QUEUE.md, Maps): the game-inspired maps get reimagined to be funny and distinct, and fitted to this story.
- Character tiers and collections (docs/CHARACTERS.md): unlocks would sit on top of them.

## Owner's answers (2026-11-24)

1. **Both:** solo against bots, and co-op with friends.
2. **Saved on the device and on the profile.** The device keeps a copy, so play works signed out and offline. Signed in, the hub keeps it on the player's profile, next to their career stats (packages/server/src/profiles.ts, already per Cognito account on the hub box). On sign-in the two merge: unlocks are a union, and progress takes the furthest. It's a few KB per player on the existing box: no new AWS service or cost. The client reports its own progress; that's fine for a campaign (no rankings depend on it).
3. **Locked everywhere:** until a player unlocks a character, they can't pick it in any mode (campaign, Quick Play, Match Setup, online). Bots can still use it, so players meet the characters they're working toward. New players start with the Chrono Crew. No existing players to carry over (owner, 2026-11-24: "we have no userbase"): the locks apply to everyone from the day they ship.
4. **Bosses: keep it simple.** Better bot intelligence (the top skill and more), better stats (more HP, extra damage), and some bosses favour certain weapons or power-ups. The existing bot skill and character stats carry most of it.

### Owner's answers on the map audit (2026-11-25; docs/STORY_MAP_AUDIT.md)
1. How much story at the start: **waiting**: the owner will share a .md to take inspiration from first.
2. Mesoamerica's boss fight: **Balam Nightclaw, Talon Skycrest, the Sun Warrior and Aurelio** (all four in the boss encounter).
3. The 10 homage arenas outside the story: **rework their layouts** (as decided 2026-11-23), not only a new look.
4. Maps outside the story: **labelled sections** in Match Setup's tabs (Arenas, Arcade, Battlegrounds); the 3 MapMaker samples go to Community.
5. Film-inspired maps (Fernwood Moon, Serene City and the others in inspirations.ts): **moved to Community** for now; they may be reworked later. So the Space and Future City clusters each need a replacement for them (from existing maps first; docs/STORY_MAP_AUDIT.md).

### Owner's answers on the campaign design (2026-11-25; docs/CAMPAIGN_GDD.md)
- **Unlocks:** about 3 characters per sector, one per map; finishing the whole sector may also unlock the boss or the boss's companions. Convergence maps can unlock extras from their two themes. Every other character unlocks through ordinary play: XP and challenges, some with prerequisites.
- **Team sizes vary by match:** never more than 14 a side (14 v 14 at most). Some matches have a smaller team the player picks (8-10), with the map or sector adding local allies to the player's side (e.g. the Wild West's own heroes fighting with you).
- **The Playhouse is reimagined:** another dimension for the many anthropomorphic characters; a reworked Pantry Raid belongs to it, with other maps.
- Lead's suggestions with no objection so far: one map per convergence (the doc allows compact zones); a win moves you on, challenges give stars or cosmetics; in co-op each player saves their own wins; start with a slice (one historical, one modern, one future sector and one convergence); build the campaign system now, on today's maps, and let the map pass polish them.
- **Later (owner):** 4-player split screen and deeper co-op, all of it able to go online: 1-3 friends on one machine host a match with bots online, and online players join to fill spaces or take bots' places.
- **Maps follow the campaign (owner, 2026-11-25):** maps are reworked or rebuilt only as their sector is built; the campaign decides what each map needs. The maps outside the story are decided afterwards, once every story map (convergences included) is set. The plan is QUEUE's "The plan".
- **Map locks are real progression (owner, 2026-11-25):** a sector's maps are locked in both the Story screen and Match Setup: map 1 open, maps 2 and 3 dimmed until won in Story (since 26 Dec 2026 Story shows a sealed mission's number only, as the approved picture has it; Match Setup as before). A locked map can't be hosted yet, but anyone can **join** a match someone else hosts on it. "The game is free; we don't give it all at once, so players come back, online or not." Each sector's row shows a 4th tile, **Unknown** (the database can't see that logged event yet); it becomes the sector's convergence once found. This replaces the design doc's "hide convergences completely".
- **Each map in a sector has its own mode and size (owner, 2026-11-25):** a sequence can mix small close-quarters matches with large battles; mode, team sizes and waves are set per campaign map.
- **A Wars sector, one map per war, in time order (owner, 2026-11-25):** Civil War, WW2, Vietnam, Desert Storm, future battlefields; the boss on the last map; longer than three maps (the design doc allows other lengths). WW2 from Shingle Point or Iron Coast; the others new or reworked as the sector is built. This takes over the audit's WW2 cluster.
- **Big battles (owner, 2026-11-25):** the player still picks up to 14; a battle map adds local allies and enemy waves on top, up to 32 v 32 or 14 v 50 where the machine copes (bots fill, scaled down on phones). The "14 a side at most" line applies to the picked roster, not the battle.
- **The framework is built (2026-11-25, `wip/campaign-1125`): docs/CAMPAIGN.md** (the data in `content/campaign.json`, progress on the device and the profile, map locks on, character locks built but off behind one switch, the Operations Database). Its three sectors and the convergence are placeholders, provisional until the owner names them.
- **Owner's answers on the framework (2026-11-25):** convergence maps lock once each has its own map (the stand-in stays open); every sector is visible in the database from the start (each one's first map open); Halcyon Station stands in as Future City's third map until the sector is built. Waves and local-ally looks are played with the expedition step; character-lock coverage of Roulette and random picks comes with the unlock-by-play rules.
- **The crew's 14th place (owner, 2026-11-25):** with Rocco Tickwell (the K9) in, Blix Orrin moves to Space (off the crew); the crew's 14th place stays **vacant ("Unknown")** until the Inquisitor (Vesk Tockley) is unlocked in the story and fills it.
- **Retired characters are removed completely (owner, 2026-11-26),** the owner's own included ("i would prefer to use what we will have (over 200 characters)"): no "Classic" models kept for MapMaker; a retired id only maps to a current look so saved picks load. MapMaker's Figures use roster characters.
- **A Toys group (owner, 2026-11-26):** Character Select gets a Toys row; Cpl. Tinwhistle and Pvt. Pete Plastic move into it, with the 11-26 batch's toys. The Playhouse's local allies come from it.
- **Character Select order (owner, 2026-11-26):** like histories side by side within a row (Western, Mesoamerica, Medieval…), and the well-known real people (Lincoln, Washington, Franklin, Einstein, Teddy Roosevelt) in Legends, by period; Shaka stays with his period.
- **Frozen sector boss (owner, 2026-11-26):** Frostmane (Frost Viking is removed).
- **Ravenscroft Hall and Hollowmere Manor merge into one manor when the Gothic sector's maps are redone (owner, 2026-11-29):** both gimmicks kept (secret passages and falling floors, the trap levers); the freed slot goes to a new gothic map when the sector is built.
- **Maple Court and Atomic Court merge into one when the Suburbia sector's maps are redone (owner, 2026-11-29);** the freed slot goes to a new suburbia map when the sector is built.
- **More merges when their sectors' maps are redone (owner, 2026-11-29):**
  - **Concrete Annex + Pump Tower** → one concrete bunker map (the WW2 map or the Wars sector's boss bunker; Pump Tower's tuned layout is reworked anyway, per the homage decision).
  - **Neon Spire + Serene City** → one future city (Serene City returns from Community, reimagined; the Future City sector's map with Vesk's cryo vault). **Undergate Transit stays separate** (Machines).
  - **Grid Rings + Void Yard** → one map of neon decks adrift in the void (keeps Grid Rings' Discs mode as well as deathmatch).
  - **Glasswork Office + Dockside Depot** → the office map wins; the dockside idea is dropped (an Arena, reworked).
  Each merge frees a slot; sectors left a map short get a new map when they're built.
- **Wars sector, map 2: Rorke's Drift (the Zulu War, 1879), after the Civil War map (1861-65), owner 2026-11-29** (owner's blueprint, 2026-11-29: a top-down design spec with buildings, level stack and spawns). Owner's call: the campaign scenario plays as the British defenders; in multiplayer either side is playable. Notes for the design agent before building: size about 40 × 32 cells instead of 61 × 49 (spawns 150-180 m from the compound, not ~280 m); 14 picked plus allies against about 50 at once, the 70+ as waves (Last Stand); list every compound building, the walls and barricades with heights and openings, the Assault objectives in order, the King of the Hill spot, pickups, ammo crates and sniper spots, the river crossings; confirm ridge heights and whether the hospital roof is walkable.
- **Wars sector order (owner, 2026-11-29):** time order: the Civil War (1861-65) first, then Rorke's Drift (1879), WW2, Vietnam, Desert Storm, future battlefields (boss last).
- **Wars sector maps (owner, 2026-11-29):** WW2 = **Omaha Beach** (D-Day, 1944; build from Iron Coast / Shingle Point's beach-assault work where it fits), Vietnam = **Hamburger Hill** (1969), Desert Storm = **"the Three Kings idea"** (1991: soldiers after hidden gold in post-war Iraq; our own story and layout, not the film's). Order: Civil War, Rorke's Drift, Omaha, Hamburger Hill, the Desert Storm gold map, a future battlefield (boss).
- **Desert Storm, decided (owner, 2026-11-29):** the Wars sector's Desert Storm map is **the burning oil fields (Kuwait, 1991) with a downed helicopter**: hold the crash site among burning wells under a smoke-dark sky until the rescue comes. **The gold idea becomes its own close-quarters map** (bunkers, a palace or a village with the hidden gold; our own story and layout), placed with the Wars sector when it's built (a side map or the sector's extra). The **downed helicopter is a MapMaker set piece** (wreck, rotor, smoke, crew to defend) reusable on other maps (a Huey on Hamburger Hill, for one).
- **Pantry Raid redone for the Playhouse (owner, 2026-11-29):** keeps the kitchen and grows into the living room at Christmas. One base on top of the fridge; the other high in the Christmas tree, snug in the branches. The tree is climbable (branches as platforms), with gifts under it, lights and ornaments; a couch and a TV; a **mouse-hole network** between rooms made of portals. Toy scale (the players are toy-sized). The Toys row's characters play it, and the enemy army is many **green toy soldiers** (Pvt. Pete Plastic's kind, as NPC waves). A Playhouse sector map; Christmas lights calm under Reduce flashing (steady glow, slow fades, no blinking faster than once a second).
  - **Teams on the Pantry Raid map (owner, 2026-11-29):** the enemy side is 32: the Toys row's characters fill its first places, the rest are green toy soldiers. The toys are the antagonists; **winning the match wins them over** (they join you: the Playhouse's unlocks and local allies afterwards). The player's side is the expedition (crew plus allies).
  - **No toy-themed guns for now (owner, 2026-11-29):** the toys use the existing weapons; the weapon count is high and needs slimming down first. "Win the antagonists over by winning" is the vibe for sectors generally.
  - **Note (owner, 2026-11-30):** the microwave on the kitchen counter (`prop_316`) looks tiny, as if it was meant to be much larger (the counter kettle and toaster are the same scale). Fixed in the final rework of the map, not before.
- **Locked characters on Character Select (owner, 2026-11-29: "One extra row"):** every locked character sits together in one extra row at the bottom (name: "Classified" unless the owner picks another) as dark "?" Unknown tiles, not naming the character; tapping one says how it unlocks ("Win Jade Empire map 2", "Reach level 12"). When unlocked, it moves into its real row. Shown once character locking is switched on with the unlock-by-play rules.
- **Unlocks (owner, 2026-11-29):** a new player starts with about **25 characters** unlocked. All the rest unlock one at a time or in batches, by map, scenario or mode (story sectors, convergences, modes, challenges). **Variants are earned through challenges**; Ziggy's and T-Treefitty's variants through fun challenges that are actually challenging (one per variant). The lead drafts the starting 25 and the unlock list for the owner to review.
- **New players (owner, 2026-11-29):** the starting ~25 characters are some of the Chrono Crew plus a mix from every row (the owner will name them). New players don't meet a large battle until they've learned the ropes through how the game, maps and modes are presented: start small, 1v1, then 2v2, then 4v4, growing to the big battles as they progress (the first story maps and Quick Play's first matches follow that ramp).
- **Coldwater Gulch + Rockfall Canyon merge (owner, 2026-11-29):** both are Blood Gulch-style (Halo) box canyons; one map, reworked when its sector is built, with Coldwater's vehicles, and it **should still feel like the Halo map's layout** (two bases at the ends of a long grassy canyon, snipers on the roofs, vehicles; our own terrain, models and details). The freed slot gets a new map. Frost Basin is the Tribes-inspired one (Katabatic).
- **Merges distil, they don't need refilling (owner, 2026-11-29):** "when we merge maps, we dont necessary need to just add another, its ok to distill what we have." A slot freed by a merge stays empty unless the sector really needs another map; sectors can be shorter than three maps (the data allows any length). This overrides the "the freed slot gets a new map" lines above.

### Owner's answers on the map rework (2026-12-12; docs/MAP_REWORK.md section 9)
The owner's message, as written: "1a 2a 3a 4c 5a (rorkes drift is 2nd after a civil war style map, shingle point/omaha merged) 6a 7a 8a 9a 10a 11: only in the sewers, not up on city streets, the props were odd. i liked the tunnels themselves, they were wide, but need more smaller ones. this could. be good use of our in house tunnel system or the tile layout system in general". Earlier the same day: "We would have about 3 maps per theme/time period and convergence maps."
1. **The roster: as proposed.** 15 sectors of about 3 maps and the finale (docs/MAP_REWORK.md 1.1), the open slots filled from existing maps: Backwoods Lodge in the Last Frontier, Grand Marquee in Suburbia, Sushi Belt Sumo in Neon Tomorrow, Twin Spires in Beyond the Stars, Fort Meadow in the Playhouse.
2. **Three modern sectors:** Suburbia, Urban Breakdown (Crossroads, Riot Junction, Mercy Ward) and Lockdown.
3. **The merged canyon** (Coldwater Gulch + Rockfall Canyon) **sits outside the story, in Battlegrounds.**
4. **Rome is a full sector with two new maps** (the Iron Republic; Flavius Rule is its boss arena). This overrides the audit's "later, only if wanted".
5. **The Wars: one sector of six in time order.** Its first map is a Civil War style map and **Rorke's Drift is second**. **Shingle Point and Omaha (Iron Coast) merge** into the one Omaha Beach map; this overrides 2026-11-05, when Shingle Point was kept as its own map. Sandgate is reworked into the gold map.
6. **The fault-line pairs: as proposed**, one partner a sector, seven convergences: Jade Empire × Sunken Dynasty (Two Suns), Broken Crown × Frozen, Last Frontier × The Machines, The Wars × Suburbia, Lockdown × Neon Tomorrow (The Cold Cells), Urban Breakdown × The Playhouse, Victorian Gothic × Beyond the Stars.
7. **The order: the waves**, with Cradle of Idols as the pilot, then the Jade Empire, the Sunken Dynasty and Two Suns.
8. **Groundwork now.** Wave 1 starts once split screen for two, the house walkthrough's bugs and core-feel's guns, movement and bots have landed; split screen's later steps and MapMaker 3 to 5 don't hold waves 1 and 2.
9. **Bosses still to name: the lead proposes them** from the roster in each sector's brief (Lockdown, Suburbia, Urban Breakdown, the Playhouse; Tetl in the Sun Warrior's place).
10. **Jade Sanctum is retired.**
11. **Underdrain stays in the sewers:** "only in the sewers, not up on city streets"; "the props were odd"; "i liked the tunnels themselves, they were wide, but need more smaller ones"; "good use of our in house tunnel system or the tile layout system in general". The audit's gaslit street over the sewer is dropped.
- **MapMaker's terrain (owner, 2026-12-12): "run terrain as a second track"**, beside lane A's building blocks (docs/MAP_REWORK.md 2.4).
