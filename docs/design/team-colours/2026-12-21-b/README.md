# Grove and Coral: pictures (RECUR-TEAMS-a option B, 2026-12-21)

The owner chose option B of the RECUR-TEAMS-a study (`docs/design/team-colours/2026-12-21-recur-teams-a.md` on branch
`proto/team-colours`): two identities appended to the owner's 20, **Grove** (GRV, `#00a569`) and **Coral** (CRL,
`#ffa5b4`), in no close group. Their emblems are drawn in-house in `packages/client/src/game/teamEmblems.ts`, in the
style of the other 20: one flat silhouette, even-odd holes, thick round-capped strokes.

- **Grove**: a leaf, tip to the upper right, on a short curved stem. The midrib and two pairs of side veins are cut
  out as one shape, angled towards the tip and stopping short of the edge.
- **Coral**: a branching coral on a rock. One trunk splits into five thick branches, each ending in a round knob.

Taken from the real client (`pnpm build`, `vite preview`, Chromium), as the study's pictures were taken: Match setup's
team cards after **Random teams**, with the Colour vision setting saved as Options saves it. Math.random was seeded
(mulberry32), and the seed is the first one whose draw holds both Grove and Coral (`shots.json` lists each draw and its
seed). Beside each shot are the same pixels through the setting's simulation (`colourSim.ts`): deuteranopia and
protanopia for Red-green safe, tritanopia for Tritanopia. The game itself never filters the screen.

| file | what it shows |
|---|---|
| `emblems-grove-coral.png` | the two emblems on the emblem plate at 220 px, then at 48, 24, 16 and 12 px |
| `emblems-22.png` | all 22 on the plate (Grove and Coral dashed); at HUD sizes 24, 16 and 12 px with the tag, on dark and on light; on the plate under each simulation |
| `setup-default-7.png`, `setup-default-8.png` | Random teams at 7 and 8 teams, normal vision |
| `setup-redgreen-7.png`, `setup-redgreen-8.png` | Red-green safe, with the deuteranopia and protanopia copies |
| `setup-tritan-7.png`, `setup-tritan-8.png` | Tritanopia, with the tritanopia copy |

What they show:
- All six draws show no closeness warning, and none holds two teams of one close group.
- At 12 px Grove still reads as a leaf, and Coral as a small branching shape. Coral is the lighter of the two, with a
  similar stroke weight to Rift's and Echo's.
- On the light background Coral's pale pink is faint, as Frost's and Phantom's are; Wraith's white is fainter still.
  The HUD draws team colours as they are, so this applies to all the pale team colours.
- Red-green: under deuteranopia and protanopia Grove becomes a muted khaki. At 7 teams it sits beside Talon's dark olive
  and Reign's yellow-olive, and at 8 beside Ember's olive and Onyx's grey. It clears the 12 bar, and lightness and the
  emblems tell the cards apart. Coral turns light grey, lighter than Onyx and darker than Wraith.
- Tritanopia: Grove becomes a teal, and Coral stays a salmon pink beside Volt's very pale pink and Talon's red-pink.
  They are told apart mostly by lightness. Under tritanopia Grove is close to Rook (ΔE 2.4 in the study), and Random
  never puts the two together with the setting on.
