# Brief: the menu's second landing, Collection (Characters)

Written 24 Dec 2026, 12:20 UTC, by lane A's lead, against `wip/fixes-20261224-menu` (main ff4c4b8e12 plus three small menu commits).
GPT's three answers (its list of 24 Dec, 12:33 to 13:23 UTC) are worked in below. Not started: it needs readiness 4/4, a claim in HANDOFF and its turn (one active feature
per lane; the four Ancient Suns finish samples come first). Read CLAUDE.md, docs/design/MENU_REDESIGN.md
and docs/UI.md first; both hold here.

## What the owner approved

Pictures are the specification; nothing in them is reinterpreted, nothing of them is shipped as a picture.

- `characters.jpg`, `inspect.jpg` (the same page, figure turned), `characters-mobile.jpg`, `inspect-mobile.jpg` at 4de52f8576
  (docs/audits/gpt/menu-reference/ on `wip/gpt-engine-audit`).
- The five paintings and six mock-ups at 266e854186 (the same folder's `portraits/`):
  Balam `core.aztecjaguar`, Juno `core.crewpilot`, Rio `core.flamingo`, T-350 `core.t350`, Quartzanox `core.crystalalien`. Each 1672 x 941.
- The owner's words: "Preserve character portrait grids with the rotatable 3D character seamlessly layered over its illustrated backdrop."
  "Reuse existing character assets and rotation functionality." "Do not generate new artwork or spend asset credits."
- GPT/Astra: "Keep the portrait grid. The full character stands over its own stationary illustration from the first frame. Feather the background
  into the page, leave the face and name clear and ground the feet with a soft shadow. Rotate only the model. No separate viewer or
  Portrait/Inspect switch." "Start with Balam. Keep the painted face visible behind the live model while it turns. Use one crop for the grid and
  another for the backdrop. Compare all five at desktop and phone sizes, including Rio's long beak. Keep shipped thumbnails for other looks and
  as fallbacks. Load only the selected large art and model. Switch quickly between characters and variants to check for stale art, lost focus or
  accidental equips. Keep the existing unlocks, picks and rotation controls."

Crops, CSS background position (x y) / width, height auto. Backdrop box 985 x 750 at 1600 x 900:

| Look | Grid | Backdrop | Phone |
|---|---|---|---|
| core.aztecjaguar | 64% 17% / 335% | 75.5% 26% / 242% | 77% 20% / 230% |
| core.crewpilot | 71.13% 0% / 314% | 89.44% 8.63% / 215% | (from the backdrop, then compared) |
| core.flamingo | 70.88% 0% / 308% | 94.42% 2.91% / 194% | status below his beak: `selector-rio-mobile.jpg` |
| core.t350 | 68.20% 9.18% / 331% | 90.35% 17.54% / 198% | |
| core.crystalalien | 63.62% 15.82% / 308% | 86.02% 30.27% / 188% | |

## The page, as drawn (1024 x 576 pictures of a 1600 x 900 page; measure anew with the size tool before building)

Header as on Match Setup (`parts.ts` `header`, its back label names where one came from). Left column from x 35: kicker COLLECTION, title
CHARACTERS, tabs CHARACTERS | ARMORY, at the line's end "12 SHOWN" (the true count). Grid 4 x 3, tiles about 100 px, 8 px apart, from (35, 197).
Foot line under it: ALL ERAS at the left, SET FAVORITE (amber, star) at the right. Right: backdrop from about x 400 to the page's edge, feathered into
the navy on its left and lower side; the figure in front, feet at about (875, 445), ring and soft shadow under it, "DRAG TO ROTATE" between two turn
signs at y 498. Name block from (500, 310): a small cyan line (check EQUIPPED or star PREVIEW / the section's name), the name, one or two lines of text,
then the SIGNATURE WEAPON card with ARMORY → (equipped) or the cyan button EQUIP <short name> (preview). Footer: PLAYER PROFILE; keys ← → CHARACTER,
, . TURN, ESC BACK. Phone: tabs, stage (painting with the figure on it) at the top, three tiles a row below, foot line, then the name block.

## Where everything the page can do today goes (nothing goes missing)

Today's code: `frontEnd.ts` `roster`, `charSections` (3433), `characters` (3441–3621), `prefetchSoon`, `sectionInView`, `markSection`, `jumpToSection`,
`glideGrid`, `stepSection`, `gridMove`, `spinZone` (3739), `fillInfo` (3778), `sheetToggle`, `setCharSheet`, `preview`, `select` (3885); keys in `onKey`
~4916–4932 and `onPad` ~988, 1176–1212; styles `.char-*` in `style.css` 1092–1171, 2527–2605, 2862–2901.

| Today | Place |
|---|---|
| Sections (chips, Q / E, LB / RB, headings with counts) | ALL ERAS opens the list of sections (a small window as Match Setup's Filter, `openWindow`); it names the section in view while one scrolls; Q / E and LB / RB step as today. Headings stay in the grid from the second section on, as thin amber lines. |
| Search, Favourites only | two small signs beside the count, as `#map-find` and `#map-filter` on Match Setup's CHOOSE MAP line |
| Star on each tile | small on the tile: on hover, focus, touch and when set; SET FAVORITE does it for the one shown |
| "Chosen" badge, outline of the one shown | cyan corner with a check; cyan frame and name |
| Locks: silhouette, padlock, how they open | padlock corner as in *modes*; where EQUIP stands: how it opens (a button that is off says why) |
| The Unknown crew place, variants, NPC looks' words | a "?" tile; a row of chips under the text; the text line |
| Stat bars, loadout with the kit's weapons and grenades, the bot's style line, tags | an "i" beside the name opens a sheet with them (Match Setup's `#map-about` pattern); the signature weapon is the card |
| Drag, flick, both turn buttons, `,` and `.` | unchanged: `spinZone`'s own numbers |
| Click shows, Enter / A again, double-click or the button equips; hover only prefetches (owner's rule) | unchanged |
| Loading bar under the feet, prefetch on rest or focus | unchanged |
| Opens on your character's section; returns to where it was opened | unchanged |

Ids to keep: `#char-search`, `#char-favs-only`, `#char-choose`, `#char-info`, `#char-variants`, `#char-loadbar`, `.char-tile[data-look]`, `.char-fav`, `.spin-btn`,
`.char-grid`, `.char-sec`. Flows that read them: `offlineFlow` (39 places), `mobileMenus` (20), `mobileCharacterSelect`, `unlocksFlow`, `armoryFlow` (tiles and
chips of its own page), `firstpersonFlow`, `editorGroundChecks`; unit `charSelectGrid.test.ts` pins "10 to a row on a wide screen" (below).

**The Armory keeps its own page in this landing** (it shares `.screen.characters`, `--char-w` and `.char-info`: `armory.ts`, `armory.css`): its look comes with landing 3, so
none of its rules may change now (compare the place and size of its elements before and after, 990 of them on 24 Dec). The tab only opens it.

## How the live figure stands on a still painting

Facts: `MenuScene` clears to an opaque navy, has a ground disc and a plinth, and draws every frame while the menu is up (`main.ts` `frame`), behind Match
Setup's opaque page too. The WebGL canvas keeps the browser's default (see-through, premultiplied), so `clearColor` alpha 0 with ground and plinth hidden leaves
only the figure; Babylon's fade (`visibility`) composes right on it. WebGPU is opt-in only: check `?renderer=webgpu` once, else keep the opaque look there.

**First a half-day trial of two ways, then stop and show both:**
1. **The canvas moves into the stage** while this page is up (one DOM move there, one back in `go()`), the painting is the stage's own CSS background. It scrolls with the
   phone's page by itself and draws only the stage's pixels.
2. The canvas stays, page and painting lie in a layer under it.

Check in both: no lost context, one resize only, `getRenderingCanvasClientRect` for the loading bar, starting a match from this page and back, a turned phone,
two quick changes of page, the screenshot of the first frame (painting there before the figure, never a dark flash).

Camera: a shot of its own (`setShot('stage')`) that fits feet and head to the stage's box at any size: 1.8 m body at 0.78 to 1.18 scale, feathers and horns above the head, feet on the
ring. The ring and the soft shadow are CSS. Tune the lights only for this shot; Home, Armory and the shipped portraits keep theirs.

Sizes (approved by the owner, 26 December 2026): the same relative body sizes as in play. Feet on one line, the largest bodies (1.18) at the drawn height, standard ones about 85% of it.

**The scene rests** when an opaque page covers it (Match Setup, Change Mode): no `frame()` work beyond the first picture; it wakes at once for this page. Measure the menu's CPU before and
after.

## Behind the other 190

GPT's answer: "Use the five published paintings. For the other 190 base selections, keep shipped thumbnails and try a single dim still of the selected look with the portrait renderer once
loaded. Use navy while pending or unavailable. Rotate only the live model. Check stale frames on rapid changes, custom looks, memory and phone fallback. No new art request."

So: one still close-up of the same model, drawn once by the game's own portrait renderer when the model has loaded (`portraits.ts` `renderLive`, a framing of its own, about 960 x 720), dimmed
into the page's navy; navy alone while it isn't there (loading, refused, too little memory, a phone that can't). It is the look shown now or none: a still that comes late, for a look one has
left, is dropped. One still is kept, not one per look seen: measure the page's memory after 30 looks.

## Art

- Sources stay out of the bundle: from each PNG one backdrop (WebP, at most 1672 wide, about 150 kB) and one grid tile (about 256 x 256, at most 20 kB), made by a small tool that reads the
  crops from one JSON; hashed names as `portraitIndex.ts` has them. Only the chosen one's backdrop is loaded; its neighbour's on rest or focus.
- `content/provenance.json` through `pnpm content:build`: made by Astra for the owner with OpenAI image generation, chosen by the owner 23 Dec 2026, source commit 266e854186, sha256 of each.
- The header, the profile and the bots' pickers go on using the shipped 192 px portraits in this landing.

## Two of today's small faults to take along

At 320 px across the pulled-up sheet's right numbers run off its edge; on phones a locked tile's badge covers the upper line of a two-line name.

## Settled with GPT

- **Four a row, and ten on wide screens.** On 30 Nov the owner asked for "10 to a row comfortably when in wide screen" (built, pinned by a test); the approved picture has four. GPT's answer: "Compare four
  across at the 1600 × 900 reference size and preserve the wide-screen ten-column rule at 1920 × 1080 and wider where it fits. Verify the last two columns take taps without rotating the model. Keep
  phone sizing, search and favourites. If ten compromises the portrait, show both widths before changing the owner's tested requirement." So both widths are built and pictured in step 3; the test keeps
  its ten from 1920 across and gains the four at 1600 × 900. Nothing of the owner's rule changes without their word.
- What stands behind the 190 (above).
- **Order:** "Finish repairs first. At fresh 4/4 and in the existing order, show the four Ancient Suns finish samples first, then take Collection in its turn while the owner considers them."

## Steps, each a commit of its own; stop after 1 and after 3 for the lead's look

1. Trial of the stage with Balam at 1600 x 900 and 390 x 844: painting, figure, ring; the picture compared at 50 % with `characters.jpg`.
2. Art tool, five paintings, provenance, tests (sizes, every painting's look exists, nothing of the sources in `dist`).
3. The page: `design/collection.ts` + `collection.css` in its own chunk under `.tt-design`; `frontEnd.ts` keeps the data and the acts. Everything in the table.
4. Phone page. 5. The scene's rest. 6. Comparisons at both sizes for all five (`tools/dev/menuCompare.mjs`, new screens `characters`, `inspect`), all sizes of `tools/dev/menuSizes.mjs`
   with all 195 looks for the name block, locks on and off, touch, keys, controller, reduced motion, reduced flashing. 7. Docs: MENU_REDESIGN.md, UI.md, CHANGELOG (one line).

## Proof before it counts as done

- Every new test seen failing without its change. `menuDesign`, `setupScreen`, `charSelectGrid`, `pageDom` tests; flows `offline`, `mobile`, `unlocks`, `armory`, `iphone`, `story`, `teams`.
- `tools/ci/bundle-budget.mjs`: the first load doesn't grow (own chunk, no painting in it). Time to the first picture and to the figure on a throttled page, before and after.
- Contrast at least 4.5 : 1 for all text over all five paintings and over a white test painting. No flash, no pulse (docs/LOOK.md, "Reduce flashing").
- Quick changes: 30 characters in 3 s, variants between, then Escape: right art, right figure, nothing equipped, focus kept.
- Not to be claimed without them: real phones, Safari, Firefox, a real screen reader.

## Traps from Match Setup

- A dialog's `close` event comes only with the next picture: never keep "is it open" from it alone (SHEET-REOPEN).
- Measure every size and every name, not the drawn ones; `auto` columns let a long name take all the room; two touch areas share one gap.
- Rules for this page must not reach the Armory, the couch screen's picker or the bots' window (they share classes).
- Read text by `textContent`; a picture of a short moment can show the next one in software drawing.
- 12 px is the smallest lettering on phones; 40 x 40 px the smallest thing to press.
- Files a helper must not touch: `main.ts` beyond the canvas's one move, `view.ts`, `match.ts`, anything in packages/server or infra, `show()` and `openStory()` (lane B, STORY-RETURN), map files.
