# RECUR-TEAMS-a: extra team colours for red-green accessibility (study, 2026-12-21)

**A study for the owner's choice. Nothing lands and no palette is adopted.** It was done on `proto/team-colours`, which branches from `wip/fixes-20261221-teams` at 8958ec639 (the bounded-redraw fix). The owner's 20 identities are unchanged: names, tags, colours, emblems and close groups. The closeness bars are unchanged too: CIEDE2000 23 under normal vision and 12 under each simulation. The candidates are **additions**, identities 21–23, and none of them is put in a close group.

## Why the 20 can't do it alone

Random checks red-green by normal vision plus simulated deuteranopia and protanopia, and it checks tritan by normal vision plus simulated tritanopia (`teamColourPick.ts` `visionViews`). Counted over the "may play together" graph (each colour clears its bar and no two come from one close group, `tools/proto/teamColourCliques.mjs`), the 20 give:

| clean whole matches | 6 teams | 7 teams | 8 teams |
|---|---|---|---|
| default | 1776 | 795 | 175 |
| red-green | 139 | **0** | **0** |
| tritan | 462 | 84 | **0** |

With the current 20, Random teams can't make a clean red-green match at 7 or 8 teams, or a clean tritan match at 8. No draw rule can fix that. The search also shows that no colour clears all 20 under red-green: the best candidate still sits 5 under the bar from its nearest neighbour. So the useful extra colours are the ones that add the most clean 7- and 8-team matches, not the ones furthest from everything.

## Candidates (greedy search, `tools/proto/teamColourCliques.mjs`)

Every candidate had to meet these conditions:
- it reads on the emblem plate `#0d1119`: WCAG contrast at least 3.70, the lowest of the 20 (Havoc);
- it is not a grey: OKLCH chroma at least 0.10;
- it reads as a **new colour, not a twin**: at least ΔE 15 under normal vision from all 20.

The search picked the colour that added the most red-green 8-team and then 7-team clean matches, then tritan, then default.

| # | name (tag) | hex | nearest of the 20 (ΔE): normal / deutan / protan / tritan | contrast on plate |
|---|---|---|---|---|
| 21 | **Grove** (GRV) | `#00a569` emerald | Surge 23.3 / Vortex 12.7 / Cinder 7.3 / Rook 2.4 | 5.9 |
| 22 | **Coral** (CRL) | `#ffa5b4` pale coral pink | Vortex 17.7 / Surge 7.8 / Onyx 12.6 / Reign 6.5 | 10.2 |
| 23 | **Nova** (NVA) | `#d200a5` magenta | Vortex 15.6 / Rook 15.4 / Havoc 11.8 / Talon 5.0 | 3.9 |

The names and tags are proposals and clash with none of the 20. The emblems are **placeholders for the study**: the existing plain team symbols' hexagon (Grove), cross (Coral) and down triangle (Nova) (`teamSymbols.ts`), drawn in the emblem box. If the owner chooses, the real emblems get drawn in-house as the other 20 were.

Options: **A** = +Grove (21), **B** = +Grove, Coral (22), **C** = +Grove, Coral, Nova (23).

Clean whole matches after each option (red-green / tritan / default):

| option | 7 teams | 8 teams |
|---|---|---|
| current 20 | 0 / 84 / 795 | 0 / 0 / 175 |
| A (21) | 88 / 168 / 2571 | 0 / 0 / 970 |
| B (22) | 313 / 369 / 4645 | 35 / 36 / 1942 |
| C (23) | 835 / 787 / 7592 | 177 / 132 / 3689 |

I also tried a set without the twin rule: Grove, Bloom `#e169b4` and Zephyr `#b4ffc3`. It scores a little higher, but Bloom is ΔE 7.5 from Vortex and Zephyr is 12.6 from Surge, so they read as near-twins of existing teams. I rejected it, and its numbers are in `tools/proto/out/team-colours-metrics-twins.md`.

## Random teams, measured (`tools/proto/teamColours.measure.ts`)

The measure runs the real `randomTeam.ts`, with the shared list mocked to the 20 plus the option's candidates. It uses the RECUR-TEAMS tests' seeds (mulberry32, seed × 97 + teams), with **400 draws per size**. The columns are:
- **close draws**: Random teams draws the RECUR-TEAMS test counts as warned (a colour pair under the bar, or two from one close group);
- **stuck cards**: cards with no clean identity left for their own Random, which then falls back to the furthest one;
- **close rerolls**: the card's Random came out close;
- **ms**: one `randomTeams` call, median and p95.

Times were taken on this machine, a 4-core agent container under a load average of about 7 from other sessions' builds and tests. They show relative cost only.

| option | vision | teams | close draws | stuck cards | draws with a stuck card | mean clean choices | close rerolls | median ms | p95 ms |
|---|---|---|---|---|---|---|---|---|---|
| current (20) | default | 6 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 4.02 | 0 (0.0%) | 0.63 | 1.73 |
| current (20) | default | 7 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 2.52 | 0 (0.0%) | 0.79 | 2.41 |
| current (20) | default | 8 | 0 (0.0%) | 38 (1.2%) | 9 (2.3%) | 1.77 | 38 (1.2%) | 4.26 | 17.08 |
| current (20) | redgreen | 6 | 0 (0.0%) | 987 (41.1%) | 400 (100.0%) | 1.09 | 987 (41.1%) | 49 | 59.73 |
| current (20) | redgreen | 7 | 400 (100.0%) | 1638 (58.5%) | 400 (100.0%) | 0.75 | 2800 (100.0%) | 65.89 | 80.55 |
| current (20) | redgreen | 8 | 400 (100.0%) | 2747 (85.8%) | 400 (100.0%) | 0.14 | 3200 (100.0%) | 96.08 | 116.21 |
| current (20) | tritan | 6 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 2.62 | 0 (0.0%) | 2.26 | 6.63 |
| current (20) | tritan | 7 | 0 (0.0%) | 1523 (54.4%) | 400 (100.0%) | 1.08 | 1523 (54.4%) | 37.8 | 47.51 |
| current (20) | tritan | 8 | 400 (100.0%) | 2307 (72.1%) | 400 (100.0%) | 0.72 | 3200 (100.0%) | 52.37 | 66.88 |
| A (21) | default | 6 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 5.08 | 0 (0.0%) | 0.74 | 1.22 |
| A (21) | default | 7 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 3.48 | 0 (0.0%) | 0.85 | 1.74 |
| A (21) | default | 8 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 2.31 | 0 (0.0%) | 1.32 | 3.3 |
| A (21) | redgreen | 6 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 2.46 | 0 (0.0%) | 3.37 | 9.47 |
| A (21) | redgreen | 7 | 0 (0.0%) | 1334 (47.6%) | 400 (100.0%) | 0.83 | 1334 (47.6%) | 58.49 | 70.53 |
| A (21) | redgreen | 8 | 400 (100.0%) | 2141 (66.9%) | 400 (100.0%) | 0.57 | 3200 (100.0%) | 90.69 | 117.28 |
| A (21) | tritan | 6 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 2.91 | 0 (0.0%) | 1.87 | 5.51 |
| A (21) | tritan | 7 | 0 (0.0%) | 1181 (42.2%) | 400 (100.0%) | 1.27 | 1181 (42.2%) | 39.3 | 48.73 |
| A (21) | tritan | 8 | 400 (100.0%) | 1961 (61.3%) | 400 (100.0%) | 0.96 | 3200 (100.0%) | 53.37 | 63.52 |
| B (22) | default | 6 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 5.88 | 0 (0.0%) | 0.83 | 1.38 |
| B (22) | default | 7 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 3.91 | 0 (0.0%) | 1 | 1.69 |
| B (22) | default | 8 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 2.55 | 0 (0.0%) | 1.23 | 2.44 |
| B (22) | redgreen | 6 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 3.01 | 0 (0.0%) | 3.11 | 7.76 |
| B (22) | redgreen | 7 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 2.05 | 0 (0.0%) | 7.85 | 29.72 |
| B (22) | redgreen | 8 | 0 (0.0%) | 2040 (63.8%) | 400 (100.0%) | 0.7 | 2040 (63.8%) | 86.23 | 105.2 |
| B (22) | tritan | 6 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 3.15 | 0 (0.0%) | 1.91 | 4.79 |
| B (22) | tritan | 7 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 2.08 | 0 (0.0%) | 6.38 | 21 |
| B (22) | tritan | 8 | 2 (0.5%) | 1974 (61.7%) | 400 (100.0%) | 0.68 | 1981 (61.9%) | 52.55 | 63.03 |
| C (23) | default | 6 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 6.52 | 0 (0.0%) | 0.87 | 1.44 |
| C (23) | default | 7 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 4.46 | 0 (0.0%) | 1.06 | 1.67 |
| C (23) | default | 8 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 2.88 | 0 (0.0%) | 1.22 | 1.92 |
| C (23) | redgreen | 6 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 3.61 | 0 (0.0%) | 3.13 | 6.29 |
| C (23) | redgreen | 7 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 2.46 | 0 (0.0%) | 4.69 | 12.92 |
| C (23) | redgreen | 8 | 0 (0.0%) | 51 (1.6%) | 12 (3.0%) | 1.68 | 51 (1.6%) | 20.86 | 74.32 |
| C (23) | tritan | 6 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 3.5 | 0 (0.0%) | 2.02 | 4.05 |
| C (23) | tritan | 7 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 2.35 | 0 (0.0%) | 4.07 | 11.38 |
| C (23) | tritan | 8 | 0 (0.0%) | 303 (9.5%) | 65 (16.3%) | 1.47 | 303 (9.5%) | 21.27 | 57.26 |

Results in brief:
- **Current 20.** Red-green: every 6-team draw leaves a card stuck (41% of cards), and every 7- and 8-team draw is close. Tritan: every 7-team draw leaves cards stuck (54% of cards), and every 8-team draw is close. Default: clean apart from 1.2% stuck cards at 8 teams.
- **A (+Grove).** Fixes red-green at 6, tritan at 6 and default at 8, and stops red-green 7 draws coming out close. Red-green 7 still leaves 48% of cards stuck, and red-green and tritan at 8 stay 100% close.
- **B (+Coral).** Fully clean at red-green 7 and tritan 7. At 8 teams the draws are clean but about 63% of cards are stuck, and tritan 8 has 0.5% close draws.
- **C (+Nova).** Clean everywhere except at 8 teams: red-green 1.6% stuck cards (3% of draws), tritan 9.5% (16% of draws). No close draws at all.
- **Time.** Draws are slow exactly where they can't find a clean one (all 24 tries spent): current red-green 8 has a median of 91 ms. C brings red-green 8 to a 21 ms median (p95 74 ms) and red-green 7 to 5 ms. Default stays at 1–4 ms.

## Pictures (`docs/design/team-colours/2026-12-21/`)

The pictures come from the real client, built with `tools/proto/team-colours-pictures.patch` applied; it was reverted afterwards and never committed in the source. Each shows Match setup's team cards after **Random teams**, with Math.random seeded to 1 and the Colour vision setting saved as Options saves it. Beside each shot are the same pixels through the setting's simulation (`colourSim.ts`): deuteranopia and protanopia for Red-green safe, tritanopia for Tritanopia. The game itself never filters the screen; these copies show what a player with that colour vision sees.

There are 24 files, `setup-<current|A|B|C>-<default|redgreen|tritan>-<6|8>.png`, plus `swatches-20-plus-candidates.png` (the 23 in normal vision and under each simulation, with the candidates' nearest ΔE noted). `shots.json` lists each draw. What they show:
- **setup-current-redgreen-8**: the screen warns "Cinder and Talon look alike · Nudge Talon". In the simulated copies, Cinder and Talon are two olive cards that can be told apart only by the emblem.
- **setup-current-tritan-8** and **setup-A-tritan-8**: the draw holds Havoc with Phantom, who are in one close group (Random's fallback). The screen shows **no warning** for that, because the setup warning names colour clashes only. I'm reporting it as I saw it and haven't changed anything. The same applies to **setup-A-redgreen-8** (Stratus with Echo).
- **setup-C-redgreen-8** (Grove, Rift, Coral, Reign, Talon, Wraith, Onyx, Echo): a clean draw with no warning. Under deuteranopia, Grove, Onyx and Talon become three muted khaki/grey cards; they clear the 12 bar, but only just to the eye, and the emblems do the work. Under protanopia, Coral turns light grey next to Wraith's white.
- **setup-C-tritan-8**: clean. Nova reads as a dark rose next to Ember's red-pink, and is told apart by its brightness and its emblem.
- **The 6-team shots** with any option: clean, with no warning. Grove's emerald card sits comfortably beside the others in normal vision.
- **The swatch sheet**: Grove is a clear emerald in normal vision, close to Rook under tritanopia (ΔE 2.4). That's acceptable, because Random never pairs them under Tritanopia (it checks); they could meet only under Default. Coral is a soft pink. Nova is a strong magenta, the darkest of the three on the plate (contrast 3.9, still above Havoc's 3.70).

## Recommendation

**Option C (Grove, Coral, Nova), if the owner wants 7–8-team Random teams to stay clean with a Colour vision setting on.** No smaller change can do it: the 20 have no clean red-green match at 7 or 8 teams. A and B help 6–7 teams but leave 8 as it is.
- **C**: 23 identities and 3 new emblems to draw. It still leaves some stuck cards at 8 teams (1.6% red-green, 9.5% tritan), but no close draws.
- **B**: enough if the owner treats 7 teams as the practical ceiling with a setting on.
- **A**: a cheap step for 6 teams (red-green 6 goes from 41% stuck cards to 0%).
- **None**: keeps the palette as is. The current fallback stays: 6 teams is the most that's clean for tritan, 5 the most for red-green.

Trade-offs:
- Three more identities to learn.
- Two new pinks: Coral and Nova are ΔE ≥ 15 from everything in normal vision, but Nova is 15.6 from Vortex and 15.7 from Havoc.
- Under simulation, Grove leans on its emblem beside the greys and olives.

If C is chosen:
- draw the three emblems in-house;
- the owner confirms the names;
- update `teamIdentities.ts` (append only) and `TEAM_WHEEL_PRESETS`;
- raise the RECUR-TEAMS test's red-green and tritan limits (`most`) to 7 and add their seeds.

## Reproduce

- `node tools/proto/teamColourCliques.mjs 15 0.10 '<fixed hexes>' 15`: the next pick and the clique counts.
- `VITEST_MAX_WORKERS=1 pnpm exec vitest run -c tools/proto/vitest.proto.config.ts`: the table, written to `tools/proto/out/`.
- `git apply tools/proto/team-colours-pictures.patch && pnpm build && CHROMIUM=<chrome> node tools/proto/teamColourPictures.mjs`: the pictures. Revert the patch afterwards.
