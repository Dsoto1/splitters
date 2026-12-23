# The mode batch looked at: rows 7, 15, 16 and 21

On `wip/lane-b-modes` a1f6f1b50 (the joined commit), 2026-12-23, in Chromium with software drawing. The list of rows is
`docs/coordination/2026-12-23-mode-batch-looks.md` on `wip/notes-b`. Pictures: `sheet.jpg`. No page error anywhere.

| Row | Result | What was seen |
| --- | --- | --- |
| 7, Zombies' waves end by themselves | right | Sandgate, the setup as it comes, three bots, real shots through the page's own input. 43 zombies rose (18, then 25), all on the ground floor and 17 to 69 m from the nearest player. Wave 1 ended by itself at 61 s, wave 2 began at 74 s and ended at 143 s. None was lost and brought back, none stayed where it rose, nobody of the squad fell. |
| 15, the card after a Story win | right | Seen in the flow `story`: the character the campaign list promised is the one on the card. |
| 16, five characters for Zombies | right | Each of the five in Collect → Characters: one short of the step it is locked and the button says how far (249/250), at the step it is open and Choose takes it. |
| 21, four flows | right | `unlocks` 87 s, `hostgame` 109 s, `handoff` 76 s, `story` 128 s: every check at the first try. |

Row 7 without a page, all places a wave may rise at on Sandgate: 123 before the batch, 23 of them in closed rooms at 4 m;
100 on the batch, none above the ground floor.

**Beside row 7, on main too:** in Zombies the own squad's streak rewards read "— enemy" in the feed, and a squad bot's
Counter-UAV jams the own minimap (the last two pictures of the sheet). Not from this batch; lane B's lead mends it.

## How to look again

- Row 7: `BASE=<served build> node scripts/zombies-waves.mjs` plays until two waves have ended (about 3 minutes; `WAVES=1`
  half of that) and says for every zombie where it rose, how far it walked and how it ended.
- Row 16: `docs/verify/2026-12-23-zombies-rewards/scripts/guest.mjs` on the batch.
- Rows 15 and 21: `CI=1 E2E_ONLY=story,unlocks,hostgame,handoff node e2e/run.mjs --trace off` in a built checkout.
