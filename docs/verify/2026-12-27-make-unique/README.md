# Make unique: one linked copy cut loose (27 December 2026)

Lane A, Helper 3, on `wip/fixes-20261226-editor2`. The branch's repairs end at 144337f2b (on main since 540ab05ab); this feature is
bd05ff2be, 6db027bd6 and 3abfa70b3. It is landing 2 of docs/MAPMAKER_BLOCKS.md, approved by the owner on 22 December. No new map
format, no map file changed, nothing on the server.

**What it does.** Several copies of a structure are linked: a change to one changes them all. **Make unique** on a copy's card
gives that copy a structure of its own ("Gatehouse 2"). From then on a change to it changes nothing else. By itself it changes
nothing one sees or runs into. One undo takes it back.

## Pictures

1. The card of a copy, three linked. The button works now; until here it stood there greyed out.

   ![The card with Make unique, three copies linked](1-before.jpg)
2. Pressed. This copy is Gatehouse 2, the other two are as before; where nothing is linked any more, a line stands in the
   button's place.

   ![The same view after it, one copy](2-after.jpg)
3. A window put into it, edited in place.

   ![A window in the unique copy](3-window.jpg)
4. All of them from above: two windows in the unique one (gold), one in the copy to its left.

   ![The copies from above](4-all.jpg)

## Checked

| What | Result |
|---|---|
| Browser flow `editorstructure`, with the new moment at its end: press, look, a window, two undos | passed three times (225, 206 and 241 s) |
| Every box and every part of the map before and after, saved and opened again, undone: fifteen kinds of copy (turned, mirrored, side by side with shared walls, raised, with a style, Materials, paint, left-out parts, breakable walls) | the same |
| The thirteen buildings of our own maps, each with thirteen kinds of second copy: 169 made unique | nothing drawn, solid or named differs |
| Lights, props and doors that map logic names | the same names at the same places |
| Refused in words: the only copy; a map with 64 set pieces of its own | yes |
| Types, content check, the 43 test files round structures and set pieces | right |

**A fault found by the thirteen buildings, mended in 3abfa70b3:** on a map opened from a file the copy's style and paint stayed with the
copy instead of going into its new structure. It looked right, but a second copy of that structure would not have had them.

**Not tried:** a real graphics card, a phone. None of our maps places one of its own structures twice yet, so the
thirteen second copies were made for the test.
