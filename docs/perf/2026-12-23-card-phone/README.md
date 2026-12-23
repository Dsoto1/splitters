# CARD-ON-A-PHONE: what the match unlocked, in sight above the vote

Branch `wip/fix-card-phone` 11f660d1a, on `wip/lane-b-modes` 95910c728. Styles and one e2e check; no script of the game changed.

**Before:** on a phone (844 x 390) with the vote up the card was up 4.1 s with nothing held, five things earned, none visible. At 1280 x 720 the fifth was cut by the buttons.
**Now:** at 844 x 390 XP, level and level-up stand left and "Unlocked" right, up to five cards in two rows. At 1280 x 720 five cards take one row of a wider card (740 px). The vote and its three pictures are unchanged.

- [card.jpg](card.jpg): 1280 x 720 with 5, 1 and 0 new things alone, 5 with two players; then the same at 844 x 390. The unlocks are real (level 3 gives four); the fifth is a copy of the first, laid in by the script.
- [touch.jpg](touch.jpg): a touch page: the final board with Chat beside it, and the card. The script switched the Chat button on.

## Rules touched (`packages/client/src/style.css`; lane A's ground with the new menus)
- `#hud.vote-on #match-progress` and its parts, at most 520 px high and at least 640 wide: the two columns, smaller pictures.
- `#hud.vote-on #match-progress:has(.mp-unlock:nth-child(5))`, from 521 px high and 780 wide: one row of five.
- `#touch-ui .tc-chat`, at most 520 px high: top right while the final board is up, hidden while the results card is up.

## Checks
`intermissionvote` ("one new thing and five are whole on the card…"): on the state before it failed at 844 x 390 with one and with five, at 1280 x 720 with five. The pictures then showed the Next line running over the second row of cards; the check was widened, failed on that build at that place, and passes now. `intermissionvote` 17 and `unlocks` 16 checks pass, first try.

**Not covered:** no check holds the Chat button's place (measured once: 784 to 836 px, the board's title ends at 757). A phone held upright was not looked at. With five new things at 844 x 390 the Next line is only reached by scrolling the card.
