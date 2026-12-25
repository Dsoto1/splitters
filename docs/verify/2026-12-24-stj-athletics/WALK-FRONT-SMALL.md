# The chapel and the nine front buildings from the small body's height

25 December 2026, Athletics session, for lane B's lead. **Nothing here is on the map.** Two sessions had already walked these buildings room by room today: Architecture (`WALK-FRONT.md`, the nine) and the campus
session (`2026-12-25-chapel-walk`, `2026-12-25-front-on-main`). This page adds only what theirs don't mention: the view of the smallest body, 1.25 m above the floor, and from one house to the next.

**Nothing has to come off the map.** Three things are new, all small. Nothing is missing in `backdoors`: all seven leaves stand in their frames.

![The three finds, High and Low](pictures/42-front-small-body.jpg)

| | Where | What one sees | Cure | Price |
|---|---|---|---|---|
| 1 | **The old parish church's belfry,** all four corner posts, 45 cm up from the ground | Little boards seem to lean on the posts' feet: the ends of the plinth stand 3 cm out of the posts | The posts 4 cm thicker on their outer sides: [`steps-front-belfry.json`](steps-front-belfry.json), 8 steps, `SEED=234` | nothing |
| 2 | **The chapel,** beside both stair turrets, at the wall's foot near (−36.5, 0, 60.2) and mirrored near z 51.8 | A light stub of skirting where the walls on either side have none, brightest on Low | It is the end of the front piece's own wall, 45 cm of it left uncovered. The campus session's piece, so theirs to choose | not worked out |
| 3 | **Rooms with light-coloured boards, on Low only:** cottage, long house, rectory | Walls that face the sun look like another paint. The cottage's blue boards turn cream (hue 180° on High, 53 to 66° on Low), beside blue walls in the same room | Low draws no sun shadows, so the sun shines on walls indoors. Same cause as the light lines on Harlan Pryce's pilasters: lane A's | not worked out |

I would take 1 with the next small landing, give 2 to the campus session for whenever the chapel is touched again, and add 3 to the lines lane A already gets.

## The belfry's list, checked

| What | Result |
|---|---|
| The steps | none refused, on main 75f2e3057 and on main with `walk` and `backdoors` |
| Counts, before and after | 2,791 blocks, 74 dynamic, 1,444 props, 120 kinds, 221 lights, 258 tiles, the same |
| Flickering surfaces | none, before and after |
| Narrow gaps | 458, the same ones |
| The bots' 1,888 ways | each exactly as long |
| Pictures | six views, before and after, High and Low, all looked at |

**Its flaw:** from inside, the post shows as a fine pale line at the doorway's edge.

## What I did

- **Ground:** main 75f2e3057 with `walk` (159) and `backdoors` (226), so that nothing already mended comes up again. The front doors' new paint is not in the pictures: it is a patch, not a step.
- **Views:** 363, each on Low and High at 15:00, all 726 looked at on contact sheets and larger where something caught the eye. The standpoints were picked by a script so that together they see most of each
  building: 82 to 92 % of the wall, floor and furniture surface in the nine, **only 59 % in the chapel,** where its count also takes in the outside and the hollows of the towers.
- **From house to house:** seven of the 19 doorways look out into the open. In front of the other twelve, at the church, the health centre and the hall, the doors are shut in the pictures; there I had the
  views from the ground just outside.

## Seen, and others have it

- **Two drives end square in the grass,** behind the health centre and behind the long house. In the finished set the stage `roads` shortens the first and lays the second elsewhere.
- **The scratched white lining of the front doors** on High goes with `patches/painted-door.patch`.
- **The thin light lines** beside the health centre's and the hall's pilasters on Low: lane A's, as at Harlan Pryce.
- **Trees with hanging vines** by the rectory: place 9 of Architecture's second walk.

## Left as it is

- White kitchen units, cupboards and bookcases show strong grain on High, like limed wood. It is the kits' own wood, on every map.
- On every dining table stands a plain black cube. It belongs to the table's model.

## Not proven

Software pictures, no real graphics card or phone. The belfry's list has not run the full test suite, and nobody has measured draws or times with it; by the counts nothing changes. No walks were
done: Architecture's 980 of 980 stand for these buildings. The post office is not on main's map, so it is not in here.
