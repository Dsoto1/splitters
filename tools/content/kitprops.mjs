// Kit props (docs/PROCEDURAL_ENVIRONMENT.md §11 Phase 6; docs/CONTENT_PIPELINE.md, "Kit props"): simple man-made
// props generated in code from seeds, the way the environment species are (tools/content/environment.mjs).
//
//   node tools/content/kitprops.mjs           build: GLBs in packages/client/public/kit/, the lock, the generated table
//   node tools/content/kitprops.mjs --check   rebuild in memory and check every output is byte-identical to what is shipped
//
// Reads content/kitprops.json (generator version, pack, budgets, aliases) and content/kitprops/<type>.json (families:
// id `kit.<type>.<name>`). A family is one catalogue prop: its size, collision (the box: every family fills its bounds),
// surface, breakable data and palette category; its variants share all of that and differ in structure (their seed
// and `set` settings) and look; a family that replaces a prop nothing collided with says `collide: "none"` (a traffic
// cone). A part of a larger build drawn where it belongs in it says `bounds: "within"` (the dome kit: a panel stands
// up on its drum, round the dome's axis): it stays inside its size and need not fill it, and it collides as its own
// boxes or not at all. Each variant is kit/<type>.<name>.<variant>.glb with its levels of detail. Writes
// content/kitprops.lock.json (sha, bytes, triangles per level, generator and asset versions) and
// packages/shared/src/content/kitProps.generated.ts (the families as PropDefinitions, their variants' files, the aliases).
// Deterministic: only seeded random numbers (env/rng.mjs), vertex data rounded before writing.

import { blockWallMesh, foxMesh, rockSpireMesh, roundArchMesh, signpostMesh, stagMesh, tallColumnMesh, timberSupportMesh, wallPierMesh } from './kit/garden.mjs';
import { streetLampMesh, topLanternMesh } from './kit/lampworks.mjs';
import { canisterRackMesh, generatorMesh, graveMoundMesh, oldBookcaseMesh, pipeRackMesh, poleFlagMesh, pumpkinMesh, roundShieldMesh, slopedSkipMesh, stationTableMesh, townSkipMesh } from './kit/oddments.mjs';
import { brickRubbleMesh, brokenBarrierMesh, castBlockMesh, hangingMossMesh, rubbleMesh, stoneAltarMesh, stoutColumnMesh } from './kit/ruins.mjs';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { check, shape, tsInline } from './weapons.mjs';
import { formatLock, readLock } from './lockfile.mjs';
import { surfaceTypeIds } from './surface-types.mjs';
import { loadPropManifest } from './props-manifest.mjs';
import { writeKitModel } from './kit/glb.mjs';
import { coloursLike, farLevel } from './kit/farLook.mjs';
import { FILE as WEAR_FILE, MACRO as WEAR_MACRO, TILE as WEAR_TILE, weatheringTexture } from './kit/weathering.mjs';
import { crateMesh } from './kit/crate.mjs';
import { drumMesh } from './kit/drum.mjs';
import { boardCrateMesh, packCartonMesh, plankBinMesh, steelCrateMesh } from './kit/packing.mjs';
import { chainlinkMesh, fenceMesh, railingMesh } from './kit/fence.mjs';
import { exportCaseMesh } from './kit/casework.mjs';
import { laidWallMesh } from './kit/laidstone.mjs';
import { coneMesh, signMesh } from './kit/signs.mjs';
import { tennisCourtMesh } from './kit/court.mjs';
import { containerMesh } from './kit/container.mjs';
import { ammoCratesMesh, armyCrateMesh, castBarrierMesh, crateStackMesh, plankCrateMesh, waterBarrierMesh } from './kit/cargo.mjs';
import { seatMesh } from './kit/furniture.mjs';
import { freezerMesh, shelfMesh, stallMesh } from './kit/shopfit.mjs';
import { cornerLoungeMesh, easyChairMesh, shelfCaseMesh, woodChairMesh, writingDeskMesh } from './kit/roomseats.mjs';
import { frameTableMesh, joinersBenchMesh, ovalTableMesh, taskChairMesh } from './kit/roomtables.mjs';
import { cupboardMesh, hungShelfMesh, roomBinMesh } from './kit/roomcases.mjs';
import { madeBedMesh, madeBunkMesh } from './kit/roombeds.mjs';
import { bedMesh } from './kit/bed.mjs';
import { applianceMesh } from './kit/whitegoods.mjs';
import { conveyorMesh } from './kit/factory.mjs';
import { cartMesh } from './kit/market.mjs';
import { bakeryMesh, bottleReturnMesh, checkoutMesh, chestFreezerMesh, counterMesh, produceMesh } from './kit/shopstands.mjs';
import { cogMesh } from './kit/machines.mjs';
import { consoleMesh, hopperMesh, leverMesh, machineMesh, pistonMesh, scannerMesh, tallHopperMesh, windowMachineMesh } from './kit/machinework.mjs';
import { anvilMesh } from './kit/yard.mjs';
import { cragBoulderMesh, cragEndMesh, cragFaceMesh } from './kit/crag.mjs';
import { glassPipeMesh, pipeJunctionMesh, pipeStubMesh, valveMesh } from './kit/plantwork.mjs';
import { chainPadMesh, fieldGunMesh } from './kit/memorial.mjs';
import { pipeBendMesh } from './kit/pipebend.mjs';
import { bannerPostMesh, cairnMesh, chainPostMesh, courtMesh, fieldWallMesh, fountainCornerMesh, guardPostMesh, islandBedMesh, markerMesh, parkingRowMesh, pierMesh, stoneBenchMesh, volleyNetMesh } from './kit/grounds.mjs';
import { doorHardwareMesh, doorLeafMesh } from './kit/doors.mjs';
import { closetFrontMesh, closetMesh, closetPairMesh, deskHutchMesh, deskPairMesh, doorMesh, sinkMirrorMesh, spireMesh, wallMirrorMesh } from './kit/academy.mjs';
import { chalkboardMesh, clockFaceMesh, noticeBoardMesh, pennantMesh, schoolDesksMesh, screenMesh } from './kit/school.mjs';
import { towerEndMesh } from './kit/roofend.mjs';
import { archLeavesMesh, altarMesh, bleacherMesh, courtLinesMesh, crestMesh, fittingsMesh, gatewaySignMesh, honoursMesh, hoopMesh, organMesh, pewMesh, poolLanesMesh, schoolFittingsMesh, stainedGlassMesh, trophyCaseMesh, vaultBayMesh } from './kit/campus.mjs';
import { birdMesh, facetRoofMesh, globeMesh, lanternMesh, leadedMesh, parabolaArchMesh, pressMesh, ridgeRoofMesh, roundRoofMesh, rugMesh } from './kit/library.mjs';
import { layersApart, onePlane } from './kit/coplanar.mjs';
import { awningMesh, bikeRackMesh, bollardMesh, busStopMesh, mailboxMesh, newsBoxMesh, spoolMesh } from './kit/street.mjs';
import { coldRoomMesh, deliveryMesh, prepThingsMesh, rangeHoodMesh, washStationMesh } from './kit/kitchen.mjs';
import { arcadeMesh, bellStandMesh, chandelierMesh, drinkStationMesh, fireplaceMesh, flagRowMesh, lecternMesh, messTableMesh, panelWindowMesh, servingLineMesh, timberCeilingMesh, walkInDoorMesh } from './kit/messhall.mjs';
import { classBedMesh } from './kit/classbeds.mjs';
import { classStoneMesh, mulchBedMesh } from './kit/classstones.mjs';
import { lawnMonumentMesh } from './kit/lawnmonuments.mjs';
import { gravestonesMesh, obeliskMesh } from './kit/graves.mjs';
import { flagpoleMesh } from './kit/flagpole.mjs';
import { lampPostMesh } from './kit/lamps.mjs';
import { barrelMesh, brokenPotMesh, fountainMesh, potMesh, smallPlantMesh } from './kit/vessel.mjs';
import { bannerMesh, handCartMesh, lanternMesh as tinLanternMesh, leanToMesh, logMesh, longTentMesh, rowboatMesh, shelterMesh, stumpMesh } from './kit/camp.mjs';
import { candlesMesh, chestMesh, coffinMesh, coinBagMesh, skullMesh } from './kit/tomb.mjs';
import { nameSignMesh, powerLineMesh, roadLightMesh, signGantryMesh, trafficLightMesh } from './kit/roads.mjs';
import { flatwagonMesh, locomotiveMesh } from './kit/train.mjs';
import { armyTruckMesh, floodMastMesh, fuelTankMesh, guardFrameMesh, palletMesh, storageTankMesh, waterTowerMesh, yardLampMesh } from './kit/depot.mjs';
import { guidewayMesh, skypierMesh, skypylonMesh, skytrainMesh } from './kit/skytrain.mjs';
import { coinPileMesh, hearthMesh, pipeSectionMesh, shaftColumnMesh, steelFrameMesh } from './kit/outpost.mjs';
import { cargoBoxMesh, frameStandMesh, hoopVesselMesh, muckSkipMesh, portalFrameMesh, railPanelMesh, transitCaseMesh } from './kit/stores.mjs';
import { canisterMesh, computerbankMesh, globetableMesh, maptableMesh, powerunitMesh, standconsoleMesh, stationchairMesh, stationdeskMesh, terminalMesh, walldisplayMesh, wideconsoleMesh } from './kit/station.mjs';
import { hopperwagonMesh, passengerMesh, trackMesh } from './kit/wagons.mjs';
import { containercarMesh, dieselMesh, lightwagonMesh, metrocarMesh, tankcarMesh, tramMesh } from './kit/stock.mjs';
import { domeArchMesh, domeCapMesh, domeDrumMesh, domeMesh, domePanelMesh, domeTrimMesh } from './kit/dome.mjs';
import { setMesh } from './kit/set.mjs';
import { balustradeMesh, balustradePostMesh, bookwallMesh, curtainsMesh, libraryLadderMesh, litWindowMesh, longcaseClockMesh, manorChandelierMesh, pointedWindowMesh, willowMesh } from './kit/manor.mjs';
import { buttressRootMesh, canoeMesh, templePanelMesh } from './kit/rainforest.mjs';
import { boxTruckMesh } from './kit/boxtruck.mjs';
import { cargoCaseMesh, controlCabinetMesh, jerrycanMesh, smithBenchMesh, tiledWellMesh } from './kit/workyard.mjs';
import { pottedMesh } from './kit/potted.mjs';
import { bedsteadMesh, bunkBedMesh, crewBunkMesh, drawersMesh } from './kit/bedroom.mjs';
import { viewportMesh, itemStandMesh, airlockMesh, cablesMesh, floorFanMesh, floorLightMesh, floorPlateMesh, floorVentMesh, floorWindowMesh, hullColumnMesh, hullDoorwayMesh, hullSectionMesh, hullWallMesh, lightGlobeMesh, pipeColumnMesh, platformMesh } from './kit/hull.mjs';
import { barStoolMesh, clubSofaMesh, columnPlantMesh, deskLampMesh, floorLampMesh, glassChandelierMesh, kitchenUnitMesh, leafyPlantMesh, openShelfMesh, pedestalTableMesh, rolledSofaMesh, roundBinMesh, slimFridgeMesh, slimOvenMesh } from './kit/house.mjs';
import { cookPotMesh, fireRingMesh, forkedLogMesh, gasBottleMesh, ironSheetMesh, litCampfireMesh, loosePlanksMesh, parasolMesh, petrolCanMesh, pottedPlantMesh, powderKegMesh, radioMesh, rucksackMesh, shovelMesh, torchMesh, wheelieBinMesh } from './kit/supply.mjs';
import { cornerDeskMesh, pailMesh, tavernTableMesh, televisionMesh, wideRugMesh } from './kit/living.mjs';
import { backedBenchMesh, bareTreeMesh, brokenStoneMesh, carvedChairMesh, clusterPedestalMesh, crossStoneMesh, deskComputerMesh, fireBowlMesh, hayBaleMesh, hungBannerMesh, openCoffinMesh, roundStoneMesh, shortColumnMesh, stonePillarMesh, swordRackMesh, trestleTableMesh, wallTorchMesh } from './kit/hall.mjs';
import { bottleCrateMesh, coatRackMesh, firstAidMesh, homeFireMesh, longTableMesh, openCartonMesh, palmMesh, roundRugMesh, speakerMesh } from './kit/home.mjs';
import { dyeClothMesh, leafEdgeMesh, vineStrandsMesh } from './kit/hangings.mjs';
import { crossPillarMesh, tombHouseMesh } from './kit/tombhouse.mjs';
import { dishMesh, slotVentMesh, transmitterMesh } from './kit/dishes.mjs';
import { hayCartMesh, logPileMesh, roadBlockMesh, waterWheelMesh } from './kit/farmyard.mjs';
import { cannonMesh } from './kit/cannon.mjs';
import { roundChestMesh } from './kit/chests.mjs';
import { bearTrapMesh, floorMarkMesh, floorSpikesMesh, jumpPadMesh, raftMesh, wideStairMesh } from './kit/leftovers.mjs';
import { planetMesh } from './kit/planet.mjs';
import { roundTiersMesh } from './kit/tiers.mjs';
import { basinMesh, showerMesh, sinkUnitMesh, toiletMesh, tubMesh } from './kit/washroom.mjs';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const MANIFEST = 'content/kitprops.json';
const TYPES = 'content/kitprops';
const LOCK = 'content/kitprops.lock.json';
const OUT = 'packages/client/public/kit';
const SHARED = 'packages/shared/src/content/kitProps.generated.ts';

/** Generator kinds and what makes each. */
export const KINDS = { willow: willowMesh, beartrap: bearTrapMesh, jumppad: jumpPadMesh, floormark: floorMarkMesh, widestair: wideStairMesh, floorspikes: floorSpikesMesh, raft: raftMesh, roundchest: roundChestMesh, cannon: cannonMesh, waterwheel: waterWheelMesh, haycart: hayCartMesh, logpile: logPileMesh, roadblock: roadBlockMesh, slotvent: slotVentMesh, transmitter: transmitterMesh, dish: dishMesh, crosspillar: crossPillarMesh, tombhouse: tombHouseMesh, cargocase: cargoCaseMesh, switchcabinet: controlCabinetMesh, smithbench: smithBenchMesh, jerrycan: jerrycanMesh, tiledwell: tiledWellMesh, balustradepost: balustradePostMesh, vaultround: towerEndMesh, fountainround: fountainCornerMesh, roundtiers: roundTiersMesh, litwindow: litWindowMesh, cragface: cragFaceMesh, cragend: cragEndMesh, cragboulder: cragBoulderMesh, canoe: canoeMesh, bookwall: bookwallMesh, curtains: curtainsMesh, longcaseclock: longcaseClockMesh, libraryladder: libraryLadderMesh, manorchandelier: manorChandelierMesh, boxtruck: boxTruckMesh, easychair: easyChairMesh, taskchair: taskChairMesh, frametable: frameTableMesh, ovaltable: ovalTableMesh, joinersbench: joinersBenchMesh, cupboard: cupboardMesh, hungshelf: hungShelfMesh, roombin: roomBinMesh, madebed: madeBedMesh, madebunk: madeBunkMesh, cornerlounge: cornerLoungeMesh, shelfcase: shelfCaseMesh, woodchair: woodChairMesh, writingdesk: writingDeskMesh, rubble: rubbleMesh, brickrubble: brickRubbleMesh, castblock: castBlockMesh, brokenbarrier: brokenBarrierMesh, stonealtar: stoneAltarMesh, stoutcolumn: stoutColumnMesh, hangingmoss: hangingMossMesh, television: televisionMesh, widerug: wideRugMesh, pail: pailMesh, cornerdesk: cornerDeskMesh, taverntable: tavernTableMesh, piperack: pipeRackMesh, oldbookcase: oldBookcaseMesh, fusiongenerator: generatorMesh, slopedskip: slopedSkipMesh, townskip: townSkipMesh, canisterrack: canisterRackMesh, stationtable: stationTableMesh, poleflag: poleFlagMesh, gravemound: graveMoundMesh, pumpkin: pumpkinMesh, roundshield: roundShieldMesh, stag: stagMesh, fox: foxMesh, blockwall: blockWallMesh, signpost: signpostMesh, tallcolumn: tallColumnMesh, wallpier: wallPierMesh, roundarch: roundArchMesh, rockspire: rockSpireMesh, timbersupport: timberSupportMesh, toilet: toiletMesh, basin: basinMesh, showerstall: showerMesh, sinkunit: sinkUnitMesh, bathtub: tubMesh, walltorch: wallTorchMesh, firebowl: fireBowlMesh, shortcolumn: shortColumnMesh, clusterpedestal: clusterPedestalMesh, stonepillar: stonePillarMesh, crossstone: crossStoneMesh, brokenstone: brokenStoneMesh, roundstone: roundStoneMesh, backedbench: backedBenchMesh, haybale: hayBaleMesh, baretree: bareTreeMesh, hungbanner: hungBannerMesh, trestletable: trestleTableMesh, carvedchair: carvedChairMesh, swordrack: swordRackMesh, opencoffin: openCoffinMesh, deskcomputer: deskComputerMesh, pottedplant: pottedPlantMesh, petrolcan: petrolCanMesh, wheeliebin: wheelieBinMesh, parasoltable: parasolMesh, gasbottle: gasBottleMesh, rucksack: rucksackMesh, standtorch: torchMesh, ironsheet: ironSheetMesh, forkedlog: forkedLogMesh, portradio: radioMesh, powderkeg: powderKegMesh, looseplanks: loosePlanksMesh, litcampfire: litCampfireMesh, firering: fireRingMesh, digshovel: shovelMesh, cookpot: cookPotMesh, desklamp: deskLampMesh, floorlamp: floorLampMesh, openshelf: openShelfMesh, columnplant: columnPlantMesh, leafyplant: leafyPlantMesh, kitchenunit: kitchenUnitMesh, slimoven: slimOvenMesh, slimfridge: slimFridgeMesh, clubsofa: clubSofaMesh, rolledsofa: rolledSofaMesh, barstool: barStoolMesh, roundbin: roundBinMesh, pedestaltable: pedestalTableMesh, glasschandelier: glassChandelierMesh, viewport: viewportMesh, itemstand: itemStandMesh, airlock: airlockMesh, hullsection: hullSectionMesh, hullcolumn: hullColumnMesh, pipecolumn: pipeColumnMesh, hullwall: hullWallMesh, hulldoorway: hullDoorwayMesh, floorplate: floorPlateMesh, floorfan: floorFanMesh, floorlight: floorLightMesh, floorvent: floorVentMesh, cables: cablesMesh, platform: platformMesh, floorwindow: floorWindowMesh, lightglobe: lightGlobeMesh, terminal: terminalMesh, stationdesk: stationdeskMesh, standconsole: standconsoleMesh, wideconsole: wideconsoleMesh, computerbank: computerbankMesh, walldisplay: walldisplayMesh, globetable: globetableMesh, maptable: maptableMesh, powerunit: powerunitMesh, stationchair: stationchairMesh, canister: canisterMesh, skytrain: skytrainMesh, guideway: guidewayMesh, skypylon: skypylonMesh, skypier: skypierMesh, guardframe: guardFrameMesh, floodmast: floodMastMesh, yardlamp: yardLampMesh, pallet: palletMesh, fueltank: fuelTankMesh, storagetank: storageTankMesh, watertower: waterTowerMesh, armytruck: armyTruckMesh, roadlight: roadLightMesh, trafficlight: trafficLightMesh, namesign: nameSignMesh, signgantry: signGantryMesh, powerline: powerLineMesh, crate: crateMesh, drum: drumMesh, fence: fenceMesh, railing: railingMesh, stonewall: laidWallMesh, container: containerMesh, seat: seatMesh, shelf: shelfMesh, stall: stallMesh, counter: counterMesh, appliance: applianceMesh, bed: bedMesh, exportcase: exportCaseMesh, sign: signMesh, conveyor: conveyorMesh, freezer: freezerMesh, cart: cartMesh, bakery: bakeryMesh, checkout: checkoutMesh, chestfreezer: chestFreezerMesh, bottlereturn: bottleReturnMesh, produce: produceMesh, console: consoleMesh, valve: valveMesh, machine: machineMesh, windowmachine: windowMachineMesh, hopper: hopperMesh, tallhopper: tallHopperMesh, piston: pistonMesh, scanner: scannerMesh, lever: leverMesh, cog: cogMesh, glasspipe: glassPipeMesh, pipestub: pipeStubMesh, cone: coneMesh, anvil: anvilMesh, pipejunction: pipeJunctionMesh, dome: domeMesh, domecap: domeCapMesh, domepanel: domePanelMesh, domedrum: domeDrumMesh, dometrim: domeTrimMesh, domearch: domeArchMesh, door: doorMesh, archleaves: archLeavesMesh, spire: spireMesh, deskhutch: deskHutchMesh, closet: closetMesh, closetfront: closetFrontMesh, deskpair: deskPairMesh, closetpair: closetPairMesh, sinkmirror: sinkMirrorMesh, wallmirror: wallMirrorMesh, cairn: cairnMesh, chainpost: chainPostMesh, pier: pierMesh, fieldwall: fieldWallMesh, bannerpost: bannerPostMesh, marker: markerMesh, stonebench: stoneBenchMesh, islandbed: islandBedMesh, guardpost: guardPostMesh, volleynet: volleyNetMesh, court: courtMesh, awning: awningMesh, bollard: bollardMesh, bikerack: bikeRackMesh, mailbox: mailboxMesh, newsbox: newsBoxMesh, busstop: busStopMesh, spool: spoolMesh, chainlink: chainlinkMesh, tenniscourt: tennisCourtMesh, chalkboard: chalkboardMesh, screen: screenMesh, noticeboard: noticeBoardMesh, schooldesks: schoolDesksMesh, pennants: pennantMesh, clockface: clockFaceMesh, pew: pewMesh, stainedglass: stainedGlassMesh, altar: altarMesh, organ: organMesh, crest: crestMesh, trophycase: trophyCaseMesh, honours: honoursMesh, vaultbay: vaultBayMesh, bleacher: bleacherMesh, courtlines: courtLinesMesh, hoop: hoopMesh, poollanes: poolLanesMesh, fittings: fittingsMesh, timberceiling: timberCeilingMesh, arcade: arcadeMesh, messtable: messTableMesh, servingline: servingLineMesh, drinkstation: drinkStationMesh, lectern: lecternMesh, bellstand: bellStandMesh, chandelier: chandelierMesh, flagrow: flagRowMesh, fireplace: fireplaceMesh, panelwindow: panelWindowMesh, walkindoor: walkInDoorMesh, facetroof: facetRoofMesh, roundroof: roundRoofMesh, ridgeroof: ridgeRoofMesh, press: pressMesh, globe: globeMesh, rug: rugMesh, lantern: lanternMesh, leaded: leadedMesh, parabolaarch: parabolaArchMesh, bird: birdMesh, plankcrate: plankCrateMesh, cratestack: crateStackMesh, armycrate: armyCrateMesh, ammocrates: ammoCratesMesh, castbarrier: castBarrierMesh, waterbarrier: waterBarrierMesh, set: setMesh, schoolfittings: schoolFittingsMesh, potted: pottedMesh, gravestones: gravestonesMesh, obelisk: obeliskMesh, flagpole: flagpoleMesh, gatewaysign: gatewaySignMesh, pot: potMesh, brokenpot: brokenPotMesh, barrel: barrelMesh, shelter: shelterMesh, smallplant: smallPlantMesh, tinlantern: tinLanternMesh, polebanner: bannerMesh, leanto: leanToMesh, coinbag: coinBagMesh, skull: skullMesh, candles: candlesMesh, coffin: coffinMesh, chest: chestMesh, stump: stumpMesh, log: logMesh, longtent: longTentMesh, handcart: handCartMesh, rowboat: rowboatMesh, fountain: fountainMesh, lamppost: lampPostMesh, locomotive: locomotiveMesh, passenger: passengerMesh, hopperwagon: hopperwagonMesh, railtrack: trackMesh, containercar: containercarMesh, tankcar: tankcarMesh, lightwagon: lightwagonMesh, diesel: dieselMesh, metrocar: metrocarMesh, tram: tramMesh, flatwagon: flatwagonMesh, bedstead: bedsteadMesh, bunkbed: bunkBedMesh, drawers: drawersMesh, crewbunk: crewBunkMesh, coatrack: coatRackMesh, homefire: homeFireMesh, palm: palmMesh, bottlecrate: bottleCrateMesh, speaker: speakerMesh, roundrug: roundRugMesh, longtable: longTableMesh, opencarton: openCartonMesh, firstaid: firstAidMesh, parkingrow: parkingRowMesh, fountaincorner: fountainCornerMesh, classstone: classStoneMesh, mulchbed: mulchBedMesh, doorleaf: doorLeafMesh, doorhardware: doorHardwareMesh, rangehood: rangeHoodMesh, washstation: washStationMesh, prepthings: prepThingsMesh, coldroom: coldRoomMesh, deliverycorner: deliveryMesh, fieldgun: fieldGunMesh, chainpad: chainPadMesh, classbed: classBedMesh, lawnmonument: lawnMonumentMesh, steelframe: steelFrameMesh, shaftcolumn: shaftColumnMesh, pipesection: pipeSectionMesh, hearth: hearthMesh, coinpile: coinPileMesh, railpanel: railPanelMesh, framestand: frameStandMesh, transitcase: transitCaseMesh, cargobox: cargoBoxMesh, hoopvessel: hoopVesselMesh, muckskip: muckSkipMesh, portalframe: portalFrameMesh, boardcrate: boardCrateMesh, steelcrate: steelCrateMesh, plankbin: plankBinMesh, packcarton: packCartonMesh, leafedge: leafEdgeMesh, dyecloth: dyeClothMesh, vinestrands: vineStrandsMesh, buttressroot: buttressRootMesh, templepanel: templePanelMesh, pointedwindow: pointedWindowMesh, balustrade: balustradeMesh, pipebend: pipeBendMesh, planet: planetMesh, toplantern: topLanternMesh, streetlamp: streetLampMesh };
const { num, int, str, bool, en, tup, arr, obj, map } = shape;
const ID = /^kit\.[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/;
const mm = (v) => Math.round(v * 1000) / 1000;
const sha = (b) => createHash('sha256').update(b).digest('hex').slice(0, 16);
const readJson = (root, rel) => JSON.parse(readFileSync(join(root, rel), 'utf8'));

export function load(root = ROOT) {
  const manifest = readJson(root, MANIFEST);
  const types = readdirSync(join(root, TYPES)).filter((f) => f.endsWith('.json')).sort().map((f) => ({ file: `${TYPES}/${f}`, data: readJson(root, `${TYPES}/${f}`) }));
  return { manifest, types };
}

/** A family's variant as a set takes it (kit/set.mjs): its levels as its generator makes them, and what it collides as. */
const pieceOf = (f, index) => {
  const v = f.variants.find((x) => x.index === index);
  const levels = f.lods.map((_, i) => KINDS[f.generator.kind](v.seed, f.size, { ...f.generator, ...(v.set ?? {}) }, v.look, i));
  return { levels, boxes: boxesOf(f, levels[0]) };
};
/** A family's collision boxes (m, in its own frame): its generator's finer ones, its whole size, or none. */
const boxesOf = (f, mesh) => (mesh.boxes?.length ? mesh.boxes : f.collide === 'none' ? [] : [[-f.size[0] / 2, 0, -f.size[2] / 2, f.size[0] / 2, f.size[1], f.size[2] / 2]]).map((b) => b.map(mm));

/** Check the content's shape and references: { problems, families }. */
export function validate(content, root = ROOT) {
  const problems = [];
  const surfaceTypes = new Set(surfaceTypeIds(root));
  const details = new Map(readJson(root, 'content/surfaces.json').surfaces.map((s) => [s.id, s]));
  const catalogue = loadPropManifest();
  const categories = new Set(catalogue.props.map((p) => p.category));
  const m = content.manifest;
  problems.push(...check(m, obj({ $comment: str, generatorVersion: int, pack: obj({ id: str, title: str, creator: str, url: str, license: str, licenseFile: str }), budgets: obj({ maxBytes: int, 'maxBytesByKind?': map(int), triangles: map(arr(int, 1)) }), 'farLooks?': arr(str, 1), aliases: map(obj({ model: str, variant: int, scale: num, 'ownSize?': en([true]), 'why?': str })) }), MANIFEST));
  for (const k of Object.keys(m.budgets?.maxBytesByKind ?? {})) if (!KINDS[k]) problems.push(`${MANIFEST}: budgets.maxBytesByKind.${k}: not a generator kind`);
  for (const k of Object.keys(m.budgets?.triangles ?? {})) if (!KINDS[k]) problems.push(`${MANIFEST}: budgets.triangles.${k}: not a generator kind (${Object.keys(KINDS).join(', ')})`);
  const families = [];
  const ids = new Set();
  for (const { file, data } of content.types) {
    for (const k of Object.keys(data)) if (!['$comment', 'type', 'props'].includes(k)) problems.push(`${file}: unknown field "${k}"`);
    const spec = obj({
      id: str, displayName: str, category: str, 'pictured?': en(['back']), assetVersion: int, notes: map(str), size: tup(3), 'bounds?': en(['within']), 'collide?': en(['none']), 'passage?': obj({ frame: num }), surface: str, detail: str, 'wear?': en(['steel']), 'panes?': str, 'flame?': obj({ fx: en(['brazier', 'torch', 'candle', 'campfire']), at: tup(3), size: num }),
      'breakable?': obj({ health: num, debris: str, 'blast?': obj({ radius: num, damage: num, edge: num }) }), 'unbreakable?': bool,
      generator: obj({ kind: en(Object.keys(KINDS)) }),
      lods: arr(obj({ distance: num }), 1),
      variants: arr(obj({ index: int, name: str, seed: int, look: map(str), 'set?': map(str), 'grain?': num }), 1),
    });
    for (const [i, p] of (data.props ?? []).entries()) {
      const where = `${file}: props[${i}] (${p?.id})`;
      // Generator settings are the generator's own (checked by what it reads); the rest is strict.
      const bad = check({ ...p, generator: { kind: p?.generator?.kind }, variants: (p?.variants ?? []).map((v) => ({ index: v?.index, name: v?.name, seed: v?.seed, look: {}, ...(v?.set ? { set: {} } : {}), ...(v?.grain === undefined ? {} : { grain: v.grain }) })) }, spec, where);
      problems.push(...bad);
      if (bad.length) continue;
      if (!ID.test(p.id) || p.id.split('.')[1] !== data.type) problems.push(`${where}: id must be kit.${data.type}.<name> (lower case, digits, _)`);
      if (ids.has(p.id)) problems.push(`${where}: id listed twice`);
      ids.add(p.id);
      if (!categories.has(p.category)) problems.push(`${where}: category ${p.category} is no prop category of content/props/*.json (the palette groups by them)`);
      if (!surfaceTypes.has(p.surface)) problems.push(`${where}: surface ${p.surface} is not a surface type (content/surface-types.json)`);
      if (!details.has(p.detail)) problems.push(`${where}: detail ${p.detail} is not a surface of content/surfaces.json`);
      if (!p.notes[String(p.assetVersion)]) problems.push(`${where}: notes has no entry for assetVersion ${p.assetVersion} (say what changed)`);
      if (p.size.some((v) => !(v > 0))) problems.push(`${where}: size must be above 0 on every axis`);
      if (p.bounds === 'within' && p.breakable) problems.push(`${where}: a part with bounds "within" cannot be breakable (its debris would be its whole box)`);
      if (p.breakable && !/^#[0-9a-f]{6}$/.test(p.breakable.debris)) problems.push(`${where}: breakable.debris must be #rrggbb`);
      if (p.panes !== undefined && (!/^#[0-9a-f]{6}$/.test(p.panes) || p.wear)) problems.push(`${where}: panes (the colour a lamp's glass shines in at night) must be #rrggbb, on a family without wear`);
      if (p.unbreakable !== undefined && (p.generator.kind !== 'set' || p.breakable)) problems.push(`${where}: "unbreakable" is the word of a set whose pieces can break and which can't itself; any other family that doesn't break has no "breakable"`);
      const idx = p.variants.map((v) => v.index);
      if (new Set(idx).size !== idx.length || idx.some((v) => v < 0 || v > 255)) problems.push(`${where}: variant indices must be distinct, 0–255`);
      if (p.variants[0]?.index !== 0) problems.push(`${where}: the first variant must be index 0 (the default)`);
      if (p.variants.some((v) => v.grain !== undefined && (!(v.grain >= 0 && v.grain < 1) || !details.get(p.detail)?.detail))) problems.push(`${where}: a variant's grain (how much of its detail's colour a coat of paint leaves) must be 0 or more and under 1, on a detail with a picture`);
      const names = p.variants.map((v) => v.name);
      if (new Set(names).size !== names.length || names.some((n) => !/^[a-z][a-z0-9_]*$/.test(n))) problems.push(`${where}: variant names must be distinct lower-case words`);
      if (p.lods[0].distance !== 0 || p.lods.some((l, j) => j && l.distance <= p.lods[j - 1].distance)) problems.push(`${where}: lods must start at 0 m and increase`);
      families.push({ ...p, type: data.type, file, detailSpec: details.get(p.detail) });
    }
  }
  const byId = new Map(families.map((f) => [f.id, f]));
  // Sets (kit/set.mjs): several kit pieces as one prop, each a family that stands here, with the set's surface and detail.
  for (const f of families) {
    if (f.generator.kind !== 'set') continue;
    // A piece that can be shot to pieces as a prop of its own stands for good in a set that can't: the set says so.
    const breaks = [...new Set(f.variants.flatMap((v) => (Array.isArray(v.set?.of) ? v.set.of : []).map((p) => p?.prop)))].filter((id) => byId.get(id)?.breakable);
    if (breaks.length && !f.breakable && f.unbreakable !== true) problems.push(`${f.file}: ${f.id}: ${breaks.join(', ')} can be shot to pieces, the set can't: "unbreakable": true if that is meant, else a "breakable" of its own`);
    if (!breaks.length && f.unbreakable !== undefined) problems.push(`${f.file}: ${f.id}: none of its pieces breaks, so it needs no "unbreakable"`);
    for (const v of f.variants) {
      const where = `${f.file}: ${f.id}#${v.name}`;
      const bad = check(v.set, obj({ of: arr(obj({ prop: str, variant: int, at: tup(3), 'turn?': int }), 2) }), where);
      problems.push(...bad);
      if (bad.length) continue;
      for (const p of v.set.of) {
        const part = byId.get(p.prop);
        if (!part) problems.push(`${where}: no kit family ${p.prop}`);
        else if (part.generator.kind === 'set') problems.push(`${where}: ${p.prop} is a set itself`);
        else if (!part.variants.some((x) => x.index === p.variant)) problems.push(`${where}: ${p.prop} has no variant ${p.variant}`);
        else if (part.surface !== f.surface || part.detail !== f.detail) problems.push(`${where}: ${p.prop} is ${part.surface} with the detail ${part.detail}, the set ${f.surface} with ${f.detail} (one material a model)`);
        else if (part.wear) problems.push(`${where}: ${p.prop} is weathered: it stays a prop of its own`);
        // (A doorway's link for the bots runs along its prop's own z: the set has to say the same one, or the way through is lost.)
        else if (part.passage && !(f.passage && !p.turn && p.at[0] === 0 && p.at[1] === 0 && Math.abs(p.at[2] + part.passage.frame - f.passage.frame) < 0.005)) problems.push(`${where}: ${p.prop} is a doorway: it stays a prop of its own, or the set says its "passage" where it stands (frame ${(p.at[2] + part.passage.frame).toFixed(2)}, unturned, at x 0)`);
      }
    }
    // Its pieces come with it (`set.parts`), as their own generators make them, so a set is made like any other family
    // (`KINDS[kind](seed, size, { ...generator, ...set }, look, level)`); `build` hands in their finished levels instead.
    if (!problems.length) f.variants = f.variants.map((v) => ({ ...v, set: { ...v.set, parts: v.set.of.map((p) => ({ ...pieceOf(byId.get(p.prop), p.variant), at: p.at, turn: p.turn ?? 0 })) } }));
  }
  // Aliases: a catalogue prop (still there: its file stays until no map needs it) → a family and one of its variants.
  const known = new Set(catalogue.props.map((p) => `prop.${p.id}`));
  for (const [from, a] of Object.entries(m.aliases ?? {})) {
    const f = byId.get(a.model);
    if (!known.has(from)) problems.push(`${MANIFEST}: aliases.${from}: no such catalogue prop`);
    if (!f) problems.push(`${MANIFEST}: aliases.${from}: no kit family ${a.model}`);
    else if (!f.variants.some((v) => v.index === a.variant)) problems.push(`${MANIFEST}: aliases.${from}: ${a.model} has no variant ${a.variant}`);
    if (!(a.scale >= 0.25 && a.scale <= 4)) problems.push(`${MANIFEST}: aliases.${from}: scale must be 0.25–4`);
    // A family of its own size (the Wall Shelf for the Quaternius piece that was a shrunken bookcase): only where
    // nothing collides, before or after, so play is unchanged.
    const was = catalogue.props.find((p) => `prop.${p.id}` === from);
    if (a.ownSize && (was?.collide !== 'none' || f?.collide !== 'none')) problems.push(`${MANIFEST}: aliases.${from}: ownSize only for a prop and a family that both collide as nothing (collide: "none")`);
  }
  return { problems, families };
}

/** A variant's detail: under paint (`grain`) most of the picture's colour is covered, its relief stays. */
function detailOf(f, v) {
  if (v.grain === undefined) return f.detailSpec;
  const d = f.detailSpec.detail;
  return { ...f.detailSpec, detail: { ...d, albedo: +(d.albedo * v.grain).toFixed(3), roughness: +(d.roughness * v.grain).toFixed(3) } };
}

/** Build every output in memory: { files, lock, lockFiles, shared, families, report }. */
export async function build(content, families) {
  const m = content.manifest;
  const files = new Map();
  const lockFiles = [];
  const report = [];
  const props = [];
  const render = [];
  // Far looks (tools/content/kit/farLook.mjs): the families of these types have their lighter levels baked from their
  // own level 0; the choice each made is kept in the lock and reused while its model is unchanged.
  const farTypes = new Set(m.farLooks ?? []);
  // A variant that plays a retired catalogue prop (an alias) keeps its level 1 within that prop's triangles.
  const oldTris = new Map(readLock(join(ROOT, 'content/props.lock.json')).files.map((x) => [x.file, x.triangles]));
  const aliasCap = new Map();
  for (const [from, a] of Object.entries(m.aliases ?? {})) {
    const was = oldTris.get(`props/${from.slice(5)}.glb`);
    const k = `${a.model}#${a.variant}`;
    if (was !== undefined) aliasCap.set(k, Math.min(aliasCap.get(k) ?? Infinity, was));
  }
  const kept = new Map(existsSync(join(ROOT, LOCK)) ? readLock(join(ROOT, LOCK)).files.filter((x) => x.far).map((x) => [x.src, x.far]) : []);
  // A set (kit/set.mjs) is put together from its pieces' finished levels: they are built first (the lists below stay in
  // the families' own order).
  const inSets = new Map(families.filter((f) => f.generator.kind === 'set').flatMap((f) => f.variants.flatMap((v) => v.set.of.map((p) => [`${p.prop}#${p.variant}`, null]))));
  const order = new Map(families.map((f, i) => [f.id, i]));
  // Every variant's finished levels, as they are written (for the tests).
  const meshes = new Map();
  const drawn = new Map(); // (The levels' corners before their layers were moved apart, for the test.)
  for (const f of [...families].sort((a, b) => (a.generator.kind === 'set') - (b.generator.kind === 'set'))) {
    const make = KINDS[f.generator.kind];
    const [, type, name] = f.id.split('.');
    const variants = [];
    let tris = null;
    // Finer collision (a generator's `boxes` on its mesh: a fence's posts and rails): the family's own, so every
    // variant must give the same, inside the family's bounds.
    let boxes;
    for (const v of f.variants) {
      const g = { ...f.generator, ...(v.set ?? {}) };
      if (f.generator.kind === 'set') g.parts = v.set.of.map((p) => ({ ...inSets.get(`${p.prop}#${p.variant}`), at: p.at, turn: p.turn ?? 0 }));
      const levels = f.lods.map((l, i) => ({ distance: l.distance, mesh: make(v.seed, f.size, g, v.look, i) }));
      let far;
      const made = levels.map((l) => l.mesh);
      // (A weathered level 0 gives the colours its rust makes from afar, `farC`, for the lighter levels to bake from.)
      const full = made[0].farC ? Object.assign(Object.create(Object.getPrototypeOf(made[0])), made[0], { C: made[0].farC }) : made[0];
      const wear = f.wear ? { map: WEAR_FILE, tile: WEAR_TILE, macro: WEAR_MACRO } : null;
      // `tight`: a variant whose file came out over the budget (bytes, or its kind's triangles) keeps every lighter level within the generator's own
      // triangles (recoloured at most: a whole dome's level 1 grew to 900 triangles); remembered in the lock.
      const bake = (was, tight) => {
        const plans = [];
        for (let i = 1; i < levels.length; i++) {
          const prev = i === 1 ? Math.min(made[0].triangles, (aliasCap.get(`${f.id}#${v.index}`) ?? Infinity) + 1) : levels[i - 1].mesh.triangles;
          const before = tight ? Math.min(prev, made[i].triangles + 1) : prev;
          const r = farLevel(full, made[i], i, was[i - 1], before);
          levels[i].mesh = r.mesh;
          plans.push(tight ? { ...r.plan, tight: true } : r.plan);
        }
        return plans;
      };
      // (A lamp's lighter levels stay its own: baked ones have no first texture coordinates, so its glass would go out from afar.)
      if (farTypes.has(type) && f.panes) far = made.slice(1).map(() => ({ key: 'own', how: 'own' }));
      else if (farTypes.has(type)) {
        // (A record of another number of levels is of an earlier piece: found anew.)
        const before = kept.get(`${f.id}#${v.name}`) ?? [];
        const was = before.length === levels.length - 1 ? before : [];
        // A variant kept at its own levels for its bytes (below) stays so without searching again.
        far = was[0]?.key === 'own' ? was.map((p) => ({ ...p })) : bake(was, !!was[0]?.tight);
        const most = m.budgets.triangles[f.generator.kind] ?? [];
        const over = async () => levels.some((l, i) => l.mesh.triangles > (most[i] ?? Infinity)) || (await writeKitModel(`${type}_${name}_${v.name}`, levels, detailOf(f, v), wear, f.panes)).length > maxBytesOf(m.budgets, f.generator.kind);
        if (!was[0]?.tight && was[0]?.key !== 'own' && (await over())) far = bake([], true);
        // Still over: the generator's own levels as they were.
        if (far.some((p) => p.how !== 'own') && (await over())) {
          for (let i = 1; i < levels.length; i++) levels[i].mesh = made[i];
          far = far.map(() => ({ key: 'own', how: 'own', tight: true }));
        }
      }
      // The farthest level's fields have the colours the one before shows there (kit/farLook.mjs). From far away the depth buffer can't tell a pane from its
      // frame: the lighter levels' layers stand further apart (kit/coplanar.mjs). Where the first left two colours in one plane (lines of a court that cross),
      // the level keeps its own colours.
      const reaches = f.lods.map((l) => l.distance);
      const plain = levels.map((l) => [Array.from(l.mesh.P), Array.from(l.mesh.C)]);
      const mended = levels.map((l, i) => i > 1 && coloursLike(l.mesh, levels[i - 1].mesh) > 0);
      drawn.set(`${f.id}#${v.name}`, levels.map((l) => Float64Array.from(l.mesh.P)));
      for (let i = 1; i < levels.length; i++) {
        levels[i].mesh = layersApart(levels[i].mesh, reaches, i, f.size);
        if (!mended[i] || !onePlane(levels[i].mesh).length) continue;
        [levels[i].mesh.P, levels[i].mesh.C] = plain[i];
        levels[i].mesh = layersApart(levels[i].mesh, reaches, i, f.size);
      }
      meshes.set(`${f.id}#${v.name}`, levels.map((l) => l.mesh));
      const t = levels.map((l) => l.mesh.triangles);
      const own = levels[0].mesh.boxes?.length ? levels[0].mesh.boxes.map((b) => b.map(mm)) : null;
      if (inSets.has(`${f.id}#${v.index}`)) inSets.set(`${f.id}#${v.index}`, { levels: levels.map((l) => l.mesh), boxes: boxesOf(f, levels[0].mesh) });
      if (own && f.collide === 'none') throw new Error(`${f.id}#${v.name}: gives collision boxes, but its family has no collision (collide: "none")`);
      if (f.bounds === 'within' && !own && f.collide !== 'none') throw new Error(`${f.id}#${v.name}: bounds "within" needs its own collision boxes (it does not fill its size), or collide: "none"`);
      if (v === f.variants[0]) boxes = own;
      else if (JSON.stringify(own) !== JSON.stringify(boxes)) throw new Error(`${f.id}#${v.name}: its collision boxes differ from the first variant's (a family has one collision: structure that changes it belongs in another family)`);
      // (A seventh number turns a box about its centre: an ajar door's leaf. Its turned corners are what must fit.)
      const corners = (b) => {
        if (b.length < 7) return b.slice(0, 6);
        const [x0, y0, z0, x1, y1, z1, a] = b;
        const [cx, cz, hx, hz] = [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2];
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const pts = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([u, w]) => [cx + u * c + w * s, cz - u * s + w * c]);
        return [Math.min(...pts.map((p) => p[0])), y0, Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), y1, Math.max(...pts.map((p) => p[1]))];
      };
      for (const b of own ?? []) if (corners(b).some((c, k) => Math.abs(c) > f.size[k % 3] / (k % 3 === 1 ? 1 : 2) + 0.001 || (k === 1 && c < 0))) throw new Error(`${f.id}#${v.name}: a collision box ${JSON.stringify(b)} lies outside the family's size`);
      tris ??= t.map(() => 0);
      t.forEach((n, i) => (tris[i] = Math.max(tris[i], n)));
      const file = `kit/${type}.${name}.${v.name}.glb`;
      const glb = await writeKitModel(`${type}_${name}_${v.name}`, levels, detailOf(f, v), wear, f.panes);
      files.set(file, glb);
      lockFiles.push({ file, sha256: sha(glb), bytes: glb.length, triangles: t[0], lodTriangles: t, source: m.pack.id, ...(m.budgets.maxBytesByKind?.[f.generator.kind] ? { budget: f.generator.kind } : {}), src: `${f.id}#${v.name}`, generatorVersion: m.generatorVersion, assetVersion: f.assetVersion, bounds: boundsOf(levels[0].mesh), ...(far ? { far } : {}) });
      variants.push({ index: v.index, name: v.name, file });
      report.push(`${f.id}#${v.name}: ${t.join(' / ')} triangles, ${glb.length} B`);
    }
    const size = f.size.map(mm);
    props.push({ id: f.id, file: variants[0].file, displayName: f.displayName, category: f.category, ...(f.pictured ? { pictured: f.pictured } : {}), size, collision: f.collide === 'none' ? null : size, ...(boxes ? { boxes } : {}), ...(f.breakable ? { breakable: { health: f.breakable.health, ...(f.breakable.blast ? { blast: { radius: f.breakable.blast.radius, damage: f.breakable.blast.damage, edge: f.breakable.blast.edge } } : {}), debris: f.breakable.debris } } : {}), ...(f.flame ? { flame: { fx: f.flame.fx, at: f.flame.at, size: f.flame.size } } : {}) });
    render.push({ id: f.id, kind: f.generator.kind, assetVersion: f.assetVersion, surface: f.surface, lods: f.lods.map((l) => l.distance), triangles: tris, variants, ...(f.bounds === 'within' ? { within: true } : {}), ...(f.passage ? { passage: { frame: f.passage.frame } } : {}) });
  }
  for (const list of [props, render]) list.sort((a, b) => order.get(a.id) - order.get(b.id));
  // The kit's shared weathering picture (kit/weathering.mjs), once, for every weathered family.
  if (families.some((f) => f.wear)) {
    const tex = await weatheringTexture();
    files.set(WEAR_FILE, tex);
    lockFiles.push({ file: WEAR_FILE, sha256: sha(tex), bytes: tex.length, source: m.pack.id, src: 'weathering', title: 'the kit weathering picture', generatorVersion: m.generatorVersion });
  }
  lockFiles.sort((a, b) => (a.file < b.file ? -1 : 1));
  const aliases = Object.entries(m.aliases ?? {}).sort(([a], [b]) => (a < b ? -1 : 1)).map(([from, a]) => ({ from, model: a.model, variant: a.variant, scale: a.scale, ...(a.ownSize ? { ownSize: true } : {}) }));
  const lock = formatLock({ $comment: 'Generated by tools/content/kitprops.mjs from content/kitprops.json and content/kitprops/*.json. Do not edit by hand.', generatorVersion: m.generatorVersion, files: lockFiles });
  const within = new Set(families.filter((f) => f.bounds === 'within').map((f) => f.id));
  return { files, lock, lockFiles, shared: renderShared(m, props, render, aliases), props, render, aliases, report, within, meshes, drawn };
}

/** A file's byte budget: its generator kind's own (`maxBytesByKind`; the lock names it as the file's `budget`), else the shared one. */
const maxBytesOf = (budgets, kind) => budgets.maxBytesByKind?.[kind] ?? budgets.maxBytes;

/** Bounds [min, max] of a level's mesh (for the check that a piece fills its size). */
function boundsOf(mesh) {
  const [lo, hi] = mesh.bounds();
  return [...lo, ...hi].map(mm);
}

function renderShared(m, props, render, aliases) {
  const L = [];
  L.push('// Generated by tools/content/kitprops.mjs from content/kitprops.json and content/kitprops/*.json. Do not edit by hand:');
  L.push('// edit the JSON and run `node tools/content/kitprops.mjs`.');
  L.push("import type { PropDefinition } from './props.ts';");
  L.push("import type { KitAlias, KitFamilyData } from './kitProps.ts';");
  L.push('');
  L.push(`export const KIT_GENERATOR_VERSION = ${m.generatorVersion};`);
  L.push('');
  L.push('/** Every kit family as a catalogue prop: its size, collision box, palette category and breakable data (its first variant\'s file). */');
  L.push('export const KIT_PROPS: readonly PropDefinition[] = [');
  for (const p of props) L.push(`  ${tsInline(p)},`);
  L.push('];');
  L.push('');
  L.push('/** Per family: its generator, asset version, surface type, where each level of detail starts (m), the most triangles a variant has at each, and each variant\'s file. */');
  L.push('export const KIT_FAMILIES: readonly KitFamilyData[] = [');
  for (const r of render) L.push(`  ${tsInline(r)},`);
  L.push('];');
  L.push('');
  L.push('/** Retired catalogue props and the family and variant that take their place as played (`scale` multiplies the placement\'s). */');
  L.push('export const KIT_ALIASES: readonly KitAlias[] = [');
  for (const a of aliases) L.push(`  ${tsInline(a)},`);
  L.push('];');
  return `${L.join('\n')}\n`;
}

/**
 * Budgets: bytes per file, triangles per level by generator kind, and against what each alias replaces: from its
 * first lighter level on, a variant has no more triangles than the retired prop had (content/props.lock.json) or LIGHT, and
 * the family's size × the alias's scale is the retired prop's, unless the alias says `why` it is not.
 */
export function budgetProblems(content, out, root = ROOT) {
  const problems = [];
  const b = content.manifest.budgets;
  for (const f of out.lockFiles) {
    const cap = maxBytesOf(b, f.budget);
    if (f.bytes > cap) problems.push(`${f.file}: ${f.bytes} bytes, over the budget ${cap}`);
  }
  for (const r of out.render) {
    const caps = b.triangles[r.kind];
    if (!caps) {
      problems.push(`${r.id}: no triangle budget for generator ${r.kind} (content/kitprops.json budgets.triangles)`);
      continue;
    }
    if (caps.length !== r.triangles.length) problems.push(`${r.id}: ${r.triangles.length} levels of detail, the ${r.kind} budget lists ${caps.length}`);
    r.triangles.forEach((n, i) => caps[i] !== undefined && n > caps[i] && problems.push(`${r.id}: level ${i} has ${n} triangles, over the budget ${caps[i]}`));
  }
  // Every variant fills its family's size (collision is that box): within 2 mm on every side at level 0.
  const byFile = new Map(out.lockFiles.map((f) => [f.file, f]));
  for (const p of out.props) {
    const [w, h, d] = p.size;
    const want = [-w / 2, 0, -d / 2, w / 2, h, d / 2];
    for (const v of out.render.find((r) => r.id === p.id).variants) {
      const bb = byFile.get(v.file).bounds;
      // A part drawn where it belongs in a larger build (bounds: "within") stays inside its size instead.
      if (out.within?.has(p.id)) {
        if (bb.some((x, i) => (i < 3 ? x < want[i] - 0.002 : x > want[i] + 0.002))) problems.push(`${v.file}: bounds ${JSON.stringify(bb)} reach outside the family's size ${JSON.stringify(p.size)}`);
      } else if (bb.some((x, i) => Math.abs(x - want[i]) > 0.002)) problems.push(`${v.file}: bounds ${JSON.stringify(bb)} are not the family's size ${JSON.stringify(p.size)} (collision is that box)`);
    }
  }
  // (Many old pieces were blocks of 4 to 100 triangles. A piece of ours may have this many from its first lighter level on, whatever the old one had:
  // measured on every map with 192 kinds swapped at once, docs/coordination/2026-12-29-kit-swap.md.)
  const LIGHT = 610;
  const old = readLock(join(root, 'content/props.lock.json'));
  const oldTris = new Map(old.files.map((f) => [f.file, f.triangles]));
  const catalogue = new Map(loadPropManifest().props.map((p) => [`prop.${p.id}`, p]));
  const sizes = sizesOf(root);
  for (const a of out.aliases) {
    const r = out.render.find((x) => x.id === a.model);
    const p = out.props.find((x) => x.id === a.model);
    if (!r || !p || !catalogue.has(a.from)) continue;
    const was = oldTris.get(`props/${a.from.slice(5)}.glb`);
    const v = r.variants.find((x) => x.index === a.variant);
    const t = byFile.get(v.file).lodTriangles;
    if (was !== undefined && t.length > 1 && t[1] > Math.max(was, LIGHT)) problems.push(`${a.from} → ${a.model}#${v.name}: ${t[1]} triangles from ${r.lods[1]} m, more than the ${was} of the prop it replaces and more than ${LIGHT}`);
    const oldSize = sizes.get(a.from);
    if (oldSize && !a.ownSize && !content.manifest.aliases[a.from].why && p.size.some((s, i) => Math.abs(s * a.scale - oldSize[i]) > 0.005)) problems.push(`${a.from} → ${a.model}: size ${JSON.stringify(p.size.map((s) => mm(s * a.scale)))} is not the retired prop's ${JSON.stringify(oldSize)} (its collision would change as played: list it, or match it)`);
  }
  return problems;
}

/** Catalogue props' sizes from props.generated.ts (as built). */
export function sizesOf(root = ROOT) {
  const src = readFileSync(join(root, 'packages/shared/src/content/props.generated.ts'), 'utf8');
  return new Map([...src.matchAll(/\{id: '([^']+)', file: '[^']+', displayName: '(?:[^'\\]|\\.)*', category: '[^']+', size: \[([^\]]+)\]/g)].map((x) => [x[1], x[2].split(',').map(Number)]));
}

async function main() {
  const checkOnly = process.argv.includes('--check');
  const content = load();
  const { problems, families } = validate(content);
  if (problems.length) {
    console.error(`kitprops: ${problems.length} problem(s)\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
  const out = await build(content, families);
  const bad = budgetProblems(content, out);
  const stale = [];
  const disk = (rel) => (existsSync(join(ROOT, rel)) ? readFileSync(join(ROOT, rel)) : null);
  for (const [file, buf] of out.files) {
    const have = disk(join('packages/client/public', file));
    if (!have || !have.equals(buf)) stale.push(file);
  }
  const shipped = existsSync(join(ROOT, OUT)) ? readdirSync(join(ROOT, OUT)).map((f) => `kit/${f}`) : [];
  const extra = shipped.filter((f) => !out.files.has(f));
  for (const [rel, text] of [[LOCK, out.lock], [SHARED, out.shared]]) if (disk(rel)?.toString() !== text) stale.push(rel);
  if (checkOnly) {
    for (const f of extra) bad.push(`packages/client/public/${f}: not made by the generator (run node tools/content/kitprops.mjs)`);
    for (const f of stale) bad.push(`${f.startsWith('kit/') ? `packages/client/public/${f}` : f}: out of date (run node tools/content/kitprops.mjs)`);
    if (bad.length) {
      console.error(`kitprops: ${bad.length} problem(s)\n  ${bad.join('\n  ')}`);
      process.exit(1);
    }
    console.log(`kitprops OK: ${families.length} families, ${out.files.size} files, byte-identical`);
    return;
  }
  mkdirSync(join(ROOT, OUT), { recursive: true });
  for (const [file, buf] of out.files) if (stale.includes(file)) writeFileSync(join(ROOT, 'packages/client/public', file), buf);
  for (const f of extra) rmSync(join(ROOT, 'packages/client/public', f));
  writeFileSync(join(ROOT, LOCK), out.lock);
  writeFileSync(join(ROOT, SHARED), out.shared);
  for (const line of out.report) console.log(`  ${line}`);
  if (bad.length) {
    console.error(`kitprops: built, but ${bad.length} problem(s)\n  ${bad.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`kitprops: ${families.length} families, ${out.files.size} files (${stale.length} changed${extra.length ? `, ${extra.length} removed` : ''})`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
