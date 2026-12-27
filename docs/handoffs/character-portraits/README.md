# Tile Trigger character paintings

**Lane A · 27 December 2026 · MENU-DESIGN**

The owner approved all 226 selected looks for Collection. This handoff contains **210 additions and four revisions**. Balam and all 11 Ziggy looks already match the selected artwork. Keep Pilot Ziggy as the family default and Disco as a variant.

[Download metadata and saved crops](character-crops.json) · 113.7 MiB in 214 full-frame WebPs. Art by Astra for the owner using OpenAI image generation. The owner authorized these optimized copies for public handoff. Original PNGs and alternate takes are excluded.

## Five updated markings · 27 Dec 2026

Use these five replacements within the 210 additions. The [earlier WebPs](https://github.com/Dsoto1/splitters/tree/dce263d5744ac3653a9388b98b73411551f600ab/docs/handoffs/character-portraits) remain available for comparison. The owner retains the 3D model work.

| Look | Revised detail | Face starts from left (Lane A) |
| --- | --- | ---: |
| [core.fennec](core.fennec.webp) | Fictional racing patches on the suit | 52% |
| [core.bikergirl](core.bikergirl.webp) | Lightning bolt on the jacket | 68.5% |
| [core.emeraldrobot](core.emeraldrobot.webp) | Crown on the forearm | 65.5% |
| [core.crewmedic](core.crewmedic.webp) | Neon cyan cross on the pouch | 62% |
| [core.medicautomaton](core.medicautomaton.webp) | Neon cyan crosses, including the pouch and background | 51.5% |

The [manifest](character-crops.json) gives the new WebP hashes and carries over the grid, backdrop and phone framing from [A’s import branch](https://github.com/Dsoto1/splitters/blob/186152d01e56be2876a14c9854197cae10f5df36/content/character-art.json). The five canvases remain 1672 × 941. Verify the markings and framing in each view before clearing each hold. Hyena, Larry, Veteran Crew and Patton keep their existing paintings for in-game review.

## Import

Use these files as artwork inputs on a separate implementation branch. Keep this handoff branch out of main. Match the look IDs to the game roster, preserve unlocks and family links, and record the pinned handoff commit in asset provenance.

1. Verify each file against its WebP SHA-256 and dimensions in the manifest. The copies retain the original composition and pixel dimensions, with WebP quality 94. Each is 1,672 pixels wide and 940 or 941 pixels tall.
2. [Lane A’s importer](https://github.com/Dsoto1/splitters/blob/186152d01e56be2876a14c9854197cae10f5df36/tools/content/character-art.mjs#L153-L160) accepts the WebPs directly. Use a clean input folder because a same-name PNG takes precedence. Update the five source hashes and provenance before rebuilding the small game files.
3. This handoff has 28 saved crops plus five starting sets above. The other 181 entries have no framing here. Preserve A’s work on those views. Each triple gives CSS horizontal position, vertical position and width in percent for the square grid, 985 × 750 backdrop or 390 × 317 phone view.
4. Export the game’s own small files. Keep the 1,672 px backdrop within 150,000 bytes and the 256 px square within 20,000 bytes. Check rapid changes, fallback art, readability, mobile loading and memory before widening the rollout. Keep Home framing independent from Collection.

## Four revised backgrounds

Retain the older takes for comparison. Check the four background revisions separately from the five marking changes. Check Rio’s beak against the text before keeping the low label placement.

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
