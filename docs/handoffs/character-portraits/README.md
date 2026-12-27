# Tile Trigger character paintings

**Lane A · 27 December 2026 · MENU-DESIGN**

The owner approved all 226 selected looks for Collection. This handoff contains **210 additions and four revisions**. Balam and all 11 Ziggy looks already match the selected artwork. Keep Pilot Ziggy as the family default and Disco as a variant.

[Download metadata and saved crops](character-crops.json) · 113.7 MiB in 214 full-frame WebPs. Art by Astra for the owner using OpenAI image generation. The owner authorized these optimized copies for public handoff. Original PNGs and alternate takes are excluded.

## Import

Use these files as artwork inputs on a separate implementation branch. Keep this handoff branch out of main. Match the look IDs to the game roster, preserve unlocks and family links, and record the pinned handoff commit in asset provenance.

1. Verify each file against its WebP SHA-256 and dimensions in the manifest. The copies retain the original composition and pixel dimensions, with WebP quality 94. Each is 1,672 pixels wide and 940 or 941 pixels tall.
2. The [current importer](https://github.com/Dsoto1/splitters/blob/3eb890453248dabbba33c65732f5eb2027f70989/tools/content/character-art.mjs#L128-L161) reads only files named for the look with a PNG extension. For the unchanged importer, decode each selected WebP into a temporary PNG at its existing dimensions. Record the temporary PNG’s actual SHA-256 for the import, keeping the WebP hash and conversion method for provenance. Changing the extension alone leaves the wrong format. If using WebP inputs directly in a future importer, use the supplied WebP hashes.
3. Start with the 28 looks below. The grid, backdrop and phone triples give CSS horizontal position, vertical position and width in percent. They target a square, a 985 × 750 stage and a 390 × 317 phone stage. Check the face and full character on each. The other 186 need framing before import. Do not fill missing settings with generic values.
4. Export the game’s own small files. Keep the 1,672 px backdrop within 150,000 bytes and the 256 px square within 20,000 bytes. Check rapid changes, fallback art, readability, mobile loading and memory before widening the rollout. Keep Home framing independent from Collection.

## Revisions

Retain the older takes for comparison. All four revised paintings need fresh framing. Check Rio’s beak against the text before keeping the low label placement.

| Character | Replacement |
| --- | --- |
| Juno Hartwell | [core.crewpilot](core.crewpilot.webp) |
| Quartzanox | [core.crystalalien](core.crystalalien.webp) |
| Rio Flyguy | [core.flamingo](core.flamingo.webp) |
| T-350 | [core.t350](core.t350.webp) |

## First 28 with saved crops

- [core.abe](core.abe.webp)
- [core.apexscrapper](core.apexscrapper.webp)
- [core.badgeragent](core.badgeragent.webp)
- [core.cheetah](core.cheetah.webp)
- [core.coachtortoise_future](core.coachtortoise_future.webp)
- [core.darkastronaut](core.darkastronaut.webp)
- [core.goblinwarlord](core.goblinwarlord.webp)
- [core.grizzelda](core.grizzelda.webp)
- [core.karen](core.karen.webp)
- [core.knight](core.knight.webp)
- [core.merc_gladiator](core.merc_gladiator.webp)
- [core.merc_hunter](core.merc_hunter.webp)
- [core.merc_smuggler](core.merc_smuggler.webp)
- [core.merc_wasteland](core.merc_wasteland.webp)
- [core.officeworker](core.officeworker.webp)
- [core.ricochet_pearl](core.ricochet_pearl.webp)
- [core.salaryman](core.salaryman.webp)
- [core.skeleton_civilwar](core.skeleton_civilwar.webp)
- [core.skeletonbiker](core.skeletonbiker.webp)
- [core.snikkit](core.snikkit.webp)
- [core.t350_disco](core.t350_disco.webp)
- [core.t350_lifeguard](core.t350_lifeguard.webp)
- [core.t350_suit](core.t350_suit.webp)
- [core.t350_tourist](core.t350_tourist.webp)
- [core.t350_tutu](core.t350_tutu.webp)
- [core.unclesam](core.unclesam.webp)
- [core.zombiesoldier1](core.zombiesoldier1.webp)
- [core.zombiesoldier2](core.zombiesoldier2.webp)
