# Repeat: many from one (27 December 2026)

Lane A, Helper 3, on `wip/fixes-20261226-campaign`. Landing 5 of docs/MAPMAKER_BLOCKS.md (section 1.4 says how it works), the
owner's answer 2a of 22 December: ordinary windows and copies, made once, each free to change after. No new map format, no map
file changed, nothing on the server.

## Pictures

1. One window in a hall of six bays by two. The wall's card offers every way it can go, with how many places it would fill.

   ![One window, and the card with Repeat](1-one-window.jpg)
2. Every bay, then Opposite side: two presses, twelve windows. No place is left, so the Repeat row is gone.

   ![Twelve windows](2-twelve-windows.jpg)
3. The hall picked, 2 times to the north. The copies stay linked, touch, and are picked with the first one.

   ![Three halls side by side](3-three-halls.jpg)
4. One fence panel, 20 times to the east over a mound of 5 m: each panel stands on the ground under it.

   ![A fence over a mound](4-fence.jpg)

## Checked

| What | Result |
|---|---|
| Browser flow `editorwalls`, with the new moment at its end: one window, every bay, across, up, the hall twice to the north, undo | 27 checks, all right (56 s) |
| The other MapMaker flows these cards are in | `editorstructure` 84, `editorpieces` 88, `editorpanels` 99, `editorux` 188 checks, all right |
| Every opening of the 13 buildings on our own maps, every way it can go (159 openings, 103 repeats) | what the card says goes in; what stood there stays |
| Set pieces, props, groups, tiles and lifts of all 90 maps, three times each way (2,640 tries) | nothing wrong; one undo gives the map as it was; the slowest took 20 ms |
| In the Structure Designer: windows along a wall, lights in a row, Save | every linked copy has them |
| Panel at windows of 1280, 1440 and 1920 pixels: no name cut, no button outside | right |
| Types, content check, the 93 test files round it | right |

**Mended on the way:** the first version of the row beside Duplicate stuck out of the panel; a turned or not solid prop was
spaced by the wrong size; a row of props on a slope floated or sank.

**Not tried:** a real graphics card, a phone or tablet.
