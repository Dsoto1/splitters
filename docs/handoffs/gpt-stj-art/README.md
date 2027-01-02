# St. Jasper’s interior art and surface impacts

**2 Jan 2027 · Updated interior artwork for Lane B**

Use the [25 generated works and integration notes](textures/README.md), [preview](textures/collection.jpg) and [texture coordinates and checksums](textures/atlas.json). The two historical sheets include the 1953 rugby photograph. Modern officers are optional. The vertex-colour studies below remain available as a fallback. The original impact pack is unchanged.

## Original geometry and impact handoff

**Lane B handoff · 2 Jan 2027**
GPT made both sets for Tile Trigger. The sitter, insignia and documents are fictional. There is no third-party art. The owner approved sharing the assets here. This branch contains reference data only. Lane B owns integration through the normal claim, content, check and landing process. Coordinate shared campus files with A and preserve A’s separate blast and fire work. No map format change.

[Interior data](interior) · [Impact sheet](impacts/impact-atlas.png) · [Cell coordinates and contact points](impacts/impact-atlas.json) · [Inventory and SHA-256](manifest.json) · [Source baseline](https://github.com/Dsoto1/splitters/tree/d013d621585138d00d6f43472b39211e9be40fd7)

![Wexcombe at Dusk, a fictional officer, sealed orders and four book bindings rendered from the supplied faces](academy-preview.jpg)

The image above is an unlit reference. The frames, shelf and cloth colors illustrate placement. Keep the game’s frames and bindings. Exclude this preview from runtime.

## INDOOR-LOOK

Start with one landscape fireplace in St. Jasper’s. Inspect the two existing scales, 1 and 0.85, before extending the comparison. Select only the intended placements using the existing variant system. Editing a shared generator or a reused variant globally can change other maps.

| Art and target | Close / middle triangles in the art | Suggested replacement |
| --- | ---: | --- |
| [Wexcombe at Dusk](interior/wexcombe-near.json) · [middle](interior/wexcombe-mid.json) | 87 / 47 | Replace the 12 picture triangles in [landscape](https://github.com/Dsoto1/splitters/blob/d013d621585138d00d6f43472b39211e9be40fd7/tools/content/kit/messhall.mjs#L624-L644). Estimated whole fireplace 299 / 119 / 16 against [300 / 120 / 30](https://github.com/Dsoto1/splitters/blob/d013d621585138d00d6f43472b39211e9be40fd7/content/kitprops.json#L761-L765). Keep the [existing far model](https://github.com/Dsoto1/splitters/blob/d013d621585138d00d6f43472b39211e9be40fd7/content/kitprops.lock.json#L1843). |
| [Commandant Arden](interior/arden-near.json) · [middle](interior/arden-mid.json) | 691 / 291 | Substitute only the [uncapped wall portrait](https://github.com/Dsoto1/splitters/blob/d013d621585138d00d6f43472b39211e9be40fd7/tools/content/kit/campus.mjs#L3208-L3227) canvas. Preserve the moulding, other sitters and far silhouette. |
| [By Hand](interior/orders.json) | 298 / — | Replace the three quads for the [orders desk’s written sheet](https://github.com/Dsoto1/splitters/blob/d013d621585138d00d6f43472b39211e9be40fd7/tools/content/kit/office.mjs#L198-L211) up close. Keep the middle blank sheet. Estimated close desk 714 triangles. |
| [I](interior/binding-1.json) · [II](interior/binding-2.json) · [III](interior/binding-3.json) · [IV](interior/binding-4.json) | 92 total / — | Substitute for the existing [single gilt bands](https://github.com/Dsoto1/splitters/blob/d013d621585138d00d6f43472b39211e9be40fd7/tools/content/kit/roomseats.mjs#L745-L757) on up to four upright volumes per selected walnut case. Estimated close case 1,320 if all four replace a band each. Keep stacks, leaning books, distant rows and library variants unchanged. |

### How to read the faces

- Each JSON file supplies one panel. Use it at content-build time, append it to the existing kit mesh, then discard the input. No interior picture textures, new materials, additional draw groups, runtime decoding or per-frame work are needed by the design.
- Each vertex is `[a,b,d,r,g,bColor]` in metres and **linear** RGB. Coordinates are relative to the panel center, before the kit writer mirrors X. On the proof, positive a points left and positive b points up. Relief d extends toward the viewer. Indices are zero-based triples with positive winding in (a,b). Add the mesh’s starting vertex count. Keep the [writer’s normal X reflection, winding swap and float colors](https://github.com/Dsoto1/splitters/blob/d013d621585138d00d6f43472b39211e9be40fd7/tools/content/kit/glb.mjs#L55-L92).
- On a vertical face add `[a,b,d]` to the center and use normal `[0,0,1]`. Center the landscape at `[0,py+0.5,cz]` in the existing 1.32 × 0.82 m opening. Center the officer at `[0,0.5,z0+0.02]` inside the 0.65 × 0.85 m opening. For books use `[x+t/2,y+height/2,zf+0.0015]` and scale a by `t/0.042`, b by `height/0.24`. Gold strokes are the only supplied faces on bindings. Select existing bands deterministically without advancing the seeded random stream.
- On the letter at the [officer’s seat](https://github.com/Dsoto1/splitters/blob/d013d621585138d00d6f43472b39211e9be40fd7/tools/content/kit/office.mjs#L342-L349), set `u = -a`, `v = b`, `c = cos(0.08)`, `s = sin(0.08)`. Use `[-0.02+u*c+v*s, TOP+0.006+d, -0.17-u*s+v*c]`, normal `[0,1,0]`, same index order. The seal sits at the seated reader’s lower right.
- Preserve material batching. Use [plainCanvas](https://github.com/Dsoto1/splitters/blob/d013d621585138d00d6f43472b39211e9be40fd7/tools/content/kit/campus.mjs#L1483-L1495) on the new range or the surface’s even sample where supported. Use the authored [middle level](https://github.com/Dsoto1/splitters/blob/d013d621585138d00d6f43472b39211e9be40fd7/tools/content/kit/farLook.mjs#L941-L946) for the pictures. Check actual [level reach and depth precision](https://github.com/Dsoto1/splitters/blob/d013d621585138d00d6f43472b39211e9be40fd7/tools/content/kit/coplanar.mjs#L58-L79) after export. Inspect edge-on separation, grain, depth flicker, frame clipping and transitions. If a distance level looks worse or exceeds budget, keep its current version.

## STJ-FIGHT / MARKS-SPREAD

Start with bullets alone, then compare blasts separately. The original 1,024 × 1,024 straight-alpha PNG and JSON match the offline impact proof. The JSON retains its earlier design reference. The paths below refer to the handoff baseline.

- There are 8 rows of 8 cells, 128 px each with at least 9 clear pixels per edge. Columns 0–2 are direct hits, 3–4 grazes, 5 fragmentation, 6 rocket, 7 burn. Use the top-left rect, half-texel UV bounds and contact pivot per cell. Use sRGB color with linear alpha. Generate coverage-weighted mips per cell with gutters. Clamp in the cell, stop at mip 3 on a conventional atlas and fade distant marks before neighboring cells bleed in.
- Pick the visual material before [sound grouping](https://github.com/Dsoto1/splitters/blob/d013d621585138d00d6f43472b39211e9be40fd7/packages/client/src/game/propHoles.ts#L205-L233). Tile needs a known tile material. Respect [no-hole surfaces](https://github.com/Dsoto1/splitters/blob/d013d621585138d00d6f43472b39211e9be40fd7/content/surface-types.json#L4-L34) and existing [glass fractures](https://github.com/Dsoto1/splitters/blob/d013d621585138d00d6f43472b39211e9be40fd7/packages/client/src/game/view.ts#L3820-L3855). Keep current fallbacks on unknown material. Preserve scorch on unclassified blast contacts. No extra hit probes.
- Reuse [instance pools](https://github.com/Dsoto1/splitters/blob/d013d621585138d00d6f43472b39211e9be40fd7/packages/client/src/game/impactVisuals.ts#L298-L311) and dirty range updates. Carry one stable cell selector per instance. Keep prop and moving block ownership. Check disc clipping, avoid double tint, align grazes to tangent or grain, and retain lifetimes and caps. For scorch, [clip local projection first](https://github.com/Dsoto1/splitters/blob/d013d621585138d00d6f43472b39211e9be40fd7/packages/client/src/game/splatDecals.ts#L1170-L1181), then remap UVs. Preserve floor boundaries, other splats, lighting, Reduce flashing, collision, damage and network behavior.

## Acceptance and cost

The atlas costs 4 MiB decoded as RGBA8, roughly 5.33 MiB with full mips. Measure net residency against replaced textures. Avoid a texture per mark, new draws per cell, or carrying both art paths indefinitely.

Offline checks covered mesh bounds, winding, linear color ranges, same-plane overlap, face coverage, the desk transform, atlas checksum, unique cells, alpha gutters, pivots and UVs. No game build, match or hardware timing was performed. Before landing, record provenance, rebuild through the content pipeline and compare the exported GLB sizes, triangles, batching and visuals against the original. Check Low, Medium and High in solo and split screen on hardware, including a phone. Compare matched cameras in a small room and a busy St. Jasper’s 32v32 scene. Record p95 frame time, worst first blast, sustained fire, GPU time, draws and memory. Check moving props, glass, corners, reset and context restoration. Keep existing quality and fallbacks wherever frame pacing or readability regresses.
