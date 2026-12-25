# The phone test as one private page

The same test as the zip beside it, without a computer: the owner opens a private page on the phone, taps Start and puts the phone down. The page
draws the same places in each version of a map, each version twice in turns, measures how long one finished picture takes, and keeps the numbers
in its own store, where this session reads them. Nothing has to be sent back. **What it found so far: [the front on the owner's phone](../results-2026-12-25.md).**

![The first test: start, measuring, end](pages.jpg)

It is private to the owner's account. Its address isn't written down here, because this repository is public.

| File | |
|---|---|
| `index.html`, `run.js` | The page: loads the game's files once, plays one copy after the other, shows how far it is and the table at the end |
| `files.js` | Runs first in the game's own page and hands it the models and pictures the page has already loaded |
| `../kit/files/measure.js`, `table.mjs` | The measuring part and the table, shared with the zip |
| `vite.phone.ts` | The game's build with addresses that work in a folder |
| `make.mjs` | Puts the page together |
| `results.mjs` | Turns what the store holds into a `results.json` for `../compare.py` |
| `tests/` | What each test plays, row by row (`--rows`) |
| `stand-in-store.js` | A store like the page's own, for trying the page here (`../drive.mjs --init`) |

## What such a page may hold, and what that means here

- **No model files as such.** Scripts, WebAssembly, pictures, films, fonts and JSON are served, a `.glb` is refused. So models and pictures lie in a few
  JSON files, one record a file, and `files.js` answers the game's own requests from them.
- At most 512 files and 256 MB in one version, none over 32 MB. The game's scripts are bundled into two for that reason: one for the page, one for the
  match. What is loaded on demand still runs only when it is asked for.
- **The page may not keep the screen on.** The kit's silent film does it instead, started by the tap.
- **Loading seconds mean nothing here** (everything comes from memory), so the table doesn't show them.
- The viewer round the page needs memory of its own, so a phone has less left for the game than at the game's own address.

## Tried, 25 December 2026

- **The whole way, 04:34 to 05:47 UTC** (a plain browser here at an iPhone's size, Chromium drawing in software, a stand-in store; `../drive.mjs`): 34 places, four copies, both
  rounds, every step done at the first try. It kept 13 documents, the largest 134 of the 256 KB one may hold; `results.mjs` and `../compare.py` read all of them. A real phone draws many
  times faster than this container, which needs 0.4 s for a picture.
- **Shorter runs** with 2 of the 34 places: the page loaded again
  in the middle, as a phone does that runs out of memory: it went on by itself after five seconds and fetched nothing twice; the game failing to start: said at
  once, with the game's own reason.
- **In a stand-in for the real viewer:** the start page looks right. Its browser has hardly any 3D graphics: once the game got as far as loading and crawled, twice there
  was no WebGL at all. A first small page had shown there that WebGL 2, WebAssembly, workers and the store are allowed.
- **The store:** three small documents written to the real one, saved with the artifact tools (`db_list`, `as_file`) and read by `results.mjs` as meant; then taken out again.
- **Every file the service holds** equals the one made here (checksums). No game file is missing: whatever the game asks for and doesn't get is noted in the results.
- **Between two copies the page gives the old one's memory back:** about 600 MB stay in this browser. A first version kept 1,270 MB, because it held on to
  one object of the old game.
- **On the owner's phone, 25 December, 11:59 to 12:15 UTC:** two whole runs behind their sign-in, nothing lost, once going on by itself after the page was loaded again. [What it found](../results-2026-12-25.md).

- **The next version, 25 December, 12:49 to 13:17 UTC.** First with a stand-in for the game that answers at once with made-up times, to see the way through in a minute: one tap plays both tests, the page
  loaded again in the middle goes on, both tables stand at the end, a made-up 5 % is found as 5 % and three made-up fast moments are left out. That found two faults: the computer's test threw out good values,
  and the table was too wide for a phone. The same in the stand-in for the real viewer: the second test starts by itself there too.
- **Then with the real game at a phone's size** (fewer places, one round, 9 minutes): flashlight and furniture one after the other, 8 of 8 steps at the first try, no file missing. The record says 0, 0, 1, 0 and
  2 lights lit for the five versions, and the pictures show it. The furniture's new way draws 271 and 207 instead of 309 and 238. Drawing in software takes so long for a picture (140 to 390 ms) that
  the light doesn't show in the time at all: what it costs, only a phone can say.

Before it goes up: hint texts and names in the scripts are checked against `NAMES.md`, and every picture in the packs is looked at.

## What it holds now

**One tap plays every test that isn't done yet on that machine, one after the other.** On a phone that is the flashlight, then the furniture: about ten minutes. On a computer it is the flashlight, then the forest.

| Test | On | What it draws | What it answers |
|---|---|---|---|
| St. Jasper's, first test | a phone | done: [results](../results-2026-12-25.md). Its table stays on the phone that made it, its game made room | what the chapel, the front and the finished campus cost |
| **The flashlight** | a phone as the game sets it; a computer at High | a small dark house, 4 places, each twice a round: nobody has a light; yours off; yours on; three others beside you without and with light (a phone draws two lights at once, a computer four; how many were lit is kept with each place). On a computer today's pale cone and four players on one screen as well | what the light on the rifle costs, before it goes out |
| **St. Jasper's furniture** | a phone | the first test's 34 places: with the front as it lands, with Harlan Pryce Hall as well, and that with the furniture [in one material](../../one-kit-material.md) | whether counted draws are milliseconds on a phone; what Harlan Pryce costs by itself |
| **Market Town's forest** | a computer at High | 16 places, the forest's shadows as they are and the new way (the performance session's mixed forest), for one player and for two on one screen | whether that saves time, and with two players too |

The flashlight and the forest are the performance session's: its scenes, places and rows (`docs/perf/2026-12-24-rail-light/phone/` on `wip/rail-light`), played as its README there asks. The
light is `wip/rail-light-round` 7f7a0e9b1, with each player's own switch. The forest: a704714fa and 6e1a79ca0 (`wip/fix-forest-mixed`). The furniture: main 7d4212bc6 with
[the patch](../../kit-one/kit-one-material.patch). What each test plays, row by row, is in `tests/`.

- **Power saving.** The start page asks for it to be off, and starting is the answer: "Yes, it is off", "No, it is on" or "I don't know". The answer is kept with the run.
- **The phone's own pace.** In the first test every picture suddenly took half to three quarters of its usual time, once for a minute and a half. So the measuring part now times a fixed piece of
  arithmetic before and after each place. Where that runs fast, the place is left out of the table, on the page and in `compare.py`. So is a picture that took under 0.8 of what the place usually takes, in a
  test whose versions are almost alike (`--alike 1`): only versions that are compared with each other count for "usually".

## Another test later

Each one is a folder with its own build, versions and places. `parts.json` lists them.

    node make.mjs … --part <name> --title <text> --out <the folder that holds the page>
      --about <a few words for the list>  --intro <a sentence>  --note <a line under the list>  --places-file <json>  --map <id>  --map-file <json>
      --on phone (or desk: the other never sees it)  --level high (a computer's)  --load <seconds>  --alike 1 (versions of one map, almost alike)
      --scene <script> (sets a scene of its own)  --also <name>=<build> (a second build in the same test)  --share map

- **The page may hold 256 MiB in all.** A test that plays St. Jasper's too takes `--share map`: what is the same it reads from the first test's packs, and a phone
  that ran the first test has those already.
- **What differs between two rows goes into the row's `query`.** The game reads it like its own address: a light that is on or off, four views on one screen. What a
  row may say besides (`stage`, `others`, `own`, `on`, `against`, `game`) stands at the top of `make.mjs`.
- **A test that is done** gets `"over": true` in `parts.json` when its room is needed: its game and maps go, its `kit.json` and packs stay.
- **The page's folder lies with the capacity session.** The easiest way: send it the build's commit, the rows and the places; it puts the test together, looks at the pictures and
  puts it up. Whoever does it alone sends only the new folder and `parts.json`, **with the other tests' lines before their own,** or those are gone from the page.
- **Never while the owner may be measuring.** A page that is open moves to the new version by itself and begins the version it was at once more.
