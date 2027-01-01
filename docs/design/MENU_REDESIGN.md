# The menu redesign: specification, measured sizes and how we compare

Owner, 23 Dec 2026, 02:52 UTC: "Owner-approved menu redesign. Astra is creative lead. … Treat these as the visual specification. Do not
reinterpret the design or substitute another aesthetic."

- **The specification is the pictures:** commit `4de52f8576f886eff2e7957eafb15eb7bc080bf5` (branch `wip/gpt-engine-audit`),
  `docs/audits/gpt/menu-reference/`, 17 of them, and *Menu design* in `docs/audits/gpt/MASTER.md`. They are never changed or shipped.
- **Sample content in them** (counts, progress, art) shows the layout. The game's own data and approved assets go in its place.
- This page holds what was measured in them, where the game's other functions go, and the comparison that says when we are done.

## Order

1. **Match Setup**: its four tabs, Change Mode, and the shared parts below. (Landed 24 Dec 2026.)
2. **Collection**: the character page (*Characters* below), with the five paintings of 03:28 UTC, `menu-reference/portraits/`. (Landed 26 Dec 2026.)
3. **Armory** (*The Armory* below; landed 26 Dec 2026), then **Story** (*Story* below; landed).
4. **Home** (*Home* below; this landing).

A screen that hasn't had its turn stays exactly as it is. MapMaker's editor isn't touched; its picture gives context only.

## One rule for everything the pictures don't show

**The first view is the reference, edge for edge. What the game has and the picture doesn't stands further down in the same panel, or
behind one small button, built from the design's own parts.** Nothing the game can do today goes missing.

| Today | Where it goes |
|---|---|
| Search, Filter (modes, order, view), collections, Mine, Favourites, Recent, Community | Two small icon buttons on the CHOOSE MAP line, left of the count. Search opens a field on that line; Filter opens today's window in the new look, with collections and lists at its top. The count is real ("67 MAPS"; "12 OF 67" while filtered). |
| All maps | The grid scrolls in its column; three rows show. Headings over own and community maps stay. |
| Favourite star, lock with its reason, story rows | Small, on the card: the star shows on hover, focus and when set; a lock as in the *modes* picture (upper right corner). |
| About the map, facts, Edit a copy, community byline with Report, plan | An "i" at the big picture's upper right, beside a star. It opens a small sheet over the picture. |
| Fit ("Fits", "Tight", "Too big"), Graphics | Shown on the big picture only when it isn't a plain fit; the details stay behind it. |
| Mode tiles | Change Mode. Today's ids stay on its tiles. Its card says how the mode is won, how many maps play it, and how a locked one opens. |
| Variants, a mode's own numbers (flags, hill, build and combat time, flag return) | Under Even teams, amber headings, same rows. A mode whose number replaces "Team score" shows it in that place. |
| Suggested score and time | A small cyan line under them only when they differ from the suggestion ("BACK TO 120 · 15 MIN"). |
| Info tips | On the label itself (hover, focus, press); no extra sign. |
| Size chips | The last six of 1, 2, 4, 6, 8, 12, 16, 24, 32 a side that the map and device hold; the map's own size carries a small mark. |
| Team names, colours, emblems, each side's size, party cards | Under the size chips' rows, as in *bots*' roster cards, two a row (one on a phone held upright), so that the longest of the game's team names is whole beside its emblem; the card opens today's editor. Its colour opens the free wheel in place, whole over Start Match at every size from 320 × 640 and 844 × 390 up. |
| Bot count for free for all and squads | In the place of "Per team". |
| Bot types, your bots | Bots & AI, under the roster. |
| Weather, day, gravity, weapons, classes, combat rules, … | Rules, under the drawn rows, in today's folds with amber headings; changed chips and Reset at the top of that part. |
| Party presets, playlist | Presets, under the saved ones. |
| Start as spectator | The SPECTATE box; Start Match then starts as one. |
| "Just you on this screen · Split screen" | Shown only when more than one plays on this screen. |
| Hosting note, why a start is refused | The line between the foot and Start Match, only when there is something to say. |
| Q/E, F, F11 and the controller's keys | They go on working; the footer names the three keys the picture names. |

**Astra's side has answered (GPT, 23 Dec, 04:33 UTC, MASTER cfbfd1a81, *Lane coordination*): the table holds, with these terms.**

1. *Finding a map:* the count is the true one of what the filter leaves; search and filter sit on the map heading; three rows show, scrolled
   inside the column; collection headings, favourites, locks and their reasons stay. Each can be reached by touch, keys and controller.
2. *The big picture:* one creator's line, under the team size. Star and sheet hold favourite, details, copy and Report. A fit warning only
   when it is needed. The author's name is cleared at every change of map.
3. *Team sizes:* six shortcuts that fit where possible. 1v1, 2v2, the map's own pick and every other valid size stay reachable through the
   steppers; the map's suggestion is marked. Free for all stands with the modes. The map's and the device's limits hold.
4. *Spectate* chooses the role one starts in. Start Match, Enter and the controller's confirm each start once, in that role. The limits for
   playlists and for a match without anyone in it stay, and a button that is off says why.
5. *What the drawn tabs leave out* goes below the drawn rows of the same tabs. The reset shows when something was changed. Suggestions are the
   live ones: Disc Arena's score follows the number of players (lane B's repair). The pause menu's Host screen stays as it is.
6. *Order:* Phase 0 of the in-house replacements first, then this; one feature at a time. The phone's overlays are made once more after
   lane B's two repairs (`#menu-status`, the menu's buttons), and 1024 × 768 is looked at with them.

## Where each of today's controls is now

By id, as the browser tests and the code know them. Made with a script, 23 Dec 2026: every control of today's panel was pressed in 23 setups
(5,581 presses), then every control of the new page in the same setups, and what each press left behind was compared. Everything one press
gave is there with one press, once its card or window is open, but for 1v1, 2v2 and 32v32 where they aren't among the six sizes: those are on the
steppers. Rows out of use (47 of the presses) took no finger or mouse before and take none now; they say why.

| Today | Now |
|---|---|
| **The maps** | |
| `#map-search` | the open field on the CHOOSE MAP line |
| `#map-filter`, `#map-filter-dialog`, `#map-sort`, `#map-cats`, `#mf-clear`, `#mf-done`; `.view-btn` | the sign `#map-filter` and its window; Order and View are chips there (`#map-sort-…`, `#map-view-…`), a mode's tick is `#map-mode-…` |
| `#map-collection`, `#map-coll-now`, `#map-kinds`, `#map-tabs` (Mine, Favourites, Recent, Community) | All, Favourites and Recent over the maps (`#map-list-…`); all of them in the Filter window's first two parts, Collection (`#map-kind-…`) and Your lists (`#map-tab-…`) |
| `#map-cards`, `.map-card`, `.card-fav` | the grid under the line; the star shows on hover, focus and when set |
| `#arcade-map` (hidden), `#arcade-map-pick`, `#setup-sheet-toggle` | gone: the maps stand beside the setup, or over it on a phone, and nothing slides up any more |
| `#setup-peek-start` | the slim bar at the lower edge of a phone held upright, while Start Match is out of view |
| **The map picked** | |
| the preview, its name and byline | the big picture: `#setup-map-name`, `#setup-map-by`, `#setup-facts`, `#setup-size` |
| `#setup-summary` (`#setup-mode-fact`, `.fact-time`, `.fact-players`, `#setup-caps`, `#setup-weapons-fact`), the description, the plan, `#setup-edit-map`, Report, `#arcade-graphics` | the sheet over the picture (`#map-about`), opened by the "i" (`#setup-about`) |
| `#setup-fit` | a mark on the picture, only when the setup isn't a plain fit; it opens the sheet at `#setup-fit-list` |
| `#setup-fit-details`, `#setup-fit-list-fix-size` | gone; the fixes in the list are `#setup-fit-fix-…` |
| **Match setup** | |
| `#arcade-modes`, `#arcade-mode-…` | those the map plays under the mode's name (`#setup-modes`, `#setup-mode-…`), one press each; all thirteen on the page behind ALL MODES (`#change-mode` opens `#mode-browser`): a press on a mode only looks at it, `#mode-take` takes it (below, *What Change Mode does*) |
| `#arcade-score…`, `#arcade-minutes…`; `#setup-limits-reset` | the first row; "Back to 120 · 15 min" under it when they were set by hand |
| `#arcade-team-count…`, `#arcade-per-team…`, `#arcade-bots…` | the row under TEAMS & PLAYERS |
| `#setup-sizes` | the six sizes, `#setup-size-…`. `#setup-sizes-custom` is gone: with a size of one's own none is lit |
| `#arcade-assign`, `#arcade-even` | Your team, as chips; Even teams, a box on its line (on a phone held upright chips on a line of their own) |
| `#arcade-team-stopped`, `#arcade-bots-stopped` | under the sizes, when a limit stopped a change |
| `#arcade-team-sum`, `#arcade-team-total`, `#arcade-players-sum` | "16 SLOTS" beside the heading, 8V8 on the big picture |
| `#arcade-bots-line` | under BOT ROSTER in Bots & AI |
| `#arcade-team-cards`, `#arcade-team-who-…` | the teams' cards, `#arcade-team-card-…`: name, bots and you |
| `#arcade-team-name-…`, `#arcade-team-random-…`, `#arcade-colour-…` and its picker, `#arcade-team-size-…`, Join | in the card that is open (`#arcade-team-edit`); Join is `#arcade-team-join-…` |
| `#arcade-team-swap`, `#arcade-team-random-all` | links under the cards |
| `#arcade-flag-return…`, `#arcade-hill…`, `#arcade-fort-…`, `#arcade-bt-swap`, `#arcade-squad-size` | under the mode's own name, after the cards |
| `#setup-variants`, `#setup-variant-…` | under VARIANTS; its fold (`#setup-variants-row…`) is gone |
| `#setup-split-line`, `#setup-split`, `#setup-couch-line`, `#setup-couch-change` | the tab's last line |
| **Bots & AI** | |
| `#arcade-skill`, `#arcade-style`, `#arcade-names` | the three drawn rows |
| `#arcade-cast…`; `#arcade-ranks`, `#arcade-botset…` | under BOT TYPES; under BOT OPTIONS |
| **Rules** | |
| friendly fire, `#arcade-respawn…`, team leaders, `#arcade-squad`, `#arcade-streaks`, gravity, lethality, ballistics | the eight drawn rows; those without an id have one now (`#setup-rule-…`) |
| `#setup-rule-chips`, `#setup-reset`, `#setup-advanced-sum` | "3 CHANGED", RESET and the list of them, under the rows |
| `#setup-rules`, `#setup-combat`, `#setup-arsenal` and all in them | the three folds after that: More rules, Combat rules, Weapons, pickups & vehicles |
| `#setup-mode` (the mode's own numbers) | Match setup, under the mode's name |
| **Presets** | |
| `#setup-save-name`, `#setup-save` | asked for by SAVE THIS SETUP (`#setup-keep`); Enter or Save keeps it, Escape doesn't, and the button has the focus again either way |
| `#setup-saved`, `#setup-saved-items` | SAVED SETUPS, a line each with Load and Delete |
| `#setup-party`, `#setup-party-…`; `#arcade-playlist` | under PARTY PRESETS |
| **The foot** | |
| `#arcade-offline`, `#arcade-host`, `#arcade-start` | the same, in the picture's places |
| `#arcade-spectate` (it started at once) | the box SPECTATE; Start Match then starts as a spectator |
| `#arcade-online-note` | the line over Start Match; why a start is refused stands there too (`#arcade-refused`) |
| `#hint-back`, `#hint-ok`, `#hint-cycle`, `#hint-category`, `#hint-filter`, `#hint-fav`, `#hint-select`, `#hint-fullscreen` | the footer names the picture's three keys; the others go on working, and Fullscreen is in Options and the pause menu as well. On a touch screen today's page has no lower bar on this screen, at any size |

**On a phone held upright** the first tab ends at Even teams and the foot follows, as in the picture. What the picture leaves out there (the
teams' cards, the mode's own numbers, Variants, who shares the screen) stands in a panel of its own under the setup, one line high until it is
opened: MORE, and what is in it (`#setup-more`). Turning Even teams off opens it, with your team's card. A row of sizes under six shows its last three.

## Size: one unit

The design is 1600 × 900. The desktop pictures are 1024 × 576: the same page at 0.64. So every size below is given at 1600 × 900 and
written as `calc(var(--u) * N)`, with `--u: clamp(0.64px, min(100vw / 1600, 100vh / 900), 1.6px)`.

- Taller than 16 : 9 (1024 × 768): the extra height goes to the map grid and the panel's scrolling part. Wider: the page stays 1600 units
  wide, in the middle.
- Below 680 px wide: the compact layout (the phone pictures; its sizes are plain pixels, below).
- Everything the pictures don't show (touch, narrow windows, a phone on its side) has its own section below.

## Colours

`#0b0f1a` navy, `#e6f0ff` text, `#00d1ff` cyan for actions and focus, `#ffb347` amber for accents: they are our tokens already
(`--deep-space`, `--text`, `--cyan`, `--orange`). Measured besides:

| What | Colour |
|---|---|
| Page | navy with a lighter, bluish middle (`#1f293c` at the top centre, `#161f30` between the columns, navy at the sides and the bottom), over its left part a fine dot grid: 2 × 2 every 6 units, `#e6f0ff` at 8 %, fading out along 120° until about the middle |
| Header, footer | `#0b0f1a`, a line `#1b2333` under the header, `#272b38` over the footer. On a phone the header is `#07111d`, its line `#1e2a3a` |
| Panel | from `#1a2d45` (upper left) to `#121828` (lower right), line `#2c3544` |
| Tab bar | `#0b0f1a`; the open tab runs from `#0c131f` to `#0a2433`, a 3-unit cyan line under it, its name cyan |
| Mode row | `#1a2234`, line `#3c4b5f`, a 4-unit cyan bar on its left |
| Stepper | `#0d1625`, line `#222f40`; signs cyan, grey (`#6a7384`) at the limit |
| Chip | `#101e2f`, line `#58677c`, text `#bcc9dd`; chosen: cyan at 13 % over the panel, line and text cyan |
| A heading's line; the line over the foot; the box of SPECTATE | `#2d3a4e`; `#2e3748`; the quiet text's colour |
| Lettering over a picture | a soft, nearly black shadow just below it |
| Quiet text (counts, tabs, hints) | `#bec9dd` |
| Start Match | cyan, lettering `#0b0f1a` |

**Thin lines.** They are one unit thick, and the desktop pictures show the page at 0.64: there a line has only 64 % of its colour. The
colours above are the real ones, read from the phone's picture, which is full size. Ours take that share too: `--d-line` is 0.64 on a small
window, 0.8 and 1 on larger ones, 1 on the phone. Since no screen draws less than a pixel, a box with a line round it grows by `--d-hair` on
every side, so that the line's middle stays where the design has it.

**Edges.** For the same reason the picture's edges lie between two pixels and its lines are spread over two rows, while its lettering stands
on whole ones. Ours can only stand on whole pixels: every edge is the one nearest to the picture's. At 1024 × 576 a hundredth of a unit can
decide which that is, so a place in `menuDesign.css` changes only with a look at the comparison.

## Type

Barlow Condensed 900 italic for titles, 700 for controls, Barlow 600 for body, IBM Plex Mono 600 for labels. Size and letter spacing at
1600 × 900. First fitted by each word's width; then, on the finished page, **by likeness**: sizes and spacings were tried until the word
looked most like the picture's. The last column says how alike it is now (1 would be the same pixel for pixel; the pictures are compressed,
which leaves 0.9 to 0.99, less over a map's picture).

| Label | Font | Size | Spacing | Alike |
|---|---|---|---|---|
| MATCH SETUP (the title) | 900 italic | 73 | 0.008 em | 0.99 |
| Map name on the big picture | 900 italic | 55 | 0.01 em | 0.98 |
| 8V8 there | 900 italic | 37.7 | 0.008 em | 0.98 |
| Mode name | 900 italic | 34.7 | -0.01 em | 0.98 |
| START MATCH | 900 italic | 33.7 | 0.008 em | 0.99 |
| CUSTOM MATCH | 700, amber | 18 | 0.17 em | 0.93 |
| CHOOSE MAP, TEAMS & PLAYERS | 700, amber | 20 | 0.108 em | 0.98 |
| HOME, PLAYER 1 | 700 | 20 | 0.108 em | 0.96 to 0.97 |
| Tabs | 700 | 20.2 | 0.09 em | 0.92 to 0.98 |
| Chips | 700 | 20.2 | 0.046 em | 0.97 to 1 |
| SPECTATE | 700 | 19.8 | 0.054 em | 0.98 |
| Map cards' names | 700 | 20 | 0.073 em | 0.85 to 0.98 |
| CHANGE MODE | 700, cyan | 18 | 0.055 em | 0.99 |
| 8V8 / SANDGATE on Start Match | 700 | 17.85 | 0.082 em | 0.89 to 0.98 |
| CHARACTER | 700, cyan | 15.6 | 0.11 em | 0.97 |
| BALAM | 700 | 24 | 0 | 0.95 |
| SELECTED MAP | 700 | 18 | 0.06 em | 0.97 |
| 16 SLOTS, 15 BOTS, the count of maps | 700 | 17.6 | 0.046 em | 0.91 to 0.92 |
| Footer's keys; the letters on their caps | 700; mono 600 | 17.9; 15 | 0.095 em; 0 | 0.93 to 0.98 |
| 120, 15 min, 2, 8 | 700 | 24 | 0 | 0.87 to 0.98 |
| Team score, Your team … | Barlow 600 | 23.5 | -0.01 em | 0.91 to 0.98 |
| 15 bots · Normal · 48 max; Map by … | Barlow 600 | 21.1 | -0.01 em; -0.002 em | 0.91 to 0.97 |
| LEVEL 04 | mono 600, cyan | 15 | 0 | 0.92 |
| OFFLINE · TEAM DEATHMATCH | mono 600, cyan | 17.35 | 0.06 em | 0.93 |

Change Mode's own (GAME MODES, the filters, the tiles, its card) stand in its section below; they get the same treatment when it is built.

## Match Setup, desktop (units of 1600 × 900: left–right, top–bottom)

| Part | Across | Down |
|---|---|---|
| Header | 0–1600 | 0–85, line at 85 |
| TT mark; divider; ← ; HOME | 52–105; 134; 162–178; from 195 | 17–69 |
| Portrait; name and level | 1402–1454; from 1468 | 17–69 |
| Kicker: slanted amber bars (26 × 14; 4 on, 4 off, at −60°), then CUSTOM MATCH | 55–81; from 94 | 127–141; capitals 128–141 |
| Title | from 55 | capitals 166–217 |
| Character card (lower right corner cut 16) | 504–745 | 137–211 |
| Big map picture (cyan line 2 on top, lower right corner cut 16) | 55–745 | 248–483 |
| its tag; name; facts; 8V8 and the creator, both ending at 720 | 71–222; from 81; from 82 | 265–299; capitals 388–427; 445–459; 392–419 |
| CHOOSE MAP, a thin line, the count | 55–745 | capitals 506–520 |
| Map cards, 3 across | 225 wide, 8 between | 81 high, pitch 90, from 536; three rows end at 798 |
| Panel (lower right corner cut 14) | 791–1545 | 122–798 |
| Tab bar | the four share it by the width of their words, 2 between: 792–1012, 1014–1204, 1206–1363, 1365–1544 | 122–189 |
| Mode row | 819–1517 | 206–271 |
| Label; stepper; label; stepper | from 819; 994–1157; from 1179; 1354–1517 | 285–334, second row 387–436 |
| TEAMS & PLAYERS, line, 16 SLOTS | 819–1517 | capitals 357–372 |
| Six size chips | 110.5 wide, 7 between | 451–496 |
| Your team: chips end at 1517, 21 to each side of the word | 123, 105, 86 wide, 7 between | 513–558 |
| Even teams | | 570–615 |
| Line | 819–1517 | 627 |
| OFFLINE, HOST ONLINE; box 25, SPECTATE ends at 1517 | 819–924, 931–1076; 1402–1427 | 639–684; the box 649–674 |
| Start Match (lower right corner cut 16) | 819–1517 | 702–775 |
| Footer; its key caps, 29 high | 0–1600; 1135–1178, 1293–1354, 1453–1496 | 837–900, line at 836; 855–884 |

The part between the tab bar and the line at 627 scrolls when a tab holds more; a soft shade at its lower edge says so.

## The other three tabs, desktop (same units; labels begin at 819, everything on the right ends at 1517, chips 45 high, 7 between)

**Bots & AI.** Rows 57 apart, chips from 213, 269 and 325.

| Part | Across | Down |
|---|---|---|
| Bot skill: EASY, NORMAL, HARD | 1236–1317, 1323–1428, 1434–1517 | 213–258 |
| Bot style: MIXED, ARENA, TACTICAL | 1206–1294, 1300–1394, 1400–1517 | 269–314 |
| Themed names: OFF, ON | 1378–1448, 1455–1517 | 325–372 |
| BOT ROSTER, line, 15 BOTS | 820–1517 | capitals 402–416 |
| Two side cards (navy; a bar 8 × 19 in the side's colour, name 700 at 20 (0.018 em), count at the right 700 at 20, both 14 in from the ends) | 819–1164, 1172–1517 | 430–475 |
| A line of quiet text (Barlow 600, 21, `#bec9dd`) | from 820 | 495–514 |

**Rules.** Eight rows 53 apart, chips from 209: Friendly fire (OFF, HALF, FULL), Respawn delay (a stepper, 1355–1517, 45 high like the chips beside it), Team leaders (OFF, ON,
LEADER HUNT 1367–1517), Spawn on teammates, Kill streaks, Gravity (MAP, LOW, NORMAL, HEAVY from 1153), Lethality (ARCADE from 1163,
STANDARD, TACTICAL), Ballistics (ARCADE from 1156, STANDARD, ADVANCED). The eight rows are 3 units higher than the space, so in that one
picture the foot stands 3 units lower than on the other tabs. **Ours stays put:** Start Match doesn't move when a tab is opened (listed below).

**Presets.**

| Part | Across | Down |
|---|---|---|
| CURRENT SETUP and a line | 819–1517 | capitals 230–244 |
| The map's name, 900 italic, 45, no extra spacing | 820–992 | capitals 267–298 |
| What is set, in one quiet line ("Team Deathmatch · 8v8 · 15 bots · Normal · 120 points · 15 min") | 819–1366 | 323–342 |
| SAVE THIS SETUP: cyan, corner cut 14, 900 italic 28 (0.02 em), the copy sign after it | 819–1088, text from 842, sign 1039–1063 | 362–417 |
| SAVED … and a line ("SAVED SETUPS": the picture says "in this preview") | 819–1517 | capitals 452–466 |
| "No presets yet.", quiet text | from 820 | 489–508 |

## Change Mode, desktop

Left column 53–944. Kicker (CUSTOM MATCH / SELECT MODE) and title as on Match Setup, the header says ← MATCH SETUP, the footer GAME MODES and
the keys ← → MODE, ENTER SETUP, ESC BACK.

| Part | Across | Down |
|---|---|---|
| Filters (700, 19): ALL MODES 13 on a slanted cyan tile, dark lettering | tile 50–197 | tile 239–283, capitals 255–269 |
| COMBAT, OBJECTIVES, ATTACK & DEFEND, CO-OP, ARCADE | 266–323, 397–488, 559–694, 767–813, 886–944 | capitals 255–269 |
| Four rows of tiles | wide 53–492, 505–944; narrow 53–267, 280–492, 505–719, 731–944 | 303–420, 433–550, 563–680, 692–809 |
| What stands there | row 1 two wide; row 2 one wide, two narrow; rows 3 and 4 four narrow | |
| A tile: sign 30 wide; name 900 italic (31 in row 1 and on Capture the Flag, 28 elsewhere); lock | sign 20 in, name 12 in, lock 13 from the right | sign 17 down, name's capitals end 17 above the lower edge |
| Card at the right, corner cut 25 | 981–1545 | 127–800; its picture fades into the panel at 550 |
| COMBAT / 63 MAPS (mono 600, 16); name (900 italic, 58); a sentence (Barlow 600, 24, two lines 31 apart) | from 1013 | capitals 523–535; 558–599; 621–673 |
| The cyan button MATCH SETUP → | 1013–1514 | 705–767 |

The pictures on the tiles are our own map pictures (`maps/cards`). The banner on the reference's Capture the Flag tile isn't one of our
assets and nothing new is painted: that tile takes a map picture too (listed below).

**Measured once more on the real page** (`design/modeBrowser.css`): title 72.1 (0.002 em), 0.8 in. Tiles from 53.75 and 302.9, rows 118.75
high, 12.5 between them across and 11.1 down, a line of `#313d4c` round each. Names 24, on the wide ones 29, 12.6 in; signs 31 in white. Over every
tile's picture (1.25 times as bright as the file, cut round 42 % of its height, Sandgate's 58 %) lies `#040f1e`: from the left 0.63 to
nothing at 65 %, downwards from nothing at 12 % to all of it at the lower edge. A lock has a dark corner, 33.5 × 29. **The tile lit:** a cyan
line of 3; its corner 41.6 × 34 with the tick 15.9 × 8.6; sign and name 1.5 further in; the picture at 0.88 with half the shade from the left.
The card is `#1f2839`, its picture 419 high, whole down to 60 % of that and gone at its end; over it the group's word is 17.8, the maps 16.

### Deathmatch and Elimination (owner, 30 Dec 2026)

Two games, each played as a Free-for-All or in Teams: Deathmatch (`core.deathmatch`, `core.tdm`) and Elimination (`core.lastman`, `core.elim`). Only the lists say so (`design/modeFamilies.ts`): every mode keeps its id, rules, picture, stats and words in a match. The row of modes has each game once (`#setup-family-…`); how it is played stands at the end of the mode's own line (`#setup-form`, a line of its own on a phone held upright). A side the map can't play is off with the reason, a locked one says how it opens. A press on a game's name picks teams from a team mode, else the Free-for-All. A layout of the other kind stays in the game that is set up; other modes go to Deathmatch as before. Change Mode has all four tiles, the two of a game side by side.

### What Change Mode does

A page of Match Setup, not a screen of its own (`design/modeBrowser.ts`, a file loaded as the pointer or the focus comes to ALL MODES, which said CHANGE MODE until 27 December):

- **Looking is not taking.** A press, a tap or the arrow keys light a mode; the card says what it is. Back, Escape and a controller's B leave
  everything as it was, the focus on ALL MODES and the page where it was scrolled. MATCH SETUP, Enter or A on the lit mode, and on a phone
  the slim bar take it. It opens on the setup's own mode, which can always be kept.
- **All thirteen modes are always there**, as in the picture, also those the map picked can't play: the card says so, and which map the match
  moves to. (The pause menu's Host tab goes on by the older rule and leaves those out.)
- **The card says** how the mode is won, how many of the maps in the list play it, and what else counts: how a locked mode opens (then MATCH
  SETUP is off, and "Joining a match playing it works"); that the map picked doesn't play it, and which map the match moves to, with that
  map's own settings. The picked map's place in the list comes into view. Behind the "i": the mode's explanation in full, and the maps by
  name where they are twelve or fewer. No mode needs a host online or can't be hosted: only playlists and three or four on one screen can't.
- **The map a mode moves to:** the one on its tile, else the first that plays it, both only if they are open; else one still to unlock.
- **Keys:** ← → from mode to mode, round and round, ↑ ↓ by rows, Q and E through the groups. **Controller:** the ring goes over the header,
  the groups, the modes and the card, LB and RB through the groups, the right stick scrolls. A group without the mode lit lights its first.

| Mode | Group | Its picture | How it is won, on the card |
|---|---|---|---|
| Deathmatch | Combat | Neon Spire | Everyone for themselves. The most kills wins. |
| Team Deathmatch | Combat | Sandgate | Fight as a team. Every kill adds to your side’s score. (The picture's own words.) |
| Capture the Flag | Objectives | Qasr Medina (the picture has a painted banner) | Bring the enemy flag home while your own is there. The most captures wins. |
| King of the Hill | Objectives | Cinder Foundry | Hold the hill as it moves. Every second on it adds to your side’s score. |
| Fort Wars | Objectives | Fort Meadow | Build a fort, then play Capture the Flag over it. The most captures wins. |
| Elimination | Combat | Halcyon Station | Rounds with no respawns. The last team standing wins each. |
| Bomb | Attack & defend | Crossroads | Plant the bomb and guard it, or stop it. The side with more rounds wins. |
| Hostage Rescue | Attack & defend | Runway Nine | Lead the hostages out, or hold them. The side with more rounds wins. |
| Breakthrough | Attack & defend | Iron Coast | Take every sector before your reinforcements run out, or hold the line until they do. |
| Co-op | Co-op | Primeval Park | Your squad against the map’s enemies. Finish the mission to win. |
| Zombies | Co-op | Mercy Ward | Hold out with your squad against endless waves. It ends when nobody is left standing. |
| Roulette | Arcade | Crossroads | A new character every life. Every kill scores; the most points wins. |
| Disc Arena | Arcade | Sushi Belt Sumo | Knock rivals into the void with bouncing discs. The most knock-offs wins. |

**The groups:** Combat, where the kills decide and nothing on the map has to be taken; Objectives, where both sides are after the same thing
there; Attack & defend, where one side has something to do and the other keeps it from being done; Co-op, everyone on one side against the
game; Arcade, rules of their own (a new character every life, a disc for a weapon). A new mode needs a line in `MODES`
(`test/modeBrowser.test.ts` says so) and a map whose picture it wears.

## Match Setup, phone (390 wide, plain pixels)

Header 44 high: mark 14–46, divider 58, ← 73, HOME 95; portrait 283–315, name 322. Kicker 66–75 from 39; title capitals 88–112 from 12;
character card 273–378 × 65–112. Big picture 12–378 × 128–276. CHOOSE MAP 293–302. Cards 3 across, 119 × 58, 4 between, from 313, pitch 63.5.
Panel 12–378 from 516: tabs 516–561; mode row 23–367 × 571–618; label over stepper, two columns (23–191, 199–367), labels 636–647,
steppers 48 high from 655; TEAMS & PLAYERS 720; second pair 744 and 763; size chips 819–864, three across; Your team 875–920; Even teams
926–971; line 974; Offline, Host online 983–1028; Start Match 1036–1090. Footer from 1123.

On a real phone (844 high) the page scrolls as a whole; while Start Match is out of view a slim bar with it stands at the lower edge, as today.

Type there, in pixels (same fonts as on the desktop, fitted by likeness too; spacing in `menuDesign.css`): title 34.2, map name 28.2, 8V8
22.75, START MATCH 21.1, mode name 18.4, creator 15.5, stepper numbers 15.4, row labels 15.25, facts and HOME 15.2, BALAM 13.6, kicker 13.4,
CHOOSE MAP and TEAMS & PLAYERS 13.2, chips 12.95, tabs, SPECTATE and PLAYER 1 12.9, map cards' names 12.8. **Everything smaller in the
picture is 12 with us** (listed below). Start Match's cut corner is 14.5 × 13.5 there, the tab's cyan line 3, the mode row's cyan bar 4, the
chosen card's line 4 (its corner 22.6 × 16).

The picture shows three size chips, "16 max" and Per team at its limit: that is what that device may play, so ours says what the player's own
device holds.

## Match Setup since 1 January 2027: on the map's own picture

The owner's choice (1 Jan 2027): the page as their picture of St. Jasper's draws it (`docs/audits/gpt/menu-reference/St-Jaspers-Match-Setup.jpg`, 1440 × 900, and
`St-Jaspers-Match-Phone.jpg`, 390 × 844, on `wip/gpt-engine-audit`). It replaces the two columns of the sections above and below for this screen; the four tabs, the
list of maps, the windows and what each setting does are as those say. Code: `design/matchSetup.ts`, `matchSetup.css`, `backdrop.ts`.

| Part | What it is |
|---|---|
| The picture | The map picked, over the whole page (on a phone held upright its top 262 px), fading to navy at the left and the foot. A map with a painting (`content/map-backdrops.json`: St. Jasper's) shows that, one cut for the page and one for a phone; every other map its own picture (640 × 360), or its plan where it has none. |
| At the left | MATCH SETUP; Start match with who plays and how good the bots are; the mode, what wins, the mode before and after (`#setup-mode-prev`, `-next`; the name opens Change Mode); five rows (`#setup-row-size`, `-match`, `-bots`, `-rules`, `-presets`) that say what they are set to; Offline, Host online, Spectate. |
| At the lower right | What sort of map, its name (a long one set smaller, never cut in a window the game is made for), its star; what it is best with and the most this device plays, whose map it is; the fit's warning, About this map, Find map (`#setup-find`), only the picture (`#setup-expand`); the maps beside it in the list as it is filtered and sorted (`#setup-near`), four in view, three on a phone. |
| Over the page, one at a time | The setup's tabs (`#match-setup`), opened by a row; Team size goes to the teams. Find map (`#map-browse`): the lists, the search, the filter, every map. Start match stays in view beside them; on a phone held upright each is a page under the header. |

**Keys:** ← → the map before or after (past locked ones), Q E the mode, F Find map and, with that open, the filter, Esc shuts what is open, then leaves. **A controller:** the
ring starts on Start match and walks the page; A on a row opens it; X is F; LB RB step the mode (in Find map the lists); LT RT open the setup and step its tabs; B is Esc; Menu starts.

**The picture is asked for last.** The page is up first, on the map's small card picture, which the list has; the large one is decoded before it is shown, one that comes late
is dropped, at most three are kept, none after the page is left. The maps beside it ask for their small pictures as they come near the line. No fade and no flash on a change.

**Measured, 1 January 2027**, the page of before (`fa0699e840`) and this one (`e1fd070a34`) in turn on a quiet machine: both built, served as the hub serves them, Chromium drawing in software,
St. Jasper's picked, opened from Home; four runs of each on each size, the middle one.

| | Desktop, before | Desktop, now | Phone, before | Phone, now |
|---|---|---|---|---|
| First open: the setup can be used | 28 ms | 26 ms | 27 ms | 28 ms |
| First open: fetched | 506 KB, 62 files | 403 KB, 9 files | 546 KB, 69 files | 197 KB, 7 files |
| First open: the large picture is in | about 325 ms | about 290 ms | about 130 ms | about 115 ms |
| Opened again: the large picture is in (the small one stands there) | about 25 ms | about 175 ms | about 24 ms | about 57 ms |
| 16 maps gone through in 3 s: a picture of the page, the middle | 16.7 ms | 16.7 ms | 16.6 ms | 16.6 ms |
| The same: fetched | 770 KB | 841 KB | 770 KB | 825 KB |
| Most memory, all the browser's processes | 933–960 MB | 913–944 MB | 810–849 MB | 824–830 MB |

A 4 v 4 on Sandgate after the visits took 440–455 ms a picture with either: drawn in software it says only that neither is worse. No real computer or phone was measured.

## Match Setup since 27 December: four things one press away

The owner's choice (27 Dec 2026) from the mock-up in `2026-12-24-match-setup-hybrid/`, whose pictures are the drawing for them. Where this section and the approved pictures of 23 December
differ, this section holds; everything else on the page is as those draw it. Pictures of the real page: `match-setup-2026-12-27/`.

| What | On the page |
|---|---|
| 1. The player's lists and the search, over the maps | All, Favourites and Recent on CHOOSE MAP's line (`#map-list-all`, `#map-list-favs`, `#map-list-recent`), each with how many maps it would list now, after the filter and the search; then the search, an open field (`#map-search`); then the sign of the Filter window. Mine, Community, the collections, the order, and grid or list stay in that window. The sign is lit, and says how many, for what that window alone holds. While Story's sectors are listed none of the three is lit and there is no search; each of them leads back to the maps. |
| 2. The modes the map plays | A row under the mode's name (`#setup-modes`, `#setup-mode-…`), one press each, in Change Mode's order on every map. ALL MODES on the mode's own line (`#change-mode`; CHANGE MODE before) opens that page with all thirteen, what each is about and why one can't be played. One still to unlock has a padlock for its sign, says how it opens when it is pressed, and changes nothing. A map with a single mode has no row. A finger's tap picks a mode and shows no card about it, which would lie over the others (`data-tip-touch="none"`, `frontend/tooltip.ts`); the mouse, the keyboard and a controller get the card. |
| 3. Even teams | A box on the line of Your team (`#arcade-even`), under it at the right where the two don't fit side by side. On a phone held upright two chips on a line of their own, as drawn. |
| 4. What Start Match starts | Under 8V8 / SANDGATE who plays, how good the bots are, the score and the time: "You + 15 bots · Normal · First to 120 · 15 min"; as a spectator "You watch 16 bots"; a mission says its length. A phone held upright leaves the skill out. |

**Keys:** LB and RB step All, Favourites, Recent (before: the collections, which X, the Filter window, still has); the ring goes to the first map listed, or to the list's own button where it has none. Q and E step the modes in the row's
order. Coming into the row of modes from above or below, the ring stands on the mode picked.

| Part, desktop (units of 1600 × 900) | Across | Down |
|---|---|---|
| CHOOSE MAP; ALL, FAVOURITES, RECENT (700 at 17.6, 0.05 em; 5 between) | 55–166; 177–248, 253–397, 402–494 | 494–531 |
| The search (its sign from 516, its word from 541); the filter's sign | 505–715; 726–745 | 494–531; 503–521 |
| The modes: as wide as their words ask for, 7 between, over the whole width (up to six of them at most 150 each) | 819–1517 | 279–324 |
| Team score and Time limit; TEAMS & PLAYERS; Teams and Per team; the sizes | 819–1157, 1179–1517; 819–1517 | 344–391; 412–432; 446–493; 508–553 |
| Your team; Even teams' box and its word | 819–1362; 1382–1517 | 570–617; 581–606 |
| Start Match's second line (Barlow 600 at 16.5) | ends at 1452 | 743–759 |

| Part, phone (390 wide, plain pixels) | Across | Down |
|---|---|---|
| CHOOSE MAP; the filter's sign; how many | 12–84; 305–319; 335–378 | 291–304 |
| ALL, FAVOURITES, RECENT; the search | 12–56, 62–144, 150–210; 216–378 | 312–356 |
| The modes: with ten five a row, 5 between, each one's sign over its name | 23–367 | 676–726, 731–781 |
| Your team; Even teams | 23–367 | 1036–1081; 1087–1132 |
| Start Match's second line, without the skill | 183–356 | 1224–1238 |

**At other sizes:**

| Size | What changes |
|---|---|
| Under 1024 px wide and at least 560 high, and every phone held upright | The lists and the search have a line of their own under CHOOSE MAP, without numbers; how many are listed stands at the end of CHOOSE MAP's line, as drawn. |
| A phone on its side, a small and low window | The lists and the search stand in CHOOSE MAP's place. The modes are one line of names that scrolls sideways and fades at an end where there are more, so that the score and the time stay in view under it. |
| The panel narrow (a window under 1024 px, to a finger under 1280) | The modes in columns, each one's sign over its name; from seven on in two rows; up to six in threes under 340 px and from 680 to 759 px. |
| Two narrow columns, 680 to 1023 px | Start Match is higher: size and map beside its word, the rest on a line under both, over its whole width. |
| Nine and ten modes (nine maps today) | On the desktop their names alone, without signs, on one line. |

**Presses to a running match**, Start counted; each way begins on the page with Runway Nine and Team Deathmatch. The two last columns were counted by a script that pressed the real buttons of both
pages and looked at the end whether the right match had started; the first is the mock-up's count (`2026-12-24-match-setup-hybrid/README.md`, which says how it counts):

| | | Before the redesign | Until 27 December | Now |
|---|---|---|---|---|
| **Mouse** | another mode (Capture the Flag) | 2 | 4 | **2** |
|  | a favourite map | 3 | 5 | **3** |
|  | a map played lately | 3 | 5 | **3** |
|  | a saved setup | 3 | 3 | **3** |
| **Phone** | another mode (Capture the Flag) | 3 | 4 and a swipe | **2** |
|  | a favourite map | 3 | 5 | **3** |
|  | a map played lately | 3 | 5 | **3** |
|  | a saved setup | 4 | 3 and a swipe | **3 and a swipe** |
| **Controller** | another mode (Capture the Flag) | 6 | 7 | **7** |
|  | a favourite map | 9 | 13 | **3** |
|  | a map played lately | 12 | 16 | **5** |
|  | a saved setup | 6 | 6 | **6** |

## Change Mode, phone (390 wide, plain pixels)

| Part | Across | Down |
|---|---|---|
| Kicker; title | from 39; from 12 | capitals 70–79; 94–118 |
| Filters, three across in two rows, ALL MODES on its cyan tile | 13–377 | 45 high each, from 134 |
| Tiles, two across; Capture the Flag takes the whole width in the second row | 13–192, 198–377 | 66 high, pitch 72.5, from 233 |
| Card, corner cut 25; its picture fades out at 893 | 13–377 | 745–1090 |
| its mono line; name; sentence (two lines 21 apart) | from 27 | 898–910; capitals 927–948; 970–1003 |
| MATCH SETUP → | 27–363 | 1023–1074 |
| Footer | 0–390 | from 1108 |

Type there: title 35.3, filters 13, names on the tiles 16.3 (signs 17.7, the lit one's 20), the mono line 12, the card's name 29.5, its
sentence 16, MATCH SETUP 21.5. Tiles 66.3 high with 6 between, a line of `#434f60`; the lit one's cyan line 3, its corner 30 × 25, a lock's
25 × 21. On a real phone the page scrolls as a whole; while MATCH SETUP is out of view the slim bar has it, with the mode's name.

## Characters (the second landing)

The pictures: `characters.jpg` and `inspect.jpg` (one page: in the second the figure is turned a quarter), the two phone pictures, and at 266e854186 the
five paintings and six mock-ups in `portraits/`. The brief with GPT's answers: `2026-12-24-collection-brief.md`. The code: `design/collection.ts` (the page,
its keys and controller), `characterList.ts` (the portraits, what stands over and under them), `characterCard.ts` (who is shown), `stage.ts` (painting and
figure), `collection.css`; `frontEnd.ts` keeps who there is, the locks and what is yours. It is a chunk of its own, fetched half a second after the menu is up.

The frame, the list and what turns on the stage are the Armory's too since the third landing: `collectionFrame.ts`, `pickList.ts`, `turntable.ts`,
`startKit.ts` (what one starts with), `aboutSheet` in `characterCard.ts`.

### Where each of the old page's controls is now

| Before | Now |
|---|---|
| `.char-tile` (a click shows, Enter / A again or a double-click takes, hover only highlights), `.char-fav`, the Unknown place, a tile's lock | the same in the grid. A star shows on hover, on focus and while it is set; on a touch screen only while it is set, for there a tile is one thing to press and SET FAVOURITE does it |
| `.char-jump`, `.char-chip` (a chip a section), Q / E, LB / RB | `#char-eras` under the grid names the section in view and opens the list of them all (`#char-sections`, `#char-section-…`); Q / E, LB / RB as before, and round from the last to the first. The headings with their counts stand in the grid from the second section on |
| `#char-search`, `#char-favs-only` | two signs at the tabs' end, `#char-find` and `#char-favs-only`; the field opens on that line. `#char-count` says how many are listed |
| (the star of the one shown) | `#char-fav-shown`, SET FAVOURITE under the grid |
| `#char-info`: portrait, name, text, tags, `#char-stats`, the kit, how they play as a bot | `#char-info` in the stage's lower left: `#char-name` and the text; the rest is in the sheet behind the "i" (`#char-more` opens `#char-about`) |
| `#char-variants`, `#char-variant-…` | under the text |
| `#char-choose` ("Choose …", "Chosen", "Locked: …") | EQUIP …; locked, it says how they open and stays in reach of the focus; of the one you have, `#char-weapon`: what they start a match with, and the way to the Armory with it in hand |
| `#char-sheet-toggle` (a phone's sheet) | gone: the phone's page scrolls. `#char-choose-again` is EQUIP in the slim bar while the real one is out of view |
| `.char-spin` (drag and flick), `.spin-btn`, `,` and `.`; `#char-loadbar` | the same, on the stage; a controller's LT / RT turn the figure too |
| the menu's way to the Armory | the tab `#char-tab-armory` as well |

### Characters, desktop (units of 1600 × 900: left–right, top–bottom)

Header and footer as on Match Setup; in the header your own portrait (one of the five: their painted square). The keys named: ← → CHARACTER, `,` `.` TURN, ESC BACK.

| Part | Across | Down |
|---|---|---|
| Kicker COLLECTION with its bars; title | 55–198; from 57 | 128–142; capitals 166–216 |
| Tabs: CHARACTERS, dark on a slanted cyan tile; ARMORY | 50–196; 220–281 | 244–287; capitals 259–273 |
| The count, its right end | 713 | capitals 261–273 |
| Portraits, four across | 55–714, each 155.3 × 147.7, 12.8 between | from 308, 12.2 between |
| ALL ERAS; SET FAVOURITE (the picture's word is a letter shorter; mono 600, 15) | from 55; from 567 with its star to 713 | capitals 794–805 |
| The stage: the painting's box | 615–1600 | 87–837 |
| The ring; where the figure's feet stand in it | 1206–1525; 1365.6 | 682–732; 695 |
| DRAG TO ROTATE between the two turn signs | 1303–1428; 1247–1269, 1463–1486 | 767–788 |
| Who is shown: the plate, 31.5 high | from 782 | 486–517 |
| the name (900 italic, 52.8); the text (Barlow 600, 20.8, lines 26.6 apart) | from 783 | capitals 536–573; from 597 |
| the weapon's card (cyan line of 3 on its left), or EQUIP (900 italic, 25.4) | 782–1218; from 783 | 659–738; 656–707 |

The words have 300 units from the plate down; what needs more (a third line, variants) reaches further up over the painting, on a dark halo of its own.
Rio's beak comes down to there: with him they begin 54 lower, as drawn (`low` in `content/character-art.json`).

### Characters, phone (390 wide, plain pixels)

Kicker and title as on Match Setup's phone page, tabs 134–178. The stage from 187, 317 high, over the whole width: the ring's middle at 288 (74 %), its line at 448, the
turn signs at 473. Portraits three across, 116.7 × 101.5, 6.6 between; four rows show and the rest scrolls in its place (at the list's end the page goes on). ALL ERAS and
SET FAVOURITE 962–970. The plate 1003–1028, the name's capitals 1041–1065, the text from 1080 (lines 20.4 apart), EQUIP 1109–1160 or the card 1136–1200. What is smaller
than 12 px in the picture (tabs' and tiles' names, the count, the foot line, the plate, the card's words) is 12 with us, as everywhere on a touch screen.
While one types into the search, the stage and the slim bar make room, so that what is found stands over the keyboard; a portrait tapped, they are back.
**The list runs on under the window's edge and the slim bar.** What shows of it ends where the page's `scroll-padding-bottom` begins (64 px and the phone's own lower edge): it opens on
yours over that line, and whoever is tapped comes whole over it. The two taps of a double tap count only on one and the same portrait, for the list may have moved in between.

### How the live figure stands on a still painting

- **The game's one canvas moves into the stage** while the page is up and back over the window when it goes (`main.ts`, `placeCanvas`): one move and one resize each way, no lost
  context. The painting is the page's own picture under it, so nothing but the figure can move with a drag. (The other way tried, the page over a canvas that stays, drew the
  whole window for a figure on two thirds of it.)
- **The scene draws the figure alone** (`MenuScene.setShot('stage')`): see-through all round, no floor, empty hands, a still camera, lights of its own (measured: the
  mean brightness of the figure lies within 8 of 255 of the drawn one's for all five). The Armory's weapons stand in the same two lights, each at a strength of its own; Home and the shipped portraits keep theirs.
- **The page says where it stands.** `.c-stand` is the room of a standard body, feet to head; the scene bends its lens so that the figure stands in it, at any size of the stage.
- **Body sizes are the game's own** (owner, 26 Dec 2026): the largest (1.18) as tall as drawn, a standard one about 85 % of that, the smallest 78 % of a standard one, all with their
  feet on the ring. One place to change it: `stage.ts`, `stand()`.
- **The painting goes on behind the list** (owner, 27 Dec 2026, on the page as drawn: a sharp transition beside the list, very little scenery, the painting enlarged; newer
  than the picture, whose painting ends at the list). In every window but a phone's it is drawn 1600 units wide, as on Home, 82 % of its own pixels at 1366 and at
  1920 px (before: 77 to 132 %), and fades out slowly into the dark behind the list, on the right behind the figure, and at the foot. One rule for everyone, from where the face lies in the painting (`STAGE`
  in `tools/content/character-art.mjs`): the face between the list and the figure, never under the list, never behind the figure, the head clear of the header. Where the face lies far right
  the painting ends behind the figure; Starfarer's alone is larger (98 %), or its helmet would meet the figure. A soft shade lies under the search and the count, a halo round the sections' counts
  and SET FAVOURITE, to be read over a bright sky. Phones, upright and on their side, keep the crops in the manifest.
- **The painting is there first**, or after 0.6 s the figure stands on the navy. The list's portraits out of view are fetched after it, or it would wait behind 180 of them.
- **A figure whose files don't come is said** over the ring, once the loader has given up on them (about 20 s without a line; its bar goes then): "The 3D figure did not load. Check your connection." and TRY AGAIN. Nobody else stands
  there meanwhile, and the menu asks again by itself after 10, 30 and 60 s. A tile whose picture failed asks again by itself too, after 1.5, 5, 10, 30 and 60 s (the Armory's as well).
  Two paintings come at least 0.4 s apart, so that going through many fast is no flicker.
- **Behind the other 190 looks** stands a dim close-up of the same model, drawn once by the portrait renderer when one has stayed with a look for 0.35 s, and never kept: one at a time.
  Navy until it is there, and for good where there is little memory (an iPhone, 2 GB or less).
- **Nothing is drawn that nobody sees:** under Match Setup and Change Mode, and while a phone's page shows another part than the stage, the scene rests (`MenuScene.cover`).

### Characters at the sizes the pictures don't show

| Size | What changes |
|---|---|
| 1800 px wide or more, 16 : 9 or wider, 700 px high or more (1920 × 1080, 2560 × 1080, …) | **Ten across** (the owner's own wish of 30 Nov 2026). The list grows over the stage's left side to 62 % of the window. The painting's unit is a 985th of 44 % of the window there, so that every painted face is clear of the list and of the figure, which keeps its size. Who is shown stands under the list in two columns, the words and what there is to do. |
| 680 to 1023 px wide and at least 760 high (an upright tablet, a narrow window), or wider and higher than wide (the largest tablet upright, a monitor on its side) | Three across beside a stage two thirds of the window wide, the painting's unit a 985th of 55 % of the window; who is shown stands under the stage, a long name on two lines. |
| 680 px wide or more and under 560 high (a phone on its side), or under 1024 × 760 | No title and no footer; the list at the left scrolls by itself, the stage has the whole height. On a phone on its side the painting is 58 % of the window wide and ends at the list. The words lie in the stage's lower left, variants for a finger in one row that slides (faded at an end where more follow), the plate without its first word. The turn signs stand under the ring, or right of the words where those reach that far; under 920 px without their label. |
| Under 680 px wide | The phone's page, down to 320. Under 350 px the tabs and the two signs stand closer; where the count still has no room, its word goes ("195"). Under 320 px (tried at 300 and 277) the turn signs keep inside the window instead of under the ring's middle, and the weapon's picture is smaller. |
| A window taller than 16 : 9 | The list gets the height; the stage stays at the top and its dusk goes on down to the footer. |
| Another size while the page is up (F11, a turned phone) | Other rows, the same place in the list: the one shown stays where they were in it if they were in view, else the first portrait that was. |
| Under 1024 px wide, with a mouse | Letters 11 px or more, but in the header and the footer. From 1024 on they are as drawn. |
| A touch screen | Everything to press at least 44 px high (the two turn signs are drawn 40 across and take 44), lettering 12 px or more. Beside the list a drag turns the figure and the page doesn't scroll with it; on the phone's page a finger across turns, up or down scrolls. |

**A painting for another look:** its hand-off as a pack, its file's sha256 and crops in `content/character-art.json`, then `node tools/content/character-art.mjs <folder with the paintings>`
(its head says where they are; a look whose painting isn't in the folder keeps its pictures) and the content build. The figure, the words and the ten-across list follow by
themselves; the tests ask for each file, its size and its look, and that the list ends left of where its face begins (`from` in the manifest; `charSelectGrid.test.ts`).
A look with `held` in the manifest waits: it says why, and its character is shown as one without a painting.

**Ziggy's eleven (27 Dec 2026)** came that way: Pilot Ziggy, the family's one tile in the list, and ten variants with a painting each. A variant's painting and figure
are fetched ahead when the pointer or the focus rests on its name, as with the tiles, so that going from one to the next shows it at once.

## The Armory (the third landing)

The picture: `armory.jpg`; no picture shows its Gunsmith, a phone, a loading or a locked weapon. The brief with every measure and choice:
`2026-12-26-armory-story-brief.md`. The code: `design/armoryPage.ts` (the page, its Gunsmith, its keys), `weaponStage.ts` (ring, plinth, the bar and what
is said when a model doesn't come), `weaponCard.ts` (what is said of a weapon), `armoryPage.css` (only what is otherwise than Characters), `frontend/weaponModels.ts`
(the weapon's own model, never another); `frontEnd.ts` keeps the locks, whose look you have and the way into the range. What it can do: docs/ARSENAL.md.

### Where each of the old page's controls is now

| Before | Now |
|---|---|
| `.char-tile[data-weapon]` (a click shows; Enter / A again or a double-click tries it), its star, its lock | the same; a held key does nothing more, and arrows only move the focus |
| The strip of categories, Q / E, LB / RB | `#armory-where` under the list names the category in view and opens the list of them (`#armory-sections`, `#armory-section-…`); the keys as before |
| `#armory-search`, `#armory-favs-only` | two signs at the tabs' end, `#armory-find` and `#armory-favs-only`. It finds by the weapon's name; before, by its lock's words too |
| Panel: name, role, description, range note, tags, stat bars; `#armory-optic`, `#armory-attach-…` | the plate (EQUIPPED, PREVIEW or LOCKED, and the category), `#armory-name`, a line of text; the rest in the sheet behind the "i" (`#armory-more` opens `#armory-about`), at every size |
| `#armory-try`, `#armory-gunsmith`, `#armory-sound`, `#armory-test-loadout` | under the text; locked, the first says how it opens and stays in reach of the focus |
| The Gunsmith | a mode of the page: slots and choices in the list's place, the weapon larger, its stats beside its name. Esc, Backspace, B go back one step |
| A phone's sheet and its toggle | gone: the phone's page scrolls, `#armory-try-again` in the slim bar while the button is out of view |
| Back, always to Home | names where one came from, and goes there, as on Characters |

### The Armory, desktop (units of 1600 × 900: left–right, top–bottom)

Header, tabs, list and stage box are Characters'.

| Part | Across | Down |
|---|---|---|
| Weapons, two across, three rows in view | 55–379, 391–715 | from 307, each 148, 12 between |
| The weapon on its tile, from the side, against the upper edge | 282 wide | |
| The ring, radius 211 outside, 187 inside | centre 1154 | centre 302 |
| The weapon, its longest side 373, its head to the left, turned 7° | centre 1155 | centre 295 |
| The plinth, 376 × 55, a second line 6 lower | centre 1154 | centre 469 |
| The turn signs in boxes of 72 × 67, DRAG TO ROTATE between them | 1003–1305 | 493–561 |
| The plate; the name; one line of text | from 794 | 597–613; 628–666; 684–703 |
| TRY IT IN THE RANGE; Gunsmith, Fire sound, Try my loadout | from 794 | in the empty room under the text, not drawn |

**The weapon stands there as the figure does:** the game's one canvas in the page's stage, the scene seen through, its longest side 0.95 m whatever it is, the stage's own two strengths
of light. Its tile's picture stands in its place until the model is there, a bar on the plinth after 0.15 s; where it can't be had, the picture stays with a sentence and TRY AGAIN. It comes with what is fitted on it (at most 4 s are waited for that); a part that can't be had is said the same way, and TRY AGAIN asks for the part alone.

**The tiles' pictures** (`public/weapon-pictures/`, 384 × 168, 90 of them, about 7 kB each; `tools/content/capture-weapon-icons.mjs --large`): the kill feed's are a third as large and were
drawn dark. The same renderer and the same two lights, but the light comes from the camera's side; each fitted to its weapon's outline, 96 % of the width or 84 % of the height, so
nothing is cut off; no filter on the page. A shield, far broader than long, is shown from its front, on the stage too. The list says how large each weapon is in its picture, so that the still
picture on the stage is as large as the model that follows it. The Arc Caster is whole and so smaller than drawn (the picture cuts its top off).

### The Armory at the sizes the pictures don't show

| Size | What changes |
|---|---|
| 1800 px wide or more, 16 : 9 or wider, 700 px high or more | Five weapons across; the stage stands in the middle of what the list leaves. |
| 680 to 1023 px wide and at least 760 high, or higher than wide | The stage in the right half, the words under it; in the Gunsmith the stats under those, slots two across, choices one. |
| A phone on its side, a small and low window | The weapon between its two turn signs, the words under it, no title and no footer. |
| Under 680 px wide | The phone's page: stage, five rows of weapons, the words, the buttons. While one searches, the stage makes room. In the Gunsmith the stage is two thirds as high, its turn signs in its lower corners, and stays at the window's upper edge while the places and what goes there scroll under it: what one changes is always in view. A place pressed, up to six of what goes there come into view, as far as the place itself stays there; the one that is on always (so at every size: the panel holds eight places and lists as long as one likes). |

`E2E_ONLY=armorypage` opens the page and its Gunsmith at eighteen sizes, and at each looks whether every button, number and select stands in the window, whole and uncovered.

## Story (the fourth landing)

Its first look, a way with a station for each mission and a list of the sectors behind it, is in `story.jpg`, `story-mobile.jpg` and the brief `2026-12-26-armory-story-brief.md`. Since 28 Dec 2026 every
sector is a row of mission cards on one page: nothing is a second page away. The code: `design/atlas.ts` (the page: title, briefing, keys and controller), `atlasRows.ts` (the rows), `atlasLog.ts` (the Recovery
log), `atlasData.ts` (what is said, worked out from the campaign and the player's progress; nothing is drawn there), `atlasSigns.ts` (the emblems), `atlas.css`; `frontend/storyScreen.ts` is the chunk's entry. A
mission's mode and size: `campaign/storyMatch.ts`, one sum for the page and the start.

**A sealed mission is its number and no more**: no name, no picture, no character, in no tooltip, label, id or address. `atlasData.ts` doesn't hand them out. The same goes for a boss and what repairing a sector
unlocks until its last mission is open, and for a convergence not found.

**Each unlock stands on its mission's own card**, dim until it is won (owner, 29 Dec 2026: rewards on the cards, one shared row for a convergence found). Of three and more, one face and how many besides; the briefing names them all.

### Where each of the old page's controls is now

| Before | Now |
|---|---|
| The rows of sectors (`#story-sector-<id>`) | the same ids, a row each: emblem, period, name, n / N repaired; at the pointer what it is, the local allies, and who waits at its end once the last mission is open |
| `.story-tile.unknown` | `.t-unknown` at the row's end, in every row that has a convergence to find or none, so nothing gives a pair away |
| `#story-conv-<id>` | the same id: a found convergence has a row of its own over the later of its two sectors, joined to its neighbours by a line at the left |
| A sector's page (`#story-detail-<id>`) with a card for each mission | the row's cards (`#story-mission-<sector>-<n>`, a sealed one's id doesn't name its map), the chosen one's words in the briefing |
| `#story-launch-<map>`, Launch or Replay on every card | one, the chosen mission's: START MISSION or REPLAY MISSION; on a phone `#story-again` in the slim bar while the briefing's is out of view |
| "Locked" | "0n SEALED"; "Win mission n first." at the pointer, the focus and the finger, and read out |
| The campaign's own size, with waves | the size it is played at on this device; no waves, as nothing plays them |
| (not there) | the hour the match begins at in a word, DAWN, DAY, SUNSET, DUSK or NIGHT, a sun or a moon (`MapMeta.hour` in the maps' index); nothing for a map among the stars |
| (only in the match) | DIFFICULTY (`#story-skill-easy`, `-normal`, `-hard`): Easy in a new player's first three matches, with the line that says so, then Normal, until one picks; a pick holds for the visit |
| `#story-back`, "All sectors" | gone: all sectors are in view |
| (not there) | RECOVERY LOG (`#story-log`): missions won, sectors repaired, characters unlocked, from the save, to read |
| The expedition's line that one picks a crew | gone until it is true |

The arrows and the d-pad walk the cards of all rows, over the sealed ones; a mission reached is the chosen one. Enter and A on the chosen card start it, a click on it does not. Q / E and LB / RB: the next sector,
at its mission next to win. 1 2 3 and LT / RT: the difficulty. Esc and B: Home. An Enter still held from the page before does nothing. Back from a match the next mission's START MISSION is in focus, its card in
view; with all of a sector won, the row's first card.

### The page, desktop (units of 1600 × 900: left–right, top–bottom)

| Part | Across | Down |
|---|---|---|
| The chosen mission's own map, edge to edge, dark | 0–1600 | 86–835 |
| Kicker, title; RECOVERY LOG at the right end | 58–1050 | 110–200 |
| The rows, as high as the room they share, never under 124; more than fit scroll | 58–1052 | 208–793 |
| In a row: its line; the cards, three across, a fourth in a second line, a single one over all three; its end | 186; the rest; 150 (190 with the unlocks there) | |
| The briefing, 464 × 643 | 1083–1547 | 150–794 |
| In it: DISPATCH and the mission's number, BOSS MAP on a sector's last, the sun's sign; name; mode / size / hour; OBJECTIVE; DIFFICULTY; what a win unlocks; START MISSION | 1119–1512 | 200–760 |

A mission chosen changes the briefing, the cards and the map behind; the page stays, and so does what is in focus. A win that unlocks three characters or more names them all in the briefing: their names in 18.5
instead of 27, and the objective takes the room of the lines it has (START MISSION was cut at its foot under four names before).

### The pictures behind the missions

Every map of the campaign has a picture of 1280 × 720 for this page alone, `packages/client/public/maps/story/<id>.webp`: sharp enough for a whole window, and of a dark map as a longer exposure takes it. The page
loads it when its mission is the chosen one, never ahead and never a sealed one's; where it can't be had, the card's stands in. After a map of the campaign has changed, one command a map takes all of its pictures
anew, the card's and this one, in one view, from a build with the changed map in it:

```
pnpm build
pnpm --filter @tiletrigger/client exec vite preview --port 4799      # (leave it running)
SHOT_CHOOSE=1 node tools/content/capture-map-shots.mjs http://localhost:4799 jungle_steps
node tools/content/capture-map-shots.mjs http://localhost:4799 vinefall_sanctum
node tools/content/capture-map-shots.mjs http://localhost:4799 step_temple
```

Any other map the same way, by its id. It writes over the files of before (`<id>` alone names them, no version), and they land with the map's change. `SHOT_OUT=<dir>` puts them elsewhere, to look at first. The view is
the map's own card shot where it has one (MapMaker → Map properties → Card shot), else the best of the three the tool draws; `SHOT_CHOOSE=1` has it draw them for a map with a card shot too (before `jungle_steps`' hangs
a curtain of vines). `SHOT_CANDIDATES=<dir>` shows all three, `SHOT_PICK=<n>` keeps one by its number. These were taken so, their best ones being two roofs and a room: `SHOT_PICK=2` for `express_lobby` and
`glasswork_office` (the street), `SHOT_PICK=1` for `halcyon_station` (the station among the stars).
`pnpm content:check` fails while a map of the campaign has none.

### Story at the sizes the pictures don't show

| Size | What changes |
|---|---|
| 680 to 1023 px wide and at least 760 high, or higher than wide | The rows over the whole width, the briefing along the foot: what the mission is at its left, what one does at its right. |
| A phone on its side, a small and low window | The rows scroll at the left, a sector's line over its cards; the briefing a column at the right, 44 % of the width and at most 400 px, that scrolls by itself with START MISSION always at its lower edge. OBJECTIVE and DIFFICULTY are read out only. |
| Under 680 px wide | One column: the rows, three cards side by side, the briefing under them. The slim bar names the mission and its bots (`#story-brief`, a press brings the briefing) and starts. A card's face stands in a line of its own between state and name, so it never lies over a letter. No letter under 12 px. |

## Home (the fifth landing)

The pictures: `home.jpg`, `home-mobile.jpg`. The code: `design/home.ts` (the page: the painting, the list, Quick Match's choices, the match one press away, keys and controller), `home.css`,
`wordmark.ts` (the name's lettering as two drawn shapes, 1.6 kB; no font of its own for it). What an entry does, which maps there are and how a match starts is `frontEnd.ts` (`homeEntries`, `home`,
`directMatch`, `quickChoices`, `homeNote`).

### Where each of the old page's controls is now

| Before | Now |
|---|---|
| Play (`#nav-go`) and its picker, a window over the page | QUICK MATCH, the same id; its choices stand in the list's place, the same ids: Play again first, the three modes with their map and size, Pick map and rules, Tutorial, Practice range. Quick Match pressed again, Esc and B put them away |
| Custom match, Split screen, Online, Story, MapMaker | the entries, the same ids; Split Screen only where it can be played |
| Characters and Armory, two entries | COLLECTION (`#nav-characters`); the Armory is its other tab (`#char-tab-armory`) |
| The three headings Play, Make, Collect; a line under each way to play | gone: the ways to play have a line under them, the rest cyan signs. What an entry leads to is its tooltip |
| The featured map's card with Play, Rules… and Edit a copy | the match one press away, a button as a whole: what you played last (PLAY AGAIN, only where it can be played again as it was), else the featured map (FEATURED MAP). It says what it starts: mode, map, size, and whether the bots are easy, usual or hard. Rules are Custom Match's; Edit a copy is in the map's own window there. A long name is set smaller, on its one line |
| Your character in 3D | a painting: of the one you play as where they have one, else Balam's. The scene behind it rests |
| Profile's card with the account's state; Sign in, orange, under it | the player at the upper right, as on every page of the design; their level, or in amber what the account still wants ("Pick a username"). Sign in beside it while signed out. Both read out as before |
| Options, a cog | the same, left of the player |
| The line of the first launch and the tutorial's offer, under the menu | over the painting's foot, where its name stands otherwise |
| The news along the lower edge, the version under the motto, Privacy | the footer: PLAYING LOCALLY or SIGNED IN, the version, News (a window), Privacy |
| P: Profile | P and X: Collection, as drawn; the profile by its card and Y |

↑ ↓ walk the list and go round at its ends; Q / E and LB / RB go from the ways to play to the rest and back; the d-pad goes to the sides too. Enter and A press what is in focus; an Enter still held
from the page before does nothing. O and the controller's Menu open Options.

Where the painting doesn't come, Home stands on Balam's, with their name, and asks for the other again each time it opens; where that doesn't come either, the ground is navy and nobody is named.

### Home, desktop (units of 1600 × 900: left–right, top–bottom)

| Part | Across | Down |
|---|---|---|
| The painting, whole width, under the header too; dark at the left (gone by about 520), along the foot, a little along the top | 0–1600 | 0–836 |
| The mark (no way back, no line under the header) | 52–105 | 17–69 |
| The player | 1401–1548 | 17–69 |
| TILE (silver), TRIGGER (amber to orange) | 73–208; 220–475 | 136–186 |
| MAKE. PLAY. DIE. REPEAT. (mono, amber) | 72–450 | 211–225 |
| QUICK MATCH, cyan, its right side slanted by 13: sign, name (900 italic), line (600), arrows | 69–425 | 258–348 |
| CUSTOM MATCH, SPLIT SCREEN, ONLINE: sign of 25, name (700, spaced), a line under each | 86–111; from 131; line 69–488 | middles 392, 456, 517; lines 423, 485, 548 |
| STORY, COLLECTION, MAPMAKER: cyan signs, no lines | the same | middles 595, 655, 714 |
| FEATURED (mono, amber) and the painting's name (900 italic), a cyan line of 4 at their left | 730; from 748 | 737–795 |
| The match one press away: a cyan line of 2, the map's picture, its tag, the map's name; from 716 on navy what it starts, size and opponents, the play sign; the lower right corner cut by 13 | 1176–1546 | 562–793 |
| The footer's line | | 836 |

### Home, phone (390 wide, plain pixels)

The painting from 62 to 347, its figure at the right; FEATURED and the name on a dark plate 15–145 × 80–125; the name 18–248 × 200–229, the motto under it from 243; QUICK MATCH 15–375 × 273–335, slanted by 14;
entries 44 apart, their middles 367, 411, 455 with lines under them, then 508, 552, 596; the match 15–375 × 628–769; the footer from 786, PLAYING LOCALLY, with the version, News and Privacy, which the picture leaves out.

### Home at the sizes the pictures don't show

| Size | What changes |
|---|---|
| A phone on its side, a small and low window | The list in two columns under Quick Match, the match at the lower right, the painting's name between them. Nothing scrolls from 740 × 360 up. While Quick Match's choices are open they take the name's and the note's place too. |
| 680 to 939 px wide | The painting's name over the match, on the phone's dark ground; what is said once stands there too, until from 760 px of height there is room for it under the list. |
| 680 to 1023 px wide and at least 760 high, or higher than wide | The list, the match and the note larger (their unit is a 1000th of the width; header and footer as on every page), the painting's figure in the middle, its name over the match. |
| Under 680 px wide | The phone's page. Under 480 px high (a small phone on its side) the painting is a strip without its name, so that the first entries stand in view. |

## Sizes the pictures don't show

The six screens at fourteen sizes: nothing cut off, nothing over anything else, nothing out of reach, no letter under 12 px and nothing to
press under 40 px on a touch screen.

| Size | What changes |
|---|---|
| A touch screen wider than 680 px (`html.touch`; tried at 1024 × 768) | Two floors, `--d-min: 12px` for letters and `--d-hit: 44px` for the height of tabs, chips, steppers, the mode row, filters and buttons; chips and filters at least 44 wide, a stepper 132 (44, the number, 44). The mark, ← HOME and the player are 44 px high to the finger. The key caps in the footer go. The extra height of 4 : 3 pays for it: every tab still fits without scrolling. |
| Two settings side by side in a panel up to 560 px wide inside: every phone on its side, a tablet up to about 1280 px wide, two narrow columns (not a mouse's window from 900 px on: its steppers are narrower) | A stepper stands under its label, full width. The longest pair, Breakthrough's Reinforcements and Sector time, needs 504 to 554 px beside a finger's − and +. It goes by the panel's own width (a container query), as a notch takes from it. |
| Two narrow columns, 680 to 899 px (an upright tablet, a narrow window; tried at 768 × 1024 and 700 × 900) | The six sizes in two rows of three; title 34 px (4.5 % of the width under 756 px) beside the phone's small character card; facts and creator 12.2 px; map names 12.2 px; Change Mode shows three tiles a row, all alike, names 15 px, the filters without their slant's room between them. |
| A window 900 to 967 px wide | The picture's page at its smallest unit. The title follows the width (4.83 % of it), so that it keeps clear of the character card. |
| Under 560 px high and at least 560 wide: a team's colour, open | The wheel (104 px), beside it the steppers two a row with their names in them, then the quick colours in two rows, then Done and the warning: 207 px in all, the height the panel's middle has at 844 × 390. |
| Low and wide, under 560 px high (a phone on its side; tried at 844 × 390) | The phone's sizes in two columns (46 : 54), 14 px from the sides or the notch's own distance. The left column scrolls as a whole, the panel's middle by itself. No footer. **The foot is one line:** Offline, Host online, Spectate, Start Match (which leaves out "8V8 / SANDGATE": both stand on the picture beside it), so the middle keeps 209 px, four rows. What the foot has to say (how friends join, why a map can't start) stands over that line. **It goes by its own width** (a container query: a notch takes from it, a window's width doesn't say so): under 384 px the parts stand closer and START MATCH is 18 px instead of 19; under 350 px (a window of 680 to 732 px) HOST ONLINE has two lines; were there still no room, START MATCH would get a line to itself. A picture under 330 px wide has its facts and creator in 13 px, so that both stay clear of each other. Change Mode: three tiles a row, the tiles scroll, the card stays; the longest words scroll inside it and fade out at the lower edge while there are more. |
| The app on an iPhone's or iPad's Home Screen (`env(safe-area-inset-top)` and `-bottom`; tried at 390 × 844, 430 × 932, 375 × 667 and an iPad both ways) | The window reaches under the clock and the home bar. A page begins under the clock, its header's colour behind it, and scrolls no further up; its footer goes on under the home bar; the windows over it stand between the two. In a browser both are 0 and nothing changes. |
| A window taller than 16 : 9 | Change Mode's card keeps the height it has in the picture; where its words need more (the "i" open), it grows. |
| 667 × 375 (a small phone on its side) | Under 680 px wide, so the compact layout: one column that scrolls. |
| 320 px wide | As the phone; facts and creator 12.4 px so both stay on one line; map names' spacing 0.02 em. |
| Under 320 px (a phone set to show everything larger; tried at 300 × 650 and 277 × 616) | What has no room side by side stands one above the other: the two steppers (19 px between them, so that a finger finds the name of the second), the facts and the creator. The character's card shows its words alone, the mode's name is 16 px. Under 300 px "8V8 / SANDGATE" on Start Match ends in dots. |
| 1920 × 1080, 2560 × 1080, 3840 × 2160 | The same page larger, at most 2560 px wide (1.6 px a unit), in the middle. |

`CHROMIUM=… node tools/dev/menuSizes.mjs <url> <out folder>` opens every screen (or those after `--screens`) at the fourteen sizes, makes a
picture of each and lists what it finds: a label out of the window, cut off, past the edge of its button or over another one, a control covered
or out of reach, too small to read or to press, and whether Start Match is in view. `--sizes` also takes any other size (`900x700`; `820x1180t` is a touch screen), `--press`
what to press first (`'#arcade-host'`: the foot with a line in it), `--map` another map than the picture's (`st_johns` has the longest name), `--seats 2` that many
players at the screen (split screen).
**The real page, 23 Dec 2026:** the four tabs of Match Setup at the eleven sizes (22:10 UTC) and at sixteen more between them, among them 360 × 800,
1366 × 768, 1440 × 900 and an iPad both ways (21:24 and 21:33 UTC): 0 to look at. Change Mode at the same twenty-seven (24 Dec, 00:16 UTC): 0.
The four tabs of the finished build at the eleven sizes (24 Dec, 02:44 UTC): 0.
**What those runs couldn't see** (found by lane A's lead in a picture, 24 Dec): on windows of 680 to 750 px by 360, START MATCH ran 8 to 40 px
past its button, dark letters on the dark panel; no overflow cut it, so nothing counted it. Since then the tool counts a label past the edge of
its button or of a box drawn in a cut shape, and 740 × 360 is one of its sizes. From source, 24 Dec, 05:07 UTC: the five screens at 667, 668, 680,
700, 720, 740, 760 and 780 × 360: 50 to look at before the repair, 0 after; the foot at 24 sizes (five iPhones with their notch among them),
offline, hosted and with a refusal of two lines: START MATCH whole with 11 px or more to its button's edge, all in one line. The same eye on
the windows over the page at twenty sizes: the map's sheet right; Filter cut two modes' names at 680 × 360 (its tiles are 160 px there now);
in Your bots the first of twelve lines stood behind the list's heading when one went up to it (it stops under it now). The twelve sizes and
720 × 360 with that eye (05:37 UTC): 50 of 65 clean, the other fifteen one and the same: on the three largest windows the player's name ended 1
to 2 px past its button, which was the empty spacing after its last letter; the tool leaves that out since (05:42 UTC: those three, 740 × 360 and
720 × 360, five screens each: 0 to look at).
**What each mode sets differs** (24 Dec): two settings side by side ran over each other where a finger's steppers are 132 px wide (found by the
lead in a picture; mended 05:59 UTC, the table's row above). After that twelve modes at four sizes (844 × 390, 932 × 430 and 1024 × 768 to a
finger, 1024 × 576; 06:00 UTC) and four of them at six more (390 × 844, 1180 × 820, 1280 × 800 and 1366 × 1024 to a finger, 1050 × 500,
1280 × 540; 06:03 UTC), all 72 pictures looked at: right but for one thing on the touch sizes: a setting's name, which says more when pressed,
was 35 to 38 px high to a finger, for the room it shares with what stands right above it. 17 px between the rows, and both have their 40 (06:20
UTC: five touch sizes with five modes and the other four screens at two sizes, 33 pages: right). Left on purpose: on the tablet, with the map
list scrolled, the search and filter signs' 44 px reach over a row that is cut there anyway; the signs win.

**Names longer than the sample's** (a map's, an author's, a player's, a mode's in another language) end in "…" inside their own box and are
read out whole (tooltip, `aria-label`, the sheet behind the "i"); they never push a neighbour. The creator's line has at most 40 % of the
picture's width, the map's name 72 %. Tried with names of 30 letters at five sizes: the team size, the facts, CHANGE MODE and START MATCH
beside them stay whole.

## Comparing

```
pnpm build && pnpm --filter client exec vite preview --port 5399 --strictPort --host 127.0.0.1
CHROMIUM=… node tools/dev/menuCompare.mjs http://127.0.0.1:5399 <out folder> --screens match-setup,bots,rules,presets,modes,characters,inspect,juno,rio,t-350,quartzanox,armory,story,home
```

It opens each screen with the reference's own choice at both sizes and writes the two pictures, one beside the other, one over the other at
half strength, and a report: how far every label, edge and ink colour stands from the reference. On 23 Dec 2026, before any work, 0 of 82
labels of today's Match Setup stood right. An edge is measured by the brightness across it, averaged along its middle and slid over the
reference's until the two look alike, to a tenth of a pixel; within 0.75 px counts as right (the reference's own lie between two pixels).

**Done means:** every label the reference and ours share within 1.25 px at 1024 × 576 and on the phone, or the difference explained in the
table below; the pictures looked at by the one who built it and by lane A's lead; and besides the pictures 320 px and 1024 × 768 touch, a
phone on its side, keyboard, controller, reduced motion, larger text, a long map name and a long author's name, a locked map, a community
map, Sandgate → Iron Coast → Sandgate.

(The sizes were tried first on a small page outside the game, written from this sheet alone: 357 of its 387 labels stood right on 23 Dec 2026,
05:29 UTC. Its style sheets became the client's own and it is gone.)

## What still differs, and why

By choice:

- **Rules:** the picture's foot stands 3 units (2 px at 1024) lower than on the other three tabs. Ours stays where it is on all four.
- **Capture the Flag's tile** shows one of our maps, not the painted banner.
- **Small lettering on phones:** 12 px is the least on a touch screen (docs/MOBILE_AUDIT.md; the browser test `smallText` holds it). In the
  phone picture CHARACTER and LEVEL 04 are 10 to 10.4 px high, SELECTED MAP, 16 SLOTS, 8V8 / SANDGATE, CHANGE MODE and the footer 11.3 to
  11.8. Ours are 12 with a little less space between the letters, so that the words are as wide as in the picture (CHARACTER alone is 4 to 5
  px wider); their left (or right) ends stay where the picture has them. The steppers' signs keep 40 × 40 px to press, more than they look.
- **Words of the sample:** "9 IN PREVIEW" and "SAVED IN THIS PREVIEW" become our real count and "SAVED SETUPS"; "Team assignments shown as an
  example." goes; numbers, names and unlocks are the game's own.

**The finished build, 24 Dec 2026, 02:43 UTC** (labels within 1.25 px of the picture, edges within 0.75; on
Match Setup the labels that count as right are 0.13 px off on average, the furthest 0.5 on the desktop and 0.6 on the phone; its two
pictures once more at 03:47 UTC, on the last build with main merged in: the same):

| Screen | Labels | Edges | The rest |
|---|---|---|---|
| Match Setup, desktop | 69 of 70 | 157 of 160 | our count of maps; the right side of two map cards, 1.2 px (half covered in the picture) |
| Bots & AI | 62 of 69 | 132 of 152 | what stands below the picture's rows (Bot types) |
| Rules | 66 of 74 | 166 of 180 | the foot, by choice (seven labels, above); our count of maps |
| Presets | 54 of 63 | 93 of 96 | what stands below (Party presets); "SAVED SETUPS" for the picture's longer words |
| Match Setup, phone | 58 of 63 | 133 of 139 | CHARACTER at 12 px; our count of maps; MORE under the setup and the footer below it; the second row of cards, 1.2 px (the picture's three rows aren't evenly spaced) |
| Change Mode, desktop | 39 of 39 | 81 of 87 | the right side of five tiles, 0.8 to 1.1 px, read over bright pictures (their left sides and the next tiles stand right); no line where the painted banner has one |
| Change Mode, phone | 33 of 33 | 72 of 72 | nothing |

On Match Setup as it stands (desktop):

- **CHOOSE MAP's line** has the player's lists, the search and the filter's sign: every map of the game is listed under it, not nine (*Match Setup since 27 December*, above).
- **While the map just picked is on its way** its picture, name and creator stand there at once and "Loading …" in the setup's place, nothing of
  the last map; Start Match can be pressed. The setup comes back where it was scrolled, and on a phone the page keeps its length meanwhile, so
  that the tile stays under the finger.
- **At a limit − and + are grey**, as in the picture, and still answer: pressed there, a line under the sizes says whose limit it is.
- **The order of the maps** is the player's (Featured first unless they choose another). Only `menuCompare.mjs` moves the picture's nine to
  the front, so that the cards can be compared.
- **A soft shade over the foot's line** while the tab holds more than it shows (light enough that Ballistics' lower line stays to be seen).
- **What the pictures leave out** stands under the drawn rows of the same tab, in the design's own parts (the list above says where).
- **A map's name that doesn't fit its tile** takes a second line above it ("St. Jasper's Military Academy"), and ends in dots only after that.
- **On the large picture** the name and the size share one line: the size takes what it needs ("48 PLAYERS"), a name too long for the rest ends in dots before it.
- **The modes' signs** are our own line drawings after the pictures (`design/modeSigns.ts`); the rest of the game keeps the signs it has.
- **The character card** has the short name they have in Characters (`design/shortNames.ts`: "Balam", "Cyber Lion"), in one line; the whole name is its tooltip and is read out. The card grows with the name, up to the title; past that the name ends in dots.
- **"Map by …"** is missing where the map's file names nobody (Iron Coast, Breakyard, Ironworks, The Spillway).
- **Heights are rounded by the browser.** A line of text, a picture and a sign start on a whole pixel, so the same place can round one way at
  one window size and the other way at the next. The offsets in `menuDesign.css` (most of them in `--d-low`) were fitted so that at
  1024 × 576 every label shared with the picture stands within a third of a pixel of its height (0.07 on average). Against the picture scaled
  up, the labels are a third of a pixel off on average from 1280 × 720 to 1600 × 900 (the furthest 1.5 px), 0.7 at 1920 × 1080 (2 px) and 1 at
  2560 × 1440 (3 px, in lettering two and a half times as large). Change one only with a look at both 1024 × 576 and 1600 × 900.

**Characters, 26 Dec 2026, 16:20 UTC** (from source; the same measure; each of the five painted beside their own picture):

| Screen | Labels | Edges | The rest |
|---|---|---|---|
| Balam, desktop (`characters`, `inspect`) | 37 of 39 | 138 of 142 | HOME, for the picture's MATCH SETUP; 195 SHOWN; SET FAVOURITE |
| Juno, desktop | 34 of 37 | 139 of 140 | HOME; FAVOURITE; "Chrono Crew", her section |
| Rio, desktop | 34 of 36 | 137 of 141 | HOME; SET FAVOURITE |
| T-350, desktop | 28 of 43 | 133 of 165 | his five variants, which the picture leaves out: his words stand higher for them |
| Quartzanox, desktop | 34 of 37 | 137 of 141 | HOME; SET FAVOURITE; "Otherworldly", their section |
| Balam, phone | 27 of 33 | 119 of 120 | HOME; 195 SHOWN; SET FAVOURITE; SIGNATURE WEAPON and ARMORY at 12 px |
| Rio, phone | 26 of 30 | 118 of 119 | HOME; 195 SHOWN; SET FAVOURITE; ANIMALIA, for the picture's ANIMALS |

On Characters, by choice:

- **The figures are the game's own bodies at the game's own sizes** (the owner's choice, 26 Dec 2026). Balam and Quartzanox stand as tall as drawn; Juno, Rio and
  T-350, standard bodies, at 82 to 83 % of the height drawn. The pictures draw all five equally tall. They stand in their own idle, empty-handed as drawn.
- **SET FAVOURITE** is a letter longer than the picture's SET FAVORITE: the game writes British English everywhere.
- **Names, sections and words are the game's own:** SPEAR for the picture's OBSIDIAN SPEAR, ANIMALIA for ANIMALS, and the header's way back says where one came from, HOME or MATCH SETUP.
- **Every character is listed** (195 SHOWN for the picture's 12), in the game's own order, each section's name over its portraits from the second one on; the picture shows twelve chosen ones.
  Two signs more stand before the count, search and Favourites only, and the count is lighter than drawn, to be read over every painting.
- **Finding one's way in Characters (owner, 30 Dec 2026).**
  - *Historical in two:* Icons of History (`icons`: the 20 real people, by birth, a gold laurel round an hourglass before the name) and Warriors of Time (`warriors`: the other 24 in the order they had), both before Legends. `design/historicalSplit.ts` splits the page's list only; the group `historical` is one for unlocks, bots, Roulette, maps and the Character Manager.
  - *Progress:* a section's line and the list of sections say open/all ("18/24"), bases only; a place kept for somebody unknown isn't counted.
  - *Unlocked only* (an open padlock) stands beside search and Favourites only, *Random favourite* (a die) beside Set favourite: it shows one who is starred and unlocked, another than now where there is one, and equips nobody; with none it says why.
  - *Recently unlocked* is in the list of sections: newest first, from what matches unlocked in this browser (`recentUnlocks.ts`, `tiletrigger.recentUnlocks`, 24 for each account and for the guest). An unlock from before, or from another device, has no known time and isn't listed.
  - *Whom they belong with* (`design/relatedCharacters.ts`): FunFun Dolls (Billy, Suzy) and The stolen ship (Ezra, Gideon, Scarlet), only what their own words say. The Armory's list has none of this.
- **The painting is drawn smaller than in the picture and goes on behind the list** (the owner, 27 Dec 2026; above, "How the live figure stands on a still painting").
- **An "i" after the name** opens what the old page showed beside it: stats, loadout, how they play as a bot. **Variants** stand under the text, over EQUIP.
- **A star on a touch screen shows only once it is set**, as in the picture; with a mouse the portrait under the pointer has an empty one.
- **Small lettering on phones** is 12 px here too: tabs, portraits' names, the count, the foot line, the plate, the card's words. SIGNATURE WEAPON is 17 px wider for it.

**The Armory, 26 Dec 2026, 18:17 UTC** (from source; the same measure; Balam, the six weapons drawn put first): 20 of 32 labels, 76 of 95 edges. Every label the two share stands right; the other
twelve are words the picture doesn't have. Of the edges, 14 belong to what it leaves out (the buttons, SET FAVOURITE, the "i"), four are the lower edges of tiles' pictures, 1 px by rounding, one is the
ring's behind the plinth. By choice:

- **Names are the game's own:** SPEAR, ARC CASTER, ASSAULT RIFLE, HEAVY REVOLVER and SHOTGUN for the picture's OBSIDIAN SPEAR, ARCSTORM, AK-47, WESTERN REVOLVER and VIETNAM SHOTGUN; the plate names the
  category (MELEE & GADGETS for WEAPON), as 93 are listed for the picture's six; "and 6 more" after Balam's name, as seven looks start with the Spear.
- **EQUIPPED stands on the weapon your character starts with**, the one Characters names. Nobody equips a weapon here; the others say PREVIEW or LOCKED.
- **TRY IT IN THE RANGE and up to three quiet buttons** stand in the room the picture leaves empty; the "i" after the name and SET FAVOURITE in the foot line are Characters'.

**Story, 26 Dec 2026** (from source; the same measure; a new player's first look at the first sector):

| Screen | Labels | Edges | The rest |
|---|---|---|---|
| Story, desktop | 35 of 42 | 44 of 58 | the words that differ, below; the character's picture, larger than the drawing's sign |
| Story, phone | 22 of 34 | 27 of 39 | the words that differ; the stations' small lettering at 12 px |

By choice:

- **The picture behind** is the open mission's own map; the drawing has a painting there that is in no file.
- **The game's own names**: MESOAMERICA for ANCIENT SUNS, THE JADE EMPIRE for JADE EMPIRE; both change with the sector. DAY for DAWN: the hour that map begins at.
- **What a win unlocks** is whom, with their face, at any difficulty, for the picture's "Win on Normal: MapMaker trim", which the game doesn't have.
- **Q E SECTOR** stands in the footer: there are several sectors, the drawing shows one.
- **LIST VIEW, the Recovery log, a sector begun or repaired** have no picture; they are made of the Atlas's own parts (docs/design/story-2026-12-26).

**Home, 27 Dec 2026** (from source; the same measure; Balam played as, Sandgate one press away):

| Screen | Labels | Edges | The rest |
|---|---|---|---|
| Home, desktop | 26 of 29 | 30 of 41 | the version, News and Privacy, which the drawing leaves out; six edges have nothing like them there, the other five are 0.9 to 1.5 px off |
| Home, phone | 8 of 22 | 19 of 26 | a phone has no Split Screen, so everything from Online down stands one row (44 px) higher than drawn; measured with that row left out, it is all within 1.1 px |

By choice:

- **The painting is the one of the character you play as**, where they have one, else Balam's.
- **It is 83 % of the window's width** in windows 1024 px wide or more that are wider than high (owner, 28 Dec 2026; before, 90.91 %): from the top right corner, its left and its foot fading into the page. Where the window is so wide that the painting's foot would lie under the footer, it is as wide as the height over the footer allows (at 2400 x 1197 9 % of Kringleton's foot was cut off).
- **Options** stands left of the player; the footer has the version, News and Privacy; signed out, where one can sign in, Sign in stands left of Options.
- **Split Screen** is listed only where two can play.
- **FEATURED MAP becomes PLAY AGAIN** once there is a match to play again, and the line under it says how good the bots are where that isn't the usual.

## What it costs

24 Dec 2026, this work's first finished build beside a build of the day before without it, both in software rendering on the same machine; the
work of the page's main thread, the middle of five times.

| | Before | Now |
|---|---|---|
| Opening Custom Match, 1280 × 720 | 92 ms (the first time 168) | 18 ms (68) |
| Opening it, 390 × 844 | 26 ms (67) | 19 ms (64) |
| One press on a stepper, 1280 × 720 and 390 × 844 | 20 and 14 ms | 9 and 9 ms |
| Another tab | 21 and 13 ms | 9 and 10 ms |
| Leaving for Home | 12 and 13 ms | 16 and 16 ms |
| Elements on the page | 1,660 | 1,065 |
| The menu's first download, packed | 743.5 kB | 759.1 kB (limit 810) |

26 and 27 Dec 2026, the pages since then, from finished builds; everything packed (gzip), pictures as they are:

| Landing | The menu's first download | The page's own files, loaded with it alone | Its pictures |
|---|---|---|---|
| Characters | 767.0 → 761.3 kB | script 12.9 kB, sheet 6.9 kB (6.9 of the script and all of the sheet are the Armory's too) | a painting 143 to 150 kB, a painted portrait 17 to 20 kB |
| The Armory | 761.3 → 763.1 kB | with those, script 14.3 kB, sheet 3.5 kB; the Gunsmith 2.1 and 0.5 kB more | a tile about 5.9 kB, the ones in view alone |
| Story | 763.1 → 766.0 kB, with the repairs it landed with | script 6.7 kB, sheet 4.6 kB | the chosen mission's alone, 26 to 102 kB |
| Home | 766.0 → 769.5 kB: it is the page the menu opens with | in the first download | the painting of the one you play as, 143 to 150 kB |
| Match Setup's four changes, and the room for the clock and the home bar on every page | 770.5 → 771.8 kB | in the first download | none of its own |
| All 226 characters painted, then the paintings' table split (docs/LOADING.md, "The paintings' table") | 784.7 → 779.4 kB by the split | the larger table, with Characters | as for Characters |

## Tried on the real page

23 and 24 Dec 2026, Match Setup and its other three tabs, then Change Mode, in Chromium with the game's own maps and modes. Not tried: a real
phone or tablet, Safari, Firefox, a screen reader, a match hosted through the real hub.

| What | Where | What came out |
|---|---|---|
| Controller | 1024 × 576, 390 × 844, 768 × 1024, 844 × 390; every tab, folds open, Deathmatch, a co-op mode | Every control in use can be reached and none is a dead end; up and down pass no row (the one-line foot at 844 × 390 is left and right). Played once with real presses at 1024 × 576. |
| Keyboard | 1024 × 576, 390 × 844, 768 × 1024; every tab | Each stop of Tab (154 to 215 a tab, 134 of them on the maps) has its ring, whole, in view and uncovered. Q, E, F, Enter, Space, Escape and typed numbers work as before. |
| Finger | 390 × 844, 1024 × 768, 844 × 390; every tab, about 160 controls each | Each answers (by today's rules the last bot type stays on and says why, and None clears the boxes until one is ticked). The maps scroll inside their three rows; at the end of the list the page goes on. |
| Search | 1024 × 576, 390 × 844 | Focus, typing (Q, E and F too), no hits, Escape once out of the box and twice Home, a pick from what was found. |
| Sandgate, Iron Coast, Sandgate | clicked at once, 60 ms apart, and with the first map's file held back | What shows and what starts is the last pick. Start pressed three times while a file loads starts once, when it is there; not at all if one has left for Home. |
| A map whose file takes its time | ten sizes, also with More open and with a second pick meanwhile | The page, the tile and Start Match stay where they are, and the setup comes back where it was scrolled. The controller goes on working. |
| Spectate | mouse, Enter on the page and on the button, the controller's Menu and A, a finger | One start each, as a spectator; without the tick as a player. |
| Names | a creator's normal, missing and 30-letter name at three sizes; long map names at seven | The creator's line is right for the map picked, or not there. Two lines, then dots; the whole name is read out. |
| A long line in `#menu-status` | nine sizes | It keeps to the left column where two stand, so it is never on Offline, Host Online, Spectate or Start Match. Nothing stays hidden under it for good: what it covers can be scrolled out, or it is closed. |
| The words Offline, Host Online and Spectate say about themselves | eight sizes, mouse and finger | They stand over the three, never on Start Match (`data-tip-side`, `tooltip.ts`). On a touch screen Spectate says "Tap Join", the button a finger finds in the match. |
| Numbers with their unit | twelve sizes, the four tabs, the map's sheet, the filter: 86 each | None is parted from what it counts at a line's end ("15 min", "4–16 players"). |
| "Your bots" | eleven sizes; empty, with twelve bots, the looks open | The window of before in the design's lettering, colours, lines and buttons (`design/botsWindow.css`, over Match Setup only). On a phone a bot stands in two lines and shows its style, team and squad too. |
| Change Mode, opened and left | mouse, finger, Enter (held down too), the controller's A; 1024 × 576, 390 × 844, 844 × 390 | It opens on the match's own mode with the focus on it. Escape, Back and B leave the setup, what is saved, the page and the list as they were, the focus on Change mode. The mark goes Home, the player's card to the profile. |
| Change Mode, taken | its button, Enter and A on a tile, the phone's bar | One mode each, the page and the list where they were. The six labels of the groups never move when another is pressed. |
| Change Mode by controller and Tab | 1024 × 576, 390 × 844, 844 × 390, 768 × 1024 | All 23 controls reached, no dead end, the ring whole and uncovered; LB and RB (Q and E) turn the groups; the right stick scrolls words that don't fit. |
| A mode the map doesn't play | five looked at from Sandgate; Co-op, from there Disc Arena, from there Team Deathmatch taken; the new map's file held back too | The card names the map the match moves to before it is taken. Taken, that map is picked and brought into view in the list; "Loading …" stands in the setup's place until its file is there, then the focus is back. |
| Modes still to unlock | a new player: Fort Wars, Roulette, Disc Arena | Each can be looked at and says how it opens. Neither the button, Enter, A nor the phone's bar takes it. |
| Lettering over the mode pictures | eight sizes, every mode, short and with the "i" open | At least 5.8 : 1. |
| While Change Mode is open | maps arriving from the hub; a phone turned on its side and back; the page's own file not coming | It stays as it is and Match Setup is drawn again after it closes; it stays open on the same mode; a line says so and Match Setup goes on. |
| Leaving the screen | ten times, also with the map's sheet open | Nothing of it is kept. |
| Zoom | what 200 % leaves of 1280 × 720, 1600 × 900 and 1920 × 1080, and 250 to 400 % of 1280 × 720 and 1280 × 1024 (down to 320 × 256); all five pages | Nothing sticks out, is cut or lies over something else. Every control can be reached and pressed, Tab's ring is whole. |
| Phones set to show everything larger | 300 × 650 and 277 × 616 (a 360 px phone at 130 %) | Under 320 px wide the two steppers, and the picture's two lines, stand one above the other, and the character's card shows its words alone. |
| Larger letters | the browser's least size at 16 and 18 px, its standard size at 32 | The pages hold. What has no more room ends in dots: the character's name, two of the bots' types, on a phone CHARACTER. |
| What a screen reader is given (the browser's own account of the page) | 1024 × 576, 390 × 844; the four tabs, a team's card and colour, the map's sheet, the filter, Change Mode, "Your bots" | Every control (up to 178 on a tab) has a name. Choices that share their words (Off, On, Normal) stand in a group named after their setting, and the one that is on is said. |
| A team's colour, open, with its warning and without | thirteen sizes | The wheel, its steppers, the twenty colours, the nudge and Done are whole over the foot. On a phone on its side under 390 px high (740 × 360) the last of it has to be scrolled to. |
| Six and eight teams, each with the longest of the game's names and its emblem | thirteen sizes | No name is cut. |
| Reduced motion | on and off, all five pages | Nothing on them moves by itself, either way. |
| Maps still to unlock | a new player; 1024 × 576, 390 × 844, 844 × 390 | The tile says how the map opens ("Reach level 5", "Win it in Story"). It can be picked and looked at; Start Match is off, a line says why, and a press, Enter and the phone's bar start nothing. |
| A map from the hub (Community Picks) | the same three sizes; the hub stood in for | "Community map" on its tile and on the big picture, by whoever listed it there; Report is in its sheet. Change Mode from it names the map the match would move to. |
| A map of one's own | MapMaker → File → Play with friends… | Match Setup opens on that map with Host Online on and the line that says how friends join. |
| By Story sector | the same three sizes, mouse and controller | The sectors with their maps, how far each has come, and tiles for what is still unknown; a locked map says which one to win. |
| Split screen | one to four on a screen | The line under Match format says how many play here and leads to the couch screen. With three or four the sizes end at 16 players and Host Online is off and says why. |
| The ways in | the menu, Home's card, Play, Online → Host for friends…, back from Character Select | The same page each time (Host for friends… with Host Online on); Escape and Back go where they went before. |
| The pause menu's Host tab | 23 setups, about 3,800 presses each time: before Change Mode, after it and at the very end | The same as before this work, letter for letter; only the dice of Random teams fall as they like. |

### Home, the page

27 Dec 2026, in Chromium. Not tried: a real phone or tablet, Safari, Firefox, a real controller, a real screen reader.

| What | Where | What came out |
|---|---|---|
| The page, Quick Match's choices, a first visit's note | 40 sizes from 320 × 640 to 3840 × 2160, phones on their side, tablets both ways | Everything in reach, nothing cut, nothing over anything else. |
| The painting's name between the list and the match: all 234 characters' names | nine low windows, 680 × 360 to 1300 × 520 | At least 12 px between it and what stands beside it. |
| The match's map: all 88 maps' names | 15 sizes, 360 × 640 to 2560 × 1080 | Each whole on one line, its letters 15 px high or more. |
| Every word over each of the sixteen paintings | desktop, a phone held upright, tablets both ways, 1000 × 700; over the first five also a phone on its side, 690 × 570 and 700 × 700 | At least 4.5 : 1. |
| A fresh page on a touch screen | 390 × 844, 844 × 390 | Nothing is ringed as in focus until an arrow key, Tab or a controller button is pressed. |

### Characters, the page

26 Dec 2026, in Chromium with all 195 looks and their 31 variants. Not tried: a real phone or tablet, Safari, Firefox, a real graphics card, a real screen reader.

| What | Where | What came out |
|---|---|---|
| Who is shown, for every look and variant, with everyone unlocked and with every lock shut | 28 sizes from 320 × 568 to 3440 × 1440, a phone on its side, tablets both ways | No name, plate, text, variant or button leaves its place or touches another, the turn signs or the header. Every name stands on one line of its portrait. |
| The painted faces beside the list, with the painting behind it (27 Dec) | 11 sizes, 800 × 450 to 3440 × 1440; five looks, among them those whose face comes nearest | The list ends 3 px or more left of each at 1920 × 1080, 84 px or more at 1600 × 900. (All 226: `charSelectGrid.test.ts`.) |
| Lettering and signs over the pictures: the five paintings, a white one, a close-up drawn here | 25 sizes, on 27 Dec again with the painting behind the list | At least 4.5 : 1 (the least 4.99), two pixels round every letter as it is drawn. The search, the counts and SET FAVOURITE lie on a soft shade for it. |
| Going through many fast: 30 by the arrow keys in 9 s, 20 by mouse, 22 changes of variant | 1600 × 900, every frame looked at | Never anybody else equipped, never a painting behind somebody without one; in the end the right figure and the right picture, the focus where it was. |
| Nine looks without a painting, Home, the same nine again | 1600 × 900 | On the page 390 MB on the graphics card both times, at Home 304 both times; every close-up drawn again the same. |
| A phone turned four times, a match begun on its side, back, upright | 390 × 844, 844 × 390, 768 × 1024 | No context lost; the figure in its place each time, the list where it was. |
| A portrait tapped, and tapped twice, where the list runs on under the slim bar | six phones, 320 × 568 to 430 × 932 | Whole over the bar each time; twice plays as the one tapped, never as whoever the list has moved there. |
| Search, the sections, the sheet behind the "i" | 13 sizes from 320 × 568 to 1920 × 1080 | Whole in the window, clear of a notch, nothing cut. |
| Zoom | what 200 % leaves of 1920 × 1080 and 1600 × 900, 250 to 400 % of 1280 × 720 and 1280 × 1024 | Nothing sticks out, is cut or lies over something else. |
| Phones set to show everything larger | 300 × 650 and 277 × 616 | The same; the count shows its number alone. |
| Larger letters | the browser's least size at 16 and 18 px, its standard size at 32; all looks | The page holds. What has no more room ends in dots: SIGNATURE WEAPON, a long section's name under the list. |
| A controller: every way from every control | 1024 × 576, 1920 × 1080, 390 × 844, 844 × 390, 768 × 1024; Balam, and Ziggy with his eleven variants | 207 of 207 and 218 of 218 controls reached, from each a way back to the portraits. |
| The Tab key | the same | 13 stops with Balam shown, 24 with Ziggy; the portraits are one stop, their arrow keys go on from there. Every focus ring whole, in view, nothing over it. |
| What a screen reader is told | the same | 402 and 413 controls (207 and 218 on a touch screen), none without a name, no name twice; the sections and the one shown are regions with their names. |
| Ten phones, upright and turned, the search with the keyboard up | 320 × 568 to 430 × 932, an opened Fold (673 × 841) | Nothing under 12 px to read or 40 px to press; a whole row of portraits in view as the page opens; EQUIP in reach wherever the page is scrolled to; clear of the notch and the home bar; no context lost. |
| Twelve visits, each left with the sheet open | 1024 × 576, 390 × 844 | Nothing of the pages before the last is left in memory; as many elements and listeners after the twelfth as after the second. The script's own memory: 59.4 MB after the first of ten, 60.6 after the last. |
| Racing through the painted ones: ten a second, and in the rhythms that change the picture most often | 1600 × 900, 1920 × 1080, 390 × 844 | The project's flicker check (docs/LOOK.md): 0 flashes a second over a quarter of the screen, at most 3 within 10° of view, the limit being 3; no red flash. |
| The first look at the page, the painting's file 150 ms on its way; a later one | 1600 × 900, 390 × 844, every picture the browser showed | The page stands at once with its words and names; then painting and figure together, or the figure first where the file takes over 0.6 s; the faces fade in. Never a white or an empty picture. |
| The scene behind Match Setup and Change Mode, and on a phone while one searches | 1600 × 900, 390 × 844 | At rest: not one picture drawn. Home and the stage are drawn again from their first picture on. |
| The Armory beside main's | 1600 × 900, 390 × 844; also after a visit to Characters | All 546 elements in the same place, the same size. |

### Controller and phone, walked once more (31 Dec)

31 Dec 2026, in Chromium with a synthetic controller (1280 × 720) and a synthetic finger (390 × 844, 844 × 390). Not tried: a real phone, a real controller.
Home, Characters, Match Setup with Change Mode, Story, the Armory (battle axe, assault rifle, Gunsmith): every way from every control, every window opened and left.

| What | Before | Now |
|---|---|---|
| Characters, Recently unlocked, the one shown not among them | the first step stopped the controller until the page was loaded again | the ring begins on the first one listed; a press that fails on a page no longer ends the reading of controllers |
| An empty list there | no way up from the line under it | the list is passed over |
| Home | Privacy out of a controller's reach; Back from Options and the Profile on the list's entry lit last | reached; on the button that opened them |
| Match Setup, back from Characters or the Armory | nothing in focus | on the character card |
| Armory, out of the Gunsmith | on a weapon of the list, not always the one shown | on its button, or on the gun shown where its key opened it |
| The Gunsmith's way back, for a finger | 26 px high upright, 34 on its side | 44 |
| A short section name under the Armory's list | 30 px wide | 44 |
| Match Setup at 844 × 390 | the maps slip 4 px sideways, the settings 6 | they stay |

The turn signs of Characters and the Armory are drawn as before (40 to 42) and take 44 of a finger.
Back from Profile: to the page that opened it (Match Setup, Story, Characters, the Armory, Options, Home), on its player button or Options' link; opened from the Collection and the other way round, Back leads out and not round. Options opens from Home alone.

Between 40 and 44 px, as decided before: the modes' row and the steppers under it (40 on its side, 42 upright), None under the bot types (42).
