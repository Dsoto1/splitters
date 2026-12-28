# Seven Historical paintings

**Lane A · NEW-CHARACTERS · 28 December 2026**

[Crop settings and WebP hashes](character-crops.json) · [Confirmed playable IDs](https://github.com/Dsoto1/splitters/blob/e10a868ec898979a590425f6c2779c2572963bd2/docs/QUEUE.md#L62) · [Model references](https://github.com/Dsoto1/splitters/tree/e11a9bc5a8139c83aa2d677a4d944196c33a47fe/docs/coordination/2026-12-28-new-characters)

Astra (GPT) made these paintings for the owner using OpenAI image generation and the owner’s Meshy characters. The wider framing shows more of each character’s outfit and setting. These seven full-frame WebP source copies use quality 94 and total 3.94 MiB. The original PNGs stay with the owner.

| Artwork | Look ID | Face starts from left | Source size |
| --- | --- | ---: | ---: |
| [Annie Oakley](core.annieoakley.webp) | `core.annieoakley` | 56.5% | 1672 × 941 |
| [Amelia Earhart](core.ameliaearhart.webp) | `core.ameliaearhart` | 56.4% | 1672 × 940 |
| [Cleopatra](core.cleopatra.webp) | `core.cleopatra` | 56.9% | 1672 × 941 |
| [Leonardo da Vinci](core.davinci.webp) | `core.davinci` | 60.7% | 1672 × 941 |
| [Harry Houdini](core.houdini.webp) | `core.houdini` | 55.6% | 1672 × 941 |
| [Joan of Arc](core.joanofarc.webp) | `core.joanofarc` | 60.2% | 1672 × 941 |
| [Rasputin](core.rasputin.webp) | `core.rasputin` | 57.8% | 1672 × 941 |

## Lane A import

1. Use this folder alone as input on the implementation branch. Verify each WebP against the manifest. Keep the previous 214-file handoff and the playable IDs unchanged.
2. Pin this handoff commit in the art pack’s provenance and record the file hashes. Copy the grid, backdrop, phone and from values into the corresponding art settings. Crops use CSS percentages in the order x, y, width.
3. Use the [existing art importer](https://github.com/Dsoto1/splitters/blob/8a05740381fceb9dee8fe5b098e663cac02d3477/tools/content/character-art.mjs#L184-L214) to build the 1,672 px backdrops and 256 px tiles. Check the normal size limits and framing on Home, Collection and phone with the live figure beside the painted face. Keep this source branch separate from main.
