# The phone test as one private page

The same test as the zip beside it, without a computer: the owner opens a private page on the phone, taps Start and puts the phone down. The page
draws the kit's 34 places in each copy of the map, each copy twice in turns, measures how long one finished picture takes, and keeps the numbers
in its own store, where this session reads them. Nothing has to be sent back.

![Start, measuring, end](pages.jpg)

The four versions of the map are without the tennis court's new fence; the start page says so. The court would need a new build and with it a new upload, and it adds one
draw at most to each version alike.

It is private to the owner's account. Its address isn't written down here, because this repository is public.

| File | |
|---|---|
| `index.html`, `run.js` | The page: loads the game's files once, plays one copy after the other, shows how far it is and the table at the end |
| `files.js` | Runs first in the game's own page and hands it the models and pictures the page has already loaded |
| `../kit/files/measure.js`, `table.mjs` | The measuring part and the table, shared with the zip |
| `vite.phone.ts` | The game's build with addresses that work in a folder |
| `make.mjs` | Puts the page together |
| `results.mjs` | Turns what the store holds into a `results.json` for `../compare.py` |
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

Before it goes up: hint texts and names in the scripts are checked against `NAMES.md`, and every picture in the packs is looked at.

## Another part later

Each part of the test is a folder with its own build, copies and places. `parts.json` lists them, and the page offers each with a button, under the same address.

    node make.mjs … --part <name> --title <text> --out <the folder that holds the page>
      --intro <first sentence>  --note <a line under the list>  --places-file <json>  --map <id>  --desk 1 (for a computer, not a phone)

- **The page may hold 256 MiB in all, and the map's part takes 145.** A part that plays St. Jasper's too takes `--share map`: what is the same it reads from the first
  part's packs. Tried here with a small second part: 29 MiB more, the start page and the way through.
- **What differs between two rows goes into the row's `query`.** The game reads it like its own address: a light that is on or off, four views on one screen.
- **The page's folder lies with the capacity session.** The easiest way: send it the build's commit, the rows and the places; it puts the part together, looks at the pictures and
  puts it up. Whoever does it alone sends only the new folder and `parts.json`, **with the first part's line before their own,** or the first part is gone from the page.
- **Never while the owner may be measuring.** A page that is open moves to the new version by itself and begins the copy it was at once more.
