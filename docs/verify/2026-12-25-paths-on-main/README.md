# The joined paths, looked at on main

25 December 2026, campus session. Lane A's joined paths and the one lamp post that moved with them (step 36) are on main: `811eeb23ce`, map content `92cfaa1dd884`. I drew the same 36 views before (main `75f2e3057a`) and after, on High at 15:00: nineteen at the sixteen places where paths and roads meet, ten of ways past doors, seven of lamps. I looked at every pair.

![Six of the pairs, High, 15:00](paths.jpg)

**Right, all of it:**

- **The roads run level** where a drive or a walk joins them: Tamarack Street no longer drops out of sight, the hump by Harlan Pryce's walk is gone.
- **Corners and crossings are whole:** no wedge of grass, no edge line across another road, no doubled dashes.
- **Drives and walks run into the road** with rounded corners in place of square ends beside it.
- **Stone on stone:** the dark lines through the courses are gone.
- **Doors:** the ground still meets every way in as it did.
- **Lamps:** all stand on grass, clear of the new corners.

**Two things that are not the joins':**

- **The road in the south-west corner has a small kink in its outer edge**, near (−199, −84). It comes from the road's own points in the map: the last but one lies about 2 m further in than the line between its neighbours. It was there before. One step for the grounds list; nothing built.
- **A thin pale line on the lawn** in the second pair is the map's edge at x = −200. That camera stands outside it. From inside, five views on High and five on Low show no line.

**The before and after pictures differ in one more thing:** between the two commits the walk's landing (step 35) came on the map as well. It touches none of the places shown here.

Six of them once more on Low by day and on High at night: the same, nothing wrong. How bodies walk over the places is in [the page on the joins](../2026-12-25-path-junctions/README.md).

## The chapel's skirting stub (from the Athletics session's walk)

Beside each stair tower in the chapel, at the foot of the wall at x = −36.5, 45 cm of pale skirting showed (z near 51.8 and 60.2), where the walls on either side have none. On the landing above, a stone jamb covers exactly that strip; downstairs it was missing. [`patches/chapel-skirting.patch`](../../map-briefs/st_johns/patches/chapel-skirting.patch) lets both jambs start at the floor instead of 4 m up. Two numbers a jamb, no block more, nothing changes outside. It rides with the third set of pieces.

Checked on main's map: no two faces in one plane, 1,888 of 1,888 ways for bots (one way to a pickup is 3.8 m longer, no other changes by half a metre), both corners and the landing looked at on High and Low. The pieces' own test files hold.
