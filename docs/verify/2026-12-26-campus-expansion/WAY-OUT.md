# How each part comes out again

27 December 2026, St. Jasper's helper session (lane A). For the approved campus on `wip/stj-rooms-20261226`: planting and west door, the camp and vessel kit, the looks, the 20 street lamps. (The owner's yes: 13:01 UTC; the looks 12:09.)

**In short:** every part comes out with an ordinary commit on top, no history rewritten. What is only on the map comes out by laying the other steps again; tried for each, about 20 seconds.

## Why the map isn't simply reverted

Each step stamps the map's version, its content hash and its date into the same lines. So `git revert` of a step is clean only for the newest one; for an older one it stops in `maps/st_johns.json`. The steps are lists, and laid again with the same seeds they give the same map: all six on main's map give the branch's map exactly, but for the stamp.

`SEED=<seed> node --experimental-transform-types --no-warnings tools/maps/apply-steps.ts <map> <copy> <list>`, one after the other, the lists in docs/map-briefs/st_johns, from the map of main as it was before the landing:

| Step | Seed | List |
|---|---|---|
| 86, planting | 244 | `steps-86-course-planting.json` |
| 87, west door | 245 | `steps-87-harlan-pryce-west-door.json` |
| 88, stone | 246 | `steps-88-stone.json` |
| 89, lawn | 247 | `steps-89-lawn.json` |
| 90, chapel | 248 | `steps-90-chapel.json` |
| 92, street lamps | 250 | `steps-92-street-lamps.json` |

## Tried, on throwaway copies

| Out | Laid again | What differs from the whole map | Loads |
|---|---|---|---|
| the planting | 87, 88, 89, 90, 92 | 122 things and 3 paths fewer, 24 older ones back, 3 as before | yes, no error, the two remarks it always had |
| the west door | 86, 88, 89, 90, 92 | 81 things and 3 paths fewer, 7 back, 2 paths and one wing as before | the same |
| the looks | 86, 87, 92 | 97 blocks and props, 11 set pieces, 3 structures and the ground wear what they wore | the same |
| the street lamps | 86, 87, 88, 89, 90 | the 20 old lamps back in place of ours | the same |

## The rest

- **The west door's choice in the hall's piece** (`content/setpieces/campus.json`) may stay when the door goes: nobody uses it then.
- **The camp and vessel kit** is one merge, 35d60e22f, and one commit after it that puts the cover of five pieces right. Take the later one (29cd486cc) back first, that goes without a conflict; then `git revert -m 1 35d60e22f`. That stops in two written files, `tools/content/kitprops.mjs` and `tools/content/test/kitprops.test.mjs`: the names of all kinds stand there in one line, and the lamps' stand in it too. Take the kit's names out of those lines by hand. The two generated files it also stops in (`palette.json`, `propContacts.generated.ts`) are written anew by `pnpm content:rebuild`. Its line in CHANGELOG.md stays (that file joins both sides' lines): delete it by hand. No map and no old id uses the kit.
- **The posts' iron** (0d1e513af): reverted on the merged state without a conflict. Then `pnpm content:rebuild`, and look whether its line is still in CHANGELOG.md.
- **The three street lamps** go only after step 92 is out of the map.

## What is left out here, and how it comes back

Four things stood on this branch and are out again until the owner answers. Each went out as a commit of its own; reverting that commit brings it back, in this order:

| What | Bring back with `git revert` |
|---|---|
| the cannon as a piece | 18f86a115 |
| the lit glass of the banner lamps and the pier's globes | 8e1ebdc99 |
| the refectory's own banners | f218e0bfc |
| the two cannons on the map (step 93, seed 251), after the piece | 52964a3b2 |

Tried on 29cd486cc, one after the other, as computed merges in Git's own store: none stops, and the tree is then the one of `wip/stj-grounds-20261226` but for the five corrected camp pieces. Afterwards: `pnpm content:rebuild`; in CHANGELOG.md the street lamps' line may stand there twice, the shorter one goes; the pages about the four come back by reverting the commit that took them out (its title begins "Pages: only what this landing holds").

Whole, with its pages and pictures, all of it stands on `wip/stj-grounds-20261226` 28061b86a.
