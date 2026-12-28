# KIT-TAKES-OVER: an older page against a newer host, and the other way round

Weapons session, 2026-12-28. **It holds, both ways.** The older page is main fb026beb4 (version 0.13.0), the newer one lane A's 3f1382889
merged with that main; the hub ran from 0.13.0, with accounts on (a key and a pool made up for the test, `jwks.mjs.txt`).
`mixed.mjs.txt` is the check. A rehearsal on the main before 0.13.0 gave the same.

What it does, each way round: one page hosts, the other joins by code, signed in and listed. For every replaced piece both pages are
asked the same 102 questions (at what distance a round, and a body's box, meets something, from 12 sides at 4 heights and from above).
The guest stands before one piece of each kind (a picture) and walks into up to five kinds. The bots' ground around each piece is
compared between the two hosts. Then MapMaker: a map saved by one opened by the other.

| Map | Pieces | Host and guest differ | Bots' ground, one host against the other | Boxes, one host against the other |
|---|---|---|---|---|
| eagle_spires | 46 | 0 of 4,692, both ways | 46 of 46 the same | the same |
| jade_sanctum | 43 | 0 of 4,386, both ways | 43 of 43 | the same |
| hollowmere_manor | 38 | 0 of 3,876, both ways | 36 of 38: the two banners the branch moves in the map | differ at those two and their neighbours |
| iron_tide | 4 | 0 of 408, both ways | 4 of 4 | the same |

- The guest walked into the pieces and stood where the host had them, to the millimetre.
- No page error, no missing file; the hub took both pages' sign-in, ticket and listing.
- All eight MapMaker pairs opened without an error and with every entity the same.
- Rounds between the two hosts do differ by design, as they meet the drawn shape: up to 0.23 m at Eagle Spires, more where a round
  passes beside the one shape and not the other. The guest always agrees with its host.
- **A guest draws its host's pieces.** The host sends the map as it plays it, so 0.13.0 visiting a new host shows our pieces, and the new
  version visiting a 0.13.0 host shows the old ones (`guests.jpg`). What is seen and what stops a round agree on both sides.
- Every kind of piece was seen drawn, on every map. Hollowmere's two banners were out of the picture taken there; the banner was seen
  in Jade Sanctum.
- Pieces can be broken: in one run a piece shot by the bots looked like a difference (11 box questions). The check now keeps them whole.

## Merging the branch with 0.13.0

One file conflicts, `packages/client/public/thumbs/palette.json`. **Leave its conflict markers in and run `pnpm content:rebuild`:** it takes
the pictures from both sides and finishes by itself, nothing to render, content check green. With one side taken first, the other side's
pictures are missing and the rebuild wants a built client to render them (it stopped there for me).
