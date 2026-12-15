# Tile Trigger · Startup and loading

[Status](STATUS.md) · [Earlier C03](AUDIT.md#finding-c03) · [Loading design](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/docs/LOADING.md#L386-L396) · [Main `6842bdc8ba80bcee9e5d90aa4a61658d440963ad`](https://github.com/Dsoto1/splitters/tree/6842bdc8ba80bcee9e5d90aa4a61658d440963ad)

**Fix the benchmark first.** In an isolated test, the menu probe reported ready while a single pending portrait kept the ordinary boot overlay up. The entry script and its dependencies fit the gzip budget. The application also schedules **2,314,193 bytes of pictures** and **594,874 gzip bytes of additional JavaScript** on the built-in menu path. Browser delay and possible savings remain unmeasured.

**Confidence.** High for the control flow in L01 and L03 and the file inventories in L02 and L04. The graph experiment in L04 identifies candidates with moderate confidence. Actual savings require a second build and a browser comparison.

## L01 · P1 · The current benchmark can finish before the boot overlay releases input

[first-load.mjs](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/tools/perf/first-load.mjs#L35-L81) opens localhost with `?test=1`. [Test mode](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/testMode.ts#L16-L33) makes [main.ts](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/main.ts#L57-L65) call `finishBoot()` immediately. The probe checks fonts, attached images, menu visibility and the canvas veil. The normal startup overlay [stops taking pointer input](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/index.html#L21-L23) when it receives `.done`, a separate condition. Test mode also [skips the hub map listing](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/publishedMaps.ts#L83-L95). The probe clicks [Custom match](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/frontend/frontEnd.ts#L1202-L1209) and starts the match timer after setup opens. Its results cannot establish when a visitor can click Play or how long the Quick Play route takes.

**Isolated control.** Run the exact [menu sequence](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/main.ts#L443-L472), [boot helpers](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/boot.ts#L31-L64), [idle callback](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/main.ts#L500-L513) and the tool’s `menuShown` in a Node harness. Resolve initialization, fonts, menu scene, current portrait and attached images. Hold all 259 shipped portrait `Image.decode()` promises. Let the two reveal callbacks run. Resolve the menu probe, then dispatch the queued idle callback before any timeout fires. Use spies for map, match code and worker operations, with a valid Play pick. Release the held promises last.

| Control | Probe resolved with 259 portraits pending | Overlay released at that point | Calls recorded on idle |
|---|---|---|---|
| Ordinary menu | Yes | No | Current map, match code, worker warm-up |
| Test flag | Yes | Yes | Current map, match code, worker warm-up |
| Ordinary menu with Play preload off | Yes | No | Current map, match code |

Two further ordinary runs held just **one** portrait. Both reached the probe and idle callback with the overlay up. Resolving the portrait released the overlay in one run. Firing the eight-second cap released it in the other. With nothing held, the overlay released before idle. All six runs issued 275 decode calls including a separate current portrait.

**Performance tooling owner, small change.** Keep the historical Custom match control. Add ordinary cold and warm Quick Play, Custom match and direct entry. Record canvas reveal, overlay release, first accepted action and first controllable frame separately, including failures, outstanding requests, capped steps and first-launch settings. Verify that one delayed off-screen portrait holds the overlay marker until completion or timeout.

## L02 · P2 · Identify which pictures need to block first interaction

On a first [menu visit](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/main.ts#L447-L464), the application creates a detached image per shipped portrait and asks the browser to decode every one. These images do not belong to the probe’s `document.images`. The portrait step can wait up to eight seconds and the map step six seconds. The [overall timer](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/boot.ts#L9-L15) is twelve seconds. These concurrent limits cannot be added. The [timeout helper](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/main.ts#L101-L103) races a timer without cancelling outstanding work.

| Menu asset group | Distinct URLs | Stored bytes |
|---|---:|---:|
| [Shipped portraits](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/frontend/portraitIndex.ts#L8-L267) including ten NPCs | 259 | 2,120,070 |
| [Full map pictures](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/frontend/mapThumbs.ts#L31-L42) for Sandgate, Canyon and St. Jasper’s | 3 | 70,035 |
| First twelve listed card pictures | 12 | 124,088 |
| **Total** | **274** | **2,314,193** |

The selected portrait can reuse [the same URL](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/frontend/portraits.ts#L157-L160) or be generated live. Count it once. Stored sizes cannot establish how many transfers complete before interaction.

[Character Select](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/frontend/frontEnd.ts#L3346-L3354) also queues the shipped thumbnails for the current tab. [The grid](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/frontend/frontEnd.ts#L3419-L3422) clears its loading class only after the group settles. Its [images have zero opacity](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/style.css#L1082-L1083) until then.

**Menu owner, medium effort.** Compare the current policy with loading visible cards and the selected character first, then off-screen portraits in a bounded queue. Track cold and warm time to accepted input, outstanding bytes, missing portraits and first scroll. Check immediate Character Select for any delay moved into that screen. Preserve existing visual checks.

**Caching and duplication.** The [hub](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/server/src/site.ts#L55-L67) gives hashed assets a year and named images an hour before revalidation. Grouping 4,744 tracked public files by Git blob ID found eight duplicate pairs, 1,140,372 bytes beyond one copy each. The largest pair is `props/dc_well.glb` and `props/mv_well.glb` at 810,852 bytes each. No portrait or map picture duplicated a blob. Verify whether a route ever loads both names before considering deduplication.

## L03 · P2 · A direct St. Jasper’s launch waits for the featured map first

[Direct offline entry](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/main.ts#L654-L663) starts match code immediately, then awaits shared initialization before it asks for the requested map. [Initialization](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/main.ts#L355-L377) waits for Sandgate in parallel with the engine and fonts. The [map loader](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/mapIndex.ts#L39-L53) checks the published version first.

**Four controlled traces.** In Node, isolate the source through the first `Promise.all` in each of `init` and `playOffline`. Keep [the map entries](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/main.ts#L161-L206), the map loader and `capped`. Supply three map keys, immediate engine, fonts, empty listings and stub file loaders. With `playOffline("st_johns")` the order was always match code → Sandgate → St. Jasper’s. Holding the Sandgate promise prevented the Jasper loader call until release or manual firing of the 5,000 ms cap. Immediate success and immediate rejection both let Jasper start in the first event loop turn.

**Small experiment for the loading owner.** Start the requested map lookup alongside initialization. Compare with making the featured plan a menu dependency. Preserve [published version selection](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/publishedMaps.ts#L69-L79), an invalid link’s return to the menu, and a healthy first menu after leaving a match. Delay only Sandgate and require Jasper’s request to start independently. Hold the hub listing separately to distinguish that shared dependency.

## L04 · P2 · Keep a second size check for work scheduled after the entry script

The [CI budget](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/tools/ci/bundle-budget.mjs#L43-L76) counts the entry script and its static imports. It passes with 21,952 bytes left under the 810,000-byte gzip limit. The raw advisory is 2,835,000 bytes.

| JavaScript group | Distinct files | Raw bytes | Gzip bytes |
|---|---:|---:|---:|
| CI entry and static imports | 3 | 2,782,416 | 788,048 |
| + Hero table | 5 | 96,832 | 20,839 |
| + Map content | 14 | 2,787,709 | 533,866 |
| + Sandgate | 1 | 181,765 | 40,169 |
| **Menu with featured map** | 23 | 5,848,722 | 1,382,922 |
| + Page match code | 60 | 7,147,771 | 2,528,004 |
| + Simulation worker beyond page match | 4 | 4,782,352 | 1,133,071 |
| **Menu with match code and worker** | 87 | 17,778,845 | 5,043,997 |
| + St. Jasper’s map | 1 | 344,246 | 48,357 |
| **Direct offline St. Jasper’s** | 88 | 18,123,091 | 5,092,354 |
| + MapMaker beyond menu | 324 | 12,118,412 | 3,664,858 |
| **Direct MapMaker** | 347 | 17,967,134 | 5,047,780 |
| **MapMaker with Test prewarm** | 373 | 24,142,411 | 6,641,169 |

Each bold row is a distinct route total. The MapMaker route starts from the menu group. Rows marked + show the files added by the named feature. A union counts a hashed path once, irrespective of the order in which jobs finish. Only the first row is subject to the CI limit.

- **Menu.** Add the [hero table](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/main.ts#L1255-L1258), map content and Sandgate. The [map content](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/mapContent.ts#L1-L11) dependency accounts for 533,866 of the 594,874 additional gzip bytes. Its two largest chunks, `settle` and `setPieceLibrary`, include generated tiles, props and set pieces. [Delayed Controls and Story imports](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/frontend/frontEnd.ts#L706-L708) can add 4,163 bytes gzip.
- **Match.** [Idle preparation](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/main.ts#L500-L513) requests [match code and physics](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/main.ts#L138-L154) even with `?perfoff=playpreload`. A valid next pick in menu mode can also start the [worker](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/localTransport.ts#L65-L78) and model prefetch. The current map and next pick can differ. Only the named map chunks are included.
- **Worker.** Count its [entry](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/simWorker.ts#L13-L27), [core and simulation](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/simWorkerCore.ts#L1-L8) and [Recast initialization](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/nav/index.ts#L37-L43). The five files total 2,777,562 gzip bytes before URL reuse. [Rapier](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/vite.config.ts#L65-L68) uses `assets/rapier-OnF19VgH.js` (1,644,491 bytes gzip). The same URL allows HTTP cache reuse across page and worker. Their JavaScript heaps and WebAssembly initialization remain separate.
- **MapMaker.** [Open editor](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/main.ts#L578-L605) loads the editor alongside initialization and schedules match code and a worker after showing it, in preparation for Test. The `editorApp` file itself is 1,042,462 bytes gzip and stays outside menu and gameplay. Its dependencies account for the rest of the 3,664,858-byte increase over the menu.

### MapMaker’s two broad imports deserve a controlled build

[EditorApp](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/editor/editorApp.ts#L96-L106) imports [EnvTools](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/editor/envTools.ts#L1-L1) and [MeasureTool](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/editor/measureTool.ts#L1-L1). They are the only two client modules importing the `@babylonjs/core` package root. In a copy of Rollup’s source dependency graph, skip just those two edges and trace static reachability from EditorApp again. In **293 chunks totaling 535,378 gzip bytes**, every module with positive rendered length was a Babylon module that became unreachable from this root. Of these, 284 files totaling 527,914 gzip bytes were absent from the named offline path. Examples include WebGPU, Gaussian splatting and OpenPBR.

These bytes are candidates for investigation. Actual savings depend on the symbols and registrations still needed and how Rollup regroups them. **Small experiment, medium compatibility risk.** Compare a build using explicit Babylon module paths. Verify engine selection, menu visuals, environment brush and measurement lines, map open, Test, return and a second open. Reject regressions in either registrations or the initial menu budget.

### Duplication and build warnings

- **Workers.** The page match and simulation worker include 155 shared-package source files in distinct chunks. [MapMaker’s checks](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/editor/mapTestWorker.ts#L1-L12) use another worker. Its [navigation path](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/editor/mapTestWorkerCore.ts#L66-L79) shares the two Rapier and Recast URLs with the simulation worker and adds three files totaling 943,021 gzip bytes after Test warm-up. The workers have 208 shared-package sources under distinct URLs. Counts use positive rendered lengths. Tree shaking and minification differ across targets. All 600 emitted JavaScript paths had distinct SHA-256 values.
- **Cycles.** Rollup printed 64 re-export warnings for [weapons.ts](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/sim/weapons.ts#L657-L660) and [weaponTable.ts](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/sim/weaponTable.ts#L8-L8) plus one for [characterLoadouts.ts](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/sim/characterLoadouts.ts#L17-L19) and [thematicKit.ts](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/sim/thematicKit.ts#L1-L4). Both pairs had reciprocal source dependencies. Parsing all 600 emitted files with `es-module-lexer` agreed with the recorded static imports and found **zero static chunk cycles**. Dynamic imports were excluded. Keep a built entry and worker initialization test before changing boundaries.
- **Styles.** [The HTML](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/index.html#L30-L33) is 52,375 raw bytes and 13,970 gzip. Its stylesheet is 303,474 raw and 57,779 gzip. The span from `#editor` through `.ed-play-menu #ed-play-line` is 74,131 raw. Removing it from a string and recompressing lowered the total by 13,811 bytes. [Global selectors](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/editor/editor.css#L12-L17) affect controls outside the editor. Keep shared styles available before deferring any editor rules.

**Build owner.** Keep the current entry limit. Add advisory totals for the groups above and a diff of newly reachable imports. Preserve the shared Rapier URL, worker isolation and Safari module identity.

### Reproduction and limits

1. Use the pinned main commit, frozen lockfile, pnpm 10.28.0, Node 24.22.3 and Vite 7.3.7. From `packages/client` run a production build equivalent to `vite build --manifest --configLoader runner --outDir <empty-directory>` with public copying disabled. The first attempt exhausted Node’s default heap. The successful run used `NODE_OPTIONS="--max-old-space-size=5500 --max-semi-space-size=96"`.
2. In read-only Rollup `generateBundle` hooks on page and worker, record chunk filename, facade, imports, dynamic imports, included modules and source edges via `getModuleInfo`. Resolve each named root, follow only static imports recursively, then union by filename. Cross-check page imports against `.vite/manifest.json` and run `node tools/ci/bundle-budget.mjs <output-directory>` from the repository root. Sum exact file bytes and Node [gzip level 6](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/server/src/site.ts#L125-L129) per file.
3. The sparse build omitted public contents. Use `git ls-tree -rl HEAD -- packages/client/public` for the image sizes and blob comparisons, stripping URL queries. Match shipped portraits and the first twelve listed keys in the emitted index. For the two scheduling probes, use Node’s `stripTypeScriptTypes` and `vm` with the linked source excerpts and controlled promises above.
4. No game, browser, network or server measurement. Sizes exclude cache effects, request overhead, additional dynamic imports, on-demand shaders, fonts, profiles, model fetches, published overrides and selected map choices beyond the named groups. Omitted public assets and the external auth config make this output unsuitable for deployment. Compare byte counts on the same environment before interpreting small changes.
