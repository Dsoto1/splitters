# Brief: the menu's third and fourth landing, Armory and Story

Written 26 Dec 2026, 06:25 UTC, against `wip/menu-collection` ce2887b660 (landing 2, not on main yet: its line numbers still move). Read and measured only; nothing was built or run for it. Not started: it needs landing 2 on main, a claim in HANDOFF and its turn (one active feature per lane). Read CLAUDE.md, docs/design/MENU_REDESIGN.md, docs/UI.md and landing 2's brief (2026-12-24-collection-brief.md) first; all four hold here.

Files without a path are in `packages/client/src/frontend/`; a number after a file's name is a line. Places are units of the 1600 x 900 page (picture pixels x 1.5625), measured in the pictures: labels within about 1.6, edges within about 0.8. Measure anew with the size tool before building.

**In short.** Two landings, each with its own check: the Armory (3a), then Story (3b). The Armory is landing 2's page with other things in it; no question holds it up. Story has four questions; the first is its painting, which is in no file. `main.ts`, `match.ts`, the server, the maps, `show()` and `openStory()` need no change.

## What the owner approved

Pictures are the specification; nothing in them is reinterpreted, nothing of them is shipped as a picture. Names, counts and progress in them are samples: live data stands there.

- `armory.jpg`, `story.jpg`, `story-mobile.jpg` at 4de52f8576 (docs/audits/gpt/menu-reference/ on `wip/gpt-engine-audit`). **There is no phone picture of the Armory:** its phone page is derived below from `characters-mobile.jpg` and `match-setup-mobile.jpg`.
- The owner's words: "Match the reference typography, colors, spacing and hierarchy. Retain the existing TT favicon and wordmark. No redundant Play navigation. Reuse existing character assets and rotation functionality. Preserve the existing MapMaker editor and all functionality. Keep existing performance and accessibility requirements. Do not generate new artwork or spend asset credits."
- GPT/Astra on Story: "Keep the Rift Atlas, next mission and difficulty reward legible. Keep Echoes optional, future details hidden and existing unlock rules intact." "Keep Story solo and test both split seats through Custom Match." Crew targets, tier rewards and sample items "remain proposals. No implementation assignment, change in lane order, landing or deployment approval." (MASTER, "Menu design" and "Rift Atlas and Echoes").
- Still in force from landings 1 and 2 (QUEUE 51, MENU_REDESIGN.md): what a drawing leaves out goes below or behind one small button of the design's own parts; stars, locks and their reasons in reach of touch, keys and controller; a button that is off says why; the true count of what a filter leaves.

## Two landings, the Armory first

1. The Armory uses landing 2's frame, list and stage. Splitting them into shared parts is cheapest while they are fresh and Characters' tests hold them.
2. It touches nothing of lane B's; questions 5 and 6 have a default. Story waits for answers 1 to 4 and a word to lane B.
3. The files hardly overlap (`frontEnd.ts`, the signs in `parts.ts`, `style.css`, the two measuring tools); each can be rolled back alone.
4. The owner's milestone of 26 Dec: "Each checked improvement goes out as soon as it is cleared; none waits for the others." (QUEUE on main, "The next milestone").

The price: one more check (`style.css`, `public/` and `tools/content/` run every flow: e2e/flowMap.mjs 169, 204, 205) and one more turn with the lock. QUEUE 1039's "(3) Armory and Story; (4) Home" becomes (3) Armory, (4) Story, (5) Home.

## Decided by lane A's lead (26 Dec 2026, 06:35 UTC)

The brief was read whole beside the two pictures; a sample of what it says was looked up (thirteen places in the code, three in the documents) and is right.

- **Two landings:** (3) the Armory, (4) Story, then (5) Home. One at a time, each with its own check. Neither starts before Collection is on main.
- **Question 3, sealed missions: as drawn.** No name, picture or prize of a sealed mission on the Atlas or in its list (GPT: "future details hidden"). Match Setup keeps what the owner approved there.
- **Question 5, EQUIPPED:** only on the weapon your character starts with. No new button.
- **Question 6, larger weapon pictures:** yes. They are pictures of our own models made with our own tool: no new artwork and no credits.
- **Questions 1, 2 and 4** (the painting, a reward for a difficulty, the Recovery Log): **answered by GPT, 08:19 UTC 26 Dec, as recommended here.** The open mission's own picture, dimmed, until the sector's painting exists by itself; "Win on any difficulty" with the real character, and the difficulty sets the bots only; the Recovery Log is a window to read, with the missions won, the sectors repaired and the characters unlocked. Rewards by difficulty, Echo tracking and any change of the save stay with ATLAS01. To prove in the landing: changing the difficulty never promises an unlock the game doesn't give.
- **The Gunsmith as a mode of the page has no picture.** It is shown to the lead at step A4 and to the owner with the landing's pictures.
- **Contrast before likeness:** the words that miss 4.5 : 1 in the drawing get a halo, and the difference is said.

# 3a. Armory

## The page, as drawn (`armory.jpg`)

Header, footer, kicker, tabs, list and stage box are Characters' (MENU_REDESIGN.md, "Characters, desktop"); a star marks what differs.

| Part | Across | Down |
|---|---|---|
| Header: back arrow and where one came from; the player | 195–313; from 1467 | 38–52; line at 84 |
| Kicker COLLECTION with its bars; title | to 198; 55–270 | 130–142; 166–216 |
| Tabs: CHARACTERS; ARMORY, dark on the slanted cyan tile | 56–156; 181–288 | 259–273; 245–288 |
| "n SHOWN", its right end | 713 | 262–273 |
| * Tiles, two across, three rows in view, 324 x 148, 12 between | 55–379, 391–715 | 307–456, 468–616, 628–776 |
| * The weapon on its tile: from the side, facing left, against the tile's upper edge (tall ones are cut there) | about 282 wide | about 123 high |
| Foot word WEAPONS (mono); nothing at its right end | 55–123 | 794–805 |
| * Upright ring, radius 211 outside, 187 inside | centre 1154 | centre 302 |
| * The weapon, 373 long, its head to the left, almost flat from the side | centre 1155 | centre 295 |
| * Plinth: ellipse 376 x 55 with a thin cyan rim, a second line 6 lower, an inner ellipse 267 x 38 | centre 1154 | centre 469 |
| * Turn boxes, 72 x 67, signs 22 x 20; DRAG TO ROTATE between them | 1003–1075, 1233–1305; 1094–1213 | 493–561; 522–534 |
| * The plate, without a dark ground: tick and EQUIPPED, "/", WEAPON | 793–903; 942; 983–1047 | 597–613 |
| Name; one line of text | 794–1100; 794–1144 | 628–666; 684–703 |
| Empty | from 794 | 703–836 |
| Footer: star, PLAYER PROFILE; [← →] WEAPON, [, .] TURN, [ESC] BACK | 92–247; to 1547 | line at 836 |

Colours: ring about rgb(20,50,74) on rgb(25,40,63); the plinth's middle rgb(8,15,30); a still glow round (1153, 398), rgb(23,63,99); turn boxes rgb(31,40,57), line rgb(44,53,70). The lit tile: amber ground, cyan frame of 3, tick corner, its name cyan and 3 higher; the others take Characters' three grounds in turn; names 20 units.

## The phone's page (derived)

Characters' phone page (390 wide, plain pixels; design/collection.css 263–340) with these measures:
- Stage 187–504. No painted face to keep clear, so everything stands in its middle (x 195), at 0.6 px a unit: ring 127 / 112 round y 328, weapon 224 long, plinth 226 x 33 at 428, turn boxes 44 x 44 at 441–485.
- Tiles two across, about 178 x 81, 6.6 between; five rows, about the height Characters' four have; the rest scrolls in its place. Foot line 962–970.
- Plate 1003–1028, name 1041–1065, text from 1080, TRY IT IN THE RANGE 1109–1160, under it GUNSMITH and FIRE SOUND side by side, then Try my loadout, each 44 high; footer.
- Typing into the search hides the stage (`finding`, design/collection.ts 89–93); the slim bar has Try it while the button is out of view.

Other sizes: Characters' breakpoints (design/collection.css 209, 221, 232, 240, 263). Where Characters has ten across (from 1800 wide) the Armory has five. The list then ends at 62 % of the window and the drawn ring would begin at 59 %: there the stage's middle moves to the middle of what the list leaves.

## Where everything the page can do today goes

Today's code: `armory.ts` (713 lines, a chunk of its own), `armory.css`, `armoryData.ts`, `gunsmithData.ts`, `gunsmithPanel.ts/.css`; `frontEnd.ts` 762–782, 857–860, 1152–1159; old rules in `style.css` (below).

| Today (line in armory.ts unless named) | Place |
|---|---|
| Ways in: Home (frontEnd.ts 1188), Characters' tab and weapon card (3458–3461), Profile's Weapons (3761) and Loadout… into the Gunsmith (3767–3768), back from the range on the weapon held last (main.ts 779–781) or with Try my loadout in focus (frontEnd.ts 765–768), `show()` back here after a match begun here (722). No address opens it (43 names one, in a comment only) | all kept |
| Back: always Home (frontEnd.ts 887, 908) | names and returns to the screen the Collection was opened from, as drawn and as on Characters; one `charFrom` for both tabs |
| Strip of eight categories, bumpers, Q / E, LB / RB (124–143, 236–275) | the foot word: WEAPONS at the list's top, further down the category in view; pressed, a window of the eight with their counts, as `#char-sections`. Q / E, LB / RB step round as today |
| Headings with counts (196–201) | in the list from the second category on |
| Search and Favourites only, kept for the visit (61–64, 137–141, 205–234); "No favourites yet…", "No weapons match…" (220) | the two signs before the count on the tabs' line; the same words in the list's place |
| Star on a tile (160–175), controller Y (695–698), kept in `tiletrigger.armoryFavs` | on hover, on focus and while set; SET FAVORITE at the foot line's right end for the one shown (not drawn here; Characters has it there); Y as today |
| Tile: click shows; Enter / A again on the one shown, or a double-click, tries it (177–178); resting on one fetches its file and its neighbours' (180–193) | unchanged, with Characters' care: arrows move only the focus, the second press counts only after a pick, a held Enter does nothing more (design/collection.ts 102–106, 217–219) |
| Opens on the one shown last this visit (61), scrolled to it (574–578); the first time the rifle | the same; the first time the weapon your character starts with, as drawn (a new player: the pistol, shared/src/sim/rules.ts 389; the tests expect `core.rifle`: change together) |
| Locks: silhouette, padlock, "Reach level 3" (153–158); Try and Gunsmith off (370–383) | silhouette, padlock corner; plate LOCKED; where the button stands "LOCKED: REACH LEVEL 3", off, in reach of the focus, saying why; the sheet still tells all about it |
| Panel: name, role, description, range note, tags, stat bars with their explanations (320–333, 393–403) | the name with an "i"; one line of text; the rest in the sheet behind the "i" |
| Sight, or the word that stands there without a choice (335–345); attachments, at most three, with their hint (347–369); saved in `tiletrigger.optics`, also on the profile | the same selects in that sheet |
| Try it in the range (371–372), Enter (683) | main button in the empty room under the text |
| Gunsmith (375–384), G (676–679), no controller button of its own | a quiet button beside it; G; the controller's ring |
| Fire sound, where there is one (385–392), controller X (699). The page has no other sound | a quiet button beside it; X as today (on Characters X opens the sections: here the foot word is in the ring's reach) |
| Try my loadout, in the header (frontEnd.ts 1154–1155) | a quiet button at the end of that row |
| Drag, flick, two buttons, `,` and `.` (535–566, 682) | the stage's own, the same numbers (design/stage.ts 27–28, 153–190); LT / RT as on Characters |
| Gunsmith (581–650): slots, choices and what they change, at most three, Camo "coming later", stats against the gun's own, On it, the gun larger and turning by itself, Try it; Esc, Backspace, B back; arrows, d-pad, LB / RB (668–692) | a mode of the same page: slots and choices in the list's place, the gun larger on the stage, its stats where the words stand. With reduced motion it doesn't turn by itself (today it does: 487). **No picture shows it:** built from the shared parts, shown to the lead before it goes on |
| A phone's sheet and its toggle (309–319, 527) | gone: the page scrolls |
| Loading, failure: nothing is said (frontEnd.ts 1157) | "Loading…", "This screen did not load: check your connection and try again.", as Characters (3427–3435); a bar at the plinth while a model comes |
| The old footer's Back, Category, Try it, Fullscreen (frontEnd.ts 857–881) | the drawn three; the keys go on, Fullscreen is in Options and the pause menu (MENU_REDESIGN.md 113) |

## What the drawing shows and the game doesn't have

- **EQUIPPED.** Nobody equips a weapon: what one starts with comes from character, class and weapon set (`kitOf`, design/characterCard.ts 173–184). The tick and EQUIPPED stand on the one weapon Characters' card names (83–94), so that both pages say the same; every other says PREVIEW or LOCKED. No new button (question 5).
- **"Signature weapon of …".** 36 looks have a loadout of their own; its last weapon is one of 16, eight of them shared by up to seven looks. Yours first, else the first names "and n more"; a weapon that is nobody's says its role (`armoryRole`, armoryData.ts 58).
- **"/ WEAPON"** says the category.
- **Names.** The six drawn are, by their models, `core.spear`, `core.arc_caster`, `core.rifle`, `core.micro_uzi`, `core.revolver`, `core.shotgun`: the game's own names stand there (Spear, Arc Caster, Assault Rifle …), 92 in the wheel's order, 19 letters at most.

## What landing 2 has to share (step A1; a player sees no change)

- `design/collection.ts`: header, kicker, title, tabs, footer, the controller's walk with the ring and the right stick (136–196, 236–241) become the frame of both tabs.
- `design/characterList.ts`: the tile's picture and name (124–166, 412–437), the data attribute, the favourites' key (75), the words (220, 260, 294, 336, 348) and the ids' beginning (`char-`, `armory-`) come from the page; variants and Unknown stay Characters'.
- `design/stage.ts`: what turns, what stands there and where, by callbacks (below). `kitOf` is exported.
- `frontEnd.ts`: the two fields `armory` and `collection` (594–597) become one page with `leave, step, key, pad, scroll`, used at 786–787, 812–813, 924–925, 1061, 1082, 4480 (three flows' checks read `__front.collection` and its `tell`: e2e/run.mjs 11361, 11375, 30754); the frame and the loading page of `characters()` (3424–3435) serve both. Story takes the same interface in 3b.

## The weapon on the stage: landing 2's way, no second canvas

Today the weapon stands in the menu's own scene on the menu's one canvas, over the whole window behind the page: the character hidden (120), a shot of its own (121; menuScene.ts 445–454), moved each frame into the room beside the panels (484–522). The tiles are shipped still pictures.

`Stage` (design/stage.ts) fits: it takes the one canvas into its box (main.ts 451–460) and tells the scene where to stand (`Stand`, `stageLens`: menuScene.ts 47–64).
- `hideHero` and `setShot('stage', stand)`. The weapon's middle at the camera's height (`STAGE_EYE`, 0.7 m, 56), its longest side 0.95 m as today (69): `metre` = 373 / 0.95 = 393 units, `x` the ring's centre, `y` (where the floor would lie) the ring's centre + 0.7 x `metre`.
- Muzzle to the left as drawn (today to the right: 70–72), almost flat.
- Ring, plinth and glow are the page's CSS behind the see-through canvas.
- Lights: they have two strengths each, the menu's and the stage's, the second measured on painted characters (menuScene.ts 145). Compare first; perhaps weapons need a third.
- `Stage` turns the figure (`scene.spin`, 148–178): make it a callback; the Armory turns its own node. `show(look)` with the painting (98–139) stays Characters'.
- The scene's loading bar knows only the character's files (menuScene.ts 532–567): the Armory fills its own from `fetcher.progress(urls)`.
- A larger gun in the Gunsmith: `metre` by its height, as 520–521 do. The old shot 'armory' has no user then: out.

Cost: no second canvas or engine; one weapon in memory at a time as today (files of 0.6 to 3.7 MB, 2.1 in the middle), freed at the next and on leaving (441–445, 659–667); one move and one resize of the canvas each way. Going from tab to tab costs two of each (over the window and into the next stage), and the hidden figure is armed and disarmed once more (menuScene.ts 457–474): measure it, keep the stage across only if it shows. Only the stage's pixels are drawn, and nothing while a phone's page shows another part (design/stage.ts 66–68).

**The tiles' pictures:** 110 files of 128 x 56 (modelThumbs.ts 39), 106 kB together, all facing left (`public/weapon-icons/`). Drawn 282 units wide they are enlarged 2.2 times at 1600 x 900, 4.4 times on a 2x screen: soft. A second set of about 384 x 168 from the same models by the same tool (tools/content/capture-weapon-icons.mjs, workflow "Capture portraits"), each loaded as its tile comes near (estimate 4 to 6 kB each); the small ones stand in until then and stay for the kill feed and the pickers (question 6). Today a filter brightens them on the tiles, for they are dark (armory.css 72): make the new set lighter, or keep it.

## Today's faults to take along

1. Nothing says that the page loads or failed (frontEnd.ts 1157), or that a model is on its way.
2. A model that fails leaves the old weapon under the new name (467): the old one should go at once, the still picture and a line stand there.
3. Holding Enter on Home's Armory goes on into the range (683 has no `repeat`; read, not tried).
4. Try it: the weapon goes and the character stands there until the loading screen (655 before 656; read, not seen). The weapon should stay until then.
5. Two elements have the id `profile-loadout` (frontEnd.ts 3764, 3767).
6. The list's ResizeObserver is never ended (573).
7. The search finds a lock's words too (211 reads the tile's title): the name only, as on Characters.
8. At 1024 x 768 the footer covers the page's lower half (QUEUE 51).
9. In a window up to 1100 wide or 600 high the sight and the attachments are hidden, only the Gunsmith has them (armory.css 22–24); a phone's Gunsmith shows no stats (61). Both in reach at every size.

## Ids, classes and words others read

Keep: `.screen.armory` with `data-shown`, the node `armoryShow`, `#armory-grid` (hidden while the Gunsmith is open), `.char-sec[data-section]` in the wheel's order, `.char-tile[data-weapon]` with `.locked` and `.lock-badge`, a locked picture's `brightness(0)`, `.char-fav`, `#armory-search`, `#armory-favs-only`, `#armory-info h3`, `#armory-stats .stat-row[data-stat]` (`data-change`, `.stat-val`), `.armory-sights`, `#armory-optic`, `#armory-attach-<slot>`, `#armory-attach-hint`, `#armory-try`, `#armory-gunsmith`, `#armory-sound`, `#armory-test-loadout`, `.armory-spin`, `#gunsmith` (hidden when shut), `.gunsmith-slot[data-slot]`, `.gunsmith-choice[data-choice]`, `#profile-armory`; the files `gunsmithPanel.ts` and `.css` under these names (e2e/run.mjs 31591, 31677; lazyChunks.test.ts 68).

Change together with the tests: `.char-chip` (e2e/run.mjs 29797–29803), `#armory-info.sheet-open` (29884–29896), `core.rifle` first (29785, 29886), stats and selects now in a sheet that has to be opened (29806–29813), `disabled` on a locked Try (30620–30630, 30729 ff.: now off but in reach of the focus).

Flows: `armory` (29770–29901), `testrange` (31854–31905), `unlocks` (30620–30651, 30729), `offline` (11453, 11496: Home's entries); the pause menu's Gunsmith in `characters3` (25065–25089), `splitscreen` (25649–25669), `sceneretention` (31591–31678). CI's line for `frontend/` (flowMap.mjs 253) leaves out `unlocks`, `splitscreen`, `sceneretention` and `iphone`: a line of its own for `armory*` and `gunsmithPanel*`. Unit tests: armoryData, gunsmithData, rangePicker, weaponIcons, lazyChunks (68), charSelectGrid (its first part, 16–61, holds the old rules and `armory.css`'s turn zone: it goes with them, the new page's counts take its place), collectionPage (31, 111, 194–201, 449 name the tab and the hook), menuDesign (11–12 the sheets, 56–64 the letters), menuRest, menuFirstLoad, setupScreen.

**Old rules.** With 3a the old character look has no page left, and its rules go out of `style.css`: 1092–1096, 1107–1180, 1677, 2691–2712, 2718–2758, 2764–2771, 3046–3130, 3789–3792, 3794 (of 2692, 2693 and 2778 only the `.characters` half: Profile keeps its own). `.strip-arrows` (1097–1106, Options) and the locks from 3201 on stay. Characters still lives on a few of them. These move to `collection.css` first: the loading bar (1143–1144, all of it), the stage's `touch-action` and cursors (1140–1141), the Unknown places (1123–1125). The portraits' fade (1128) stays in `style.css`: the design's sheets take no transitions.

# 3b. Story

## The page, as drawn (`story.jpg`)

| Part | Across | Down |
|---|---|---|
| Painting, edge to edge; darker at its left, from about 762 down and behind the panel | 0–1600 | 86–835 |
| Header: ← HOME; the player | 195–239; from 1467 | 38–52 |
| Emblem, amber, 72 across (81 with its rays) | centre 98 | centre 188 |
| Kicker: bars, STORY, "/", the era's name | 161–184, 200–250, 275, 305–430 | 147–159 |
| Title RIFT ATLAS | 161–458 | 178–228 |
| The sector's name (700); hairline; "n / N REPAIRED" (mono) | 59–205; 227–287; 308–445 | 262–281; 271; 266–277 |
| The current mission: diamond of 109 tip to tip, cyan, dark line inside, compass, halo about 12 | centre 184 | centre 545 |
| Two sealed ones: 66 tip to tip, dark, 1 px cream line, cream padlock | centres 539, 973 | centres 423, 484 |
| Current one's label: cyan line on top, "01 CURRENT" (mono, cyan), its name (900 italic) | 91–280 | 620–694 (636–647, 659–677) |
| Sealed ones' labels: "0n SEALED" (mono), no name | 470–608; 905–1042 | 470–505; 528–564 |
| Path: cream dashes 8 x 4, 8 apart, on a dark band of about 6 | from the current one's lower right to (258, 605), through 2, over (656, 355), to 3's left corner | |
| RECOVERY LOG; LIST VIEW, each after a cyan sign | 61–222; 264–386 | 773–794 |
| Panel, 462 x 642: cyan line of 3 to 4 on top, rgb(22,28,42) almost opaque, lower right corner cut 13, 34 inside | 1084–1547 | 152–794 |
| DISPATCH and a number, amber, after the bars; a sun sign of 34 | 1119–1277; centre 1495 | 200–212; centre 204 |
| The mission's name | 1120–1397 | 252–283 |
| Facts (mono, quiet): mode / size / time of day; hairline | 1119–1270, 1344–1372, 1447–1484 | 309–320; 351 |
| OBJECTIVE (mono, amber); text, two lines 31 apart | from 1119 | 381–391; 411–433, 442–459 |
| DIFFICULTY; three segments of 131, the one set cyan with dark letters | 1119–1512 | 497–506; 523–573 |
| Reward: cyan line of 3 at its left, rgb(21,46,65) fading out by 1453; cube sign; WIN ON … (mono, cyan); its name | 1119–1512; 1137–1178; from 1202 | 595–667; 611–653; 611–622; 634–653 |
| START MISSION, corner cut 13, a play sign at its end | 1119–1512; 1144–1302; 1469–1486 | 697–760 |
| Footer: compass sign, OPERATIONS DATABASE (cyan); [← →] DIFFICULTY, [ENTER] MISSION, [ESC] HOME | 60, 92–305; 1117–1547 | line at 836 |

## The phone's page, as drawn (`story-mobile.jpg`, plain pixels)

Header to 44. Painting 62–470. Emblem 17–57 x 79–119; kicker 69–252 x 67–78; title 70–214 x 92–117; the sector's name 16–104 x 138–150, n / N 146–247 x 139–147. Missions at (70, 291), 55 across, (174, 255) and (300, 272), 37 across; labels 26–115 x 326–368, 135–213 x 278–300, 261–340 x 295–317. RECOVERY LOG 54–162, LIST VIEW 254–336, both 413–428.

The panel 13–377 x 445–898 lies over the painting's foot, cyan line of 4, 17 inside: DISPATCH 474–483, sun 339–359 x 467–487, name 31–223 x 506–529, facts 549–557, hairline 574, OBJECTIVE 592–600, text 616–630 and 638–649, DIFFICULTY 672–678, segments 30–360 x 691–741, reward 30–360 x 755–817, START MISSION 30–360 x 830–881. Footer from 915, OPERATIONS DATABASE 40–176 x 933–941.

With us letters of 11 px are 12, and the small diamonds take a finger on 44 x 44.

## Where everything the page can do today goes

Today's code: `storyScreen.ts` (178 lines, a chunk of its own), `../campaign/storyMatch.ts`, `frontEnd.ts` 485–495, 904–906, 1270–1365, `style.css` 3132–3199 (but 3179–3180, Match Setup's); data and rules `packages/shared/src/campaign/`.

| Today (line in storyScreen.ts unless named) | Place |
|---|---|
| Home's Story, one player at the screen (frontEnd.ts 1178). No address opens it | the Atlas, on the sector looked at last this visit, else the first in progress, else the first not repaired (a new player: the first sector, its first mission) |
| Back from a Story match (`show`, `openStory`: 714–722, 1296–1315): that sector, the next mission's button in focus, after a loss the same one, all won "◀ All sectors" (`missionFocus`, 43–48) | that sector, that mission chosen, START MISSION in focus: it carries the id `story-launch-<map>`, so `openStory()` finds it as it is. All won: LIST VIEW, which keeps the id `story-back` (the way to the other sectors), so `missionFocus` and its test stay |
| The list (70–106): class · period, "provisional", name, description, status as word and sign, won / n maps, next map; a line with how many are logged and repaired | LIST VIEW, the same rows in the new look. On the Atlas: the period in the kicker, the name, "won / n REPAIRED" |
| The Unknown tile, "Convergence found" (86–97; owner, 25 Nov, docs/STORY_CAMPAIGN.md 101) | in LIST VIEW as today; on the Atlas nothing of an undiscovered one; a found one has a page like a sector's |
| Other sectors: the list | LIST VIEW; Q / E, LB / RB step through them |
| Missions (119–139): picture, "Map n", name, mode · size · what it unlocks · boss map, Won / Next / Locked | diamonds: current; won (not drawn: a tick, "0n WON", its name); sealed. The chosen one's panel says the rest, BOSS MAP on its DISPATCH line. The list has the same, with the same buttons |
| Launch, Replay (frontEnd.ts 1342–1365); "Story: …", "… failed to load", "That map is not here." | START MISSION, REPLAY MISSION; the same words in the status line |
| Locked: a dead button (125), no word how it opens | the label says "Win mission n first.", on touch and focus, and it is read out |
| Boss and companions, expedition, what repairing unlocks (157–166) | the sector's opened row in LIST VIEW; boss and reward once its last mission is open (question 3) |
| Esc / B: sector, list, Home (frontEnd.ts 904–908) | list, Atlas, Home |
| No keys of its own; a controller goes from button to button (frontEnd.ts 1089–1096) | ← → difficulty, ↑ ↓ mission, Enter starts, Q / E sector; d-pad walks the ring, A, B, LB / RB sector, LT / RT difficulty, X LIST VIEW, right stick scrolls |
| "Loading…", "This screen did not load: …" (frontEnd.ts 490–495) | the same words under the new header |
| Drawn again when the account's progress arrives (frontEnd.ts 1306–1313) | sector, mission, view, difficulty and focus stay |
| `window.__story`; each start counts for the first three (frontEnd.ts 1358–1363) | unchanged, with the skill picked |
| Reset Story on Profile (frontEnd.ts 3978); locks for hosting on Match Setup (1276, `../campaign/storyProgress.ts` 178–183) | unchanged |
| No sound, no gesture and no empty state; nothing saved but the progress itself | the same |

## What the drawing shows and the game doesn't have

| Drawn | What stands there |
|---|---|
| The painting | the chosen open mission's own map picture, dimmed as drawn, until the sector's painting exists by itself (question 1, answered) |
| A reward for Normal | each mission unlocks one character at the first win, at any difficulty (campaign.ts 53–58, progress.ts 142–154): WIN ON ANY DIFFICULTY, their portrait and name; once won, UNLOCKED (question 2, answered) |
| Time of day, the sun sign | the hour the match's clock starts at, from the map's sky (`cycleStartHours`, shared/src/map/dayCycle.ts 70–89, with `resolveBackdrop(map).sky`, as game/session.ts 3338): DAWN, DAY, SUNSET, DUSK, NIGHT; under a starfield nothing. The sign a sun, at night a moon. The menu's index doesn't carry it (../mapIndex.ts 16–28): one short field in packages/client/mapIndexPlugin.ts 57–72 |
| RECOVERY LOG | a window to read: missions won, sectors repaired, characters unlocked, from the save as it is (question 4, answered) |
| DISPATCH 01 | the mission's place in its sector |
| The objective | "<the mode's goal> to open the next mission." or "… to repair the sector.": a small table of goals by mode, Team Deathmatch's words as drawn (`MODE_LINES`, frontEnd.ts 431–446, isn't in that form) |
| The emblem | the data has none: one small line sign of our own for each class of sector, in the same rays |

Echoes are neither drawn nor in the data: nothing shows or hints at them.

## How it works

- **Size as it will be played here.** Today the page prints the data's size with waves nobody plays (109–116; storyMatch.ts 8) and not shrunk to the device: three of the five missions with a size of their own are larger than a phone's 16 players; four print none. One pure function for page and start: the sides as `storyStageSetup` makes them (storyMatch.ts 10–30), else `quickSize` (quickPlay.ts 73–78) with the players the map recommends for Team Deathmatch (or Deathmatch), as the start takes them (storyMatch.ts 14); the index has that number before the map has loaded (frontEnd.ts 370–371). "6V6", "14V22", "12 PLAYERS".
- **Difficulty** is the bots' skill; `playLocal` takes all three (main.ts 848). It opens on Easy for a new player's first three matches, with the line "Your first three are against Easy bots." (quickPlay.ts 142–172; decisions 11a and 17a, QUEUE 1571), then on Normal, until the player picks; a pick holds for the visit; nothing new is saved or sent. Match Setup's rule (frontEnd.ts 3250–3263).
- Choosing a mission changes panel and backdrop only, never `go('story')`.
- `storyScreen.ts` stays the chunk's entry and keeps `missionFocus`, so `openStory()` and its test hold; the page itself is new files under `design/`. Keys and controller come through 3a's page interface.
- **The path takes one to at least six missions** (campaign.ts 69: "one or more"): three as drawn, others along the same curve, the first at 17 % and the last at 90 % of the room left of the panel (phone 18 and 77 %).
- The page is opaque: the scene rests (`cover`, frontEnd.ts 811).

## Today's faults to take along

1. Size and waves (above).
2. "Locked" without how.
3. From Home the focus is lost when the account's progress redraws the page (frontEnd.ts 1309): `story()` can keep it itself, it is built before the old page goes (819).
4. The Expedition line says the player picks a crew; nothing does yet (docs/CAMPAIGN.md 91): out until it is true.
5. A second press while the map loads isn't held back (frontEnd.ts 1342–1364; read, not tried).
6. **The drawing's own contrast:** "n / N REPAIRED" stands at 3.7 to 4.1 : 1 (phone 1.7 to 2.2); on the phone the era's name falls to 1.9, the title to 2.4 and the sector's name to 3.9. These words get a dark halo as Characters' have (design/collection.css 18): a difference from the picture, to be said.

## Ids and tests

Keep: `#nav-story`, `#story-sector-<id>`, `#story-detail-<id>` (the Atlas of that sector), `#story-launch-<map>` (open and won missions only), `#story-back` (LIST VIEW), `#story-conv-<id>`, `.story-tile.unknown`, `window.__story`, `#am-story`. Atlas and list never stand in the page at once: they share ids.

Change together: `.story-rows`, `.story-card`, `.story-status`, `.story-db`, `.story-maps`, `.story-unlock`. The flow reads the launch button of all three missions of a sector (e2e/run.mjs 21214–21215, 21290), the locked ones' too. The Atlas has one, the chosen mission's; the diamonds are `story-mission-<n>`, for a sealed one's id must not name its map.

Flow `story` (e2e/run.mjs 21189–21361, 1280 x 720 only: no flow opens Story on a phone, a part is new), `offline` (11453). Unit tests: storyReturn, storyMatch, storyReset and its neighbours, afterMatch, mapIndexPlugin, setupScreen, menuDesign, menuRest.

# Both

## Files, and what to claim in HANDOFF

| Files | For | Whose |
|---|---|---|
| `design/stage.ts`, `collection.*`, `characterList.ts`, `characterCard.ts`, `parts.ts` (signs: compass, log, layers, cube, play, speaker, moon) | 3a; signs 3b | lane A, landing 2's helper until it is on main |
| `armory.*`, `armoryData.ts`, `gunsmith*`, `weaponIcons.ts`, `modelThumbs.ts`, `menuScene.ts`, tools/content/capture-weapon-icons.mjs | 3a | to be claimed |
| `frontEnd.ts`: `go`, `back`, `backTarget`, `hints`, `cycle`, `openLoadout`, the two `take…`, the Armory in `build`, `characters`, `select`, one line each in `padScroll`, `onPad`, `onKey` | 3a | to be claimed |
| `frontEnd.ts`: `storyPage`, `story`, `launchStory`, `go` (811), `back`, `hints` | 3b | to be claimed |
| `storyScreen.ts`, `../campaign/storyMatch.ts`, new `design/atlas*`, `../mapIndex.ts` and packages/client/mapIndexPlugin.ts (one field) | 3b | to be claimed; lane B's STORY-RETURN claim on the first has ended (HANDOFF 399–402): tell them that the page is made anew and `missionFocus` stays |
| `show()`, `openStory()` | nothing | lane B's: ask before any change after all |
| `style.css` (ranges above), `e2e/run.mjs`, `flowMap.mjs`, tests, the two tools | both | to be claimed |

Not touched: `main.ts`, `match.ts`, `packages/server`, `infra`, map files, `content/campaign.json`, `game/session.ts`, `game/afterMatch.ts`.

Documents: MENU_REDESIGN.md (Order, two sections, sizes), UI.md, ARSENAL.md 909–978, CAMPAIGN.md 81–94, LOADING.md 157–163, CHANGELOG (a line each), QUEUE 1039.

## Questions

1. (Answered: as recommended.) **Story's painting** is in no file, only inside the two pictures, and shows one sector. *Recommended:* ask Astra for its source as with the five characters' (266e854186); until then, and for the other sectors, the open mission's map picture (640 x 360, fixed by tools/content/build.mjs 686–726: soft at this size; a larger capture of our own maps would need a folder of its own).
2. (Answered: as recommended.) **A reward for a difficulty.** The game gives one unlock a mission, saves no difficulty and lets it be changed in the match (game/hostPanel.ts 690). *Recommended:* the choice sets the bots only, the block names the real unlock; tier rewards with ATLAS01 (they need the save and the hub).
3. (Decided: as drawn.) **Sealed missions.** Today Story shows their names, pictures, prizes and the boss from the start (the owner's word of 25 Nov was "dimmed until won", STORY_CAMPAIGN.md 101); the drawing shows "0n SEALED". *Recommended:* as drawn, on the Atlas and in the list; Match Setup stays as approved.
4. (Answered: the small window, to read only.) **RECOVERY LOG.** *Recommended:* a small window with what the save holds (missions won, sectors repaired, characters unlocked); or no button until ATLAS01, if Astra wants the name kept for its rewards (MASTER, "ATLAS01 / ECHO01").
5. (Decided: as recommended.) **EQUIPPED in the Armory.** *Recommended:* only on the weapon your character starts with.
6. (Decided: yes.) **Larger weapon pictures** from our own models by our own tool: does that count as new artwork? *Recommended:* it doesn't; do it.

## Steps, each a commit of its own; "stop": the lead looks before it goes on

| Step | Size |
|---|---|
| A1 Frame and tabs, list and stage split out of landing 2's files; one page interface and one field for it in `frontEnd.ts`. Characters unchanged to the pixel | M, stop |
| A2 Desktop's first view, the weapon on the stage | M, stop: 50 % overlay |
| A3 Card, sheet, locks, empty, loading and failure; ways in and out | M |
| A4 Gunsmith as a mode; the pause menu's unchanged | M, stop |
| A5 Phone and the other sizes | M, stop |
| A6 Larger weapon pictures | S |
| A7 Flows, unit tests, old rules out, documents, the proof | M |
| S0 Answers 1 to 4, lane B told, claim | S |
| S1 The page's data as pure functions, tests first: states, size, difficulty, goals, the hour (with the index's field) | S |
| S2 Desktop's Atlas | M, stop: 50 % overlay |
| S3 LIST VIEW, the log's window | M, stop |
| S4 Phone and the other sizes | M, stop |
| S5 Keys, controller, focus after a match and after the account's progress | S |
| S6 Flows with a phone part, unit tests, old rules out, documents, the proof | M |

## Proof before it counts as done

- **Seen failing without the change, then passing.** 3a: a new page test (two across; categories with counts; search; the tick on the right weapon; locked: off, says how, in reach; a held Enter; a failed model; Back after a change of tabs), menuDesign (new sheets and letters), charSelectGrid. 3b: a new data test (size shown = size started, for 16 and 64 players, every mission; one to six missions; nothing of a sealed mission or an undiscovered convergence in text, titles, labels, ids or addresses), storyMatch.
- **Flows:** `armory`, `testrange`, `practicerange`, `unlocks`, `offline`, `mobile`, `iphone`, `characters` to `characters5`, `splitscreen`, `sceneretention`, `visual`; `story` with its phone part, `offline`, `mobile`.
- **Against the pictures:** `tools/dev/menuCompare.mjs` with new screens `armory` (Balam; the six drawn weapons put first as the portraits are) and `story` (a fresh save): labels within 1.25 px, edges within 0.75 at 1024 x 576, Story also at 390, or the difference explained; 50 % overlays. `menuSizes.mjs`: nothing found at its fourteen sizes (1024 x 768, 1920 x 1080, 390 x 844, 844 x 390 and 320 wide are among them), and at 1600 x 900 and 2560 x 1440.
- Every weapon (92) on tile, stage and card; every sector and mission count.
- Keyboard alone, controller alone, touch alone; reduced motion; zoom 200 %; names read out; contrast 4.5 : 1 for all text (large titles 3 : 1) over the painting, every map picture used and a white one. No flash, no pulse (docs/LOOK.md, "Reduce flashing").
- `tools/ci/bundle-budget.mjs`: 810 kB packed at most (2,835 raw warns), and not above landing 2's; 763.5 kB on 25 Dec (QUEUE 653). Both pages stay chunks of their own: their sizes, the time to the weapon on a slow line, memory after ten visits and thirty weapons.
- Characters' boxes before and after; the pause menu's Gunsmith.
- Not to be claimed without them: real phones, Safari, Firefox, a real screen reader.

## Traps

- `Stage.leave()` comes after the next `setShot` (`go()` 810–812; the Armory leaves at 786 today). For a match main.ts 362 takes the canvas back; Try it is the first start from a page that holds it: no dark or empty moment.
- `go()` sets `charFrom` to whatever screen one comes from (792–793): from the Armory's tab it would be the Armory, with "Home" on the button (3425–3426) and EQUIP leading there (3473).
- `armoryShow` and the Gunsmith wish are taken once (771–782): not by the "Loading…" stand-in. `openLoadout()` focuses its button in the same moment (765–768): the page must stand by then.
- `openStory()` focuses right after `storyPage`'s own `then` (1298, 1304): the Atlas must stand as soon as its chunk is there, no second wait.
- A button in focus on opening is pressed by the Enter still held from Home: swallow `repeat` (as 4522–4525).
- No sheet but `collection.css` may name `.c-…` (menuDesign.test.ts 56–64): the Armory's differences go through variables (`--c-n: 2`, and `--t` from the height), its own names begin with `a-`, the Atlas's with `t-` (`s-` is Match Setup's).
- `gunsmithPanel.css` dresses the pause menu too (`:is(.armory, .pause-gunsmith)`; `#pause .pause-gunsmith`, style.css 1216–1221).
- A model that comes late for a weapon one has left is dropped (armory.ts 460): keep it. A dialog's `close` comes late (SHEET-REOPEN). No transitions or animations in the sheets (menuDesign.test.ts 70–72).
- Names of sealed missions leak through tooltips, `aria-label`, ids, `data-…`, picture addresses and the backdrop.

## Not verified

Everything here is read, not run: faults 3 and 4 of the Armory and 5 of Story; how a weapon looks under the stage's lights; the size of the larger pictures; the cost of changing tabs. The derived phone page of the Armory is reckoned, not drawn by anyone. The newest download number is QUEUE's, not measured here. Line numbers in QUEUE and HANDOFF are those of the branch.
