# Match Setup after its first small batch (24 Dec 2026)

Three repairs on the page of the folder above: a map of one's own is offered as many bots as one of ours, a long map name ends before the
size beside it, and player 1 puts the others at the screen on their sides. From the finished build of `wip/fixes-20261224-menu`
886c7b25c (main 6a523e4c2), in Chromium without a graphics card; each looked at.

| Picture | What to see |
|---|---|
| [one at the screen](one-player.jpg) | the page as it was |
| [two](two-players.jpg) | Player 2 put on Tide: 7 bots and you, 7 bots and one player; 14 bots in all |
| [four](four-players.jpg) | Player 3 and Player 4 on Tide; hosting takes two at most, so Host online is off |
| [a phone upright](phone-long-name.jpg), [on its side](phone-side-long-name.jpg) | the longest name of ours ends in dots before the size |
| [the long name before and after](long-name-before-after.jpg) | left as it was, right as it is; above a phone (390 × 844), below a window of 700 × 900 |
| [the pause menu's Host tab, two at the screen](pause-host-two-players.jpg) | random sides: "fewer wherever you land" |

With one at the screen all five views at fourteen sizes are main's to the pixel but for one spot: the shadow behind the last letter of the
map's name is no longer cut off (a strip of a few pixels).

**Narrow windows (680 to 900 wide, two columns):** the name's letters over the picture are as large as on a phone. The longest name (29
letters; no other map has more than 20) keeps "ST. JASPER'S…" beside "16 PLAYERS" at 700 × 900, where it was "ST. JAS…", and more of itself the
wider the window. Looked at in seven windows from 700 × 900 to 900 × 900 (from the source, after the build above); `menuSizes.mjs` has nothing
left to look at. The "i" on the picture opens the map's sheet with the name in full.
