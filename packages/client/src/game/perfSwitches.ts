/**
 * Switches for measuring a performance change against the code without it, on the same build (docs/PERF_96.md,
 * "Performance round 2"): `?perfoff=shadowcache,levelmerge,meshsel,animlod2` turns those savings off for the page
 * (round 3 adds `propbatch` and `fogprepass`; round 4 `animlod4`, the animation bands by size on screen and the smoothing
 * between evaluations, back to round 2's by distance, and `animlinger`, loops kept a moment at weight 0 instead of stopped;
 * St. Jasper's step 2 adds `indoorshadow`, props under a roof kept out of the sun's shadow pass: shared map/indoors.ts;
 * `bodyspread`: a going character put away over the next frames, View.retireAvatar; `glcache`: redundant uniform and
 * draw-buffer calls sent anyway, src/glStateCache.ts; the destructible environment's next step adds `breakbatch`,
 * breakable props in the prop batches while intact, propBatches.ts; MapMaker's Test start adds `navhandoff`, the
 * navigation check's navmesh handed to the Test's match, editor/mapChecks.ts `prebuilt`, and `startslices`, the
 * match's loading work spread over frames, game/sliced.ts; Scaling 1 adds `navcache`, a browser host's navmeshes
 * kept between matches in its storage, game/navCache.ts; MapMaker's navigation check adds `padnav`, the jump pads flown
 * on the check's own navmesh instead of building another, editor/mapTestWorkerCore.ts, `navstop`, the check stopped
 * when Test starts, editor/mapChecks.ts `pause`, and `editlight`, an edit's outliner rows, level picker and hover card
 * rebuilt only when what they show changed, editor/editorApp.ts `refresh`; the character leak fix adds `bodyclones`, a
 * body's cloned materials and texture copies freed with it, content/ownedAssets.ts; Flavius Rule's memory round,
 * docs/PERF_FLAVIUS_MEMORY_2026-11-16.md, adds `proxydata`, the shadow proxies' triangles not kept in the page,
 * game/shadowProxy.ts, `bodypoints`, the bodies' per-vertex picking points dropped, content/pointCache.ts,
 * `animcrowd`, all but the nearest characters of a crowd in view animated a rung or two slower, animLod.ts crowdStep,
 * `leveldata`, the merged level's vertex data kept as 32-bit floats, levelMerge.ts, `netgarbage`, snapshots filed
 * without a pair array per player, interpolation.ts, and `aurashare`, the status aura's shapes made once a scene,
 * arsenalVisuals.ts createAura); cheaper small shadow casters, docs/PERF_SHADOW_CASTERS_2026-11-17.md, adds
 * `sunskirts`: the level's faces carried on past their inside corners in the shadow map, so no line of sun comes through a
 *   wall (sunSkirts.ts).
 * `smallcasters`: trees and rocks cast through static shadow-only batches by cascade, props with levels of detail through
 * the shadow proxies at full detail, small clutter's near shadows with a band (game/shadowCasters.ts); the body pool to
 * about 32 adds `bodypool`, a big match keeping up to 32 spare character bodies instead of 16, bodyPool.ts; `pickupbatch`, the pickups as GPU instances instead of thin instances (pickupBatch.ts); `glowinplace`, a glow change set through the material's property every time (view.ts setGlow); `reconcileframe`, the local player reconciled at every snapshot instead of once a frame (session.ts); `snapbin`, the local match's snapshots from its worker as binary messages read into reused objects instead of structured-cloned objects (localTransport.ts, shared net/snapshotBinary.ts); `gripfit`, first person's support hand read afresh at every step of its slide along the handguard (characterAnimator.ts slideSupport).
 * Fewer draws in big matches (docs/PERF_DRAWS_2026-11-23.md) adds `doorinst`, doors' merged parts drawn as GPU instances of
 * one source per shape and material (scenarioVisuals.ts instanceRigidParts); `lightready`, the clustered lights' readiness
 * checked once a render instead of for every lit draw (clusteredLights.ts); `casterlist`, the shadow list's still casters
 * sorted once and tested again only when the camera moves (atmosphere.ts); `casterbounds`, the cascades' casters' box
 * kept for the still casters (shadowBounds.ts); `fxlight`, the effects' sun and sky colours set on their materials only
 * when they change (godotVfx.ts update); fewer prop draws, docs/PERF_PROPS_2026-11-23.md, adds `propatlas`, a prop's materials of one atlas kind drawn as one material shared by its pack (content/models.ts, tools/content/prop-atlas.mjs), and `propmerge`, still props merged into one mesh per material and square (game/propBatches.ts, game/propMerge.ts).
 * MapMaker at rest, docs/PERF_EDITOR_IDLE_2026-11-24.md, adds `editoridle`: MapMaker drawn every frame with what is in view worked out every frame, instead of only when something changes, a few frames a second at rest with the active meshes frozen (editor/renderGate.ts); docs/perf/2026-12-24-test-start.md adds
 * `editorpace`: MapMaker's pictures asked for as often as the page can, however far behind the graphics card is, instead of
 * waiting for a slow card to finish the last one (the same file).
 * The ranges alone (main.ts playRange, docs/PERF_96.md "The lean range") add `rangelean`: the Practice range and Test my loadout played as any match (a navmesh built, the bot tick, the countdown, every gun and effect warmed before the start).
 * One-tap Play (docs/LOADING.md, "One-tap Play") adds `playpreload`: the menu's idle preload of the next match (its map, a match worker with its navmesh built, its weapon files), main.ts prefetchPlay.
 * MapMaker phase 0 (docs/perf/2026-11-29-mapmaker-stjasper.md) adds `navend`: a big map's navigation check ends its worker
 * when done, freeing its WebAssembly memory, instead of keeping it for the next check, editor/mapChecks.ts.
 * Props fading between their far and near looks (game/propFade.ts) adds `propfade`: a copy changing its level of detail
 * swaps at once, as before, instead of a 0.3 s dither, and the props are made in the map's order instead of nearest the
 * spawns first (game/propBatches.ts).
 * Metal and glossy surfaces reflect the sky (docs/LOOK.md, "Sky reflections") adds `skyenv`: off, no sky environment cube
 * (scene.environmentTexture unset, the guns' painted gradient as before), game/skyEnvironment.ts.
 * Performance round 5 (docs/perf/2026-12-03-perf-round5.md) adds `chartex`: characters' maps at their full size in a
 * match, instead of 1024 but for your own body and the near ones (content/characterTextures.ts), and `cascadedepth`: moving
 * shadow casters drawn into every High cascade whose square holds them, instead of only those the picture reads where
 * their shadow can land (shadowCasters.ts castsAtDepth), and `freshmats`: a character's freshly cloned materials walking
 * every mesh in the scene on each property their clone sets (content/characters.ts freshMaterials).
 * Your shadow in first person (game/shadowSelf.ts) adds `selfshadow`: your hidden body left out of the scene and unanimated,
 * as before, instead of drawn into the shadow map only (the cost of a shadow from Arms only, a shield, a seat).
 * Muzzle flashes and explosions light the world (docs/LOOK.md, "Light from shots and blasts") adds `flashlights`: off, no
 * short-lived lamps for shots and blasts (game/flashLights.ts).
 * Glowing surfaces light what's round them (docs/LOOK.md, "Light from glowing surfaces") adds `glowlights`: off, no
 * steady lamps for glowing blocks and liquids (game/glowLights.ts).
 * Big battles (docs/perf/2026-12-07-big-battles.md) add `govern`: the frame governor held at 0, so nothing optional is
 * cut however late frames run (game/frameGovernor.ts; `?govern=<0..1>` holds a level instead).
 * Big battles step 3 adds `matwalk`: a material's dirty mark walks every mesh in the scene, as Babylon does, instead of only
 * the meshes it is drawn on (content/freshMaterials.ts installMaterialWalk); and `eventfx`: what a match message's events start
 * on screen (flashes, tracers, holes, blood, blasts) run inside the message handler instead of on the frame's time
 * (game/eventFx.ts).
 * Stream and small-splash impacts (docs/LOOK.md, "Small splashes") add `streamfx`: every projectile splash drawn as a
 * blast (its fireball, blast marks, light, camera shake, rumble, thrown bodies and boom), one per splash, the flame, goo and
 * bubble rounds each built as their own meshes, and the rockets', mines', frost and plasma rounds' materials made afresh
 * for each (game/view.ts splash and projMat, session.ts, sessionAudio.ts, arsenalVisuals.ts sharedShape).
 * The structures in view of the spawn (docs/LOADING.md) add `spawngate`: off, the map's structures near the spawns are not
 * asked for ahead of the guns, and the start gate doesn't wait for them (game/spawnView.ts); and `parkedsel`: parked instance
 * sources (a static model's merged meshes and levels at y -10000) stay in Babylon's per-frame mesh walk (content/parked.ts).
 * Big battles step 5 adds `fxstride`: every effect stepped every frame however far off or out of view, instead of the
 * far and off-screen ones every second or third frame while the governor cuts (godotVfx.ts update).
 * The match sending a stream's splashes merged (shared sim/smallSplash.ts, Match.explode) adds `splashnet`: every small
 * splash sent as its own `explode` event by a match this page hosts (localTransport.ts).
 * Heat haze (docs/LOOK.md, "Heat haze") adds `heathaze`: off, no heat haze at all (no screen pass, nothing gathered),
 * game/heatHaze.ts.
 * Characters warmed at the load (docs/perf/2026-12-10-char-warmup.md) adds `charwarm`: off, a character map over 1024 is
 * transcoded whole and cut after, the warm-up builds the first 32 looks whatever their surfaces, your own body's sharp
 * maps are made in play, and characters' maps go to the card as they come, several in a frame (game/charWarmup.ts).
 * Late files at the start gate's cap (docs/perf/2026-12-10-char-warmup.md, "Step 2") adds `latemaps`: off, a picture
 * other than a character's (a gun's maps) that reaches the card in play goes when its decode finishes, several in a
 * frame, instead of within a frame's budget behind characters' maps (game/lateUploads.ts).
 * Light through leaves (docs/LOOK.md, "Light through leaves") adds `leaflight`: off, leaves and grass don't glow with the
 * sun behind them (environment/envMaterials.ts EnvBackLightPlugin). Grass that fades and bends adds `grassbend`: off,
 * players, bots and wheels don't press the grass (blasts still bend it; environment/grassBend.ts), and `grassfade`:
 * off, plants thin out per 32 m chunk toward their range as before instead of each fading out (foliage.ts).
 * Far explosions (docs/perf/2026-12-07-big-battles.md, "Step 6") add `farblast`: an explosion steps every second or third
 * frame far off while the governor cuts, like any other effect, and puts out all its particles at any distance, instead
 * of every frame in view through its burst (every second frame after) with fewer, larger particles far off (game/frameGovernor.ts farBlastShare, godotVfx.ts).
 * Split screen's speed (docs/perf/2026-12-13-split-baseline.md) adds `splitgovern`: a split match starts the frame governor at 0,
 * as one view does, instead of a quarter (two views) or a half (three or four) (frameGovernor.ts splitStartLevel);
 * `splitreach`: with two or more views, props keep their detail and plants their range as far as with one, instead of
 * to 75 % of it (propLod.ts SPLIT_REACH, foliage.ts setReach); and
 * `seatcasters`: on High with two or more views, each further seat's shadow map draws every caster into every cascade,
 *   instead of only those the cascade can show (atmosphere.ts castsInSeat).
 * `seatdepth`: there, still scenery goes into every cascade whose square it touches, also where its shadow can only land nearer
 *   than the picture reads that cascade (shadowCasters.ts stillReach).
 * `seatcache`: there, each further seat's map draws its still casters anew every frame instead of keeping them in a copy of its own
 *   (shadowCache.ts), and the forest round the map casts into it as it is drawn (docs/perf/2026-12-28-seat-kept).
 * `bodycull`: every camera draws every body, instead of leaving out the bodies outside its own view (meshSelection.ts BodyCull).
 * Split screen's view budget (docs/SPLIT_SCREEN.md, "What each view gives up") adds `viewbudget`: every view drawn at one
 * view's budget instead of the table's (viewBudget.ts), to measure what the table saves; and `splitscale`: three or four
 * views never step the render scale down when frames miss the floor (floorScale.ts).
 * Pickups' shadows (docs/perf/2026-12-22-shadow-names) add `pickupshadows`: every copy of a pickup's kind casts, however far,
 * as one batch, instead of the ones near a player only (pickupBatch.ts).
 * The trees outside a map in split screen (docs/perf/2026-12-23-seat-shadows) add `scatterseats`: their levels of detail by the
 * nearest player, instead of by the first (environment/envScatter.ts).
 * Furniture that can break drawn with its square's other props (docs/PERF_PROPS_2026-11-23.md, "What can break too") adds
 * `breakmerge`: in batches of its own, or a draw for every model file, instead of merged while it stands (propBatches.ts).
 * The forest round a map (docs/perf/2026-12-22-forest-shadows) adds `forestshadows`: on High the first view's map takes its
 * trees as they are drawn, as the further views' do, instead of light static ones the still-shadow cache keeps (borderVisuals.ts); `beltshadows` the same for the scenery past
 * the border (backdrop.ts; docs/perf/2026-12-28-stj-frames).
 * While a match loads each mesh is asked for the shader play draws it with (docs/perf/2026-12-25-shaders-late): `askdrawn`,
 * off, for the one it would have as it stands, as Babylon asks, and a second one for a material's large meshes
 * (askedAsDrawn.ts, ../indexSize.ts).
 * Our own furniture in one material on Low (docs/PERF_PROPS_2026-11-23.md, "Our own furniture in one material") adds `kitone`: a square's
 * furniture a mesh for each of its surfaces instead of one mesh for all of them (kitOne.ts); `kitgrain` the same on Medium and High, where
 * the surfaces' grain comes along (docs/perf/2026-12-28-stj-frames).
 * Squares about the map's middle (docs/verify/2026-12-24-stj-capacity/middle-squares.md) add `middlesquares`: trees and walls
 * batched by a grid through the world's 0, which cuts every map there, instead of by as few squares as they need (squares.ts).
 * Far trees in their hill's haze (docs/LOOK.md) adds `landhaze`: off, trees, bushes, rocks and grass take the haze as every
 * other model does, paler than the land behind them (environment/envMaterials.ts EnvLandHazePlugin).
 * The land outside without rows (docs/LOOK.md, "The land outside") adds `outsidemix`: off, it keeps its ground's own picture,
 * repeated every few metres (outsideGround.ts).
 * Side passes that ask each copy (docs/perf/2026-12-26-coi01-draws) adds `sidecopies`: the sun's shafts and the water's depth map
 * draw every batch whose bounds reach the sun's line or the water's box, also where none of its copies does (sideCopies.ts).
 * The sea outside like the map's own water (docs/LOOK.md, "The sea outside") adds `seasky`: off, it reflects no sky and lies 2 cm
 * under that water, in colours of its own, as on Low (borderCoast.ts).
 * `lightsquares`: a kind of prop, tree, plant or fixed piece there is little of is cut by squares like any other, instead of drawn
 * whole (lightSquares.ts).
 * `wholepaths`: a kind of path there is little of is cut by squares like the others (pathMeshes.ts).
 * `onewood`: the forest round the map and the trees past it are drawn apart from the map's own, by squares
 * (environment/environmentVisuals.ts).
 * `bodywalls`: a camera draws the players one wall of the level hides whole, too (game/oneWall.ts).
 * `corpsecull`: every camera draws every fallen body on the map, in view or not (game/fallenBodies.ts); `sheepbounds`: and every sheep grenade, thrown or a pickup.
 * `flagparts`: a flag and its stand are a draw for each of their six parts (game/partColors.ts).
 * `shotshadows`: rockets and grenades cast a shadow wherever they are, not near you alone (game/shadowFlags.ts castAsShot).
 * `frontshadows`: the fronts of a map's buildings (window frames, cornices) cast into the shadow map anew in every picture, instead
 * of with the level (cityVisuals.ts).
 * What lies about, and windows (docs/perf/2026-12-28-lying-about) add `pickuplod`: a pickup far off drawn at its model's full detail, as
 * one beside you, instead of as its lighter model (pickupBatch.ts); `pickupview`: every pickup on the map drawn in every view, whichever way it
 * looks, and in its side passes; and `barshadows`: a map's sash bars drawn into every shadow map in
 * every picture, instead of kept with the still casters, by squares (glassVisuals.ts).
 * Plants as light as the ground they stand on (docs/LOOK.md, "The light on trees") adds `plantlight`: off, trees and grass take
 * a third of the light a wall does, as the engine gives it to physical materials (environment/envMaterials.ts PLANT_LIGHT).
 * The kept shadows' redraws (docs/perf/2026-12-28-shadow-redraws) add `proxyjoin`: the merged shadow squares by winding and one set
 * for every burst of meshes that came in while the map loaded, so a square was drawn several times over.
 * `cutspread`: after a respawn or a spectator's change of fighter the kept shadows' far square is drawn a picture after the others, instead of all in one
 *   (shadowCache.ts spreadCut; docs/perf/2027-01-01-stj-crowded).
 * `shadowadd`: a thing that came to rest (a door, a dropped gun) had each square it lies in drawn anew with everything that
 * stands there; the kept depth takes it in alone now, as it is drawn on top.
 * High's corner shading (docs/perf/2026-12-28-ao-half) adds `aohalf`: denoised at the picture's full size, instead of at half size and
 * laid over by depth (halfShading.ts).
 * The sun's shafts (docs/perf/2026-12-28-shafts) add `shaftreach`: 64 reads for every pixel of every picture, also where none can find
 * light, instead of only where the sun's disc is within reach (shaftReach.ts).
 * Long pictures outside the drawing (docs/perf/2026-12-28-stj-peaks) add `skinbounds`: off, every copy of a thrown animal's model
 * (the Exploding Sheep) reads and skins all its vertices twice for its bounds, as before (content/pointCache.ts measureSkinned).
 * (Skeletons worked out once a frame is opt-in: `?skinonce=1`, animLod.ts skinOnceOn.)
 * The heat haze's pass put on and taken off without every material asked again adds `quietpass` (quietPass.ts).
 * `markmovers`: scorches and blood are laid on vehicles, rounds in flight and flying chunks too (splatPlace.ts noMarks).
 * `markindex`: the list of what a mark could lie on is made again whole within the next mark, not over the frames before (splatDecals.ts remake).
 * A gun's pictures decoded beside the page in play add `picbeside`: off, Chrome decodes them on the page as they are uploaded (lateUploads.ts).
 * Players never set it; everything is on by default.
 * `sharpread`: off, a character's whole file is read into the page for every sharp map taken out of it.
 * What lasts (docs/perf/2026-12-28-stj-lasting) adds `bodyspare`: off, a full body pool drops its longest-kept body, a look's only one too (game/bodyPool.ts) and
 * the pool is 32 on a computer too;
 * `copybounds`: off, every copy of a still model is measured point by point (content/pointCache.ts withSourceBounds), and
 * `shotshapes`: off, every shot's shapes are computed anew (game/arsenalVisuals.ts keptShape).
 * What a fight throws away (docs/perf/2026-12-28-stj-garbage) adds `spentshots`: off, every shot's body is built anew (game/spentShots.ts), and
 * `onecapsule`: off, the capsule standing in for a body has a shape of its own each time (game/bodyCapsule.ts), and
 * `sheepwalk`: off, a sheep's walk is started anew each time it walks on (game/arsenalVisuals.ts).
 * `owncapsule`: off, your own capsule in the page's collision world is switched off, and moving it costs every update dear (sim/physics.ts).
 * `parkedmounts`: off, a vehicle or turret that hasn't moved is put in its place again with every message (mountState.ts).
 * `clipshelf`: off, a clip done with is stopped and made anew at its next start (characterAnimator.ts, `shelf`);
 * `f3pace`: off, the performance display (F3) is worked out and written again with every picture (perfOverlay.ts).
 * `hudtext`: off, a changed distance or number on the HUD puts a new text node in (domWrites.ts setText).
 * `embershader`: off, a burning patch's glow is painted by the processor and sent to the card again and again (emberGlow.ts).
 * `fxonebuffer`: off, each part of an effect sends its pieces' matrices, colours and extras in three buffers (godotVfx.ts PiecePool).
 * `fxlive`: off, every effect material ever made gets its time, sun and eye in every picture, drawn with or not (godotVfx.ts settle).
 * `fxreuse`: off, an explosion's meshes and buffers are made anew at every burst (godotVfx.ts PiecePool).
 * `patchspread`: off, every burning patch a blast leaves is laid in the picture it goes off in (blastMarks.ts).
 * `sparebodies`: off, a chunk of debris no longer needed is taken out of the page's physics and a ragdoll's parts are switched off
 * (shared sim/effectsPhysics.ts); `worldwalk`: off, that world's lists are gone through whole every ten seconds.
 * `farchunks`: off, a small chunk of debris far off has a body in the page's physics like any other (farChunks.ts).
 * `markboxes`: off, a mark asks every mesh near it for its box, and lists carried things, tracers and sparks too (splatSurfaces.ts FixedBoxes).
 * `copycells`: off, a mark goes through every copy of the batches near it (splatSurfaces.ts CopyCells).
 * `hudwidth`: off, the canvas's width on the page is read again for every marker (view.ts pageWidth).
 * `hudsign`: off, the maps' signs are written with the canvas's own text in every picture (signStamps.ts).
 * `markspread`: a spreading mark has its shader settings gone through again in every picture (splatDecals.ts putUvs).
 * `swarmlook`: off, the Swarm Launcher's rockets, tubes and impacts look as they did (swarmFx.ts).
 * `cleanstart`: off, the browser's big clean-up isn't asked for behind the loading screen (cleanStart.ts).
 * `barrelgive`: off, a loose barrel is a wall to the player pushing it until the next message moves it (barrelGive.ts).
 * `handway`: off, a handgun's fingers are closed afresh at every pose of the hands' way to it or off it (characterAnimator.ts closeKept).
 * `posecap`: off, every character due in a picture is posed in it, however many there are (animLod.ts PoseTurns).
 * `fireshade` (no saving; for a before and after): off, High's corner shading lies over fires again (shadingVeil.ts).
 * `groundgrass` (no saving; the fallback): off, St. Jasper's lawns look as they did (groundGrass.ts).
 * `stjlooks` (no saving; the fallback): off, St. Jasper's walls and floors have no dark joints, nor the baked shade where it is asked for (looks.ts).
 * `surfacemarks` (no saving; the fallback): off, a bullet mark is the same tinted hole on every surface (bulletMarks.ts).
 * `blastart` (no saving; the fallback): off, a blast leaves the same drawn scorch on every surface (splatDecals.ts artOf).
 * `grasspast` (no saving; the fallback): off, their tufts stop at the ground's edge (groundGrass.ts pastEdge).
 */
export type PerfSwitch = 'blastart' | 'surfacemarks' | 'stjlooks' | 'grasspast' | 'groundgrass' | 'swarmlook' | 'markone' | 'markmovers' | 'markindex' | 'bodyspare' | 'copybounds' | 'shotshapes' | 'picbeside' | 'shotshadows' | 'flagparts' | 'sheepbounds' | 'corpsecull' | 'seasky' | 'handframes' | 'gllean' | 'markrest' | 'gradeonce' | 'skinbounds' | 'sharpread' | 'bodywalls' | 'shaftreach' | 'aohalf' | 'shadowadd' | 'cutspread' | 'proxyjoin' | 'pickupview' | 'barshadows' | 'pickuplod' | 'frontshadows' | 'onewood' | 'wholepaths' | 'kitgrain' | 'beltshadows' | 'lightsquares' | 'sidecopies' | 'outsidemix' | 'landhaze' | 'middlesquares' | 'veildraws' | 'kitone' | 'askdrawn' | 'pickupshadows' | 'viewbudget' | 'splitscale' | 'shadowcache' | 'levelmerge' | 'meshsel' | 'animlod2' | 'propbatch' | 'fogprepass' | 'animlod4' | 'animlinger' | 'indoorshadow' | 'bodyspread' | 'glcache' | 'breakbatch' | 'navhandoff' | 'startslices' | 'navcache' | 'padnav' | 'navstop' | 'editlight' | 'bodyclones' | 'proxydata' | 'bodypoints' | 'animcrowd' | 'leveldata' | 'netgarbage' | 'aurashare' | 'smallcasters' | 'bodypool' | 'pickupbatch' | 'glowinplace' | 'reconcileframe' | 'snapbin' | 'gripfit' | 'doorinst' | 'lightready' | 'casterlist' | 'casterbounds' | 'fxlight' | 'propatlas' | 'propmerge' | 'editoridle' | 'editorpace' | 'rangelean' | 'playpreload' | 'navend' | 'propfade' | 'skyenv' | 'chartex' | 'cascadedepth' | 'freshmats' | 'selfshadow' | 'flashlights' | 'glowlights' | 'govern' | 'matwalk' | 'eventfx' | 'spawngate' | 'parkedsel' | 'streamfx' | 'fxstride' | 'splashnet' | 'heathaze' | 'charwarm' | 'latemaps' | 'leaflight' | 'grassbend' | 'grassfade' | 'farblast' | 'splitgovern' | 'splitreach' | 'bodycull' | 'sunskirts' | 'scatterseats' | 'seatcasters' | 'seatdepth' | 'breakmerge' | 'forestshadows' | 'plantlight' | 'quietpass' | 'markbox' | 'gridsahead' | 'handsahead' | 'scorchlater' | 'firelights' | 'markcut' | 'spentshots' | 'onecapsule' | 'sheepwalk' | 'parkedmounts' | 'f3pace' | 'hudtext' | 'hudwidth' | 'seatcache' | 'markspread' | 'owncapsule' | 'fxreuse' | 'fxlive' | 'fxonebuffer' | 'patchspread' | 'sparebodies' | 'worldwalk' | 'hudsign' | 'farchunks' | 'torsoahead' | 'clipshelf' | 'markboxes' | 'copycells' | 'barrelgive' | 'embershader' | 'cleanstart' | 'posecap' | 'handway' | 'fireshade';

let off: Set<string> | null = null;

/** The savings the page's `?perfoff=` turns off (a recording keeps them: perfRecorder.ts `settings.perfOff`). */
export function perfOffList(): string[] {
  perfOn('meshsel');
  return [...off!].sort();
}

/** Whether a saving is on (it is unless the page's `?perfoff=` names it). */
export function perfOn(name: PerfSwitch): boolean {
  if (!off) {
    off = new Set();
    try {
      // (Through globalThis: the server's build, which shares some of the game's modules, has no DOM types.)
      const where = (globalThis as { location?: { search: string } }).location;
      const v = where ? new URLSearchParams(where.search).get('perfoff') : null;
      for (const s of (v ?? '').split(',')) if (s) off.add(s.trim());
    } catch {
      // No page (tests): everything on.
    }
  }
  return !off.has(name);
}
