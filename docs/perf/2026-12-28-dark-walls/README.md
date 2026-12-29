# The black walnut block and bookcase on the coverage map

Measured on `wip/marks-spread` 2facd8b08 (main 1df666afe and one change to marks). Software drawing. No code changed.

**It isn't about moving, copies or light squares.** The bookcase has its colours from the front; its back and the walnut wall behind it
are black in the shade. The second moving bookshelf does the same. A moving block in a light material beside them is right from all sides.

**Cause: the world's tone curve (`graphicsSettings.ts` `applyWorldGrade`, ACES) makes everything darker than about 17 of 255 pure black,**
and this wall is darker than that. Its tint `#6a4a34` is multiplied onto a wood picture that is dark already (mean 65, 52, 46). In the shade
that gives about 14, 8, 5 before the curve and, by the curve's own formula, 0, 0, 0 after it: what the picture shows. With the curve
switched off in the same page the grain is there.

![With and without the curve](dark-walls.jpg)

- **No switch turns it right**, and none should: every drawing step does what it is told. High, Medium and Low use the same curve and look alike.
- **On a real map:** Ravenscroft Hall has the same pair (`bookcase_door`, `shelf_block`, same tint). Indoors the back of the door
  reads 6, 1, 1: nearly black, not quite. Any dark tint on a dark picture in shade can do it; it is commonest as dark steel (`#1a1a1a` to `#3c4148`).
- **Ways out:** (a) leave it; (b) a lighter tint, or none, on these four walls: without a tint the shade reads about 12, 9, 7; that is map
  work, not ours; (c) lift the curve's black end, which changes the darkest parts of every map and is the owner's call. I'd take (b).
