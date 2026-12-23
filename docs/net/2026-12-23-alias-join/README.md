# A newer page joins an older host: whose pieces does it play? Real pages, 2026-12-23

The campus session, for both lanes: the browser look at ALIAS-ON-JOIN that GPT asks for before the first piece is replaced. Lane A's repair
(`wip/fix-alias-on-join` 9afbcbae1) beside main 0405fcfc8. Two real pages, a host's and a friend's, over a real data link on one
machine, software drawing. Evidence only: no file of lane A's was touched, no map of ours changed.

![The same match: the host's page, the friend's on main, the friend's with the repair](sheet.jpg)

## In short

- **With the repair a newer friend plays what the host plays:** the host's pieces, drawn and solid, and the host's ground. Every number
  below is the same on both pages, and the same as when neither page is newer.
- **On main the newer friend plays their own replacements.** Where the host has a big armchair they see a small one and walk 22 to 33 cm
  further in. While they push on, the host puts them back 30 times a second and the picture ends inside the small chair. Rounds that miss
  the small chair fly on in their picture, though the host's big one has stopped them: 6 of 10 holes were taken away again, 3 moved.
- **Boxes alike is enough for walking, not for shots.** At the cupboard nobody notices a difference on foot (0.0 cm from every side). But
  a round is stopped by the drawn shape, not by the box: on main 141 of 1,740 rounds along it are stopped on one page only.
- **The other way round, an older friend at a newer host, is right on main already and stays right:** the friend's page plays the pieces
  and the ground the host sends.

## What was newer

No such replacement exists yet, so one page of the two was made newer for the test: its scripts were changed on their way into it. It has
two pieces more in its table of replacements, and it lays the ground 35 cm under a floor's rim where today's build lays it 5 cm under. The
map is a small new one made in MapMaker's page ([join-map.json](join-map.json)): the two pieces, and a floor with ground raised over its rim.

| | The older page has | Boxes (width x depth x height) | The newer page plays | Boxes |
|---|---|---|---|---|
| Clearly different | `prop.hm_armchair` | 157 x 120 x 104 cm | `kit.sofa.armchair` | 90 x 76 x 85 cm |
| Alike | `prop.hh_cupboard_drawers` | 95 x 65 x 90 cm | `kit.cabinet.sink_mirror` | 95 x 65 x 90 cm, and a mirror over it |

## A newer friend at an older host

| | Main | With the repair | Neither page newer |
|---|---|---|---|
| Armchair: the host plays / the friend plays | `prop.hm_armchair` / `kit.sofa.armchair` | `prop.hm_armchair` / the same | `prop.hm_armchair` / the same |
| Armchair: rests, from south or north, cm | 102 / 79.9 | 102 / 102 | 102 / 102 |
| Armchair: rests, from west or east, cm | 120.6 / 87.3 | 120.6 / 120.6 | 120.6 / 120.6 |
| Armchair: drawn while pushing on, from south; from west, cm | 22.4 to 37.3; 39.1 to 46.2 | 102; 120.6 | 102; 120.6 |
| Armchair: moved by a correction, at most, cm | 26.1 | 0 | 0 |
| Armchair: rounds along it stopped on the host only / the friend only / both, of these over 1 cm apart | 1,548 / 432 / 1,035, 1,035 | 0 / 0 / 2,583, 0 | 0 / 0 / 2,583, 0 |
| Armchair: ten real rounds, hole to surface | 0 to 293 cm; 1 stay, 3 moved, 6 taken away | 0 to 0.1 cm; 10 stay, 0 moved, 0 taken away | 0 to 0.1 cm; 10 stay, 0 moved, 0 taken away |
| Cupboard: the host plays / the friend plays | `prop.hh_cupboard_drawers` / `kit.cabinet.sink_mirror` | `prop.hh_cupboard_drawers` / the same | `prop.hh_cupboard_drawers` / the same |
| Cupboard: rests, from south or north, cm | 74.6 / 74.6 | 74.6 / 74.6 | 74.6 / 74.6 |
| Cupboard: rests, from west or east, cm | 89.5 / 89.5 | 89.5 / 89.5 | 89.5 / 89.5 |
| Cupboard: drawn while pushing on, from south; from west, cm | 74.6; 89.5 | 74.6; 89.5 | 74.6; 89.5 |
| Cupboard: moved by a correction, at most, cm | 0 | 0 | 0 |
| Cupboard: rounds along it stopped on the host only / the friend only / both, of these over 1 cm apart | 80 / 61 / 1,599, 926 | 0 / 0 / 1,679, 0 | 0 / 0 / 1,679, 0 |
| Cupboard: ten real rounds, hole to surface | 1.4 to 3.1 cm; 6 stay, 4 moved, 0 taken away | 0 to 0.1 cm; 10 stay, 0 moved, 0 taken away | 0 to 0.1 cm; 10 stay, 0 moved, 0 taken away |
| Ground: points that differ | 45 of 6,561, up to 37 cm | 0 of 6,561 | 0 of 6,561 |
| Standing at the floor's rim, height in cm | 3.9 / -6.2 | 3.9 / 3.9 | 3.9 / 3.9 |

"Rests" is where the friend stops walking straight at the piece, from its middle to theirs: the host's match first, then the friend's own
prediction with the host's corrections held back. "Drawn" is where the friend's page draws them in 0.9 s of pushing on, corrections let
through (54 pictures). On main that is deeper in than their own prediction would ever go: the page eases every correction over 100 ms, the
next one comes after 33, and the steps pile up. "Rounds along it" are 5,568 rays of the game's own shot test from two sides, 2 cm apart
across and 4 cm in height. The ten real rounds are a pistol's from 3 m, at the piece's edges and middle: how far the hole the friend's page
draws is from the nearest surface the match names for that round, and what the page then did with the holes.

## An older friend at a newer host

| | Main | With the repair |
|---|---|---|
| Armchair: the host plays / the friend plays | `kit.sofa.armchair` / the same | `kit.sofa.armchair` / the same |
| Armchair: rests, from south or north, cm | 79.9 / 79.9 | 79.9 / 79.9 |
| Armchair: rests, from west or east, cm | 87.3 / 87.3 | 87.3 / 87.3 |
| Armchair: drawn while pushing on, from south; from west, cm | 79.9; 87.3 | 79.9; 87.3 |
| Armchair: moved by a correction, at most, cm | 0 | 0 |
| Armchair: rounds along it stopped on the host only / the friend only / both, of these over 1 cm apart | 0 / 0 / 1,467, 0 | 0 / 0 / 1,467, 0 |
| Armchair: ten real rounds, hole to surface | 0 to 0.1 cm; 10 stay, 0 moved, 0 taken away | 0 to 0.1 cm; 10 stay, 0 moved, 0 taken away |
| Cupboard: the host plays / the friend plays | `kit.cabinet.sink_mirror` / the same | `kit.cabinet.sink_mirror` / the same |
| Cupboard: rests, from south or north, cm | 74.6 / 74.6 | 74.6 / 74.6 |
| Cupboard: rests, from west or east, cm | 89.5 / 89.5 | 89.5 / 89.5 |
| Cupboard: drawn while pushing on, from south; from west, cm | 74.6; 89.5 | 74.6; 89.5 |
| Cupboard: moved by a correction, at most, cm | 0 | 0 |
| Cupboard: rounds along it stopped on the host only / the friend only / both, of these over 1 cm apart | 0 / 0 / 1,660, 0 | 0 / 0 / 1,660, 0 |
| Cupboard: ten real rounds, hole to surface | 0 to 0.1 cm; 10 stay, 0 moved, 0 taken away | 0 to 0.1 cm; 10 stay, 0 moved, 0 taken away |
| Ground: points that differ | 0 of 6,561 | 0 of 6,561 |
| Standing at the floor's rim, height in cm | -18.9 / -18.9 | -18.9 / -18.9 |

## What it doesn't show

- A real line between two homes: both pages ran on one machine. While the walking was measured neither page drew its scene, so both ran at
  full rate; the pictures were taken with drawing back on.
- Vehicles. The repair keeps the host's props, tiles and ground, but a retired vehicle still becomes its replacement on the friend's page,
  since a newer build has nothing left of the old one. GPT's line asks for vehicles too, so that part stays open by lane A's choice.
- A newer page that no longer has the old piece at all: it would have to turn the friend away, and loading the page again wouldn't help,
  since the older page is the host's. Lane A's rule covers it: a retired piece's files stay as long as a host that still plays it may be
  joined.

Script: [alias-join.mjs](alias-join.mjs) (about two minutes a case). No page error in any run.
