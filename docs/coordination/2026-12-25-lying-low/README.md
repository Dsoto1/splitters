# Lying under a truck counts as outside the play area (OUT-OF-PLAY-LOW, 25 December 2026)

Found by lane B's lead beside the repair of `splitscreen5`, on the gameplay round (3aa63251a). Not on main before that round.

**What happens.** On a map whose lowest floor is all on one level, whoever stands off the bots' map there is asked for a way back
(`sim/catchFloor.ts`, OUT-OF-PLAY-BELOW). A step counts as open only with nothing in the way at three heights, 0.35, 0.6 and 0.95 m. Somebody
lying is 0.8 m tall, a small character 0.62 m. Under a truck the lowest beam hangs at 0.7 m, so the search finds no way out: the
player is told "Outside the play area" after a second and set down beside the truck after six.

**Where, counted** with `low.ts` in this folder: every half metre on the lowest floor of nineteen maps, places where only a lying or
crouched body fits, that are called outside though the body crawls out by itself within 6 s.

| map | who | places | of | what is over them |
|---|---|---|---|---|
| Iron Compound | small, lying | 6 | 32 | the two trucks |
| Qasr Medina | small, lying | 19 | 147 | open stairs, a stall's table |
| | usual, lying | 3 | 171 | a stall's table |
| Market Town | small, lying | 8 | 156 | not looked at yet |
| | small, crouched | 13 | 156 | the same places' neighbours |

None on the other sixteen (Market Town and Jade Sanctum with the usual body were still being counted).

**Cure to try:** the third height only where the body would have to stand or crouch; a way one crawls is a way. It errs on the safe side: a
gap a small character fits through and a usual one doesn't would count for both. Then the table of all maps again
(docs/bots/2026-12-24-below-play.md), as places behind a low gap may come back into play.

Until then nobody is hurt by it: they are set down a few metres on, as anybody outside is.
