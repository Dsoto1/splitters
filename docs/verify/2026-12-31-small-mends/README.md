# Small mends, 31 December

## Lantern Hall's roof (ROOF-MARKS)

![Before on the left, after on the right; High above, Low below](lantern-hall-roof.jpg)

- **The pale gap beside the spire.** The spire's back was cut along one straight line from the ridge to the eave, but the ridge roof under it
  bends where its eave flares out. An 8 cm wedge stood open there. The spire is now cut along the roof's real line (`overRidge`, both spires).
- **The pale dashes at the hip end.** The hip end stands up to 7 cm over the ridge roof it meets, and nothing closed the step. It has a face now.
- **Test:** `tools/content/test/roofSeams.test.mjs`, 3 cases; all 3 fail on the old pieces.
- **Not mended: the dark line round the stairwell on the coverage map, 4 m up.** Seen from inside. The Spiral Stair tile's wall is made of
  rings, one on the other; the rings with the doorway and the full rings are cut into flat faces at different angles, so they don't
  line up and leave a thin ledge at 2.5, 4 and 6.5 m (read from the tile's numbers, not tried). The campus uses another stair there. Proposed: a full ring made of
  the doorway ring's own faces plus the piece over the door.
- Also there before and after: thin red dashes at the wall's corner on High (left edge of the second row). Not looked into.

## Looked at and left

- **GABLE-NOTCHES** (the red chapel's gables): Low at noon and 17:00, High at noon. Nothing shows.

## Norman Shores' jet skis

In the commit before this one: `docs/map-briefs/norman_shores/steps-1-jet-skis.json`, test `packages/shared/test/jetSkiBerths.test.ts`.

## Checks

After the content rebuild: types, the content check, and 90 near test files (1,014 passed, 2 skipped).
Not run: the whole prepush, the browser and flicker flows, Medium, a real graphics card, a phone.
