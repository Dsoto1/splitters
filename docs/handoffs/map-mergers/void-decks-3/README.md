# Void Decks 3

[Void Decks 2](https://github.com/Dsoto1/splitters/tree/wip/map-void-decks-2/docs/handoffs/map-mergers/void-decks-2) with what Void Yard offers: Deathmatch, flags and hills, and the weapons those need. The owner's yes is of 18:17 UTC, 31 December. **The layout is unchanged**: every deck, wall, pad, start, light and disc power is where it was. The earlier files stay as they are. This draft is on no list.

![From above: flags, hills, starts and weapons](plan.jpg)

## What it offers

- **Main mode Deathmatch**, as Void Yard has, then Team Deathmatch and Disc Arena.
- The game adds the rest from the pieces, as it does for Void Yard: Capture the Flag, Fort Wars, King of the Hill, Elimination, Roulette, Last Man Standing, Zombies.
- **Disc Arena must not come first in the list.** A map whose main mode is Disc Arena offers only the modes it names.

## Where things stand, and why

- **Flags:** one on each team's south low deck. Capture the Flag starts nobody within 20 m of their own flag, so each team starts on its north deck. That leaves three starts a team there.
  - On the high decks, one match in four had no flag taken at all.
  - On opposite corners, the team in the west captured 59 flags and the other 8, over 12 matches (teams swapped for half of them): one side has the railgun, the other doesn't.
- **Hills:** the middle deck, then the north-west ring deck, then the south-east one. On the small north and south plates bots fell far more: 187 falls in six matches, against 117.
- **Weapons:** the kinds Void Yard has, in the same sci-fi set, mirrored left and right. Rockets and big health in the middle, the railgun on the north plate, damage on the south plate, plasma and armour up high, shotgun or SMG and ammo on the ring decks, small health on the low decks.

## The two unlocks

- **Disc Arena** opens at career level 5 and hangs on the mode, not on a map. Nothing here touches it. Grid Rings stays too.
- **Return to Sender** isn't built: no code or map names it yet. When it is, it needs this map's final id. If the reward is to grant the map, the map can't also stand open in the picker from the start. **That is a question for the owner**, not settled here.

## Needs one small change to the game

Disc Arena drew the guns nobody can pick up there, and the gun modes drew the disc powers. Branch `wip/pickups-out-of-play` 42e555ba96 takes them off, on every map, also under "Spears only". No message changed. The map plays without it, but looks untidy.

## Seen in play

![Flag deck, the flag from the high deck, two hills, from the high deck, Disc Arena](pictures.jpg)

*Tide's flag deck; the same flag from the east high deck; the middle hill; hill 2 from the middle deck; hill 2 from the west high deck; Disc Arena from the middle deck. High, with the change above.*

## Checked (31 December, on main 7f08d804af)

- Through MapMaker in a page: imported, no remarks ("No problems found. Ready to test."), saved, exported, Play Test begun. The file here is that export: format 83, main's own.
- All 26 pads and the starts' sight lines come out word for word as in Void Decks 2.
- Bot matches of 5 minutes with 8 bots, final file: 8 each of Team Deathmatch, Capture the Flag and King of the Hill (half with the teams' sides swapped), 3 each of Deathmatch and Disc Arena. No errors. The other modes were started once for 3 minutes on the draft before.

## What isn't right yet

- **Bots fall off by themselves:** about 20 to 25 a match in the team modes, 11 to 18 in Deathmatch. Void Yard has 0 to 4. Two causes seen: their routes hug the ring decks' inner rim, and hopping from ring deck to ring deck over a pad plate, 3.4 m wide, they slide off its far side. In Disc Arena it hardly shows (0 to 5), since a shove usually gets the credit. The cure belongs in the bots, not in this map: rails would spoil Disc Arena.
- **With bots, the team in the west does better at flags,** about 3 to 2 (127 flags taken to 82, over 36 matches on this flag layout). The map is an exact mirror there and routes differ by 1.5 m at most, so it is something in the bots. Kills are even.

Not tried: a full match by a person, a controller, split screen, Low, frame time (this machine has no graphics chip).

## When it goes into the picker (not done)

Its final name and id, the map list, and Void Yard's place in the Deathmatch Classics rotation if Void Yard is to go. Two bot tests and one browser flow use Void Yard by name.
