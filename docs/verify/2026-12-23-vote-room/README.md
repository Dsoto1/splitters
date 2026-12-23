# The room the card keeps for the vote: the test looked before the page knew its new size (lane B's lead, 23 Dec 2026)

**What failed.** The mode batch's check (run 51301384036, commit 7b73b749e, e2e 7/20, 10:12 UTC): `intermissionvote`, both attempts,
twice in `cardAboveVote`: after a change of window size the room kept for the vote (`--vote-h`) read as the old size's,
280 for 197 at 844 x 390 and 197 for 280 back at 1280 x 720. The card, the vote and all four buttons were right. The other 130
flows passed at the first try, and the same flow had passed here (CI=1).

**Why.** Playwright's `waitForFunction` looks once at once, not in a drawn frame. In the Chromium GitHub's machines run (141.0.7390.37, the
one that comes with Playwright 1.56.1) the page has its new `innerWidth` by then, but is told of it, the `resize` event, only
with the next frame. `MapVoteHud.layout` works on that event. The browser of this container is version 158, and there the event has
always come by the time a script's next question is answered: so the test could not fail here.

**Measured** (`resize-race.mjs`, a build of 4c7020d24, software drawing; twelve changes of size a line):

| Browser | Page | First look before the `resize` event | Drawn frames of the new size with the old room |
|---|---|---|---|
| 141.0.7390.37 | as fast as it goes | 12 of 12 | 0 |
| 141.0.7390.37 | slowed 4 times | 12 of 12 | 0 |
| 158 | as fast as it goes | 0 of 12 | 0 |
| 158 | slowed 6 times | 0 of 12 | 0 |

So the game is right: what a player sees has the right room in the first frame of the new size. The test's early look read exactly the
two wrong pairs the check reported.

**The repair (53d9a5483, only `e2e/run.mjs`).** The same conditions, all of them, asked in the first drawn frame of the new size:
the look is set up before the change and taken in `requestAnimationFrame` (a frame's `resize` listeners have run by then). The whole flow played here with browser 141 and CI's clock (10:35 to 10:40 UTC):

| | 1280 x 720 | 844 x 390 | larger again | two players |
|---|---|---|---|---|
| as in the check (4c7020d24) | right | **280 kept, 197 needed: failed** | **197 kept, 280 needed: failed** | right |
| repaired (53d9a5483, the same build) | right | 197 and 197, the card 10 to 179, the vote from 205 | 280 and 280 | right |

**For the next test that fails only on GitHub.** Run it with GitHub's browser version. Which one that is stands in Playwright's own list
(`node_modules/.pnpm/playwright-core@<version>/node_modules/playwright-core/browsers.json`, `chromium`, `browserVersion`); the same version
is in Google's store of test builds, `https://storage.googleapis.com/chrome-for-testing-public/<version>/linux64/chrome-linux64.zip`
(176 MB, unpacked into its own folder), and `CHROMIUM=<folder>/chrome-linux64/chrome CI=1 E2E_ONLY=<flow> node e2e/run.mjs` plays with it.
