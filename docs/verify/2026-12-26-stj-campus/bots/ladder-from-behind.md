# A ladder taken from behind (LADDER-FROM-BEHIND): the finding, for lane A

Code of main 0a1c9dbe3e. Nothing is changed; the path and link code is lane A's. `ladder-behind-test.patch` holds one small test that fails today (`git am`).

## What happens

St. Jasper's gym gallery ladder (152.45, 0, 5.05; 4 m) has open space behind its rungs, under the ledge it leads to. A bot alone, sent up from there, isn't up in 25 seconds. Every three seconds the same:

1. Its route is right: out past the rungs to the foot (151.75, 5.40), then up.
2. Still at the rungs (x 152.2 to 152.3) it is within 0.45 m of the foot, and the foot counts as reached.
3. It is sent for the top, which lies behind it, before it has turned round. A ladder takes only somebody who faces it within 60 degrees (`LADDER_FACING`), so it walks back in through the rungs and pushes on under the ledge until it is called stuck.

In a match it also happens from the front, at the ladder's edge: the finished campus, CTF seed 3, bot 1, 148.45 s, foot reached at (152.04, 5.68), 0.63 m to the side of the rungs, where the ladder takes hold up to 0.65 m. It walks past and hangs behind the rungs for 7.8 s.

## Which line

`followPathNow`, the loop over corners: `d < CORNER_RADIUS` (0.45 m), not `past`. Of 1,655 feet reached in the count below, 7 were by `past`. (My first message named `past`; that was wrong.)

Two things meet there:

- **The foot is not where the link puts it.** `ladderLinks` puts it 0.7 m straight out from the rungs. Where the navmesh doesn't reach that place, the link is joined to its nearest point, which can be to the side: 0.35 m at both gym ladders, 0.3 and 0.34 at Grand Marquee's, 0.4 at one of Maple Court's, 0.8 at two of Iron Tide's, 1.06 at one of Iron Maw's.
- **"Reached" asks neither for the side nor for the front.** 0.35 + 0.45 m is 0.8 m to the side; the ladder takes hold up to 0.65.

## How often: 27 public maps with ladders, Team Deathmatch, 3 seeds each (81 matches, 32 bots, five minutes)

| | |
|---|---|
| feet reached with the climb next | 1,655 |
| further to the side than the ladder takes hold | 41 (Grand Marquee 31, St. Jasper's 5, Maple Court 2, Saltmarsh 2, Sandfall 1) |
| bots hanging behind the rungs from this fault | 0 |

On today's maps it is rare: none in these 81 matches, one in an earlier 64 on St. Jasper's (seed 15, bot 3, 14 s). On the finished campus it is not: 29 bots in 27 of 80 matches, half of them 3 s or less. Where a wall stands behind the rungs the shifted foot costs nothing: single bots from every side of Grand Marquee's two and Iron Maw's were up in under 5 s.

Something else the count found, not this fault: eleven bots stood still halfway along a ladder for one to three seconds longer than the climb takes (Pantry Raid 6, Sandfall 5). The two traced: one fighting while on the rungs, one coming down with somebody below it.

## For the mend (a thought only)

For a corner whose next leg is a ladder up: reached only in front of the rungs and within their width, and heading for the rungs themselves, not for the shifted foot. Then no turn is lost under the ledge.

## Scripts

`ladder-matches.mts` (the count), `ladder-table.mjs` (its table), `ladder-feet.mts` (each foot's shift), `ladder-climb.mts` (one bot from twelve sides).
