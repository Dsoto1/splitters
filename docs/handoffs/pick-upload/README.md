# PICK-UPLOAD-SIZE: what a host sends for a Community Pick

31 December 2026. `pick-upload.patch`, one commit on main 1260f28c4f (`git am`). Page only: nothing under `packages/server`.
With `own-blood.patch` in one round, only CHANGELOG.md needs joining by hand.

**Three faults, one upload.**

1. *Size*, as GPT said. The map as played went up indented. The hub's reading refuses more than 3 MiB and marks the version failed for good.
2. *Identity*, found on the way. A map as played has its set pieces unfolded and its ground cut for basements. Those cuts aren't in the
   map format, so the hub reads another version than the one listed and refuses it, however small. Of 90 maps here this is so for the two with
   such pieces (St. Jasper's and the coverage map).
3. *The answer.* The hub says HTTP 200 with `failed` for a map it refuses; the page read neither that nor an error. It also gave up after
   20 s, though the hub's check may take two minutes.

**Mend.** The host sends the file the map was opened from. If that isn't the version listed (a track, whose cars join at the start: 4 of 90) or there is no
file (a match taken over from its host), it sends the map as played in one line. Before sending, the page reads the text as the hub does
and sends it only if the version is the listed one. It waits 150 s and reads the answer; a refusal goes to the console.

| St. Jasper's as a community map | Characters | Gzipped | Hub |
|---|---|---|---|
| As played, indented (before) | 3,146,794 | 190,301 | refused: over 3 MiB |
| As played, in one line | 1,832,079 | | refused: another version |
| Its own file (now) | 764,429 | 99,159 | pick |

A made-up map of 2,399,575 bytes (3,236,924 indented), gzipped and plain: the old form refused, its file taken.

**Checks.** `pickUpload.test.ts`, 6 cases against the hub's own handler and store, one of them with the hub's whole check: status `pick`, the same
identity, and both still so when the hub starts again on its files. It takes about 40 s. Browser flow `community`: passes, with a new check
that a host who leaves sends the map exactly as saved, under the listed version (the hub's answers are stood in for there).

**Limits.** A map with set pieces in a match taken over from its host has no file at hand: nothing is sent, and the hub asks the next host. A version the hub has already marked failed
stays so; it needs a new version of the map. The host sees no message in the game, only the console line; the creator sees
the status under Profile, Community maps.
