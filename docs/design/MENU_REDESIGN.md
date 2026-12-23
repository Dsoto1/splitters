# The menu redesign: specification, measured sizes and how we compare

Owner, 23 Dec 2026, 02:52 UTC: "Owner-approved menu redesign. Astra is creative lead. … Treat these as the visual specification. Do not
reinterpret the design or substitute another aesthetic."

- **The specification is the pictures:** commit `4de52f8576f886eff2e7957eafb15eb7bc080bf5` (branch `wip/gpt-engine-audit`),
  `docs/audits/gpt/menu-reference/`, 17 of them, and *Menu design* in `docs/audits/gpt/MASTER.md`. They are never changed or shipped.
- **Sample content in them** (counts, progress, art) shows the layout. The game's own data and approved assets go in its place.
- This page holds what was measured in them, where the game's other functions go, and the comparison that says when we are done.

## Order

1. **Match Setup**: its four tabs, Change Mode, and the shared parts below. (This landing.)
2. Collection (the five paintings of 03:28 UTC, `menu-reference/portraits/`), 3. Armory and Story, 4. Home.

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
| Mode tiles | Change Mode. Today's ids stay on its tiles. |
| Variants, a mode's own numbers (flags, hill, build and combat time, flag return) | Under Even teams, amber headings, same rows. A mode whose number replaces "Team score" shows it in that place. |
| Suggested score and time | A small cyan line under them only when they differ from the suggestion ("BACK TO 120 · 15 MIN"). |
| Info tips | On the label itself (hover, focus, press); no extra sign. |
| Size chips | The last six of 1, 2, 4, 6, 8, 12, 16, 24, 32 a side that the map and device hold; the map's own size carries a small mark. |
| Team names, colours, emblems, each side's size, party cards | Under the size chips' rows, as in *bots*' roster cards; the card opens today's editor. |
| Bot count for free for all and squads | In the place of "Per team". |
| Bot types, your bots | Bots & AI, under the roster. |
| Weather, day, gravity, weapons, classes, combat rules, … | Rules, under the drawn rows, in today's folds with amber headings; changed chips and Reset at the top of that part. |
| Party presets, playlist | Presets, under the saved ones. |
| Start as spectator | The SPECTATE box; Start Match then starts as one. |
| "Just you on this screen · Split screen" | Shown only when more than one plays on this screen. |
| Hosting note, why a start is refused | The line between the foot and Start Match, only when there is something to say. |
| Q/E, F, F11 and the controller's keys | They go on working; the footer names the three keys the picture names. |

Questions to Astra about these places stand in `docs/QUEUE.md`, *GPT review requests* (MENU-DESIGN). Until an answer says otherwise this
table holds.

## Size: one unit

The design is 1600 × 900. The desktop pictures are 1024 × 576: the same page at 0.64. So every size below is given at 1600 × 900 and
written as `calc(var(--u) * N)`, with `--u: clamp(0.64px, min(100vw / 1600, 100vh / 900), 1.6px)`.

- Taller than 16 : 9 (1024 × 768): the extra height goes to the map grid and the panel's scrolling part. Wider: the page stays 1600 units
  wide, in the middle.
- Below 680 px wide: the compact layout (the phone pictures; its sizes are plain pixels, below).
- Low and wide (a phone on its side, under 560 px high): the two columns, each scrolling by itself, the compact header, no footer; the
  foot with Start Match stays in view.
- Lettering never under 12 px on a touch device, controls at least 40 px high there.

## Colours

`#0b0f1a` navy, `#e6f0ff` text, `#00d1ff` cyan for actions and focus, `#ffb347` amber for accents: they are our tokens already
(`--deep-space`, `--text`, `--cyan`, `--orange`). Measured besides:

| What | Colour |
|---|---|
| Page | navy with a lighter, bluish middle (`#1f293c` at the top centre, `#161f30` between the columns, navy at the sides and the bottom), a fine dot grid over its left part |
| Header, footer | `#0b0f1a`, a line `#232b3e` under the header, `#1d212d` over the footer |
| Panel | from `#1a2d45` (upper left) to `#121828` (lower right), a 1 px line `#1b2839` |
| Tab bar | `#0b0f1a`; the open tab runs from `#0c131f` to `#0a2433`, a 3-unit cyan line under it, its name cyan |
| Mode row | `#1a2234`, line `#283548`, a 5-unit cyan bar on its left |
| Stepper | `#0d1625`; signs cyan, grey (`#6a7384`) at the limit |
| Chip | `#111d2f`, line `#3e4d60`, text `#bcc9dd`; chosen: `#14384e`, line `#2c6986` to cyan, text cyan |
| Quiet text (counts, tabs, hints) | `#bec9dd` |
| Start Match | cyan, lettering `#0b0f1a` |

## Type

Barlow Condensed 900 italic for titles, 700 for controls, Barlow 600 for body, IBM Plex Mono 600 for labels. Fitted to the pictures with
the real fonts (size and letter spacing at 1600 × 900; the last column is the worst miss in width, in design pixels):

| Label | Font | Size | Spacing | Miss |
|---|---|---|---|---|
| MATCH SETUP, GAME MODES | 900 italic | 72 | 0.016 em | 0 |
| Map name on the big picture | 900 italic | 54 | 0.02 em | 0 |
| 8V8 there | 900 italic | 37 | 0.02 em | 0 |
| Mode name | 900 italic | 34 | 0 | 0.3 |
| START MATCH | 900 italic | 33 | 0.012 em | 0 |
| CUSTOM MATCH, CHOOSE MAP, TEAMS & PLAYERS | 700, amber | 20 | 0.108 em | 0.6 |
| HOME, PLAYER 1 | 700 | 20 | 0.117 em | 0.1 |
| Tabs | 700 | 21 | 0.074 em | 0.9 |
| Chips, SPECTATE | 700 | 21 | 0.03 em | 0.5 |
| Map cards' names | 700 | 20 | 0.073 em | 0.4 |
| CHANGE MODE | 700, cyan | 18 | 0.055 em | 0 |
| 8V8 / SANDGATE on Start Match | 700 | 17 | 0.10 em | 0 |
| CHARACTER | 700, cyan | 17 | 0.063 em | 0 |
| BALAM | 700 | 24 | 0 | 0.5 |
| SELECTED MAP | 700 | 18 | 0.06 em | 0 |
| 9 IN PREVIEW, 16 SLOTS | 700 | 18 | 0.03 em | 0.6 |
| Footer's keys | 700 | 19 | 0.068 em | 1.2 |
| 120, 15 min, 2, 8 | 700 | 24 | 0 | 0.4 |
| Team score, Your team … | Barlow 600 | 23 | 0 | 0.9 |
| 15 bots · Normal · 48 max; Map by … | Barlow 600 | 20.5 | 0 | |
| LEVEL 04 | mono 600, cyan | 15 | 0 | 0 |
| OFFLINE · TEAM DEATHMATCH | mono 600, cyan | 17 | 0.072 em | 0 |

## Match Setup, desktop (units of 1600 × 900: left–right, top–bottom)

| Part | Across | Down |
|---|---|---|
| Header | 0–1600 | 0–84, line at 85 |
| TT mark; divider; ← ; HOME | 52–105; 134; 162–178; from 195 | 17–69 |
| Portrait; name and level | 1401–1453; from 1468 | 17–69 |
| Kicker: three slanted amber bars, then CUSTOM MATCH | 55–81; from 94 | capitals 128–141 |
| Title | from 55 | capitals 166–217 |
| Character card (lower right corner cut 16) | 503–745 | 137–211 |
| Big map picture (cyan line 3 on top, lower right corner cut 16) | 55–745 | 248–483 |
| its tag; name; facts; 8V8 and the creator, both ending at 720 | 71–222; from 81; from 82 | 266–299; capitals 388–427; 445–459; 392–419 |
| CHOOSE MAP, a thin line, the count | 55–745 | capitals 506–520 |
| Map cards, 3 across | 225 wide, 8 between | 81 high, pitch 90, from 536; three rows end at 798 |
| Panel (lower right corner cut 16) | 791–1545 | 122–798 |
| Tab bar | the four share it by the width of their words (220, 191, 156, 180) | 122–189 |
| Mode row | 819–1517 | 206–272 |
| Label; stepper; label; stepper | from 819; 995–1156; from 1180; 1355–1517 | 286–333, second row 388–436 |
| TEAMS & PLAYERS, line, 16 SLOTS | 819–1517 | capitals 357–372 |
| Six size chips | 110 wide, 7 between | 450–497 |
| Your team: chips end at 1517, 21 to each side of the word | 123, 106, 86 wide, 7 between | 512–558 |
| Even teams | | 570–616 |
| Line | 819–1517 | 627 |
| OFFLINE, HOST ONLINE; box 27, SPECTATE ends at 1517 | 819–925, 931–1077; 1401–1428 | 639–684 |
| Start Match (lower right corner cut 16) | 819–1517 | 702–775 |
| Footer | 0–1600 | 836–900, line at 835 |

The part between the tab bar and the line at 627 scrolls when a tab holds more; a soft shade at its lower edge says so.

## Change Mode, desktop

Left column 55–944: kicker, title and filters as above (the open filter is a slanted cyan tile, dark lettering, 53–197 × 239–283); tiles
117 high, 11 between across, 13 down, from 303: two wide (438), then wide and two (214), then four, then four. Icon at the tile's upper
left, name in 900 italic (28, the first row 31) at its lower left, lock at the upper right. Right card 981–1545 × 127–800, corner cut 25:
the picture fades into the panel at 550; mono "COMBAT / 63 MAPS" at 530, name 58, a sentence, the cyan button 1013–1514 × 705–767.

## Match Setup, phone (390 wide, plain pixels)

Header 44 high: mark 14–46, divider 58, ← 73, HOME 95; portrait 283–315, name 322. Kicker 66–75 from 39; title capitals 88–112 from 12;
character card 273–378 × 65–112. Big picture 12–378 × 128–276. CHOOSE MAP 293–302. Cards 3 across, 119 × 58, 4 between, from 313, pitch 63.5.
Panel 12–378 from 516: tabs 516–561; mode row 23–367 × 571–618; label over stepper, two columns (23–191, 199–367), labels 636–647,
steppers 48 high from 655; TEAMS & PLAYERS 720; second pair 744 and 763; size chips 819–864, three across; Your team 875–920; Even teams
926–971; line 975; Offline, Host online 983–1028; Start Match 1036–1090. Footer from 1123.

On a real phone (844 high) the page scrolls as a whole; while Start Match is out of view a slim bar with it stands at the lower edge, as today.

## Comparing

```
pnpm build && pnpm --filter client exec vite preview --port 5399 --strictPort --host 127.0.0.1
CHROMIUM=… node tools/dev/menuCompare.mjs http://127.0.0.1:5399 <out folder> --screens match-setup,bots,rules,presets,modes
```

It opens each screen with the reference's own choice at both sizes and writes the two pictures, one beside the other, one over the other at
half strength, and a report: how far every label, edge and ink colour stands from the reference. On 23 Dec 2026, before any work, 0 of 82
labels of today's Match Setup stood right.

**Done means:** every label the reference and ours share within 1.25 px at 1024 × 576 and on the phone, or the difference explained in the
table below; the pictures looked at by the one who built it and by lane A's lead; and besides the pictures 320 px and 1024 × 768 touch, a
phone on its side, keyboard, controller, reduced motion, larger text, a long map name and a long author's name, a locked map, a community
map, Sandgate → Iron Coast → Sandgate.

## What still differs, and why

(Filled in before the landing.)
