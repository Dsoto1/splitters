# Loading: what a first visit downloads

Until 0.3.0 the client was one 22 MB script (4.4 MB gzipped) that a first
visit had to download, parse and run before the main menu could draw. Now the
menu loads only what it draws, and the rest comes on demand or while the menu
sits idle.

## What was in the one script

Measured with a module-size dump of the 0.3.0 build (sizes before minifying):

| | |
|---|---|
| every map in `maps/` (eager `import.meta.glob` in main.ts) | 15.0 MB |
| Rapier (`@dimforge/rapier3d-compat`: its WebAssembly inlined as base64) | 4.3 MB |
| Babylon (engine, materials, meshes, post-processes, glTF with every extension, flow graph, audio…) | ~7 MB |
| the match, MapMaker, shared sim and content tables | ~2.5 MB |

## How it's split now

- **The menu** (`index-*.js`, plus `babylon-*.js` and `vendor-*.js`, which
  index.html modulepreloads): main.ts, the front end, the menu scene, the
  engine, the shared tables the menu reads, and the part of Babylon those run.
- **Maps**: one chunk per file in `maps/`, loaded when a map is played, opened
  in MapMaker or its plan is drawn. The menu draws its cards from
  `virtual:map-index` (`packages/client/mapIndexPlugin.ts`), worked out at
  build time with the same `loadMap` / `playableModes` the menu used to run on
  every map at startup (`src/mapIndex.ts`). A card's plan draws once its map is
  in; the setup panel shows "Loading …" for the moment a map takes. The home
  screen's featured map loads alongside the engine; its painting (`public/art/characters/`, about 150 kB) with its page.
- **Map content** (`client/src/mapContent.ts`, through `mapContentLoader.ts`):
  the tile tables (`map/catalog.ts` and the Style Pack pieces in
  `packTiles*.ts`), the prop table (`content/props.generated.ts`) and what
  reads them: `loadMap`, map geometry and `drawMapPlan`. It loads alongside
  the first map that is drawn, opened or played (a card's plan, Play, a
  playlist's next map), and with a match or MapMaker, which import the same
  modules. MapMaker's tile pictures import `mapMeshes.ts` on demand; the
  host's Change map reads your MapMaker maps through the match code. Three
  things keep it out of the menu's chunk, and each matters (Rollup puts a
  whole module in the first chunk that reaches it statically):
  - `@tiletrigger/shared` declares `"sideEffects": false`, so a module the
    barrel (`shared/src/index.ts`) re-exports but the menu doesn't use isn't
    one of the menu's dependencies. Keep shared free of import-for-effect
    modules; a table built at load from a call goes behind a lazy map
    (`ruleSpec` in `serverRules.ts`, `getProp`) or a `/* @__PURE__ */` call
    (`CORE_TILES`).
  - The light vocabulary the menu's modules read lives apart from the
    tables: `map/tileOptions.ts` (sides, edge styles, facades, labels; out of
    `catalog.ts`, which re-exports it) and `map/mapKeys.ts` (format version,
    NPC roles, factions; out of `schema.ts`, whose zod schemas have no purity
    annotations, so all of them stay once the module is in).
  - Menu code reaches map loading and drawing only through
    `loadMapContent()`. A static import of `loadMap`, `buildMapGeometry`,
    `mapPlan.ts` or `mapMeshes.ts` from anything the menu loads brings back
    about 190 kB gzip.
- **The match** (`game/matchCode.ts`: session, transports, physics init): a
  dynamic import at main.ts's mode switch. Physics (Rapier) initialises with it
  instead of before the menu. The match worker (`simWorker`) shares the page's
  Rapier file (`rapier-*.js`: same bytes, same hashed name, one download).
- **MapMaker**: a dynamic import when opened (the Character Designer, also one, was removed on 2026-11-25).
  MapMaker's Open list comes from the map index; a template loads when its row
  is seen or opened.
- **The weapon table** (`client/src/weaponTable.ts`, through `weaponTableLoader.ts`; below, "The weapon table"):
  `content/weapons.generated.ts` and what reads it (getWeapon, isWeaponHidden, weapon codes, model fallbacks,
  weapon sets' pools, classes, Roulette, the pickup table). main.ts starts it as the menu comes up (the hero holds a
  gun); the match code and MapMaker wait for it; Character Select and Profile show "Loading…" until it is in (rarely
  seen); a weapon icon asked for before it is in fills in once it is.
- **WebGPU's engine** loads only with `?renderer=webgpu`.
- **glTF**: Babylon's on-demand extension registration
  (`src/content/gltf.ts`); the extensions our models use are registered
  eagerly, the rest (interactivity and its flow graph, audio emitters, splats…)
  load only if a model ever needs one.
- **Graphics settings** (`game/graphicsSettings.ts`) moved out of
  `atmosphere.ts` (which re-exports them), so the menu's Options don't pull in
  shadows and post-processes.
- **Vendor chunks** (`vite.config.ts`): `babylon` (what the first load runs),
  `rapier`, `peerjs`, `vendor` keep their hashed names across releases while
  our code changes (the hub serves `/assets/` immutable for a year). The rest of
  Babylon (shaders, game-only parts) keeps Rollup's own chunks: a manual chunk
  would also take in the shaders the menu fetches on demand.

Hooks for browser tests are unchanged: `window.__front` once the menu is up,
`__editor` when MapMaker opens, `__cs`
when a match is ready.

## Prefetch

Once the menu has faded in and the page is idle (`requestIdleCallback`, at
most 2 s later), main.ts fetches the match code (with Rapier) and the map Play
opens on, so Start doesn't wait for them. Pressing Start before that just waits
for the same downloads with the menu still up (a second press replaces the
first). `?offline=`, `?join=` and `?autojoin` start the match code loading at once.

Last come the portraits Characters shows (`prefetchPortraits`, 2026-12-27): after the match code and the files the next
match starts with ("One-tap Play" below), three at a time and at low priority, as long as the menu is up. A painted
character's isn't among them: its tile there is a square of its painting. A page asks for the ones it shows itself, and
they go ahead of the rest; one that didn't come here is asked for there. The portrait of the character you choose is
fetched at once (`useLook`): Home's corner, Match Setup and the match's HUD show it, painted or not. In a match with
fireteams the squad list's (your side's) are asked for as soon as the players are known, before the bodies
(`portraitsFirst`, game/unlockPicture.ts; 8 kB each). On 3 Mbit/s, from a server that sends files in the order they are
asked for, all four mates' portraits are there when the match appears; behind the bodies they hadn't come 40 s into play.

## Numbers

0.3.0 against this change, both built the same way, served like the hub
(gzip), headless Chromium with SwiftShader, CDP throttling 10 Mbit/s and
40 ms per request, a fresh profile each run (`tools/perf/first-load.mjs`,
runs alternating, medians; the machine was shared, so Play times are noisy):

| | 0.3.0 | now |
|---|---|---|
| main chunk (raw / gzip) | 22.3 MB / 4.43 MB | 0.95 MB / 0.30 MB (`index`), + `babylon` 1.62 / 0.42, `vendor` 0.10 / 0.03 |
| the menu's first JS (`bundle-budget.mjs`, gzip 6) | 22.3 MB / 4.43 MB, 1 file | 2.68 MB / 0.74 MB, 3 files |
| JS transferred before the menu is up (incl. the featured map, shaders) | 4.50 MB | 0.86 MB |
| time to the menu (5 runs) | 8.7 s | 3.7 s |
| Play → in match, after 40 s on the menu (prefetch done; 5 runs) | 10.5 s | 10.3 s |
| Play → in match, pressed the moment the menu shows (3 runs) | 27.6 s | 20.4 s |

Play → in match is dominated by SwiftShader building the match (shaders,
meshes); on a real GPU both are far shorter. What matters is that it doesn't
get longer: by the time a player presses Start, the prefetch has normally
brought the match code and the map in. All of `dist` gzipped went from 7.6 MB
to 6.1 MB (the match worker no longer carries its own copy of Rapier).

## The budget (CI)

`tools/ci/bundle-budget.mjs` (CI's build and site jobs) adds up the JS a first
visit loads before the menu (index.html's entry and everything it imports
statically, i.e. its modulepreloads), gzipped as the hub serves it, and fails
over **810 kB gzip** (what players download); over **2.835 MB raw** it only prints a warning line (owner, 2026-12-01:
the raw total is what the browser parses, not what it downloads; `tools/ci/test/bundleBudget.test.mjs`). The budgets (owner, 2026-11-28: raised from 800 / 2800 with the menu at 799.7 kB gzip as the Armory's entry hook came in; the Armory's page itself and, from the same branch, Options → Controls' key list load on demand; it was 840 kB / 3 MB from the Snow and Desert City packs, ad1ba06, until
2026-11-09: step 1 below took the menu down to 649 kB, it grew back to 746 kB, and moving the measured hit-shape table
out of the menu, below, brought it to 714 kB / 2513 kB raw). Over budget usually means a static import
pulled something the menu doesn't draw back into the first load: make it a
dynamic `import()` at the mode switch that needs it. Raise the budget only on
purpose, in the commit that needs it (`BUDGET_GZIP_KB`, `BUDGET_RAW_KB` for the warning).

Content scalability step 1 (2026-11-03) took the menu's first JS from
837.0 to 649.0 kB gzip (2970 to 2305 kB raw; `index` 396.1 to 208.1 kB gzip)
by moving the map content out (above). The map content is about 149 kB gzip
(550 kB raw), fetched with the first map.

**The hit-shape table** (2026-11-09): `content/hitboxes.generated.ts` (~193 kB raw, ~32 kB gzip) rode in the menu's
`index` chunk because `sim/hitbox.ts` (reached by the menu through `sim/weapons.ts`) also held the look lookups the
match uses: Rollup puts a module's used code in the chunk of whoever reaches it first, and the lookups read the table.
The lookups now live in `sim/lookHitbox.ts` (match code, hitbox overlay), so the table loads with the match. To find
what's in the menu chunk, a throwaway Vite config with a `generateBundle` hook that lists each chunk's
`modules[id].renderedLength` (and gzips `code`) does it without source maps (a source-mapped build ran out of memory
here).

**The movement code and the kit props' table** (2026-11-18, the performance batch): at 2799.3 of 2800 kB the menu had
no room left. Three small modules the menu reads pulled in big ones: the buttons (`BUTTON_*`, read by the key bindings
and the class cards) lived in `sim/movement.ts`, so the movement code, the nav links (zipline, portals, passages) and
through them `content/kitProps.generated.ts` (156 kB raw) rode in the menu's `index` chunk; `hasTrack` (sim/rules.ts)
reached `map/track.ts` for `racePath`; `setIdRandom` (main.ts, test mode) reached the edit commands. They now live in
`sim/inputs.ts`, `map/racePath.ts` and `editor/ids.ts` (the old modules re-export them): the menu's first JS went from
2796.6 to 2646.9 kB raw (784.6 to 753.9 kB gzip; with music and announcer, merged after, 2799.3 to 2642.3 kB), the same budget. What left loads with the match and MapMaker, which
already import those modules (and the idle prefetch brings them in while the menu is up). A module the menu reads is
put in the menu's chunk whole, with everything it imports: keep what the menu needs in small modules of its own.

**The Character Designer removed** (2026-11-25): it was already a dynamic import (its chunk, 12.2 kB raw, 4.9 kB gzip,
is gone), so the menu's first JS lost only what the menu itself carried for it (the saved-designs list, Design new,
Customise, Yours and the kept design pictures): 2790.0 to 2786.8 kB raw, 792.2 to 791.2 kB gzip (`index` 1038.8 to
1035.6 kB raw, 340.8 to 339.8 kB gzip), the same budget.

**The Armory and Controls' key list** (2026-11-28; since December 2026 the Armory's chunk is `frontend/design/armoryPage.ts` with its sheet, fetched after Characters', which it shares the frame, the list and the turntable with; its list of the tiles' larger pictures, `weaponPictureIndex.ts`, comes with it, each picture as its tile comes near): the Armory (docs/ARSENAL.md, "Armory") is its own chunk, the menu
carrying only its entry hook (about 0.4 kB gzip); to make room, Options → Controls' key list (`frontend/controlsPage.ts`,
5.2 kB raw) left the menu for a chunk of its own, fetched half a second after the menu opens (a placeholder fills in
place until it is there): with limbs and the Armory on main, 798.7 kB gzip / 2791.5 kB raw. The owner raised the budget
to 810 / 2835 the same day.

**Story's Operations Database** (2026-12-03, `wip/menu-organised`): `frontend/storyScreen.ts` became its own chunk, fetched with Controls' key list shortly after the menu opens (Story shows its head and fills in place until it is there; since December 2026 the chunk is the Rift Atlas, `design/atlas.ts` with its sheet), to make room for the main menu's groups and corner buttons: 809.8 to 808.8 kB gzip, 2842.3 to 2839.3 kB raw, the same budget.

**The weapon table** (2026-12-01, owner's pick to make room for new guns and unlocks): at 2833.0 of 2835 kB the
weapon table (`content/weapons.generated.ts`, ~53 kB raw minified, and growing with every gun) rode in the menu's
`index` chunk: the menu reads throwables, classes, weapon sets and power-ups, and those modules lived beside the table
or beside code that reads it. Now:
- `weapons.generated.ts` holds only the weapons (and their codes); throwables, abilities and classes are in
  `equipment.generated.ts` (tools/content/weapons.mjs writes both).
- What reads the table is in `sim/weaponTable.ts` (weapons.ts re-exports it), `sim/thematicKit.ts` (withThematic;
  characterLoadouts.ts re-exports it) and `sim/weaponSets.ts`, whose light part (the sets, getWeaponSet,
  weaponSetList, mapWeaponSet…) moved to `sim/weaponSetDefs.ts` (re-exported).
- The say codes the menu's input code reads (`ROULETTE_SAY_*`, `CLASS_SAY_BASE`) are in `sim/inputs.ts`,
  `POWERUP_KINDS` in `sim/powerupRules.ts` (matchSetup.ts read it from items.ts, which brings the pickup table, which
  names its weapons from the weapon table); Match setup's power-up chips read `POWERUP_RULES` (a test keeps its labels
  the pickups' names).
- Menu code reaches weapons only through `loadWeaponTable()` / `weaponTableNow()` (the hero's gun, the Character
  Select loadout, Profile's optics, favourite and career weapons, model fallbacks, weapon icons).

The menu's first JS went from 2833.0 to 2744.2 kB raw (806.2 to 784.8 kB gzip; `index` 1081.8 to 993.1 kB raw), the
same budget; new guns now grow the weapon table's chunk, not the menu's. A static import of anything in
`sim/weaponTable.ts`, `weaponSets.ts`, `classes.ts`, `roulette.ts`, `items.ts` or `pickupRoll.ts` from a module the
menu loads brings the table back.

Shields that block (2026-12-02, `wip/shields-block`) went over by 0.7 kB: sim/hitbox.ts, sim/offhand.ts, the
character animator and game/pairView.ts are on the menu's path. The shield's hit shape and ray test went to
sim/shieldShape.ts (it puts its ray into hitbox.ts's `rayBody` with `useShieldRay` when the match loads), the
first-person place, raise and bash to game/shieldView.ts, and the third-person raise and a blade's guard beside a
shield to game/shieldArm3p.ts (the match's view installs them with `useShieldArm3p`; Character Select keeps the
blade's older hold until "Melee weapons held like guns"). Menu: 809.8 kB gzip, main 809.4.

**Headroom again** (2026-12-05, `wip/fixes-20261205b`): the menu sat at its budget (train 9d6cf5b2: 810.0 kB; main
after it 808.6), so any change could go red for code the menu doesn't run. Four things the first menu screen doesn't
need left its first JS, the budget unchanged: **808.6 to 759.5 kB gzip** (2839.1 to 2703.5 kB raw; `index` 357.3 to
308.1 kB gzip; `babylon` and `vendor` unchanged), about 50 kB of room.
- **The weapon table, again** (about 13 kB gzip, its chunk `weaponTable`): `frontend/portraits.ts` imported
  `getWeapon` for the menu pose's gun (portrait framing, 2026-12-01). It awaits `loadWeaponTable()` now.
- **The environment BRDF table** (about 23.5 kB gzip): `content/brdf.ts` inlined `envBrdfRgbd.png` as base64
  (`?inline`); it is a hashed asset now (`?url`), fetched as the first scene starts. PBR materials wait for it
  either way (`isReady`), so nothing draws without it. (Babylon's own copy, in `Misc/brdfTextureTools.js` with its
  sheen and OpenPBR tables, about 44 kB gzip, stays in `babylon`: `pbrBaseMaterial` imports it statically.)
- **The match's input code** (about 7 kB gzip): Options read the mouse settings from `game/input.ts`, which kept
  `InputState` in the menu; the settings are in `game/mousePrefs.ts` (input.ts re-exports them).
- **The vehicle table** (about 6 kB gzip, `content/mounts.generated.ts`): `content/models.ts` built its mount-model
  fallbacks from `MOUNT_DEFS` at load (now `mountModelFallbacks()`, loading `@tiletrigger/shared/mountTable` when a
  mount model fails), and `map/track.ts` read `liveMount` from `sim/mounts.ts`, which put that module, and so the
  table it imports, in the menu's chunk (Rollup places a module whole, by who uses any of it). The retired ids and
  `liveMount` are in `sim/mountIds.ts` (mounts.ts re-exports them).

**The map library** (2026-12-16, `wip/fix-map-recovery`): MapMaker save recovery grew `localMaps.ts` (drafts per
editing session, versions, checked saves) to about 5.4 kB gzip in the menu's chunk and took the menu to 810.2 kB, over
its budget. main.ts reached it statically for "Your maps" in Match setup; it now loads it with `import()` as the menu
starts (`openLocalMaps()`: the import, then `initLocalMaps()`, which was already asynchronous, so your maps join the
list as before, a moment after the menu draws), and MapMaker shares the chunk. The editing session's id and Web Lock
moved from `editorResume.ts` (which main.ts reads at start) to `editor/editorSession.ts`. **810.2 to 806.0 kB gzip**
(2839.9 to 2827.3 kB raw; `index` 359.0 to 354.8 kB gzip).

**The weapon table, a third time** (2027-01-01): `sim/matchSetup.ts` read Turned's clock (`TURNED_SECONDS`, one number)
from `sim/modes/turned.ts`, whose `getWeapon` brought the whole table back into the menu's chunk (since 31 December). The
number is in `sim/rules.ts` now, and the test below follows `matchSetup.ts`'s imports, so a mode's file can't bring the
table in by that way again. **810.0 to 793.9 kB gzip** (2845.1 to 2760.3 kB raw; `index` 370.3 to 354.1 kB gzip).

No local check measures the budget: after a menu change, `pnpm build`, then `node tools/ci/bundle-budget.mjs packages/client/dist`.

`packages/client/test/menuFirstLoad.test.ts` checks these by the source (a static import that brings one back
otherwise shows only as a red budget in CI). Next candidates, measured then (gzip, per module, so a little high):
`frontend/frontEnd.ts` 70 kB (its screens could load like Story's), `game/characterAnimator.ts` 37 kB (the menu
hero), the map index 18 kB, `content/materials.generated.ts` 9 kB.

**The menu hero and the portraits** (2026-12-16, `wip/menu-trim`): back at the budget (808.2 kB on main; a branch
measured 810.4 on CI). `frontend/menuScene.ts` (the menu's 3D hero) and `frontend/portraits.ts` (the character
pictures) are fetched with `import()` in `main.ts`'s start-up, in the same `Promise.all` as the engine, the fonts and the
featured map, so the menu still waits for them as before (nothing is drawn before they are in). With them went
everything only they reach: `game/characterAnimator.ts` and its probes (hand, pose, skin guard, torso, perf and net
probes), `game/creatureAnimator.ts`, `content/characters.ts` and `creatures.ts` with their atlas, dye, gear and merge
code, the portrait framing, and Babylon's animation classes (`Animation`, `AnimationGroup`) out of `babylon`:
**808.2 to 734.9 kB gzip** (2834.1 to 2607.8 kB raw; `index` 357.0 to 295.1, `babylon` 423.6 to 412.1 kB gzip), the
same budget. The test hooks those modules set (`__perf`, `__net`, `__poseCheckStats`, `__gripFit`) are there once the
menu is (they were from the page's first script). `menuFirstLoad.test.ts` checks `main.ts` imports both only as types
and by `import()`.

**Characters' page** (2026-12-26, `wip/menu-collection`, the menu redesign's second landing): the page is a chunk of its own
(`frontend/design/collection.ts` and `collection.css`, 11.1 and 6.5 kB gzip), fetched with the fonts half a second after the
menu is up, and the old page's code left `frontend/frontEnd.ts`: **767.0 to 761.3 kB gzip** (2692.9 to 2675.8 kB raw; `index` 327.3
to 321.6 kB gzip; the same main without and with it). Its pictures (`public/art/characters/`) come only as they are seen: a
painted character's square in the grid is at most 20 kB, the painting behind the figure at most 150 kB, only the one
looked at (and the one whose tile the pointer or the focus rests on).

**The paintings' table** (2026-12-27, `wip/menu-name-table`): with all 226 characters painted, the table of the paintings cost
9.4 kB gzip in the first download, though Home needs one line of it. It is two tables now, both written by
`tools/content/character-art.mjs`: Home's (`design/homeArt.generated.ts`: the file's hash and where the face ends) stays, and
the Characters page's own (`characterArt.generated.ts`: where each painting shows in the grid and behind the figure) comes with
that page: **784.7 to 779.4 kB gzip** (2744.5 to 2718.7 kB raw). `menuFirstLoad.test.ts` checks that nothing the menu starts
with reads the second one.

Measure a change: `pnpm build && node tools/ci/bundle-budget.mjs`, and
`node tools/perf/first-load.mjs [dist …]` for times (it serves each build the
way the hub does and alternates runs between them).

## Small-memory devices (iPads, iPhones; 2026-11-28)

The owner's iPad (Safari 26) on St. Jasper's at High: on a first visit many of the map's structures and props never
came in, or came in half; a reload showed the map whole (QUEUE Bugs, "St. Jasper's on an iPad, High").

**What was wrong.** Measured with `tools/perf/ipad-probe.mjs` (an iPad's Safari in headless Chromium: its desktop-mode
user agent with touch points, 1366 × 905, a fresh profile, High; textures read from the engine by asset family at their
real bytes on the card):

- **Too much video memory for an iPad.** St. Jasper's with 5 players held about 500 MB of textures (Medium, 1×):
  every gun in the game, warmed with the map (`GameView.buildMap`), 200 MB (169 maps, uncompressed: a desktop
  hitch-saver), vehicles and pickups 90 MB (three 2048 px maps), textures made in code 68, render targets 50 (at 2×
  and High: 270-330 MB, cascaded shadows and post-processes at Retina size), the level 24, characters 4 MB each (KTX2,
  compressed), props and plants 35. With 17 players, High's held guns (2048 px copies, about 28 MB each) and Retina
  render targets that is well past a gigabyte, far over what Safari lets an iPad's tab keep for long.
- **A file that failed stayed missing.** `ModelLibrary.load` and the character library kept a failed load's rejected
  promise for good: every copy of that model on the map (a kit wall, a doorway, a row of desks) stayed a hole for the
  whole match, and a reload (the files now cached, nothing else loading beside them) showed it whole. Babylon's own
  requests already retry a dropped connection (`FileToolsOptions.DefaultRetryStrategy`); what failed for good were
  files that arrived and wouldn't load: an image decode refused for memory, a KTX2 transcode, a body cut short.
- Not seen in Chromium: context loss, failed requests (none, even with the iPad's budget), a stalled stream. Safari's
  own memory limits can't be reproduced here; the probe's numbers are what such a device is asked to hold.

**What changed** (`game/deviceBudget.ts`, match code: the menu's first load carries none of it):

- **The device cap.** An iPad (an iPadOS user agent, or Safari's Mac one with touch points), an iPhone, or a browser
  saying 4 GB or less (`navigator.deviceMemory`) gets the **1024 texture tier**: every texture a model brings goes on
  the card at 1024 px at most (a KTX2 map drops its sharper mip levels, a JPEG or PNG is drawn down once, its shape
  kept), and the guns in your hands take their Medium copy on High. Desktops are untouched. `?texcap=1024|512|off`
  forces it either way.
- **Only the match's own guns** load with the map under the cap (its spawn guns and what its pickups hold:
  `prepareMatch`); any other gun loads when first seen.
- **A GPU memory budget** (iPad 900 MB, iPhone and 2 GB browsers 450 MB, at the textures' real size, render targets
  included): past it, textures loaded from then on come in at 512 px. Calm: nothing already drawn changes, nothing
  goes missing; a lost context comes back at 512 too.
- **Failed loads are tried again** (`content/retryLoad.ts`): a model or character file that fails is tried twice more
  (after 1.5 s and 5 s; the first try waits its turn of the download order, a retry goes at once), and one that still
  fails is forgotten, so the next copy
  that needs it tries afresh. `ModelLibrary.loadStats` counts the retries.
  Each of our tries is up to four requests: with the line down (no answer at all) Babylon repeats a request after 0.5, 1
  and 2 s by itself; an error the server answers with ends the try at once. A weapon or vehicle whose stand-in is made in
  code shows it after the first failed try once the loading screen is down (`ModelLibrary.inPlay`), and the right model
  takes its place when a later try brings it; behind the loading screen all the tries come first.
  The character in the menu, whose files Characters fetches ahead, is tried from those bytes as often, since what decodes
  its textures comes apart (docs/CONTENT_PIPELINE.md, "The page fetches the decoder's script itself"), and after that is
  made again as a match makes one: after 10, 30 and 60 s, while it is still the one picked (`menuScene.ts`, 2026-12-27).
  Where the weapon table didn't come they stand there with empty hands, and take the weapon once it does.
- The memory readout (perf overlay, recordings) counts compressed textures at about a byte a texel (it counted four:
  the owner's Mac's "2.84 GB" was partly the characters' KTX2 maps counted as uncompressed).

Measured again the same way (St. Jasper's, 5 players, Medium, 1×, the iPad profile), textures on the card: **500 MB
before, 309 MB after** (guns 200 → 84, vehicles and pickups 90 → 42, the sky 8 → 2, characters' maps at 1024; render
targets, the level and textures made in code unchanged). At High and 2× the render targets add about 280 MB more,
which the budget counts.

### High's render targets (2026-12-02)

Two crash reports from the owner's iPad (Safari 26, High, TDM on Crossroads and St. Jasper's): "Unable to create
texture", from `MultiRenderTarget.resize` inside the frame (the 0.10.0 build's frames mapped: `_createTexture` ←
`createMultipleRenderTarget` ← `MultiRenderTarget._rebuild` ← `resize` ← `PrePassRenderTarget._checkSize`). The page
first didn't load, then loaded to black, then played with many assets gone; Medium was fine.

- **The cause.** High adds over Medium the post-process pipeline (half-float, 4x multisampled, bloom) and ambient
  occlusion (SSAO2), whose **pre-pass** draws the scene into a MultiRenderTarget of three more screen-sized targets
  (colour, camera depth as 32-bit float, normals) at the pipeline's sample count: on an iPad at Auto about 350 MB,
  on top of the textures. WebGL's `createTexture` gives nothing back once Safari has lost the context for memory, so
  the pre-pass's resize threw inside `scene.render`; Babylon only queues the next frame after the frame returns, so
  the game stopped drawing (black), and the context's loss took textures with it.
- **High on a budget device** (`deviceBudget.ts highEffects`; iPads, iPhones, small-memory browsers): its screen-sized
  targets stay within `RENDER_TARGET_SHARE` (a quarter) of the device's GPU budget: no ambient occlusion (no pre-pass),
  and 2 or 1 samples (FXAA) if even the pipeline is past it. No multiple draw buffers: no ambient occlusion anywhere.
  Desktops are as before. The atmosphere's choice is `atmosphere.highEffects` (tests, perf tools).
- **A render target that can't be made** (any device): `GameView.render` catches it, `Atmosphere.renderFailed`
  switches ambient occlusion off (its pre-pass too; the materials are marked to compile without its outputs), logs
  once, and the next frame draws without it.
- **Any other error in a frame** no longer ends the loop: `main.ts frame` logs it and offers it as a crash report once
  per message, and keeps drawing.

Checked by the `ipad` e2e flow (St. Jasper's at High on the iPad profile: the cap, no model texture over 1024, the
held gun's Medium copy, a kit file that arrives broken coming in on its retry) and `packages/client/test/deviceBudget.test.ts`.
Still open in the QUEUE's plan: textures by distance (Performance round 5). (The start gate waiting for the map's
structures in view of the spawn: below, 2026-12-08.)

### The structures in view of the spawn (2026-12-08, `wip/ipad-load-speed`)

The owner's iPad on a first visit to St. Jasper's: the match started with the structures near the spawn half there; a
reload (the files cached) showed the map whole (QUEUE Bugs, "St. Jasper's on an iPad: what's left", item 5).

**What was wrong.** Measured with `tools/perf/spawn-gate.mjs` (a first visit as an iPad makes it: Safari's desktop user
agent with touch points, a fresh profile, Medium, St. Jasper's TDM with 16 bots, an offline match; CDP CPU throttling
x2 and a throttled line; once a second, how many of the map's props round the camera have their model in, the downloads
by kind and when each kind was asked for):

- The map's kit and set pieces were asked for as the map built, ten seconds after the welcome had asked for the match's
  guns (23 MB on St. Jasper's): on an 8 Mbit line the kit (124 small files, 5.7 MB) came in 48-59 s after the page
  opened, behind the guns.
- The start gate waits 25 s at most on the client (the prop batches 15 s of it) and the server's start wait was 30 s,
  so the countdown began first: at 8 Mbit **none** of the map's 1,488 props were in at Go, and the level's own pictures
  weren't either (the picture at Go was the sky and the HUD: `docs/pictures/ipad-gate-before-go.jpg`); at 12 Mbit a
  third of the props round the spawn (64 of 176 within 150 m) in one run, all of them in another: a race.

**What changed** (engine-wide, decided from the map's data as it loads; `game/spawnView.ts`; `?perfoff=spawngate` turns
it off):

- **The structures in view of a spawn are asked for first.** At the welcome, before the match's guns, the session asks
  for the files of every prop bigger than clutter (`isSmallProp`) within `SPAWN_VIEW_RADIUS` (90 m, along the ground) of
  any spawn, not the plants the environment draws nor props riding movers (`GameView.askSpawnStructures`). They take
  rank -1 in the load order (`ModelLibrary.load(path, 'spawn')`, `content/loadOrder.ts`): ahead of the guns and the rest
  of the map; character files still lead.
- **The start gate waits for those round your team's spawns** (`SpawnGate`; the team's own spawns as the match picks
  them: a team with spawns of its own uses only those, free-for-all the shared ones), each one in when its copy has
  joined its batch or its own copy is made (`propLoaded`). The wait has a cap of its own, `SPAWN_GATE_CAP_MS` (40 s from
  the welcome), after the gate's 25 s: a slow line draws the spawn whole, and a file that fails counts as in (it is tried
  again in the background, `retryLoad.ts`), so nothing holds the start for good.
- **The server's start wait is 45 s** (`START_WAIT_SECONDS`, was 30): a player who has loaded is ready at once, so only a
  slow first load waits longer.
- **A line on the loading screen** under the bar: "Buildings round your spawn 190 / 608", steady text (no blinking),
  gone once they are all in (`setLoadingDetail`; `docs/pictures/ipad-gate-loading.jpg`).
- The rest of the map (far props, the environment's trees, vehicles, the other guns) comes in after the start as before:
  a prop whose model comes in late dithers in (`propBatches` `live`).

Measured (St. Jasper's, the same probe, the build before and after, seconds from opening the page):

| Line | | Countdown at | Props round your spawn in at Go | Kit downloaded |
|---|---|---|---|---|
| 8 Mbit | before | 46.8 s | 0 of 608 (no prop on the map in) | 48.8-59.4 s |
| | after | 57.6 s | **608 of 608** (1,430 of the map's 1,488) | 26.1-58.7 s (the spawn's first) |
| 12 Mbit | before | 47.7-52.4 s | 36 % to 100 % (a race) | 38.9-53.6 s |
| | after | 62.2 s* | **100 %** | 38.0-43.5 s |

(*The first 12 Mbit "after" run asked for the structures as the map built, not yet at the welcome.) On the slower line
the match starts about 11 s later, with its spawn drawn (`docs/pictures/ipad-gate-after-go.jpg`; the trees, drawn by the
environment, still coming in). A desktop on a fast line, or any second visit, waits for nothing new: the files are in
before the gate's other jobs are.

Tests: `packages/client/test/spawnView.test.ts` (whose spawns, near a spawn, the gate's count, a failed file, the cap
from the load's start), `loadOrder.test.ts` (rank -1 ahead of the guns), shared `startGate.test.ts`.

### Characters' maps by distance (2026-12-03)

On every device, a match's character maps come in at 1024 px (a 2048 KTX2 drops its sharpest level before it reaches
the card) and your own body and those within 12 m are sharpened again from the cached file, where the swap can't be seen
(`content/characterTextures.ts`; docs/perf/2026-12-03-perf-round5.md). A first visit uploads a quarter of the
characters' texels; devices under the cap above stay at 1024.

### Characters' maps in play (2026-12-10, `wip/char-warmup`)

What still reaches the card during play goes a map a frame, and less of it is left for play
(`game/charWarmup.ts`; docs/perf/2026-12-10-char-warmup.md; `?perfoff=charwarm`):

- A character map over 1024 is cut to 1024 **before** the transcoder (`dropKtx2Levels`: the KTX2's header, level index
  and Basis-LZ image descriptions rewritten), not after it: three quarters of a colour map's transcode was a level the
  card never got. Its sharp copy keeps every level.
- From the start gate to the match's end, a character's map (a look whose file came after the start, a near body's
  sharp copy) is uploaded in a frame of its own (`UploadSpread`, one a frame), never two or three in one frame as bodies
  arrive together. Before the gate nothing waits.
- The warm-up (`GameView.prewarm`) builds one body of each kind of surface first (every Meshy look is one kind), every
  other body 40 m further off so the low-detail meshes' programs are built too, and your own body's sharp maps.
- The start gate waits for nothing new (the own sharp maps wait inside the warm-up's 8 s): measured on a fresh profile,
  16 bots, the countdown at 49.5 → 50.3 s (8 Mbit) and 57.6 → 51.3 s (12 Mbit), the runs' spread.

### The match's lights at the warm-up, and late maps at the cap (2026-12-10, `wip/char-warmup-a`)

- The warm-up's bodies are lit as play's are: the clustered light container (made as the map builds) and the sky
  reflection (made with the view) are in place before `GameView.prewarm`, and a body's lights don't depend on where it
  stands, so with the warm-up done before Go no body program is built in play (St. Jasper's and Canyon: 0;
  docs/perf/2026-12-10-char-warmup.md, "Step 2").
- On a slow machine the start comes before the warm-up's files (the gate's 25 s cap; the host starts the match at its
  own 45 s wait anyway). Every picture that then reaches the card in play (a gun's, vehicle's, gear or prop map) waits
  for its frame: a few milliseconds' worth a frame (at least one), none while a character's map waits, less while the
  frame governor cuts, two more a frame once they have waited a second, and none during a lost context's rebuild (`game/lateUploads.ts`;
  `?perfoff=latemaps`). The cap is unchanged: holding the loading screen
  longer would not hold the match.

### Each mesh asked for the shader it is drawn with (2026-12-25, `wip/fix-shaders-late`)

While a match loads, `scene.isReady` asks every mesh whether its shaders are built, and being asked is what builds them. Babylon
asks each mesh as it stands, which built a fifth to a quarter of all shaders for nothing (docs/perf/2026-12-25-shaders-late):

- `game/askedAsDrawn.ts` (`?perfoff=askdrawn`): one drawn by thin instances is asked as if one were out, also while there is none; a
  hidden template as its batches are drawn; a shape that only casts a shadow for its shadow's shader alone; a gun as a pickup's batch too.
- `indexSize.ts`: a material's small and large meshes share one shader on WebGL.
- `game/newInScene.ts`: a new mesh or material is told as it is added, not a task later as Babylon announces it, and dressed (shadows,
  the clouds' shade) before the next frame is drawn or the next question asked.

**When you add an effect:** what play draws has to be drawn the same way by the warm-up, or asked the same way. A tint in an instance's
own buffer, an uneven scale (even by a hundredth) and a texture taken off again each make another shader. **A model that flies or lies
about is copied with `ModelLibrary.instantiateWhole`,** as hands and pickups have it: `instantiate(…, true)` copies the file's own
meshes, which catch no shadows and so need shaders nobody warmed. **A mesh drawn by thin instances must be off while it has none:** at
a count of 0 Babylon draws the mesh itself, at the map's middle.

### Frames behind the loading screen (VEIL-DRAWS, 2026-12-25, `wip/veil-draws`)

Nobody sees the frames drawn behind the loading screen; they are drawn because drawing readies the first ones of play. On a
slow machine they also held the loading up: a picture is unpacked in a worker and comes back to the page between two frames,
two to four at a time, and such a frame takes a tenth of a second to half a second. So while the screen is up and files are
still coming (`scene.getWaitingItemsCount()`), drawing gets a quarter of the time (`game/veilDraws.ts`; at most 1.5 s between
two). Nothing is put off where a frame takes less than 100 ms, while the warm-up waits for drawn frames, or once the last file
is in; the first tick after the screen has gone is drawn. `?perfoff=veildraws` draws them all, as before.

Measured in software, in turns, the built game (seconds from the match's page until the screen goes; frames drawn behind it):

| | Before | Now | Frames before | Now |
|---|---|---|---|---|
| Breakyard, Low (3 pairs) | 18.3, 15.7, 16.8 | 14.7, 13.1, 14.5 | 33-37 | 10-12 |
| St. Jasper's, Low (2) | 27.0, 27.6 | 24.5, 22.2 | 52-53 | 13-16 |
| Market Town, Medium (5) | 27.0, 27.2, 27.1, 27.1, 26.3 | 27.4, 24.6, 26.2, 24.4, 22.7 | 32-33 | 12-15 |
| Market Town, High (2) | 28.5, 28.4 | 26.7, 25.2 | 28-30 | 7-8 |
| Arena, a picture of 160 x 90 (4) | 11.2, 12.5, 11.6, 11.3 | 11.7, 9.7, 9.7, 9.7 | 30-34 | 12-19 |
| Breakyard, nothing drawn by the graphics card (3) | 5.8, 6.5, 6.2 | 5.4, 6.0, 5.3 | 34-45 | 11-23 |
| Breakyard, one model refused, one picture after 30 s (3) | 25.2, 25.4, 25.3 | 25.1, 25.1, 25.2 | 74-88 | 21-22 |
| Breakyard, two and four players on one screen (1 each) | 17.1, 22.2 | 13.1, 15.4 | 38, 40 | 12, 15 |
| The next map after Breakyard: Sandgate (1) | 13.8 | 11.3 | 41 | 15 |

The slowest on Low, St. Jasper's, had its warm-up done 9 to 11 s after play had begun; now it is done before. No machine here draws
a real map's frame behind the screen in less than 100 ms, so that rule is shown by its unit test alone. Not measured: a real
phone. A file that never comes ends in the gate's 25 s cap, as it did before.

**What moves on with each drawn frame,** and what the frames left out do to it:

| What | Behind the loading screen |
|---|---|
| Characters, one built a frame (`buildTurns.ts`) | would have waited: a moment without a frame lets one go too (`between`) |
| The warm-up's own waits (`GameView.afterFrames`) | counted (`framesWanted`): meanwhile every frame is drawn |
| Effects' first pieces drawn for three frames (`meshPool.ts` `warm`), new meshes sorted into the shadow maps and dressed for clouds (`atmosphere.ts`, `cloudShadows.ts`), the mirror's list | done by the next drawn frame; the warm-up waits for more frames than they need, after them |
| Pictures and characters' maps spread over frames (`charWarmup.ts`, `lateUploads.ts`) | only on in play: they go at once while the screen is up |
| Effects started a few a frame (`sliced.ts`) | the browser's own ticks, not drawn frames |
| Whether shaders are ready (`scene.whenReadyAsync`), and with it the ready signal to the host (`prepareMatch`) | asked by a clock |
| Prop batches, eye adaptation, the sky's reflection, indoor light (`GameView.render` before it draws) | every tick, as before |
| Static materials frozen 120 frames after their mesh came (`meshSelection.ts`) | later by the frames left out: on a slow machine 20 to 40, in play |
| Water, wind, grass, clouds, a map's moving scenery | moves on less, or not at all, for that long; nobody sees it |

A host's match runs on its own clock: 58 to 62 ticks a second while its page loads the next map, with and without. Nobody
plays while a page is behind the screen for the start of a match: the countdown takes it down (`session.ts`).

**When you add something that takes a step per drawn frame while a match loads:** wait with `afterFrames`, or give it a turn
where `render` puts a frame off.

**Edges on any phone or tablet (2027-01-02).** High's ambient occlusion draws the scene through a pre-pass of one sample a
pixel, so the pipeline's 4 samples smooth nothing. iPhones, iPads and browsers of 4 GB or less had no occlusion already;
an Android phone of 8 GB counts as a desktop here, and the owner's Galaxy showed every edge as steps at 1070 × 513. Every
touch device now goes without it (`highEffects`, `touch`); its textures keep a desktop's size. A desktop on High still
smooths nothing (QUEUE, HIGH-EDGES: the owner's choice).

## A lost graphics context while a match loads

`loadingAtLoss.ts` (installed by `createEngine`, 1 January 2027). Babylon makes everything again that was there as the context
went; what was still on its way it got wrong, seen on High at St. Jasper's, Test from MapMaker, the loss as the match starts:

- A picture that arrives after the loss belongs to a texture of the old context. The browser refuses to select it and the picture
  lands in the texture selected before: among others the depth texture of the surface everything is drawn onto. It gets a texture
  of the new context first. The same for a compressed map whose slot isn't the live one.
- A shader finished while the context was gone had every picture struck off its list, for good. Made again it asked for none and
  the browser refused every draw with it ("Two textures of different types use the same sampler location"): all plants, or the
  ground and the walls. Its list stays whole.
- A shape made while the context was gone wasn't in the scene yet as Babylon made the scene's shapes again: its buffers stayed the
  old context's. The bodies bots have at a distance were among them, and those bots could not be seen from afar. From the first loss
  on, each shape is looked at once as it is drawn, and made again where its buffers are gone.
- A picture read back from the card while the context was gone gives zeros: the surfaces our merged kit pieces share (`kitOne.ts`) stayed
  black, St. Jasper's gym roof among them. Such a reading waits until the picture is back.
- A picture asked for while Babylon makes it again counts as on its way, and nobody is told once it is in its place: every model that
  shares it waited for good. Seen with all the trees, the gym's roof and the gun in your own hands. They are told.

The rest of a loss: `view.ts` `contextRestored`, `propBatches.ts` `restored`, `contextLosses.ts`.

## The start-up loading screen

`#boot` (inline in `index.html`, so it paints before any script) covers the
page until the first screen is ready: `client/src/boot.ts` counts the steps
`main.ts` gives it (the engine, fonts, the painting Home stands on, your
character's portrait and the first map pictures, each
capped) and fades out when they're done, after 12 s at the most, or as soon as
a match or MapMaker takes over (they have their own). The /host page, the team
tools and test mode (`?test=1`) skip it.

The 3D scene with your character was one of these steps until Home got its
painting (2026-12-27): no page that opens first shows it any more, so it goes
on loading behind them, hidden until its bodies are in or 2.5 s have passed
(`revealWhenReady`, as before). Collection opened before that has its loading
bar where the character will stand. What Play needs is fetched after the scene,
as before. All 259 shipped portraits (2.1 MB) were a step too, though Home shows
only yours: they come after what Play needs now ("Prefetch" above). Checked in
the e2e flow `firstlaunch`: with every body and the match code held back the
loading screen goes all the same, one portrait asked for, and Characters opened
then shows those in view.

Before Home there are the engine, the fonts (1.5 s at most), the featured map
(5 s) and the files of the 3D scene and of what draws portraits (8 s,
`SCENERY_MS`). Those files had no limit until 2026-12-27: where they neither
came nor failed (a connection gone quiet; over HTTP/2 every request is on the
same one) Home stayed away for as long as that lasted, with nothing but the
line that it takes longer ("When a screen doesn't load" below). The menu had
always been open to this, long before its loading screen changed; it showed in
4 of 28 measured first visits. In those the server had handed every answer over
and the page never got them; which side lost them is unexplained, so the limit
is what helps, not a cure. Now Home comes without them; Characters and the
Armory say "Loading…" until they are there, and the scene fades in when it
comes, with nothing on the page moving and nothing started twice. A file that
fails says so at once, as before. Checked in `firstlaunch`, with both files
held back past the limit and then let through.

Measured on finished builds (2026-12-27; five first visits each, in turns,
nothing kept in the browser, the line held to a speed; the middle one of five):

| line | the loading screen goes | Quick Match answers a press |
| --- | --- | --- |
| 3 Mbit/s, 100 ms | 14.7 s, now 7.6 s | 15.1 s, now 7.8 s |
| the same, a phone's window | 14.7 s, now 7.6 s | 15.0 s, now 7.7 s |
| 10 Mbit/s, 40 ms | 10.4 s, now 2.7 s | 10.7 s, now 3.0 s |

Of the slow line's 7 s the scene's step held 3 and the portraits' 4. The match
code is whole there after 23.6 s (24.7 s while the portraits were a step), on
the faster line after 7.1 s (8.9 s). Everyone's portrait is in after 59 s and
24 s (27 s and 7 s). Characters opened before that names everyone on their
coloured tile, and has the pictures of those in view, all together, within 6 s
on the slow line (0.5 s if nothing else is loading yet).

### When the game doesn't start (LD02, 2026-12-15)

`boot.ts`'s 12 s limit starts only once the game's code runs, so it can't help
when that code never comes: the entry script fails (an update replaced it
between the page and its request) or the sign-in settings script before it
(`/auth-config.js`, parser-blocking) hangs. A small inline watchdog runs first
in `index.html`, on its own (`window.__bootWatch`): a module script that fails
to load, or the game's code throwing before it starts, says at once "The game
didn't load. A new version may have just come out" with **Reload** (focused,
so Enter works); a start still not done after 15 s says it's taking longer,
with Reload, and keeps loading. Nothing reloads by itself (a reload while
MapMaker's draft is being saved is the player's call). The game calls
`bootStarted()` at the end of `main.ts`: the watchdog stands down and takes its
line down, so a late start is still the one start. No animation (Reduce
flashing). Tests: `packages/client/test/bootWatch.test.ts`, e2e `crashreport`
(its start-up watchdog part).

### When a screen doesn't load (LD03, 2026-12-15)

The screens that load code on the way are routes (`client/src/routeGuard.ts`):
the menu, MapMaker, a quick-start match (`?offline=`), the tutorial and the
ranges, a match's code (`withMatch`: Start, Test, joining), and an invite or
autojoin link. Each gets a token; only the latest route may take the screen, so
one that finishes after a newer one started (or after Back) does nothing, and a
second request replaces the first. A route that fails shows `#route-fail`
(index.html, calm, no animation) over the page instead of leaving it blank:

- an import that didn't load: **Reload** (focused) and **Back**. The browser
  keeps a failed import failed for the page's life (Chromium doesn't ask the
  server again), so trying again in the page can't work. Reload brings a route
  started from its URL back to it, and MapMaker back on its draft (it saves the
  draft on `pagehide`); one started from the menu comes back to the menu.
- anything else that failed (a fetch): **Retry** (runs the route again) and
  **Back**. An error that isn't a load failure is still offered as a crash
  report (crashReport.ts); a load failure isn't one.
- still loading after 15 s: a bar at the foot says so, with Reload and Back,
  without taking the keys; the route goes on, and its line goes when it ends.

Back cancels the route (its late success starts nothing) and goes to the menu,
or to MapMaker for a Test; the menu itself has no Back. Nothing reloads by
itself. `init()` forgets a failed start so the next route tries it again. Tests:
`packages/client/test/routeGuard.test.ts`, e2e `crashreport` (its route
recovery part).

### When a page of the menu doesn't load (CHUNK-AGAIN, 2026-12-26)

Characters, the Armory, Story, Change Mode and Options' list of keys are files of their own, fetched after the menu is
up; Profile waits for the weapon table. Where one doesn't come, its place says so in a sentence, with one button, **Try
again** (`client/src/frontend/menuAgain.ts`; Change Mode's in a small window over Match Setup). It has the focus where
nothing else has, so Enter and a controller's A press it; an Enter held down since the page was opened doesn't. Out of
view (the list of keys stands under a page of sliders) it takes no focus. Every one of these places keeps its way back.

Parts of a page are files of their own too, each asked for as it is wanted, and say it in the same words:
- the Bots window (Name your bots…): a small window over Match Setup, as Change Mode's; in the pause menu a line under
  the button, which asks again when pressed;
- Story's sectors in Match Setup's map list: in the list, where a controller reaches the button too;
- the combat rules: in their fold. That button takes no focus, since the setup is drawn anew with every change, which
  asks for them again as well;
- a couch player's list of sights: it asks again each time it is opened;
- the search on your network: its line says so, Scan asks again.

Over a match (the pause menu's Host tab) nothing loads the game anew: a press only asks for the file again.

- A press asks for the file again. A newer browser fetches it anew (Chromium 159 does), and the page opens in place.
- A browser that keeps a failed import for as long as the page lives (Chromium 141 does) can't have it that way: the
  game is loaded anew, and its menu opens the same page (`placeBefore`, read once by `FrontEnd.show`).
- Nothing loads anew by itself, nor while the site doesn't answer: offline a reload would lose the page, so it stays
  and says there is no connection yet.

A reload loses only what stands in memory, and what matters of it comes back with the page (`FrontEnd.place`): where
Back leads, Story's sector, Options' section, Match Setup's tab and its map list's search, list and category, Host
online, Spectate and Even teams, the Collection's searches and the weapon shown, and the players on this screen. The
setup, your look and name, loadouts, stars and options are saved as they change, and the sign-in and the party are the
tab's. Not kept: open folds, how far a list was scrolled, a character looked at but not equipped, the music's place, and
a setup on a community map when the hub answers only after the menu is up (as on any visit). What would start something
else from the address (an invite played before) goes from it.

A page's stylesheet that failed is asked for again before the page's next load (`game/styleRetry.ts`, shared with the
match's own files): Vite asks for each once, so a second try used to bring the page without its look.

Tests: `packages/client/test/menuAgain.test.ts`, `menuLate.test.ts` (the parts), e2e `armorypage` (its last part).

## Starting a match

What a player sees from Start match (or MapMaker's Test) to the fight (owner, 2026-11-18: "stage the loading process
so it looks and feels right"; the fix batch of 2026-11-18):

1. **From the click**, the loading screen (`src/loadingScreen.ts`, a few hundred bytes in the menu's chunk): the map's
   card (its picture, name and mode) and the bar, over everything, while the match code and the map come in. No grey
   frame: the session draws nothing until the welcome brings the map (`GameSession.drawFrame`), and the loading
   screen stays up alone until then (`Hud.showLoading`, `#hud.only-loading`).
2. **The welcome** names the map on the card; the bar moves with the files `prepareMatch` loads.
3. **Partway** (half the files, or 4 s into a slow load), the match's goal in a few words (`game/matchGoal.ts`:
   "First team to 50 kills") and the Tab board (teams, players and bots) join the loading screen (`#hud.ls-staged`):
   the look at the teams happens during the load instead of after it. The pause menu stays away meanwhile.
4. **Loaded**: a board that has only just appeared stays 1.6 s so it can be read (not in MapMaker's Test or a browser
   test), then the screen fades into the countdown. If the match's start gate stops waiting (a very slow load) and
   the countdown begins, the screen goes at once.
5. **The countdown** shows one line under the big number: map · mode, and the goal (`#countdown-info`); it fades
   with "Go!".
6. **Go**: straight into the fight (owner, 2026-11-19: "it should just let me go/fight, not pop up that screen"). No
   pause menu and no Tab board: until the player has first been in play this session (the mouse taken, or touch play
   on), a missing mouse is no pause. If the browser hasn't given the mouse (it only does on a click or key, not when a
   countdown ends), one calm line says "Click to fight" ("Tap to fight" on a phone; "Click or press A to fight" with a
   controller), steady, no flash (`GameSession.showFightHint`, `.fight-hint`); a click, a key or A / Start takes the
   mouse. Esc there opens the pause menu, as in play; once in play, losing the mouse pauses as before.

### A start that takes long (2026-12-15, GPT audit WK03)

Before the welcome, a local match (offline, MapMaker's Test, Host game) says where its start is, and the loading
screen's detail line shows it (`game/startProgress.ts`):

| Stage (`{ k: "stage" }` from the match) | Line |
|---|---|
| `warmup`: behind One-tap Play's navmesh warm-up (the worker started at the menu) | Preparing the map |
| `warmed`: that warm-up is over | Starting the match |
| `physics`: the match code, physics and navigation loading | Starting the match: physics |
| `navmesh`: the match being made (its navmesh, unless one is kept) | Starting the match: the bots' paths |
| `made`: made; the welcome is next | Starting the match: almost ready |

The worker's entry (`simWorker.ts`) says `warmup` or `physics` as the `start` arrives (not when its queue reaches it:
the queue is what it waits behind), and `warmed` when the last warm-up ahead of it ends; `MatchHost.start` says the
rest (the same on the page's own thread). A page from before this ignores the message (its `receive` has no case for
it) and a worker from before never sends it, so the line is just empty. Nothing ends a start by itself: a 36 s start
that succeeds is a real case.

After 15 s without the welcome (`START_SLOW_MS`), a row under the line says **"Still starting… (N s)"**, counted in
whole seconds (a steady step once a second, no blinking), beside a **Back to menu** button ("Back to MapMaker", "Back to
the Armory" where the session goes back there; `watchSlowStart`). The button takes the focus, so Enter or Space presses
it and Tab reaches it; a controller's A or B presses it too. It ends the session like any way out ("Start cancelled", which the menu's status line shows in its neutral colour,
not an error's red: the player's own choice; MapMaker's Test toasts "Test ended: Start cancelled"),
which closes the transport (a worker's start is terminated before its welcome). Nothing presses it for the player: no
automatic abort.

### What downloads first (fix batch of 2026-11-27, `content/loadOrder.ts`)

A first visit's line is shared by everything asked for at once, and the browser serves requests in the order asked.
The map asked for every gun as it built (`GameView.buildMap` warms them all) a moment before the roster named the
bots' looks, so the characters' files (and the code that decodes their textures) waited behind 30 MB of guns: on a
throttled first visit the bots stayed capsules for half a minute of play, and your own body for more (owner,
2026-11-27, St. Jasper's). Now:

- From the welcome (`GameSession`, before `buildMap`), `view.loadOrder.hold(90 s)`: while character files are on
  their way (`CharacterLibrary`, `CreatureLibrary`: `order.first`), every other model (`ModelLibrary`, the
  environment's plants: `order.other`) starts at most two at a time, the map's own props, kit and plants (rank 0)
  before guns and vehicles (rank 1); the rest go as soon as no character file is left (after a 3 s grace for the
  roster's looks). Nothing starves: two always run. Your own look goes first in `prepareMatch`, and the guns you
  start with first among the guns.
- The start gate is unchanged (it waits for your body's files among the rest, 25 s at most on the client, the
  server's 30 s; since 2026-12-08 also the structures round your spawn, 40 s, the server's 45 s: "The structures in
  view of the spawn" above).

Measured (`training_range`, 4 bots, cold, SwiftShader, 80 ms RTT; seconds from the match's start, negative: before it):

| Line | Your body, before → after | Every bot's body, before → after | Map props done, before → after |
|---|---|---|---|
| 8 Mbit | +8.5 → −23 | +29 → −13 to −18 (every character drawn by +1 to +4: the range's dummies come in at their spawn) | 45 → 15-19 s in |
| 3 Mbit | +86 → −12 | +103 → +4 to +9 | 107 → 37 s in |

The match itself starts at about the same time (38-45 s at 8 Mbit, 51-54 s at 3 Mbit).

## One-tap Play (November 2026)

The main menu's **Play** starts Quick Play's next match in one tap, and the menu loads it while it sits idle
(`main.ts` prefetchPlay, once the menu is drawn and the page idle; `?perfoff=playpreload` turns it off):

- the map's file and its rules, worked out as Quick Play will start it (`frontEnd.ts` preloadPlay; the same pick the
  button shows);
- the match code (as before) and a **match worker started ahead** (`localTransport.ts` prewarmSimWorker) that builds
  that map's navmesh for those rules at once and keeps it (`matchHost.ts` warmNav: from the browser's navmesh store
  when it has it, else built, kept in the worker's navCache and the store); the match takes the worker and finds the
  navmesh ready (`navReused`); a Play during the build waits only for the rest of it;
- the weapon files the match starts with (and the sharper copies for your hands) and its pickups hold, fetched at low
  priority into the browser's cache (`game/matchPreload.ts`, in the match chunk). Not for a pickup the match deals (the
  map's weapon set, a random category, the host's mix-up): only the host says what it holds. In the match such a pickup
  is drawn from the host's first word on (`dealtPickups`, `GameView.pickupsDealt`; 2026-12-25). Drawn as the map places
  it until then, it had 4 to 10 MB of guns fetched on 13 maps that nobody could get.

The menu's first JS gains only the button and the pick (inside the 810 kB gzip budget). Measured on one build
(Sandgate, Team Deathmatch, the menu left 20 s first; SwiftShader on a shared 4-core box, 3 runs each, interleaved):

| | Preload off (`?perfoff=playpreload`) | Preload on |
|---|---|---|
| Clicks to a match | 2 (Quick Play, then a mode) | 1 (Play) |
| Click to the match's session up (the map in hand) | 8.9-9.9 s | 5.0-5.5 s |
| The worker's "match made" (the navmesh) | 3.7-4.1 s (built) | 0.14-0.19 s (built while on the menu, 4.9-5.3 s) |
| Click to in play | 59-74 s | 47-61 s |

Click to in play is mostly this box drawing shaders in software; on a GPU the start loses the navmesh build and the
map's load (about 4-8 s together here) from the wait.

