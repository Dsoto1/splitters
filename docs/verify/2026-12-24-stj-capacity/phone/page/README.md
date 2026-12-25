# The phone test as one private page

The same test as the zip beside it, without a computer: the owner opens a private page on the phone, taps Start and puts the phone down. The page
draws the kit's 34 places in each copy of the map, each copy twice in turns, measures how long one finished picture takes, and keeps the numbers
in its own store, where this session reads them. Nothing has to be sent back.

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

- **In a plain browser here at an iPhone's size** (Chromium, drawing in software; `../drive.mjs`): both rounds with four copies from start to end, with 2 of the 34 places
  (all 34 are being played now); the page loaded again
  in the middle, as a phone does that runs out of memory: it went on by itself after five seconds and fetched nothing twice; the game failing to start: said at
  once, with the game's own reason.
- **In a stand-in for the real viewer:** the start page looks right. Its browser has hardly any 3D graphics: once the game got as far as loading and crawled, twice there
  was no WebGL at all. A first small page had shown there that WebGL 2, WebAssembly, workers and the store are allowed.
- **The store:** three small documents written to the real one, saved with the artifact tools (`db_list`, `as_file`) and read by `results.mjs` as meant; then taken out again.
- **Every file the service holds** equals the one made here (checksums). No game file is missing: whatever the game asks for and doesn't get is noted in the results.
- **Between two copies the page gives the old one's memory back:** about 600 MB stay in this browser. A first version kept 1,270 MB, because it held on to
  one object of the old game.
- **Not tried: a real phone,** and the page behind the owner's sign-in.

Before it goes up: hint texts and names in the scripts are checked against `NAMES.md`, and every picture in the packs is looked at.

## Another part later

Each part of the test is a folder with its own build, copies and places; `parts.json` lists them. `make.mjs --part <name> --title <text> --out <the same
folder>` adds one, and the page then offers each with a button, under the same address.
