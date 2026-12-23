# Down on a small screen, and three lines in Breakthrough (wip/fix-down-line 9f1503bf7, on b96a99778; not checked)

## DOWN-LINE-WRAPS
[down-line.jpg](down-line.jpg): before and after at 640 x 360 and on a phone held sideways (844 x 390); below, four players at 1280 x 720 (their line was 24 px already and is not changed).
Your own waiting line is at most 24 px (5.4 % of the width) where the screen is at most 520 px high or 700 px wide.

| Screen | Before | After |
|---|---|---|
| 640 x 360 | two rows, the second 20 px into the watching box | one row, 53 px above it |
| 844 x 390 | one row, 658 px wide | one row, 394 px wide |
| 390 x 844 (upright) | two rows | one row |

The other sizes and lines before: [down-line-sizes-before.txt](down-line-sizes-before.txt). The flow zombies looks at these three (red before).
Left as they were: at 640 x 360 with a mouse the line's start lies over the minimap, and the box about your death touches the watching box.

## Breakthrough (modeHud.ts; hud.ts only answers "is anybody on this side", from the roster)
[breakthrough-lines.jpg](breakthrough-lines.jpg): the defender left alone; the friend who left the attack and watches; the friend back in; the page that comes in while down (still loading).

| Case | Before | Now |
|---|---|---|
| The attack (the defence) left empty | the clock stands, nothing says why | "Nobody attacks: the clock waits" ("Nobody defends: ..."), at once; gone 0.04 s after somebody joins |
| Whoever only watches | "Defend", "Zone A1 lost!" | "Attacking: Tide", in white; markers and messages on no side |
| A page that comes in while down, no reinforcements, its respawn paid | "Out of reinforcements" | "Waiting to come back"; "Respawning..." as soon as it is certain |

Two pages, no bots, as in 2026-12-23-play-round-looks. Three tests in modeScreen.test.ts, each red before; the flows breakthrough 15 of 15 and zombies 9 of 9; the client's 3769 unit tests pass.
The voice still speaks to a watcher as before (not looked at).
