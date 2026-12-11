# The whole-experience review (2026-12-07)

The owner asked (2026-12-06): *"how each element truly works with one another, is it seamless and easy to understand,
does it make sense and provide value, when a map is created, does the user have access to all the tools in the
appropriate manner when they need it? ... tile trigger, emphasis on the tile/grid system things are built on, and in turn
provides the 'trigger'/gunplay element around it."* Then: *"include the player side too"*.

This review walks through making a map and through playing, in the real game, and measures both against
docs/DIRECTION.md (the grid everything is built on, the gunplay built around it, and four questions every feature is held
to). It ends with a cleaner shape (a clickable mock), MapMaker's phases 2-5 and the player-side work re-planned to build
it, the questions for the owner, and the QUEUE changes for the lead once the owner signs off. Docs only: no game code
changed.

**Contents:** 1 Summary for the owner · 2 How this was done · 3 Making a map, step by step · 4 Playing, step by step ·
5 The counts · 6 What already works · 7 The proposed shape (and the mock) · 8 The re-plan · 9 Questions for the owner ·
10 Proposed QUEUE changes · 11 Pictures.

---

## 1. Summary for the owner

**In one line:** the pieces are good, but there are too many doors into each room. MapMaker has seven workspaces, 16
palette tabs, four different grids and up to four places for the same job; the menus have five ways to start a match
and four places for your gun's sights. The grid, which should be the one thing a map maker learns and then uses
everywhere, is shown only while the Build tool is in hand, and nothing on the grid tells you about the fights that will
happen there.

**The ten biggest problems**
1. **Four grids, none of them the obvious one.** 8 m tile lines are always drawn; the 4 m bay grid you build on shows
   only with the Build tool; the terrain has its own 2 m grid; props snap to 25 cm, 50 cm or 1 m. (Forts mode in play has
   a fifth, 0.5 m.) Sizes in the New map dialog are in metres, never bays.
2. **Two building systems on every new map.** The starter room is an old tile ("Tiles: Room"); a room drawn with the Build
   tool is a "Set pieces: Building". MapMaker opens on the Tiles tab with 50 stair tiles first, while the tour says "In
   Parts, pick Room".
3. **Doors and windows in four places** (Parts → Openings, the Walls tab, the Walls tool, Gameplay → Objects → Doors);
   **plants in four**, **themes in five**, **paint in three**, **time of day in three**.
4. **Logic is a workspace with no palette:** its panel covers half the view, Esc doesn't close it, it stays open into
   the Structure Designer, and a button's rule is made in a different workspace from the button.
5. **The gunplay is invisible while building.** Lines of sight, spawn exposure and heatmaps exist, but only in Test →
   Bot test after a bot match. A wall's card doesn't say it's cover; a room's card doesn't say how long its longest line
   is.
6. **Gameplay is spread over four places:** the Gameplay tab, the Paths workspace (AI routes, drop routes, NPC traffic),
   Map settings (modes, players, combat rules, bots) and the Bot hints tool in two workspaces.
7. **Map settings is one long panel** of 13 sections (83 buttons, 27 inputs) that replaces the outliner while open.
8. **The first Save doesn't ask for a name** (it saved "Untitled Map"), Versions are only reachable through Open…, and
   playing your map with friends means quitting to the menu, Local, My maps, Offline ▾, Host online. No map card in the
   menu offers "Edit in MapMaker".
9. **The menus start matches five ways** (Play, Story, Quick Play, Local, Online; Quick Play's two map buttons both lead
   to Local); Local's Match Setup has three rows of filters (about 20 controls) before a map; hosting is in three places
   and the Online screen points to the hardest one (Esc → Host in a running match) and shows developer text
   ("run `pnpm dev:hub`").
10. **The match has no beginning or end for a new player:** the first seconds show only "Click to fight" (the tutorial is
    in Options or a small Quick Play button, never offered); the pause menu says Resume four times and can't show the
    keys; after the match the XP card has no buttons (no Play again, Next, Edit, Menu).

**The shape proposed (section 7, mock: docs/map-briefs/experience/mock.html):**
- **MapMaker round the grid:** one grid always on (bays on the active storey, every second line a tile), bay names and
  sizes in bays everywhere; **four workspaces instead of seven**: Build · Dress · Gameplay · Ground; **the selection's
  card is where things happen** (select a wall: add a door there; select a room: save it as a structure, dress it, style
  it; select a button: add its rule); **Fights on the grid** (lines of sight in bays with the guns they suit, cover
  heights) as a View overlay in every workspace; Test leaves the workspace bar (▶ Play test and ▶ Here stay on top);
  a File menu (Save asks the name, Versions); one **Map card** of five sections; problems as pins on the map.
- **Player menus:** four ways to play (Play · Story · Custom match · Online), each with a line saying what it is; Play
  opens the quick picker with your last match first; hosting in one place (Custom match → Host for friends); sights and
  attachments only in the Armory; the tutorial offered once on first launch; a short key card in your first match; Resume
  once; after the match: Play again · Next map · Edit a copy in MapMaker · Menu.

**What the owner decides:** questions 1-13 in section 9 (recommendations marked ✓), then "go"; MapMaker phase 2 waits
for it (QUEUE plan, "the whole-experience review").

---

## 2. How this was done

- **Build:** origin/main at 1cb19a835 (2026-12-06, after MapMaker 1.5 part B2 landed), `pnpm build`, served with
  `vite preview` on 127.0.0.1.
- **Driven with Playwright** (Chromium, SwiftShader) at 1600 × 900, deviceScaleFactor 2 for the pictures. Player side:
  first launch (`?firstlaunch=1`, a fresh browser), every main-menu screen, every Options tab, Quick Play → Team
  Deathmatch on Sandgate (`?test=1&tips=1&newplayer=1`, so the new-player tips show as they would for a real first
  match), the HUD, Tab scoreboard, the pause menu's tabs, the match's end (`endMatch` through the test hook) and the
  post-match card. MapMaker: `?mode=editor&test=1`, New map (Medium, then Skirmish), every workspace and every palette
  tab, Map settings, the View menu, Keys, Ctrl+K, the Logic panel, + New structure (the Structure Designer), the Build
  tool (Room), Plan view (K), Ctrl+S, ▶ Play test and Esc back. Every visible button, select and input was counted from
  the page.
- **Code read:** `editor/editorModes.ts` (the seven workspaces and their 16 panes), `editor/toolBarTools.ts` (29 tool
  bar entries), `index.html` (the editor's skeleton and dialogs), `editor/buildAreaVisuals.ts` (the bay grid only with
  the Build tool), `editor/mapProperties.ts`, `editor/mapSaving.ts`, `editor/ownerPublish.ts`, `editor/mapTestPanel.ts`,
  `shared/editor/tour.ts`, `frontend/frontEnd.ts` (screens, the nav, Match Setup, "Where the match runs"),
  `frontend/armoryData.ts`, `frontend/controlsPage.ts`, `firstLaunch.ts`, `main.ts` (URL modes).
- **Marks** used below: **[O]** overlap (two or more places for one job), **[H]** hidden at the moment it's needed,
  **[M]** missing, **[D]** dead end, **[E]** doesn't earn its place. "Today" is main at 1cb19a835.

---

## 3. Making a map, step by step

### 3.1 Opening MapMaker and a new map
**What you meet:** the top bar (24 controls: Quit, the map name (opens Map settings), New, Open, Save, Export, Import,
Publish (owner), Undo, Redo, 7 workspace tabs (they read Build, Props, Game, Logic, Env, Paths, Test; this review calls Game "Gameplay" and Env "Environment"), View ▾, Snap, the Structure theme chip, the Ground theme chip, Bots,
Skill, ▶ Here, ▶ PLAY TEST); the left rail (Map, Assets, fold); the palette (4 tabs in Build, a search, a grid/card
toggle, "This map's themes" with a line about Style Packs, Favourites · Recent · This mode only); the tool bar (10 in
Build, More ▾ listing all 29); the tool hint line; the level strip (Editing, Show all levels, Up, the levels, Down, Reset
view); the right dock (Minimap · Outliner, Properties, Validation); the status bar. The New map dialog: 5 sizes, 4
layouts, Theme, Ground theme, Mode, Also offered, Players, Boundary.
- [H] MapMaker opens on **Build → Tiles**, its first group **Ways up: 50** stair, ramp and lift tiles (picture
  review-mm-first-screen.jpg). The tour, the Parts plan and the owner's direction all start at Parts.
- [O] Every new map starts with a **tile** room (the outliner: "Tiles (1) Room"); a room drawn with the Build tool is
  a "Set pieces (1) Building". The same thing under two names, made two ways (review-mm-two-systems.jpg).
- [M] The grid isn't introduced: sizes are 96 / 160 / 240 / 320 m, never bays; nothing says "you build on 4 m bays".
- The New map dialog itself is good: every choice is ready, nothing is required.

### 3.2 The grid
**What you meet:** View → Grid and Full grid; the 8 m cell lines (always); the 4 m bay lines (only with the Build tool in
hand); Snap 25 cm / 50 cm / 1 m / off for spawns, items and props (top bar); the terrain's own grid ("160 × 160 m · 2 m
grid", Change grid…, Resize…); the level strip for storeys; Plan view's cell squares with diagonals over the 8 m lines.
- [O] **Four grids** a maker meets, each with its own control: tile (8 m), bay (4 m), terrain (2 m), snap (cm). Forts
  mode in play adds a fifth (0.5 m). Nowhere says which one a tool uses.
- [H] The **bay grid**, the one MapMaker is being rebuilt round, shows only with the Build tool in hand; with Select
  (the default) you see 8 m cells.
- [M] No bay names (a place to call "C4"), no scale bar, no "this map is 40 × 40 bays".

### 3.3 Building (Build tool, parts, Structure Designer, storeys, Plan view)
**What you meet:** Build's four palette tabs: **Parts** (Room, Floor, Wall, Ceiling, Roof, Stair, Ladder,
Erase; + New structure; Presets 5 "old tiles as parts"; Openings 13), **Tiles** (Ways up 50 and the other tile groups),
**Set pieces** (My structures with + New structure, Carriageways, Skybridges, Casemates…), **Walls** (Walls & openings
31: "click any side of a room or corridor"). The tool bar: Select, Place, Erase, **Walls (O)**, Paint (B), Rotate,
Delete, Keys, Help, More (Mirror, Duplicate, Group, Ungroup, **Add supports…, Add ceiling…, Build up**, Undo
history…, Plan, Bot test, Dress all bare rooms, Settle all props). The hover card ("Room 4 × 3 bays · 16 × 12 m ·
Ground · Release to build", good). Properties: the Building and bay inspector; Tile View for a building. The level
strip; PgUp/PgDn. The Structure Designer: its own top bar (Back to map, name, Save, Test structure), only Build and Props,
and a Properties card with Save, Test structure, Use this view for the thumbnail, Back to map.
- [O] **Doors and windows in four places:** Parts → Openings (13), the Walls tab (31), the Walls tool (O), Gameplay →
  Objects → Doors & gates (11 door leaves) (review-mm-doors-three-palettes.jpg). The Walls tab and tool work on tile
  sides; Openings on parts; a door leaf is a separate object.
- [O] **Structures in three places:** Parts' + New structure, Set pieces → My structures' + New structure, Ctrl+K;
  Presets under Parts repeat Tiles' rooms.
- [E] **Add supports…, Add ceiling…, Build up, Dress all bare rooms** live under More and act on tiles; phase 2 makes
  supports and ceilings by themselves for parts, so these become a second way to the same result unless they retire as
  tiles convert.
- [O] **Plan view in three places** (View menu, the tool bar's Plan in Test only, the Test tab's button) besides K.
- [O] In the **Structure Designer**, Save and Test structure are both in its top bar and again in its card; the map's
  Validation ("1 spawn point…"), the map's Outliner (Spawn 1) and an open Logic panel stay inside the designer
  (review-mm-designer.jpg).
- Good: the Build tool's drag and hover card speak in bays; storeys glide with PgUp/PgDn; Esc from the designer and
  Back to map are clear.

### 3.4 Props and other assets
**What you meet:** the Props workspace (Props: 247 in Industrial & Military alone, grouped by pack; Lights), the shared
palette head (search across everything, "This map's themes" select, Favourites · Recent · This mode only), the tool bar
(Select, Place, Erase, Rotate, Delete, Keys, Help, More).
- [O] **Themes in five places:** the New map dialog, Map settings, the top bar's two theme chips, the palette's pack
  select with "Use theme", and the Terrain pane's "Change…".
- [O] **Paint in three places** (Build's tool bar Paint, Environment's tool bar Paint, Environment → Paint tab), apart
  from the props and lights that dress the same rooms.
- [E] The palette head has five controls and a note before the first piece.
- Good: search finds pieces in every workspace and with typos; the theme's pieces come first.

### 3.5 Gameplay logic (spawns, objectives, pickups, triggers, logic)
**What you meet:** the Gameplay workspace's four tabs (Gameplay: Spawns & objectives 14, Health & armour 4, Weapons
72…; NPCs; Vehicles; Objects: Doors & gates 11, Logic & triggers 5, Lifts & movers 10…); the Bot hints tool; the Logic
workspace (Quick add…, Factions, Objectives, Variables, Timers, Rules: WHEN → IF → DO); the Paths workspace (roads,
the NPC traffic track, AI routes, drop routes); Map settings' Gameplay, Combat rules, Bots, Players by mode, Gravity &
falls, Boundary.
- [D] **Logic has no palette:** its panel covers half the 3D view while the palette still shows the last workspace's
  tiles; Esc doesn't close it (only another workspace tab does); it was still open in the Structure Designer
  (review-mm-logic.jpg).
- [H] **A rule is made away from its thing:** a Button or Trigger Zone is placed in Gameplay → Objects; what it does is
  written in Logic.
- [O] **"Objective" means two things:** placed markers (Flag Base, Capture Zone…) in Gameplay; scripted objectives in
  Logic.
- [O] **Gameplay in four places:** the Gameplay tab, Paths (AI routes, drop routes, traffic), Map settings (modes,
  players, combat rules, bots), Bot hints in Gameplay and Test.
- Good: Validation's one-click fixes ("Add 7 spawns spread out", "Add a health pickup") and clicking a problem frames
  its object.

### 3.6 Lighting and environment
**What you meet:** the Environment workspace's four tabs (Paint; Nature; Terrain: Create terrain, Change grid…,
Resize…, Sculpt (Raise, Lower, Smooth, Flatten, Roughen, Ground paint, Foliage), Brush size, Strength, Flatten to,
Smooth all, Ground paint, Paint steep slopes as rock, Ground theme Change…, Plants, Plants follow the ground, Invisible
walls, Remove terrain; Sky: sky, backdrop, haze, border), its tool bar (Select, Erase, Paint, Ground (Shift+B),
Terrain (T), Plants (N), Rotate, Delete, Keys, Help, More); View → Time of day; Map settings → Time of day & weather.
Lights are under Props.
- [O] **Plants in four places:** the Nature tab, the Plants tool (N), the Terrain sculpt "Foliage" brush, the Terrain
  pane's Plants section (review-mm-terrain.jpg).
- [O] **Ground paint in three:** the Ground tool, the Terrain pane's Ground paint, the sculpt "Ground paint" brush.
- [O] **Time of day in three:** View, Map settings, Sky.
- [O] Roads and trails are their own workspace (Paths) beside the ground they're drawn on.

### 3.7 Validation
**What you meet:** the right dock's Validation list, the status bar's pill ("1 WARNING"), the Test tab's summary and
Problems list button, the budget bar.
- Good: plain words, one-click fixes, clicking a problem frames it.
- [H] Problems aren't marked on the map; the list is the only place they show.

### 3.8 Test
**What you meet:** ▶ PLAY TEST and ▶ Here in the top bar with Bots and Skill beside them; the Test workspace (Play test
again, Play from here again, Bot test, Plan view, Problems list; tools: Bot hints, Measure, Notes, Plan, Bot test).
- [O] [E] **The Test workspace repeats the top bar** (review-mm-test.jpg); its useful parts (Bot test, Measure, Notes)
  are tools, not a place.
- [H] **The gunplay readouts are here only:** Bot test's heatmaps, sightlines and spawn exposure need a bot match in
  the background; nothing like them shows while building.
- Good: ▶ Play test starts a match on the map in a few seconds; Esc comes straight back with the view and undo as they
  were.

### 3.9 Saving and versions
**What you meet:** Save (Ctrl+S), Export, Import in the top bar; Open… (your maps, drafts, templates) with a
Versions… button per map; autosaved drafts; the Quit dialog.
- [M] **The first Save didn't ask for a name:** Ctrl+S on a new map saved "Untitled Map" with a toast.
- [H] **Versions** are reached only through Open… → the map → Versions…, not from the map you have open.

### 3.10 Publishing and playing your map
**What you meet:** Publish (owner only, hidden for everyone else, by direction: docs/MULTIPLAYER_DIRECTION.md); for
everyone, the map in Local → Match Setup → My maps.
- [D] **Playing your map with friends** is: Quit to the menu → Local → My maps → pick it → Offline ▾ → Host online →
  Start. MapMaker has no "Play with friends".
- [M] **No way back:** no map card in the menus offers "Edit in MapMaker" (or "Edit a copy" for an official map).

### 3.11 The Map settings panel
**What you meet:** 13 sections (General, Card shot, Notes, Gameplay, Combat rules, Bots, Players by mode, Gravity &
falls, Boundary, Presentation, Time of day & weather, Blood, Advanced), 83 buttons and 27 inputs, in the right dock in
place of the Outliner, Properties and Validation (review-mm-map-settings.jpg).
- [O] Its General section gives the map's size in a fifth unit: "1 × 1 cells · 1 level" (8 m cells, levels), beside bays, metres and storeys elsewhere.
- [E] One panel mixes the map's name and picture, its rules, its bots, its look and its notes; the theme and time of
  day are also elsewhere (3.4, 3.6).

---

## 4. Playing, step by step

### 4.1 First launch and the main menu
**What you meet:** the logo and "Make. Play. Die. Repeat."; Play (Team Deathmatch · Frost Basin), Story, Quick Play,
Local, Online under PLAY; MapMaker under MAKE; Characters, Armory under COLLECT; the profile badge and Options cog; the
featured map card; the first-launch line ("Set up for this computer: Low graphics…", Change in Options, ×); the news line,
Privacy, the key hints (review-menu-home.jpg).
- [O] **Five ways to start a match.** Play and Quick Play overlap; Quick Play's "Pick a map" card and "Choose map and
  rules…" button both open Local (review-menu-quickplay.jpg).
- [H] **The tutorial is never offered:** it is in Options → General and a small "New here? Tutorial · 2 min" button
  inside Quick Play; the first-launch line is about graphics only.
- [M] Nothing says what Local or Online is (Local hosts online too, see 4.3).

### 4.2 Options
**What you meet:** six tabs (General: Tutorial, Player name, Clan tag, Volume, Music, Announcer; Display; Controls:
sliders, Vehicle steering, Auto-reload, then the key list; HUD; Accessibility; Online).
- [O] **Player name** in Options → General and Profile ("Change it in Options").
- Good: the key list with clash warnings; Accessibility's Reduce flashing on by default.

### 4.3 Picking the mode, map and character
**What you meet:** Local → **Match Setup**: a row of playlists (Story 3, Arenas 43, Arcade 4, Battlegrounds 20, Custom
67), a row of filters (All maps, My maps, Featured, Recent, Favorites, Filter maps, Search, sort, grid/list), a row of
categories (All maps, Modern, Historic, Future & space, Weird, Mine & community), the map cards; the right side: Match
Setup · Bots & AI · Rules · Presets tabs, numbered steps (Game mode, Match settings, Teams & players, Variants), Save
preset, **Offline ▾** (Where the match runs: Offline / Host online), Spectate, Start match (review-menu-match-setup.jpg).
Characters: Character Select (categories, search, favourites, stats, the character's loadout, Choose). Armory: weapon
categories, stats, Sights, Muzzle, Underbarrel, Side rail, Magazine, Try it in the range, Gunsmith, Fire sound, Test my
loadout. Profile: character, name, emblem and title, **Optics** (a sight for every gun), career, Favourite loadout,
Weapons.
- [O] **Three rows of filters, about 20 controls, before a map;** Story appears here as a playlist and on the menu; My
  maps and Mine & community both.
- [O] **Saved setups twice:** Save preset (bottom) and the Presets tab.
- [O] **Sights and attachments in four places:** the Armory, the Gunsmith, Profile → Optics, Pause → Settings (Optic,
  Muzzle, Underbarrel, Side rail, Magazine) (review-menu-profile.jpg, review-pause-settings.jpg).
- [O] **Two ranges with two names:** Armory's "Test my loadout" (Training Range) and "Try it in the range" (Practice
  range).
- [E] The Armory tags the assault rifle **"Hitscan"** while its text says "real bullet travel": the weapon's internal
  kind leaks into the tags.

### 4.4 Joining and hosting
**What you meet:** Online: Game browser, Join a friend's game (code or link), Host a game ("From any match: Esc → Host
game"), Host a dedicated server…, On your network (LAN, Scan) (review-menu-online.jpg).
- [O] [D] **Hosting in three places** (Match Setup's Offline ▾ → Host online, the pause menu's Host tab, Online's
  dedicated server link); the Online screen sends players to the least direct one.
- [E] **Developer text for players:** "run `pnpm dev:hub`", "Start one with `pnpm dev:server`"; the LAN help runs off
  the bottom of the screen.

### 4.5 Loading, the match and learning the controls
**What you meet:** the loading card (map picture, name, mode, progress, "Players, map and weapons"); the HUD (minimap,
score and clock, kill feed, your portrait and health, ammo and the alternate fire, weapon slots 1-8, the crosshair, "Click
to fight"); tips a few seconds in ("Under fire: V dodges…"); Tab scoreboard (review-match-first-seconds.jpg).
- [M] **The first seconds teach nothing:** only "Click to fight". The first tip came about 7 seconds in.
- [H] **The grid's part in play is unspoken.** You see it in the maps (Sandgate's paving, its 8 m rooms and lanes, the
  minimap's blocky plan), but nothing in play uses bays, and Forts mode builds on its own 0.5 m grid.
- Good: the HUD is clean and readable; the loading card is calm and quick; tips are short.

### 4.6 The pause menu
**What you meet:** Resume (back button), Paused, the map and time left; Match · Host · Settings tabs; Resume, Respawn,
Spectate, Switch team; both teams' scoreboards with Join; the footer "ESC RESUME · ESC RESUME · Q E TABS · F11
FULLSCREEN"; Leave match. Settings: Controls (Mouse, Zoom sensitivity, Stick look, Stick aim, Stick dead zone, Invert
look, Aim assist, Optic, Muzzle, Underbarrel, Side rail, Magazine), Accessibility, Sound and screen, Performance
(Performance overlay, Copy performance report, Start recording, Capture 10 s trace), "Graphics, crosshair and keys: main
menu → Options" (review-pause.jpg, review-pause-settings.jpg).
- [O] **Resume four times** (the back button, the big button, two "Esc Resume" hints).
- [H] **The keys can't be seen in a match.**
- [E] **Developer performance tools** sit in the player's pause menu.

### 4.7 After the match
**What you meet:** the final scoreboard with your card (this match, career) and Awards; then the Match XP card (XP,
level bar, kills, deaths, assists, accuracy, headshots, best streak, time, Unlocked) over the next map's intermission
(review-after-match.jpg).
- [D] **No choice after a match:** no Play again, Next map, Menu or Edit; the next map starts by itself, leaving is in
  Esc → Leave match.

---

## 5. The counts

**Places a map maker meets** (today, MapMaker on a new map):

| Kind | Count | Which |
| --- | ---: | --- |
| Workspaces | 7 | Build, Props, Gameplay, Logic, Environment, Paths, Test |
| Palette tabs | 16 | Parts, Tiles, Set pieces, Walls · Props, Lights · Gameplay, NPCs, Vehicles, Objects · Paint, Nature, Terrain, Sky · Paths · Test |
| Tool bar entries | 29 | 12 tools, 10 selection actions, 2 views and checks, 3 map tools, 2 help (More lists all 29 in every workspace) |
| Right dock panels | 6 | Minimap, Outliner, Tile View, Properties, Validation, Map settings (13 sections) |
| Top bar controls | 24 | (3.1) |
| Menus | 3 | View (19 entries), More, Snap |
| Dialogs and overlays | 17 | New map, Open, Versions, Save as set piece, Save as my look, Quit, Publish, Theme change, Change grid, Resize terrain, Mirror, Build parts, Keys, Ctrl+K, Undo history, Bot test, the tour |
| Grids | 4 | 8 m tile, 4 m bay, 2 m terrain, 25 cm-1 m snap |

**Findings by kind** (the tagged lines of sections 3 and 4; two findings carry two marks each, so the marks add up to
more than the findings):

| | Findings | Overlap [O] | Hidden [H] | Missing [M] | Dead end [D] | Doesn't earn it [E] |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Making a map | **31** | 16 | 6 | 4 | 2 | 4 |
| Playing | **17** | 8 | 3 | 2 | 2 | 3 |
| **Both** | **48** | **24** | **9** | **6** | **4** | **7** |

Half the findings are overlaps: the same job in two to five places. Removing those is most of the shape in section 7.

**One job, many places** (the overlaps that matter most):

| Job | Places today | Proposed |
| --- | ---: | ---: |
| Doors and windows | 4 | 1 (the wall's card; the Opening part draws one) |
| Themes | 5 | 1 (Map card → Look; the chip opens it) |
| Plants | 4 | 1 (Ground → Plants) |
| Ground paint | 3 | 1 (Ground → Ground paint) |
| Paint | 3 | 1 (Dress → Styles and paint) |
| Time of day | 3 | 1 (Map card → Look; View keeps a "see clearly" preview) |
| Plan view | 3 + K | 1 (the storey strip's Plan switch) + K |
| Structures | 3 | 1 (Build → Structures) |
| Gameplay data | 4 | 1 (Gameplay, with the rules drawer; Map card → Modes and Rules) |
| Ways to start a match | 5 | 4, each with a line |
| Hosting | 3 | 1 (Custom match → Host for friends) |
| Sights and attachments | 4 | 1 (Armory) |
| Resume in the pause menu | 4 | 1 |

---

## 6. What already works (keep it)

- **MapMaker:** the New map dialog (everything ready, nothing required); the Build tool's drag and hover card in bays;
  PgUp/PgDn storeys; the Structure Designer's idea (its own ground, linked copies); search across every piece, typos
  included; Validation in plain words with one-click fixes and framing; ▶ Play test in seconds and Esc straight back; the
  tour (a room, a door, a spawn, a pickup, test); Ctrl+K; undo history.
- **Player side:** Quick Play's three big modes; Match Setup's numbered steps on the right; Character Select's stats and
  loadout; the clean HUD; short tips; the calm loading card; the end-of-match awards and XP card; Options' key list.

The proposal below moves and merges these; it doesn't throw them away.

---

## 7. The proposed shape

Organised round the grid, held to the four questions of docs/DIRECTION.md. **Fewer, clearer places; things appear on
the thing you selected.** The clickable mock is docs/map-briefs/experience/mock.html (open it in a browser; a "What to
try" list ticks as you go; MapMaker and Player menus at the top; light and dark; phone width). The mock draws a plan, not
3D: it shows where things live, not how they look.

### 7.1 MapMaker

**The grid, always.** One grid is always drawn on the storey you're editing: 4 m bays, every second line stronger (the
8 m tile). Rows and columns are named (A-P, 1-26) so a place has a name ("bay C4"). The hover card, the status bar and
every card say sizes in bays and metres ("6 × 4 bays · 24 × 16 m"). A scale bar reads "1 bay = 4 m · 2 bays = 1 tile".
The terrain's own vertex spacing becomes an option inside Ground (nobody needs to see it); snap for free-placed things
is "within the bay" (fine/normal/coarse) and only shows while dragging such a thing. New maps start with a Room made of
parts, and the sizes in New map are given in bays too.

**Four workspaces instead of seven:**

| Proposed | Holds | Today's places it replaces |
| --- | --- | --- |
| **Build** | Parts (Room, Floor, Wall, Stair, Roof, Opening, Erase), Structures (mine, kit set pieces, room presets) | Parts, Tiles (once converted), Set pieces, Walls tabs; the Walls tool; Openings |
| **Dress** | Props (this map's theme first), Lights, Styles and paint | Props workspace; Paint tab and both Paint tools; the theme chips (to the Map card) |
| **Gameplay** | Spawns and objectives, Pickups and weapons, Doors-triggers-movers, NPCs-vehicles-bots (bot hints, AI routes, drop routes, traffic), and **the rules drawer** under the view | Gameplay workspace's 4 tabs, Logic workspace, Paths' AI routes, Bot hints in two places |
| **Ground** | Shape (sculpt), Cover (ground paint, plants, water), Roads and paths, Sky and time | Environment's 4 tabs, Paths' roads, the Plants/Ground/Terrain tools |

**Test is not a workspace.** ▶ Play test (with Bots and Skill in its little menu) and ▶ Here stay on the top bar. Bot
test, Measure and Notes become tools in View (Bot test's heatmaps) and the tool bar.

**The selection's card is where things happen.** The right dock's top is the card of what you selected, always saying
what it is **on the grid** (bays, storey) and **in a fight** (cover, longest line of sight), and offering what you can
do to it:
- a **wall**: length in bays, height in storeys, "as cover: full, bullets stop", its openings, and buttons to add a
  Door, Double door, Window, Arch, Firing slit or Gap at the bay you clicked; the door's kind (oak, blast, locked…) is
  a choice on the opening, not a separate object;
- a **room or structure**: size, bays, longest line inside, ways in; Save as structure / Open in Structure Designer,
  Dress room, Style…, "Why this shape?" (which adapting rule made a corner, a roof, a support: phase 2);
- a **button, trigger or objective**: "When it is pressed / entered / taken: + Rule", which opens the rules drawer
  under the view pointing at it (WHEN → IF → DO, as today; variables, timers and factions in the drawer's ⋯);
- a **spawn**: how much of the map sees it (spawn exposure, today only after Bot test).
Below the card, two tabs: **Problems** (also pinned on the map as numbered pins) and **Everything** (the outliner).

**Fights on the grid.** View → Fights draws, in any workspace, the long lines of sight measured in bays, coloured by
the range they suit (close: up to 3 bays, shotguns and SMGs; mid: 4-8 bays, rifles and carbines; long: 9 bays and more,
rifles and snipers; the bands taken from the weapon table's ranges, e.g. the assault rifle's "best within 25 m" is about
6 bays), cover heights on low walls and props, and spawn exposure. It is Bot test's sightline and exposure checks run
on the map as it stands, without a bot match. This is the "trigger" built round the "tile".

**Storeys.** The level strip becomes the storey ruler on the view (Storey 2, Storey 1, Ground, Basement), with the Plan
switch in it (one place for Plan view), and the storey below drawn faintly (as phase 1d and 1.5 B3 already plan).

**One Map card** (the map name opens it) instead of Map settings' 13 sections, the theme chips, the Sky tab's time of
day and the File buttons' publishing: **About** (name, picture, description, category, notes), **Modes and players**,
**Rules** (combat rules, bots, gravity and falls, boundary), **Look** (structure and ground themes, time of day,
weather, blood), **Saves and publishing** (Versions, Export, Publish for the owner).

**A File menu** (New, Open, Save, Versions, Export, Import, Publish): the first Save asks the name; Versions is there
for the map you have open; **Play with friends…** opens the menu's Custom match on this map, set to Host for friends.

**The Structure Designer** is the same Build and Dress with an orange "Designing: Gatehouse" bar (Back to map, Save,
Test once); the map's rules, problems and outline are put away while designing.

**What goes:** the Tiles tab (once every tile has a parts preset or converts: phase 4), the Walls tab and Walls tool
(once tile sides map to openings: phase 2), the Test workspace, the Logic and Paths workspaces (merged), Paint and Ground
tools on two tool bars, the theme chips, Map settings' long panel, the palette head's pack select (the theme filter is a
"This map / All" switch), the More menu's tile-only actions (as tiles convert).

### 7.2 The player's menus

- **Home:** PLAY: **Play** (opens the quick picker: "Again: last mode and map" first, then TDM, DM, CTF, "Pick map and
  rules…"), **Story**, **Custom match** (today's Local), **Online**; MAKE: MapMaker; COLLECT: Characters, Armory. Each
  entry has a line saying what it is. Quick Play merges into Play. On first launch the setup line also offers
  **Tutorial · 2 min** and **Not now** (once; it stays in Options → General).
- **Custom match:** one row above the maps (Collection: All, Story, Arenas, Arcade, Battlegrounds · Mine · Favourites ·
  Recent · search · Filter…; the categories go into Filter); saved setups in one place; **Where it runs** beside Start:
  **Here** or **Host for friends**.
- **Online:** browse and join; **Host for friends…** opens Custom match set to host; no developer text (a plain "No
  games listed right now").
- **One place each:** sights and attachments in the **Armory** (Profile's Optics and the pause menu's attachment rows
  become a "Loadout…" link to the same panel); the player name in **Profile** (Options links to it); one name for the
  range ("Try it in the range").
- **The first match:** a calm key card for the first 8 seconds (move, shoot, aim, reload, dodge, pause), then the tips
  as today.
- **Pause:** Resume once; Match · (Host when hosting) · Settings, with the **keys** in Settings; the performance tools
  under Settings → Advanced.
- **After the match:** the scoreboard and awards, then the XP card with **Play again · Next map · Edit a copy in
  MapMaker · Menu** (online: Ready / Vote instead of Play again; the host's map rotation as today).
- **Make and play, one loop:** every map card (Custom match, the featured card, the post-match card) offers **Edit a
  copy in MapMaker** (your own maps: Edit).
- **The grid in play** stays implicit for now (the maps' shape, the minimap); question 13.

---

## 8. The re-plan

The QUEUE plan item 3b keeps its rule (build on and fix the systems we have; nothing new beside an old one left
derelict). The phases below are the same work as planned, rewritten so each one also builds a piece of the shape in
section 7, in this order. Sizes as QUEUE: S one small landing, M one landing with real design, L several landings.

**Already in flight, unchanged:** 1.5 part B2b (automatic posts, mitred wall caps, the Post part) and **B3** (the level
view, Plan view). **1d Designing a floor** is built (`wip/mapmaker-floors`, `wip/mapmaker-landing` landed); its open
points (c) old tiles' stairs get no guides, (d) a prop over a stairwell, (e) the Wall part on a roof with no storey fold
into B3 (S), and B3's Plan view is the storey ruler's Plan switch of 7.1 (one place, the Test tab's and View's entries
go).

Then, in order:

1. **2a One grid and the shell** (S-M, lane A). The bay grid always on the active storey (every second line the tile),
   bay names, sizes in bays in New map, the status bar and every card; terrain grid and snap tucked away (7.1); new maps
   start with a parts Room; Build opens on Parts. The File menu (Save asks the name, Versions, Play with friends…), the
   Map card's five sections (Map settings' fields moved, not rewritten), Test leaves the workspace bar (Bot test, Measure,
   Notes to View and the tool bar), problems as pins. e2e: the seven flows that open Map settings (docs/MAPMAKER_UI_AUDIT.md
   §9) move to one helper.
2. **2b Adapting** (M-L, as planned): corners, roofs (the solid wedge), ceilings, supports, fitted stairs (stair
   sockets), Dig Basement; Walkable and headroom checks; every part kind with its bot and cover checks; **plus** "Why this
   shape?" on the card (the planned "hover says which rule made a part"), and Add supports / Add ceiling / Build up leave
   More for parts (tiles keep them until converted).
3. **2c Openings on the wall** (S-M). The wall's card adds openings at the bay clicked; the door's kind (oak, blast,
   locked, saloon, portcullis…) is the opening's option, with its logic (locked, opened by) on the same card; tile sides
   are edited through the same card, so the Walls tab and Walls tool retire; Gameplay → Doors keeps only free-standing
   gates and force fields.
4. **2d Fights on the grid** (M). View → Fights: lines of sight in bays coloured by range band from the weapon table,
   cover heights, spawn exposure live (Bot test's checks without the bot match, `shared/editor/spawnExposure.ts`); the
   wall, room and spawn cards' fight lines. The map rework (QUEUE plan item 5) starts after 2a-2d, as it did after
   phase 2.
5. **3 Styles, as the Dress workspace** (M-L). As planned (themes, paint and set-piece looks as one style system;
   Change style), and the workspace merge: Props + Lights + Styles and paint become Dress; the theme lives in the Map
   card's Look (the chips go); Paint leaves Build's and Ground's tool bars.
6. **G Gameplay in one place** (M, new in the plan; lane A). The Gameplay workspace takes Logic (the rules drawer under
   the view, tied to the selected button, trigger or objective), Paths' AI routes, drop routes and traffic track, and
   one Bot hints tool; the Map card's Modes and players and Rules sections; "objective" renamed so the two kinds read
   apart (markers stay "objectives"; Logic's become "mission steps"; question 6).
7. **4 Building blocks, with Structures in one place** (M, as planned: linked copies with overrides and repeat rules,
   prop groups, room fit-outs, the badge and the change-all-or-make-unique prompt), and Build → Structures as the one
   place (mine, kit set pieces, room presets); the Set pieces tab retires into it; the Tiles tab leaves the palette once
   every tile has a parts preset or converts (all-maps tests pass); the Structure Designer's context cleaned (map rules,
   problems and outline put away; Save and Test once).
8. **5 Terrain, as the Ground workspace** (M-L, as planned: the brush ring, flatten without the lip, ramps, terraces,
   erosion, noise, slope clamp, storey plateau, auto-paint rules, rivers and lakes, a text size setting), and the merge:
   Environment's four tabs and Paths' roads become Ground (Shape, Cover, Roads and paths, Sky and time); plants and
   ground paint in one place each; time of day only in the Map card (View keeps a "see clearly" preview).

**The player side** (lane A, one or two batches; folds in QUEUE's "Front-end polish" items (2) and (3) where they touch
the same screens):
- **P1 Home and Play** (S): four play entries with a line each; Play = the quick picker with Again first; Quick Play
  merged; the tutorial offered once on first launch. *Built 2026-12-10 on `wip/menus-p1` (with polish (2) Menu and (5)
  Backdrop; the label Custom match too, its screen is P2's).*
- **P2 Custom match and hosting** (S-M): Local renamed Custom match; one filter row; saved setups in one place; Where it
  runs beside Start (Here / Host for friends); Online's Host button opens it; developer text gone; LAN help fits. *Built 2026-12-10 on `wip/menus-p2`: Collection as a small
  menu at the row's start, the categories, sort and view inside Filter…; the saved setups in the Presets tab; Online
  leads with Host for friends…, the address form and the hub row folded.*
- **P3 One place each** (S): sights and attachments only in the Armory (Profile and pause link to its panel); the name
  in Profile; one range name; the Armory's tags say "Bullet" / "Projectile" by how they fly, not "Hitscan". *Built 2026-12-10 on `wip/menus-p3`
  (with front-end polish (1), (3), (4)): pause → Settings → Loadout… opens the Armory's Gunsmith panel for the gun in
  hand (gunsmithPanel.ts, shared with the Armory); Profile's Loadout… opens the Armory in its Gunsmith; the guest name
  and clan tag in Profile with a name card, Options linking there; Try it in the range / Try my loadout in the range.
  The Armory's tags by flight were already on main (2026-12-07, 463fad97c: Bullet · Pellets · Beam · Instant ·
  Projectile).*
- **P4 The match's start and pause** (S): the first-match key card (calm, 8 s, its own setting under HUD); Resume once;
  the keys in pause Settings; performance tools under Settings → Advanced. *Built 2026-12-10 on `wip/menus-p1`.*
- **P5 After the match and the loop back** (S-M): Play again · Next map · Edit a copy in MapMaker · Menu (online: Ready
  / Vote); "Edit a copy in MapMaker" on every map card; MapMaker's File → Play with friends… *Built 2026-12-10 on `wip/menus-p2`
  (player side): the offline XP card holds the intermission and carries the four buttons; online Ready / Vote; Edit a
  copy on Custom match's map and the featured card (the copy through MapMaker's own document API, no editor change).
  MapMaker's File → Play with friends… is 2a's (lane A).*
- Order: P1 and P4 first (small, every player meets them), then P2, P3, P5. They can run beside MapMaker 2a-2d in lane
  A's daily small batches; P5's MapMaker link lands after 2a (the File menu).

**Sizes in total:** MapMaker 2a S-M, 2b M-L, 2c S-M, 2d M, 3 M-L, G M, 4 M, 5 M-L (the planned phases grow by about one
M: 2a, 2c, 2d and G are mostly moving what exists); player side P1-P5 about two S-M batches.

---

## 9. Questions for the owner

Numbered, multiple choice; ✓ marks the recommendation. "Recs ok" takes every ✓.

1. **DIRECTION.md** (the grid everything is built on, the gunplay around it, the four questions):
   a. as written ✓ · b. change it (say how)
2. **MapMaker's workspaces:**
   a. four: Build · Dress · Gameplay · Ground ✓ · b. five: keep Logic as its own workspace · c. keep the seven, clean
   inside each
3. **The grid on screen:**
   a. the bay grid always on the active storey, every second line the tile, rows and columns named ✓ · b. bays only
   with the Build tool (today) · c. a View switch, off by default
4. **Test:**
   a. ▶ Play test and ▶ Here stay on the top bar; the Test workspace goes; Bot test, Measure and Notes move to View and
   the tool bar ✓ · b. keep the Test workspace
5. **Fights on the grid:**
   a. lines of sight in bays with three range bands from the weapon table, cover heights, spawn exposure ✓ · b. lengths
   only, no bands · c. not now
6. **The two kinds of "objective":**
   a. placed markers stay "objectives"; Logic's scripted ones become "mission steps" ✓ · b. the other way round · c.
   keep both names
7. **Doors:**
   a. a door is the opening's option on the wall's card (kind, locked, opened by); Gameplay keeps only free-standing
   gates and force fields ✓ · b. keep doors as separate objects as today
8. **Order:**
   a. 2a one grid and the shell first (small, felt at once), then 2b Adapting, 2c, 2d ✓ · b. Adapting first, as planned,
   the shell after
9. **The Tiles tab:**
   a. leaves the palette in phase 4, once every tile has a parts preset or converts (all-maps tests pass) ✓ · b. hidden
   now behind "Old tiles" · c. stays
10. **The home menu's play entries:**
    a. Play (quick picker with Again first) · Story · Custom match · Online, each with a line ✓ · b. keep the five, add
    the lines · c. keep the names, only merge Play and Quick Play
11. **The tutorial:**
    a. offered once on first launch (Tutorial · 2 min / Not now) ✓ · b. starts by itself on first launch · c. as today
12. **Sights and attachments:**
    a. the Armory is the one place; Profile and the pause menu link to its panel ✓ · b. keep the pause menu's quick
    rows as well · c. as today
13. **The grid in play:**
    a. not now: it shows through the maps' shape and the minimap ✓ · b. bay callouts (C4) on the minimap and in pings ·
    c. Forts builds on the map's bay grid too

---

## 10. Proposed QUEUE changes (for the lead, after the owner's answers)

Not made in this branch. With "Recs ok", the lead edits QUEUE's plan:

- The plan's line "**Next, before MapMaker phase 2: the whole-experience review**" becomes: "~~the whole-experience
  review~~ done 2026-12-07 (docs/EXPERIENCE_REVIEW.md, docs/DIRECTION.md, the mock docs/map-briefs/experience/mock.html);
  owner's answers <date>; phase 2 follows the re-plan below."
- In 3b, after "1.5 Structure Designer": "**1d's open points (c)-(e) fold into 1.5 B3**; B3's Plan view is the storey
  ruler's Plan switch (one place)."
- Replace the lines **2 Adapting**, **3 Styles**, **1d Designing a floor** (now built; leftovers to B3), **4 Building
  blocks**, **5 Terrain** with:
  - **2a One grid and the shell** (S-M): the bay grid always on, bay names, sizes in bays; new maps start with parts;
    Build opens on Parts; File menu (Save asks the name, Versions, Play with friends…); the Map card (five sections);
    Test leaves the workspace bar; problems as pins (docs/EXPERIENCE_REVIEW.md 7.1, 8).
  - **2b Adapting** (M-L): as before, plus "Why this shape?" on the card; Add supports / Add ceiling / Build up leave
    More for parts.
  - **2c Openings on the wall** (S-M): openings and door kinds on the wall's card; the Walls tab and tool retire.
  - **2d Fights on the grid** (M): View → Fights (lines of sight in bays, range bands, cover, spawn exposure); fight
    lines on the cards.
  - **3 Styles, as the Dress workspace** (M-L): as before, plus Props + Lights + Styles and paint as Dress; the theme
    in the Map card.
  - **G Gameplay in one place** (M): Logic as the rules drawer tied to the selection; Paths' AI routes and traffic; one
    Bot hints tool; Modes and Rules in the Map card.
  - **4 Building blocks, Structures in one place** (M): as before, plus Build → Structures; Set pieces and Tiles tabs
    retire; the designer's context cleaned.
  - **5 Terrain, as the Ground workspace** (M-L): as before, plus Environment's tabs and Paths' roads as Ground; plants,
    ground paint and time of day in one place each.
- Plan item 5 (the map rework): "starts after MapMaker **2a-2d** and split screen".
- Features, lane A, after "Front-end polish" (or folded into it): "**The player's menus, one place each** (S-M, two
  batches; docs/EXPERIENCE_REVIEW.md 7.2 and 8: P1 Home and Play, P2 Custom match and hosting, P3 one place each, P4
  the match's start and pause, P5 after the match and the loop back)". Front-end polish's (2) Menu and (3) Profile go
  with P1 and P3.
- Bugs (small, for the next fix batch whatever the answers): the pause footer shows "Esc Resume" twice; Esc doesn't
  close MapMaker's Logic panel and it stays open into the Structure Designer; the Structure Designer shows the map's
  Validation and Outliner; the Online screen's developer text and its LAN help running off the screen; the Armory's
  "Hitscan" tag.

---

## 11. Pictures

Taken at 1600 × 900, deviceScaleFactor 2 (some cropped), from the build in section 2; looked at for this review.

| Picture | Shows |
| --- | --- |
| docs/pictures/review-mm-first-screen.jpg | MapMaker on a new map: Build → Tiles with Ways up (50) first, the starter tile room, 8 m lines, the 24-control top bar |
| docs/pictures/review-mm-two-systems.jpg | Plan view: the starter tile room and a Build tool building side by side; the outliner's "Tiles: Room" and "Set pieces: Building"; the plan's 8 m cells with diagonals |
| docs/pictures/review-mm-doors-three-palettes.jpg | Doorways and doors in three palettes side by side: Parts → Openings, the Walls tab, Game → Objects (the fourth place, the Walls tool, is on the tool bar of review-mm-first-screen.jpg) |
| docs/pictures/review-mm-logic.jpg | The Logic panel over half the view, the palette still on Build's tiles |
| docs/pictures/review-mm-designer.jpg | The Structure Designer with the map's Logic panel, Validation and Outliner inside it; Save and Test twice |
| docs/pictures/review-mm-terrain.jpg | Environment → Terrain: the terrain's own "160 × 160 m · 2 m grid", Foliage and Ground paint as sculpt brushes, Ground and Plants on the tool bar |
| docs/pictures/review-mm-test.jpg | The Test workspace repeating the top bar's Play test and Play from here |
| docs/pictures/review-mm-map-settings.jpg | Map settings replacing the dock |
| docs/pictures/review-menu-home.jpg | The main menu: five play entries, the first-launch line about graphics only |
| docs/pictures/review-menu-quickplay.jpg | Quick Play over the menu: Pick a map and Choose map and rules… |
| docs/pictures/review-menu-match-setup.jpg | Local → Match Setup: three rows of filters before a map; Offline ▾ beside Start |
| docs/pictures/review-menu-online.jpg | Online: "Esc → Host game", developer text, the LAN help cut off |
| docs/pictures/review-menu-profile.jpg | Profile: Optics per gun, the name "Change it in Options" |
| docs/pictures/review-match-first-seconds.jpg | The first seconds of a first match: "Click to fight" only |
| docs/pictures/review-pause.jpg | The pause menu: Resume four times |
| docs/pictures/review-pause-settings.jpg | Pause → Settings: attachments, performance tools, "keys: main menu → Options" |
| docs/pictures/review-after-match.jpg | The post-match XP card with no buttons |
