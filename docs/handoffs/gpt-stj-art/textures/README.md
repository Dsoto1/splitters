# St. Jasper’s Military Academy · Interior collection

**STJ-ART / INDOOR-LOOK · 2 January 2027 · For Lane B**

[Placement and UV manifest](atlas.json) · [View the collection at full size](collection.jpg) · [Original handoff and impact marks](../README.md)

The owner chose generated art for the interiors. Use the historical collection first. The four modern studio portraits follow the owner’s uniform reference and are separate from the historical displays. Leave that sheet unloaded unless a contemporary display is selected. The previous vertex-colour studies are available for comparison.

![The Academy collection showing the 21 historical works, including six class photographs and the 1953 rugby cup, with four contemporary officers kept separate](collection.jpg)

## Files to take

| Sheet | Works | Medium and High | Low |
| --- | ---: | --- | --- |
| Rooms | 7 | [1024² · 308,256 bytes](rooms-standard.webp) | [512² · 76,066 bytes](rooms-low.webp) |
| Gallery | 14 | [1024² · 307,050 bytes](gallery-standard.webp) | [512² · 79,486 bytes](gallery-low.webp) |
| Optional contemporary officers | 4 | [512² · 48,786 bytes](officers-standard.webp) | [256² · 16,026 bytes](officers-low.webp) |

Only take the selected WebPs into the approved content pipeline. Use the manifest at build time. Leave the preview, prior geometry and handoff branch out of the game. The separate impact pack has no changes in this revision.

## Placement

| Surface | Artwork | What stays |
| --- | --- | --- |
| [Mantel](https://github.com/Dsoto1/splitters/blob/24e0be6c58144341092673aad89685fd224fa0b5/tools/content/kit/messhall.mjs#L624-L644) | Wexcombe at Dusk on the landscape face | Keep the moulding. Start with one, then check scales 1 and 0.85. |
| [Single portraits](https://github.com/Dsoto1/splitters/blob/24e0be6c58144341092673aad89685fd224fa0b5/tools/content/kit/campus.mjs#L3208-L3227) and [honours](https://github.com/Dsoto1/splitters/blob/24e0be6c58144341092673aad89685fd224fa0b5/tools/content/kit/campus.mjs#L1538-L1566) | Arden on the uncapped canvas, Grey Cap on the capped canvas, Old Admiral on the blue officer panel | Keep the plaques, empty mounts, roll and frames. |
| [Orders desk](https://github.com/Dsoto1/splitters/blob/24e0be6c58144341092673aad89685fd224fa0b5/tools/content/kit/office.mjs#L198-L214) and [walnut case](https://github.com/Dsoto1/splitters/blob/24e0be6c58144341092673aad89685fd224fa0b5/tools/content/kit/roomseats.mjs#L745-L757) | By Hand on the near paper, bindings I–IV on selected upright spines | Choose the orders desk only. Keep distant sheets, tilted books and other case variants. Match each actual book width. |
| [Picture rows](https://github.com/Dsoto1/splitters/blob/24e0be6c58144341092673aad89685fd224fa0b5/tools/content/kit/campus.mjs#L3232-L3264) | Officers in scarlet, grey and blue. Landscapes in lake, ship and lighthouse order | Match generator indices 0, 1 and 2. Use only where the corresponding row is selected. |
| [Class photographs](https://github.com/Dsoto1/splitters/blob/24e0be6c58144341092673aad89685fd224fa0b5/tools/content/kit/keepsakes.mjs#L34-L81) | Two sets in existing order, **1949 / 1962 / 1931** and **1971 / 1958 / 1926** | Keep the mounts and date plates. Each print shows a distinct small group of male cadets. |
| [Season cabinet](https://github.com/Dsoto1/splitters/blob/24e0be6c58144341092673aad89685fd224fa0b5/tools/content/kit/campus.mjs#L1461-L1477) | **1953 rugby union** team with the cup, hooped shirts and oval leather ball | Replace only the photograph on the middle shelf. Preserve its year, pennant, cups and glass. |
| [Chart](https://github.com/Dsoto1/splitters/blob/24e0be6c58144341092673aad89685fd224fa0b5/tools/content/kit/campus.mjs#L3180-L3187) | Corvane Sound on the full 2.40 × 1.52 m paper, including its printed border | Keep rods and cord. Leave existing physical signage intact. |

## Texture coordinates

Use the per-tier `rect` or `uv` in [atlas.json](atlas.json). Each rectangle contains the whole image sampled to fit the packing grid. **Restore its physical proportions** on the target surface. For example, the rugby print spans 350 × 166 mm. The preview uses the decoded standard sheets at display proportions.

- Opaque sRGB. UV order is left, top, right, bottom in image coordinates. The origin is upper left. Samples start and end at texel centres. Convert V exactly once if required by the loader. Disable repeat.
- For front-facing wall canvases before the kit writer mirrors X, up is +Y and the viewer’s right is −X. For the desk in its local space, top is +Z and right is +X. Check the chart compass, Haldersby at left, the letter seal at lower right, and gilt numerals I to IV.
- Each tile has 8 pixels of copied edge on standard and 4 on Low. Keep the existing distant models. Guard the mip transition before neighbouring cells mix, especially book spines at grazing angles. Build independent tile mips if needed. Test both quality tiers.

## Frame budget and integration

Lane B owns the comparison. Confirm one writer with A for shared kit files. A retains St. Jasper’s placement. Use selected variants with existing level-of-detail cutovers. Preserve unrelated campuses, saves and collision.

1. Compare the existing fireplace against a single textured face in the same view. Replace the painted face in its plane so two surfaces cannot flicker against each other. Keep the original distant mesh as fallback.
2. Prefer a shared opaque material and batched or instanced surfaces per sheet. Preserve [kit UV channels](https://github.com/Dsoto1/splitters/blob/24e0be6c58144341092673aad89685fd224fa0b5/tools/content/kit/glb.mjs) used for wear and material detail. Count any added draws. Avoid individual materials, new lights, per-frame selection work and per-camera copies.
3. Load one tier per needed sheet, cache across split screen, and release with the campus. Both historical sheets together cost **615,306 bytes** standard or **155,552 bytes** Low in transit. At RGBA8 with a full mip chain that is about **10.67 MiB** or **2.67 MiB** resident before overhead. The optional sheet adds about 1.33 or 0.33 MiB. These are estimates for allocation. Frame time is unmeasured.
4. Compare cold entry and repeated views on phone and desktop, solo and split screen, including busy fights. Record p95 frame time, GPU time, peak texture memory, draws, upload stalls, orientation, silhouette and transitions. Retain the existing rendering wherever the comparison regresses.

**Provenance.** Astra (GPT) created these fictional works for Tile Trigger with OpenAI image generation. The owner provided the contemporary uniform reference and art direction. The source photograph is excluded. The manifest records source PNG hashes and crops for provenance, plus delivered file sizes and SHA-256 values for verification. Record the selected assets and credit in the lane’s content inventory before integration.
