# SEAT-BORDER-SHADE: the second view's shade from the trees round a map

The perf session, 26 Dec 2026, on lane B's lead's order, after Architecture's count (docs/verify/2026-12-26-second-view-shadows). Two players on one screen, High. Branch `wip/seat-border-shade` f36479eb6, on `wip/side-passes`; switch `?perfoff=seatborder`.

## In short

- **The front row alone is not enough when the sun is low.** With the sun at 6.5 degrees a white wall in Market Town stands in full light in the second view and in shade in the first, side by side on one screen (`sheet.jpg`, first row; 33 % of the second view's pixels change). The rest in the far cascade only has the same fault there (also 33 %).
- **So the rule goes by the sun's height.** From 28 degrees up, the trees behind the front row cast into the far cascade only: at 31 and 62 degrees one has to look for a difference (a small leaf shadow on the house in the third row is lighter). Lower, they cast into all three, from the first view's light, still shapes: the same picture as today to within 0.5 %.
- **Software times fall to less than half on two of the three replacement maps** and about half on the third's heaviest view. No gain is claimed for a graphics card.

## Pictures

`sheet.jpg`: the second player's view, today, the front row alone, as built. The world is frozen, so only the shade differs. The "as built" column was made in the running page by giving the second view the batches and cascades the rule gives it, before the rule itself was written; the built rule was then run for the times below, not photographed. Changed pixels of the second view, in percent (4 of 255 or more):

| Sun | Place | Front row alone | Rest far off only | Rest everywhere, light shapes |
|---|---|---|---|---|
| 6.5° | Market Town, at the edge | 33.0 | 32.6 | **0.5** |
| 6.5° | 15 m in | 6.9 | 6.8 | **0.0** |
| 6.5° | 30 m in, looking back at the forest | 28.0 | 19.4 | **0.1** |
| 6.5° | Backwoods, 30 m in, looking back | 7.8 | 1.1 | **0.0** |
| 31° | Market Town, at the edge | 1.1 | **1.1** | 1.2 |
| 31° | Backwoods, at the edge | 2.0 | **2.0** | 0.2 |
| 31° | Backwoods, 30 m in, looking back | 6.8 | **1.5** | 1.4 |
| 62° | Backwoods, 30 m in, looking back | 3.6 | **0.5** | 0.5 |
| 62° | Market Town, 30 m in, looking back | 6.2 | **0.6** | 0.6 |

Bold: what the rule does. The first player's view changes by 0.02 % or less, but for one place where today against today differs as much (0.13 %).

**How far in the shade reaches,** by the trees' heights and the sun, nothing in the way: 72 m on Backwoods at 6.5 degrees, 20 m at 31, 2 m at 62.

**St. Jasper's and Sunstone Crag** have no such trees round them: nothing changes there. So the pictures are of Market Town and Backwoods. The low suns among today's wooded maps: Norman Shores (sunset), Fernwood Moon (dusk), Iron Coast's north side (sunset).

## Times, software, a picture of both views

Milliseconds, middle of four, three places each.

| | Before | Now |
|---|---|---|
| `step_temple` replacement | 9,500; 9,370; 8,450 | 3,550; 3,810; 3,380 |
| `jungle_steps` replacement | 3,770; 6,080; 2,550 | 2,530; 2,690; 2,220 |
| `vinefall_sanctum` replacement | 6,500; 4,280; 3,750 | 2,780; 2,610; 2,940 |
| Backwoods, sun at 62° | 2,000; 3,520; 2,280 | 1,990; 2,660; 2,430 |
| Backwoods, sun at 6.5° | 9,950; 12,220; 11,450 | 8,400; 12,020; 10,920 |

At a low sun hardly anything is saved: that is the price of the right picture.

## How it is built

The further views take the first view's still batches of the border's trees. Those behind the front row carry a mark (`behindRow`), and a further view's cascade asks the sun's height for it (`rowCasts`, `shadowCasters.ts`; `ROW_SUN` 28 degrees). Undergrowth casts in a further view from the front row only. With a day cycle the change comes once as the sun passes 28 degrees.

Tests: `forestShadows.test.ts`, two new (the first view's batches unchanged; the cascades by the sun's height); 102 in the files that touch it. Not yet run: the browser flows, and the draw counts of the second view (a second run is queued).
