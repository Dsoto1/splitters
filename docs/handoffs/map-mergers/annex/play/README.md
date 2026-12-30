# The Annex, to play (private preview)

**[the-annex.json](the-annex.json)** plays in the game as it is today.
[the-annex-with-bend.json](the-annex-with-bend.json) is the same map with the round red pipes; it needs a build that has the Pipe Bend.

1. Download the file.
2. Open MapMaker, then File, "Import file…", and choose it.
3. Press ▶ PLAY TEST. Twelve players in all is the size it is made for.

The pictures on [the page](../README.md) show the file with the bend. In today's file the two pump pipes are boxed, and the tunnel and hangar corners have no pipe.

How the file is made again, from the draft and through MapMaker's own commands:

```bash
packages/server/node_modules/.bin/tsx docs/handoffs/map-mergers/annex/play/annex.mts docs/handoffs/map-mergers/the-annex.json the-annex-with-bend.json
```

With `BEND=0` in front it writes today's file.
