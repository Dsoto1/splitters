# MR02-E: what a refused Save says (lane B core-feel, 22 Dec 2026)

`wip/fix-refused-save-wording` dd17a1714, from main ab42c360f. Words agreed with lane B's lead; words only, nothing more or sooner is written.

When the browser's storage refuses a Save, MapMaker said "Could not save to browser storage — use Export to keep a copy", even with the
changes safe in Open… as a draft. Now:

| When | It says |
|---|---|
| At once, true in every case | Not saved: this browser's storage refused it. Export the map to keep a copy |
| The draft of that edit (or a later one) has finished writing | Not saved: … Your changes are in Open… as a draft. To keep them as a file, export the map |
| The draft was refused too | Not saved, and no draft either: … Your changes are only on this screen. Export the map before you close it |
| Save as a copy | the same, after: You're now editing the copy, "Alpha copy". |
| Another map came in meanwhile | "Alpha" was not saved: <why>. Its changes are kept as a draft in Open… (or, not known: Check Open… for a draft of it) |

- **Why the drafts list isn't asked:** it shows a draft before its write has finished. The message goes by the finished write.
- **Tests** (`packages/client/test/refusedSave.test.ts`, 13; 12 fail on main, the 13th checks the toast's time, which already held):
  draft before, after, late, refused, deleted, only of an older edit, nothing unsaved, a new map never edited, a second try that works,
  the copy, another map.
- **Real page** (Chromium, Ctrl+S, autosave left to its own time; `page.mjs`, `messages.png`): Save right after an edit: the first line,
  then the draft's. Draft already written: the draft's line at once. Both refused: the last line, and no draft after a reload. As a
  copy: names the copy. In every case the saved file is unchanged, and a fresh page finds the drafts the message promised; no page errors.
- **The draft was there in every refused case that says so.** No save bug found.
