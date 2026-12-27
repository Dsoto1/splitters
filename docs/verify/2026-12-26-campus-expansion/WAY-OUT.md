# How each part comes out again

27 December 2026, St. Jasper's helper session (lane A). For the two landing candidates: a) `wip/stj-rooms-20261226` (planting, west door, camp and vessel kit), b) `wip/stj-grounds-20261226` (a, the looks, the street lamps, the lit glass, the cannon, the refectory's banners).

**In short:** every part comes out with an ordinary commit on top, no history rewritten. What is only on the map comes out by laying the other steps again; tried for each, about 20 seconds.

## Why the map isn't simply reverted

Each step stamps the map's version, its content hash and its date into the same lines. So `git revert` of a step is clean only for the newest one (now 93); for an older one it stops in `maps/st_johns.json`. The steps are lists, and laid again with the same seeds they give the same map: all of them on main's map give the branch's map exactly, but for the stamp.

`SEED=<seed> node --experimental-transform-types --no-warnings tools/maps/apply-steps.ts <map> <copy> <list>`, one after the other, the lists in docs/map-briefs/st_johns, from the map of main as it was before the landing:

| Step | Seed | List |
|---|---|---|
| 86, planting | 244 | `steps-86-course-planting.json` |
| 87, west door | 245 | `steps-87-harlan-pryce-west-door.json` |
| 88, stone | 246 | `steps-88-stone.json` |
| 89, lawn | 247 | `steps-89-lawn.json` |
| 90, chapel | 248 | `steps-90-chapel.json` |
| 92, street lamps | 250 | `steps-92-street-lamps.json` |
| 93, the two cannons | 251 | `steps-93-cannons.json` |

## Tried, on throwaway copies

| Out | Laid again | What differs from the whole map | Loads |
|---|---|---|---|
| the planting | 87, 88, 89, 90, 92, 93 | 122 things and 3 paths fewer, 24 older ones back, 3 as before | yes, no error, the two remarks it always had |
| the west door | 86, 88, 89, 90, 92, 93 | 81 things and 3 paths fewer, 7 back, 2 paths and one wing as before | the same |
| the looks | 86, 87, 92, 93 | 97 blocks and props, 11 set pieces, 3 structures and the ground wear what they wore | the same |
| the street lamps | 86, 87, 88, 89, 90, 93 | the 20 old lamps back in place of ours | the same |

## The rest

- **The west door's choice in the hall's piece** (`content/setpieces/campus.json`) may stay when the door goes: nobody uses it then.
- **The camp and vessel kit** is one merge, 35d60e22f. On candidate a) `git revert -m 1 35d60e22f` goes without a conflict. What stays is its line in CHANGELOG.md: that file joins both sides' lines, so a revert doesn't take a line out; delete it by hand. Otherwise the tree is exactly the one without the kit. Once b) is in as well, the same revert stops in two written files, `tools/content/kitprops.mjs` and `tools/content/test/kitprops.test.mjs`: the names of all kinds stand there in one line, and the lamps' and the cannon's stand in it too. Take the kit's names out of those lines by hand. The generated files it also stops in are written anew by `pnpm content:rebuild`. No map and no old id uses the kit.
- **The cannon** (4decec697, then 54f4f80c1), **the banner lamps' and globes' glass** (6e462503b), **the posts' iron** (0d1e513af), **the refectory's banners** (5816ee930): each reverted on b)'s merged state (0e0b06dfc) without a conflict. Then `pnpm content:rebuild`, and look whether its line is still in CHANGELOG.md.
- **The two cannons on the campus** (step 93, a810b7607) are the newest step: a plain `git revert` takes them back, tried, and gives exactly the state before. The cannon as a piece goes only after that.
- **The three street lamps** go only after step 92 is out of the map.
