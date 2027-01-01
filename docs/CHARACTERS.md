# Characters

Players, Player Bots and NPCs are animated characters built from CC0 parts by
Quaternius, plus whole-body Meshy characters (see "Adding a Meshy character") (see [`ASSET_SOURCES.md`](ASSET_SOURCES.md)). Nothing is generated:
every mesh, texture and animation comes from a human-made pack, and players
express themselves by combining parts and colourways.

## The rig standard

- One 65-joint humanoid skeleton (Unreal-style names: `root`, `pelvis`,
  `spine_01..03`, `neck_01`, `Head`, `clavicle/upperarm/lowerarm/hand_l|r`,
  fingers, `thigh/calf/foot/ball_l|r`). The joint list is recorded in
  `content/characters.lock.json` (`rigJoints`).
- Two body types, `male` and `female`. Every part is rebound to its body's
  "Regular" bind pose, so any head, hair and outfit for that body share one
  skeleton.
- Models stand on their origin facing +Z, in metres.

## Parts (`packages/client/public/characters`)

Everything in the free editions of the four packs is used: both base bodies,
every outfit part, every hairstyle, every colourway and both mannequins.

| Files | Slot | Notes |
|---|---|---|
| `rig.glb` | — | Male mannequin and skeleton with 20 clips from Universal Animation Library 1 + 2. Also the male NPC body, tinted to the faction colour |
| `mannequin_f.glb` | — | Female mannequin (Animation Library 2), rebound to the rig; about half of each NPC squad uses it |
| `head_male`, `head_female` | head | Cut from the base bodies (including eyes and eyebrows) |
| `athlete_torso/legs/feet_m/f` | torso, legs, feet | The base bodies below the neck (sportswear), cut along the same regions so they mix with outfit parts. The torso includes the arms and hips |
| `ranger_arms/torso/legs/feet/hood/pauldron_m/f` | arms … pauldron | Ranger outfit parts |
| `peasant_arms/torso/legs/feet_m/f` | arms … feet | Peasant outfit parts |
| `hair_simpleparted`, `hair_buzzed`, `hair_beard` | hair | Male; a look can wear hair and a beard. The beard's file is no longer loaded: `gear.ts` (`BEARD`) builds a full beard on the face instead |
| `hair_long`, `hair_buns`, `hair_buzzedfemale` | hair | Female |
| `textures/*.jpg` | — | Shared base colour maps: `ranger`, `peasant`, `skin_m/f`, `athlete_m/f`, `hair_1/2`, and the colourways `ranger_moss`, `peasant_dusk`, `athlete_light_m/f` |

Gear (`GEAR` in `looks.ts`, built by `packages/client/src/content/gear.ts`) is fitted to the wearer: the head and
hair are measured in the bind pose into a map of how far the surface is from the skull's middle in every direction
(`headFit.ts`, `HeadMap`); caps, berets, beanies, the wide-brim hat, headband, mask and goggle strap are surfaces laid
over that map (with thickness), shades sit on the nose bridge and reach back to the ears, and hair a hat covers is cut
away. Helmets are textured models (`public/gear/`, `tools/content/prepare-gear.mjs`, `content/gear.json`) seated by
`fitModel`: the smallest size and lowest seat that keep the skull clear of the shell's inside, its rim over the eyes
at the brows (a deep shell is made a little shallower). Head gear and helmets hang on the Head joint, so full-body
first person's head cut hides them. Check a change by eye: `?mode=grips`, `__grips.pose(look, weapon, 'third')`
then `__grips.head(alpha, radius, beta?)`.

Parts carry no textures of their own: the game assigns the shared maps by
material name (`textureFor` in `looks.ts`), so a texture downloads once however
many parts use it.

Clips: `idle`, `aim_idle`, `walk`, `run`, `sprint`, `jump_start`, `jump_air`,
`jump_land`, `death`, `hit`, `shoot`, `reload`, `melee`, `melee_heavy`,
`interact`, `dance`, `knockback`, `throw`, `cheer`, `idle_arms`, `jab`,
`hit_head`. `jab` (Punch_Jab) and `hit_head` (Hit_Head) come from Universal
Animation Library 1 Standard (CC0), added with `node
tools/content/add-rig-clips.mjs <UAL2_Standard.glb> <UAL1_Standard.glb>`; the
cross is `melee` (Punch_Cross). Neither library's free edition has a kick, so
the unarmed kick is procedural (`characterAnimator`: the right thigh swings
up, the body leans back).

## Looks

A look (`packages/shared/src/content/looks.ts`) is made of:
- a body type and a head;
- outfit parts (at most one per slot; the first carries the skeleton);
- hair (any number);
- colourways;
- a skin tint and a hair tint, multiplied over the textures.

The part-built presets (the originals) wear these outfits; the part catalogue
lists every part, hairstyle and colourway, and a unit test keeps it that way:

| Preset | Made of |
|---|---|
| Ranger, Huntress | Full ranger outfit |
| Warden, Scout | Ranger in moss |
| Farmhand, Sprout, Medic | Peasant |
| Tracker, Pathfinder | Ranger top with peasant trousers |
| Drifter, Wayfarer | Peasant with a ranger hood |
| Brawler | Shirtless with peasant trousers and shoes |
| Bulwark, Commando, Frost, Operative, Sentinel | Ranger, dyed |
| Engineer | Peasant, dyed |

Retired presets (Champion, Desperado, Miller, Raider, Sprinter, Striker) resolve
to a kept look (`RETIRED_LOOKS` in looks.ts), so saved choices still load.

Players pick one on the main menu (remembered locally). It's sent in `hello`
and carried in the roster, so every client sees it. Bots get a spread of looks;
unknown IDs fall back to the default.

### Character Select's groups

Character Select sorts characters by what they are, not by how the look was
built. The groups are `CHARACTER_GROUPS` in looks.ts (section order and labels);
every built-in look names exactly one, and a unit test
(`packages/shared/test/lookGroups.test.ts`) keeps it that way:

The owner's Roster Board (2026-11-14, categories decided 2026-11-15) set nine. Knights &
Legends became Legends (`legends`), Creatures & Machines split into Creatures and Machines (`machines`),
Animals renamed Animalia (`animals`, the board's Animalia merged in), Undead & Horror renamed Horrors (`horror`, the
board's Supernatural merged in), the board's Future merged into Outer Space; its "other" was empty and dropped.
The owner's pass of 2026-11-17 made it seven: Creatures merged into **Horrors & Creatures** (`horror`) and Agents &
Spies into **Soldiers & Spies** (`soldiers`); Steel Guardian moved to Machines, Shadow Enforcer to Outer Space, Teddy,
The Hollow Pilgrim and Scary Larry to Horrors & Creatures. The retired ids still read (`CHARACTER_GROUP_ALIASES`;
in a bot-characters setting `CAST_ID_ALIASES`: `agents` is Agency, the same characters as before, `creatures` is
`horror`), so saved setups, maps and host.json files that name them keep working.
Retired looks (Capt. Nova, Bamboo, Uncle Bao, the Gas Mask Engineer, Tinker Goblina, the Sunset Gunslinger and the earlier ones in `RETIRED_LOOKS`) sort as the
look they play.

**Removed entirely (owner, 2026-11-25):** Bill, Bill the Barbarian, Big Bogdan, Wealthy Otter, The Hollow Visitor,
Crimson Operative, Goblin, Rourke, Rusty Mech, Santa and Umpire: their manifests, models, first-person arms, portraits,
grips, Meshy locks and provenance are gone. `RETIRED_LOOKS` keeps each id so a saved choice, bot set or map still loads
(Big Bogdan plays Frost Viking, Rourke Sgt. Mackie, Santa Old King Halvard, Umpire Cal; the seven already retired as
before). The NPC roles they drew are drawn as the owner's own: the goblin as Goblina, the Wealthy Otter sniper as Ottis
Crema, the Strongman as Ignatius Slagg (content/npcs.json). The shooter clip set's run clips still come from The Hollow
Visitor's animation download (motion only).

**Retired looks that aren't the owner's own, removed entirely (owner, 2026-11-25: "i dont want to support them and they
are not my models"):** Astronaut Explorer, Big Bab, Brass Hare, Dust Trooper, Giggles, Neon Guardian, Neon Shadow Ninja,
Shade, Capt. Nova, Bamboo, Ivory Rustwalker, Slugger-9, Shellback, Hollis, Briggs, Uncle Bao, Vampire and Rotter, as the
eleven above. Every removed id (these and the eleven) plays a near look of the owner's own (Meshy, owned) in
`RETIRED_LOOKS` (Big Bab Chester Knuckleby, Shellback Coach Hank Shelton, Capt. Nova Juno Hartwell, Santa Elder Tomo,
and so on); `lookGroups.test.ts` holds that. Retired looks of the owner's own models (Brutus Hornbeck) stay; the modular
presets (Linktifa and the 2026-11-01 retirements) have no files of their own and keep their entries. Zombies no longer
draw Rotter (`ZOMBIE_LOOKS`).

**Collections: the Chrono Crew (owner, 2026-11-22).** A collection (`CHARACTER_COLLECTIONS` in looks.ts; `collection`
in a manifest, the checker's `COLLECTIONS` the same list) is a set of characters with a Character Select section of its
own, placed after the group it names (`after`), or first (`after: null`; the Chrono Crew since 2026-11-29). It is only Character Select's: its characters keep their `group` for
everything else (bot types, rank marks, Roulette, NPC casts), and the section lists them whatever their tier (an
experimental one is still never a bot's, a random or a Roulette pick). One today: **Chrono Crew** (`chrono`, after
Outer Space), the time crew of the owner's 2026-11-21/22 Drive batch, each with their own name (the lead's list,
owner 2026-11-22): Vesper Quill (the Alchemist), Nova Kade (Cyborg), Fuse Hollister (Demolitions), Dex Calloway
(Gunslinger), Gears Okafor (Mechanic), Doc Seraphine Vale (Medic), Flicker (Phase-Shifter), Wren Halloway (Recon),
Sarge Tobias Crane (Veteran), Mags Petrov (Quartermaster) and Lyra Vantis (Chrono Mage). Their group is Outer Space;
the Time Traveler was not in the crew then. **2026-11-25 (owner):** Clio Everwhen (the Time Traveler) joins, and she and Sarge Tobias Crane are the team's #1 and #2, the first two tiles of the section (`sortAs` `01 …`, `02 …`); Fuse Hollister leaves for Machines; two new members, Blix Orrin (the alien recruit) and Juno Hartwell (the pilot): 13 in all. Later that day (owner) Rocco Tickwell (the K9, `core.crewk9`) joined and Blix Orrin moved to Outer Space: **13**, and the
crew's **14th place is kept** for the Inquisitor, Vesk Tockley (`core.bossinquisitor`), whom the story unlocks: Character
Select shows an **Unknown** tile there until his look is in the player's campaign progress (`COLLECTION_RESERVED_PLACES`,
`vacantCollectionPlaces` in looks.ts; the unlock itself and his roster place come with the campaign's rules). `characterSectionOf(look)` gives a look's section.

**Army and Agency.** Every character in Soldiers & Spies carries a sub-designator, `branch` (`CHARACTER_BRANCHES`):
**Army** (the uniformed soldiers; the old Soldiers) or **Agency** (agents and spies; the old Agents & Spies: Customs
Agent Zhao, Kenji, Stealth Operative and the Dummy). A map's Bot characters (MapMaker's Map properties), Match
Setup, the pause menu and the server's `cast` rule offer them as two bot types, Soldiers and Spies (`army`,
`agency`; both ticked is `soldiers`), so a map that recreates a real battle (Shingle Point) can field Army only. `lookBranch(id)` reads it; the
manifest checker wants one on every `soldiers` character and none elsewhere. Character Select shows it as a tag.
Santa was Agency (owner, 2026-11-17), then Legends (2026-11-22), until he was removed (2026-11-25); the Operatives (the retired Operative preset; Crimson Operative was removed 2026-11-25)
are Agency too. Shingle Point's Bot characters are Soldiers only (set in MapMaker).

**Bot types (owner, 2026-11-19).** Match Setup's Bots & AI tab, the pause menu's Host tab and MapMaker's map
settings pick random bots' characters with one tick-box per bot type (`BOT_TYPES`, in Character Select's order since
2026-11-29: Soldiers, Spies, Everyday Folk, Animalia, Toys, Holiday, Machines, Historical, Legends, Otherworldly (`space`), Horrors; every one ticked: all; All and None to start over). The old
"Named as" sets fold into a type (`THEME_BOT_TYPES`: wizard, myth → Legends; knight, ninja, barbarian, cowboy →
Historical (2026-11-27), pirate → Historical (2026-11-28; the Pirates type of 2026-11-26 folded in, a saved `pirates` reads as `historical`); the animals → Animalia; undead, spooky, goblin → Horrors; robot → Machines; alien → Outer
Space; gangster, townsfolk → Everyday Folk; soldier → Soldiers), so saved setups, links, server rules and maps that named one load
as that type (`validBotCast`, `normalizeSetup`). Under the types, plain switches: **Ranks & badges** (the Options
setting, `game/ranksSetting.ts`) and **Themed names** (`MatchSetup.themedNames`, `MatchRules.themedNames`; off:
random bots take the general names, `BOT_NAMES`).

**Ranks & badges (owner, 2026-11-18; Options → Ranks & badges and the pause menu, off by default).** Off, names are
plain and the marker over a head is the arrow (the ally diamond, the enemy's downward triangle), as before 11-18: an
Army bot's "Sgt. Dunmore" shows as "Dunmore" (its name keeps the rank; a character's own, "Flt. Lt. Ember", stays). On,
every player and bot wears a rank on nine steps: its title before the name and its badge, in the kill feed, on the Tab
and pause boards and as the marker over the head on both sides (in the marker's colour: your ally colour, red over
enemies where enemy markers are shown; hidden as the arrow is, under smoke or a cloak; far off it grows, up to 2.5 times).

| Group (rank group) | Badge | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|---|---|---|---|
| Soldiers & Spies: Army (`army`) | chevrons, bars, stars | Pvt. | Pfc. | Cpl. | Sgt. | SSgt. | Lt. | Capt. | Maj. | Col. |
| Soldiers & Spies: Agency (`agency`) | Agency ring | Asset | Courier | Contact | Handler | Operative | Agent | Senior Agent | Station Chief | Spymaster |
| Horrors & Creatures (`horror`) | skull | Ghoul | Shade | Wraith | Ghast | Fiend | Revenant | Horror | Dread Lord | Overlord |
| Otherworldly (`space`; Outer Space until 2026-11-29) | star | Cadet | Ensign | Pilot | Navigator | Flight Officer | Commander | Captain | Commodore | Admiral |
| Machines (`machines`) | gear | Unit | Drone | Servo | Automaton | Android | Titan | Overseer | Mainframe | Prime, Fuse Hollister (from the Chrono Crew, 2026-11-25) |
| Legends (`legends`) | crown | Squire | Knight | Champion | Baron | Earl | Duke | Prince | King | Emperor |
| Animalia (`animals`) | paw | Pup | Cub | Scout | Tracker | Hunter | Stalker | Prowler | Alpha | Apex, and from 2026-11-25 Fenn Dustwhirl, Kiko Banyan, Deuce Droopwell, Ottis Crema, Boogie Tuskworth, Det. Drake Montego, Napsworth (Pip Quickfoot's new model too) |
| Everyday Folk (`folk`; also a design of yours) | plain chevron | Rookie | Regular | Local | Pro | Ace | Star | Hero | Superstar | Icon |
| Toys (`toys`, 2026-11-26) | toy brick | Wind-Up | Tin Toy | Plaything | Favourite | Best-Seller | Collectible | Keepsake | Heirloom | Toy of the Year |
| Pirates (`pirates`, 2026-11-26; worn by no one since 2026-11-28: the pirates rank as Historical) | anchor | Deckhand | Powder Monkey | Rigger | Gunner | Boatswain | Quartermaster | First Mate | Captain | Pirate King |
| Holiday (`holiday`, 2026-11-26) | gift | Guest | Reveller | Caroler | Merrymaker | Host | Toastmaster | Grand Marshal | Guest of Honour | Holiday Legend |
| Historical (`historical`, 2026-11-27) | column | Commoner | Militia | Shieldbearer | Veteran | Centurion | Chieftain | Warlord | Conqueror | Immortal |

The first and last titles are the owner's ("as written is fine"); the steps between are the lead's (the Toys' nine all
the lead's, 2026-11-26). **A name's own title gives way** (owner, 2026-11-26: "so they dont duplicate and instead actually
just rank up"): with ranks on, a title the name starts with (`NAME_TITLES` in insignia.ts: the Army's ranks and Flt. Lt.,
Det., Dr., Prof., Sarge, Officer, Agent, Inquisitor, Emperor, Sir, Ser, Dame, Lady, Lord, Captain, Madame, Mister,
Coach, Chef, Brother, Elder and the like; from 2026-12-03 also Gefr., Brigadier, Doc, Sensei, Master, Ambassador, Envoy,
Mayor, Bosun, Herald, Page and Lancer, found on the roster; and every group's own rank titles) is replaced by the rank's: "Det.
Drake Montego" shows as "Scout Drake Montego", "Pvt. Plastic" (Toys) as "Wind-Up Plastic", "Gefr. Otto Brandt" as "Sgt.
Otto Brandt". Family words (Uncle, Granny, Grandpa, Auntie, Cousin) are names and stay; off, every name keeps its title
(only an Army bot's own rank is left off). Unit tests (ranks.test.ts) rank every roster, theme and general name in every
group and find no name with two titles, and check every name stays as it is with ranks off. A new title on a name goes
into `NAME_TITLES`. **Badges**
(`content/insignia.ts`, `INSIGNIA_SHAPES` and `INSIGNIA_CUTS`; a few flat polygons in a -1..1 box, so they read at
kill-feed size and far off): the Army's are its military ranks (Pvt. one chevron, Pfc. one and a rocker, Cpl. two,
Sgt. three, SSgt. three and a rocker, Lt. one bar, Capt. two bars, Maj. one star, Col. two stars). Every other group
wears its own mark, the step told the same way for all: steps 1-3 the bare mark, 4-6 the mark inside a ring, 7-9 inside
a double ring, with no, one or two bars under it. A skull's eyes, nose and teeth and a gear's hole are cuts drawn in the
dark outline colour. The badge shows in the name's colour with a dark outline (inline SVG, `game/insigniaSvg.ts`) and
over the head as a flat mesh with a dark rim (`game/insigniaMesh.ts`; crowds batch markers by colour and badge).

**Progression** (`content/ranks.ts`, `game/rankBook.ts`): rank points, a kill 10 and an objective play 30 (Fireteams'
own points where higher); steps start at 0, 100, 250, 500, 900, 1,500, 2,400, 3,600 and 5,000 points. Everyone starts on
step 1; a squad leader wears at least step 3 and a team leader step 4 while they lead. Ranks rise quietly over a
session and carry from match to match: bots by name for the session (an Army bot's own rank left off its name; kept in
the page until it closes), players with their career (`points` in `net/career.ts`, summed from each match's summary;
a career from before them counts its kills at 10 each). A player's browser sends its career rank points as it joins
(`rx` in the hello; the roster passes it on), so everyone sees the same rank for them. Every browser works ranks out
from the roster and the scoreboard it already has: no message more and nothing at match start. Purely cosmetic.

**Rank-up** (`game/rankGlow.ts`, style.css `rank-up`): when a rank rises from points, the badge swells (to 1.45 times)
and a soft halo in its colour rises and fades over a second, in the kill feed (its lines naming them take the new title)
and over the head. Under Reduce flashing it is smaller and dimmer (1.2 times, the halo at most 0.3) and eases in and
out: a soft glow, no flash. The flicker check's `rankup` moment records it.

**Order in a section.** By name, unless a manifest sets `sortAs` (the name it is listed as): the owner swapped Spud
Marshal and Astronaut Explorer (2026-11-17) so the astronauts sit together.

The sections as Character Select lists them (2026-11-29: the owner's Character Manager save and prenotes; the Chrono Crew first, then …, Historical, Legends, Otherworldly, Horrors; Outer Space shown as **Otherworldly**, its id still `space`; variant looks sit under their base, MapMaker-only looks are not on Character Select):

| Section (`id`) | Who, in order |
|---|---|
| Chrono Crew (`chrono`) | Sarge Tobias Crane, Clio Everwhen, Doc Seraphine Vale, Flicker, Wren Halloway, Gears Okafor, Juno Hartwell, Nova Kade, Dex Calloway, Vesper Quill, Lyra Vantis, Mags Petrov, Rocco Tickwell |
| Soldiers & Spies (`soldiers`) | Capt. Elias Harrowgate, Col. Josiah Beaumont, Sgt. Mickey Callahan, Gefr. Otto Brandt, Pfc. Danny Okerlund, Lien Vo, Pvt. Hank Dowling, Sgt. Samir Haddad, Flt. Lt. Ember, Kenji, Azure Sentinel, Stealth Operative |
| Everyday Folk (`folk`) | Biker Gang Girl, Bronzer, Brother Silencio, Cal, Rad Rootley, The Butcher, Sgt. Mackie, The Mechanic, Chef Basile, Cleo Groovestone, Elder Tomo, Hazmat Joe, Orange Suit Engineer, Grandpa Chains, Old Timer, Patches, Rourke, The Dapper |
| Animalia (`animals`) | Rocket Nutley, Rowdy Gnashwell, Rufus Boomtown, Ollie Hootman, Barnaby Burrows, Rascal McGraw, Newt Calloway, Pip Quickfoot, Buster Haymaker, Ace Featherstone, Corvin Blackquill, Coach Hank Shelton, Chad Ribbington, Axel Gainz, Barnaby Bruin, Boglurker, Boogie Tuskworth, Chompers McFinn, Croakley, Cyber Lion, Kesi Tallgrass, Det. Drake Montego, Deuce Droopwell, DJ Volta Coilwave, Dr. Huego Boss, Duke Dashwood, El Zarpazo, Ellis Velvetrope, Fenn Dustwhirl, Fishy Fred, Gorilla G, Greyfang, King Waddleston, Maestro Redcrest, Master Bodhi, Maximus Cluckworth, Napsworth, Octo Buddy, Ottis Crema, Pink Mantis, Puddles Backspin, Rio Neonwing, Rollo Splitworth, Ryo Snapclaw, Seetah J. Chloth, Shiba, Sterling Purrcival, Tag Malone, Ziggy Bananas |
| Toys (`toys`) | Bricksby, Clangers, Cpl. Tinwhistle, Pvt. Plastic, Jolly Springjack, Patchwork Polly, Teddy, Tik Winderly |
| Holiday (`holiday`) | Hopsworth Eggleton, Cousin Spangle, Hazel Hexley, Punkin, Gobbles Plymouth, Chilly Flakesworth, Jingle Tinsel, Kris Kringleton |
| Machines (`machines`) | Baseball Robot, Slugger Boltsworth, Botboy, CRT Robot, Emerald Robot, Field Medic Automaton, Fuse Hollister, Inspector Bigotes, Mummy Bot, T-TreeFitty |
| Historical (`historical`) | Astrid Stormbrand, Ulf Ravenshield, Ser Godric Vale, Ser Aldous Lionmane, Kaiser Ironhelm, Emir Tariq Falconsword, Balam Nightclaw, Talon Skycrest, Cap'n Ezra Blackwake, Mr. Gideon Tarr, Scarlet Brinewell, Lancer Mei, Imperial Guard, Valeria Sandstorm, Decimus Stonejaw, Shaka Mpande, Themba Ironspear, Kato Emberline, Dusty Ranger, Cutter McCrae, Silas Coilwhisper, Thornweaver, Genghis Khan, Julius Caesar, Cleopatra, Joan of Arc, Leonardo da Vinci, George Washington, Benjamin Franklin, Abraham Lincoln, Nikola Tesla, Theodore Roosevelt, Annie Oakley, Rasputin, Harry Houdini, Winston Churchill, George S. Patton, Amelia Earhart, Albert Einstein, Sir Galloway (MapMaker only), Ser Brannock (MapMaker only) |
| Legends (`legends`) | Tetl Stonewarden, Dredge Marrow, Ser Castor Brightmoor, Ignatius Slagg, Madame Zephyrine, Sigrun Frostmane, Aurelio Dawnmantle |
| Otherworldly (`space`) | Ryker Voss, Dusty Orebeck, Space Marine, Spacewalker, Starfarer, The Veiled Vanguard, The Visitor, Blix Orrin, Zorp Gleebix, Ricochet, Cool Hands Rex, Iron Knight, Ser Aurelian Dawnshield, Astor Moonvale |
| Horrors & Creatures (`horror`) | Anoobys, Pharaoh Mummy Warrior, Nebka the Unwrapped, Count Bonesworth, Dez Kickley, Dog Tag Doyle, Fearsome Undead (MapMaker only), Freaky Frida, Goblina, Gorgle, Grimspire, Groaner (MapMaker only), Mujina, Scary Larry, Shambler (MapMaker only), The Pale Stranger, Wisp Linenwick |

Where a group comes from: a part-built preset has `group` on its entry in
`CORE_LOOKS`; a whole-body character has `group` in its manifest (below,
copied into characters.generated.ts); an NPC skin gets it from
`NPC_LOOK_GROUPS` in sim/npc.ts (creatures and the zombie → Horrors & Creatures,
the Dummy (trooper) → Soldiers & Spies as Agency, the other soldier roles as Army). `lookGroup(id)` reads any of
them. The screen is one
list that scrolls through the sections in that order (each group with anyone
in it, its characters by name), from the second one on under a
thin heading with its count. The line under it names the section in
view and opens the list of them; Q / E (LB / RB) go to the next. Arrow keys and the
d-pad cross from one section into the next.

Picking: a click (tap, Enter, controller A) on a portrait **shows** that
character (the live figure, name, text; stats and loadout behind the "i"); hovering only highlights it, so the
mouse is free to drag the figure round. Only **Equip** (the button, Enter / A
again, or a double-click on the portrait) makes them yours; Back (Esc / B)
leaves your character as it was. Your current one wears a cyan corner with a tick.
The page opens from the menu's Characters, Match Setup's character card, Profile (**Change
character**) or Online; Back and Equip return there. Its design: docs/design/MENU_REDESIGN.md, "Characters".

**Loading a pick** (owner, 2026-11-27: "sometimes it takes awhile to load"). A character's file (a Meshy body is about
2 MB with its KTX2 maps) downloads the first time it is shown. Resting on a portrait (the pointer, or keyboard /
controller focus) for 120 ms fetches its files, then its row neighbours' at low priority (`design/characterList.ts`
`soon`, `MenuScene.prefetch`); `content/fileFetcher.ts` runs at most two prefetches, starts a neighbour only
when nothing more urgent is waiting, drops prefetches no longer wanted, and holds every prefetch back while a pick's
own files download (one download per file, shared by the prefetch and the pick; untaken bytes kept up to 24 MB). The
character shown stays until the new one is built, its shaders compiled while hidden, and fades in; a pick still
loading after 150 ms shows a thin steady cyan bar under the hero's feet, filled by the bytes in, fading out as the body
fades in (nothing for a character already loaded; no pulse or blink: Reduce flashing). Measured at 10 Mbit/s, 40 ms
(software GL, so the build and the first frame are slow): a first pick took 2.6-3.5 s; after resting 2.5 s on the
portrait 1.5-2.4 s, a neighbour of a portrait already rested on 0.5-1.5 s, a repeat 0.2-0.5 s.

### Tier

A character is **Core** or **Experimental** (owner, 2026-11-11: the same rules as for maps, docs/BUILDING_KIT.md,
"Tier"). `tier` in its manifest (`core` or `experimental`; left out = core, as every character offered before the
tiers; anything else fails `pnpm content:check`) is copied into its look (`tier` on `CharacterLook`,
`characterTier(look)` in looks.ts). The Workbench's **Characters** collection edits and filters by it.

- **Offered under its own heading.** Character Select lists experimental characters in an **Experimental** section
  after the groups and before Yours (they leave their group's section); no section while there are none
  (`characterSections`). A person can still choose one, for themselves or for a bot in the bot manager (`BOT_LOOKS`),
  and a saved choice keeps working (`getLook` resolves any roster look by id).
- **Promoted (owner, 2026-11-24: "the experimental characters are ok to move up").** Every experimental character is core
  now (the 42 of the 2026-11-21/22 intake: `tier` left out of their manifests), so none is under Experimental and the section
  is hidden (`characterSections` drops an empty one; the mechanism stays for the next batch), and all of them are in the
  automatic picks (random bots, Random characters, Roulette). **Display names only** changed, ids kept (saved picks and
  profiles work): Rufus Boomwell → **Rufus Boomtown**, Bandit → **Rascal McGraw** (the raccoon, Zero Ringtail's model),
  Salamander Warlord → **Newt Calloway** (the tactical salamander; new bio; the NPC role `warlord` takes the name too).
  **Order:** a section lists its characters by name, so the nine the owner wanted together carry `sortAs` `01`..`09`
  (`"01 Pip Quickfoot"`) and open Animalia as its first tiles, in this order: Pip Quickfoot, Rocket Nutley, Rowdy
  Gnashwell, Rufus Boomtown, Ollie Hootman, Barnaby Burrows, Rascal McGraw, Chester Knuckleby, Newt Calloway.
- **Left out of automatic picks.** `PICKABLE_LOOKS` (the core tier of `CORE_LOOKS`; "core" in `CORE_LOOKS` is the id
  prefix, not the tier) is what the default look, random bots (`Match.botLook`: the match's own shuffle of `castLooks`,
  `botLookOrder` from the match seed, each bot a different look until the pool runs out; seed 1, tests, keeps roster order), Random characters and Roulette (`RANDOM_LOOK_POOL`) draw from. `content/npcs.json` and
  `content/roulette.json` may not name an experimental character (`pnpm content:check` says which).
- **Experimental now (2026-11-22):** the owner's Drive batch of 2026-11-21/22, eleven of the twelve of 2026-11-22's
  afternoon and four of its evening, rigged Meshy downloads built as the 2026-11-14 batch was (the download's own rig, its clips unused;
  those over the 1.8 MB character budget rebaked, `surface: rebake` at 12k triangles; grip offsets from the auto-fit).
  All Meshy, owned (the owner's own, 2026-11-22) but Juice (Meshy Community). Names are personal names (see
  "Names" under Adding a Meshy character); the batch's first labels are in each manifest's notes. Their groups once
  promoted:
  - Legends: Sigrun Frostmane (was Frost Valkyrie), Aurelio Dawnmantle (Sun Priest), Ser Castor Brightmoor
    (Celestial Knight), Madame Zephyrine (Mystic).
  - Horrors & Creatures: Dredge Marrow (Abyssal Hunter).
  - Outer Space: Clio Everwhen (Time Traveler), and the **Chrono Crew** (their own section now, whatever their tier;
    see "Collections"): Vesper Quill, Nova Kade, Fuse Hollister, Dex Calloway, Gears Okafor, Doc Seraphine Vale,
    Flicker, Wren Halloway, Sarge Tobias Crane, and from the afternoon Mags Petrov (Quartermaster) and Lyra Vantis
    (Chrono Mage).
  - Animalia: Rocket Nutley (Ace Squirrel), King Waddleston (Penguin King), Axel Gainz (Gym Bro Axolotl), Barnaby
    Burrows (Agent Badger), Coach Hank Shelton (Coach Tortoise), Rio Neonwing (Cyber Flamingo), Juice (Box Duck,
    named by the owner), Chad Croakley (Gym Bro Frog), Dr. Hugo Hue (Doc Chameleon), Ollie Hootman (Owl Sniper),
    Chompers McFinn (Wacky Shark), Master Bodhi (Zen Capybara); and from the afternoon Brutus Hornbeck (armoured
    rhino juggernaut), Zero Ringtail (raccoon hacker; Rascal McGraw's (Bandit's) model since the evening, below), Tag Malone (graffiti raccoon), Ryo Snapclaw (mantis shrimp
    samurai; blue blood, as a crustacean's), Maximus Cluckworth (gladiator rooster), DJ Volta Coilwave (synthwave
    eel DJ), Rowdy Gnashwell (Tasmanian devil), Pip Quickfoot (hare courier, a her), Buster Haymaker (boxer bunny) and
    Duke Dashwood (the cheetah kingpin; the download says "cheetah pimp"). From the owner's third batch of 2026-11-22 (the Drive uploads after 15:00):
    Sterling Purrcival (tuxedo cat), Rufus Boomtown (baboon; first named Boomwell) and Chester Knuckleby (chimpanzee).
  - Horrors & Creatures, from the third batch: Ignatius Slagg (the magma juggernaut; bleeds stone).
  Two of the batch became the models of characters already on the roster (owner, 2026-11-22) and left it: Tinker
  Goblina's GoblinaRigged is **Goblina**'s model, the Sunset Gunslinger's is **Dusty Ranger**'s (both keep their name,
  roster place and Core tier; `RETIRED_LOOKS` sends saved choices and bot sets of the two to them). The third batch
  (owner, 2026-11-22) swapped three more models, each keeping its id, name, roster place and tier: "shiba inu 15k"
  is **Shiba**'s model and "salamander 15k" the **Salamander Warlord**'s (the old community models no longer ship),
  and Zero Ringtail's raccoon hacker is **Bandit**'s (its built files renamed to Bandit's; Zero Ringtail left the
  roster, `RETIRED_LOOKS` sends `core.raccoonhacker` to `core.bandit`). All three are Meshy, owned now. The Drive's
  "veteran time crew rigged" is the same model as "veteran time crew 15k" (built from the latter); the afternoon's
  re-uploads of characters already in the game were not reprocessed (owner).
- **Gates.** To be core a character passes every blocking gate; for an experimental one they only report.
  `pnpm quality-gates` prints the characters after the maps and exits 1 on a failing core character
  (`--characters`: only them; `content/characterGates.ts`, facts read by `packages/server/src/tools/characterFacts.ts`;
  `packages/server/test/characterGates.test.ts` holds the core roster to them). The headless gates, from what the
  content build already recorded:

  | Gate | Passes when | From |
  |---|---|---|
  | `triangles` | the model is within the character budget (20 000 triangles); the note tells what its cut asked for (`fixes.triangles`) | `content/meshy.lock.json`, `content/models.json` `characterBudgets` |
  | `lod` | a far copy was built, lighter than the model | `content/meshy.lock.json` `lodTriangles` |
  | `hands` | the hands were measured, the body's and its own first-person arms' | `content/meshy.lock.json` `hands` |
  | `clips` | its clip set holds all five clips (a rolling body, or one that keeps the rig's gait, has none to hold) | `content/clip-sets.lock.json`, a character's own `<id>_clips` |
  | `hitbox` | a hit shape was measured from its model | `MEASURED_HITBOXES` |
  | `portrait` | a portrait ships with the site | `portraitIndex.ts` |

  `triangles`, `lod` and `hands` are for whole-body characters; a look built from the shared parts has no file of its
  own (its parts are budgeted in `pnpm content:check`). A gate the core roster fails would be listed in
  `REPORT_ONLY_CHARACTER_GATES` (reports for every tier, with a TODO in the output) rather than weaken the roster:
  none today. Not gated yet, because they need the game's renderer: how the hands sit on each gun (the grip sheet),
  the face and the portrait's picture, clipping in first person. A new experimental character has no shipped portrait
  until the next capture (the menu draws it live), so `portrait` reports until then.

## Blood

What a character bleeds when hit (the owner, 2026-11-17, "a"): `blood` in its manifest, one of `BLOOD_KINDS`
(`packages/shared/src/content/looks.ts`; the manifest checker wants one on every built character). Drawn by
`game/bloodVisuals.ts` (`bloodStyle`) at every hit on the character and its body, its kill and its headshot:

| Kind | Drawn as |
|---|---|
| `red` | the red spray, mist, splats and pool (people) |
| `green`, `blue` | the same in MapMaker's Alien green or Coolant blue (aliens) |
| `oil` | black oil drops, splats and pool, with Binbun Electric FX sparks (`blood.oil` in content/vfx.json map.gameplay; robots and machines) |
| `bone` | a few pale bone chips and a drifting cloud of bone dust; no splats, no pool, no wet splat sound (skeletons) |
| `stone` | the same in grey: stone dust (a statue) |
| `spirit` | a white-grey spectral wisp that eases in, rises and fades, with Binbun Hit FX's `vfx_impact_05` tinted white-grey (`blood.spirit`); no drops, no splats, no pool, no wet splat sound (ghosts and spirits) |

**Who decides.** A character's own kind wins over the map's colour. Anyone without one bleeds the map's blood (MapMaker →
Map properties → Blood; red unless set): the part-built presets (Ranger, Medic …), designs of yours, the soldier NPC
mannequins (the Dummy) and the hostages. NPC creature skins have theirs by role (`NPC_SKIN_BLOOD` in `sim/npc.ts`:
imp, puglin and zombie red, cyclops blue, oculus and scolitex green); roles drawn as a character (goblin, otter …)
bleed what that character's manifest says. The map's **amount** (None, Light, Heavy) and the player's **Blood** switch
in the pause menu rule every kind: None or switched off, nothing is drawn, sparks and wisps included. `lookBlood(id)`
reads it; the manifests' kinds are generated into `WHOLE_BODY_BLOOD` (characterBlood.generated.ts; `content/blood.ts`), apart from the
looks, so the menu's first JS doesn't carry it.

**Reduce flashing.** The sparks and the wisp play smaller and dimmer, eased in, and at most one of each a second
however fast the hits come (a machine gun on a robot crackles once a second, not ten times); off, at most one every
60 ms. The `flashing` e2e flow records a robot, a skeleton and a ghost hit ten times a second each at night (moment
`blood`).

**Who gets what** (tagged by group first: Machines oil, every other group red; then by hand, in *italics*; the owner's
answers of 2026-11-18: Alien Biker, Spud Marshal and Space Marine blue, Brass Hare red, Bronzer stone dust, the wisp
white-grey; 133 characters on the roster):

| Kind | How many | Who |
|---|---|---|
| **Red** (`red`) | 87 | Anoobys, Azure Sentinel, Rascal McGraw, Barnaby Bruin, Biker Gang Girl, Biscuit, Boglurker, Brother Silencio, Cal, Cap'n Rusty Barnacle, Chef Basile, Coffee Brown, Cool Hands Rex, Croakley, Customs Agent Zhao, Cyber Lion, Desert Ranger, Dusty Ranger, Elder Tomo, Elephant Warrior, Fearsome Undead, Fishy Fred, Flt. Lt. Ember, Freaky Frida, Frost Viking, Goblin Gunslinger, Goblin Warlord, Goblina, Gorilla G, Grandpa Chains, Greyfang, Groaner, Grunt '68, Hazmat Joe, Honest Abe, Hyena Warrior, Imperial Guard, Iron Knight, Kenji, King Aldric, Lancer Mei, Lion in a Suit, Luther Vanguard, Merrow the Wise, Mister Lanky, Old King Halvard, Old Timer, Orange Suit Engineer, Patches, Pemberton, Punkin, Rosa Rivets, Salamander Warlord, Scamp, Scary Larry, Seetah J. Chloth, Sentinel in Green, Ser Brannock, Sgt. Mackie, Shadow Enforcer, Shaka Mpande, Shambler, Shiba, Sir Galloway, Snikkit, Spacewalker, Spike Scavenger, Star Voyager, Starfarer, Stealth Operative, Steampunk Warrior, Sun Warrior, Tactical Soldier, The Butcher, The Dapper, The Masked Figure, The Mechanic, The Prospector, The Purple Comet, The Racer, Thornweaver, Velvet Vance, Virtua Soldier, Warrior of the Skies, Warrior Sentinel, WWII Infantry, Zombie Soldier A |
| **Green** (`green`) | 5 | *Alien Encounter*, *Beanie Alien*, *Gorgle*, *Pink Mantis*, *The Visitor* |
| **Blue** (`blue`) | 6 | *Alien Biker*, *Octo Buddy*, *Reef Wanderer*, *Ricochet*, *Space Marine*, *Spud Marshal* |
| **Black oil and sparks** (`oil`) | 10 | Armored Sentinel, Baseball Robot, Botboy, Botney Mullz, CRT Robot, Emerald Robot, Field Medic Automaton, Inspector Bigotes, Steel Guardian, T-TreeFitty |
| **Bone dust** (`bone`) | 10 | *Bonejack*, *Count Bonesworth*, *Dog Tag Doyle*, *Grinning Gus*, *Mummy Bot*, *Pharaoh Mummy Warrior*, *Rattles*, *Spiked Skeleton Biker*, *Sugar Skull*, *Teddy* |
| **Stone dust** (`stone`) | 1 | *Bronzer* |

Since the table: **Pvt. Pete Plastic bleeds green** (owner, 2026-11-26: the green army man's plastic), The Veiled
Vanguard spirit (her dark hooded new model, 2026-11-26).
| **Spectral wisp** (`spirit`) | 1 | *The Hollow Pilgrim* |

Retired looks (`RETIRED_LOOKS`) bleed as the look they play; those still on disk (the owner's own, Brutus Hornbeck) keep a `blood` in their manifests, and the removed ones bleed as the owner's look they now play.

**Stone dust** (`stone`) is bone dust's chips and cloud in grey (`#a6a39b`), for a statue. The **wisp** is white-grey:
its own mist `#c4c6ca`, the pack's burst tinted `#a9adb3` at 0.22 of its size and 0.45 of its strength, eased in (softer than a white burst; owner, 2026-11-18).

## Thematic loadouts (owner, 2026-11-28)

A character may start with weapons that suit it: `loadout` in its manifest (after `blood`), 1 to 4 hand-held weapon ids,
the last one in hand (`tools/content/character-manifests.mjs` checks them and writes
`packages/shared/src/content/characterLoadouts.generated.ts`). At each spawn in a match with a weapon set, the loadout's
weapons take the place of the spawn kit's weapons in the same slots and the rest of the kit stays
(`withThematic` in `packages/shared/src/sim/characterLoadouts.ts`, used by `Match.loadout`); a thematic weapon is never
dropped at death, like the kit's. **A player's own choice always wins:** a class's loadout, the Armory's Try it and a
Roulette signature are given after it. Bots use their character's too. Matches with fixed weapons (Disc Arena, spears
only) keep theirs.

**Editing.** The Weapon Manager's **Character loadouts** section lists every character with one; a card opens its four
picks, and **Add a character** gives one to another. The change set's `characters` block carries them
(`tools/content/weapon-edits-format.mjs`), and `node tools/content/apply-weapon-edits.mjs` writes them into the
manifests. No character is special-cased in code.

| Character | Loadout (the last in hand) |
|---|---|
| Abraham Lincoln (`core.abe`) | Heavy Revolver, Lever-Action |
| Zorp Gleebix (`core.abnormalalien`) | Laser Blaster |
| Wolfgang Amadeus Mozart (`core.mozart`) | Flintlock Pistol |
| Oda Nobunaga (`core.nobunaga`) | Katana |
| The Visitor (`core.visitor`) | Laser Blaster |
| Amelia Earhart (`core.ameliaearhart`) | Flare Gun |
| Annie Oakley (`core.annieoakley`) | Heavy Revolver, Lever-Action |
| Spacewalker (`core.astronaut`) | Laser Rifle |
| Balam Nightclaw (`core.aztecjaguar`) | Spear |
| Julius Caesar (`core.caesar`) | Gladiator Shield, Gladius |
| Winston Churchill (`core.churchill`) | Submachine Gun |
| Cleopatra (`core.cleopatra`) | Scimitar |
| Dusty Ranger (`core.dustycolt`) | Heavy Revolver, Lever-Action |
| Dex Calloway (`core.crewgunslinger`) | Heavy Revolver |
| Starfarer (`core.darkastronaut`) | Laser Rifle |
| Leonardo da Vinci (`core.davinci`) | Crossbow |
| Talon Skycrest (`core.eagleclan`) | Spear |
| Elder Tomo (`core.elder`) | Katana |
| Emir Tariq Falconsword (`core.emir`) | Scimitar |
| Scarlet Brinewell (`core.femalepirate`) | Scimitar, Flintlock Pistol |
| Mr. Gideon Tarr (`core.firstmate`) | Scimitar, Flintlock Pistol |
| Benjamin Franklin (`core.franklin`) | Flintlock Pistol |
| Decimus Stonejaw (`core.gladiator`) | Gladiator Shield, Gladius |
| Valeria Sandstorm (`core.gladiatrix`) | Gladiator Shield, Spear |
| Harry Houdini (`core.houdini`) | Covert Pistol |
| Imperial Guard (`core.imperialguard`) | Spear |
| Joan of Arc (`core.joanofarc`) | Gladiator Shield, Gladius |
| Kato Emberline (`core.kato`) | Battle Axe |
| Genghis Khan (`core.khan`) | Scimitar, Crossbow |
| Lancer Mei (`core.mei`) | Spear |
| Cutter McCrae (`core.outlawranger`) | Heavy Revolver, Sawed-Off |
| George S. Patton (`core.patton`) | Heavy Revolver |
| Cap'n Ezra Blackwake (`core.piratecaptain`) | Scimitar, Flintlock Pistol |
| Sgt. Mackie (`core.pruitt`) | Riot Shield, Pistol |
| Col. Josiah Beaumont (`core.rebelcommander`) | Heavy Revolver, Lever-Action |
| Rasputin (`core.rasputin`) | Heavy Revolver |
| Theodore Roosevelt (`core.roosevelt`) | Heavy Revolver, Lever-Action |
| Shaka Mpande (`core.shaka`) | Zulu Shield, Spear |
| Space Marine (`core.spacemarine`) | Plasma Rifle |
| Nikola Tesla (`core.tesla`) | Arc Caster |
| Capt. Elias Harrowgate (`core.unionofficer`) | Heavy Revolver, Lever-Action |
| Astrid Stormbrand (`core.vikingf`) | Battle Axe |
| Ulf Ravenshield (`core.vikingm`) | Battle Axe |
| William Wallace (`core.wallace`) | Battle Axe |
| George Washington (`core.washington`) | Flintlock Pistol |
| Themba Ironspear (`core.zuluwarrior`) | Zulu Shield, Spear |

## Voice and the Character Manager

`voice` in a manifest (optional; tools/content/character-edits-format.mjs `VOICES`: man, woman, deep, high, child, elder,
robot, creature, spirit, silent; left out: by its body) is the kind of voice the character's lines will be spoken in.
No character speaks yet: the owner picks it in the **Character Manager** (`?mode=characters&view=manage`;
docs/FEATURES.md, "Character Manager"), which also edits name, row, order in the row, size, blood, bot names (`nameTheme`), bio, movement (walker,
floater = `locomotion: hover`, glider = `locomotion: roll`), variants, removal and the portrait's framing (its Portrait tab; "Portrait framing" below), applied by
`node tools/content/apply-character-edits.mjs <file>`. A removal there is the full removal of 2026-11-26 ("Retired:
removed"): `RETIRED_LOOKS` maps the id to the owner's pick, and the manifest, built files, portrait and grip fit go.

**The owner's save of 2026-12-01** (pasted in chat; applied with the tool as it came, the change set kept in the commit message's place: HANDOFF, fix batch 12-04): 73 entries, of them about 45 renames (Lenny Peelington → George Michael, Swish Holloway → Swisher Sweets, The Dapper → Dapper Dan, Cal → Cai, Newt Calloway → D-Newts, Chester Knuckleby → Swat Team Ziggy, Rascal McGraw → Bandit, Kris Kringleton → Kringleton, the T-TreeFitty family → T-350, and others), sizes (Swisher Sweets, Crushinator, Quartzanox and Kix Vantharr large), the Celestial Knight and the Sun Priest floaters, and seven rows reordered (Vex Scrapjaw last in Otherworldly, Lt. Percival Thornbury last in Historical). The NPC role `warlord` (content/npcs.json) takes the name too (owner, 2026-12-01).

**The owner's second save of 2026-12-01 (23:51)** (uploaded in chat; applied with the tool, `wip/chars-1201c`): portrait framing (yaw, pitch, distance, offset, idle pose) for 233 characters, set by hand in the Character Manager; Duke Dashwood → **Chesta**, Swisher Sweets → **Swisha Sweets**; Fishy Fred large.

**The owner's first save (2026-11-29)** went in with the tool as it came (41 characters: sizes and blood, Uncle
Spangle → Cousin Spangle, Azure Sentinel to the Agency, Cool Hands Rex, Ser Aurelian Dawnshield and Astor Moonvale to
Outer Space, six rows in the owner's order), and the owner's prenotes that day as a second change set through the same
tool (Chad Croakley → **Chad Ribbington**, the lead's pick, so he no longer shares a name with Croakley; Dr. Hugo Hue →
**Dr. Huego Boss**; Pvt. Pete Plastic → **Pvt. Plastic**; Patchwork Polly and Scary Larry characters of their own, no
longer Teddy's and Frida's variants; Animalia's order: Pip Quickfoot in Newt Calloway's place with Buster Haymaker on
her right, Ace Featherstone and Corvin Blackquill, Coach Hank Shelton, Chad and Axel Gainz, Cyber Lion and Kesi
Tallgrass side by side). By hand, as no Character Manager edit covers it: Outer Space is shown as **Otherworldly** (id
`space` kept, so saved settings, bot casts, rank titles and the star mark read as before) and the rows run Chrono Crew
first, then Soldiers & Spies, Everyday Folk, Animalia, Toys, Holiday, Machines, Historical, Legends, Otherworldly,
Horrors (`CHARACTER_GROUPS`, `BOT_TYPES` and the checker's `GROUPS` in that order).

## Character Designer (removed 2026-11-25)

The Character Designer (Character Select's **Design new** and **Customise**, `?mode=designer`) is gone, owner,
2026-11-25: "i do think that custom characters should be removed given we have over 200 to choose from now." With
the roster past 200 hand-made characters, a part-built look of your own added little and cost a screen, its code and its
checks. Character Select has no **Yours** section, and nothing saves designs any more.

A design saved before (a `c1-` ID in `cs.look`, in a saved setup or bot set, or sent by an older build in its hello)
plays the default character, Cal (`DEFAULT_LOOK`), on the device and in every match: `validLookId` (sim/npc.ts) maps
it, as it maps a retired look. The ID names no base character, and none of the modular presets a design could start
from is pickable now. The menu keeps the mapped pick and drops the Designer's old `cs.customLooks` list and its kept
pictures (`cs.portraits`). The accounts never stored designs (a profile has no look), so the hub has nothing to change.
Crash reports still accept the `designer` screen from older builds (`CRASH_SCREENS`).

Custom look IDs stay in the code as the client's own: an NPC skin's first-person arms are a part-built look
(`armsLookFor`), and `encodeLook` / `decodeLook` with the part catalogue (`CHARACTER_PARTS`, `HAIR_STYLES`, `COLORWAYS`,
`lookProblems`) draw them. Linktifa (`core.ranger`), kept drawable as the Designer's base body until then, went with it:
`NPC_KEPT_LOOKS` is empty, a saved pick of Linktifa plays Abraham Lincoln (`RETIRED_LOOKS`), and its measured hit shapes
left `hitboxes.generated.ts`. Tests and tools that need a part-made body build one from `MODULAR_PARTS_MALE` (Linktifa's
outfit parts); the grip checks that drew Linktifa draw Cal.

## Animation in game

`CharacterAnimator` (client) drives each character from interpolated snapshots:

- **Legs:** crossfaded loops chosen by speed and airtime (aim idle, the
  upright gait, crouch, prone, airborne). Moving starts above 0.6 m/s and
  stops below 0.45 m/s, so the legs don't flicker at the edge.
- **Gait (`gait.ts`):** walk, run and sprint are one blend. Walk turns into run
  by speed (all walk below 1.2 m/s, all run from 3.6 m/s), and the sprint fades
  in over the run while sprinting (or from 7.4 m/s). All three play at the one
  cycle rate that keeps the planted foot still for the speed and body size, and
  a loop joining the blend starts in step with the one already playing (left
  feet down together), so the feet never skip or swap. Each loop's
  planted-foot speed and left-touchdown point are measured from `rig.glb`
  (walk 0.95 m/s, run 5.9 m/s, sprint 9.0 m/s at speedRatio 1).
  `test/gait.test.ts` measures them again from the file, so re-exporting the
  rig with other clips fails the test until the numbers are updated. Running
  pace (5.2 m/s) plays the run at 0.88×, a sprint (7.8 m/s) the sprint at 0.87×.
  The old fixed guesses (run 4.2, sprint 6.5, walk 1.6 m/s) slid the planted
  foot about 40% of the ground speed (measured in the viewer).
- **Strafing and backpedalling:** there are no strafe clips, so the hips (and
  legs) turn toward the direction of travel, up to 77°, and the spine turns
  back by as much, keeping the shoulders and the gun on the aim. Moving more
  than 108° from facing (staying until under 94°) turns the hips toward the
  opposite of the motion and plays the gait backwards. Every turn after the
  clips is about a world axis (`worldTurn`): the glTF import mirrors the
  skeleton, and reading the up axis through a rotation-only inverse wound the
  spine the same way as the hips, so until 2026-11-02 a strafe turned the chest
  about 140° off the aim (the arms wrapped round to a gun still pointing ahead).
- **Third person, your own body:** the gun points at what the crosshair is on
  (`MotionState.aimYaw` and the aim's pitch from `thirdPersonAim`, where the
  host sends the rounds), not along the view beside it; the shoulders turn
  with it. Remote players and bots aim along their view.
- **Authored clip sets (`clips`):** a look can move with clips authored on a
  Meshy rig instead of the rig's gait while it holds a gun upright (below).
- **Upper body:** holds the aim pose while moving, so the weapon stays up.
  One-shots (shooting, melee, reloads) play over it through an upper-body mask.
- **After the clips:**
  - The spine is bent for aim pitch and twisted toward strafing.
  - The weapon is placed and the hands close on it (below).
- **Death:** plays once and holds until respawn. Intermission plays the dance.

Clips are retargeted from the rig onto each character's joints by name. The
hip track is offset per body type.

Remote characters move as smoothly as the snapshots allow (`interpolation.ts`):
the server clock is estimated from snapshot arrivals and each arrival only
nudges the estimate, so snapshots arriving unevenly (network, or the sim
worker running ticks in bursts) don't jerk them about. A late snapshot is
ridden out by carrying on along the last motion for up to 5 ticks, and drawing
never goes back in time. Their speed, and so the gait, comes from these drawn
positions. Crowd animation LOD (more than 24 remote characters) still steps
characters past 45 m every other frame and past 120 m every fourth; nearer
ones animate every frame.

Universal Animation Library 2 (Standard, checked 2026-10-27) has no jog, run,
sprint, strafe or locomotion transition clips (its 43 clips are carry, zombie,
slide, ninja jump, sword, farming and idle variants), so locomotion stays on
Library 1's walk, jog and sprint.

### The pose check (owner, 2026-11-22)

A third-person body standing in its bind pose (a T-pose) was seen once (St. Jasper's, Team Deathmatch, spectating with the free camera: a green-hooded ranger, no gun, on a white ring) and couldn't be reproduced (`wip/fix-tpose-1122`). So the game watches for it quietly (`game/poseCheck.ts`): four times a second GameView hands it every third-person character body (the living and corpses; not your own hidden one), and a body that is on screen and

- drawn in its bind pose for 0.6 s (its drawn skin matrices: the upper and lower arms turned exactly as the chest is, which no clip's pose does; `CharacterAnimator.drawnBindPose`), or
- alive and never given an evaluated pose (`CharacterAnimator.poses`) for 1 s since it was shown or given to a player,

is written down once per body per match (8 a match at most): who (name, slot, look, body, the character's node, NPC or not), its state (alive, spawning, dead), whether the spectator camera follows it and how you were watching (first or third person, following, kill cam, free camera), the match, whether the body came from the body pool and how many lives it has stood in, the detail level drawn, whether the legs are in the bind pose too, whether a gun is in its hands, the time since its spawn, death and body, its distance and place, and the animator's state (clip, playing clips and weights, dead, dormant, frozen, the LOD gate, smoothing, poses, armed).

Counted in drawn frames (GPT audit A02, 2026-12-15): a hold counts only the frames the body was really drawn in a view
(`CharacterAnimator.submissions`, the skinned meshes' main-pass renders), so a body masked from the camera or culled
isn't "on screen" whatever its flags say, and can't take a report slot. A report carries `phase` (`startup`: the
match's first 5 s; `play`), `drawnFrames`, and `submission` (seat, frame, mesh, life of the last drawn frame). A skin
whose matrices are zero or not a number is reported apart, as `invalid` (2 at most), not as a bind pose; the first 5 s
have their own 4 reports, so loading bodies don't use play's 8.

Where to read it: the browser console (`[pose-check]` warnings), `window.__poseReports` (this page), `localStorage['tt.poseReports']` (the last 20, across games), and the end of the performance report (Pause → Settings → Copy performance report: "pose check: …"). Nothing shows on screen. It is off in `?test=1` runs unless a test sets `window.__poseCheck = true`; the `characters3` flow (a 26-bot crowd: far, culled, dying and pooled bodies) turns it on and expects no report.

### Authored clip sets (clip retargeting)

A rigged Meshy "All Animations" download carries its own clips on Mixamo-named
joints (Walking, Running, Walk_Forward_While_Shooting, ...).
`tools/content/clip-set.mjs` retargets them onto the rig (`retarget.mjs`):

- **Rest pose compensated per bone:** each rig joint takes its source joint's
  world turn away from the source's rest pose, applied to the rig's T-pose
  re-posed onto that rest pose the way `prepare-meshy-characters.mjs` re-poses
  the mesh (arms, forearms, thighs, shins and feet turned onto the rig's
  directions). On the character the clips came from, every vertex moves as in
  the download; on any other character on the rig the pose reads the same.
- **Root motion stripped:** the hips' straight-line travel from the first frame
  to the last comes off (the game moves the body); their bob and sway stay,
  scaled from the source's legs to the rig's.
- **Measured:** each clip's natural ground speed (m/s at the rig's size) and
  direction from its planted foot, and where its left foot goes down, are kept
  in the file's top node extras; the game plays each at the rate that keeps the
  feet still and joins loops in step.

**Every look on the rig moves with a clip set by default.** `DEFAULT_CLIP_SET`
(`shooter`, packages/shared/src/content/looks.ts; `clipSetOf(look)`) applies to
every look that doesn't say otherwise: the modular looks, Designer looks and
every whole-body manifest, including ones rigged later, with nothing to add to
their manifests. A manifest can name another set (`"clips": "<set id>"`) or opt
out with a reason (`"clips": false, "clipsWhy": "..."`: the rig's own gait). A
rolling body (`locomotion: roll`) has no set. The set's file
(`characters/shooter_clips.glb`, 146 KB) is loaded once, with the first
character that needs it (never with the menu's code), and shared by all.

**Shared sets** (`content/clip-sets/<id>.json`) take each clip from whichever
download does it best: `sources` records each download (model, licence, who
rigged it, its file name pattern), `clips` which clip comes from which.
`node tools/content/clip-set.mjs --build <downloads dir> [<id>]` writes the set
and `content/clip-sets.lock.json`; `pnpm content:build` records its
provenance. A manifest can still carry `clipsFrom` to build a set of its own
download with the character (`prepare-meshy-characters.mjs`, lock role
`meshy-clips`). `node tools/content/clip-set.mjs <download.glb>` lists what a
download's clips would give (speeds, directions).

The `shooter` set (2026-11-02), each clip from the download that retargets
closest to the four downloads' consensus (mean world bone direction against
the others at 24 phases, per region):

| Clip | What it does in game | From | Measured |
|---|---|---|---|
| `clip_walk` | legs, below running pace | WWII Infantry, Walking | 1.53 m/s; legs 2.0° from consensus (others 2.4-3.4) |
| `clip_run` | legs, running | The Hollow Visitor, Running | 4.98 m/s; legs 3.5° (Fearsome Undead 7.5) |
| `clip_shoot_fwd` | upper body with the walk's share | Biker Gang Girl, Walk_Forward_While_Shooting | 0.31 m/s; upper body 2.0° (2.4-2.6) |
| `clip_shoot_run` | upper body with the run's share | The Hollow Visitor, Run_and_Shoot | 2.02 m/s, 0.67 s; upper body 2.4° (3.2-3.4) |
| `clip_shoot_back` | whole body, backing up | Biker Gang Girl, Walk_Backward_While_Shooting_inplace | 0.83 m/s; 3.1° (3.3-3.8) |

Side_Shot (in the three newer downloads) isn't used: it is a 4 s kneeling shot
in place (hips 0.45-0.56 m against 1.01 m standing), no help to an upright
strafe, which already turns the hips toward the motion and the shoulders onto
the aim. Run_and_Shoot is a crouched run (hips 0.87 m) whose legs take short
2 m/s steps, so only its upper body is used, over the Running legs; its loop
(0.67 s) is one stride like Running's (0.63 s), so it plays at about its own
pace at game speeds.

In game (`CharacterAnimator`, armed, upright, on the ground): forward and
strafing (hips turned toward the motion as with the rig's gait), the set's walk
and run play on the legs, blended by speed between their own speeds at one
cycle rate; the upper body plays the shooting walk with the walk's share and
the running shot with the run's (`clipUpperWeights`, in step with the legs: at
the game's 3.9 m/s aiming and 5.2 m/s it is nearly all the running shot);
backing up, the backward shooting walk plays on the whole body, and past twice
its own cadence its stride lengthens (thighs and knees swing up to 2.2× as far
about the clip's middle pose: `strideWarp`) rather than stepping faster. The
arms still go to the gun by IK and the aim, recoil and grips are unchanged;
crouch, prone, jumps, seats, unarmed movement and first person are the rig's.

The downloads' shooting walks are slow combat steps (forward 0.3 m/s, back
0.85 m/s, measured), far below the game's 3.9-5.2 m/s, which is why the legs
come from Walking (1.5 m/s) and Running (5.0 m/s) and the shooting clips hold
the upper body (forward) or are stride-warped (back).

Not on clips: the rolling Baseball Robot (no legs); creature skins (Imp,
Puglin: their own rigs, CreatureAnimator); the NPC soldier mannequins (NPC
roles, `spec.npc`), which keep the rig's gait. No manifest opts out: every
walking look was checked on contact sheets (strafing, backing up and running
while firing, ADS strafing; over the shoulder and from the side, 2026-11-02),
small and large bodies, creatures, animals with tails and the modular looks
alike, and none looked wrong on the clips. A body that does gets `"clips":
false` and its reason in `clipsWhy`.

### Ladder clips

A body on a ladder, or on vines, climbs it (owner, 2026-12-28; pictures and numbers: `docs/verify/2026-12-28-ladder-clips`).
Before, it hung in the air in the jump pose. The clips are the Royal Engineers Officer's, the owner's own Meshy upload of
29 November (Meshy, owned), in the `shooter` set for every look on it. Bodies that float or roll, creature skins and NPC
mannequins have none and hang as before.

| Clip | When | From | Kept |
|---|---|---|---|
| `clip_climb_start` | the first 0.6 m | Ladder_Mount_Start | its last 44 % (before that it walks round to the ladder), 12 keys a second |
| `clip_climb_loop` | going up | Ladder_Climb_Loop | all, 12 |
| `clip_climb_fast` | going up, sprint held | Fast_Ladder_Climb | all, 16 |
| `clip_climb_slow` | going down, backwards | Slow_Ladder_Climb | all, 8 |
| `clip_climb_finish` | the last 0.9 m and the step onto the floor | Ladder_Climb_Finish | 13 to 90 %, 10 |

- **What is kept of a clip** is `cut` in `content/clip-sets/shooter.json` (`use`: from where to where, `fps`: keys a second). For
  clips played by height, not by time. `clip-set.mjs --build` cuts them, also in a set already built when a download isn't at
  hand (`node tools/content/clip-set.mjs --build <empty dir> shooter`); one cut already needs its download to be cut another way.
- **The clip follows the height climbed** (`game/ladderClips.ts`, no Babylon): the game climbs at 3.2 m/s for everybody, five times as
  fast as the clips. A pause holds on, turning round climbs the same steps back. One round is 1.2 m: each hand and foot goes up
  four rungs, one after the other.
- **Hands and feet on the rungs** (`game/ladderPose.ts`, with the guns' arm solver): a limb keeps its rung while the body goes by and
  then goes to the next. How far each reaches comes from the body's own build and from how far out it hangs
  (`climbReach`). The game holds a body up to 75 cm off the wall, further than most arms go, so the drawn body is up to
  12 cm nearer, the hips up to 17, and short arms bend the back a little as well. **The body the host tests shots on doesn't
  move.**
- **Hits come before hands:** the middle of the drawn head stays within 12 cm of the look's hit sphere (`sim/lookHitbox.ts`), also
  while a climber looks or fires to the side (`climbHeadIn`): the back tips away and the body goes back, and a short-armed
  body's hands fall short of the rung instead.
- **The gun** lies on the back. Reloading, throwing or aiming down a sight brings it up in a tenth of a second, held as on the
  floor; a shot brings it up in the frame it is fired, so its flash and its round leave it there. It goes back 0.9 s after the
  last use. Stepping off at the top brings it up too.
- **Who climbs** isn't in the snapshot: the view works it out by the game's own rule (`onLadder`, with shared `ladderAt`): in the air
  by a ladder one is on it; swimming, or from under its foot, only going up it with the face to it.
- **Far off** (animation LOD's coarse detail) the clips play without the solver.
- The ladder clips are put on a body the first time it climbs (`CharacterInstance.climbClips`).

Tests: `ladderClips.test.ts` (which clip, which rung), `ladderHands.test.ts` (real bodies: hands, feet, head, gun, on and off at both
ends), `ladderOn.test.ts` (drawn climbing against the game's movement), `retarget.test.mjs` (the cut).

## Holding weapons

Each weapon's `view.hold` (in its `content/weapons/<name>.json`) gives a
style and points on the model, in model space (+Z barrel, +Y up):

| Style | Weapon placement | Hands |
|---|---|---|
| `pistol` | Points along the aim, its `grip` where the clip puts the right palm | Two-handed (a `support` point): both hands held as in first person ("A pistol in third person"); one-handed: left palm IK'd to `support` |
| `long` | Points along the aim, its `shoulder` point (the butt) in the right shoulder pocket; the shoulders turn into the stock | Right palm IK'd to `grip`, left to `support` |
| `melee` | In a guard ("Melee holds"): a blade up at the right side in one hand, an axe (`haft`) across the body in both, a spear (a hold with `support`) low in both; first person, "Long melee in first person" | Right palm IK'd to `grip`; a spear's left palm to the shaft, from `support` back as far as its arm needs |

How the hands close on the weapon:
- Two-bone arm IK runs in the skeleton's own space, because the glTF import
  mirrors the scene above it.
- The hands keep their animated orientation, and the fingers curl toward the
  palm.
- During reloads, melee, throws and hits, the IK fades out and the weapon rides
  in the right hand; it fades back in afterwards.
- The finger joints keep their animation tracks in the clips that hold things.
- **Measured hands** (Meshy characters): the file carries each hand's
  measurements on its hand joint (`extras.hand`, see "Adding a Meshy
  character" below). The palm that goes on the grip is the measured palm
  centre, not the rig's (the middle knuckle x 0.6), and it rests from the grip's
  centre line by half the grip plus half the hand's thickness, so a big hand
  wraps the grip instead of sinking into it or hovering beside it. The fingers
  close as far as the hand allows (`curl`: 0 for a fist or gauntlet that is
  already closed).
- **A pistol's grip** (`style: pistol`): `grip` is the middle of the grip about
  2 cm below the trigger guard and about 3 cm behind the front strap (the hand's
  knuckles go 2 cm ahead of it in first person: just behind the front strap, so
  the fingers bend there and wrap round); `support` is 2 cm left of it, 1 cm
  lower and 1 cm ahead (every pistol-class gun the same: the support hand goes
  round the shooting hand); `rake` is the grip's lean back from upright in
  degrees, its foot further back (12 unless set: the Flare Gun's and Grapple's
  34, the Freeze Ray's handle 20). Read them off a side view of the model with a
  grid (the hold's points sat in the trigger guard on the Freeze Ray and at the
  end of the wire stock on the Machine Pistol until 2026-11-06).

### Grips auto-fit (owner, 2026-11-18)

The owner: "How can we avoid having to fine tune all these grips custom to the model? ... I would still want to ensure
bullets come out of the gun properly (especially in 3rd person)"; answer "1a 2a autofit plan". The plan, as built on
`wip/grips-autofit`:

| | What is automatic | What is measured | Pass mark | Hand-tuned only when |
|---|---|---|---|---|
| **1. First person** | Every character wears the **universal first-person arms** (`ranger_arms_m/f`) wherever first person draws arms: Arms only, and full body's fallbacks (a seat, before your character has loaded, a `body: false` character). Their colours are read off the character's own model at content build (`tools/content/arm-colours.mjs`): **skin** = the median texture colour of the skin on the hand and finger joints (a glove, a paw), **cloth** = the forearms'. The gloves take the hand's colour (since 2026-12-28; the **trim** read off the upper arms is no longer used by first person). **Full body keeps the character's own arms for now** (owner question): tried 2026-11-18, the universal arms holding the gun with the body's arms cut out left shreds of a Meshy character's sleeves at the shoulders looking down, shrinking the arms into the shoulders crushed the sleeves into shards, and shrinking only the forearms left a blob at each elbow (Croakley's shirt worst). Full body has no per-character first-person tuning (GripTune is third person only). | The same first-person grip checks as before (`characters` e2e: palms within 2 cm of their points, drawn hands on the grip). | as before | A manifest can still set `firstPerson.skin/cloth/trim` (a colour read badly), or `arms: "own"` (opt out). No per-character first-person grip tuning. |
| **2. Third person** | Each character's grip offsets (`gripLong`, `supportLong`, `gripPistol`, `supportPistol`) are **fitted from its drawn hands** (`tools/content/grip-fit.mjs`, in the game's own animator): with no offsets the hands are drawn, the error from the target measured, the points moved by it, five damped steps. The **target** is the median drawn hand position (gun axes, model m) over every character whose hold the audit passes as approved (hand-set where the owner set some, else the shared hold). Results in `content/grip-fit.json` (keyed by the model's hash), generated into `packages/shared/src/content/gripFit.generated.ts` (loaded with the first character, not with the menu: the menu's first script has a size budget) and applied under the manifest's own values. | Per character × hold (long gun: the rifle; pistol: the pistol): each hand's **error** in cm from the target, weighted by axis (shooting hand: up and ahead 1, across the grip 0.5; long gun's support hand: across and up 1, ahead 0: it slides along the handguard by design; pistol support: all 1), plus the audit's hand flags (`palm`, `off`, `open`, `back`; tools/content/grip-flags.mjs). | shooting hand ≤ 2.5 cm, support hand ≤ 4 cm, no hand flag | The audit compares none / hand-set / fitted per hold. The hand-set offsets stay in the manifest only where they beat the fit by more than 0.5 cm of summed error (`KEEP_MARGIN`); the rest are removed (`STRIP=1`). A hold over the pass mark either way is an **outlier**, listed in `summary.md` for hand tuning. |
| **3. Bullets** | Tracers and muzzle flashes start at the gun's **muzzle as drawn**: the weapon's `muzzleAt`, else the middle of the model's front-most geometry (`game/muzzlePoint.ts`; was the bounds' front a fifth above the middle). Your own shots in third person leave your character's gun (they started under your eyes) and flash on it (they didn't flash); every tracer's start settles on its gun's muzzle in the frame it first shows (`ImpactVisuals.settleStarts`, after the guns are placed). Hits still come from the aim. | The `physicsfx` e2e (`tracerMuzzleChecks`): three builds (Ranger, Ottis Crema, Iron Knight) × rifle and pistol × standing, strafing, crouched and aiming, third person (and first person): each tracer's gap to the muzzle point that frame (drift), to the nearest drawn vertex of the gun, and behind the gun's front. | drift ≤ 1 cm, on the gun ≤ 3 cm, ≤ 3 cm behind its front, never from the eyes, a flash on your gun | — |

Re-run the fit after a character's model changes (its hash in `content/grip-fit.json` no longer matches the lock):

    pnpm build && pnpm --filter @tiletrigger/client exec vite preview --port 4860
    ONLY=<ids> WRITE=1 STRIP=1 node tools/content/grip-fit.mjs http://localhost:4860 <work dir outside the repo>
    node tools/content/character-manifests.mjs

(`ONLY` fits to the committed targets; a run of everyone measures them again.) Reduce flashing applies to the
third-person flash on your own gun as to everyone's (`SAFE_MUZZLE`).

### Full-body first person (default)

Options → Display → **First person: Full body / Arms only** (`tiletrigger.firstPerson`, `graphicsSettings.ts`;
applies at once in a match). Full body draws your own third-person character (the avatar the view already keeps
loaded for third person, `hiddenSelf`) from its eyes, `FirstPersonBodyRig` in `game/firstPersonBody.ts`:
- **Placement:** the body stands where prediction has you, animated by your own motion (walk, run, sprint,
  crouch, jump; `View.showFpBody`). After the clips and the spine's aim (the spine bends by only a quarter of
  the pitch, `FP_BODY_PITCH`) the whole body is moved so the base of its neck sits `FP_NECK_BACK` behind and
  `FP_NECK_DROP` below the steady (unshaken) eye; looking down, the neck goes further back, as a tipping head
  carries the eyes out over the chest, so you see your chest, legs and feet, never down the collar.
- **Head:** the neck joint is scaled to nothing each frame (head, hair, hats and anything skinned to them go
  with it), meshes wholly on the head aren't drawn, and a colourless ball where the head would be casts its
  shadow.
- **Hands:** the gun is the same viewmodel as before (bob, recoil, ADS, reload dip, switch timings untouched);
  the body's hands grip it by IK (`gripExternal`), each shoulder starting from its own place on the body and
  coming forward only as far as the arm needs. Copies of the forearm, hand and finger triangles (same skeleton
  and material) are drawn in rendering group 1 with the gun, so the hands never clip into a wall the gun is
  drawn over; the rest of the body is in the world (group 0). A free hand (knife, axe) hangs at your side.
- **Head cut:** `headless` hides the meshes wholly on the head and draws a copy of each mesh partly on it
  without what is on the head or (bind pose) above the base of the neck: a Meshy character is one mesh, its hat
  and collar included. The skin that ran up to the head runs in to the base of the neck instead, so the collar is
  closed and you never look through the body to the ground. A character whose model still fills the view
  (Grizzelda's hat brim) opts out in its manifest, `firstPerson.body: false`, and keeps the arms.
  Shoulder pads (skin on the clavicle or upper arm well out from the upper arm's bone, near the shoulder: the
  Knight's pauldrons, but thick sleeves too) are drawn in to `PAD_OUT` from the bone, not cut: a cut left the
  sleeve open. The copy is lined (each triangle also drawn from behind), so a folded sleeve or an open trouser leg
  shows cloth and not the ground; the forearms drawn over the world are not lined. Measured on every look with every gun: docs/verify/2027-01-01-full-body-whole.
- **Shoulders:** a shoulder that must come forward to reach the gun first rolls its collarbone (up to
  `FP_CLAVICLE_MAX`), then the joint moves the rest (which stretches skin, and that's in view looking down).
- **When:** only while the camera is your own eyes. In a vehicle seat, the kill cam, spectating, third person
  or before your character has loaded it falls back to the arms below (built only when needed); scoped, the
  body is hidden with the gun.
- **Check:** `?mode=grips`, `__grips.pose(look, weapon, 'body')`, then `__grips.look(pitch, { speed, stance,
  drop })` (game pitch: + looks up) and `__grips.miss()`; the `characters` e2e flow checks palms in this view.

### Long melee in first person (owner, 2026-11-22)

The owner: the Katana, Scimitar, Baseball Bat and Battle Axe "show only the blade in first person, the hands below the
frame". Placed by `viewOffset` like a gun, a long weapon's grip sat at the eye's depth, out of view. `game/meleeView.ts`,
one rule for every long melee weapon, nothing per weapon:
- **Which:** a melee weapon whose `hold.grip` is 0.2 m or more behind its model's middle (`LONG_MELEE_GRIP`; the knife's
  is 0.1, the tools' less). Its measured length (the model's front end, from the viewmodel's bounds) picks a blade, bat
  or axe, or a **polearm** (over 1.2 m ahead of the grip, `POLE_REACH`: the Spear).
- **Placement:** by the grip, not `viewOffset`: the grip goes low in the lower right of the view and the weapon is
  turned about it. The middle of the view stays clear.
  - **A blade or bat** (owner 2026-12-03, "held in the right hand upright", after a reference picture he sent; it read
    as a poke when it leaned out toward the crosshair): a ready guard, the hand at the bottom edge about four fifths
    across (barely shown), the blade nearly upright (`BLADE_UPRIGHT`: the top leaning a little in toward the middle and
    a little away) and reaching most of the way up the view, the edge forward and the flat turned a little toward you.
    A blade's keys lay its edge along the model's x; a model wider in y than in x (the Scimitar's) is turned a quarter
    about its length (`edgeAlongY`, measured from the viewmodel's bounds) so its edge leads too.
  - **A polearm** (the Spear; owner 2026-12-03): low in both hands, the rear (right) hand at the lower right, the front
    hand ahead on the shaft in the lower middle, both in view, the shaft forward across the view and a little up,
    the head ahead just below the middle.
  - **A two-handed haft** (the hold's `haft`: the Battle Axe; owner 2026-12-03: by the end of its haft alone it "reads
    as a stick"): both fists on it, the right low at the lower right, the left above it, the haft raised and leaning
    in so the head shows above the hands, right of the middle, turned so its blade's face shows (`HAFT_REST`). Its swing
    keeps both hands on: the head drawn up over the right shoulder, then chopped down ahead.
  - Poses between keys turn the shortest way (quaternions), not angle by angle.
- **Hands** (`firstPersonHold`; owner 2026-11-30, "Melee weapons held like guns"): a blade or bat in the shooting hand
  alone, on `grip`; a polearm two-handed, the support hand 30 cm ahead along its shaft, held as a long gun's hands are
  (the support hand cups from below); a two-handed haft in a fist each side of it (meleeFist.ts `haftFist`: palms in,
  the fingers round its front, thumbs over them; until 2026-12-30 it was held as a polearm, both hands open along it).
  Both views (arms only and full body). The knife (not long) keeps its `viewOffset`.
- **A shield beside a blade** stays where "The shield arm" puts it (lower left, rim edge-on toward the middle); the
  owner's reference shows it bigger and closer, face on: not changed here (it is the shields' own place and turn).
  Since 2026-12-04 it faces out (its inside toward you) and tucks out of the blade's swing (docs/ARSENAL.md).
- **The fist on a one-handed handle** (owner, 2026-12-04: the right hand's fingers were mangled on the sword; his
  references, a gloved hand closed round a sword's handle and a hand drawn as a box with the four fingers stacked round
  the handle, the thumb over them): a one-handed melee hold (`melee` with no `support`: blades, the bat, a shield's grip
  bar) is no longer turned as a gun's grip (fingers along the barrel, which laid them straight up the handle). The hand
  goes beside the handle, palm toward it (a blade's: from the model's +y side, outward as the blade is turned), the
  fingers across it toward the edge and a little up it (`MELEE_DIAGONAL` 0.6 rad: the handle across the palm from the
  index's root to the heel), closed round it, the thumb laid over the front of the first two fingers (game/meleeFist.ts
  `meleeFist`, characterAnimator's gripPlaced). From the eye, behind and above, you see the back of the hand and the
  knuckles round the handle, the blade rising from the top of the fist. A blade turned a quarter about its length
  (`edgeAlongY`) gets the same fist in the view (the hold's `edge: 'y'`). The rest hand sits 5 cm higher than on
  2026-12-03 (`BLADE_REST`), so the fist shows with its wrist at the bottom edge. The grip check (handProbe `gripReport`, the
  `characters2` flow) measures a fist's fingers and palm against meleeFist's, not a gun's.

### Melee holds (owner, 2026-11-30)

The owner: Emir Tariq held his scimitar two-handed straight out like an aimed pistol, Lancer Mei the spear like a rifle;
"nobody holds the sword/axe or spear properly". Third person and Character Select now hold every melee weapon in a
guard (`game/shieldArm3p.ts`, installed by the match's view; Character Select loads it when its hero holds a melee
weapon or wears a shield, so the menu's first load keeps its budget):
- **Two-handed haft** (`HAFT_GUARD_3P`, the Battle Axe; 2026-12-30, until then as a blade, its left palm open beside it):
  carried across the body, the right fist by the right hip, the left ahead of it on the haft (its shoulder forward, then
  slid back until the arm reaches, as the spear's), the head before the left shoulder, below the face.
- **Blade** (`BLADE_READY_3P`): the right hand at the waist, a little forward and out (from the right shoulder,
  in the arm's reach), the arm bent, the blade tipped up about 57 degrees and turned in across the body; the left arm
  hangs free by the thigh (`FREE_ARM_3P`). Beside a shield the hand is lower and the blade less raised
  (`BLADE_GUARD_3P`), the shield arm as "The shield arm" places it.
- **Spear** (its hold's `support`: the front hand's place on the shaft, 42 cm ahead of the grip): two-handed and low
  (`SPEAR_GUARD_3P`), the rear (right) hand by the hip, the shaft forward across the body and up, the point ahead. The
  front hand takes the shaft as a long gun's takes its handguard (hold D, owner, 2026-12-24): its shoulder comes
  forward, then the hand slides back from `support` until its arm reaches, softly and never past the shaft's nearest
  point (`slideBack`). Before, it reached for `support` alone and stood 11 cm off the shaft on the usual character.
  Who it sets further off keeps the older one (`SPEAR_KEPT`, `SPEAR_GUARD_KEPT_3P`): fourteen characters, two of Dog Tag
  Doyle's outfits, Sir Galloway, and an NPC's mannequin. Checks: `packages/client/test/spearHold.test.ts`
  (`SPEAR_HOLD=all`: every look, outfits too, both holds, and who is worse off with D: run it for a new body); docs/design/characters/cq01-spear-hold/. Beside a shield the right hand alone, underarm (`SPEAR_SHIELD_3P`; since 2026-12-14 in a fist, the hand up and forward: `SPEAR_SHIELD_FIST_3P`, docs/ARSENAL.md, "Wrists on melee weapons").
- The guard follows the body's facing and a third of the aim's pitch (carried, not aimed); walking and running keep it;
  a swing lets go of it (its clip plays, the weapon in the hand) and comes back to it. An axe's keeps both fists on
  the haft (`HAFT_SWING_3P`: back over the right shoulder, chopped down ahead), the clip turning the body under it.
- **Sizes:** each melee model is built to its real length (content/guns.json `length`: Spear 2.0 m, Katana 1.0,
  Battle Axe 0.8 (about 1 m with its head), Scimitar 0.9, Baseball Bat 0.86, Gladius 0.66, Knife 0.3; `meleeHolds.test.ts` pins
  them) and takes the body's size as any held item does (a small body's spear is 0.78 of it).
- **Swing** (a pose curve over the strike in `meleePlacement`, at most 0.5 s): a blade winds up over the shoulder and cuts down and
  across to the lower left, then comes back; a polearm draws back and thrusts. The old jab (the weapon nosing down,
  away from the eye) is gone for these. Nothing flashes: only the weapon moves (Reduce flashing).
- **Draw:** the match's raise brings it up from low on the right shoulder. A switch away is instant, as for every weapon
  (no put-away pose: switching stays fast).
- **Third person** is unchanged: the weapon rides in the right hand (`style: melee`).
- **Checks:** `packages/client/test/meleeView.test.ts` (both hand points inside the view at rest for any length; the
  swing and draw return to rest); the `characters2` e2e flow (`drawnHands`): for each long melee weapon, arms only and
  full body, both hand joints on screen (`__grips.handsOnScreen()`), both palms within 2 cm of their points and the
  shooting hand drawn round the handle. On the grip page `__grips.fpSwing(u)` and `__grips.fpDraw(raise)` hold a
  swing or draw for pictures.

### First-person arms (Arms only, and full body's fallback)

Your own view shows your look's arms holding the viewmodel:
- **Which arms:** the arms part of your look. Under a sportswear top it's `athlete_fparms_m/f`, bare arms cut from the base body for this view only.
- **Whole-body characters** (the Meshy characters, `content/characters`) wear the **universal arms** (since 2026-11-18, grips auto-fit): `ranger_arms_m/f` on the shared rig, sleeves dyed and hands tinted with the colours read off the model (`content/grip-fit.json` `arms`; a manifest's `firstPerson: { skin, cloth, trim }` overrides any of them, `arms: "peasant_arms_f"` another part). `firstPerson: { arms: "own" }` opts back into the character's own forearms and hands, `<id>_fparms.glb` (still built: cut from the same model, the elbow half of each forearm dropped, sleeves pulled in towards the bone, hands a little smaller), on the character's own fitted skeleton.
  Those colours are what is drawn (ARMS-RUST, 2026-12-28; `content/dye.ts`): the hands' tint is divided by the hands' own picture, which is skin already; sleeves and gloves are shaded against the arms' own part of the outfit's picture (`ARM_PICTURES`, measured again by tools/content/test/arm-pictures.test.mjs); the female arms leave the ranger's bracers off. Before and after for all 234: docs/coordination/2026-12-28-arms-rust/README.md.
- **Placement:** they hang from the camera at the character's own size, the body a little behind the eyes. While a gun is held, the shoulder joints are set from the view, not from the character's build (a hunched cat's would sit in front of the eyes): beside and below the eye (`FP_SHOULDER` in characterAnimator.ts), so the forearms rise from the bottom of the screen. A shoulder comes forward toward its point on the gun as far as the arm needs to keep a natural bend (only the off-screen shoulder region stretches); the support hand first slides back along the handguard (no nearer the grip than 12 cm) before the shoulder comes further. A hand with nothing to hold (a knife) hangs out of view.
- **Grip:** the gun keeps its tuned viewmodel placement, with bob, recoil and the reload dip. `gripExternal` IKs the palms onto its grip and support points with the same solver as third person; on a long gun the support hand is turned to cup the handguard from below (palm up, fingers round its far side). `window.__grips.miss()` in `?mode=grips` says how far each palm ended from its point (the `characters` e2e flow checks large guns).
- **A pistol in first person** (both views; `PISTOL` in characterAnimator.ts, owner 2026-11-05: "looks as if their
  fingers are just pinching the grip"): the grip sits deep in the shooting hand, the web of the thumb high on the
  backstrap, the fingers round the grip, the support hand round the shooting hand.
  - Each hand is turned about its palm so its knuckle line (index to little finger) runs down the grip at the gun's
    `rake` (the support hand's 18° further, canted forward), so the fingers close round the grip rather than up
    across it; the shooting palm faces in against the grip, the support palm in against the shooting fingers.
  - Each hand is set by its knuckles, not its palm point: the middle of the shooting hand's knuckle line goes 2 cm
    ahead of `grip` (a hand longer than 9 cm from wrist to knuckles goes further round, so its palm stays on the
    backstrap), the support hand's 1.5 cm ahead of and 1 cm below `support`, its palm 1.1 cm further in (first
    person only: `support` is third person's too). Set by the palm point, the knuckles stood 2-3 cm ahead of the
    front strap and the fingers closed round the trigger guard.
  - The fingers close until the middle fingertip is round on the grip's far side, no further (the shooting hand's
    past 2.2 cm left of the grip's middle, the support hand's past 1.5 cm right of it); a full close on
    top of the clips' bend folded them back into the palm.
  - The thumbs lie along the frame (each straightened most of the way, the support thumb forward along the left side).
  - **Patton's sidearm (owner, 2026-12-05: "the gun floats over a flat hand"; fix batch 2026-12-05f), for every
    two-handed pistol and revolver in both views:** the fingers close until the middle fingertip is round the far side
    *and no further ahead than the front strap* (`wrapFront`, `supportFront`; `wrapClose`): by the far side alone a long
    or thick hand's fingers counted as round the grip while they reached across ahead of it, a hair closed (Patton's
    shooting hand closed 0.15 of its curl, the universal arms' none), so from the eye they lay flat under the gun. A
    thick hand's palm offset (half its measured thickness) left its knuckles 3.4 cm out from the grip's middle, too far
    for its fingers to reach round: the shooting hand now comes in until its knuckle line is no more than
    `knucklesOut` (2.4 cm) out. The hand sits 1.4 cm higher (`knuckles` up: the web of the thumb under the slide, the
    grip in the palm), the support hand up and in round the shooting fingers (`supportKnuckles`, `supportShift`), and
    the index is a trigger finger laid along the frame over the trigger guard (`triggerFinger`), not closed round
    the grip with the others. Measured on the grip page (`__grips.drawn().wrapR`, the share of the shooting hand's
    skin past the grip's middle): Patton full body 0.39 to 0.54; the nine worst pistol support grips of
    content/grip-fit.json (Axolotl, Magma Juggernaut, Wacky Shark, Octobuddy, Penguin King, Gargoyle, Baseball Bot,
    Wind-up Bot, Gym Frog) 0-0.59 to 0.32-0.66. Third person and Character Select since 2026-12-09 ("A pistol in third person"). `__grips.fingers()`
    lists each finger joint in the gun's axes; `__grips.outside(alpha, { radius })` looks at the hands close up.
  - **Skin between the fingers (owner, 2026-12-06: "the off hand's fingers cut through the grip as jagged
    skin-coloured shards"; fix batch 2026-12-06b):** a Meshy hand's fingertips are often one surface (the simplifier
    joins them, or the download never split them), so triangles run from one finger's last joint to the next one's.
    The clips' pistol hold already holds the index apart, and the trigger finger lays it along the frame while the
    middle finger closes round the grip: Cai's index-to-middle skin stretched to 9 cm, a needle through the trigger
    guard seen beside the support hand (a quarter of the roster had some: the index and middle fingers, a laid thumb,
    a support hand's crumpled curl). `game/skinGuard.ts`: `handSeams` finds once per mesh and hand the edges whose ends
    different fingers (or a finger and the palm or forearm) hold; after each step of the hold (the close and thumb, then the
    trigger finger) `easeChains` measures them as drawn (skinned on the CPU, the hand's drawn scale counted), and a
    seam over `SEAM_STRETCH` (2.2) times its length and longer by `SEAM_EXTRA` (0.12) of the hand eases the fingers on
    it back toward where they were (the trigger finger toward the middle finger's turn, closed with the others), as
    little as mends it. Hands with separate fingers keep the whole pose. Test `skinGuard.test.ts`. Across the 63 looks
    that had any, needles of 5 cm or more went from 37 looks to 17; what is left is not between fingers: a support
    wrist bent past what its skin allows (Shiba, Pirate Captain, Tasmanian Devil: palm to forearm) and a thumb's base
    twisted within its own weights (Boxduck, Space Marine), both from the hand's turn rather than a finger's.
  - **The support palm on the shooting fingers (the same report: what the owner saw as "the off hand's fingers cut
    through the grip"):** from the eye, the jagged skin-coloured shards on the grip's left were the shooting hand's
    middle, ring and little fingertips, closed round to the grip's far side (`PISTOL.wrap`) and cut by it, left in
    view because the support palm stood a centimetre or two out from them (its place set by the support point and a
    fixed `supportShift`, whatever the hands' sizes). After the shooting hand closes, the support arm is solved, the
    skin is read as drawn (`skinGuard.ts` `skinPoints`/`skinReach`: the shooting fingertips' least reach along the
    gun's right, the support palm's (`hand_l`) most) and the support hand moved across by the difference, at most
    `PISTOL.supportOnTips` (2 cm) either way, and solved again: its palm lies on the fingertips and hides them.
  - **What the guard costs (2026-12-07, docs/perf/2026-12-07-hands-cost.md):** the seams and the palm are measured a
    few dozen times a frame (each step of the hold, a binary search on a torn one), so a measure must be cheap: the
    skin points are packed once per mesh (`SkinSet`: each influence's joint, bind place and weight, flat) and each
    joint's world matrix is read once a measure (`drawnInto`), not once per point and influence; the mesh's vertices
    are read once per mesh and hand (`skinGuardWork` counts it; `skinGuard.test.ts` holds the shape). As first landed,
    each point read its joints again through `freshWorld`, under the arms-only view's camera the forced compute of the
    whole chain: your own first-person pistol cost 9 ms a frame on an M1 Pro (owner's recording, 2026-12-07).
  - **Seam lines on the arms (the same report: "thin blue lines on the back of the hand"):** a Meshy colour map is
    charts packed edge to edge with no gutter, and the build's simplifier straightens each chart's ragged border, so a
    triangle along it covers a sliver of the chart next door (Cai's blue jeans beside his wrist's skin, under a long
    elbow-to-wrist triangle), drawn as a thin line. First person puts the forearms and hands a few centimetres from
    the eye. `tools/content/arm-seams.mjs`, for every triangle with a corner on the forearm, hand or fingers (what first
    person draws): where it truly overlaps another chart along a sliver, its corners on the chart's border move in
    toward the chart (a quarter texel at a time, at most 4 from where they were built) while that frees texels the
    other chart covers. What that can't reach (a notch in the border under a long edge, Cai's wrist and the back of
    his hand) is painted over: only texels within 1.5 of the chart's border (`BAND`; deeper is the chart's own
    pattern) and up to 2 past its edge (`SPILL`: the smaller mip levels blend those in), of a colour far from the
    triangle's own and close to paint just outside the chart, that no other chart draws, each with the triangle's own
    nearest texel. Only on a plain surface: a triangle whose texels away from the border stray more than `PLAIN` from
    its colour (a duck's stripes, a cheetah's spots) is left alone. The colour map is encoded again
    in its own format (the body's KTX2 as built, the `_fparms` file's JPEG). The mesh, skin and grips stay. Each
    look's body and its own first-person forearms (`_fparms`, worn with Arms only). Run it after building or
    re-texturing a character: `node tools/content/arm-seams.mjs` reports, `WRITE=1` writes (and saves the lock and
    the grip fit's model hash after each file; `NOLOCK=1` doesn't, for runs side by side on separate `ONLY=` lists,
    then `REHASH=1` brings the lock and the fit to the files), then `pnpm content:rebuild` for the provenance. Test
    `tools/content/test/arm-seams.test.mjs`.
  - Tune it live on the grip page: `__grips.pistol({ knuckles: [right, up, ahead], wrap, supportShift, ... })` (model
    m, the gun's axes; returns the whole tune), then `__grips.pose(...)`. Third person and Character Select take the same tune ("A pistol in third person").
  - Only a two-handed pistol grip (a `support` point) is held this way. A one-handed `pistol`-style hold, the Spear's
    shaft or the Medkit's and Medi-Beam's handle, keeps the close it had before (turned and closed as a raked grip,
    their fingers stood straight off the shaft and the handle; the grip audit's Spear and Spin Gun pass, 2026-11-06).

**A pistol in third person** (owner, 2026-12-08, two Character Select pictures: Patton with the Heavy Revolver and the
pirate with her pistol, side on: "both hands clasped under the gun, the grip not in the right palm, the gun floating
above and ahead of the hands"; fix batch 2026-12-09). Every two-handed pistol and revolver (a `pistol` hold with a
`support` point: the Pistol, Heavy Revolver, Gilded Pistol, Hand Cannon, Pulse Pistol, Flare Gun, Freeze Ray,
Flintlock Pistol, Laser Blaster, Covert Pistol, Duty Pistol, Heart Seeker, Hornet, Builder), on Character Select
and in third person in play (`holdPistol3p` in characterAnimator.ts):
- **The cause.** Third person kept the clips' hold: a measured hand was turned with its fingers straight ahead along
  the barrel (`gripHand` 'grip', made for long guns) and the gun set on that palm by the middle of the hand's width,
  the fingers closed a share of their curl toward the grip point, the support hand under it palm up. So the grip
  stood on a flat palm ahead of the fingers and both hands sat clasped under the gun, worst on a long, steeply raked
  grip set deep in the model (the Heavy Revolver's 26 degrees, the Flintlock's 30 and 23 cm back), and the fitted
  offsets (`gripPistol`, `supportPistol`, content/grip-fit.json) had been fitted to that hold: its target was the
  median of everyone's flat hand (the shooting hand's skin 2.4 cm ahead of the grip point, the support hand 2.8 cm
  under it and 2.3 cm to its right). The first-person fix of 2026-12-05 never ran here.
- **The hold.** The gun is placed where the clip's shooting palm is (as before, and `holdPistol` still moves it for a
  broad build), then the hands are put on it as first person puts them (the same `PISTOL` numbers): each hand turned
  onto the gun, its knuckle line down the raked grip, the shooting hand set by its knuckles at the front strap with
  its palm on the grip's right side and brought there by the arm IK; the fingers close round to the grip's far side
  and no further ahead than the front strap, the index lies along the frame over the trigger guard, the thumb along
  the frame; the support hand on the grip's left, its collarbone rolled toward the gun first where the arm is short
  (a broad build's fell up to 20 cm short), its fingers round the front of the shooting hand's. The look's fitted
  `gripPistol`/`supportPistol` are not read by this hold (first person never read them); a one-handed `pistol` hold
  (the Medkit's, the Medi-Beam's) keeps the clips' hold and its offsets. The pistol fit's target in
  tools/content/grip-fit.mjs is still the old hold's: a re-run of the fit for pistols measures against it, and its
  pistol offsets go unused by these guns.
- **Skin guard and cost.** The guard between the fingers (`skinGuard.ts`) runs on a body shown close, alone
  (`closeUp`: Character Select's hero, the grip page), not on a match's crowd. Held fully, a hand's finger pose on the
  gun doesn't change, so the fingers are closed afresh every 8th evaluation (`FINGERS_FULL_EVERY`) and kept between
  (`closeKept`; the animation LOD's cached and coarse details keep them too). Measured on the grip page (SwiftShader,
  the animators' after-clip ms a frame, 12 extra bodies at full detail): per body holding a pistol 0.19-0.22 ms before
  and 0.19 after (Dale, Pistol), 0.19-0.20 and 0.20-0.21 (Patton, Heavy Revolver), a rifle's 0.24-0.29 for scale;
  the Character Select body alone 0.45-0.49 ms before, 0.50-0.53 after. Your own first-person hold is untouched.
- **Measured** (`__grips.drawn()`, Character Select's pose; `atR`/`atL` in cm right, up, ahead of each point): Patton
  and the Heavy Revolver, shooting hand -1.0/-0.3/+2.4 to 0/+1.3/+1.3, support +3.0/-3.0/+0.9 (on the gun's right,
  under it) to -2.6/-0.1/-1.8 (on its left, round the shooting hand); the same shape for the pirate (Flintlock,
  Gilded Pistol) and Dale (Pistol). The nine worst pistol support grips of the fit (Axolotl, Magma Juggernaut, Wacky
  Shark, Octobuddy, Penguin King, Gargoyle, Baseball Bot, Wind-up Bot, Gym Frog): support hand 3.7-13 cm from its
  point (Axolotl's short arms 13, Magma Juggernaut's 9.5; the rest under 7.5), every shooting palm in against the
  grip (`sideR` 0.90-1.00). Pictures: `docs/pictures/grip-3p-*.jpg` (before and after, Character Select's side view
  and close on the hands, third person in play).
- **The trigger, the strap and the backstrap** (owner, 2026-12-09, after the first pictures: "her hand closes over the
  butt end of the grip; the trigger guard and trigger sit a whole hand-length ahead of her fingers"; then "none of the
  14 is right"). The target for every pistol and revolver: the web of the hand high on the backstrap under the
  hammer or slide; the middle, ring and little fingers round the front strap below the guard; the index's pad on the
  trigger or straight along the frame within about 1.5 cm of it; the support hand over the shooting fingers.
  - *Second cause.* The hold seated the hand by its finger **joints** and closed them by joint turns. On the Meshy
    rigs those joints don't lie in the skin: Patton's and the pirate's four skinned fingers all follow the middle
    finger's chain (a mitten; the joints 4-6 cm toward the thumb from the skin), the thumbs are skinned rigid to the
    hand, Dale's finger skin starts in the palm about 4 cm before his finger joints. Seated by joints, the skinned
    fingers hung under the grip with the guard a hand ahead. And the guns' hold points were the grip's middle or its
    butt (first person's), with nothing saying where the trigger is.
  - *Gun points.* Each of the 14 guns' hold carries `trigger` (the trigger blade's face), `strap` (the front strap just
    under the guard) and `web` (the backstrap's top, under the hammer or slide), model metres, read off a side
    rasterization of each model (the guard's hole, the blade in it, the strap under the guard's bar, the rear
    silhouette's most forward point under the slide; the Builder's set by eye). Validated in tools/content/weapons.mjs
    and generated with the weapons. First person doesn't read them, and `grip` is unchanged (first person's).
  - *The hold by the skin.* Third person places the gun by `palmAnchor` (between strap and web) and, where the gun has
    the points, aligns, seats and closes the hand by **marks on its skin** (`handProbe.handMarks`: index, middle and
    little finger roots and tips and the web, each a few skin points drawn from the joints' matrices like the skin
    guard's; the roots at the finger joints' distance along the hand): the index-to-little line down the raked
    strap; the index root on the frame's right at the trigger's height up the strap line, the web drawn half way
    to the backstrap point (only on a hand whose index is skinned to its own joints: on Patton's mitten it pulled the
    fingers off the trigger); the fingers turned about the knuckle line till the middle tip is past the grip's far
    side and no further ahead than the strap (`closeOnSkin`, a halving search); on a hand with its own index the
    index is then turned at its knuckle, spread and bent till its pad is nearest the trigger (`padOnTrigger`, three
    golden-section searches; it runs with the fingers' close, every 8th evaluation). The support hand goes from the
    strap point (`supportFromStrap`). A gun without the points keeps the joint hold above.
  - *Measured* (`__grips.trigger()` on the grip page, cm on the drawn skin: `trigger` the nearest index skin to the
    trigger point, `tip` the index tip's centre to it, `web` the nearest web skin to the backstrap point, `middle` the
    middle root's height under the trigger). Patton, before (the first third-person hold) | after:

    | Gun | trigger | tip | web | middle |
    |---|---|---|---|---|
    | Pistol | 1.2 → 1.2 | 4.3 → 3.0 | 4.5 → 4.0 | -5.8 → -1.9 |
    | Heavy Revolver | 1.3 → 0.7 | 4.1 → 2.6 | 2.6 → 1.7 | -4.3 → -2.1 |
    | Gilded Pistol | 1.5 → 1.0 | 4.1 → 3.3 | 4.8 → 3.4 | -6.7 → -1.8 |
    | Hand Cannon | 1.0 → 1.5 | 3.5 → 3.1 | 4.6 → 4.1 | -5.1 → -1.9 |
    | Pulse Pistol | 1.2 → 1.3 | 4.0 → 3.0 | 3.5 → 4.0 | -5.7 → -2.1 |
    | Flare Gun | 1.8 → 0.4 | 4.9 → 2.9 | 4.5 → 1.9 | -4.7 → -2.0 |
    | Freeze Ray | 1.9 → 0.5 | 5.0 → 2.9 | 4.7 → 3.5 | -4.5 → -2.0 |
    | Flintlock Pistol | 8.3 → 0.6 | 11.6 → 2.5 | 6.4 → 1.5 | -5.3 → -2.1 |
    | Laser Blaster | 0.9 → 1.5 | 3.7 → 3.2 | 3.5 → 3.6 | -5.3 → -2.0 |
    | Covert Pistol | 1.7 → 1.3 | 3.6 → 3.0 | 4.7 → 3.2 | -7.3 → -1.9 |
    | Duty Pistol | 1.1 → 1.2 | 3.6 → 3.0 | 4.4 → 3.5 | -6.0 → -1.9 |
    | Heart Seeker | 0.9 → 1.4 | 3.4 → 3.0 | 2.7 → 2.8 | -5.2 → -2.0 |
    | Hornet | 2.3 → 0.6 | 5.4 → 2.5 | 3.2 → 3.5 | -4.4 → -2.1 |
    | Builder | 1.4 → 2.2 | 2.2 → 3.9 | 5.7 → 4.3 | -7.5 → -2.1 |

    (Patton's "before" index skin read near the trigger because his mitten's fingers were spread below the whole
    guard; the fingers, closed under it and on the strap, are now 2 cm under the trigger, not 4-7.) Dale (his own
    index finger): Pistol tip 3.3 → 0.9, Heavy Revolver 2.2, Flintlock 1.3, Gilded Pistol 0.7; web 4.1 → 1.7-2.8. The
    pirate's glove: Flintlock trigger 10.9 → 4.6 (tip 12.7 → 5.0), Gilded Pistol 3.9 → 3.6.
  - *After the hands repair (2026-12-09, "Hands: each finger on its own chain").* With each finger on its own chain
    the hold reaches the trigger. `handProbe` changed with it: the index tip mark is on the index's own skin (the
    skin at least half on the index chain, at its far end; on a mitten it had read the middle finger's, so Dale's
    `padOnTrigger` changed nothing), the web mark counts the thumb's first joint as hand and is taken on the index
    side (it had picked the pirate's thumb base and palm heel, and her probe found no hand), and the trigger reach
    reads the index's own skin. `holdPistol3p` and `padOnTrigger` are unchanged. Measured, cm, trigger / tip / web /
    middle as above:

    | Gun | Patton | the pirate | Dale |
    |---|---|---|---|
    | Pistol | 0.4/0.7/1.7/-1.1 | 0.9/2.2/3.4/-1.0 | 0.2/0.8/1.6/-2.5 |
    | Heavy Revolver | 1.0/1.6/1.8/-0.3 | 0.3/0.3/1.8/+0.4 | 0.4/1.4/1.6/-1.2 |
    | Gilded Pistol | 0.3/0.5/1.5/-1.3 | 1.0/2.5/2.8/-1.5 | 0.2/0.8/1.4/-2.9 |
    | Hand Cannon | 0.4/0.9/1.8/-1.2 | 0.9/1.8/3.5/-1.2 | 0.3/0.6/1.6/-2.7 |
    | Pulse Pistol | 0.1/0.5/1.7/-1.4 | 0.7/1.3/3.3/-0.7 | 0.7/0.3/1.4/-2.3 |
    | Flare Gun | 0.6/1.0/1.5/+0.1 | 0.2/0.6/2.9/+0.7 | 0.7/1.6/0.7/-0.8 |
    | Freeze Ray | 0.4/0.8/1.5/-0.6 | 1.8/3.1/3.3/0.0 | 0.6/1.4/1.3/-1.6 |
    | Flintlock Pistol | 0.5/1.0/1.8/-0.8 | 0.2/0.9/1.7/+0.2 | 0.4/0.6/1.5/-1.4 |
    | Laser Blaster | 0.3/0.8/1.5/-1.1 | 0.6/1.0/3.3/-0.5 | 0.7/0.8/1.5/-2.1 |
    | Covert Pistol | 0.4/0.9/1.5/-1.4 | 0.8/1.6/2.7/-1.3 | 0.5/0.4/1.4/-2.8 |
    | Duty Pistol | 0.4/0.7/1.5/-1.3 | 0.8/1.9/3.0/-1.2 | 0.3/0.6/1.5/-2.7 |
    | Heart Seeker | 0.4/0.4/1.7/-1.9 | 0.6/1.0/2.7/-1.5 | 1.0/0.6/1.1/-3.0 |
    | Hornet | 0.4/0.5/1.5/-1.3 | 1.5/2.8/3.0/-0.3 | 0.6/0.7/1.5/-1.9 |
    | Builder | 0.4/0.7/1.9/-1.8 | 0.4/0.7/3.5/-1.1 | 1.0/1.6/1.0/-2.7 |

    The index pad is within 1.5 cm of the trigger on all 14 guns for Patton and Dale and on 12 for the pirate (Freeze
    Ray 1.8, Hornet 1.5); the middle finger is under the trigger but for the pirate's Heavy Revolver, Flare Gun and
    Flintlock (0.2-0.7 cm above: her glove's middle finger is wide). First person (`pistolWrap`) and the rifle and
    sword holds are unchanged by the repair (looked at on Patton and the pirate). Pictures:
    `docs/pictures/grip-3p-sheet-triggers-{patton,pirate,dale}-after.jpg` (every gun, right and left),
    `hands-cs-side-patton-revolver.jpg` and `hands-cs-side-pirate-flintlock.jpg` (Character Select, side),
    `hands-patton-rifle-sword.jpg`, `hands-rifle-sword-close-before-after.jpg` (rows 1-2 before, 3-4 after),
    `hands-roster-pistol.jpg` (12 characters with the Pistol).
  - *Second round (2026-12-09: the pirate's spikes, Dale's thumb, a bigger gun).*
    - *The spikes under the pirate's grip* were her fingertips, not torn skin: the support hand's fingers and the
      shooting ring and little fingers stood straight out below the grip (her glove's fingers are long, and the close
      stops when the middle tip passes the grip). `bendTipsIn` now bends a finger's outer joints in (at most 0.9 rad
      each, a halving search) until its tip is within 1.2 cm of the planes it wraps (the grip's far side for the
      shooting hand; the cup and the front of the shooting hand for the support hand), and keeps the old pose where
      that is no better. Joint blends wider at the knuckles were tried and changed nothing.
    - *The white line on the back of her glove* is in its texture (gone with the texture off; faintly in the
      pictures from before the repair), as is the blue mark on Dale's hand: not the skin or the weights.
    - *Dale's thumb* had its tip on the hand joint (see "Second round" under "Hands"); both shooting thumbs now point
      at a spot beside the frame's left side above the trigger (`PISTOL.thumbAtR`, [-2.2, 1, 1] cm from the trigger in
      the gun's axes) and the support thumbs at a spot ahead of it (`thumbAtL`), rather than along a fixed direction.
      Dale's right thumb tip: 1-3.3 cm above the trigger, 0.4-2.9 cm to the frame's left (it was 10 cm up along the
      slide).
    - *A held gun drawn bigger* ("A held gun drawn bigger" below): 1.15.
    - Measured with the gun at 1.15 (cm on the drawn skin; trigger / tip / web / middle as above):

    | Gun | Patton | the pirate | Dale |
    |---|---|---|---|
    | Pistol | 0.3/0.8/1.8/-0.9 | 0.5/0.7/5.1/-1.8 | 0.6/1.3/1.7/-2.4 |
    | Heavy Revolver | 1.1/1.7/2.0/0.0 | 0.3/0.4/3.7/-0.7 | 0.9/1.8/1.5/-1.1 |
    | Gilded Pistol | 0.3/0.8/1.6/-1.1 | 0.5/0.7/4.5/-2.2 | 0.6/1.3/1.3/-2.7 |
    | Hand Cannon | 0.5/0.8/1.8/-1.0 | 0.5/0.7/5.1/-2.0 | 0.2/1.1/1.6/-2.5 |
    | Pulse Pistol | 0.3/0.7/1.7/-1.1 | 0.2/1.0/4.9/-1.8 | 0.3/1.0/1.4/-2.2 |
    | Flare Gun | 0.8/1.5/1.9/+0.4 | 0.3/0.6/4.8/-0.3 | 1.3/2.0/1.0/-0.7 |
    | Freeze Ray | 0.9/1.5/1.7/-0.3 | 0.2/0.7/5.2/-1.1 | 1.2/1.9/1.5/-1.5 |
    | Flintlock Pistol | 0.7/1.1/1.8/-0.4 | 0.5/0.6/3.6/-1.0 | 0.5/1.2/1.3/-1.3 |
    | Laser Blaster | 0.5/1.0/1.6/-0.8 | 0.3/0.6/4.9/-1.6 | 0.5/1.4/1.6/-2.0 |
    | Covert Pistol | 0.6/1.0/1.5/-1.2 | 0.3/0.9/4.3/-2.1 | 0.3/1.1/1.2/-2.7 |
    | Duty Pistol | 0.3/0.7/1.6/-1.0 | 0.4/0.7/4.7/-2.0 | 0.3/1.1/1.4/-2.5 |
    | Heart Seeker | 0.3/0.4/1.6/-1.6 | 0.5/1.3/4.1/-2.4 | 0.5/1.0/0.9/-2.9 |
    | Hornet | 0.7/1.0/1.6/-1.0 | 0.4/1.3/4.7/-1.5 | 0.6/1.3/1.4/-1.9 |
    | Builder | 0.4/0.7/1.8/-1.5 | 0.5/1.2/4.9/-2.2 | 0.9/1.8/1.1/-2.6 |

      The index is within 1.3 cm of the trigger on all 42 (the pirate's within 0.5 on every gun; Dale's Flare Gun
      and Freeze Ray 1.2-1.3). The pirate's web now reads 3.6-5.2 cm (1.7-3.5 before): the same at scale 1 (3.9-5.5),
      so it comes with her thumb's skin, grown whole this round, which the web mark no longer counts as web; the hand
      is seated as before in the pictures.
  - *Known left.* The pirate's web measure above. Small faceted knuckles under Patton's support hand. The snowman's
    right mitten tears in the hold (white slivers; it did before, with a larger flap). The Builder's points were set
    by eye on an odd grip.
  - *Pictures:* `docs/pictures/grip-3p-sheet-triggers-{patton,pirate,dale}-after.jpg` (every gun at 1.15, right and
    left), `grip-3p-sheet-gloved.jpg` (Crew Alchemist, Crew Mechanic, Shiba, Tasmanian Devil, the snowman, the pirate,
    Ryo Snapclaw, Chompers McFinn with the Pistol, close).

**A held gun drawn bigger** (owner, 2026-12-09, "1 and 2"). The roster's hands run large ("Hand size against gun size" below: median 19.9 x 10.2 cm
against a real 18.5 x 8.5) and the guns real-sized, so a pistol all but vanished in the hand. In third person a gun in
a hand is drawn `HELD_GUN_3P` = 1.15 times its model (`characterAnimator.ts`, `growHeld`, once per node, marked
`metadata.heldScale`), and every hold point on it (grip, trigger, web, strap, support, shoulder, muzzle) is read at that
size, so the hands land where they did. Tried 1.10, 1.12 and 1.15 on Patton, the pirate and Dale; 1.15 (the top of the
owner's range) is the first where the Pistol reads as a gun beside these hands. Unchanged: first person, pickups,
hit shapes and every gameplay value (the shot leaves the camera's line; the muzzle point only places the flash, the
the tracer's start, now 1.15 times as far ahead of the grip). Melee weapons and shields keep their size, and so do
long guns (CI, 2026-12-09: drawn 1.15 times, the shotgun's handguard went 3-7 cm past the support hand's reach on 11
looks, the Visitor, the Shambler, the Undead Soldier, the CRT Robot and more, and the Ragdoll's slid off its end; a long
gun's size is set by the body, its stock at the shoulder and the hand on its handguard, so growing it about any point
puts one or the other out of place; a pistol is held wholly in the hands). Character
Select draws with the same hold, so the same size. Pictures, before (1.00) and after (1.15):
`docs/pictures/gunscale-3p-select.jpg` (Character Select, the side view; Pistol, Heavy Revolver, Flintlock Pistol),
`gunscale-3p-play5.jpg` and `gunscale-3p-play15.jpg` (in play, behind the shoulder at 5 m and 15 m: the body hides
most of a pistol from there; at 5 m more of the muzzle shows past the hand, at 15 m it is hard to tell).
*The palm-in measure* (`handProbe.drawnHand`, the e2e drawn-hands checks' `sideR`): the shooting hand's flat is read
off its palm and its fingers' first bones, not the outer bones. With the fingertips bent in round the grip
(`bendTipsIn`), the whole hand's skin was as deep as it was wide and its thinnest way swung off the palm with the hand
joint unturned: the dapper's Pistol, third person, read 0.21 (0.99 without the bend; the pictures the same). The
support hand's palm-up reading (`palmL`) is as before.

**The support hand round the shooting hand** (owner, 2026-12-09: Patton's and Dale's support fingers stood straight
out ahead under the trigger guard, past the frame, on every right-side tile). *Cause:* by the gun's points the support
hand was still set as before: its knuckles seated round a support point 1.2 cm ahead of the front strap, canted 18°
past the grip's rake, and closed by `closeHand` toward planes 3.5 cm off that point. That put the index knuckle 4-5 cm
ahead of the strap at the trigger's height, the wrap's "no further ahead" plane behind the knuckles already, so the
close gave up part way and the fingers ran out ahead (index tip 8 cm ahead of the strap). *Fix* (`holdPistol3p`,
`wrapSupport`; by the gun's points only, so every character and all 14 guns): the support hand moved whole so its index
knuckle sits at the front left of the shooting fingers, under the guard (`PISTOL.strapKnuckles` from the strap; its
highest knuckle there, whichever finger's: the pirate's glove's middle knuckle stands above its index), its knuckle line
along the grip (`strapCant` 0); then each finger is laid straight from its knuckle square to the grip's line and closed
about that line (padOnTrigger's search) till its pad is as near as it gets to a spot on the grip's right
(`strapTip`, at its own knuckle's height, under the guard; a tip above `strapTipBelow` is costed). Closed about the
hand's own knuckle line, which needn't run with the grip's, the pirate's glove turned its tips up into the guard. Measured
on all 14 guns (joints, gun cm from the strap): every support joint 1.2-1.5 cm under the strap for Patton, the pirate
and Dale (none in the guard), tips no more than 3.4 cm ahead of it and round to its right on the pirate (0.8-2.3) and
Dale (1.9-2.7 but the index, 0-0.1); Patton's hand ended round the front (-0.6 to +0.7; see the turn below). The shooting hand is
untouched (the trigger table above, re-measured: the same to 0.1 cm; the index within 1.3 cm on all 42). `PISTOL.strapSupport: false` (the grip page's
`__grips.pistol`) gives the old hold for a before. Pictures (before | after, from the gun's right, left and front right;
Pistol, Heavy Revolver, Flintlock, Laser Blaster): `docs/pictures/grip-3p-support-{patton,pirate,dale}.jpg`, and every
gun from both sides `grip-3p-sheet-triggers-{patton,pirate,dale}-wrap.jpg`.

*The turn for short fingers* (owner, 2026-12-09: Patton's support fingers ended round the front of the grip, not on its
right, and from the gun's left reached a little forward). *Cause:* not long fingers but short ones for the gun: wrapped,
a finger reaches 0.9-1 of its length across from its knuckle, and Patton's middle and ring fingers are 6.5-6.8 cm (gun
cm; Abraham Lincoln's the same; the pirate's and Dale's 7-7.6, Ziggy's and Rex's 9-11.6). Shown close (Character Select,
the grip page) the support palm is moved out till its skin lies on the shooting fingertips on the grip's left
(`palmOnTips`, as in first person): every hand went out the most it may, 2 cm, its knuckles 5.5-6 cm left of the strap,
so a short hand's fingers, even laid straight, couldn't reach the grip's right. (In play, without that guard, every hand
already reached it: Patton +1.1 to +2.1.) *Fix* (`holdPistol3p`, every character): after that push the hand turns about
the gun's up at its wrist, its heel left on the shooting fingertips, so its knuckles come back round the front of the
shooting fingers by as much as its middle and ring fingers fall short of the grip's right (`strapTip`, by their measured
length times `strapReach` 0.9), never more than the push (`strapTurn`; 0 turns none); a hand long enough doesn't turn.
Support fingertips, gun cm right of the strap (index/middle/ring/little), pistol, before → after: Patton -0.2/0.6/0.7/-0.3 →
1.4/1.9/1.9/0.9 (1.4-1.5 / 1.6-1.9 / 1.4-2.0 / 0.2-1.0 on all 14), Abraham Lincoln -0.5/-0.2/0.5/0.1 → 1.5/1.5/2.0/1.3,
the pirate 1.4/2.3/1.1/1.0 → 2.3/3.1/2.0/1.5, Dale 0.2/2.2/2.2/2.7 → 0.8-1.0/2.5-2.7/2.6-2.8/2.6-3.2, Ace Squirrel
1.4-1.6/2.4/1.5-2.2/0.6-2.0; Ziggy (2.7/3.6/3.9/3.6) and Rex (2.8/1.9/3.4/3.8) unchanged. No support joint in the
guard on any of the 14 guns for any of them; the tips no further ahead (Patton 2.8-2.9 cm, was 2.9). Trigger table above
re-measured: the same to 0.1 cm. Pictures (before | after, right, left, front right): `docs/pictures/grip-3p-support-patton-turn.jpg`
(Pistol, Heavy Revolver, Flintlock, Laser Blaster), `grip-3p-support-long-hands.jpg` (Lincoln, Ziggy, Rex, the pirate,
Dale; Pistol); the `-wrap` trigger sheets above are redrawn with it. *Left:* Ignatius Slagg's (the Magma Juggernaut's)
support hand stays short on the grip's left (tips -1.4 to -5.2): his support arm doesn't reach (as before).

**Arms at a natural height** (owner, 2026-12-09: "some characters hold their arms raised up unnaturally", Ziggy,
Patton, Cai). *Cause:* a two-handed pistol in third person is placed where the aim clips put the shooting palm, and on
these bodies the clips put it 2-15 cm above the shoulder joint with the arm all but straight: the upper arms 77-94°
from hanging (level or above), the elbows level with the shoulders, the gun before the face of a short-necked or
big-headed body (Ziggy, Jolly Springjack). Not the shoulders (they are not raised by the hold) and not the IK pole.
*Fix* (`handsLowered`, every body, Character Select and play alike): the shooting palm goes no higher than a tenth of the
arm's reach under the shoulder (`PISTOL.handDrop`), along the aim's down so the barrel keeps the aim's line, and no
further from the shoulder than nine tenths of the reach (`armStretch`, back along the aim), so the elbows bend and
hang; the hands then hold the gun as before. Right upper arm from hanging, before → after (hand height against the
shoulder in cm): Ziggy 76° → 54° (+5.0 → -12.1), Patton 79° → 56° (+4.0 → -7.6), Cai 87° → 63° (+5.2 → -4.0), the
pirate 88° → 58° (+12.6 → -1.7), Abraham Lincoln (tall) 85° → 61°, Rocket Nutley (small) 85° → 63°, Ignatius Slagg
(wide, the Magma Juggernaut) 76° → 52°, Cool Hands Rex (the T-Rex) 84° → 61°, Chilly Flakes (the snowman) 74° → 58°,
Jolly Springjack (the jack-in-the-box) 96° → 64° (+15.8 → +0.4). Looking 40° up or down the hold is about as before (it
was already low looking down; looking up the hands rise with the aim). `PISTOL.armsHang: false` gives the old height.
Pictures (side and front, before | after): `docs/pictures/arms-3p-pistol-{1,2}.jpg`; in play (Patton from the game's
camera and the side, before | after; then Ziggy from the side and Cai from the side and the game's camera, before | after):
`arms-3p-pistol-play.jpg`.

- **Test:** `packages/client/test/pistolHold3p.test.ts` (a rig of plain joints with a flat hand under the gun: the
  knuckle line down the raked grip, the palm beside the grip's right side, the fingers round its far side, the index
  along the frame, the support palm on the left; and, for each of the 14 guns by its points, the index finger within
  1.5 cm of the trigger and its pad within 3.5 cm (this rig's knuckle sits nearer the trigger than a person's: its
  middle joint lands on the trigger), the web within 3 cm of the backstrap point, the middle finger's root no higher
  than the trigger and its tip past the strap; the Pistol, Heavy Revolver and Flintlock also at `HELD_GUN_3P`, the web
  then within 3 cm times the scale; the shooting thumb toward the frame's left side, not up the slide; a held gun
  scaled once, a melee weapon not; the support fingers round to the grip's right, no more than 5.5 cm ahead of the strap
  and under it, on all 14; a shooting palm above the shoulder lowered under it, one at full stretch brought back).

**Where hands are drawn:** `gripMiss` and `__grips.miss()` measure the joints. A Meshy hand needn't sit on its
joint as the rig's does (the dapper's lay a quarter turn round), so each measured hand's own frame is read off its
skin (`handProbe.skinHandFrame`) and the hand is turned onto the gun by it (`gripHand`). `__grips.drawn()` and, in a
match, `__cs.view.gripReport()` measure the drawn skin: model metres from each hand's skin to its point on the gun,
`aheadR` (fingers along the barrel), `sideR` (the shooting palm in against the grip's side: 1; its back there, the
palm facing out: -1) and `palmL` (the support palm up into a long gun's handguard, or up and in round a pistol's
shooting hand: 1; palm down or out: negative); the `characters` e2e checks them. `atR` / `atL` say where each drawn
hand's skin centre is from its point in the gun's axes (right, up, ahead) and `wrapR` the share of the shooting hand's
skin past the grip's middle on its far side (the fingers round the grip).

**Which side is the palm** (2026-11-05). A hand's flat (its thinnest way) has two sides; `skinHandFrame` takes the
palm's from the hand's joints, the first cue that speaks clearly:
1. **Handedness** (`knuckles`): fingers ahead, index knuckle on the thumb's side of the little finger's (ring or
   middle where there's no little finger), a right hand's palm is on one side of them and a left's on the other
   (worked in the mesh's own glTF space, which is right-handed; the import mirrors the world). On a download's own
   fingers these are its own knuckles; on re-fitted fingers they were placed by `hands.mjs` from its palm side.
2. **Curl** (`curl`): the finger joints bend toward the palm (only where they bend by more than about 6° a link).
3. **Thumb** (`thumb`): the thumb's tip sits on the palm's side of the flat.
4. **Measured** (`measured`): the import's palm side (`extras.hand.palmSide`).
Before, the sign came from the thumb's first joint against the wrist joint, nearly level with the flat on most hands:
on some (the Gnoll, Hyena Warrior's model) it picked the back, and the grip turn put the shooting palm out from the
grip and the support palm down (owner, 2026-11-05). `drawnHand` reads the drawn palm the same way (handedness from
the drawn knuckles), so the measures are signed. `__grips.palms()` lists each posed hand's cues (`by`, `votes`, and
`rig`: the rig's thumb-side reading in the drawn pose), `__grips.palmRule('old')` builds the next hands by the old
rule (a before/after), and the grip audit flags `palm` (`sideR` under 0.25 or `palmL` under 0, third or first
person; `PALMS=old` audits by the old rule).

To fit a new weapon, read the grip, support and butt positions off a side view
of the model, then check them in `?mode=characters`.

### Hands: each finger on its own chain (owner, 2026-12-09)

The owner held the third-person pistol fix ("A pistol in third person") until the hands were repaired: on the Meshy
auto-rigs no hold could curl a finger apart or put an index finger on a trigger.

- **The cause.** `hands.mjs` split a hand's fingers only where its gaps were clean (`GAP`); any other hand (fused
  fingers, a glove, a low-poly hand whose fingers' triangles touch) was a "mitten": all four fingers' skin on the
  middle finger's chain, its joints spread across the hand's whole width, thumb and palm heel included (so 3-6 cm off
  the fingers' skin, toward the thumb). The thumb's skin was never weighted: it stayed on the hand joint, rigid. Patton
  and the pirate: mittens, joints 4.6-6.3 cm off. Dale: three chains on his right hand, a mitten on his left (an
  automatic three-finger choice), finger skin starting about 4 cm before his joints, both thumbs rigid.
- **The fix** (`tools/content/hands.mjs`, at import and in `rehand-built.mjs`, so every build repeats it):
  - *The mesh's own fingers* (`fingerPieces`): the hand's surface (vertices welded across texture seams, `graphOf`)
    cut at levels along the fingers; the pieces above a level are the fingers as the mesh separates them, and where
    they join is the web (the knuckle line moves to a quarter of a finger below it, at most 12 % of the fingers'
    length). Pieces that overlap across (a mitten shell with fingertip shells on it: Crew Alchemist's glove) are not
    fingers and are left out.
  - *Four lanes* (`fingerLayout`): over the fingers' own width (read past the thumb, not the hand's), each piece takes
    as many lanes as it is fingers wide (a piece four fifths of a lane wide is one finger; the pirate's fused index
    and middle take two), the lanes left over go to the skin outside the pieces (a short little finger), and a hand
    with no pieces (a glove with no finger shape, a fused hand) gets four even lanes. A finger the mesh separates has
    all its skin on its chain; lanes in one piece share the skin near the line between them (`LANE_BLEND`, 0.3 of a
    lane), so fused fingers bend apart without tearing. Three lanes only with `fixes.skin.fingers: 'three'`; one
    finger only with `mitten`.
  - *The thumb* (`thumbByMesh`): from its tip (the point furthest to the thumb's side and along the hand, up to a
    fifth of the fingers past the knuckle line) the skin is grown back over the surface in rings; the thumb ends where
    a ring widens into the palm. Its skin goes to the thumb's three joints by distance over the surface (eased in from
    inside the palm), and its joints are set along it. A thumb the mesh doesn't shape (against the palm) falls back to
    the old line through the skin past the index side (`thumbLayout`).
  - *The joints in the skin*: each finger's knuckle on the knuckle line in the middle of its lane, its further joints
    along the lane's line to its tip (held inside the lane's measured stretch).
  - Recorded as before: `extras.hand.fingers` (`split`, `lanes`, `mitten`, `none`, `own`) and new
    `extras.hand.thumb` (`own` / `rigid`); content/meshy.lock.json hashes; content/grip-fit.json re-keyed to the new
    hashes (the wrist and palm measures don't move, so the fitted offsets stand). Running it again gives the same
    files.
- **The census** (`node tools/content/hand-census.mjs`; `DIR=<dir>` for a trial's output, `JSON=<file>`): for every
  hand of the 233 rigged characters, how its finger skin is shared (`split`: each finger on its own chain; `merged`:
  one chain holds it all; `N chains`; `fist`; `own`: the download's own fingers, kept), whether the thumb holds any
  skin (`rigid` under 3 vertices' worth), and whether the joints sit off the skin (each finger's middle and end
  joints' skin more than 1.5 cm from its joint line, or its skin starting 1.5 cm before its knuckle):

  | | before | after | second round (thumbs grown whole) |
  |---|---|---|---|
  | each finger on its own chain | 4 hands | 393 | 393 |
  | fingers merged onto one chain | 351 (193 characters) | 0 | 0 |
  | two or three chains | 38 | 0 | 0 |
  | fist (left closed, rigid) | 7 | 7 | 7 |
  | the download's own fingers (`own`, untouched) | 66 | 66 | 66 |
  | thumb rigid | 400 (202 characters) | 17 (7 of them fists) | 9 (7 of them fists) |
  | joints off the skin | 374 (210 characters) | 23 (19 of them `own`) | 32 (25 of them `own`, 1.5-3.4 cm) |
  | good (own chains, thumb, joints in) | 41 hands, 14 characters | 420 hands, 197 characters | 426 hands, 204 characters |

  *Left:* the fists (Master Bodhi's left, Emperor Kronax, Tik Winderly, Bricksby: closed blocks, as before); ten thumbs
  still rigid where the thumb stands beside the fingers and is taken for the index (CRT Robot l, Gears Okafor l,
  Deuce Droopwell l, Polly r, Chilly Flakes l, World War Doyle r, Gobbles Plymouth l) or is a thin bone the surface
  grows past (T-350 r, Count Bonesworth r, Matey Doyle l); four hands with one finger's joints 1.5-2.2 cm off (Baseball
  Robot r, Dredge Marrow r, Ryo Snapclaw r, Chilly Flakes r: claws and mitten-thumbs); nineteen `own` hands as their
  downloads made them. No glove was a solid lump with no finger shape: every glove and mitten on the roster (Crew
  Alchemist, Crew Mechanic, Shiba, Tasmanian Devil, the snowman's mittens) splits into four lanes. Pictures:
  `docs/pictures/hands-split-*.jpg` (the hand's skin coloured by chain: index red, middle green, ring blue, little
  yellow, thumb magenta; joints as squares; back and palm).
- **Second round (2026-12-09, the pirate's spikes and Dale's thumb).**
  - *The thumb grown whole* (`thumbByMesh`): its rings are spaced by the hand's own edge length (the median edge
    near the tip, not a fixed step) and overlap by a step, so a fine or uneven mesh no longer ends the thumb early at
    a noisy ring; a thumb that never widens into the palm ends at 0.45 of the hand's span (Dale's right). Its skin is
    weighted wherever it lies, even past the hand's core reach, where stray vertices had kept their old weights (Dale's
    right thumb tip stayed on the hand joint, so his thumb looked to lie along the slide). Thumbs fixed: T-350 r, Bonejack
    l, Zombie Soldier r, CRT Robot l, Gears Okafor l, Blobfish l, Polly r, Chilly Flakes l, Gobbles Plymouth l.
  - *Left:* rigid thumbs on Count Bonesworth r and Ryo Snapclaw l (beside the fists); joints 1.5-1.6 cm off on
    Chompers McFinn r and Ryo Snapclaw (both hands), 2.5-3.3 cm on Chilly Flakes (the snowman's mittens; his right
    mitten tears in the pistol hold, white slivers, as it did before this round with a larger flap:
    `docs/pictures/grip-3p-sheet-gloved.jpg`); 25 `own` hands 1.5-3.4 cm (downloads' own fingers, not re-fitted).
  - Regenerated with the hands: content/meshy.lock.json, content/grip-fit.json re-keyed, content/provenance.json,
    `hitboxes.generated.ts` (arm capsules' ends moved 1-3 cm on some looks; no other part).

### Hand size against gun size (owner, 2026-12-09, "1 and 2")

Measured on the grip page (`__grips.hands()` on the posed look, times the drawn scale: a joint's drawn distance over its
bind distance), right hand: **length** from the wrist joint to the middle fingertip's skin, **width** across the
knuckles' skin (index to little finger, thumb left out). A real adult hand is about 18.5 cm long and 8.5 cm wide.

- **The roster:** 230 looks measured (11 without a knuckle width: their fingers don't separate at the knuckles). Median
  19.9 cm long (+8 %) and 10.2 cm wide (+20 %). 61 within 15 % on both, 144 oversized on at least one (74 on
  length, 123 on width), 15 undersized only. Most of the oversized are cartoon animals and mascots whose mitts are
  part of their look (Ziggy's chimps, Cool Hands Rex, the snowman); among people, the knuckles run a little wide.
- **The guns** (model metres, measured on the files in `packages/client/public/models/`: overall length, height, grip
  from the web to its lowest point behind the trigger), against real ones (Glock 19 18.5 cm long, grip about 10 cm;
  Walther PPK 15.5; long-barrel revolver about 33; flintlock pistol 40-50):

  | Gun | length cm | height cm | grip cm | real |
  |---|---|---|---|---|
  | Pistol | 20 | 12.4 | 7.7 | Glock 19: 18.5, grip ~10 |
  | Heavy Revolver | 34 | 15.0 | 9.2 | long-barrel revolver ~33 |
  | Gilded Pistol | 18 | 10.4 | 5.8 | |
  | Hand Cannon | 27 | 13.1 | 7.4 | |
  | Pulse Pistol | 26 | 14.5 | 9.3 | |
  | Flare Gun | 30 | 16.0 | 11.9 | |
  | Freeze Ray | 36 | 17.3 | 11.2 | |
  | Flintlock Pistol | 56 | 13.4 | 8.0 | flintlock 40-50 |
  | Laser Blaster | 27 | 19.2 | 11.0 | |
  | Covert Pistol | 16 | 10.2 | 6.0 | PPK 15.5 |
  | Duty Pistol | 19 | 11.6 | 6.6 | |
  | Heart Seeker | 28 | 13.8 | 6.9 | |
  | Hornet | 32 | 17.4 | 10.2 | |
  | Builder | 42 | 21.4 | 13.6 | |
  | Rifle | 88 | 26.2 | | |
  | SMG | 37 | 20.6 | | |

  The guns are near real size (lengths within a few cm). No gun is undersized for a real hand; the grips are 2-4 cm
  short of a real one's (a Glock's 10 cm against the Pistol's 7.7), which the oversized hands make look smaller
  still. Hence the third-person scale ("A held gun drawn bigger", above).
- **Oversized hands** (more than 15 % over on length or width), worst first (length and width added). Picture: the
  worst six with the Pistol, `docs/pictures/hands-oversized-worst6-pistol.jpg` (the Pistol nearly hidden in the
  snowman's, Snikkit's and Jolly Springjack's hands).

  | Character | length cm | width cm | length vs 18.5 | width vs 8.5 |
  |---|---|---|---|---|
  | Ziggy Bananas | 28.4 | 19.4 | +53 % | +128 % |
  | Cool Hands Rex | 23.5 | 20.8 | +27 % | +145 % |
  | Jolly Springjack | 25.9 | 18.5 | +40 % | +117 % |
  | Scrapper Ziggy | 29.3 | 16.2 | +59 % | +91 % |
  | Chilly Flakes | 26.2 | 17.0 | +42 % | +100 % |
  | Snikkit | 21.6 | 18.7 | +17 % | +120 % |
  | Grimspire | 24.2 | 17.1 | +31 % | +101 % |
  | Egyptian Ziggy | 23.4 | 17.1 | +26 % | +101 % |
  | Napster | 21.9 | 17.7 | +19 % | +109 % |
  | Axel Gainz | 24.3 | 16.5 | +31 % | +94 % |
  | Blix Orrin | 20.8 | 17.5 | +13 % | +106 % |
  | Tetl Stonewarden | 19.9 | 17.7 | +7 % | +109 % |
  | Teddy | 25.4 | 15.0 | +37 % | +77 % |
  | Disco Operative Ziggy | 26.3 | 14.4 | +42 % | +69 % |
  | Puddles McEnrow | 25.5 | 14.6 | +38 % | +72 % |
  | Bricksby | 19.3 | 17.0 | +4 % | +101 % |
  | Baseball Robot | 22.6 | 15.0 | +22 % | +77 % |
  | Cyber Commando Ziggy | 26.1 | 13.3 | +41 % | +57 % |
  | Tik Winderly | 21.6 | 15.4 | +17 % | +81 % |
  | Det. Drake Montego | 23.9 | 14.2 | +29 % | +67 % |
  | Gobbles Plymouth | 25.1 | 13.3 | +36 % | +56 % |
  | Octo Buddy | 26.2 | 12.7 | +42 % | +49 % |
  | Polly | 26.8 | 12.3 | +45 % | +45 % |
  | Clangers | 21.4 | 14.8 | +15 % | +74 % |
  | Ninja Ziggy | 23.7 | 13.6 | +28 % | +60 % |
  | Rowdy Gnashes | 23.8 | 13.4 | +29 % | +58 % |
  | Gears Okafor | 26.2 | 12.3 | +41 % | +44 % |
  | Dr. Huego Boss | 25.2 | 12.7 | +36 % | +49 % |
  | Sgt. Samir Haddad | 19.6 | 15.2 | +6 % | +79 % |
  | Bandit | 21.8 | 14.1 | +18 % | +65 % |
  | Roman Ziggy | 23.5 | 13.1 | +27 % | +54 % |
  | Chompers McFinn | 22.7 | 13.5 | +23 % | +58 % |
  | Chad Ribbington | 23.0 | 13.1 | +24 % | +54 % |
  | The Pale Stranger | 23.6 | 12.8 | +27 % | +51 % |
  | King Guinz | 23.4 | 12.6 | +26 % | +48 % |
  | Count Bonesworth | 23.3 | 12.6 | +26 % | +48 % |
  | Coach Hank Shelton | 24.7 | 11.9 | +34 % | +40 % |
  | Gorgle | 20.3 | 13.9 | +10 % | +63 % |
  | Ace Featherstone | 22.1 | 13.0 | +19 % | +52 % |
  | Badge Burrows | 23.2 | 12.3 | +25 % | +45 % |
  | Dredge Marrow | 17.2 | 15.0 | -7 % | +77 % |
  | Space Marine | 18.8 | 14.1 | +2 % | +66 % |
  | Crushinator 4000 | 21.8 | 12.7 | +18 % | +49 % |
  | Croakley | 23.3 | 12.0 | +26 % | +41 % |
  | Vietnam Soldier Ziggy | 24.9 | 11.2 | +35 % | +32 % |
  | Cowboy Ziggy | 23.0 | 12.1 | +24 % | +42 % |
  | Field Medic Automaton | 22.5 | 12.0 | +22 % | +41 % |
  | Sgt. Mackie | 18.7 | 13.7 | +1 % | +61 % |
  | Inspector Bigotes | 21.0 | 12.6 | +13 % | +48 % |
  | Corvin Blackquill | 18.7 | 13.7 | +1 % | +61 % |
  | Rollo Splitworth | 21.9 | 12.2 | +18 % | +43 % |
  | Benjamin Franklin | 22.2 | 11.9 | +20 % | +40 % |
  | Rocco Tickwell | 19.0 | 13.3 | +2 % | +57 % |
  | Aztec Ziggy | 19.6 | 12.8 | +6 % | +51 % |
  | Botboy | 22.5 | 11.4 | +21 % | +34 % |
  | Master Bodhi | 21.5 | 11.8 | +16 % | +39 % |
  | Sully | 20.1 | 12.4 | +9 % | +45 % |
  | Spacewalker | 21.6 | 11.7 | +17 % | +37 % |
  | Jingle Tinsel | 22.1 | 11.4 | +19 % | +34 % |
  | Ricochet | 21.9 | 11.3 | +18 % | +33 % |
  | Kaiser Ironhelm | 20.2 | 12.1 | +9 % | +42 % |
  | Kix Vantharr | 23.7 | 10.4 | +28 % | +22 % |
  | Ser Godric Vale | 20.5 | 11.8 | +11 % | +39 % |
  | Fred | 18.8 | 12.5 | +2 % | +47 % |
  | Lien Vo | 24.8 | 9.7 | +34 % | +14 % |
  | Swat Team Ziggy | 20.0 | 11.9 | +8 % | +40 % |
  | Winston Churchill | 20.4 | 11.6 | +10 % | +37 % |
  | Tusk | 20.4 | 11.6 | +10 % | +37 % |
  | Shiba | 17.8 | 12.8 | -4 % | +50 % |
  | The Mechanic | 20.6 | 11.5 | +11 % | +35 % |
  | Orbo Glimmerfin | 22.7 | 10.5 | +22 % | +24 % |
  | Boogie Tuskworth | 21.1 | 11.1 | +14 % | +31 % |
  | Gladiator Ryker | 23.2 | 10.2 | +25 % | +20 % |
  | Themba Ironspear | 20.8 | 11.1 | +12 % | +30 % |
  | Ryo Snapclaw | 24.6 | 9.3 | +33 % | +10 % |
  | Kringleton | 20.1 | 11.2 | +9 % | +31 % |
  | Ignatius Slagg | 17.5 | 12.4 | -6 % | +46 % |
  | Starfarer | 22.7 | 9.9 | +23 % | +17 % |
  | Gorilla G | 17.5 | 12.3 | -5 % | +45 % |
  | Capt. Elias Harrowgate | 19.8 | 11.3 | +7 % | +32 % |
  | Rio Flyguy | 23.0 | 9.7 | +25 % | +14 % |
  | Freaky Frida | 20.7 | 10.7 | +12 % | +26 % |
  | Pfc. Danny Okerlund | 19.0 | 11.4 | +3 % | +35 % |
  | Seetah J. Chloth | 21.5 | 10.3 | +16 % | +21 % |
  | Emerald Robot | 19.8 | 11.1 | +7 % | +30 % |
  | Old Timer | 24.6 | 8.9 | +33 % | +4 % |
  | Pink Mantis | 24.9 | 8.7 | +35 % | +2 % |
  | Patches | 25.3 | 8.5 | +37 % | -1 % |
  | Mr. Gideon Tarr | 22.5 | 9.7 | +22 % | +14 % |
  | Sarge Tobias Crane | 20.0 | 10.9 | +8 % | +28 % |
  | Barnaby Bruin | 19.5 | 11.1 | +5 % | +31 % |
  | Cap'n Ezra Blackwake | 20.7 | 10.5 | +12 % | +24 % |
  | Pearl Ricochet | 21.8 | 10.0 | +18 % | +18 % |
  | Pvt. Plastic | 17.7 | 11.9 | -4 % | +40 % |
  | Ser Brannock | 18.5 | 11.5 | +0 % | +35 % |
  | Hazmat Joe | 19.6 | 10.9 | +6 % | +28 % |
  | George S. Patton | 19.8 | 10.7 | +7 % | +26 % |
  | Ghosted | 18.1 | 11.5 | -2 % | +35 % |
  | Theodore Roosevelt | 19.5 | 10.8 | +6 % | +27 % |
  | Maestro Redcrest | 24.9 | 8.3 | +34 % | -2 % |
  | Ser Aurelian Dawnshield | 16.6 | 12.1 | -10 % | +42 % |
  | Col. Josiah Beaumont | 21.1 | 9.9 | +14 % | +17 % |
  | Ryker Voss | 21.5 | 9.7 | +16 % | +15 % |
  | El Gato Mysterio | 19.3 | 10.7 | +5 % | +26 % |
  | Smuggler Ryker | 20.3 | 10.2 | +10 % | +20 % |
  | Rad Rootley | 21.5 | 9.7 | +16 % | +14 % |
  | Fearsome Undead | 18.7 | 10.9 | +1 % | +28 % |
  | Quartzanox | 19.7 | 10.4 | +6 % | +23 % |
  | Rocket Nutley | 17.2 | 11.6 | -7 % | +36 % |
  | DJ L-Voltage | 21.7 | 9.5 | +17 % | +12 % |
  | Lyra Vantis | 18.0 | 11.2 | -3 % | +32 % |
  | Wasteland Ryker | 21.9 | 9.4 | +18 % | +10 % |
  | Ser Castor Brightmoor | 19.1 | 10.7 | +3 % | +25 % |
  | Punkin | 17.7 | 11.3 | -4 % | +33 % |
  | Bugler Doyle | 22.6 | 9.0 | +22 % | +6 % |
  | Iron Knight | 19.3 | 10.5 | +4 % | +23 % |
  | Buster Haymaker | 18.4 | 10.8 | 0 % | +27 % |
  | Dex Calloway | 19.4 | 10.4 | +5 % | +22 % |
  | Maximus Clucksimus | 17.5 | 11.2 | -5 % | +32 % |
  | Linda Refundsworth | 19.7 | 10.2 | +6 % | +20 % |
  | The Butcher | 18.7 | 10.6 | +1 % | +25 % |
  | Rufus Baboom | 19.4 | 10.2 | +5 % | +20 % |
  | Balam Nightclaw | 20.0 | 9.9 | +8 % | +16 % |
  | George Washington | 19.2 | 10.2 | +4 % | +19 % |
  | Biker Doyle | 21.7 | 9.0 | +17 % | +6 % |
  | Shaka Mpande | 19.0 | 10.2 | +3 % | +20 % |
  | Zorp Gleebix | 18.6 | 10.4 | +1 % | +22 % |
  | Kenji | 18.4 | 10.4 | 0 % | +23 % |
  | Mummy Bot | 18.1 | 10.6 | -2 % | +24 % |
  | Gefr. Otto Brandt | 19.3 | 10.0 | +5 % | +18 % |
  | Dog Tag Doyle | 22.8 | 8.3 | +23 % | -2 % |
  | Cai | 17.5 | 10.6 | -6 % | +24 % |
  | Dez Kickley | 21.3 | 8.7 | +15 % | +3 % |
  | Astor Moonvale | 21.9 | 8.4 | +19 % | -1 % |
  | Albert Einstein | 18.0 | 10.1 | -3 % | +19 % |
  | Goblina | 16.9 | 10.6 | -9 % | +25 % |
  | Scarlet Brinewell | 22.0 | 8.2 | +19 % | -4 % |
  | Ollie Hooter | 26.4 | 6.2 | +42 % | -27 % |
  | Swisha Sweets | 22.1 | 8.1 | +20 % | -5 % |
  | Tourist T-350 | 18.0 | 9.9 | -3 % | +16 % |
  | Sterling Purrcival | 15.2 | 11.1 | -18 % | +30 % |
  | Kesi Tallgrass | 21.5 | 8.1 | +16 % | -4 % |
  | Abraham Lincoln | 17.1 | 9.9 | -7 % | +16 % |
  | Toshiro Greyfang | 15.0 | 10.4 | -19 % | +22 % |

  Undersized (more than 15 % under on one measure, neither over):

  | Character | length cm | width cm | length vs 18.5 | width vs 8.5 |
  |---|---|---|---|---|
  | Slugger Boltsworth | 18.8 | 5.4 | +1 % | -37 % |
  | Clio Everwhen | 17.6 | 6.1 | -5 % | -29 % |
  | Shambler | 12.5 | ? | -32 % | ? |
  | Astrid Stormbrand | 17.6 | 6.5 | -5 % | -23 % |
  | Sgt. Mickey Callahan | 18.5 | 6.2 | +0 % | -27 % |
  | Mujina | 18.2 | 6.7 | -2 % | -21 % |
  | T-350 | 17.6 | 7.0 | -5 % | -17 % |
  | Fuse Hollister | 17.8 | 6.9 | -4 % | -18 % |
  | Cleo Groovestone | 18.8 | 6.8 | +2 % | -20 % |
  | Space Hunter Ryker | 18.5 | 7.0 | 0 % | -18 % |
  | Thornweaver | 18.9 | 6.9 | +2 % | -19 % |
  | Suit T-350 | 18.6 | 7.1 | +1 % | -16 % |
  | Lifeguard T-350 | 19.4 | 7.2 | +5 % | -16 % |
  | Sigrun Frostmane | 14.3 | 9.6 | -23 % | +13 % |
  | Julius Caesar | 20.5 | 6.8 | +11 % | -20 % |

## Level of detail

Every character file except the first-person arms carries a low-detail copy of
each mesh (`<name>_lod`, about 30% of the triangles, same skin and materials). It's
added by `prepare-characters.mjs` and recorded as `lodTriangles` in the lock
file. The game registers each copy as a Babylon LOD level of its mesh and draws
it beyond 18 m (`LOD_DISTANCE`). In the viewer from 30 m, 253k triangles drop to
90k. The copies live in the same file because separate low-detail files loaded
in the background were seen to stall in the browser.

**Whole-body (Meshy) characters' far copy** (`tools/content/character-lod.mjs`): 30% of
the body's triangles (`fixes.lod` sets another share, 0.15-0.6), cut with the texture
coordinates weighed in, so a seam collapses only where the colour layout agrees on both
sides. The old sloppy cut joined triangles across the texture's charts: Saint Nick's far
copy wore white streaks over his red coat (half its triangles spanned a seam; now 5 of
4,800). A mesh that cut can't bring near its share is cut on its shape alone with its
seams welded, each corner taking back the copy in the chart its triangle shares.
`prepare-meshy-characters.mjs` adds it; `node tools/content/relod-built.mjs`
(`ONLY=<ids>`, `OUT=<dir>` for a trial) remakes it in the built files without the
downloads and updates the lock. **Through a scope** the switch moves out with the zoom
(`setCharacterLodZoom`, from the view's FOV against the game's: a sniper scope's 0.4 rad
keeps full detail to about 71 m), so a scope never shows the far copy filling the view.

**Meshy characters' normal maps.** A Meshy body is cut from hundreds of
thousands of triangles to about 11,000, which alone shades as lumpy facets.
`prepare-meshy-characters.mjs` bakes a 512 px (`fixes.normalSize`: 1024) tangent-space normal map from the
surface before the cut (and Meshy's own normal map) into the download's texture
layout (`bakeNormals` in `tools/content/meshy-mesh.mjs`, with a TANGENT
attribute), for the body, its low-detail copy (same material) and the
first-person arms. Characters not rebuilt since (their download or rig task
not at hand) keep the plain cut until they are; HANDOFF.md lists which.

### Hand fitting: the same fit for less (owner, 2026-11-23, "start 2")

The owner's profile of St. Jasper's TDM at 63 players (M1 Pro, High, build ffab1e8) had the main thread about 100% busy
and `CharacterAnimator.pose` at 4.2 s of 43.4 s; 2.7 s of it (6% of the frame) was `gripPlaced`, and 0.9 s
`placeWeapon`. Read through the build's source map, `gripPlaced` is **your own** hands on the first-person gun (full
body, or the arms), one call a frame; other characters are `placeWeapon`, and they already have a level of detail by
size on screen (animation LOD: `full`, `cached` fingers, `coarse` arms past about 25 m, every few frames further out,
none off screen). So the saving had to keep the fit exactly as it was, up close and far, and it does:

- **The support hand's slide** (first person: a support point out of the arm's reach moves back along the handguard a
  centimetre at a time until the arm reaches it) read the hand's palm side and fingers afresh at every step, up to forty
  steps a frame, though nothing moves while it slides. They are read once (`slideSupport`): the same numbers.
- **World matrices only where stale** (`game/freshWorld.ts`): Babylon's `computeWorldMatrix(true)` works out the whole
  chain above a joint every call (15-20 matrices for a finger), and the fit reads joints a few hundred times a frame:
  about 5,900 matrices for your own hands each frame. `freshWorld` works out only the stale part of the chain, top
  down, by Babylon's own dirty flags, and gives the same numbers: 244 matrices a frame. Every forced compute in the
  animator and `armReach` goes through it. A chain under a camera with a parent, a mesh or a frozen matrix in its
  stale part takes the forced compute as before; since 2026-12-07 a parentless camera at the top (the arms-only view
  hangs from the eye) is brought up to date by its own cache and the chain under it worked out as under any parent
  (docs/perf/2026-12-07-hands-cost.md).

Measured (headless, SwiftShader; relative only): your own first-person hands 7.5-8.8 ms → 1.9 ms a call in a 62-bot
St. Jasper's match, 5.1 → 0.9 ms on the grip page (-80 to -85%); other characters' `placeWeapon` -48% in the match,
-82% on the grip page; `pose` as a whole -51%. Arms only (under the camera) was unchanged then; it is since 2026-12-07
(the grip page's arms-only rifle 0.98 → 0.19 ms a frame). On the owner's profile that is
about 2.6 s of 43.4 s back (6% of the main thread). The overlay's `systems` line shows it as `hands` (of the clips).

- **Switch:** `?perfoff=gripfit` (both), or `window.__gripFit(false)` in a page to measure both ways turn about.
- **Checks:** `packages/client/test/freshWorld.test.ts` (3,000 random turns and reads against the forced compute, a
  camera and a mesh in the chain, the slide with its hand read once and at every step); the `characters` e2e flows
  compare every matrix `freshWorld` gives with the forced compute's (`window.__freshCheck`): the grip page in every
  view, every character on the long guns in third person, and in play (your hands and the bots'). Pictures with the savings on
  and off in the same frame, the clips held still (the grip page: two characters, a rifle, pistol and katana, third
  person at 3, 12 and 30 m, first person full body and arms) are the same pixel for pixel.

## Tools

- `?mode=characters`: viewer with every look and the male and female NPC
  trooper and heavy in two rows, with buttons for each motion, one-shot and
  weapon, and an aim-pitch slider. `&alpha=`, `&dist=`, `&x=` and `&z=` set
  the camera; `&looks=core.goblin,core.otter` shows just those looks and
  `&creatures=0` hides the creature row.
- `node tools/content/prepare-characters.mjs <downloads dir>` rebuilds the parts
  from the original pack downloads (the free "Standard" editions; about 500 MB,
  so they are not in the repo). The script records every change made to them.
- `pnpm content:check` verifies the shipped files against
  `content/characters.lock.json` (hashes, triangle and size budgets, licences)
  and lists them in `content/provenance.json`.

## Creatures

Creature NPCs (imp, puglin, cyclops, oculus, scolitex; see SCENARIO.md) are
kept apart from the character parts: `packages/client/public/creatures/<id>.glb`,
built by `node tools/content/prepare-creatures.mjs <downloads dir>` from the
Quaternius Bestiary – Dungeon Monsters kit (imp, puglin) and the Modular SciFi
MegaKit's aliens, and checked against `content/creatures.lock.json`.

- **Imp and puglin** share our rig's joint names (minus the pinkies) but ship
  without clips. The script retargets our rig clips onto them: each joint keeps
  its own rest pose and takes the rig's rotation relative to the rig's rest
  pose, and the hips' motion is scaled by leg length. Clips: `idle`, `walk`,
  `run`, `attack` (the imp's is the heavy swing, the puglin's the punch),
  `hit`, `death`.
- **Holding a gun** (a player or bot in a humanoid creature's skin): `holdWith` (characterAnimator.ts) closes its
  hands on the gun as for a look, and the creature's own `grip` in `CREATURE_SPECS` (packages/shared/src/sim/creatures.ts;
  a GripTune, as a look's `fixes.grip`: points moved, curl, roll, elbow) adjusts that creature alone. The Imp's left
  claw stood above the handguard with its claws up: `supportLong [0, -0.05, 0]`, `rollL -0.8`, `curlL 1.3` put it
  under the handguard round it. Check with `window.__grips.creature('imp', 'core.rifle')` on `?mode=grips`.
- **Aliens** keep their own spine-chain skeletons and their one `idle` clip.
  The game leans them into their motion, speeds the idle up as they move,
  lunges them forward to attack, jolts them on hits, and drops and rolls them
  over when they die.
- **The zombie body** (Quaternius' Zombie, CC0) is an FBX with its own
  Mixamo-style rig and clips. `tools/content/fbx.mjs` (`fbxRiggedToGlb`)
  converts it with three.js' FBXLoader and GLTFExporter, renames its clips to
  ours (`idle`, `walk`, `run`, and the first 1.8 s of the bite as `attack`),
  drops still tracks and stands it 1.8 m tall; its palette is embedded as it
  is. It has no hit or death clip: hits jolt it and death drops and rolls it,
  as for the aliens. Its spec's `gait` gives its own clips' ground speeds
  (a 0.3 m/s shamble, a 3 m/s run from 1.4 m/s up). The `zombie` NPC role no
  longer wears it (owner, 2026-11-12): every zombie, in Zombies and in co-op
  squads, wears one of the roster's zombie characters (`ZOMBIE_LOOKS`,
  by NPC id) on the soldiers' rig with the zombie clips, so it dies as a
  ragdoll like a player. The creature body stays in the library, unused.
- **The creature originals** (goblin, otter, toad, salamander, hyena: models the
  owner generated on their Meshy subscription and downloaded as textured FBX,
  unrigged) are not creature-library bodies: `prepare-meshy-characters.mjs`
  rigs them onto our rig (joints placed by hand from front and side views,
  tails on the hips), so they are
  whole-body looks with every rig clip, and the NPC roles `goblin`, `otter`,
  `boglurker`, `warlord` and `hyena` draw them through their spec's `look`,
  holding the role's weapon like a soldier. Goblins rush in with blades, the
  otter snipes, the boglurker soaks fire with a shotgun, the warlord shells
  you with a grenade launcher, hyenas run you down with SMGs. They have no
  `npc:` skin of their own (players pick the look). `SKIN_DEBUG=<dir>` on the
  script writes each rest mesh coloured by joint to check the weights.
- **The community originals** (Meshy community T-pose downloads, CC0 per the
  owner; see ASSET_SOURCES.md) go through the same in-house rig. Modelled in a
  T-pose, their arm joints sit on one level line, read off slab profiles of
  each limb. Looks: Elder Tomo (robed monk, the robe skinned as cloth; until 2026-11-25, now the owner's rigged model), The
  Visitor (grey alien), Biscuit (a tabby cat on its hind legs: tail on the
  hips, digitigrade legs on their centre line; `size: 'small'`), Flt. Lt.
  Ember (flight suit), Cap'n Barnacle (pirate with a peg leg; no foot turn,
  so the peg stays straight) and Big Bogdan (circus strongman;
  `size: 'large'`). NPC roles (appended to `NPC_ROLES`): `alien` (Visitor,
  laser rifle), `pirate` (sawed-off) and `titan` (Strongman, spin gun, 300
  health). The cat's hips sit at 60% of the rig's height, so a body whose hip
  height differs from the rig's by more than 10% has its hip track scaled,
  not shifted (`retarget` in `characters.ts`): with a plain offset its death
  pose lay 0.8 m under the floor.
- **Their skin weights** (`tools/content/autoskin.mjs`) are bone heat: each
  vertex is tied to the nearest bone it can see (the line to it stays inside a
  voxel fill of the body, and the bone is the nearest along the surface too, so
  a hand resting on a thigh stays the hand's), and the weights diffuse over the
  surface from there, at most four per vertex. Rules on top: cloth hanging
  below the hips (aprons, rags, loincloths: `cloth: true`) follows the pelvis,
  with a little of the nearer thigh towards the hem; the clavicles keep only
  the top of the shoulder and the upper arms keep off the chest, so the chest
  stays rigid when the arms move; a head hung low over the chest keeps off it.
- **Stance:** hunched bodies (goblin, boglurker) lean back per spine joint when
  re-posed (`lean`), the head keeping the way it faced, so the shared clips
  stand them up. A character whose rigged download can't be fetched (its Meshy
  rig task 404s on this key) is leaned in its shipped file instead:
  `ONLY=<id> node tools/content/relean-built.mjs` turns the built chain back the
  same way (the collarbones and arms ride the chest without turning), moves the
  joints and bind matrices with it and records the lean in the file, so a
  second run does nothing (Rattles, 2026-11-17). The hyena's digitigrade legs have their joints on the leg's
  centre line (hock as the ankle, paw as the foot), so straightening them
  turns the thigh and shin only a little. The goblin's rags are hundreds of
  small texture islands: its simplification collapses across seams only where
  the texture matches on both sides (and between them), 19.7k to 11.7k triangles.
- **Normal maps (2026-11-03).** A download's own map is read as its renderer draws it (no TANGENT attribute: each
  triangle's own texture directions); a map we baked (a rebake's) in our own green (`hiGreen`; read as a download's,
  every rebaked face was lit upside down: Cal's cheek line, Sgt. Mackie's wedge); the map we ship is the inverse of the
  shader's interpolated frame (Babylon's vTBN). A download kept uncut (a low-poly one within its budget: Biker Gang
  Girl, Kenji) ships its own map, untouched, with no TANGENT attribute, and its texture's gutters are filled before it is
  shrunk (`padCharts`).
- **Rebaked characters (`surface: rebake`):** some downloads cut their texture
  into thousands of small islands (Barnaby Bruin's coat, Slugger-9's plating, the
  Rusty Mech's baked map): every cut that keeps the texture coordinates stops over
  the 20k budget, and even the careful cut scrambles them in places. A download
  already within its budget may want it too, for its face: Kenji's map is a
  mosaic of one island per triangle at 2048 px, and the shared 1024 px copy (with
  its gutters filled) washed the dark fringe strands painted over his forehead
  into a pale patch; rebaked (no cut: 10000 triangles), the head's charts get 2.5
  times the texels and the strands, brows and eyes stay sharp (2026-11-17). These are
  cut on the download itself, before rigging and posing (rebakeDownload in
  prepare-meshy-characters.mjs): the copies of a vertex on either side of a seam
  become one, the full mesh is cut to `triangles` (head 12%, hands 8%, never past
  0.8% of the model's size), laid out afresh in charts grown across shared edges
  while each triangle faces within 60 degrees of the chart's first and never
  overlaps it (meshy-mesh.mjs rebake `grow`; the props' six-axis charts broke a body
  into thousands of slivers), and its colour map (2048 px since 2026-11-25, KTX2: CONTENT_PIPELINE.md,
  "GPU-compressed textures") and normal map are painted
  from the full download (rays along the cut surface's normal, 1.2% of the
  model's size each way). Both maps are in the new layout, so they hold through
  the posing (the normal map is in tangent space). The cut only removes
  vertices, so a rigged download's vertices keep Meshy's skin weights; an
  unrigged one is rigged from the cut mesh as usual. Known limit: where cloth sits
  close over the body (Barnaby's coat tails) the two are cut separately and the
  body shows through in a few small patches.
- **Long guns on deep or short-armed bodies:** the stock's clearance also counts
  the chest straight ahead of the shoulder (a deep chest turned across the
  aim), the support hand slides back along the handguard when the arms can't
  reach (never off its end; see "Third-person long guns since 2026-11-20"), and a stock the arms still can't hold clear tucks out past the
  shoulder (the otter, the warlord) instead of into the chest.
- In game, `content/creatures.ts` (`CreatureLibrary`) loads and instances
  them and `game/creatureAnimator.ts` drives them; `view.ts` uses them when an
  avatar's spec names a creature. No ragdoll: their death plays and the body
  is left as a corpse.
- `?mode=characters` shows the five creatures and the zombie body in a row in front of the
  characters, driven by the same buttons.

- **Not every creature download can be rigged.** The Meshy community "Spiky
  Dinosaur" (a carnotaur-like theropod) is a biped, but its body is level with
  a tail as long again and tiny arms: on the shared humanoid rig the clips
  would stand it up like a person, it couldn't hold a weapon, and the
  player-sized hit capsule would cover a fraction of its 5.8 m length. It
  ships as a stone statue prop instead (`mp_dino_statue`, Jungle Ruins).

## Adding a Meshy character

Whole-body characters are Meshy models: the owner's own (owned), or Meshy
community models under CC0. Models from the owner's Drive are Meshy Community
CC0 unless the owner says they made them (owner, 2026-11-06); only those, and
ones we generate through the Meshy API with the owner's approval, are owned.
The owner's Drive characters of 2026-11-21/22 and those of 2026-11-22's
afternoon and evening are their own (owner, 2026-11-22), all but Juice. Each is one manifest,
`content/characters/<id>.json`, and nothing else: the tools read every
manifest, so adding a character needs no code. Raw downloads never enter the
repo; they live in a downloads dir outside it.

### 1. The manifest

```json
{
  "id": "meshy_galloway",
  "kind": "character",
  "use": "player",
  "order": 15,
  "name": "Sir Galloway",
  "look": "core.galloway",
  "group": "legends",
  "nameTheme": "knight",
  "bio": "One line for character select.",
  "body": "male",
  "size": "large",
  "notes": "Anything the next person should know about this model.",
  "source": {
    "license": "CC0",
    "author": "Meshy community (author not recorded; CC0 per the owner)",
    "date": "2026-10-29",
    "url": "https://www.meshy.ai/posts/019fb494-…",
    "community": { "model": "T-pose knight" },
    "file": "^Meshy_AI_T_Pose_Knight_.*_texture\\.fbx$"
  },
  "finish": { "metallic": 0.3, "roughness": 0.5 },
  "firstPerson": { "arms": "own" },
  "fixes": { "triangles": 11000, "feet": true, "hands": { "curl": 0.8 } },
  "landmarks": { "spine": [[0, 0.5, 0], …7 points], "L": […10 points], "R": […10 points] }
}
```

| Field | Meaning |
|---|---|
| `id` | File names: `<id>.json`, `<id>.glb`, `<id>_fparms.glb`. Lower case, `meshy_…`. |
| `kind`, `use` | `character` (rides our rig) or `creature` (not built here: creatures keep their own rigs); `player`, `npc` or `player+npc`. An NPC-only character gets a look (`WHOLE_BODY_NPC_LOOKS`) but isn't on the roster; NPC roles name looks in `NPC_ROLE_SPECS` by hand. |
| `status` | `queued` for a stub that isn't ready: it is checked only for the queue's fields and not built. Drop it once the rest is filled in. |
| `order` | Roster position among the whole-body characters (unique). |
| `group` | What the character is, for Character Select's sections: `soldiers`, `folk`, `space`, `legends`, `animals`, `machines` or `horror` (see Looks, Character Select's groups). Needed on a player look; the checker's list (`GROUPS`) matches `CHARACTER_GROUPS`. |
| `branch` | `soldiers` only, and needed there: `army` or `agency` (Soldiers & Spies' Army or Agency; `CHARACTER_BRANCHES`). A bot-characters setting can ask for one. |
| `collection` | Optional: a Character Select collection it is listed in instead of its group's section, whatever its tier (`chrono`, the Chrono Crew; `CHARACTER_COLLECTIONS`). See Looks, Character Select's groups, "Collections". |
| `sortAs` | Optional: the name Character Select lists it under within its section (left out: its `name`). |
| `tier` | `core` or `experimental` (left out: core): an experimental character sits under its own heading in Character Select and is never a bot's, a random character's or Roulette's pick (see Looks, Tier). |
| `nameTheme` | What kind of creature it is, for its bots' names (`shared/content/botNames.ts`): `soldier`, `monkey`, `bear`, `wolf`, `dog`, `cat`, `raccoon`, `critter`, `frog`, `pirate`, `knight`, `ninja`, `wizard`, `barbarian`, `undead`, `spooky`, `robot`, `alien`, `goblin`, `cowboy`, `gangster`, `townsfolk` or `myth`. The first bot wearing the character takes its `name`, the rest the theme's names ("Sgt. Dunmore"). Left out: its group's (soldiers → soldier, legends → knight, folk → townsfolk, horror → spooky; animals → the general names). Every character on the roster has one (a test checks); the checker's list (`NAME_THEMES`) matches botNames.ts. |
| `name`, `look`, `bio` | The look's display name, its ID (`core.<name>`, never changed once shipped: saved looks and bots use it) and its one-line bio. A new character's name is a fun, unique, personal name (below, "Names"), never a label of what it is. |
| `body`, `size` | `male` or `female` proportions (clips and hip height); `small` / `large` body size, or left out. |
| `source.license` | `owned` (the owner says they made it, or we generated it through the Meshy API with their approval; provenance pack `meshy-owned`) or `CC0` (a community model, which is what a model from the owner's Drive is unless the owner says they made it, 2026-11-06; pack `meshy-community-characters`, with `community.model` as named on its page or download). A licence changed in a manifest reaches the lock without the download: `node tools/content/prepare-meshy-characters.mjs <any empty dir>` gives every character it keeps its manifest's pack (content:check fails until it has). |
| `source.author`, `date`, `url` | Who made it, when (YYYY-MM-DD), and the community post or the owner's share link (`https://www.meshy.ai/s/…`), or `null`. |
| `source.meshy` | The owner's own models only: Meshy task IDs (`preview`, `refine`, `image`, `multiImage`, `remesh`, `retexture`, `rig`), which `fetch-meshy.mjs` downloads by. |
| `source.file` | A regular expression for the download's file name (a rigged `.glb`, or the textured `.fbx`), when it isn't saved as `<id>.glb`. |
| `finish` | The one material's metallic and roughness (0–1). `maps: true` keeps the download's metal-roughness map (G roughness, B metal; 512 px, painted into the new layout for a rebake) and the factors multiply it (give 1 and 1 for the download's own): Grinning Gus's black chrome skull, Dog Tag Doyle's glossy helmet. |
| `clipsFrom` | A rigged download's own clips to retarget onto the rig as this character's clip set (`<id>_clips.glb`): `{ "<clip>": "<the download's clip name>" }` for `clip_walk`, `clip_run` (both needed), `clip_shoot_fwd`, `clip_shoot_run`, `clip_shoot_back`. See "Authored clip sets". |
| `clips` | The clip set this look moves with while it holds a gun: left out, the default (`shooter`); a shared set's id (`content/clip-sets`) or a manifest with `clipsFrom`; `false` (with `clipsWhy`, the reason): the rig's own gait. |
| `clipsWhy` | With `clips: false` only: why this body keeps the rig's own gait. |
| `firstPerson.arms` | `own` (its own forearms and hands, `<id>_fparms.glb`), or a universal arms part with `skin`, `cloth` and `trim` dyes. |
| `firstPerson.body` | `false`: full-body first person shows this character's arms only (its hat brim, cape or hood would fill the view from its own eyes: Grizzelda). Left out: full body. |
| `fixes` | `triangles` (the body's budget; 11000 for an unrigged download, half the download's for a rigged one), `lean` (degrees back per spine joint for a hunched body), `cloth` (cloth below the hips follows the pelvis), `tail` (points from the hips), `feet` (turn the feet level: the foot bone pointed the rig's way, then each foot turned about its ankle until the lowest points of its heel and of its front are level; Meshy's rig left feet 7-23 degrees toes up without this), `heels` (true, with `feet`: a heeled shoe keeps the download's foot pitch, see "Heels" under 3. Build it), `centre` (true: the body moved over the origin by its hips; Meshy centres a download's box, so a long tail behind stood the body that far ahead of the origin the game moves and collides it by: the crocodile's hips 0.39 m ahead at 1.8 m, nearer Character Select's camera than everyone else with its head out of frame. As of 2026-11-06 Bandit 0.48 m, Scamp 0.35 and Greyfang 0.26 stand ahead too: candidates once their downloads are at hand), `seamWeld` (simplify across texture seams; the head and hands then get no share of their own), `surface` (`rebake`: the download cut to `triangles` with its texture seams closed, laid out afresh and its colour and normal maps painted from the full download; see "Rebaked characters"), `scrubBlue` (repaint blue badges: `#rrggbb` repaints every strongly blue texel; `{ "color": "#rrggbb", "within": [[u0, v0, u1, v1], …] }` only those inside boxes of the download's colour map (shares of its width and height, the download's own layout, so not with `surface: rebake`): the Spacewalker's mission patch went, the flag on its other shoulder stayed), `recolor` (colours shifted by rule on the colour map, after `scrubBlue`: each rule picks texels by `hue` (degrees `[from, to]`, may wrap past 360), `sat` and `light` (HSL 0-1 `[from, to]`), fading over `feather` (0.06) past each bound so no edge shows, and sets `toHue` (degrees), `toSat` or `satScale`, and `lightScale`, mixed by `amount`; Azure Sentinel's coat navy and lenses amber, Spud Marshal's armour olive drab, both so they read as their own characters, owner 2026-11-14), `hands` (below), `armCloth` (cloth hanging off an arm goes with the body; see "Arm skin kept to the arms"), `skinClean` (weights cleaned in the download's own pose, contacts torn; see "Skin cleaned in the download's pose"), `handsShare` (the share of the triangle budget the hands keep in the cut, 0.04 unless set (0.08 in a rebake): more where cuffs the skinning left on the hands took it, as on King Aldric), `headShare` (the head's share, 0.12 unless set), `face` (`{ box, share }`, with `surface: rebake` only: the face its own part of the rebaked cut, ahead of the rest of the head, with `share` of the budget out of the head's and its charts laid out as finely as the head's; `box` `[x0, y0, z0, x1, y1, z1]` in shares of the download's height in its own pose, the `landmarks` frame. A head's share counts the hair and a cap too, and cut by error alone Sgt. Mackie's brim and cap took the triangles and a wedge of cheek ran up over each eye: `box [-0.05, 0.855, 0, 0.05, 0.921, 0.12]`, `share 0.1`, `headShare 0.26` (the cap and hair keep the 0.16 they had); the face went from 354 to 1310 triangles, 2026-11-17; the build log's `parts kept` gives each part's triangles), `normalSize` (1024: a 1024 px normal map instead of 512), `lod` (the far copy's share of the body's triangles, 0.3 unless set; see "Level of detail"), `hold` (`{ forward, down, out }`, metres at a 1.8 m body: this look's long-gun hold against everyone's, along the barrel, square to it and out to the gun shoulder's side, in third person and Character Select; Bandit's broad build put the stock at his snout, Bamboo's big low head the rifle across its snout), `holdPistol` (`{ forward, down, out }`, metres at a 1.8 m body, each within 0.3: this look's shooting hand on a pistol moved from where the clips put it, along the aim, square to it and out (negative: in toward the body's middle), by arm IK with the elbow kept in the clip's bend plane, third person and Character Select (2026-11-26). For a build too broad for its support hand to reach across to the gun: Gorilla G and Ellis Velvetrope `out -0.1`, Boogie Tuskworth and El Zarpazo `out -0.05`; re-run the grip fit after setting it (`ONLY=<id>`), since the fitted `supportPistol` was fitted to the arm that couldn't reach. Not for a body the arms can't meet in front of at all: Puddles Ironbill's 35 cm arms either side of a 76 cm ball meet only inside its cockpit), `grip` (this look's own hands and arms on a gun, in third person and Character Select: `supportPistol` / `supportLong` / `gripLong` / `gripPistol` move the support hand's point on a pistol or handguard and the shooting palm's point on a long gun's or (`gripPistol`, 2026-11-17) a pistol's grip (`[right, up, ahead]` in the gun's frame, m), `curlR` / `curlL` scale how far each hand closes, `rollR` / `rollL` turn a hand about its fingers (radians), `elbowOut` / `elbowDown` move where the long-gun shooting elbow bends toward (m); set per look from before/after shots and the grip audit, since a change to the shared hold moves every look; HANDOFF.md, "Grips round 3"; an offset set before 2026-11-05 was tuned while some palms were read back to front, so re-check it: in hands round 5 a pistol's `supportPistol` near `[-0.01, 0.03, -0.03]` put the support hand round the shooting hand where the old `[0, 0.04, -0.08]` held it back under the wrist, and `supportLong [0, 0.02, 0.03]` the long-gun support hand on the handguard. First person reads none of it), `skin` (this look's own skin weights: finger `tips`, `knuckle`, `joints`, `lanes`, `fingers`; body `hops`, `clamp`, `smooth`, `wrist`; a mechanical look's limbs skinned rigid, `hinge`; a hard part held whole by one joint, `rigid`; see "A look's own skin weights")., `fingers` (`own`, the default: a rigged download whose finger chains are whole keeps its own finger joints and weights; `fit`: re-fitted from the mesh as before; see "The download's own fingers"), `rejoint` (`{ <rig joint>: share }`, a rigged download only: the joint moved along its bone toward its parent to that share of the way (0.3–1; `upperarm` without a side moves both), or out past its own place (1–1.6: the skin the joint held inside the new place goes back to the parent, eased over 15% of the bone either side, at any distance from the bone's line; Meshy rigged Freaky Frida's shoulders 3 cm inside her arms' roots and her upper arms held her back under the vest's straps, which lifted off her shoulders in the hold: `upperarm: 1.3`, 2026-11-19), in the download's own pose, and (moving in) the skin the parent held past the new place (eased over 15% of the bone either side, within the limb's radius of its line, eased out to 1.5 radii so a robe's side under the arm stays with the body) handed to the joint; `moveJoints` in skinfix.mjs. Meshy rigged The Hollow Pilgrim's shoulders out at its robe's dropped shoulder seam, 9.7 cm from the elbow, so its arms were a sixth of its height and the support hand fell 12 cm short of a rifle's handguard: `upperarm: 0.7`, 2026-11-16), `seat` (on unless set: the hip and ankle joints of a rigged download re-seated from its skin, see "Leg joints re-seated" under 3. Build it; `false` keeps the download's joints, `{ "hips": false }` or `{ "ankles": false }` keeps one pair), `plugs` (`{ at: [[x, y, z, reach], …], shrink }`: closed ellipsoids added inside the body where the download's own surface is open, before it is rigged (rigged with the rest by bone heat; on a rigged download, since 2026-11-19, added in its own pose after any `rejoint`, each new vertex skinned as the download's vertex nearest it), so a gap shows the cloth's colour, not the scene behind; each `[x, y, z, reach]` in shares of the download's height in its own pose, the `landmarks` frame, fitted inside the points within `reach` (principal axes, each radius `shrink` (0.85) times their 70th percentile spread) and coloured by the point nearest its centre; tools/content/plugs.mjs. Freaky Frida's download models the shirt under her vest's armholes as loose torn sheets, see-through in the download itself (108 and 68 open edges round her shoulders); her T-pose arms covered the holes, and lowered to hold a gun or run they showed the scene through her shoulders, the owner's "textures that are tearing" (skin stretch there was 1.4-1.7x, as on Sun Warrior): six plugs, `shrink 0.8`, 2026-11-17; kept, at the same places, when she was rebuilt from the owner's rigged download, 2026-11-19: the download is the same mesh). |
| `source.modelUrl` | For Meshy's rigging API: `"upload"` (the unrigged download in the downloads dir, sent as a data URI; the usual choice), or a public link to a `.glb` file. Meshy refuses a link whose path doesn't end in `.glb` ("invalid model file format"), so Google Drive download links don't work. |
| `landmarks` | Optional, for an unrigged download: found from the mesh when left out (see "Rigging an unrigged download"). The joints in units of the model's height, feet at y = 0, +x the character's left, +z its front. `spine`: hips, three spine joints, neck, head, top of the head. `L`/`R`: clavicle, shoulder, elbow, wrist, hand tip, hip, knee, ankle, ball, toe tip. Read them off front and side views. |

**Names (owner, 2026-11-22).** Every new character starts with a fun, unique, personal name, the way the Chrono
Crew got "Vesper Quill" and "Fuse Hollister": a name a player would call them by, not a descriptive label of what
the model is ("Raccoon Hacker", "Gladiator Rooster", the download's own name). It is unique on the roster, it may
play on the character ("Maximus Cluckworth" for the gladiator rooster, "Pip Quickfoot" for the hare courier), and
it stays clear of real people and other games' characters. The owner can rename any of them later; a rename
changes only `name` (the look ID stays). The 2026-11-21/22 batch's labels were renamed this way on 2026-11-22
(each manifest's notes keep the old label), and its time crew got the lead's names.

`content/intake/meshy-queue.json` lists models the owner picked.
`node tools/content/character-manifests.mjs --stubs [ids…]` writes a queued
stub for each queued character or creature that has no manifest yet; fill it
in, drop `status`, and remove the entry from the queue once it ships.

### 2. Get the download

The downloads dir is anywhere outside the repo (say `~/meshy-downloads`). The
importer finds a character's download there by its manifest id or its
`source.file` pattern:
- `<id>.glb`: a rigged GLB (Meshy's auto-rig output: its joints are mapped
  onto ours, no landmarks needed), or one matched by `source.file`. Meshy's
  "All Animations" export names the joints the Mixamo way (`mixamorig:Hips`,
  `Spine`, `Spine1`, `Spine2`, `Neck`, `HeadTop_End`, ...): they are read as
  Meshy's own (its clips are not used; the rig's are);
- an unrigged textured GLB (Meshy's "texture" download, no skin), matched by
  `source.file`: rigged here (below);
- a textured FBX folder (the `.fbx` with its `.png` beside it), anywhere under
  the dir, matched by `source.file` or named `<id>_texture.fbx`: rigged here.

Record which download a manifest takes in its `source.file` pattern (one
download per pattern; the importer says when none matches).

A fresh download of a model already shipped (the owner's T-pose uploads of
2026-11-01: The Visitor, Elder Tomo, Flt. Lt. Ember and Biscuit came back as
textured GLBs of the FBX models they were built from; Biscuit's rebuild waits
on his paws, see HANDOFF.md) is the same character:
widen `source.file` to take it (`…_texture\.(glb|fbx)$`), keep the look ID,
licence and landmarks (they are in units of the model's height, so they fit
the GLB too: check with front and side views), and rebuild with `ONLY=<id>`.
Look before matching by name: the same uploads' Frog in Suspenders, Goblin
and Monkey were different models from Boglurker, the Goblin and Big Bab, so
they became new characters (a pattern that would match both, like Big Bab's
`T_Pose_Monkey_`, is narrowed to its own download).

**Community (CC0) models are downloaded by hand.** Meshy's API only serves
tasks in the key holder's own account; it has no endpoint for community posts.
Download the model from its page (the rigged GLB if it has one, otherwise the
textured FBX) and save it as above.

**The owner's own models** (their `meshy.ai/s/…` share links) are fetched by
task ID: put the IDs in `source.meshy` and run

    MESHY_API_KEY=… node tools/content/fetch-meshy.mjs ~/meshy-downloads [ids…]

It reads each task through the Meshy API (`api.meshy.ai`; the rig task gives
the rigged GLB, otherwise the latest textured stage gives the FBX and its
base colour map) and downloads the files from `assets.meshy.ai`, saving
`<id>.glb` or `<id>/<id>_texture.fbx` and `.png`. Without a key, when Meshy
can't be reached, or for a task that hasn't finished, it says so and why.

### Rigging an unrigged download

Two ways, the first preferred when it's available:
1. **Meshy's rigging API**, with `MESHY_API_KEY` set and the manifest's
   `source.modelUrl`: `fetch-meshy.mjs` (and so `pnpm content:meshy`) sends the
   model to `POST /openapi/v1/rigging` (`model_url`, `height_meters`), waits for
   the task, and saves the rigged GLB as `<id>.glb`, which then goes through the
   rigged path (Meshy's joints mapped onto ours). It prints the task ID: put it
   in `source.meshy.rig` to fetch the same result again later. Meshy rigs
   textured humanoids only; a request it refuses comes back with its message.
   With `modelUrl: "upload"` the download goes up as a data URI; one over 300k
   triangles is cut to 200k first (Meshy failed a 917k-triangle king and rigged
   the same model cut to 150k). A rigging task costs 5 credits.
2. **In-house** (no key, or no `modelUrl`): `prepare-meshy-characters.mjs` cuts
   the mesh to 40k triangles first (meshopt, looser and then sloppy for
   million-triangle downloads), finds the joints from the mesh
   (`tools/content/landmarks.mjs`), and skins it with `autoskin.mjs`:
   - the mesh is drawn into a front view (coverage and depth per pixel);
   - the neck is the narrowest row of the body's middle below the head (kept
     between 0.80 and 0.88 of the height), the crotch the highest row with the
     gap between the legs showing (a coat or robe that hides it: 0.44);
   - each arm is the direction from the shoulder (level for a T-pose, down to
     75° for an A-pose) that stays in the mesh furthest, followed to the hand's
     tip; elbow and wrist at 38% and 74% of its length; the shoulder line is
     lowered until it meets the arm when a collar or cape hides it;
   - knees and ankles are the middle of each leg's run at the usual heights; the
     foot runs from the heel to the furthest toe near the ground.
   `LANDMARK_DEBUG=<dir>` draws what it found over front and side views
   (`<id>.landmarks.png`); `LANDMARK_PRINT=1` prints the landmarks in manifest
   form. When they're wrong, paste them into the manifest's `landmarks`, fix the
   bad points, and build again: the manifest's landmarks replace the found ones.
   Tails, hunched spines (`fixes.lean`) and cloth (`fixes.cloth`) are not found:
   set them in the manifest.

### 3. Build it

    MESHY_API_KEY=… pnpm content:meshy ~/meshy-downloads

builds every manifest not built yet (or `ONLY=<ids>`): it fetches what it can,
then runs `prepare-meshy-characters.mjs` for those characters only (everything
else is kept as built), writes the looks and refreshes `content/provenance.json`.
The steps on their own:
- `ONLY=<ids> node tools/content/prepare-meshy-characters.mjs ~/meshy-downloads`
  builds `packages/client/public/characters/<id>.glb` (body and low-detail
  copy) and `<id>_fparms.glb` (first-person arms), recorded in
  `content/meshy.lock.json`. `SKIN_DEBUG=<dir>` writes the weights to look at.
- `node tools/content/character-manifests.mjs` writes
  `packages/shared/src/content/characters.generated.ts`, the looks and bios
  `looks.ts` reads (`pnpm content:check` fails while it is out of date, a
  manifest is unbuilt or a built file has no manifest).
- `pnpm content:build` refreshes the provenance ledger.

**Leg joints re-seated** (`fixes.seat`, `tools/content/legseat.mjs`; owner, 2026-12-01: "fix the skeletons from the drive folder"). Meshy's auto-rig puts a download's hip joints at the thighs' outer half (the hips 25-42% of the leg's length apart; The Dapper's Mixamo skeleton 15%) and its ankle joints up the shin and ahead of it (8-12% of the height above the sole, 3-6 cm ahead of the shin's middle; The Dapper's 5.8%). The shared clips turn the legs about those joints, so those bodies stood with their feet splayed and their soles toes up or rolled on Character Select. Every rigged download now goes through this step first, in its own pose (Meshy downloads stand in their bind pose, so the skin doesn't move; a download that doesn't is skipped with a log line):
- hips more than 21% of the leg apart move in, both alike, to 19%, but by no more than 40% of their distance from the middle and no further in than 35% of the way across the thigh's slice below them (a coat's width counted as a thigh's at most 12% of the height);
- an ankle more than 7% of the height above its sole goes down to 6%, onto the line through the shin's slice centres from 9% to 17% above the sole (so a shoe's front doesn't pull it forward), and the skin the foot held above it is eased to the shin over 1.5% of the height either side.
- with `fixes.feet`, a body whose joints moved also has its feet levelled across (the lowest points of the sole's two sides, its middle 20-85% along, within 3°): straightening a leg that stood splayed in the download rolls its foot onto an edge, the more so with the hip moved in (Patton's left sole 30° on Character Select before this, 1° after).
**Heels** (`fixes.heels`; owner, 2026-12-10: Cleo Groovestone "walks on her ankles"). A heeled shoe stands its ankle high
on purpose: Cleo's platform heels hold her ankles 9.7-10% of her height above the sole. The steps above took that for a
Meshy ankle set too high and moved the ankle joints down 7.5-9.6 cm into the heel block, and the feet were pointed the
rig's flat way (`REPOSE_FEET`), so the heel block came under the ankle, the sole was levelled only as far as its 0.6 rad
cap, and the clips turned her feet about the heel: on Character Select and in a walk she stood and stepped on her
ankles. With `heels` the ankle joints stay where the download has them (`seat.ankles` off for that body) and the foot
keeps its pitch from the download (no flat-foot repose: it turns only with the straightened shin); `feet` then stands the
sole on its heel tip and toe pad (a 10-12° turn for Cleo), and the body is stood at the rig's height on them. The clips
turn the foot from that pose, so she stands and walks on her heels. A new heeled look takes `"feet": true, "heels": true`;
check it from the side (`node tools/content/heel-pictures.mjs <build dir> <out prefix> <look ids>`: side and front,
standing and mid-walk, whole body and the feet). The roster was looked over for other heeled looks on 2026-12-10 (HANDOFF,
fix batch 2026-12-11).

Joints within the limits stay, so a body already on a human-like skeleton (The Dapper) keeps its own (no `seat:` line in its build log). The build log prints a `seat:` line per moved joint. It runs on every rebuild; the whole roster of rigged downloads was rebuilt with it on 2026-12-02 (docs/CHARACTER_LIMBS.md, "The whole roster"), so a new or re-imported character gets it as it is built.

**Hands.** At import every hand is measured and fitted (`tools/content/hands.mjs`):
- measured in the hand joint's space: finger direction, palm centre, length
  from the wrist joint to the fingertips, width and thickness;
- the rig's finger joints moved into the skin: each finger's knuckle on the
  knuckle line in the middle of its own skin, its further joints along the line
  to its tip; the thumb's along the thumb as the mesh shapes it (else the rig's,
  scaled), keeping the rig's joint orientations ("Hands: each finger on its own
  chain" below);
- the fingers weighted to the rig's finger chains, each finger's skin to its
  own chain: index, middle, ring and pinky laid out by the pieces the mesh splits
  the fingers into and their widths (a fused pair takes two lanes, a glove or a
  fused hand with no finger shape four even lanes, shared near the lines between
  them), blended at the knuckles and along each finger; the thumb's skin to the
  thumb chain, grown over the surface from its tip; only a manifest's `mitten`
  (or a hand with too little past the knuckles) curls as one wide finger along
  the middle finger's three joints (it was bent once at the knuckle line, which
  stood the fingers out flat under a handguard); long
  fingers (a frog's, a monkey's) curl further, by their length against the
  rig's, up to 1.5 times; left rigid only when the hand is a
  compact block already closed (a fist: thicker than half its length and less
  than 1.5 times as long as wide, or thicker than 0.65 of its length). A
  relaxed Meshy hand, its fingers a little bent, measures 0.3 to 0.45 thick for
  its length and still bends (it was taken for a fist and left flat on the gun);
- a cuff the skinning left on the hand (a ring at the wrist end, round in
  section and three times as dense as the hand past it: King Aldric's fur
  cuffs, Brass Hare's) is measured out and stays on the hand joint: it had
  held the knuckle line inside itself and curled into flaps;
- vertices far from the hand's core (straps, a cape's edge left on the hand:
  past 1.6 times the 80th percentile of their distance from its centre) are
  left out of the measure and keep their weights;
- the palm side is the rig's (palm down in the T-pose) unless the hand's own
  flat (its thinnest way) disagrees: a hand turned a quarter on its joint (the
  dapper's, the Knight's) takes its flat, facing the body's front;
- the measurements written on the hand joints (`extras.hand`) for the game.

In the game a long gun's support hand cups the handguard over the base of its
fingers (its palm centre sits back from the handguard by 0.22 of the hand's
length, `CUP_BACK`) and closes round it; a pistol's support hand
closes part way round the shooting hand.

**Third-person long guns since 2026-11-20** (owner, "ok fix them all": the support hand sat behind the magazine or
under the gun, the gun out in front of the chest, the hands janky; it had been so since at least v0.9.0):
- **Stock nearer the chest:** the stock's butt may sink `STOCK_SINK` (6 cm) into the body's surface in front of the
  shooting shoulder (the torso's clearance less that); it sat 13-18 cm out along the barrel on the WWII Infantry and
  Big Bogdan.
- **Support shoulder forward:** the body turns `longGunBlade` into the stock (0.3 rad; a gun whose support point is
  more than 32 cm ahead of its grip further, up to 0.6: the shotgun, the sniper rifle), and the support shoulder
  comes up to 10 cm toward the handguard by rolling its collarbone (`reachShoulder`, `SUPPORT_CLAVICLE_MAX`), held
  at 0.96 of the arm's reach (a little bend left in the elbow).
- **On the handguard:** the handguard is measured off the gun's own model under its support point
  (`game/guardUnderside.ts`: a vertical line through the gun's faces, solid by solid; a vertical grip or a bipod
  clamp at the point moves the guard's start just behind it) and followed back while its underside stays within
  3 cm of that height. The support hand slides back along it only as far as the arm still needs and never past
  its end (a magazine, a receiver); a gun still out of reach then comes back into the shoulder (the stock deeper,
  up to 8 cm). The palm lies on the guard's measured underside, half the hand's thickness below it (the support
  point is a point to hold, not on the surface: on the Assault Rifle it is 1.5 cm up inside the wood).
- **Fingers close to their curl, not by it:** each finger joint closes to its share of the curl counted from
  straight (`closeHand`), not that much more on top of the hold clip's bend: fingers already bent folded into the
  palm and turned their skin through itself at the knuckles (the grip audit's flipped triangles, three to five
  times an open hand's). A handguard's support hand closes to 0.6 of the full curl (`LONG_SUPPORT_CURL`): fingers
  up round its side from a palm on its underside. The shooting thumb lies over the grip along its far side
  (`LONG_THUMB`), not stood up beside the gun. A pistol held round its grip in first person keeps its own close.
- **Checked:** the e2e flow `characters4` poses every character in Character Select's pose with the rifle (the
  shotgun on every second, the SMG and the sniper rifle on every eighth) and checks the drawn support hand lies where the animator
  put it on the handguard, within reach and not off the guard's end (`__grips.support()`; the hands are read off the
  skeleton, so the flow steps the page's frames and draws nothing: 89 s instead of 506, the same numbers); the unit test
  `guardUnderside.test.ts` finds a guard under every long gun's support point.

A long gun's barrel line keeps
`HEAD_CLEAR` (0.15 m) from the head's joint: the stock drops (up to 5 cm) where
a big helmet or a short neck put the head by the gun (Capt. Nova).

In the game a hand closes onto the point of the gun it holds (`closeHand`):
the fingers curl whichever way brings their tips toward it, so a hand whose
palm side came out reversed still wraps the gun instead of bending its fingers
up off it.

**The download's own fingers** (`fixes.fingers`, 2026-11-05). A Meshy rig with the Mixamo skeleton can carry finger
chains (`LeftHandThumb1`…`LeftHandPinky4`). Before, they were folded into the hand joint and `hands.mjs` re-fitted the
fingers from the mesh, so a re-rig improved only the body. Now, per side, when the download's chains are whole (thumb
and four fingers, three joints each; the `…4` end markers optional):
- the rig's finger joints go onto the download's (`thumb_01`…`pinky_04_leaf`, rig orientations kept, so the clips and
  the game's curl mean the same), and each finger joint's weights go to its rig joint (an end marker's onto `…_03`);
- `hands.mjs` measures the hand only (palm, frame, size, curl: `extras.hand`, `fingers: 'own'`); nothing is moved or
  re-weighted (`fixes.hands.scale` still applies, and moves the finger and thumb joints with the skin about the wrist;
  `fixes.skin`'s finger options don't);
- the first-person arms shrink the hand about its joint, and the finger joints with it;
- a check before the build falls back to the re-fit for a side where a finger mostly holds fewer than 6 vertices or a
  finger's chain runs back into the hand (the log says which);
- `rehand-built.mjs` keeps a hand built this way (measured only).
Falls back to the re-fit with no chains (a 24-joint rig: Dapper, CRT Robot, Frida, Alien Biker), part chains (thumb
and middle only: Old Timer, Imperial Guard, Zhao, Halvard; a frog without an index finger) or `fixes.fingers: fit`,
which a manifest sets where the grip audit scored the kept weights worse (HANDOFF.md, "Drive intake of 2026-11-05").
The lock records `fingers: own l r` on a build that kept them.

**Arm skin kept to the arms** (`tools/content/armweights.mjs`, opt-in with
`fixes.armCloth: true`): a vertex an arm holds that hangs well below it (past
2.2 limb radii from its bones, clear of the shoulder) is cloth, eased from the
arm's weights to the body's by its share of the way from the arm to the body
ALONG THE SURFACE (eased between 0.3 and 0.8 of the way), taking the weights of
the body vertex nearest along the surface. A coat's side joined to the body
under the arm goes with the body; a wide sleeve, joined to the body only round
the shoulder, stays on the arm. (The first rule, 2026-10-31, took the nearest
body vertex in a straight line: wide sleeves by the hips went to the hips and
grew wings from the arms, Giggles' and the Dust Trooper's.) As of 2026-11-01 no
character needs it: the audit's spikes are in the legs (a tabard or coat
between them: the Iron Knight, Ser Brannock), the armpits (Big Bogdan, the
Dapper) and low-detail fingers, which it does not touch. The audit reports
spikes by joint (`stretch.by`).

**Skin cleaned in the download's pose** (`tools/content/skinclean.mjs`, opt-in
with `fixes.skinClean: true`; rigged and unrigged downloads alike, in
prepare-meshy-characters.mjs `pose()`). Most Meshy downloads stand with their
arms down, hands on the hips and wide sleeves against the body, and their
weights leak across those contacts (hand vertices partly on the hips or a
thigh, a sleeve's inside partly on the spine). Turning the arms out to the
T-pose dragged those vertices part of the way between arm and hip: long sheets
and strands from the hands to the hips, already in the built bind pose (so the
grip audit's stretch test, which compares the hold with the bind pose, never
saw them). The pass, before the turn: whose skin each arm-held vertex is (skin
faces away from its own bone: a sleeve's inside faces the body; the body's side
under a hanging arm faces the arm, when that patch is joined mostly to the
body; else the nearer bone); only joints within two of its anchor on the rig's
skeleton keep a share (a hand never keeps the hips). After the turn, triangles
reaching a forearm or a hand that stretched past 3x their length (a fingertip
fused to a thigh, a cuff to the hip) are torn out and each hole closed with a
flat fan; the upper arm's skin to the body (armpits) is never torn. Used by
Giggles, the Dust Trooper, Goblina and Luther Vanguard. Not on by default: on
Freaky Frida it pulled pigtails hanging by her shoulders into strands, and it
put a flap on Kenji's vest side (both already fixed by hand-set landmarks and
`armCloth`). Check a character in its download pose with the weight pictures
(any rest mesh coloured by limb) before turning it on.

**A look's own skin weights** (`fixes.skin`, `tools/content/skinfix.mjs`; owner-approved 2026-11-04). For a
fault the shared weighting leaves on one look's hands or cloth, that look's manifest sets its own weighting; a look
without `fixes.skin` is weighted exactly as before. Set from before/after shots (rifle and pistol: 3/4, each hand
close, side, front) and the grip audit, and kept only where the shots are clearly better (HANDOFF.md, "Hands round
4"). The finger options go to `fitHands` (hands.mjs) and so are applied afresh on every build and rehand; each takes
both hands or one (`l` / `r`):
- `tips` (0–0.5): skin past the knuckle line that the hand's core measured out as a stray (a long fingertip) is
  weighted as its finger, up to this share of the hand's length past the fingertips. Zombie Soldier A's right
  middle fingertip stayed on the hand while the rest of the finger curled: a 40x "needle" (`tips: 0.3`).
- `knuckle` (0.02–0.3, default 0.1) and `joints` (0.02–0.3, default 0.08): how wide the blend from the hand to the
  fingers, and between a finger's joints, is (shares of the hand's and of the finger's length).
- `lanes` (0–1): skin within this share of a finger's width of the boundary between two split fingers is shared by
  both (half each on the boundary), so neighbouring fingers don't tear apart (the Iron Knight's gauntlet: `0.8`).
- `fingers: 'lanes'`: four lanes shared at the lines between them whatever the gaps say; `'three'`: a three-fingered
  paw (three lanes, the ring finger's chain holding none); `'mitten'`: the fingers bend together, as one wide finger
  on the middle finger's chain (the default before 2026-12-09 for any hand without gaps between its fingers).

The body options run after the hands, once (a file records them as `extras.skinFix` on its skin, and
`rehand-built.mjs` does not apply the same ones again; to change them, start from the file before them):
- `hops` (1–4): influences of joints further than this many steps along the skeleton from the vertex's own joint
  are dropped (a belly held by a thigh and a collarbone at once). Low values tear blended skin (a belly half on the
  spine, half on a thigh): Croakley at `hops: 2` stretched 120x; not used.
- `clamp` (0–0.3): influences under this weight are dropped.
- `smooth` (`{ joints: "<regex>", passes: 1–8 }`): the weights of vertices those joints hold most are evened with
  their neighbours' (texture seams joined). The Iron Knight's tabard flipped from one thigh to the other between
  neighbouring vertices and tore open between the legs: `{ "joints": "^(thigh|calf)_", "passes": 6 }`.
- `wrist` (`{ until, band }`, shares of the hand's length past the wrist joint): the skin up to `until` rides the
  forearm alone, easing back to the hand over `band` (a cuff or bracelet twisting with the hand).
- `hinge` (`["legs"]` or `["legs", "arms"]`; owner 2026-11-28, Botboy's shins; built 2026-12-03): rigid skinning
  for a mechanical look, so its metal plates hinge at the joints instead of bending like rubber. Meshy's auto-rig
  smears a robot's shin over the thigh, shin, foot and toes (Botboy: 713 of his left leg's vertices on shin, foot and
  toes at once, 205 on the shin alone), so the shin curved whenever the knee or ankle turned. With `hinge`, every
  vertex a limb's joint holds most (and no hand joint holds) rides one bone alone, chosen by where it lies, not by
  its old weights: cut at the knee and elbow by the plane halving the bend, at the ankle square to the shin (all
  below it is foot), at the toes square to the foot. The weight the limb's joints had goes to that bone; weight on
  joints outside the limb stays (the pelvis on a thigh's top, a collarbone on an upper arm's), so the hip and
  shoulder still blend; from the knee down, the other leg's share goes too (legs modelled pressed together). The
  wrist is the hands' (`fitHands`). It runs last of the body options. For a robot with no cloth on the limbs only:
  a skirt, coat or trousers would crease hard at the knee. Applied to an already built file without its download by
  `SIDES=none ONLY=<id> node tools/content/rehand-built.mjs` (no hand refit: the file is otherwise kept byte for
  byte). Applied (2026-12-03, `["legs", "arms"]`): Botboy, Slugger Boltsworth, CRT Robot, Crushinator 4000, Emerald
  Robot, Field Medic Automaton, Sully, T-350 and Tik Winderly; not the T-350's dressed looks, Inspector Bigotes (the
  charro suit), Mummy Bot (bandages), Baseball Robot (rolls), the cyborg and the mechanics (people).

A hard part the download's rig spread over several joints (a back pack held partly by the arms, the neck and the head)
is bound whole to one joint with `rigid` (`bindRigid` in skinfix.mjs; 2026-11-06, Starfarer's pack). Unlike the body
options it runs in the download's own pose, before the build turns the arms out to the T-pose (`pose()` in
prepare-meshy-characters.mjs): that turn had already dragged the pack's lower corners out with the arms in the bind
pose. So only a build from the download applies it; `rehand-built.mjs` keeps what the file has.
- `rigid`: `[{ joint, box, blend, except }]` (1–4 regions). `joint` is the rig joint the part rides (`spine_03`, the
  chest). `box` is one box `[x0, y0, z0, x1, y1, z1]` or a list of up to 8, in shares of the download's height in its
  own pose: feet at 0, x and z from its origin, +x its left, +z its front (the `landmarks` frame; read them off the
  download's back and side views). Every vertex inside is held by `joint` alone. Outside, a vertex within `blend`
  (0–0.1 of the height, 0.03 unless set) eases from its own weights to the joint, so the skin round the part has no
  hard edge. `except` is a pattern of rig joints: a vertex held most by one is left as it is (the helmet's back
  where the pack's tank sits against it: `^Head$`). The build log says how many vertices it bound and eased.
  Starfarer: the pack box and the tank above it, `blend 0.025`, `except: "^Head$"` (1315 bound, 377 eased).
  Fishy Fred (2026-11-07): the download's rig held the fish's face on the left collarbone and the rest of the fish on
  the head. Two regions: the fish to `spine_03` (two boxes, the hips spared), then its face to `Head` (`blend 0.1`), each
  `except` the legs, arms, hips and lower spine, with `smooth` over the spine, hips and head. The head sphere is then
  the face (0.30 m, was 0.55 m round the whole fish) and the fish is body; no stretched edges standing, aiming or running.

Two layers of cloth lying on each other (a cape over a dress) are made to move as one with `near` (`evenNear` and
`cutCovered` in skinfix.mjs; 2026-12-28, Cleopatra's), in the same pose and with the same boxes as `rigid`. The
download's rig weighted each layer by itself, so the dress's back came through the cape whenever she ran or crouched;
`smooth` can't mend that, since it evens along the surface and the two layers share no edge there.
- `near`: `[{ box, reach, cover }]` (1–4 regions). Every vertex in the box takes the mean weights of all those within
  `reach` (0.01–0.1 of the height, 0.04 unless set) of it, nearer ones counting more and a distance front to back only a
  quarter, so layers behind one another bend together; the box's edge eases back to the vertex's own weights. `cover`
  (0–0.2 of the height, off unless set) then cuts the faces of the inner layer that face back and have the outer one that
  close behind them, but for a rim: nothing is left to come through where both fold behind a bent knee. What faces front
  (the cape's lining, the dress's inside between the legs) stays. A build from the download only, as `rigid`.
  Cleopatra: her back from the ankles to the waist, `reach 0.06`, `cover 0.12` (860 of the download's triangles cut).

`rehand-built.mjs` applies `fixes.skin` to a built file (`ONLY=<ids>`); `SIDES=r` (or `l`) refits only that hand,
the other kept as built (a refit from the built file measures a hand a little differently from the download, so a
fix for one hand needn't move the other: Zombie Soldier A).

**Head and hands keep their detail** (`cutKeeping` in `tools/content/meshy-mesh.mjs`):
both cuts (an unrigged download's work cut to 40k triangles, and the final
cut) keep at least 12% of the budget for the head and 4% for the hands, cut
apart from the body (never sloppily) with the vertices on their edges locked.
A realistic body cut by error alone from a million triangles had kept a face
of 133 triangles and hands of a few dozen (Lancer Mei, Merrow the Wise).

The log prints each hand's size and what it got (`split`, `mitten`, `none`).
For an odd model, `fixes.hands` overrides: `palm` (`[x, y, z]` in the hand
joint's space, metres), `curl` (0–1.5, how far the fingers close; 0 for paws
that can't close, as Teddy's balls), `scale` (shrink or grow the hand about the
wrist), `wrist` (true: the skin past the wrist joint rides the hand alone, none
of it eased into the forearm; Biscuit's stubby paws folded at the wrist when the
hand turned hard onto a gun pointed at the ground), `mitten` (true: the fingers bend
together even where gaps were found; a thumb or fold read as a gap crumpled a split
hand into shards: Honest Abe's and Virtua Soldier's right hands), `together` (0–1, written on the hand for the game:
as the hand closes, its fingers come in toward the middle finger by that share of their spread, in every view; a
download's own fingers can be fanned wide, and closed as they lay they stood apart round the grip like a claw: Frost
Viking's 23 degrees from index to little finger, the Goblin Warlord's 20), for both hands or one (`l`, `r`). `graft`
(`true`, or `'l'` / `'r'`: **new hand geometry**, `tools/content/handgraft.mjs`, 2026-11-17): the hand is replaced by
the rig's own, the athlete body part's (Quaternius Universal Base Characters, CC0, as shipped), fitted to it. A
low-poly Meshy hand (a few long slivers per finger, cut that way from the download) folded into shards when it closed,
whatever its weights: blends, lanes and curls only softened it (HANDOFF.md, "Hands round 5"). The donor hand is laid
in the old hand's joint frame as it sits in its own (so the clips' finger poses and the game's curl bend it as the
rig's), sized to the old hand's measured length and width (its thickness in proportion: a measured thickness counts
relaxed, half-closed fingers), subdivided once (Loop's rules, weights and normals blended: the donor's own fingers are
six-sided and closed they read as blocks; `GRAFT_SMOOTH`), skinned with the donor's finger weights and the rig's
finger and thumb joints moved onto it; the old hand's triangles go (those the hand chain holds at least half). Its
surface is the old hand's own: each new triangle reads the character's map through the old hand triangle nearest it
(its corners projected onto that triangle and kept inside it), so a glove keeps its weave and a skin its tone and
mottling (an early version took one flat colour: owner, 2026-11-17, "plain grey"). About 1,500 triangles a hand
(the far copy keeps the donor's own, not subdivided). From then on the hand is measured only (`fingers: 'own'`).
`rehand-built.mjs` applies it to a built file, the body and the first-person arms, once (`extras.graft` on the skin;
the lock's `graft`; provenance names the hands' source); a rebuild from the download brings the download's hands
back, and `prepare-meshy-characters.mjs` says to run `rehand-built.mjs` for it. On Alien Biker, Beanie Alien, Luther
Vanguard, Agent Zhao and Anoobys (whose mitten paddle also curled away from a rifle's handguard), all with
`curl: 0.7`. In full-body first person a closed grafted hand reads lower on the audit's pistol palm (`sideR`, from the
hand's thinnest way: a fist has none): 0.5-0.7 closed against 0.8 open; Vanguard's 0.13 (its narrow hand). A rigid
gauntlet (`fingers: none`, curl 0) given a `curl` is skinned as a mitten that closes on the grip. The Iron Knight's
gauntlets (own fingers since its Iron Warden model) measure thick for their length, which caps the curl at 0.5; it has
`fixes.hands.curl: 1` (2026-11-06: they close round the grip in both views).

**The gun inside a hand** (2026-11-17). The grip audit measures, per weapon and hand, third person and full-body
first person, how far the gun goes into the hand as drawn (`tools/gripInside.ts`, `__grips.inside()`; summary.md's
last column, the pistol's): the hand's skin inside the gun (vertices behind its nearest face, how deep) and the gun
inside the hand's skin (points on the gun's faces, by ray parity, how deep). Measured, not flagged. The grafted hands
(`graft` above) sat their palms in the pistol's grip in third person, its panel showing through the palm (owner,
2026-11-17): each look's `gripPistol` (about 5 cm out along the palm, `[0.05, 0, 0]`; Alien Biker 0.065), `supportPistol`
moved left off the grip, and `gripLong` / `supportLong` for the rifle and shotgun put the palms on the grips' surfaces
(HANDOFF.md for the numbers). First person reads only one of a look's grip settings, `forearmL`: on a long gun, how much of the support hand's turn its
forearm takes (0.4 unless set). The hand cups the handguard palm up, nearly a half turn; Dale, Teddy, Larry and Pharaoh,
whose bare forearms follow the hand far up their length, opened lengthwise at 0.4 as they walked, the gun showing through
(2026-12-27; forearmWhole.test.ts draws it), so they have 0.9. It isn't everyone's value: at 0.8 eleven looks gained and
twelve lost. `__grips.tune(look, { grip, hands })`
tries a look's GripTune and measured hands live before a manifest is written.

**Hand size against a gun.** A hand much bigger than a grip swallows it, worst in first person (Frost Viking's and the
Goblin Warlord's own hands were 24-28 cm long and 19-21 cm wide, splayed). `fixes.hands.scale` shrinks one at import
(prepare-meshy-characters.mjs, from the download; rehand-built leaves the scale out, as a built hand was scaled
already): about 20 cm long suits a 1.8 m body (Frost Viking 0.8; the Goblin Warlord right 0.75, left 0.85, its hands
were uneven). A hand with the download's own fingers keeps its finger and thumb joints in step: they are scaled about
the wrist with the skin (left where the download had them, the fingers curled about points past the shrunk knuckles,
a claw that folded its low-poly fingers into shards). A smaller hand closed fully can fold into shards too: soften it
with `curl` (Frost Viking's right 0.6, left 0.75).

`node tools/content/rehand-built.mjs` (`ONLY=<ids>`) does the same to
characters already built, from their shipped files, when the downloads
aren't at hand: it re-skins the hand region in place (and, with
`fixes.armCloth`, eases arm cloth to the body: armweights.mjs), cuts first-person arms from the body for a character
without them, and updates the lock (then run `pnpm content:build`). Running it
again changes nothing. `OUT=<dir>` writes the files there instead (a trial;
the lock is left alone).

### 4. Check the grip sheet and the grip audit

    pnpm build && pnpm --filter @tiletrigger/client exec vite preview --port 4860
    node tools/content/grip-audit.mjs http://localhost:4860 <out dir outside the repo>

The **grip audit** renders every player character holding the rifle, the pistol,
the Spin Gun, the shotgun and the Spear in the Character Select pose, from the side and the front,
measures each hold as drawn (`__grips.audit()`, `tools/gripAudit.ts`: finger
weights per hand, fingertips against the grip with the hands open and closed
(the curl test), elbow bend against the arm's own skin, the gun against the
head and shoulders, arms across the midline, stretched skin edges, which way
each drawn palm faces: the `palm` flag, see "Which side is the palm") and writes
`audit.json`, a ranked `summary.md` and contact sheets (`sheet-<n>.png`,
`<id>.png`). Judge a gun "at the face" from the side: front views foreshorten
a rifle pointed at the camera. `ONLY=<ids>`, `NO_SHOTS=1`, `NO_FP=1`,
`RESUME=1` (it saves after every character) and `RESCORE=1` (flags again after
changing a threshold); `WEAPONS_ONLY=rifle,pistol,shotgun,spear` measures only
those (a run of every weapon takes about 75 s a character on a busy machine) and
`AUDIT_PX=400` renders a smaller page (software GL is pixel-bound). `summary.md`
ends with each character's flags per weapon. `window.__grips.closeUp(joint,
alpha, beta, radius)` frames one joint (a support hand) after a third-person pose.

The per-character sheet:

    pnpm build && pnpm --filter @tiletrigger/client exec vite preview --port 4860
    ONLY=<ids> node tools/content/grip-sheet.mjs http://localhost:4860 ~/grip-sheets

writes `~/grip-sheets/<id>.png` (outside the repo): the character holding a
pistol, a rifle, a shotgun and a knife, in third person framed on the hands
and in first person as the game draws it (`?mode=grips`, the game's own
renderer). Look for palms on the grips, fingers round them (not through the
gun or splayed in the air), the support hand on the handguard, and in first
person, sleeves that don't cover the sights. Fix a bad hand with
`fixes.hands` and build again. For posture, the same page frames the whole body
after a pose: `window.__grips.body('side' | 'front' | 'feet')` (side-on is
where a hunched back or toes-up feet show), and `window.__grips.joints()`
gives the posed joints' positions. A hunched body gets `fixes.lean`
(Bonesworth: 4, 6, 6 and 16 degrees on Spine02, Spine01, Spine and neck). `?mode=characters&looks=<look>` shows the
character with every clip.

### 5. Ship it

- Commit the manifest, the built files, `content/meshy.lock.json`,
  `content/provenance.json` and `characters.generated.ts` (never the
  downloads). For a community model, add it to the licence file's list
  (`assets-src/meshy-community-characters/License.txt`).
- Run `pnpm content:check`, `pnpm typecheck`, `pnpm test:changed` and the
  `characters` and `firstperson` e2e flows.
- Capture its portrait (the **Capture portraits** workflow) once it's on `main`.

## Known gaps

- The ranger boots barely simplify (their texture seams stop the simplifier),
  so a distant full ranger is still about 7.5k triangles.
- More outfits and era costumes on the same rig. The free pack editions hold
  only the Ranger and Peasant outfits; the other ten are in the paid Source
  editions.
- NPCs use the plain mannequins in faction colours until faction outfits exist.
- The aliens have no walk, attack or death clips of their own (procedural
  motion stands in).

## Hitboxes

Shots are tested against each look's own **hit shapes**, measured from its model (owner, 2026-11-04: exact per-look
hitboxes, no evening-out within a size class; small or thin looks are harder to hit). `packages/shared/src/sim/hitbox.ts`.

- **The shapes:** a head sphere; a torso capsule squashed across the body (`w`, half its width, against `r`, its
  depth, so a broad body is wider than deep); a round capsule for each thigh and each shin (with its foot), so the
  gap between the legs and a stride are not body; and an arm capsule only where an arm sticks out of the rest
  (mostly the forearms on the gun). Creatures get their own (an alien without legs or a head has none of those).
- **Margin** (owner, 2026-11-04: generous padding): every shape is tested `HITBOX_MARGIN` larger (constants.ts:
  `body` 0.18 m on the torso, legs and arms, `head` 0.12 m on the head sphere; metres at a 1.8 m body, scaled with its
  size), so players hit about as often as on the old 0.8 m capsule and TTK stays where it was (tuned on the duel,
  weapons, ballistics and bot-aim tests, which pass with main's thresholds). Each look keeps its own proportions: a
  standard chest is 0.68 × 0.62 m with the margin (0.32 × 0.26 measured), its head 0.50 m across (0.26).
- **Zones:** a round strikes the nearest padded surface; its zone is the shape whose own (unpadded) core the line
  passes deepest into or nearest to: head sphere = head (×`head`), thighs and shins = legs (×`legs`), torso = body (1.0×),
  arms = arms (×`arms`, 0.9 for every bullet family; 2026-11-17, GUNPLAY_SPEC §11). A shot at the face over a padded
  forearm is a head shot, one at the belt a body shot, one through a forearm into the chest a body shot, one that
  clips a forearm held out and misses the chest an arm shot. No height bands
  (the old fixed 0.32 m head band was a third of a small look's height).
- **Stance and size:** standing, crouching and prone each have their own shapes, measured in the pose the game draws
  (below). They turn with the body's yaw and scale with its size (the size class, or a `size` stat). The game has
  no lean input; a hunched body's lean (`fixes.lean`, Hyena, Croakley) is in the model, so its shapes have it.
- **No animation per frame:** the host has no skeletons. The shapes are the clip's first frame, the same everywhere.
- **Lag compensation** records each body's feet, yaw, stance, scale and shapes; a rewound shot is tested against
  exactly what was there (`Match.targetsFor`). Bullets in flight rewind less each tick, as before.
- **Melee** keeps its forgiving reach capsule (`PLAYER.radius` at the body's size): a swing is a sweep. Thrown and
  launched projectiles (spears, rockets, grenades, discs) are `PROJECTILE_THICKNESS` (0.12 m) thick against bodies,
  on top of the margin; a sticky grenade sticks on the body (within 0.25 m of its middle), not out on the margin.
- **Not hittable** (owner, 2026-11-04): tails, capes' hems and hat brims (they are left out of the shapes). Crouched
  shapes may sit up to ~8 cm sideways of the drawn body (accepted).
  Medkit and ping aim keep their generous capsules.
- **Bots** aim at the real head (the head sphere's centre) and the middle of the real chest (`bots/aim.ts`); with
  the margin their aim error is as before and each difficulty hits as often as on main (botai.test.ts).
- **NPCs:** a creature is hit as drawn (its own shapes in its own metres); an NPC drawn as a character look uses that
  look's shapes at the role's scale; soldiers the male or female mannequin (as the client picks, by id); zombies the
  zombie body or the mannequin. A player in a creature skin uses the creature's shapes fitted to a player's height.
- **Movement collision is unchanged:** the player collider is still the 0.4 m capsule (physics.ts).

**How they are measured** (`tools/content/hitboxes.mjs` → `packages/shared/src/content/hitboxes.generated.ts`;
`pnpm content:check` fails while it is out of date, `pnpm content:rebuild` rewrites it). Each look's model (a whole
body, or a part-built look's head, parts and hair; custom designs use their body's mannequin) is posed in Node
(`tools/content/skinpose.mjs`) as the game draws it, holding a gun: standing `aim_idle`; crouching `crouch_idle`'s
hips and legs, the chest, neck and head three quarters of the way to the aim pose (`CROUCH_AIM`: the animator layers
the aim pose over the upper body and the hold lifts the gun to the eye) and the standing arms carried with the head;
prone `prone_idle`. Crouched, the drawn upper body also turns a little toward the gun, so crouched shapes can sit a
few centimetres off sideways. Its vertices are
grouped by the joint holding them (head, torso, thighs, shins, arms) and fitted: the head sphere holds 80% of the
head's vertices (ears, horns and brims stick out) and stands no higher than the head; the torso's axis follows its
own line, and vertices far from the spine (a tail, a cape's hem) are left out. Everything is in metres at a 1.8 m
body (the game fits every character's rest height to 1.8 m), creatures in their drawn metres.

**Overrides** in the look's manifest (`content/characters/<id>.json`), applied to every stance:

```json
"hitbox": { "head": { "r": 0.13, "dy": 0.02, "dz": 0.01 }, "torso": { "w": 0.24, "r": 0.15 }, "legs": { "r": 0.08 }, "arms": false }
```

`head.r`, `torso.w`/`r` and `legs.r` are absolute (m at 1.8 m), `dy`/`dz` move the head, `arms: false` drops them.
Then `node tools/content/hitboxes.mjs`. None are set yet.

**Seeing them:** Options → Display → **Show hitboxes** (only on a dev server, a test build or a page served from
this machine), or `?hitboxes=1`: every body's shapes over it in a match (head red, torso yellow, arms green, legs
blue), and a faint shell round each with the margin that shots are actually tested against. The character viewer (`?mode=characters`) has **Hitboxes** and **Stand / Crouch / Prone** buttons
(`&hitboxes=1`; `window.__charHitboxes(on, stance)`).

**The audit** (`tools/content/test/hitboxes.test.mjs`, in the unit tests): for every look and creature, posed
standing, the shapes' top within 0.1 m of the model's (a pointed hat may stand 0.12 m over the head), their bottom
within 0.12 m of its feet, the head sphere's centre within 0.1 m of the drawn head's middle, and at least 85% of
the model's vertices inside the shapes with 4 cm of slack (creatures 70%). `HITBOX_AUDIT=1` prints every look's
numbers. The same file checks shots at the drawn heads of a short, a tall and two hunched looks.

**Cost:** a shot against 96 bodies is about 8-12 µs (a bounding-sphere test rejects almost every body; the old
capsule test was 13-19 µs); `HITBOX_BENCH=1 npx vitest run packages/shared/test/hitboxPerf.test.ts`.

## Character stats

A look may set its own stats in its manifest (`stats`), each optional; one left out is its size class's value, so
nothing changes until a field is set (`packages/shared/src/sim/characterStats.ts`):

| Stat | Range | Without it | Wired into |
|---|---|---|---|
| `health` | 50–200 | size class: 85 / 100 / 115 | health on spawn, the most pickups give |
| `speed` | 0.8–1.25 | 1.06 / 1 / 0.94 | movement (and now client prediction) |
| `size` | 0.7–1.3 | 0.78 / 1 / 1.18 | body, collider, eyes and hit shapes (as the class scale) |
| `damage` | 0.75–1.3 | 1 | damage dealt by everything but melee |
| `stamina` | 0.5–2 | 1 | sprint stamina drains this many times slower |
| `jump` | 0.8–1.3 | 1 | jump speed (and a class's double jump) |
| `melee` | 0.5–2 | 1 | damage dealt by knives, axes, punches and kicks |
| `armor` | 0–0.4 | 0 | share of incoming damage shrugged off (before armor pickups) |

```json
"stats": { "health": 120, "speed": 0.95, "armor": 0.1 }
```

The match setting **Character stats** (On / Off; `MatchRules.characterStats`, setup `stats`, host rule `stats`)
off ignores every look's own stats: everyone plays their size class (owner, 2026-11-04: it doesn't touch size classes;
Character sizes: All equal makes everyone standard).
Character Select shows a look's stats as bars (each across its range, a mark at standard; green above, amber below)
while the match setup has stats on. The Workbench's **Characters** collection edits them. The manifests' checker
keeps its own copy of the ranges (`STAT_RANGES` in character-manifests.mjs; a test keeps them equal). Speed, jump
and stamina reach the predicting client in the private state (`bs`).

## Random characters

The match setting **Random characters** (Off by default on every map; in Match Setup it is the **Roulette Bodies** variant, there is no separate Rules row since 2026-11-12; `MatchRules.randomCharacters`, setup
`randomChars`, host rule `randomchars`): everyone, people and bots, plays a random look each life, any on the roster
(`PICKABLE_LOOKS`: playable, not retired, core tier; never NPC-only bodies, NPC skins or experimental characters). The pick hashes the match seed, the slot
and the life (`sim/randomLooks.ts`: the same every replay, never the look just played); the look travels in the
`spawn` event (and the roster for anyone joining later), and its size, stats and hit shapes go with it. Off again,
each plays their own choice from their next life. It works with Character stats on or off.

## Character sizes

Every look is small, standard or large (`size` on the look; a custom look ID
adds `-s` / `-l`). Presets: Sprout (retired) was small, Bulwark is large, everyone else standard.

| Size | Body (height, width, eyes) | Speed | Health |
|---|---|---|---|
| Small | × 0.78 (1.40 m tall) | × 1.06 | 85 |
| Standard | 1.80 m | × 1 | 100 |
| Large | × 1.18 (2.12 m tall) | × 0.94 | 115 |

The body size scales the hit shapes (see Hitboxes) and the collision capsule, so small characters
are harder to hit and fit through gaps others must crouch for (a 1.6 m
ceiling, a low window), and large ones are easier to hit and must crouch
under openings a little over 2 m. A look's own `size` stat (Character stats) replaces its class's scale. Health pickups fill up to the size's
health. The match setting **Character sizes: Matter / All equal**
(`MatchRules.bodySizes`) makes everyone play and look standard.
Character Select draws each look at its size too (a small look at 1.40 m, a large one at
2.12 m), as a match does.

## Portraits

Character Select, the player badge and the HUD show a portrait of each look,
rendered from the 3D character by `client/src/frontend/portraits.ts`: head
and shoulders, framed from the neck joint up to the top of the model and
centred on the head joint (any body shape), three-quarter from the front;
creatures whole. The built-in looks' portraits ship with the site
(`client/public/portraits/*.webp`, listed in `frontend/portraitIndex.ts`) so
the menu shows them at once. A look whose face the default framing hides or
leaves off centre gets its own view in `PORTRAIT_VIEWS` (portraits.ts): `from`
(where the camera sits from the face), `aim` (a nudge of the aim point) and
`zoom` (the frame's size against the default); `__front.portraits.renderLive(look,
view)` tries one without a rebuild. They're made by the **Capture portraits**
workflow (`tools/content/capture-portraits.mjs`, the same renderer), which
commits them to `check/portraits`; run it after adding characters or changing
the framing. A look without a shipped portrait (new since the last capture,
or a player's own design) is rendered live in the browser, as before.

### Portrait framing (the owner's, 2026-12-01)

The owner frames a character's portrait himself on the Character Manager's **Portrait** tab (docs/FEATURES.md,
"Character Manager", 8). The framing is kept as `portrait` in its manifest (the format:
`tools/content/portrait-framing.mjs`), written there by `apply-character-edits.mjs`:

```json
"portrait": { "yaw": 20, "pitch": 2, "distance": 0.623, "offset": [0, 0.1, 0], "pose": "idle" }
```

- `yaw`, `pitch`: degrees round the character from its front (+ its left) and above (+) or below (-) its aim point
  (-180 to 180, -75 to 75); `distance`: times the automatic distance (0.25 to 4; less is closer); `offset`: metres the
  aim point moves from the automatic one (each -1.5 to 1.5). All are relative to the automatic framing of the posed
  body (its aim point from the head and neck joints, its distance from the head's size), so a rebuilt model keeps a
  sensible framing.
- `pose`: `idle` (standing, arms down: the automatic pose), `bind` (the model as built), `menu` (the menu's idle with
  its thematic weapon in hand) or `clip` with `clip` (`clip_walk`, …) and `time` (seconds in).
- The generator (`node tools/content/character-manifests.mjs`, part of `pnpm content:rebuild`) writes them into
  `client/src/frontend/portraitFraming.generated.ts`; `renderLive` draws a look with its framing (`savedFraming`) and
  otherwise the automatic one (`PORTRAIT_VIEWS` included). `capture-portraits.mjs` uses `renderLive`, so the shipped
  pictures follow the saved framing at the next capture. Left out: automatic. A player's own designs are always automatic.
- **A saved framing shows at once** (fix, 2026-12-03): each shipped picture keeps the stamp of the framing it was captured
  with (`content/portrait-stamps.json`, kept out of `portraitIndex.ts` so the menu's first JS doesn't grow; `framingStamp`,
  `auto` for none). A framing applied (`apply-character-edits.mjs`), or a
  manifest whose framing no longer matches (the generator; `pnpm content:check` names them), sets that look's picture
  aside (its index line, stamp and file), so the menu renders it live with the saved framing until the next capture (the
  Capture portraits workflow, or `capture-portraits.mjs <url> <look>`) ships it again.

## Linktifa and Sprout retired (owner, 2026-11-24)

"Let's just retire linktifa and sprout." Both leave Character Select, random bots, Random characters, Roulette and the bot
themes (`RETIRED_LOOKS`; files, manifests and portraits kept). A saved pick, setup or bot set that names one plays a kept
look of the same group: Linktifa (`core.ranger`) is **Abraham Lincoln** (`core.abe`, Legends then; named Honest Abe until 2026-11-28), Sprout (`core.sprout`) is
**Lancer Mei** (`core.mei`, Everyday Folk). Every older retirement that led to either now leads straight to Abe or Mei
(one step). The Character Designer keeps Linktifa's modular body as its base (`DESIGNER_BASE_LOOK`, used by "Design new"
from a whole-body character), so custom characters keep working. `DEFAULT_LOOK` is now only the sim's fixed fallback (the
first pickable look); a new player with no saved pick gets a random pickable one (`randomFirstLook`), saved like any pick so
it stays; browser tests (`?test=1` or any automated browser) keep the fixed default.

## More retirements and neighbours (owner, 2026-11-24)

Retired the same way (`RETIRED_LOOKS`; files, manifests and portraits kept), each resolving to a kept look of its group:
Astronaut Explorer -> Spacewalker, Neon Shadow Ninja -> Shadow Enforcer, Neon Guardian -> Star Voyager, Bill the Barbarian
(`core.hector`) -> Cal, Brass Hare -> Biscuit (and the Wealthy Otter's old retirement now leads there too), Big Bab ->
Gorilla G, Shellback -> Coach Hank Shelton (Bamboo's retirement too), Giggles -> Teddy. The Dummy is the trooper NPC
skin (`npc:trooper`): off Character Select (`PLAYER_NPC_LOOKS`), a saved pick plays Stealth Operative (`RETIRED_LOOKS`,
read by `validLookId` before the NPC-skin check); the trooper NPC role, training targets included, keeps its mannequin.
`DEFAULT_LOOK` (the sim's fixed default and `getLook`'s fallback) is Cal, a kept look; the Designer's base stays Linktifa's
body (`DESIGNER_BASE_LOOK`). Character Select's neighbours are one list, `CHARACTER_NEIGHBOURS` in
`looks.ts`: each list sits together where its first member falls in the section's order (Freaky Frida and Scary Larry;
Dog Tag Doyle, Grinning Gus, Zombie Soldier A; Groaner, Shambler, Fearsome Undead; Rattles, Count Bonesworth; Mummy Bot,
Pharaoh Mummy Warrior; King Aldric, Old King Halvard; Imperial Guard, Lancer Mei). Browser tests use Cal as the fixed look.
The e2e flow `slidepeek`'s online part starts Alice and Bob at fixed spots on void_yard's open floor (the dedicated
server's `E2E_START_AT`, tests only) instead of wherever the clock-seeded match spawned them.

## Characters of 2026-11-25 (owner)

The owner's Drive uploads of 2026-11-24/25 (rigged and animated Meshy downloads, Mixamo joint names; Meshy, owned, the
standing rule for the owner's Drive characters), built as the 2026-11-22 batches were (`fixes` 11k triangles, or a
rebake at 12k for one over the 1.8 MB budget; grips from the auto-fit; portraits captured). Core tier, as the roster has
been since 2026-11-24. Names are the lead's (personal names, "Names" above; the download's label is in each manifest's
notes); the owner can rename any.

- **Chrono Crew:** Blix Orrin (`core.crewalien`, "crew alien recruit") and Juno Hartwell (`core.crewpilot`, "crew pilot
  v2"); Clio Everwhen joins; Fuse Hollister to Machines; Clio and Sarge first (see Collections).
- **Model swaps, id, name and place kept** (as Shiba's and the Salamander Warlord's): Pip Quickfoot (a her: `body: female`, owner 2026-11-25; "hare courier clean
  game ready"; still small, still first in Animalia), Anoobys ("AnubisSentinelRigged"; the community Anubis no longer
  ships) and Thornweaver ("PlainsHuntressRemesh15k", the plains huntress; the community Tribal Warrior no longer ships;
  the name fits, so the character keeps it rather than a retirement through `RETIRED_LOOKS`).
- **Soldiers & Spies (Army):** Cpl. Tinwhistle (`core.toysoldier`, the toy soldier) and Pvt. Pete Plastic
  (`core.greenarmy`, the green army man).
- **Legends:** Silas Coilwhisper (`core.snakeshaman`, "SnakeEyeShaman"), Talon Skycrest (`core.eagleclan`, "EagleClan"),
  Balam Nightclaw (`core.aztecjaguar`, "AztecJaguar"): the Aztec period's people (docs/STORY_CAMPAIGN.md); and Ignatius
  Slagg moved here from Horrors & Creatures.
- **Everyday Folk:** Cutter McCrae (`core.outlawranger`, "OutlawRanger").
- **Animalia:** Fenn Dustwhirl (`core.fennec`, desert rally fennec, small), Kiko Banyan (`core.monkeyspirit`, monkey
  spirit; bleeds spirit), Deuce Droopwell (`core.blobfish`, Vegas dealer blobfish), Ottis Crema (`core.baristaotter`,
  espresso barista otter, small), Boogie Tuskworth (`core.warthog`, funky biker warthog, large), Det. Drake Montego
  (`core.detectiveduck`, Miami detective duck), Napsworth (`core.koala`, sleepy koala, small).
- **Elder Tomo's new model** (owner, 2026-11-25: "use it"; built in the fix batch `wip/fixes-20261125`): "elder tomo
  rigged" (2026-11-25, Meshy, owned) replaces the community "Elder T-pose" (no longer shipped); id, name, size and place
  kept; rebaked at 12k (10.4k after the seams close), grips auto-fitted (no outliers), a new portrait.

### Bosses, parked

The three Chrono Crew story bosses (docs/STORY_CAMPAIGN.md, "Bosses"; provisional names: Emperor Kronax
`core.bosstyrant`, The Unhour `core.bossvoid`, Inquisitor Vesk Tockley `core.bossinquisitor`) are built like any
character but kept out of play: `use: "npc"` (an NPC-only body: `WHOLE_BODY_NPC_LOOKS`, not on the roster, so not on
Character Select, never a bot's, a random or a Roulette pick; a saved or typed id falls back as an unknown one does) and
`tier: "experimental"`, and no NPC role (`NPC_ROLE_SPECS`) names them. Bringing one in is naming its look in a role or
moving it to `use: "player"`.


## Characters of 2026-11-25, second batch (owner)

The owner's 16 Drive uploads of 2026-11-25's afternoon (rigged and animated Meshy downloads; Meshy, owned: "all are the
owner's own Meshy creations"). The owner's words: "many are replacements for what we currently have … All replacements
can be retired to the mapmaker for use in other creations such as scenarios … I'm trying to bring all my own characters
into the game vs others creations while simultaneously creating character gaps for our story mode/challenges/unlocks."
Built as the first batch was (11k triangles, or a rebake at 12k for one over the 1.8 MB budget; grips from the auto-fit;
portraits captured). Names of new characters are the lead's (the owner can rename any).

- **Replacements: new model, id, name and place kept** (the download's label in each manifest's notes): Cyber Lion
  ("futuristic cyber lion 15k"), Croakley ("jungle commando croakley 15k": his new counterpart takes his spot), Elephant
  Warrior ("bouncer elephant 15k"; renamed **Ellis Velvetrope**, owner 2026-11-25), Hyena Warrior ("bowling hyena 15k";
  renamed **Rollo Splitworth**; the `hyena` NPC role wears it too), Greyfang
  ("wolf ronin rigged"), Gorilla G ("circus strongman gorilla 15k"), Juice ("duck mech fps rigged"; renamed **Puddles
  Ironbill**), Boglurker
  ("boglurker game ready"; the `boglurker` NPC role wears it too). Sizes kept (Croakley small; Boglurker, the hyena and
  Gorilla G large).
- **Lion in a Suit became Kesi Tallgrass** (`core.lionsuit`, "safari scout lioness 15k"; owner: "one becomes lioness
  safari"): the id and place kept, a new name, a her.
- **New:** El Zarpazo (`core.whitetiger`, the white tiger luchador; Animalia); Tetl Stonewarden (`core.basaltguardian`,
  the Basalt Guardian; Legends, large, bleeds stone; Mesoamerica's: docs/STORY_CAMPAIGN.md, "Characters by sector");
  Rocco Tickwell (`core.crewk9`, the K9; Chrono Crew); and four for the Wars sector, all Soldiers & Spies
  (Army): Capt. Elias Harrowgate (`core.unionofficer`) and Col. Josiah Beaumont (`core.rebelcommander`) for the Civil
  War, Pfc. Danny Okerlund (`core.vietnamsoldier`) and Lien Vo (`core.vcscout`) for Vietnam.

### Retired: removed; Figures use roster characters (owner, 2026-11-26)

"I would prefer to use what we will have (over 200 characters)": every retired character is removed completely, the
owner's own included (manifest, model, arms, portrait, lock, provenance, grip fit). `RETIRED_LOOKS` is a mapping only
(an old id → a current roster look) so saved picks, setups and maps that name one still load (Linktifa's modular body
stayed drawable as the Designer's base, `NPC_KEPT_LOOKS`, until the Designer went on 2026-11-25). The nine models replaced on 2026-11-25 were not kept, and
Brutus Hornbeck (`meshy_rhinojuggernaut`, plays as Gorilla G) went on 2026-11-26.

MapMaker's **Figure** (NPCs tab, "Figures"; map format v53, `FigureEntity` in map/schema.ts) places a roster character
standing on the map in a pose (Standing, Cheering, Dancing, Crouching), empty-handed, at its body size, for scenarios
and set dressing. The inspector's Character list is the roster by group. Looks only: no collision and no part in play
(stand it on a block or a prop to make it solid). The game and MapMaker draw it with the same character library
(`ScenarioVisuals.figure`). No NPC squad wears a chosen look.

## Characters of 2026-11-26 (owner)

The owner's Drive uploads of 2026-11-25 evening to 2026-11-26 03:00 UTC (rigged and animated Meshy downloads, Mixamo
joint names; Meshy, owned), built as the 11-25 batches were (11k triangles, the 2048 KTX2 colour pipeline; grips from
the auto-fit; portraits captured). Names of new characters are the lead's (the owner can rename any); the download's
label is in each manifest's notes.

- **Replacements: new model, id, name and place kept:** Bonejack, Shaka Mpande (`core.ashwalker`: "shaka mpande"),
  Honest Abe, Cal, Teddy, Cap'n Rusty Barnacle ("pirate remeshed 15k"), Brother Silencio, Sgt. Mackie ("officer
  mackie"), Orange Suit Engineer, Chef Basile ("french chef"), The Butcher ("fish butcher"), Grandpa Chains, Biker Gang
  Girl, Old Timer and Hazmat Joe. The models they replaced no longer ship.
- **Rourke is back** (`core.rourke`, removed 2026-11-25): the owner's own model ("bum rourke"), his old id, name and
  place; `RETIRED_LOOKS` no longer maps him.
- **New:** see `content/characters/` (orders 224–253) and docs/STORY_CAMPAIGN.md, "Characters by sector".
- **Toys** (`toys`, a group of its own after Animalia, owner 2026-11-26; the Playhouse sector's local allies come from
  it): Cpl. Tinwhistle and Pvt. Pete Plastic (from Soldiers & Spies), Teddy (from Horrors & Creatures, his new model),
  and the batch's wind-up robot (Tik Winderly), brick man (Bricksby), cymbal monkey (Clangers), jack-in-the-box (Jolly
  Springjack) and rag doll (Patchwork Polly). Bots ticked for Toys wear them (`BOT_TYPES`), Roulette's group fallback
  is the Acid Blaster, and the rank mark is the Toys' own toy brick (2026-11-26; Folk's chevron before). The radish man is a lanky cartoon man, not a toy: Everyday
  Folk. The office worker, hoodie guy, "Karen" and salaryman downloads are zombies: Horrors & Creatures.
- **Like histories side by side (owner, 2026-11-26):** `CHARACTER_NEIGHBOURS` keeps each row's periods together: the
  famous real people in Legends in time order (General Cherrytree, Poor Richard, Honest Abe, The Rough Rider, Prof.
  Quanta), Mesoamerica, the Crusades and the knights (Sigrun Frostmane with them); the Wild West and Southern Africa in
  Everyday Folk; the Civil War, WW2 and Vietnam in Soldiers & Spies; Egypt and the city's dead in Horrors.
- **Fishy Fred** takes the scuba fish ("bass diver 3d"; id, name and place kept, no longer small) and **Puddles
  Ironbill** the tennis duck ("petite scrappy tennis duck 15k"; renamed **Puddles Backspin**, small): both the owner's
  own (2026-11-26). **Biscuit** and **Kiko Banyan** are removed (a saved pick plays Sterling Purrcival and Chester
  Knuckleby); Kiko's place as the Jungle Steps unlock in content/campaign.json goes to Ziggy's Aztec look.
- **Removed completely (owner, 2026-11-26 (2)):** The Purple Comet, Frost Viking (the Frozen sector's boss is
  Frostmane), Scamp, Armored Sentinel, Steel Guardian, Botney Mullz, Goblin Gunslinger, Sugar Skull, The Masked Figure,
  The Hollow Pilgrim and Cap'n Rusty Barnacle (the 11-26 pirate model with him; four new pirates are coming). Each plays
  a near look of the owner's own in `RETIRED_LOOKS` (Frost Viking Sigrun Frostmane, Scamp Chester Knuckleby, the
  Barnacle Scarlet Brinewell, the three machines Fuse Hollister, and so on); the pirate NPC role wears Scarlet
  Brinewell; the campaign's allies, companion and reward that named one take a current look. The Hollow Pilgrim's
  glide stays in code as `locomotion: 'roll'` (the Baseball Robot's, and the coming snowman's). **Dredge Marrow** moves
  to Legends.
- **Teddy:** his model is the owner's replacement already (the 11-25 "Rigged Teddy Bear"; owner, 2026-11-26: it is
  in the game as Teddy, nothing more to swap).
- **Kato Emberline** (`core.ashwalker`, the ash-painted tribal look the id had: "ash tribal", its new model, with the
  old bio) and **Shaka Mpande** (`core.shaka`: "shaka mpande", a red-beret commander in a leopard sash). Built the
  other way round at first (Shaka on `core.ashwalker`, Kato on `core.ashtribal`); the owner, 2026-11-26: "Kato is
  Ashwalker's true replacement", so Kato took the id and place and `core.ashtribal` is retired to it (RETIRED_LOOKS).

### Variants: the chimp (owner, 2026-11-26)

"A chimp character with 10 variants, unlocked through challenges." One character, **Ziggy Bananas** (`core.chimp`), with
ten looks, one per era: Aviator (the base), Egyptian, Aztec, Roman, Cowboy, Ninja, Vietnam Soldier, Disco Operative,
Cyber Commando and Scrapper. Each look is its own manifest and model:
- the base names its own label (`variant`); every other look names the base (`variantOf: "core.chimp"`) and its label,
  and keeps the base's group, collection, tier and body (the checker holds this);
- Character Select shows one tile (the base's); under the name and text stands the **variant picker**, a button per look: a
  click shows that look, Equip takes it, and the tile wears its tick for any of them (`lookVariants` in looks.ts);
- a variant is never an automatic pick (random, bots' rotation, Roulette: `pickableLooks`), but any list of the
  roster (the bot manager, MapMaker's Figures) can name one;
- **locks:** each look is its own unlock through `characterUnlocked` (shared campaign/unlocks.ts), so with
  `CHARACTER_LOCKS_ON` off (now) all ten are open; once the unlock-by-play rules exist, each variant's challenge unlocks
  its look id (a locked one shows dimmed with a lock on the picker). The eras match the sectors (docs/CAMPAIGN_GDD.md):
  Egyptian the Sunken Dynasty, Aztec the Jade Empire, Roman the Iron Republic, Cowboy the Last Frontier, Vietnam
  Soldier and Aviator the Wars, Disco Operative Urban Breakdown, Cyber Commando Neon Tomorrow, Scrapper After the End,
  Ninja open.

### Random bots wear variant looks (owner, 2026-11-27: "random variants for bots")

A random bot dealt a character with variant looks wears one of that character's looks at random, the base included,
and looks a player must unlock (Patchwork Polly) too:
- **a character counts once:** the match's deal (`botLookOrder` over `castLooks`) is still of base looks, so Ziggy with
  eleven looks is no likelier than anyone; the bot then wears one of the character's looks (`castVariants` in
  botThemes.ts: `lookVariants`, core tier, no MapMaker-only looks), each as likely (`botVariantPick` in looks.ts);
- **the same for everyone:** the pick is from the match seed and the bot's slot, so host and dedicated server agree;
  clients get the variant id in the roster like any look and preload it;
- **seed 1** (tests, `?test=1`) keeps the base, as the deal keeps roster order;
- one bot a character while the pool lasts (the deal steps past characters other bots wear, by `lookBase`); a recast
  keeps a bot in a variant of a character still allowed; a variant the bot-characters setting leaves out (a
  Soldier-named zombie under Zombies & Skeletons) stays out;
- names and sizes follow the look worn (Cowboy Ziggy is named Cowboy Ziggy and is small like Ziggy).
Hand-picked bots (bot sets), Roulette and Random characters are unchanged. Tests: shared `botVariants.test.ts`.

### The 11-26 round (b): T-TreeFitty's looks, The Veiled Vanguard (owner, 2026-11-26)

- **T-TreeFitty** (`core.t350`, id and place kept) is the owner's "Skinny T1000" now, with five variant looks like the
  chimp's: Original (the base, "Skinny T1000 Base"), Disco, Lifeguard, Tourist, Tutu and Suit (`core.t350_<label>`,
  `variantOf: "core.t350"`, orders 264-268; open while `CHARACTER_LOCKS_ON` is off, each its own unlock later). The
  community T Pose Automaton no longer ships.
- **The Veiled Vanguard** (`core.vanguard`, id and place kept; was Luther Vanguard, a name that no longer fit) is the
  owner's "Dark Hooded Entity": she (`body: female`), spirit blood, and she **floats** (`locomotion: roll`, the glide
  the Baseball Robot has and The Hollow Pilgrim had: legs still, no walk cycle, leaning into her motion). The
  community futuristic warrior (and its grafted hands, handgraft.mjs) no longer ships.

### The 11-26 round (c): the evening's owner calls (2026-11-26)

- **New rows:** **Pirates** (`pirates`, after Legends): Cap'n Ezra Blackwake (the "pirate remeshed 15k" captain), Mr.
  Gideon Tarr (the first mate) and Scarlet Brinewell (from Legends). **Holiday** (`holiday`, after Toys): Kris
  Kringleton (Santa), Hazel Hexley (the witch), Jingle Tinsel (the elf), Chilly Flakesworth (the snowman, who glides:
  `locomotion: roll`), Uncle Spangle (Uncle Sam), Punkin (the pumpkin scarecrow on Punkin's id), Gobbles Plymouth (the
  turkey pilgrim) and Hopsworth Eggleton (the Easter bunny). Each row is a bot type, has a Roulette fallback (the
  flintlock pistol, the flare gun) and its own rank titles and mark (the table above).
- **Variant characters** (like the chimp's; each look keeps its id, so a saved pick plays that look on the picker; a
  variant may have a body of its own): Dog Tag Doyle the skeleton (Desert Storm, the base; WW2: Grinning Gus's id;
  Vietnam: Zombie Soldier A's; Biker: Spiked Skeleton Biker's; Civil War: Bugler Bonesby, new; Pirate: Bonejack), Dez
  Kickley (Hiro, Marla and Linda: the four zombies), Goblina (Snikkit, Goblin Warlord), Ziggy Bananas (Chester
  Knuckleby), Teddy (Patchwork Polly), Freaky Frida (Scary Larry) and Ryker Voss, the space mercenary (Prison, the
  base; Space Hunter, Gladiator, Smuggler, Wasteland).
- **MapMaker only** (`npcOnly`: placed as figures and a map's own bots, off Character Select, the bots' automatic
  picks, bot types and Roulette; a saved pick plays `NPC_ONLY_PLAYS`'s look): Groaner, Shambler and Fearsome Undead
  (Dez), Sir Galloway (Ser Godric Vale) and Ser Brannock (Ser Aldous Lionmane). Zombies mode's zombies wear the three
  and Dez's four (`ZOMBIE_LOOKS`).
- **New models on the old ids:** Gorgle (the creature goblin), Count Bonesworth (the crypt vampire), the skeletons,
  Punkin, Imperial Guard and Lancer Mei (the dynasty pair, to Legends with the Khan), The Visitor (the classic grey
  alien), Spacewalker and Starfarer (the classic and future astronauts), Botboy (the astro boy robot, a normal robot's
  size), Emerald Robot (the scout robot), Field Medic Automaton (the sci-fi medic robot), Barnaby Bruin (the noble
  bear), Octo Buddy (the streetwear octopus) and Pink Mantis (the pink-suit mantis, to Animalia).
- **New characters:** The Pale Stranger, Mujina (the faceless spirit) and Grimspire (the gargoyle) in Horrors;
  Astrid Stormbrand and Ulf Ravenshield (the vikings, with Sigrun Frostmane), the Khan of the Steppes (with Imperial
  Guard and Lancer Mei), Valeria Sandstorm and Imperator Laurel (the gladiators), Ser Aurelian Dawnshield (the
  paladin, with the medieval knights) in Legends; Sgt. Samir Haddad (the Republican Guard, by Desert Storm) in Soldiers
  & Spies; Ryker Voss, Dusty Orebeck (the space mining engineer) and Zorp Gleebix (the abnormal alien) in Outer
  Space. Names are ours; the famous real people have made-up names (the Khan, Imperator Laurel).
- **Removed completely** (RETIRED_LOOKS to a current look, no chains; Roulette, the campaign, the classic bot set and
  Zombies to current looks): Rattles, Warrior of the Skies, Sun Warrior, King Aldric, Old King Halvard, Coffee Brown
  (Cleo Groovestone takes his place), Warrior Sentinel, Steampunk Warrior, Mister Lanky (Rad Rootley takes his place),
  Merrow the Wise (Astor Moonvale), Alien Biker, Reef Wanderer, Alien Encounter, Spud Marshal, Beanie Alien, Shadow
  Enforcer, Star Voyager (Spacewalker), Virtua Soldier, Tactical Soldier, Pemberton, Sentinel in Green, WWII Infantry,
  Customs Agent Zhao, Grunt '68 (Pfc. Danny Okerlund), Desert Ranger (Pvt. Hank Dowling), Spike Scavenger, The
  Prospector, The Racer, Velvet Vance, Rosa Rivets, and the queued Plains Scout and Lurcher.
- **Moves:** Cool Hands Rex to Legends; Anoobys to Horrors with the Egypt ones; Mummy Bot to Machines; Pink Mantis to
  Animalia; Bronzer to Everyday Folk. Side by side (`CHARACTER_NEIGHBOURS`): Silas Coilwhisper with the Wild West,
  Astor Moonvale and Brother Silencio with the medieval knights, Dredge Marrow, Ser Castor Brightmoor, Ignatius Slagg
  and Madame Zephyrine together.
- **Licences:** The Dapper, Baseball Robot, CRT Robot, Seetah J. Chloth and Bronzer are the owner's own (Meshy,
  owned; the owner, 2026-11-26).
- **Kato Emberline** is `core.kato` (`meshy_kato`); `core.ashwalker` and `core.ashtribal` play him.


### The Historical row, Legends slimmed, floaters hover (owner, 2026-11-27)

**Rows.** A new **Historical** row (`historical`, right after Legends in the tab order and on the jump strip): the famous
real people (made-up names) and the period characters, periods side by side, oldest first (one `CHARACTER_NEIGHBOURS`
list holds the whole row): Rome, the vikings, the medieval knights and the Crusades, the Mongols and the Asian
dynasties, Mesoamerica, the famous people (by their own period), Southern Africa, the Wild West and the plains. It is a
bot type (`historical`; the old knight, ninja, barbarian and cowboy name sets fold into it), its Roulette fallback is
the crossbow, its rank mark a column (titles in the table above). **Legends** keeps seven, in the owner's order: Tetl
Stonewarden, Dredge Marrow, Ser Castor Brightmoor, Ignatius Slagg, Madame Zephyrine, Sigrun Frostmane, Aurelio
Dawnmantle. Soldiers keep their own row; the mummies and Egypt's undead stay in Horrors. Each call below was made from
the character's portrait (`packages/client/public/portraits/<look>.webp`, captured by tools/content/capture-portraits.mjs).

| Character (look) | Before | After | Why (from the portrait) |
|---|---|---|---|
| Valeria Sandstorm (`core.gladiatrix`), Imperator Laurel (`core.caesar`) | Legends | Historical | Rome: arena fighter, laurel and toga |
| Astrid Stormbrand (`core.vikingf`), Ulf Ravenshield (`core.vikingm`) | Legends | Historical | vikings (Sigrun Frostmane stays in Legends) |
| Ser Godric Vale (`core.templar`), Ser Aldous Lionmane (`core.lionheart`), Emir Tariq Falconsword (`core.emir`), Kaiser Ironhelm (`core.gothickaiser`), Ser Aurelian Dawnshield (`core.paladin`) | Legends | Historical | medieval knights and the Crusades |
| Astor Moonvale (`core.ts2wizard`) | Legends | Historical | a storybook wizard; the owner put him with the medieval knights (2026-11-26) |
| Sir Galloway (`core.galloway`), Ser Brannock (`core.brannock`) (MapMaker only) | Everyday Folk | Historical | medieval men-at-arms |
| Khan of the Steppes (`core.khan`), Imperial Guard (`core.imperialguard`), Lancer Mei (`core.mei`) | Legends | Historical | the Mongols and the Asian dynasties |
| Balam Nightclaw (`core.aztecjaguar`), Talon Skycrest (`core.eagleclan`) | Legends | Historical | Mesoamerica: jaguar and eagle warriors (Tetl stays in Legends) |
| General Cherrytree, Poor Richard, Honest Abe, The Rough Rider, Prof. Quanta (`core.washington`, `franklin`, `abe`, `roosevelt`, `einstein`) | Legends | Historical | famous real people, in that order |
| Shaka Mpande (`core.shaka`), Themba Ironspear (`core.zuluwarrior`), Kato Emberline (`core.kato`) | Everyday Folk | Historical | Southern Africa |
| Dusty Ranger (`core.dustycolt`), Cutter McCrae (`core.outlawranger`), Silas Coilwhisper (`core.snakeshaman`), Thornweaver (`core.thornweaver`) | Everyday Folk | Historical | the Wild West; Thornweaver the plains huntress beside it |
| Brother Silencio (`core.ansel`), Elder Tomo (`core.elder`), Grandpa Chains (`core.grandpachains`) | Legends | Everyday Folk | the owner's call |
| Cool Hands Rex (`core.trex`) | Legends | Everyday Folk | a dinosaur in a suit and shades: a gangster, not a legend or a period |
| The Veiled Vanguard (`core.vanguard`), Iron Knight (`core.knight`) | Legends | Outer Space | the owner's call |
| Everyone else in Everyday Folk (Biker Gang Girl, Bronzer, Cal, Chef Basile, Cleo Groovestone, Hazmat Joe, Old Timer, Orange Suit Engineer, Patches, Rad Rootley, Rourke, Sgt. Mackie, The Butcher, The Dapper, The Mechanic) | Everyday Folk | Everyday Folk | everyday people |

**Floaters hover.** A manifest's `"locomotion": "hover"` with `"hover"` (metres at a 1.8 m body; 0.3 left out, at
most 0.8) floats the body clear of the ground as if flying: it glides as a rolling body does (no walk cycle, leaning
into its motion), drawn `hover` × its size up with a calm bob (2.5 cm up and down over 3.2 s: a slow sine, no flicker),
idle, walking and running (`CharacterAnimator.hover`, `hoverScaleOf`); in the menu those with feet stand (below). Seated or seen from its own eyes
(full-body first person) it eases down; dead it drops to the ground. Its hit shapes are measured that far up
(tools/content/hitboxes.mjs; `hover` on its entry) and are the standing ones in every stance, since a hovering body is
drawn upright crouched or prone (it hunches): shots land on what is seen. Its movement, eye and collider are a
player's as before. The Veiled Vanguard and Mujina hover at 0.3 m; the Baseball Robot, Chilly Flakesworth and the
others keep `roll` on the ground. A model built with `hover` has its legs riding the pelvis, as a roller's do
(prepare-meshy-characters.mjs); neither model was rebuilt.

**Their legs hang (owner, 2026-11-28: "it looks odd when she's floating and has feet as if they are planted").** Off the
ground a hovering body's legs take its look's `hoverPose` after the clips, in as far as it is lifted (eased down with
the lift: seated, dead or in full-body first person they stand as the clips pose them; `HOVER_POSES`
in characterAnimator.ts): `dangle`, left out, sets the legs whatever the clips do (their standing stance splays
the knees and, on The Veiled Vanguard, stretched a strand of skin between her calves): each thigh 0.1 rad ahead of
straight down, the shin 0.35 rad back from it (soft knees), the toes 0.85 rad down past a flat sole, each leg swaying
0.06 rad with the bob, half a bob apart; `thrusters`, for jets under the feet (Botboy, owner: "he has propulsions
under his feet … like an iron man"), sets each thigh straight down, turned 0.05 rad in toward the other, the shin 0.06
rad back (the slightest bend), the sole flat to the ground. Each joint is aimed (`aimJoint`), and the toes are pitched
from the body's flat sole: its ankle-to-ball line as bound (the rest stance stands flat-footed) already slopes some
30–45° down on the Meshy rigs (`soleSlope`), so a pitch from level tipped `thrusters` toes up and pointed `dangle`'s
only a little. `clips` keeps the clips' legs. A build used to put a hovering body's legs on the pelvis, as a roller's (they never
moved); now only a roller's and a `hoverPose: clips` body's are (prepare-meshy-characters.mjs), and The Veiled Vanguard
was rebuilt from her download so her legs can hang (grips refitted, portrait captured). Mujina's model already had
its legs; Botboy (built before he hovered) has his, and takes `thrusters`. A body whose legs ride the pelvis
(Wisp Linenwick: a sheet below the waist, `fixes.cloth`) shows no change.

**In the menu everyone with feet stands** (owner, 2026-12-28: the feet dangled in Character Select; `frontend/plantedFeet.ts`).
The standing clips are a rifleman's: one foot before the other, toes down. Of the 225 looks that stand in play 194 had their lower
sole more than 1 cm over the ring and 15 sank in, by up to 4 cm; the five that hover hung 17 to 28 cm up. In the menu both feet now
stay where the body was bound, a relaxed stance with flat soles; the clips move everything from the hips up, and the knees follow.
The soles are looked at once, as a look comes in (3 to 13 ms), not every picture. Of all 230 looks with feet, 219 have their lowest
point within 5 mm of the floor and all within 1.7 cm (a boot's cuff or a coat's hem that hangs on the shin), and none slides through
the idle or a turn. Wisp Linenwick has no feet and still floats; the rolling bodies are as they were. The ring, its shadow and the
figure share one floor in the page (`--c-floor` in `design/collection.css`). Matches don't use any of it.

**Stances by locomotion** (owner, 2026-11-28): a floater (`hover`) stays upright: crouch, prone and the slide do
nothing, and a dodge out of a sprint is a dodge-step, never the crouched roll. A glider (`roll`) can't crouch (the
crouch key does nothing, no slide or roll either) but goes prone, and stands straight up from it. Movement clamps the
asked stance (`stanceFor` in sim/constants.ts, from `locomotionOf(look)`; the host and client prediction pass the
look's locomotion in `MoveEnv.locomotion`), so the camera height, the collider, the hit shapes, the HUD's stance label
and what others see follow it; bots pick only the stances their body can take (`CombatantView.locomotion`).
Test: packages/shared/test/locomotionStances.test.ts.

### The pirates in Historical, the real people by their real names (owner, 2026-11-28)

Owner, 2026-11-28: "pirates should be in historical. as for the real people, lets keep their real life names since they
are famous historical figures, no need to hide them"; then "khan should be in historical row next to other real folks"
and "move julius too".

**Pirates.** Cap'n Ezra Blackwake, Mr. Gideon Tarr and Scarlet Brinewell (`core.piratecaptain`, `firstmate`,
`femalepirate`) are in Historical, together as the age of sail after Mesoamerica. The Pirates row (`pirates`, 2026-11-26)
is retired: no section, no bot type (11 types now), no Roulette fallback of its own (the pirates take Historical's
crossbow unless their own signature says otherwise). A saved `pirates` (a bot-characters setting, a map's cast, a server
rule, a group) reads as `historical` (`CAST_ID_ALIASES`, `CHARACTER_GROUP_ALIASES`), and the old `pirate` name set's
bot type is Historical too (it was Legends). The pirates rank with Historical's titles and its column; the anchor badges
(`pirates1` … `pirates9`) stay defined so no badge id changes, worn by no one.

**Real names.** Ids, bios and rows kept; only the display names change:

| Look | Was | Now |
|---|---|---|
| `core.caesar` | Imperator Laurel | Julius Caesar |
| `core.khan` | Khan of the Steppes | Genghis Khan |
| `core.washington` | General Cherrytree | George Washington |
| `core.franklin` | Poor Richard | Benjamin Franklin |
| `core.abe` | Honest Abe | Abraham Lincoln |
| `core.roosevelt` | The Rough Rider | Theodore Roosevelt |
| `core.einstein` | Prof. Quanta | Albert Einstein |

Shaka Mpande already had his own name. No other character is modelled on a real person (checked by every manifest's
name, bio and source model name); the fictional ones keep theirs.

**Order.** The famous real people sit together in the Historical row, by period: Julius Caesar, Genghis Khan, George
Washington, Benjamin Franklin, Abraham Lincoln, Theodore Roosevelt, Albert Einstein (one stretch of the row's
`CHARACTER_NEIGHBOURS` list; real people still to come go in by birth: Tesla after Lincoln, Churchill and Patton after
Roosevelt). Shaka stays with Southern Africa (owner, 2026-11-26). The row: Rome's arena, the vikings, medieval and the
Crusades, the Asian dynasties, Mesoamerica, the pirates, the famous real people, Southern Africa, the Wild West and the
plains.

### Character round (d): new models, three real people, a sheet ghost (owner, 2026-11-27/28)

All made by the owner in Meshy (Meshy, owned; `assets-src/meshy-owned/License.txt`), built from the Drive downloads one
at a time (2048 KTX2, 12k triangles, rebaked), grips fitted, portraits captured.

**New models on the old ids** (id, name, row and stats kept; the models before them no longer ship). Eleven came as
`Meshy_AI_Meshy_Merged_Animations.glb`, one name for all; each was matched from a contact sheet beside the character's old
portrait and saved as `Meshy_AI_Meshy_Merged_Animations_<Drive id>.glb` (its manifest's `source.file`):

| Character (look) | Drive id | What it is now |
|---|---|---|
| Hazmat Joe (`core.hazmat`) | 1qxEnlWpyAyv1mGKVpAQyWE4aPp6IRSoR | yellow hazmat suit and gas mask |
| Inspector Bigotes (`core.inspector`) | 1yWb-2MjuOgFmCi6q_ZOCRgB1hMQYY06B | the robot mariachi: charro suit, sombrero, moustache |
| Iron Knight (`core.knight`) | 1u3Vsb-lGE4-2RrWPIw361epdh17CojPP | dark iron plate armour |
| Old Timer (`core.oldtimer`) | 1PoyiB3eCSJ2aymjpYbTwluOwOhHUdn7_ | white-haired old man in a worn suit |
| Pharaoh Mummy Warrior (`core.pharaoh`) | 1DI-mq0cYGwCkEFlDv9HBHHTeJO5FU0rs | gold nemes, skull face with gold eyes |
| The Mechanic (`core.mechanic`) | 1DD3rUCuM32BYVJRzpgk2WjupW5mFJFp7 | blue overalls, red cap, tool belt |
| Azure Sentinel (`core.azuresentinel`) | 1qEXqlZWeLm3uYdjeOg5zvbw3VXQiXO4D | blue camouflage armour and a gas mask (the old model's recolour dropped) |
| Flt. Lt. Ember (`core.ember`) | 1VoiKQgeOiAkk0lKz9UCtz8SiWtXcmxZ2 | olive flight suit and helmet |
| Kenji (`core.resolvesoldier`) | 1K1bahVE0oQgvwgcYpsTZ__uB_i72_MDC | spiky-haired soldier in tactical gear |
| Mummy Bot (`core.mummybot`) | 1Nt_448qp1xV9bDmt39I7MS73v3RD-9Kv | wrapped robot, metal limbs and cyan eyes under the bandages |
| Stealth Operative (`core.stealthop`) | 1Mnirz5-gAoCfiF1YGdegjtuxPfmfBFYQ | black stealth suit, long ponytail |

And Ricochet (`core.ricochet`: "Ricochet Pearlescent 15k"), Space Marine (`core.spacemarine`: "Alien Space Marine 15k",
small as before) and Rourke (`core.rourke`: "Rourke Hobo Commando 15K"). Patches and Genghis Khan keep theirs (owner).
The old models' hand-set fixes (hand scales, holds, grips, the Azure Sentinel's recolour, landmarks) went with them; the
grip fit replaced them.

**New characters:**

| Character (look) | Row | Roulette signature | From |
|---|---|---|---|
| Slugger Boltsworth (`core.baseballbot`) | Machines, beside the rolling Baseball Robot (`CHARACTER_NEIGHBOURS`) | Baseball Bat | "robotic baseball player 10k", a biped |
| Maestro Redcrest (`core.cardinal`) | Animalia, where the roster's other dressed-up birds are (Corvin Blackquill, Ace Featherstone) | Burst Rifle | "cardinal maestro 15k" |
| Decimus Stonejaw (`core.gladiator`) | Historical, Rome's arena after Valeria Sandstorm | Spear | "rigged male gladiator" |
| Nikola Tesla (`core.tesla`) | Historical, after Abraham Lincoln | Arc Caster | "TeslaRigged" |
| Winston Churchill (`core.churchill`) | Historical, after Theodore Roosevelt | SMG | "ChurchillRigged" |
| George S. Patton (`core.patton`) | Historical, after Winston Churchill | Revolver | "GeneralPattonRigged" |
| Wisp Linenwick (`core.sheetghost`) | Horrors & Creatures; hovers | Freeze Ray | "TS2 Gliding Sheet Ghost 3D" (unrigged) |

The famous real people in the row: Julius Caesar, Genghis Khan, George Washington, Benjamin Franklin, Abraham Lincoln,
Nikola Tesla, Theodore Roosevelt, Winston Churchill, George S. Patton, Albert Einstein. Bot names and rank titles come
from each one's row as for everyone (Historical's, Machines', Animalia's, Horrors').

**The sheet ghost.** Meshy could not rig the download, which stands with its arms out level (a T-pose from the waist
up) over a sheet that hides any legs. It is rigged here (the in-house path, "Rigging an unrigged download") onto the same
rig every Meshy character rides, the skeleton Vanguard's Mixamo joints are mapped onto, with hand-set `landmarks` fitted
to the T-posed arms (shoulders at 0.775 of its height, hands out to 0.525 either side) and its spine; the sheet below
the waist rides the hips (`fixes.cloth`) and, as a hovering body (`locomotion: hover`, 0.3 m), everything the legs
would hold rides the pelvis. Rebaked at 10k triangles (the download's own count).

**Botboy hovers** (`locomotion: hover`, 0.3 m) like The Veiled Vanguard and Mujina; his model was not rebuilt.

### Character round (e): Ricochet's two looks, a Roman, a Royal Engineer and eight more (owner, 2026-11-28/30)

All made by the owner in Meshy (Meshy, owned), built from the Drive downloads (rigged and animated on Meshy; 2048
textures, 12k triangles, rebaked), grips fitted, hitboxes measured, portraits captured. Every new one has a made-up
name (the download's label in its manifest's notes).

| Character (look) | Row | Drive id | The download |
|---|---|---|---|
| Ricochet (`core.ricochet`, variant "Male") | Outer Space | 1T6auSa7vcYSKZUrZtkD9zIVdTLxQRopM | Male Ricochet Rigged: his main look now |
| Pearl Ricochet (`core.ricochet_pearl`, variant "Female", `variantOf: core.ricochet`) | Outer Space | 1gwOIuz3jlMavgyTY6bNbGp2rumXvRFhT | Ricochet Pearlescent 15k (his look 2026-11-27 to 11-30), a female body |
| Lucius Gravitas (`core.romanforum`) | Historical, after the gladiators | 1OmaREZpafh1ecaUAsy22MV4rIcy3WtnI | Roman Forum Member: a laurel-wreathed senator in a toga |
| Lt. Percival Thornbury (`core.royalengineer`) | Historical, after the Zulu warrior (Rorke's Drift) | 1rWtCHzkbZBxAQMtcb0Y0ZWxTOLybmS2D | Royal Engineers Officer: red tunic, white pith helmet |
| Kix Vantharr (`core.insectoidhunter`) | Outer Space | 1m-XwWKiJoe5aFh0f0l4G9nANv6JGc8oJ | Insectoid Alien Hunter |
| Cosmo Peelwright (`core.bananaman`; was Lenny Peelington, then George Michael, renamed 2026-12-10 to an original name) | Everyday Folk | 1P92OGiIwcKq-wM3wgsDCp1bQBQ3pGkcI | Banana Man: banana suit, top hat, mirror shades |
| Sprocket Sully (`core.rustyhustler`) | Machines | 1AtcC4aVoiJnvoFXGdA_vcacDkDusellv | Rusty Hustler Bot |
| Vex Scrapjaw (`core.apexscrapper`) | Machines (since 2026-12-29) | 1a1qVWOd5eStW9jAnud3Rj_MbqGOa-JFo | Apex Scrapper Bounty Hunter |
| Orbo Glimmerfin (`core.fishbowlalien`) | Outer Space | 1O6Wr51SeHdm3u1oRqL0Ci9LTJEQQrKBb | Fishbowl Alien Astronaut: three eyes in a glass helmet |
| Crushinator 4000 (`core.crushinator`) | Machines | 1PYTlwCUneeFa3p7aEv4L3Xpn8jnZC9V_ | Crushinator 4000 (the name painted on him, kept) |
| Quartzanox (`core.crystalalien`) | Outer Space | 1i6vBZlBaMAn_4jF5JSmK-XECU9FDxdhO | Crystalline Rock Alien |
| Swish Holloway (`core.hoopsafro`) | Everyday Folk | 1AJ-bm9Ae6QP_uWAggYCQtVmGeNkvUrtw | Basketball Afro Player |

The eight from the subfolder `Meshy_AI_assets_20261128_152858` all download as `Meshy_AI_Meshy_Merged_Animations.glb`:
each is saved as `Meshy_AI_Meshy_Merged_Animations_<Drive id>.glb` (its manifest's `source.file`). The Royal Engineers
officer's ladder clips and the "indoor swing" dance (uploaded with him) are their own item, not built here.

### Hank Shelton's futuristic variant (owner, 2026-11-30 and 2026-12-13)

The owner found a variant for Coach Hank Shelton (`core.coachtortoise`) in the character uploads folder (2026-11-30:
"found a variant for hank shelton"; import started 2026-12-13: "start the futuristic tortoise import"). Made by the owner
in Meshy (Meshy, owned), built from the Drive download (rigged and animated on Meshy; rebaked, 12k triangles, a far copy
of a quarter), grip fitted, hitboxes measured, portrait captured with the base's framing.

| Look | Variant | Drive id | The download |
|---|---|---|---|
| Coach Hank Shelton (`core.coachtortoise`) | Classic (the base; the label is new) | (unchanged) | coach tortoise 15k |
| Coach Hank 3000 (`core.coachtortoise_future`, `variantOf: core.coachtortoise`) | Future | 1Zh0_y8fQKNpTpv369Miv1pWvMPIUapDI | futuristic tortoise 15k (59 MB, Mixamo skeleton with finger chains) |

- The build kept the download's own fingers (both hands whole) and re-seated its hips (2.5 cm) and ankles (5-6 cm), as
  every rigged download is; hands 21-22 cm, no `fixes.hands` needed.
- Grip fit: the rifle fitted (0.35 / 0.5 cm); the pistol's fit could not move the hands (5.8 / 5.0 cm from the
  reference, an outlier, "none" kept), as on the base, whose support hand is fitted at the fit's limit. In the pictures
  both hands sit on the pistol's grip, so it is left as measured.
- Pictures: `docs/pictures/tortoise-variant.jpg` (rifle and pistol from the front, side and back, run, crouch, the
  hands up close, the far copy at 28 m, the two looks side by side and their portraits).
- Unlocks: a variant like the others (each look its own unlock through `characterUnlocked`); `wip/unlocks-up-front`
  makes a variant follow its base.
- The name and bio are ours, for the owner to confirm or rename.

### Seven famous people (owner, 2026-12-28)

The owner made seven real people in Meshy (Meshy, owned) and asked for them in Historical by their real names. Built from
the owner's Drive downloads (rigged and animated on Meshy, Mixamo joint names; 11,000 triangles, a far copy of a
quarter), grips fitted, hit shapes measured, portraits captured; their paintings are Astra's for the owner. Every file in
the Drive has the same name, so each was saved by its manifest's id (`meshy_<word>.glb`).

| Character (look) | In the row | Starts with | Roulette signature | Set by hand in the manifest |
|---|---|---|---|---|
| Cleopatra (`core.cleopatra`) | after Julius Caesar | Scimitar | Spear | `heels`; `skin.near`: her dress and the cape over it bend together, the dress cut where the cape hides it |
| Joan of Arc (`core.joanofarc`) | after Cleopatra | Gladiator Shield, Gladius | Spear | steel sleeves in first person (`firstPerson.cloth`) |
| Leonardo da Vinci (`core.davinci`) | after Joan of Arc | Crossbow | Crossbow (the row's) | nothing |
| Annie Oakley (`core.annieoakley`) | after Theodore Roosevelt | Heavy Revolver, Lever-Action | Marksman Rifle | `heels`; `skin.rigid`: her long hair rides the chest, not the head |
| Rasputin (`core.rasputin`, large) | after Annie Oakley | Heavy Revolver | Heavy Revolver | `surface: rebake` |
| Harry Houdini (`core.houdini`) | after Rasputin | Covert Pistol | Pistol | `surface: rebake`; white sleeves in first person |
| Amelia Earhart (`core.ameliaearhart`) | after George S. Patton | Flare Gun | Flare Gun | `skin.rigid`: the scarf's end rides the chest, not the arm |
| William Wallace (`core.wallace`, 29 Dec) | after Cleopatra | Battle Axe | Battle Axe | nothing |
| Oda Nobunaga (`core.nobunaga`, 29 Dec) | after Leonardo da Vinci | Katana | Katana | nothing |
| Wolfgang Amadeus Mozart (`core.mozart`, 29 Dec) | after Benjamin Franklin | Flintlock Pistol | Flintlock Pistol | nothing |
| Suzy FunFun (`core.tatterdoll`, small, 30 Dec) | after the Ragdoll | the match's kit | Sawed-Off | nothing |
| Billy FunFun (`core.rustydoll`, small, 30 Dec) | after Suzy FunFun | the match's kit | Nailgun | nothing |
| Harlow Barksdale (`core.terrier`, 30 Dec) | after the Shiba | the match's kit | Machine Pistol | nothing |
| Dee Bellylaff (`core.poodle`, 30 Dec) | after Harlow Barksdale | the match's kit | Revolver | nothing |
| Tonkazan (`core.sumopig`, large, 30 Dec) | after the Warthog | the match's kit | Shotgun | nothing |

- **Extra bones.** Five downloads carry more bones than a body (hair, scarf, wings, chain, beard). The importer gives each
  one's skin to its nearest ancestor among the body's joints. Two of those were wrong in play and are set by hand: Annie
  Oakley's hair hung from her head like a board and made her head shape 25 cm across its radius (now 16 cm), and Amelia
  Earhart's scarf followed her left arm into her own view.
- **Annie Oakley's hands** have a middle finger and a thumb only, two joints each, and her rig has no toe joints. The
  importer shares the glove over four fingers as for any hand without finger joints, and levels a foot without toe joints
  on its sole.
- **Heels.** Annie Oakley's boots and Cleopatra's sandals keep the download's foot pitch (`heels`); without it their ankles
  sat 6 to 8 cm down in the heel.
- **Grips.** The rifle's fit is within 0.5 cm for the shooting hand and 1.9 cm for the support hand. The pistol's fit
  could not move the hands (3.3 to 8.1 cm from the reference, outliers, "none" kept), as on Coach Hank 3000; in the
  pictures both hands sit on the grip. The audit flags two holds, Cleopatra's open palm on the rifle and Joan of Arc's
  elbow on the shotgun, and nothing on the pistol, the Spin Gun or the Spear.
- **Known left.** Close up, a few small specks of Cleopatra's dress still show through her cape when she crouches, and in
  a fast stride her back foot swings through it. Leonardo da Vinci's folded wings count as body, as other looks' back
  packs do, and so does the start of Amelia Earhart's scarf.
- **Swimming and ladders** have no motion of their own in the animator: the body keeps its walk or its pose in the air.
- Pictures (`docs/verify/2026-12-28-historical-seven/`): `grips.jpg` (rifle, pistol, Spin Gun, shotgun, Spear),
  `moves-1.jpg` and `moves-2.jpg` (standing, walking, running, crouching, prone, in the air, sliding), `close.jpg` (Annie
  Oakley's hands, Leonardo da Vinci's wings, Harry Houdini's chain, Cleopatra crouching), `first-person.jpg`, `far.jpg`
  (17 m, the full model, over 19 m, the far one), `match.jpg` (a match on Low over High).
