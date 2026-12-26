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
| `pictures/` | How the page looks |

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
- **And as a computer at High, 13:17 to 13:47 UTC** (640 × 360 points, 2 of the places, one round): all eight versions of the flashlight, four players on one screen among them, then the forest: 12 of 12
  steps at the first try. Lit: 0, 0, 1, 0, 4, 0 (today's cone isn't a light), and 0 and 4 with four players. Every picture looked at: the scenes are the ones meant, and the forest looks the same both ways.
  The new forest draws 157 and 262 instead of 596 and 453, with two players 648 and 719 instead of 842 and 912. It found two faults, both mended:
  - The table said the new forest "couldn't be measured". It was so much quicker (in software by 77 %, with two players by 39 %) that the rule against the machine's own fast moments threw it out. That rule
    now holds only for versions that differ by a few percent, the furniture's; the timed arithmetic beside each place guards the others.
  - Two small pictures were missing, a portrait and a weapon's icon. Which ones a match shows is chance, so the page now holds all 369.
- **The way through once more, with the lead's wishes, 13:48 to 14:03 UTC,** again with made-up times and this morning's two runs in the stand-in store: phone, computer, and a computer stopped after the
  flashlight and opened again later (it then offers the forest alone). No fault left.
- **The furniture's test made anew from what lands next, 14:12 to 14:18 UTC,** with the real game at a phone's size (2 of its 34 places, one round): 3 of 3 versions at the first try, no file missing.
- **It went up on 25 December, 14:21 UTC:** 98 files, 246 MiB. Nobody was measuring, the first test's two runs stayed in the store, and every file the service holds equals the one tried here (checksums).

### How it looks

The start page [on a phone](pictures/1-start-phone.png) and [on a computer](pictures/2-start-computer.png), [while it measures](pictures/3-measuring-phone.png), and
[this morning's two runs](pictures/7-first-test.png), as the page shows them. With **made-up numbers**, marked in orange: the end [on a phone](pictures/4-tables-phone.png), a computer
[between its two tests](pictures/5-between-computer.png) and [at the end](pictures/6-tables-computer.png).

Before a version goes up, a script holds hint texts and names in the game's files against `NAMES.md`. Models and pictures are the game's own, out of this repository.

## The third version: up since 26 December, 15:54 UTC

On the lead's word, at the same private address, for the owner alone. All 98 files the service holds equal the ones tried here (checksums), and the first test's two runs are still in the store. What stands further down about the second version's furniture test no longer holds.

- **One tap, about 11 minutes on a phone by the page's own estimate** (flashlight 4, St. Jasper's 7), after a first download of up to 195 MB. A phone that ran the first test has most of it already. A guess from the first test's times, not timed on a phone.
- **The flashlight** stays as it is, with its own older build (7f7a0e9b1): it isn't on main yet. **Market Town's forest** stays too, on a computer. The furniture's test goes.
- **St. Jasper's, new:** main 5431830532 with `wip/room-sun` 0e31d88bb joined, 46 places and a walk, twice in turns ([rows](tests/campus.json)): the map before the drill course, today's map, and today's with rooms the sun doesn't reach through the walls (Low only, off by `?perfoff=roomsun,roomceil`).
  The end shows each version's loading time and the longest picture on the walk past the dormitories, the smaller one of two rounds.
- **Tried here, in software:** all 47 in all three versions once (24 minutes), then packed, both of a phone's tests after one tap, 5 places in one round: every step at the first try, no file missing. 98 files, 248 of 256 MiB. Every packed file equals its build's.
  Rooms without the sun took 7 % longer a picture in the long trial, 3 % at three places in the short one; the loading was no longer. One round each: only a phone can answer it.
- **A rule mended:** the timed arithmetic runs at two speeds by itself in this browser (7.3 and 9.3 ms) while the pictures take as long as ever, and 54 of 141 good values were thrown out for it. Now the picture must have been quicker too. `compare.py` reads older runs with the new rule too.

## What it holds now

**One tap plays every test that isn't done yet on that machine, one after the other.** On a phone that is the flashlight, then the furniture: about ten minutes. On a computer it is the flashlight (about six
minutes), then the forest (about four). There the flashlight's table stands first: the forest begins by itself after 30 seconds, or one stops and has answered what the flashlight waits for.

| Test | On | What it draws | What it answers |
|---|---|---|---|
| St. Jasper's, first test | a phone | done: [results](../results-2026-12-25.md). Its game made room; its runs stay in the store, and the page shows them on every machine | what the chapel, the front and the finished campus cost |
| **The flashlight** | a phone as the game sets it; a computer at High | a small dark house, 4 places, each twice a round: nobody has a light; yours off; yours on; three others beside you without and with light (a phone draws two lights at once, a computer four; how many were lit is kept with each place). On a computer today's pale cone and four players on one screen as well | what the light on the rifle costs, before it goes out |
| **St. Jasper's furniture** | a phone | the first test's 34 places: main's map with the nine front buildings, then the next landing's (Harlan Pryce Hall, 52 small mends, a lamp post), then that with the furniture [in one material](../../one-kit-material.md) | what the next landing costs, nearly all of it Harlan Pryce; whether counted draws are milliseconds on a phone |
| **Market Town's forest** | a computer at High | 16 places, the forest's shadows drawn the old way and the new way (the performance session's mixed forest, in the game since 25 December, 13:06 UTC), for one player and for two on one screen | what it saves on a real computer, and whether it stays as it is |

The flashlight and the forest are the performance session's: its scenes, places and rows (`docs/perf/2026-12-24-rail-light/phone/` on `wip/rail-light`), played as its README there asks. The
light is `wip/rail-light-round` 7f7a0e9b1, with each player's own switch. The forest: a704714fa and 6e1a79ca0 (`wip/fix-forest-mixed`). The furniture: `wip/st-jaspers-lamp` 623eda7dc, what lands next,
with [the patch](../../kit-one/kit-one-material.patch); the front's map is main's own of 98d6afb43. All three are drawn by that one build, so the joined paths are in each of them. What each test plays, row by row, is in `tests/`.

- **Power saving.** The start page asks for it to be off, in one line with Wi-Fi, and starting is the answer: "Yes, it is off", "No, it is on" or "I don't know". The answer is kept with the run.
  So is the kind of connection, Wi-Fi or cellular, where the phone tells it: after the first test nobody could say which run was which.
- **The phone's own pace.** In the first test every picture suddenly took half to three quarters of its usual time, once for a minute and a half. So the measuring part now times a fixed piece of
  arithmetic before and after each place. Where that runs fast, the place is left out of the table, on the page and in `compare.py`. So is a picture that took under 0.8 of what the place usually takes, in a
  test whose versions are almost alike (`--alike 1`): only versions that are compared with each other count for "usually".

## Another test later

Each one is a folder with its own build, versions and places. `parts.json` lists them.

    node make.mjs … --part <name> --title <text> --out <the folder that holds the page>
      --about <a few words for the list>  --intro <a sentence>  --note <a line under the list>  --places-file <json>  --map <id>  --map-file <json>
      --on phone (or desk: the other never sees it)  --level high (a computer's)  --load <seconds>  --about-desk <text> (on a computer, where that is more)
      --alike 1 (versions that differ by a few percent only; never where one may be a good deal quicker)
      --scene <script> (sets a scene of its own)  --also <name>=<build> (a second build in the same test)  --share map

- **The page may hold 256 MiB in all.** A test that plays St. Jasper's too takes `--share map`: what is the same it reads from the first test's packs, and a phone
  that ran the first test has those already.
- **What differs between two rows goes into the row's `query`.** The game reads it like its own address: a light that is on or off, four views on one screen. What a
  row may say besides (`stage`, `others`, `own`, `on`, `against`, `game`) stands at the top of `make.mjs`.
- **A test that is done** gets `"over": true` in `parts.json` when its room is needed: its game and maps go, its `kit.json` and packs stay. The page then shows its runs from the store, with
  the line `"note"` above them: what they came to when they were read properly.
- **The page's folder lies with the capacity session.** The easiest way: send it the build's commit, the rows and the places; it puts the test together, looks at the pictures and
  puts it up. Whoever does it alone sends only the new folder and `parts.json`, **with the other tests' lines before their own,** or those are gone from the page.
- **Never while the owner may be measuring.** A page that is open moves to the new version by itself and begins the version it was at once more.
