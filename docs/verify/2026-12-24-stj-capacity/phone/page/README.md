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

## What such a page may hold, and what that means here

- **No model files as such.** Scripts, WebAssembly, pictures, films, fonts and JSON are served, a `.glb` is refused. So models and pictures lie in a few
  JSON files, one record a file, and `files.js` answers the game's own requests from them.
- At most 512 files and 256 MB in one version, none over 32 MB. The game's scripts are bundled into two for that reason: one for the page, one for the
  match. What is loaded on demand still runs only when it is asked for.
- **The page may not keep the screen on.** The kit's silent film does it instead, started by the tap.
- **Loading seconds mean nothing here** (everything comes from memory), so the table doesn't show them.
- The viewer round the page needs memory of its own, so a phone has less left for the game than at the game's own address.

## Another part later

Each part of the test is a folder with its own build, copies and places; `parts.json` lists them. `make.mjs --part <name> --title <text> --out <the same
folder>` adds one, and the page then offers each with a button, under the same address.
