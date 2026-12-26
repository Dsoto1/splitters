# Campus session, 26 December 2026: steps 37 to 39 on main, and a person on the red tower's platform

Two looks, no change to anything. The map is lane A's since `ebd931bd0`.

## 1. Steps 37 to 39 on main

Main `ebd931bd0`, map content `de9c985e4a38`, 15:00, 73 pictures each on Low and High. **Nothing is wrong that has to be mended.**

- **Back doors:** all seven hang open in their frames, seen from outside and inside. None blocks its way, none stands in furniture.
- **Harlan Pryce,** walked from the drive through the arch, all three floors, both upstairs homes and the west stairs: the cobbles run up to the arch, the sofas stand with their backs to the walls, the hallways and rooms are clean.
- **Belfry:** the corner posts cover the plinth all round, inside and up to the top. From the parade ground it cannot be made out: the halls and trees stand before it, at best the top 20 cm clear them.

One small thing at the low west wing's front arch, left side (about -140, -68): two short ends side by side, one pale, one red, about 60 cm high. **Corrected later the same day:** they do not stand free on the grass, they are the ends of two foot bands against the corner post. Which ones, and a one-block cure: [`west-wing-foot.md`](west-wing-foot.md).

## 2. A person holding the red tower's platform

On the copy of [`COURSE-AND-TOWER.md`](../../map-briefs/st_johns/COURSE-AND-TOWER.md), straight lines from the eye to head, chest or hip; no spread, no shots through thin boards.

![The platform's reach from above](platform-from-above.jpg)

**In short: the platform is strong against the west side's starts, but not more than the open field already is, and nearly everyone who can be hit can hit back.**

| Place, stance | Starts hit, of 41 | within 62 m | within 120 m | Ground hit | Shot back at from | nearest |
|---|---|---|---|---|---|---|
| By the drop, standing | 14 | 4 | 8 | 45 % | 44 % | 5 m |
| crouching | 11 | 3 | 5 | 35 % | 36 % | 5 m |
| lying | 12 | 3 | 7 | 35 % | 35 % | 11 m |
| South corner, standing | 13 | 3 | 7 | 44 % | 44 % | 5 m |
| crouching | 8 | 1 | 2 | 26 % | 34 % | 5 m |
| lying | 9 | 2 | 3 | 31 % | 31 % | 11 m |
| North corner, standing | 17 | 5 | 9 | 45 % | 45 % | 4 m |
| crouching | 9 | 0 | 1 | 29 % | 40 % | 5 m |
| lying | 11 | 2 | 3 | 27 % | 26 % | 11 m |
| Head of the stairs, standing | 17 | 5 | 9 | 43 % | 43 % | 8 m |
| crouching | 2 | 2 | 2 | 9 % | 21 % | 12 m |
| lying | 5 | 0 | 0 | 11 % | 10 % | 57 m |

The table is with list 208. Without it: standing one start more by the drop and at the south corner, one less at the head of the stairs; everything else is the same. "Ground" is the share of all ground a body can stand on, 105,000 m².

- **Who is hit:** nine of the west side's twelve starts, at 22, 38, 42, 46, 58, 80, 96, 114 and 159 m; of the east side's twelve only four, from 276 m on; five of the seventeen shared ones, from 106 m on.
- **The ways out** (first 30 m): from seven of those nine west starts 98 to 100 % of the way lies open to some place up there, from the other two 90 %. So leaving is no safer than arriving.
- **Is that new?** Hardly. Those starts stand on the open field: a person standing anywhere on it hits 7 to 9 of the same twelve today, 9 at the middle place.
  What the platform adds is boards and rails to duck behind and a single stair to watch.
- **Hitting back:** standing or lying, there is almost no ground the holder reaches that cannot reach the holder (1 to 3 % of what is hit). Crouching behind the front rail is worse for the holder: seen from more ground than can be hit from there.
- **Getting there unseen:** a strip on the street side of the field, about 55 m long and 14 m wide, is hidden from a standing holder. It leads from the north along the fence to the tower's foot.
- **The start picker** counts only enemies within 50 m in sight. It steers away from the four nearest starts while somebody is up there, not from those at 58 to 114 m.

### List 208 brings little

Unmoved, the start is hit from 3 of the 12 places and stances, at 16 m; moved, from 2 of 12, at 22 m. The new place hides chest and hip; the head stays in sight from the north corner and from the head of the stairs.
**This corrects my page of last night,** which called a standard body there hidden. I would leave the list out.

`scripts/platform-reach.mts <tree> <out.json> <label=map>`, labels `without` and `with`; then `scripts/platform-draw.py <without.json> <with.json> <out.jpg>`.
