# A friend on an older page joins a newer host (OLD-PAGE-PIECE)

Asked for by the owner (23:20 UTC 22 Dec: "B checks an older client joining a newer host and the reverse. Resolve OLD-PAGE-PIECE before introducing any new family") and by GPT (first join, retry and recovery on d37bb9cff). Played on 23 Dec 2026, 00:02 to 00:15 UTC, by lane B's lead.

**With the repair a friend whose page is older gets one plain sentence, tries no further, and is back in the match after a reload.** Without it the same friend is told a piece's internal name, or is sent round for two minutes first.

![The menu after each case: today on the left, with the repair on the right](menu.jpg)

| | today (10f6e5ea5) | with the repair (d37bb9cff) |
| --- | --- | --- |
| In play when the host goes to a map with a piece the page doesn't know | nine tries, 127 s, then "Disconnected: the host changed map (couldn't get back in)"; the host's match sees them come and go nine times | one try, 19 s, then the sentence below; no further try in the next 20 s |
| First join by the link | "Disconnected: invalid map: prop prop_055 uses unknown model "prop.ge_wingback_chair"" after 13 s | the sentence below after 10 s, one try |
| First join by typing the code | the same line after 10 s | the sentence below after 13 s, one try |
| After a reload | in play again, 25 to 46 s | in play again, 24 to 44 s |

The sentence: "This game's map has something your page doesn't know yet. Reload the page to update."

After the reload the friend who came by the link, and the one who had been playing, are back in with nothing else pressed; the one who typed the code types it again.

## How it was played

`old-page.mjs`, from a checkout with its node_modules, once for each build (`record.jsonl` holds every line both pages showed, the tries and when the host's match saw the friend come and go). Real pages, a real data link and the repository's own hub, all on one machine, software rendering. The host opens Phase 0 Arena, takes a join code and later picks Ravenscroft Hall from its panel.

The older page is the same build with one piece missing from its list: its scripts are served with the name of Ravenscroft Hall's wing chair changed, so the chair in the host's map is a piece this page has never heard of. A reload gets the scripts as they are, which stands for the update.

## Once more, on the build that is on main

23 Dec, 06:24 to 06:29 UTC, GitHub's own build of LANE-B-NEXT-4 (7bae9a9d3; main has had its code since 06:12 UTC), the same script
(`record-next4.jsonl`). The friend who was playing reads the sentence after 23 s, the one who comes by the link after 9 s, the one who types
the code after 9 s; one try each, none more in the next 20 s, and after a reload all three are in play again (19, 39 and 28 s).

## What it doesn't show

- A page of a real older release. The case is the one the asset work makes (a new piece in an old page); an older map format is another one (`FORMAT_TOO_NEW` in `rejoinPolicy.ts`, unit tests only).
- Several machines, Safari, a real graphics card. Times are this machine's.
- The other way round, a newer page at an older host: ALIAS-ON-JOIN in docs/QUEUE.md.
- On a phone held upright (390 x 844) the sentence lies over the featured map's card and is hard to read, as every line in that place is today: MENU-STATUS-NARROW in docs/QUEUE.md.
