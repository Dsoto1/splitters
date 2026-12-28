# Stocks, charms, finishes and the compact scope, behind a switch

28 December 2026. Step 3. [gun-pieces.patch](gun-pieces.patch), one commit. It goes on main d9d3b17a5 after three others, in this order:
held-lod, picks-64, gun-items. Nothing under `packages/server` or `infra`, no map format number.

**The switch.** Off for everyone. `?gunitems=1` in the address turns the items on, with only the earned ones used; `?gunitems=all` opens every one.
`tiletrigger.gunitems` in the browser's storage does the same. Off, nothing is drawn on anybody, sent or read; picks already made stay in the list.

## What takes what

| Item | Key in the picks list | Guns |
| --- | --- | --- |
| Stock | `<gun>-st` | 8 (the machine pistol the light one only) |
| Charm | `<gun>-ch` | 5: SMG, burst rifle, shotgun, sniper, pistol |
| Finish | `<gun>-fi` | 56: pistols, rifles, SMGs, sniper rifles, shotguns |
| Compact scope | the gun's own key, `compact` | 15, all that take the 2× optic |

For the Gunsmith: `gunPieceKey(gun, slot)`, `gunPieceKinds(gun, slot)` and `takesCompact(gun, 'compact')` from `@tiletrigger/shared/gunPieces`; whether an item
is open from `gunItemState` (step 2). `attachPieces` in `game/gunPieces.ts` puts them on a gun drawn on a page. They are not among today's
attachment slots, so the Armory and Gunsmith show nothing new until their own rows are in.

## More than 64 picks at a host

What has no room in `op` goes in a second field, `op2`, 64 more. The shared reader joins the two. An older host reads `op` alone, and there the
sights and attachments it knows come first. The account still keeps 64.

## Pictures

All from this container (software drawing), training range, burst rifle with heavy stock, lantern, snow finish and compact scope. All looked at.

- [match-high.jpg](match-high.jpg): left with the set, right plain; others at 6 and at 20 m.
- [others.jpg](others.jpg): the others at 6 m, enlarged; above with the set.
- [views.jpg](views.jpg): two and four views on High, then one, two and four on Low, and the scope on a shared screen.
- [finish-forest-56.jpg](finish-forest-56.jpg): every gun that takes a finish, High. Only forest was looked at on all; the others on the trial guns earlier.
- [compact-scope.jpg](compact-scope.jpg): all 15 guns, aimed and at the hip.

## Cost

Seven or fewer others in a row, everyone with the full set, against the same scene without. Draw calls / triangles of the whole picture:

| | Others at 6 m, with | plain | at 20 m, with | plain |
| --- | --- | --- | --- | --- |
| High, one view | 496 / 1,426k | 500 / 1,488k | 503 / 1,063k | 507 / 1,126k |
| High, two | 1,234 / 3,034k | 1,246 / 3,075k | 1,244 / 2,395k | 1,247 / 2,436k |
| High, four | 2,162 / 5,469k | 2,178 / 5,400k | 2,160 / 4,966k | 2,167 / 5,002k |
| Low, one | 247 / 450k | 250 / 476k | 247 / 297k | 249 / 347k |
| Low, two | 605 / 1,043k | 607 / 1,032k | 604 / 769k | 602 / 823k |
| Low, four | 1,004 / 1,649k | 1,008 / 1,682k | 999 / 1,511k | 1,001 / 1,541k |

Per gun, others' near: 15,557 triangles with, 15,596 plain. Your own: 45,589 with, 53,676 plain. The plain gun carries its own red dot here. In two
rows the set is higher (by 69k and 11k) and in one it has two more draws; other things in the scene moved between the two readings, and I did not separate that out.
A gun with nothing on it gets one more draw from its first stock, charm or scope; a finish adds none. No frame times: they would say nothing here.

## The split-screen scope of HELD-LOD

Tried in a match with two views. Player 1 aims a sniper rifle (4×): at 20 m all six guns are near models in that view and far ones in player 2's, at the same time.
At 45 and 70 m both are far. Let go, both are far again. A gun and its pieces never differed.

## Tests

`gunPieces.test.ts` (5) in shared, `gunItems.test.ts` (6) in client, and `picks64.test.ts` with hosts old and new. 111 related files: 2,269 passed. Types clean,
content check OK. No full test run, no check run, no hosted match between two machines.

## Flaws

- Scopes that are part of a gun's own model (Blaster X-42, NOVA-6, Twin-Shot and Desert Carbine) are painted too, lens and all.
- A finish waits for its shader: the gun shows its own colours for a moment the first time.
- Someone see-through (a cloaked teammate) holds the gun in its own colours, not the finish. Read in the code, not looked at.
- A crowd's guns (many players) show no pieces, as they show no attachments today.
- The Armory's turning gun does not show the pieces yet; that page is lane A's.
- The flicker check was not run: the finish and the pieces give off no light and do not move.
