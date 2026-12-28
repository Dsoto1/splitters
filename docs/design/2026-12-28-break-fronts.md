# Walls with a front break too (BREAK-FRONTS)

Lane A, helper 3, 28 December 2026. The owner, 29 November: "i set a classroom wall to destructible and shot explosives at it and nothing happened". A plan first, then what was built of it (at the end).

**What I found**

1. One line keeps these walls out: `breakWallEdges` (map/geometry.ts) passes over a side whose piece has a facade. The checker only repeats it as a warning. Of all our maps only the coverage map marks walls, two pieces, none with a front.
2. There are three kinds of front. **Boxes** (Collegiate, concrete, Gothic and the like, and the frames round openings): made for each side of a cell, 8 to 16 cm before the wall. **Models** (brick, plaster, storefront, hull, glass, neon): panels 2.67 m wide and 4 m high, drawn as copies, 32 cm before the wall, open behind. **A building's trim** (plinths, string courses, cornices on a set piece): boxes that may run along a whole side of the house. Only this last kind spans more than the wall that breaks.

**What I would build**

3. The wall's section takes its front with it: its boxes and panels carry the section's number, as a side's trim does today. So play draws them apart from the level, beside the standing wall. What stands over the roof line, and the columns on a building's corners, stay with the level: the wall left over the hole and at its ends holds them.
4. The hole is today's, worked out from the wall's name. Every front box is cut by the same hole; what lies outside it stays, in its own material. The front has the same ragged teeth in its own material, so the hole goes clean through both. A deep piece that stops you (a plinth, a buttress) is cut and stops you alike; a buttress whose middle is outside the hole stays whole.
5. **A trim piece longer than the wall** is first cut at the wall's two ends. The part before the wall goes with it, the rest stays in the level, in the same place and with the same texture. This happens only on a map with a marked wall.
6. A model front is cut the same way: the panels' triangles are clipped to the hole's outline while the match loads, for marked walls only. Round the hole stands a 32 cm deep edge in the front's own material (brick, plaster, metal), with the teeth, so nobody looks into the hollow behind the panels. Their window panes go with them.
7. Chunks fly in both colours, the wall's and the front's, as many as today. Back whole at the next round. Health, explosives by default, 64 walls a map, what is sent over the network and the map file stay as they are. Rounds, sight and bodies pass the hole; bots still go round it, as today.
8. MapMaker's orange mark moves out onto the front, where one can see it, and the warning "a faced piece's walls stay solid" goes.

**How I would prove it**

9. Over all maps: the boxes that are drawn, that collide and that the bots' ground is made from, compared one by one with today's main. All equal, but for walls marked behind a front, which no map of ours has. Without a marked wall the new code isn't reached, so nothing gets slower.
10. Tests for each kind of front: the hole goes through both at the same place, a body and a round pass it, the ends still stop them, all whole again next round, and a trim piece of three walls' length broken in its middle. Pictures from outside and inside, whole and broken, on High and Low: a Classroom Bay in fieldstone, brick, plaster and concrete, and a trimmed house.

Order, a commit each: box fronts, long trim, model fronts, MapMaker's mark. The coverage map gets a marked wall with a front.

## What was built (28 December 2026)

Points 3, 4, 7, 8 and 9, and 10 for fronts of boxes. Model fronts (6) come later, on their own.

- **Fronts of boxes break with their wall**, one hole through both (`sim/breakWalls.ts` `frontRemains`). Changed after looking at the pictures: a window's frame, jambs, sill and head go with the window (they hung over the hole as stubs), and a wall clad twice (a half-timbered house's stone storey) breaks in the cladding that shows.
- **Their numbers come after all the others.** Sections are known between a page and its host by their place in the list, so the walls older builds know keep theirs, and the 64 a map plays take those first. A page that hears of a number it doesn't know does nothing with it.
- **Point 5, the long trim, has nothing to build.** That trim is only on structures from the structure designer, and their walls are blocks, which don't break: no wall that can break has it in front. What came up instead: "Breakable walls" could be ticked on all of those (every structure in our maps) and on 52 shipped set pieces, and then nothing broke and nothing said so. The checker says it now, with what to do instead.
- **Model fronts** (brick, shopfront, plaster, hull, glass, neon) stay solid; the warning names the facade. The other walls of such a piece break now.
- **The mark** in MapMaker is on the front, clear of a plinth and a string course.
- **The coverage map's** admin bay is marked (its front is collegiate stone); the coverage flow blows it open.

**All 90 maps, compared with main e7aac62e4:** colliding boxes (180,367; the bots' ground is made from these), drawn boxes (167,877), wall sections, model fronts and the checker's words are the same. (Taken before the coverage map was marked.)

**Looked at:** nine facades and a house of two storeys on High, whole and broken, from outside, from the side and from inside; the fieldstone and the concrete classroom on Low too. Not tried: Medium, a phone, a graphics card (these pictures are drawn in software), and a match between an old page and a new host.

![The fieldstone classroom on High: whole and broken, outside, inside, from the side](2026-12-28-break-fronts/fieldstone-high.jpg)
![The same on Low](2026-12-28-break-fronts/fieldstone-low.jpg)
![Half-timbered on stone, clapboard, collegiate stone, broken](2026-12-28-break-fronts/timber-clapboard-stone.jpg)
![MapMaker's mark on the fronts; the brick one, which can't break, has none](2026-12-28-break-fronts/mark.jpg)
