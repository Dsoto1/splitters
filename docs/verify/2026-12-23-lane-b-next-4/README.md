# After a match: the card, the vote, Story and Zombies, looked at in the real page, 2026-12-23

The campus session, for lane B's lead: LANE-B-NEXT-4's code at 96d87d358, built as it is and opened in a browser (software drawing), its
own hub beside it on this machine. Nothing in the game was changed. Every match was a real one and ended by the game's own rule: the last
kill, or everybody down.

![Two players; a Story stage lost and won; a Zombies match to its end](sheet.jpg)

## In short

- **The card stands above the vote and nothing lies over either,** with one player and with two, at 1280 x 720 and at 844 x 390. All four
  choices and all three maps can be clicked or tapped.
- **A Story match ends on its card alone,** lost and won. No vote at any time; the card still waits 26 s after the end.
- **A Zombies match with two waves that ended by themselves, then everybody down:** no "Downed by" box over the results, the next match
  starts clean, and the hub has the match once, with as many downed as the card shows.
- No page error and no failed request in any run.
- **One thing to mend later, better than on main but not good yet:** on a phone the card has no room for what was earned (below).

## The runs

| Match | What was asked | Seen |
|---|---|---|
| Team Deathmatch, one player, 1280 x 720 | the card and the vote, a click on a map | card 18 px above the vote; the clicked map is the vote, and the next match is on it |
| The same on a phone, 844 x 390, with touch | the same by taps, then Play again | card 26 px above the vote; Play again starts the same map, clean |
| Two players on an 844 x 390 page, then Menu | the same, and what the menu shows | card and vote free; the menu comes with nothing of the match over it |
| Two players on one screen, 1280 x 720, the window also at 844 x 390 | the same for both sizes, then Vote and key 1 | Vote puts the card away, the board and the vote stand; key 1 votes; the next match is on that map, with both players |
| Story, Jade Empire's first stage, lost | no vote, the card waits | card alone; counts in the career, Story as it was; Play again: the same stage, clean |
| The same stage, won | the same | card alone with the new character; the stage is done and the second one open |
| Zombies on Sandgate, signed in, lost in wave 1 | no box, a clean next match, the count | no box; first wave still to come, nobody up; 3 downed on the card, 3 on the hub, one match |
| Zombies on Sandgate, signed in, three bots beside my player | nothing changed in Match setup | wave 1 ended by itself, wave 2 began, overrun in it; 5 downed on the card, 5 on the hub, one match; no box; the next match clean |
| Zombies on Sandgate, signed in, two waves | the same, after two whole waves | wave 1 (10) ended after 54 s, wave 2 (14) after 244 s; everybody down at 4:47 in wave 3; 24 downed on the card, 24 on the hub, one match |

- Each match counts in the career once.
- **With the rules as Match setup gives them** (90 rifle and 36 pistol rounds, ordinary health), Easy, my player and three bots: the first
  wave is 18, because a bot counts as half a player. It ended by itself after 108 s (my player downed 3, the bots 7, 6 and 2); the second
  began at 120 s with 25 to beat and the fallen bot back; there they were overrun after 165 s, 12 of the 25 down. Nobody ran short of
  rounds: the ammunition on the map is picked up (245 to 483 left after the first wave).
- **The two whole waves were played alone with two of Match setup's own rules,** unlimited ammunition and double health. The two other
  Zombies matches were played with the standard rules.
- In Story the leading side was put one kill short after half a minute; play itself made the last kill.
- The card is up for four seconds: with nothing held it came 11.0 s after the last kill and was gone after 15.1 s (phone), 11.1 and 15.3 s
  (1280 x 720). For most of the pictures and the measuring those last seconds were held.

## On a phone a new character is not seen

At 844 x 390 the vote leaves the card 169 px. The match's XP and the level fill them: of the character just earned nothing is visible, not
even the word "Unlocked". A player would have to scroll inside the card within its four seconds. At 1280 x 720 one character is seen whole,
but of five things earned at once the fifth is cut, and the match's numbers lie below the edge whenever something was earned.

![What the card shows on a phone; the same with the vote's pictures away](phone-card.jpg)

Tried in the page only (the second picture): while the card is up, the vote without its three pictures on a screen at most 480 px high. The
card gains 80 px and the new character is seen whole. The lead's own way, what is new first and the numbers after it, fits without that: the heading and one character take 66 px of the about 100 px above the buttons.

## Small things seen, none of them from this round

- The Story list promises "Aztec Ziggy"; the card after the win says "Ziggy Bananas", with that character's own picture. The rule is meant
  so (a variant unlocks its character), but the player reads another name than was promised.
- "Overrun on wave 3" stands behind the board and can't be read; the board's own title is cut there ("WAVE 3 · 18 LE…").
- On a phone the Chat button lies over the beginning of the board's title.
- "Waves survived" and "Best streak" are wider than their boxes on the card (known).
- Next map on the card after a Story match leads out of Story (known; it waits for the campaign's design).

How: the scripts are in [`scripts/`](scripts/). The hub and the test sign-in are those of
[`../2026-12-23-zombies-rewards/scripts`](../2026-12-23-zombies-rewards/scripts) (`hub.sh`, `key.mjs`).
