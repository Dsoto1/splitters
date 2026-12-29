# River Gallery to play (private preview)

**[river-gallery.json](river-gallery.json)** is version 1 of the scene as a map file. In MapMaker: File, "Import file…", choose the file,
then ▶ PLAY TEST (its ▾ sets the number of bots; 11 bots make 6 against 6). It is made for Team Deathmatch and Deathmatch.

![A bot match in it](river-gallery.jpg)

*The match started from MapMaker after the import, on main 59781be18, High, drawn in software. I have looked at it.*

**Checked:** imported and played this way in a built page; no errors in MapMaker's validation. Two warnings remain: the gallery's
way in stands before the stone landing of the steps (it is walkable), and 37 places where two stones share a face.
Two bot matches of 12 over 3 minutes: Team Deathmatch 42 to 40 downs, first hit after 4.7 s; Deathmatch 141 downs.
No bot was without a way.

**How it plays, from the bots' matches:** it is one straight line with the gallery in the middle, where about a third of all fall. The ways
at its sides are open lawns with little cover, and the river is only the edge. There are no health pickups and no flags.
It was built as a view, not as an arena; the arena comes as its own map.

`make-play.ts` with `river-gallery-setup.json` (name, modes, starts) and the scene's `steps.json` makes the file again.
