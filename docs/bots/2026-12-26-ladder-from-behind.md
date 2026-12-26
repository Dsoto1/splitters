# LADDER-FROM-BEHIND: bots sent up a ladder from behind its rungs (26 December 2026)

Found and counted by the campus session (`docs/verify/2026-12-26-stj-campus/bots/ladder-from-behind.md` on
`claude/cool-allen-ckicpb`), mended by lane A in the small bot batch. Bots only: people's ladders are unchanged.

## What was wrong
Two things met at a ladder that stands free under a ledge:
1. A corner of a route counts as reached within 0.45 m, from any side. A bot that came from behind the rungs, or from beside
   them, was sent for the top while the rungs still stood between it and the way in. It walked back in under the ledge.
2. The foot in the route is the nearest place on the navmesh, not the middle of the rungs: 0.35 m to the side at the gym's two
   ladders on St. Jasper's, 1.06 m at one of Iron Maw's.

## What it does now (`bots/brain.ts`)
- A ladder's foot, with the climb as the next leg, counts as reached only from in front of the rungs (0.3 m out or more) and
  within their width and 0.15 m (`beforeRungs`). A ladder takes hold up to 0.2 m beside them.
- Until then, within 1 m of the foot, the bot heads for the middle of the rungs, 0.55 m out, and turns to them as it goes. So it
  walks out from behind them backwards and is taken as soon as it stands in front.
- The map's ladders come with the view (`BotWorldView.ladders`); `ladderUpFrom` finds the one a leg goes up.

## One bot, sent up from twelve places round the foot
Seconds until it is up; "never" = not within 25 s. Only the places where something changed; all others within 0.3 s of before.

| Ladder | From | Before | Now |
|---|---|---|---|
| St. Jasper's, the gym's two | behind | never, never | 1.8, 1.8 |
| St. Jasper's, the two square corner towers' | behind | never (five times), 10.4, 7.5 | 4.2 to 6.5 |
| Maple Court, the second | behind | never, 23.6 | 1.7, 1.9 |
| Express Lobby, the second | behind | never, never | 2.9, 3.4 |
| Diamond Park, the first | behind | 7.1, 2.9 | 1.9, 1.8 |
| Finished campus, the corner towers' | behind | never (six times), 10.4 | 4.2 to 6.5 |
| Finished campus, the gym's two | behind and beside | never (five times) | 1.8, 1.8, 11.8, 11.8, 12.0 |

Unchanged: Grand Marquee's two, Iron Maw's with the foot 1.06 m to the side, Iron Tide's two, Fernwood Moon's vine ladder. (At Iron
Tide's second the route from behind goes round by the stairs, over 25 s; on Fernwood Moon most of the bots set off for something
else first. Both as before.)

## Matches on the finished campus
The old code: 29 bots hung behind a ladder in 27 of 80 matches (the campus session's count).
With the mend, 16 matches of three minutes (Capture the Flag and Team Deathmatch, seeds 1 to 8): **none**. 19 times a bot came to a
ladder's foot; once one passed through behind the rungs, for 0.13 s.

`underSlab` (LADDER-BEHIND, [24 December](2026-12-24-ladder-behind.md)) stays: it frees a bot that did get on from behind and meets
the edge of the floor above.

## Tests
`botLadderBehind.test.ts`: a scene of its own, a ledge on posts and a ladder with a pillar half a metre beside it, so that the
route's foot lies 0.4 m to the other side. Up within 4 s from in front and from behind; from between the rungs and the pillar a bot
was never up before. (The campus session's first version of it stands on St. Jasper's: 15 s of building, past the 20 s limit on a
busy machine.) Run with it: `botLadders`, `botPoolLadder`, `ladderFoot`, `ladderStoreys`, `ladderTop`, `tunnelLadderBots`, all passed.
