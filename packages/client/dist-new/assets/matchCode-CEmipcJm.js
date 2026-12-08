const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/match-DRYaP8uL.js","assets/scenarioDefs-BL5O8eiv.js","assets/combatRules-HCrTSLE7.js","assets/index-BeUfPjlg.js","assets/babylon-ovio-Tqh.js","assets/vendor-BdnktCrm.js","assets/vendor-BHvGX0dx.css","assets/index-Cd7OnNhM.css","assets/settle-B_hyxwet.js","assets/kitProps-Dq_L4wNd.js","assets/mounts-BRIVlMZQ.js","assets/mounts.generated-DD_y9mWa.js","assets/gunplay-CPIZUfN3.js","assets/shadowGenerator-xb8c1zWS.js","assets/rapier-BmnBVapV.js","assets/thinInstanceMesh.pure-Cp7mEkCK.js","assets/envMaterials-DMaqgif1.js","assets/materialPluginBase-fvN_d4CM.js","assets/babylonFileParser.function-CbkFZ5Hm.js","assets/weatherVisuals-DHVZVGtg.js","assets/linesBuilder-DUv4olfZ.js","assets/shaderMaterial.pure-Zwg4b1cD.js","assets/cylinderBuilder-BaS2IXRK.js","assets/capsuleBuilder-B2Pnx_LJ.js","assets/sphereBuilder.pure-BOU5xGRI.js","assets/torusBuilder-BYhb6Qri.js","assets/items-DoGm0VSS.js","assets/weaponTable-4Tb3UNEu.js","assets/weaponScale-CgVsQ0oJ.js","assets/groundBuilder-Dx20EJnR.js","assets/shaderMaterial-CD3gKqrR.js","assets/mapMeshes-DJkCpyow.js","assets/dynamicTexture.pure-ZsgNwIKl.js","assets/geometryBufferRenderer.pure-BfF6h-hm.js","assets/multiRenderTarget.pure-DN5Ok81z.js","assets/zipline-hU4lIiLJ.js","assets/bakedVertexAnimation-BOPBLkFc.js","assets/morphTargetsVertex-CUn9wSC-.js","assets/clipPlaneVertex-CYNw6lH9.js","assets/instancesDeclaration-__PogOtk.js","assets/pointCloudVertex-DlGqIDZV.js","assets/bonesVertex-Dv5DmO4Z.js","assets/instancesVertex-C5Q69_QD.js","assets/morphTargetsVertex-CKt3DVg5.js","assets/instancesDeclaration-Bd5yK5qR.js","assets/classes-Bo1q4Pqd.js","assets/insignia-BOFS4EHd.js","assets/weaponSets-8FqcOgO6.js","assets/pickupRoll-nXTMZGPL.js","assets/fireModes-DBwCtvWe.js","assets/validate-CzHgM2JK.js","assets/setPieceLibrary-DWJgJVq-.js","assets/optics.generated-CP5pKkmC.js","assets/attachments-CZjijV6L.js","assets/lookHitbox-BQYxIHXg.js","assets/mountVisuals-HYAaXjwz.js","assets/weaponTable-CVz0Jlrs.js","assets/hostRules-GaeygB4G.js","assets/spawnExposure-Bh2h5Jjf.js","assets/rangePicker-DiVEvHT1.js","assets/armoryData-CKj3hEsF.js","assets/zulu_shield-BnmU57iT.js","assets/wheelCategories-3LbaWVGd.js","assets/weaponCompare-BUSUqvxs.js","assets/rangePicker-C8gMRhy_.css","assets/deathRecap-DGzD7Gj5.js","assets/deathRecap-Cx_zwZmb.css"])))=>i.map(i=>d[i]);
import { g as Mesh, i as VertexData, _ as __vitePreload, V as Vector3, M as Matrix, C as Color4, b as StandardMaterial, c as Color3, T as TransformNode, d as CreateBox } from "./babylon-ovio-Tqh.js";
import { g as propShotFiles, f as PropShotShapes, i as initPhysics, P as PhysicsWorld } from "./shadowGenerator-xb8c1zWS.js";
import { P as PLAYER, dQ as normalize, fm as add, fn as scale, bn as TICK_DT, ap as hypot, cJ as viewDirection, aH as TICK_RATE, gz as inputMode, w as MODE_LABELS, at as reduceFlashing, gA as currentAccount, gB as cachedProfile, gC as saveProfile, cc as perfOn, gD as damageNumbersOn, gE as sprayReadoutOn, au as mapTeams, av as MAX_TEAMS, ae as rulesForMap, eB as BOT_DIFFICULTIES, al as MAX_PLAYER_SLOTS, gF as BROWSER_MAX_PLAYERS, c9 as SNAPSHOT_INTERVAL_TICKS, bJ as PROTOCOL_VERSION, gG as parseClientMessage, gH as handoffKey, bR as BROWSER_HOST_MAX_GUESTS, gI as STANDBY_ANSWER_SECONDS, gJ as CHECKPOINT_EVERY_SECONDS, bO as isJoinCode, ah as mapPlayerCaps, bU as netProbe, dJ as angleDelta, bp as hubApi, gK as allowedHere, bL as opticsHello, gL as deviceMaxPlayers, gM as perfProbe, gN as memoryLine, bo as loadGraphicsQuality, gO as loadRenderScale, gP as currentFrameCap, gQ as poseReportLines, gR as COUNT, gS as SYS, gT as COUNT_NAMES, gU as memorySample, gV as memorySnapshots, af as isTeamMode, aj as suggestedLimits, c5 as DEFAULT_RULES, x as el$1, gt as getWeaponSet, gW as rulesFromSetup, gX as ROTATION_MAX, gY as releasePointer, aE as DEFAULT_TEAMS, gZ as BOT_SET_PRESETS, ai as limitsScale, g_ as limitsText, g$ as field, h0 as stepper, gs as BREAKTHROUGH_POOL_MAX, K as choice, aR as SCORE_LIMIT_MAX, h1 as scoreStep, h2 as mapPickPlayers, h3 as sizePresets, h4 as matchingPreset, h5 as sizeChips, h6 as teamEditor, J as settingRow, h7 as peopleAndBots, h8 as setupFit, h9 as fitChip, ha as fitList, hb as HOST_BOT_SKILLS, hc as HOST_BOT_STYLES, $ as botSetLabel, hd as botTypePicker, he as infoTip, hf as weaponSetSelect, hg as weatherSelect, hh as dayCycleSelect, hi as dayCycleLabel, ak as isTwoTeamMode, hj as segmented, bt as glyphs, gr as isWeatherChoice, hk as WEATHER_PRESETS, di as keyFor, hl as fullscreenSupported, hm as isFullscreen, bA as isMenuKey, hn as toggleFullscreen, bv as PAD$1, fB as deployBoxes, fA as deployExtent, ao as THROWABLE_DEFS, ef as breakthroughSectors, el as BT_OBJ_ACTIVE, em as BT_OBJ_PLANTED, ho as sectorLetter, ee as HOSTAGE_RESCUED, e4 as FLAG_CARRIED, e6 as FLAG_DROPPED, ed as HOSTAGE_FOLLOWING, ec as HOSTAGE_WAITING, dt as hintKey, e8 as BOMB_PLANTED, ea as BOMB_DROPPED, e7 as BOMB_CARRIED, ej as BT_ROUND_PLAYING, et as BT_ROUND_ATTACKERS, ek as BT_OBJ_DONE, eq as BT_IN_BOTH, er as BT_IN_ATTACKERS, en as BT_IN_DEFENDERS, dk as readSquad, hp as ORDER_LABELS, hq as SPACING_TEXT, hr as SQUAD_ROLE_TEXT, fN as weaponSetInPlay, bk as getLook, cL as ROULETTE_SAY_REROLL, cM as ROULETTE_SAY_PICK, hs as MATCH_LIMITS, ht as MATCH_MIN_SECONDS, hu as MATCH_WEAPONS, hv as cleanMapName, dj as emblemSvg, hw as titleName, hx as className, hy as vouchedLine, hz as careerWinRate, hA as careerKd, hB as careerAccuracy, hC as weaponName, hD as favouriteWeapon, hE as onBindingsChange, hF as loadMousePrefs, k as bindings, hG as AimLatch, f9 as QUICK_MESSAGES, o as bindAction, f8 as EMOTE_DANCE, hH as PING, hI as combatPrefs, cX as CLASS_SAY_BASE, cR as BUTTON_ALT, cy as BUTTON_ZOOM, cV as BUTTON_THROW, dW as BUTTON_MELEE, cA as BUTTON_FIRE, cz as BUTTON_SPRINT, ct as BUTTON_CROUCH, cs as BUTTON_PRONE, cq as BUTTON_USE, cw as BUTTON_DODGE, dX as BUTTON_USE_HOLD, dZ as BUTTON_LEAN_LEFT, dY as BUTTON_LEAN_RIGHT, fc as BUTTON_RESPAWN, hJ as QUICK_MESSAGE_KEYS, hK as CATEGORY_ACTIONS, bD as BUTTON_JUMP, e0 as BUTTON_RELOAD, hL as STICK_DEADZONE, hM as TOUCH_LAYOUT_EVENT, hN as applyTouchLayout, hO as touchLayout, bu as weaponIcon, hP as TUTORIAL_STEPS, hQ as TIP_TEXT, dT as eyeScaleOf, dS as eyePoint, bd as myOpticsNow, fh as BUTTON_THIRD_PERSON, fg as rollRaise, dV as raisableShield, ff as locomotionOf, fe as SHIELD_RAISE_MOVE, g2 as ZONE_KINDS, g4 as zoneContains, fs as OIL_TRACTION, fj as BUTTON_AUTO_RELOAD, dP as inHand, am as THROWABLES, cP as CLASS_DEFS, cW as CLASS_IDS, d$ as distance, fd as BUTTON_STEER_LOOK, v as versioned, bf as activeSoundUse, bg as activeSoundOf, fz as PROJECTILE_VISUALS, hR as gunPan, fr as UNARMED, bE as lookGroup, hS as loadSteerMode, cI as lookAngles, hT as loadHitboxOverlay, ds as NPC_ID_BASE, hU as testMode, hV as loadPerfOverlay, dw as isTouchDevice, hW as onOpticsChange, bS as hubSetting, dr as ranksOn, hX as saveRanksOn, hY as RANKS_EVENT, hZ as saveReduceFlashing, h_ as REDUCE_FLASHING_EVENT, h$ as vibrationSupported, i0 as saveCombatPrefs, i1 as rumble, i2 as hitRumble, i3 as COMBAT_PREFS_EVENT, i4 as roomLightsOn, i5 as saveRoomLights, i6 as ROOM_LIGHTS_EVENT, i7 as ROOM, i8 as loadFirstPersonMode, i9 as bindFullscreenButton, ia as pageHoldsEscape, ib as browserTookEscape, ic as ListenerRoom, id as RoomCache, eK as rouletteOn, ey as builtInLook, fy as SHIELD_ZONE, D as DEFAULT_LOOK, cK as matchStats, ie as RiderPlacement, fi as unarmedStrike, ig as reloadDipAmount, ih as leanShift, aq as STANCES, cG as dodgeTicks, ii as markerSetting, bx as setMyOptic, by as myOptics, bc as myOpticFor, ij as loadSignaling, bI as loadRelay, ik as inSuite, il as mapIdentity, im as ROTATION_PRESETS, io as validateRotation, ip as nextMapLine, iq as builtHub, bN as myParty, ir as relayParams, bb as hubAddress, is as savePerfOverlay, it as LobbyAdvertiser, iu as myRegion, iv as sendPlayReport, iw as sendVouch, ix as NPC_LOOKS, fX as FX_PROTECTED, fY as FX_JACKPOT, iy as bothGunsFired, iz as blastRumble, iA as withTrackVehicles, bq as crashContext, eQ as matchTeams, dE as resolveBackdrop, iB as matchDayCycle, iC as cycleStartHours, iD as cricketsAt, iE as ProfileCard, iF as loadCard, e1 as matchPhysics, iG as ZOMBIE_LOOKS, ev as NPC_ROLES, N as NPC_ROLE_SPECS, fJ as thematicLoadout, iH as heldModel, iI as throwableModel, iJ as seesInDark, iK as matchWeather, d4 as mapFactions, iL as zombieLook, bi as isCreature, e$ as ORDER_KINDS, iM as orderSay, iN as PING_KINDS, iO as PING_KIND_BASE, fH as RECAP_SECONDS, iP as spacingLabel, f2 as SQUAD_SPACINGS, iQ as SPACING_ACKS, iR as ORDER_ACKS, iS as REFUSAL_TEXT, f1 as REFUSALS, iT as Tutorial, iU as TipBook, iV as setTutorialState, iW as autoReloadOn, iX as shotGun, iY as fireRumble, f$ as sideShield, b1 as npcLookRole, iZ as requestMouse, i_ as saveMousePrefs, L as LEAN, i$ as onPadPress, j0 as nextSpacing, f6 as SAY_FOLLOW, f7 as SAY_HOLD, bC as MODEL_BASE } from "./index-BeUfPjlg.js";
import { a7 as PAD_RADIUS, b as fortFlagBases, c as fortMidfield, j as FORT_PIECE_KINDS, F as FORT_BUILD, B as BUILDER_WEAPON, q as fortPieceBoxes, f as fortBounds, d as FORT_PIECES, g as FORT_BARRIER_HALF, i as fortAimPlacement, o as FORT_MAX_PIECES, p as fortPlacementProblem, l as FORT_FLAG_CLEARANCE, m as FORT_SPAWN_CLEARANCE, a8 as rouletteSignatures, a9 as signatureWeapon, aa as bodyLine, ab as SPAWN_CARD_SECONDS, ac as STORM_WARN_SECONDS, ad as awardText, h as eyeHeightOf, J as thirdPersonAim, I as applyPads, s as stepMovement, E as bodyHeightOf, ae as rigidWireRapier, af as rigidFromWire, ag as cloneRigid, _ as yawPitchRoll, $ as rigidSpeeds, a4 as stepRigid, Z as rotate, S as stoppingPower, ah as TINY_SIZE, U as HOLD_KINDS, ai as HOLD_CANCEL_TEXT, y as classesInPlay, u as mapPads, L as LUNAR_PAD_BOOST, v as mapLadders, w as mapGravityZones, aj as HOLD_LABEL, X as rigidOf, ak as tippedOver, al as thirdPersonCamera } from "./classes-Bo1q4Pqd.js";
import { u as contextLossLine, v as shieldWearSound, G as GameView, B as BLOOD_PREF_KEY, w as BODIES_PREF_KEY, O as OwnRounds, x as freshBreath, y as rollScale, D as DEFAULT_FOV, z as stepBreath, C as swayAt, H as freshEyeBox, I as stepEyeBox, E as EYE_BOX, J as BULLET_SPEED, K as shotStops, L as blastReach, M as blastShake, P as CRASH_REACH, Q as crashShake, R as NIGHT_CUE_SOUNDS, T as nightCueVoice, q as slotColor, U as stepZoom, V as zoomSteps, A as ADS_FOV, W as statusColor, X as shotShake } from "./view-MZGwBZWE.js";
import { r as resupplyReach, E as governor, o as AMMO_BOX_HALF, F as AMMO_BOX_MODEL, A as AMMO_BOX_REACH, M as ModeVisuals, G as BT_COLORS, J as JET, g as applyPortals, s as stepJetFuel, H as Movers, I as BARREL_LIT, t as teamAllows, K as impactSoundId, N as impactStyle, O as footstepSoundId, Q as rangeEffects, d as mapLiquids, m as mapPortals, i as isAmmoBoxPickup, T as pickUsable, U as frameBudgetMs, V as heldQuality, W as currentCap } from "./weatherVisuals-DHVZVGtg.js";
import { t as teamSymbolSvg, H as Hud, L as LowHealthWarning, m as matchRankPoints, R as RANK_POINTS, w as weaponLabel, a as deathCause, h as holdoverFor, p as plantHintFor, S as ScoreBoard } from "./holdover-B4BbXVTT.js";
import { b as airCraftDef, g as getMountDef, x as mountTint, B as BUILT_MOUNT_BASE, u as MOUNT_FLAG_BURNING, w as MOUNT_FLAG_ARC, S as SEAT_LEG_DROP, e as enterReach, r as MOUNT_FLAG_ALIVE, t as MOUNT_FLAG_WRECK, v as MOUNT_FLAG_CHARGING, l as lookSteer, f as firingSeat, m as mountToWorld, y as cockpitEye, z as mountDamageState } from "./mounts-BRIVlMZQ.js";
import { r as routePose, c as airRoute, l as loadMap, o as serializeMap } from "./validate-CzHgM2JK.js";
import { MOUNT_DEFS } from "./mounts.generated-DD_y9mWa.js";
import { ChatRelay, CHAT_SYSTEM, chatHears, joinName, CHAT_MAX_CHARS } from "./chat-DQWtG-qK.js";
import { d as SnapshotStream, Z as Zipper, e as encodeSnapshots, p as playerKey, S as SnapshotCoalescer, N as NetTransport, V as VISUAL_EVENTS } from "./netTransport-BV2O0Oyh.js";
import { K as KeyedLimiter } from "./rateLimit-CWBVgxq2.js";
import { g as getWeapon, a as weaponCode, w as weaponByCode, C as CORE_WEAPONS, W as WEAPONS_BY_SLOT, b as zoneActiveSound } from "./weaponTable-4Tb3UNEu.js";
import { C as CreateLineSystem } from "./linesBuilder-DUv4olfZ.js";
import { botManager } from "./botManager-BPOo5I9a.js";
import { a as teamsLabel, w as withPending, r as rulesForTravel, b as travelNotice } from "./hostRules-GaeygB4G.js";
import { C as CreateCapsule } from "./capsuleBuilder-B2Pnx_LJ.js";
import { W as WHEEL_CATEGORIES, a as WHEEL_CATEGORY_LABELS, w as wheelCategoryOf, C as CategoryPicks, b as byCategory, c as categoryKeyPick, d as categoryOrder } from "./wheelCategories-3LbaWVGd.js";
import { l as opticFor, k as opticChoices, s as setRosterOptics, e as eyepieceOf, O as OPTIC_IN, m as OPTIC_OUT, b as opticFrame, n as ownOpticsChanged } from "./optics-CyD4RkKU.js";
import { f as fittedWeapon, b as attachmentMods, k as bracedMods, d as attachmentChoices, g as attachmentKey, h as attachmentRoom, e as ATTACHMENT_SLOT_NAMES } from "./attachments-CZjijV6L.js";
import { n as newGunState, x as akimboOf, v as pairReloadTurn, _ as counterFrom, f as counterRecoil, m as akimboRaise, X as RELOAD_KINDS, t as akimboLoader, q as beginReload, u as stepReload, g as gunplayOf, Y as akimboMove, a as gunplayWith, j as stepAds, l as autoReloadDue, d as recoilIdle, r as recoilShot, S as SHOT_TRIGGER, y as akimboCone, b as spreadOf, s as shotCone, z as noScopeSpread, A as akimboKick, $ as isTracer, c as bulletPhysics, D as shotSpreadDir, a0 as traceBullet, k as roundsReady, E as shotRoll } from "./gunplay-CPIZUfN3.js";
import { S as STANDARD_COMBAT, f as feedMagazine, c as combatRulesOf } from "./combatRules-HCrTSLE7.js";
import { a as firingOf, f as fireModeCount, n as nextFireMode, c as clampFireMode } from "./fireModes-DBwCtvWe.js";
import { i as noPowers, k as rapidSteps, l as rapidFireRate, D as powerMove, t as tickPowers, q as fillMagazine, F as powersFromWire, m as RAPID_RELOAD, z as heightAboveGround, C as CHUTE_GLIDER, A as CHUTE } from "./insignia-BOFS4EHd.js";
import { S as SPEED_BOOST, g as getItem, i as STREAK_REWARDS, l as DISC_POWER_LABELS, j as DISC_POWERS } from "./items-DoGm0VSS.js";
import { o as oneHanded, m as mapZiplines, g as grabZipline } from "./zipline-hU4lIiLJ.js";
import { attachmentModsFor } from "./attachments-Cr_EMcB1.js";
import { o as ownerAudio } from "./owner-audio-BaYGYewW.js";
import { o as ambienceFor, p as indoorAmbienceFor, n as glassAt, q as wallSectionAt, t as propBreakLook, v as ScenarioBodies, x as isPhysicalBarrel, D as DESTRUCTIBLE_SPECS, y as yawRot, l as cachedWallSections, e as environmentShapes } from "./scenarioDefs-BL5O8eiv.js";
import { ao as borderStyles, ap as borderShockLines, aq as fenceRun, v as ELECTRIC_FENCE, ar as shockLineNearest, g as getProp, f as fitBounds, b as buildMapGeometry, ak as mapTerrainMesh, as as OBJECTIVE_STATES } from "./settle-B_hyxwet.js";
import { S as SCOPE_FEEL } from "./optics.generated-CP5pKkmC.js";
import { r as resolveSurface } from "./mapMeshes-DJkCpyow.js";
import { a as setSpawnWeapons, f as setWeaponsInPlay, b as setPickupPool, g as setThrowables } from "./weaponSets-8FqcOgO6.js";
import "./rapier-BmnBVapV.js";
import "./kitProps-Dq_L4wNd.js";
import "./thinInstanceMesh.pure-Cp7mEkCK.js";
import "./envMaterials-DMaqgif1.js";
import "./materialPluginBase-fvN_d4CM.js";
import "./babylonFileParser.function-CbkFZ5Hm.js";
import "./vendor-BdnktCrm.js";
import "./groundBuilder-Dx20EJnR.js";
import "./weaponFinish-C2z_swTU.js";
import "./dynamicTexture.pure-ZsgNwIKl.js";
import "./mountVisuals-HYAaXjwz.js";
import "./cylinderBuilder-BaS2IXRK.js";
import "./environmentVisuals-DJLaUDko.js";
import "./torusBuilder-BYhb6Qri.js";
import "./shaderMaterial-CD3gKqrR.js";
import "./shaderMaterial.pure-Zwg4b1cD.js";
import "./sphereBuilder.pure-BOU5xGRI.js";
import "./weaponScale-CgVsQ0oJ.js";
import "./shieldArm3p-lhYIT0Bo.js";
import "./opticHousing-BYjcGp6r.js";
import "./hitboxOverlay-LR3rX-wo.js";
import "./lookHitbox-BQYxIHXg.js";
import "./blood-w07xAWqe.js";
import "./geometryBufferRenderer.pure-BfF6h-hm.js";
import "./multiRenderTarget.pure-DN5Ok81z.js";
import "./bakedVertexAnimation-BOPBLkFc.js";
import "./morphTargetsVertex-CUn9wSC-.js";
import "./clipPlaneVertex-CYNw6lH9.js";
import "./instancesDeclaration-__PogOtk.js";
import "./pointCloudVertex-DlGqIDZV.js";
import "./bonesVertex-Dv5DmO4Z.js";
import "./instancesVertex-C5Q69_QD.js";
import "./morphTargetsVertex-CKt3DVg5.js";
import "./instancesDeclaration-Bd5yK5qR.js";
import "./mapPlan-B1464bpC.js";
import "./pickupRoll-nXTMZGPL.js";
import "./setPieceLibrary-DWJgJVq-.js";
function predictThrow(spec, feet, yaw, pitch, lift, raycast, maxSeconds = 4) {
  const eye = { x: feet.x, y: feet.y + PLAYER.eyeHeight, z: feet.z };
  const aim = normalize(add(viewDirection(yaw, pitch), { x: 0, y: lift, z: 0 }));
  let pos = add(eye, scale(aim, 0.5));
  let vel = scale(aim, spec.speed);
  let ticksLeft = Math.round(Math.min(spec.fuseSeconds, maxSeconds) / TICK_DT);
  let bounceCount = 0;
  const points = [pos];
  const bounces = [];
  while (ticksLeft-- > 0) {
    if (spec.drag) vel = scale(vel, Math.max(0, 1 - spec.drag * TICK_DT));
    vel = { x: vel.x, y: vel.y - spec.gravity * TICK_DT, z: vel.z };
    const delta = scale(vel, TICK_DT);
    const len = hypot(delta.x, delta.y, delta.z);
    const dir = scale(delta, 1 / (len || 1));
    const wall = len > 0 ? raycast(pos, dir, len) : null;
    if (wall) {
      const at = add(pos, scale(dir, Math.max(0, wall.dist - 0.05)));
      points.push(at);
      if (spec.sticky) return { points, bounces, end: add(at, scale(wall.normal, 0.06)), ending: "stick" };
      if (spec.mine) return { points, bounces, end: add(at, scale(wall.normal, 0.06)), ending: "mine" };
      if (spec.bounce === void 0) return { points, bounces, end: at, ending: "burst" };
      const n = wall.normal;
      const vn = vel.x * n.x + vel.y * n.y + vel.z * n.z;
      vel = scale({ x: vel.x - 2 * vn * n.x, y: vel.y - 2 * vn * n.y, z: vel.z - 2 * vn * n.z }, spec.bounce);
      pos = add(at, scale(n, 0.05));
      bounces.push(pos);
      bounceCount++;
      if (spec.maxBounces !== void 0 && bounceCount > spec.maxBounces) return { points, bounces, end: pos, ending: "burst" };
      continue;
    }
    pos = add(pos, delta);
    points.push(pos);
  }
  return { points, bounces, end: pos, ending: "burst" };
}
const VOTE_SECONDS = 12;
const VOTE_RESULT_SECONDS = 3;
const VOTE_OPTIONS = 3;
function pickVoteOptions(o) {
  const count = Math.max(2, Math.min(o.count ?? VOTE_OPTIONS, 4));
  const random = o.random ?? Math.random;
  const fits = (c) => c.max >= Math.max(1, o.people);
  const out = [];
  const add2 = (c) => {
    if (out.length < count && !out.some((x) => x.map === c.map)) out.push({ map: c.map, name: c.name, mode: c.mode });
  };
  const fresh = (c) => fits(c) && c.map !== o.current;
  for (const c of o.rotation) if (fresh(c)) add2(c);
  const rest = o.suite.filter(fresh);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  for (const c of rest) add2(c);
  if (out.length < 2) {
    for (const c of [...o.rotation, ...o.suite]) if (fits(c) && c.map === o.current) add2(c);
  }
  return out.length >= 2 ? out : [];
}
function tallyVotes(votes, options, host = null) {
  const counts = Array.from({ length: options }, () => 0);
  for (const i of votes.values()) if (i >= 0 && i < options) counts[i]++;
  const most = Math.max(0, ...counts);
  if (most === 0) return { winner: 0, counts, by: "none" };
  const tied = counts.flatMap((n, i) => n === most ? [i] : []);
  if (tied.length === 1) return { winner: tied[0], counts, by: "votes" };
  const mine = host === null ? void 0 : votes.get(host);
  if (mine !== void 0 && tied.includes(mine)) return { winner: mine, counts, by: "host" };
  return { winner: tied[0], counts, by: "order" };
}
class MapVote {
  constructor(options, closeAt, host = null) {
    this.options = options;
    this.closeAt = closeAt;
    this.host = host;
    this.planned = closeAt;
  }
  options;
  closeAt;
  host;
  votes = /* @__PURE__ */ new Map();
  result = null;
  /** When it closes as planned (a held scoreboard may keep it open longer, never shorter). */
  planned;
  /**
   * Host handoff (net/handoff.ts CheckpointVote): the vote the old host had open, carried on by its successor:
   * the same ballot and votes (by their new slots), closing at `closeAt`, or already won (`won`: the old host's
   * result, which its own vote may have decided, so it isn't tallied again).
   */
  static resumed(options, closeAt, host, votes, won) {
    const v = new MapVote(options, closeAt, host);
    for (const [slot, i] of votes) if (Number.isInteger(i) && i >= 0 && i < options.length) v.votes.set(slot, i);
    if (won && won.w >= 0 && won.w < options.length) {
      const counts = tallyVotes(v.votes, options.length).counts;
      v.result = { winner: won.w, counts, by: won.by ?? "votes" };
    }
    return v;
  }
  /** Every vote cast so far: [slot, option index] (a handoff checkpoint carries them). */
  ballots() {
    return [...this.votes];
  }
  /** The ticks a vote takes, open to travel. */
  static ticks() {
    return (VOTE_SECONDS + VOTE_RESULT_SECONDS) * TICK_RATE;
  }
  get closed() {
    return this.result !== null;
  }
  /** The winning option once closed. */
  get winner() {
    return this.result ? this.options[this.result.winner] ?? null : null;
  }
  /** `slot` votes for option `i` (a later vote replaces an earlier one). False when closed or out of range. */
  cast(slot, i) {
    if (this.result || !Number.isInteger(i) || i < 0 || i >= this.options.length) return false;
    if (this.votes.get(slot) === i) return false;
    this.votes.set(slot, i);
    return true;
  }
  /** Someone left: their vote goes with them. */
  forget(slot) {
    return !this.result && this.votes.delete(slot);
  }
  /** What `slot` voted for (undefined: nothing yet). */
  voteOf(slot) {
    return this.votes.get(slot);
  }
  /**
   * Close the vote at `tick` if it's time; true the tick it closes. `holdUntil`: the match's intermission end (a
   * host or a test held the scoreboard longer): the vote stays open until the winner's moment before it.
   */
  tick(tick, holdUntil = null) {
    if (holdUntil !== null) this.closeAt = Math.max(this.planned, holdUntil - (VOTE_RESULT_SECONDS + 1) * TICK_RATE);
    if (this.result || tick < this.closeAt) return false;
    this.result = tallyVotes(this.votes, this.options.length, this.host);
    return true;
  }
  /** The vote as everyone's screen shows it. */
  state(tick) {
    const counts = this.result?.counts ?? tallyVotes(this.votes, this.options.length).counts;
    return {
      o: this.options.map((x) => ({ ...x })),
      n: counts,
      left: this.result ? 0 : Math.max(0, Math.ceil((this.closeAt - tick) / TICK_RATE)),
      ...this.result ? { w: this.result.winner, by: this.result.by } : {}
    };
  }
}
function parseVoteState(v) {
  if (!v || typeof v !== "object") return null;
  const o = v;
  if (!Array.isArray(o.o) || o.o.length < 2 || o.o.length > 4 || !Array.isArray(o.n) || o.n.length !== o.o.length) return null;
  const opts = [];
  for (const x of o.o) {
    const e = x;
    if (!e || typeof e.map !== "string" || typeof e.name !== "string" || typeof e.mode !== "string") return null;
    opts.push({ map: e.map.slice(0, 80), name: e.name.slice(0, 80), mode: e.mode });
  }
  const n = o.n.map((x) => typeof x === "number" && Number.isFinite(x) ? Math.max(0, Math.floor(x)) : 0);
  const w = typeof o.w === "number" && Number.isInteger(o.w) && o.w >= 0 && o.w < opts.length ? o.w : void 0;
  const by = o.by === "votes" || o.by === "host" || o.by === "order" || o.by === "none" ? o.by : void 0;
  return { o: opts, n, left: typeof o.left === "number" && Number.isFinite(o.left) ? Math.max(0, Math.min(120, Math.round(o.left))) : 0, ...w !== void 0 ? { w } : {}, ...by ? { by } : {} };
}
const EARLY_QUIT_MINUTES = 2;
const MAX_REPORTED_PLAYERS = 96;
const SNAPSHOT_BINARY_MAGIC = 1314083924;
const SNAPSHOT_BINARY_VERSION = 9;
const SNAPSHOT_BINARY_MAX_BYTES = 4 * 1024 * 1024;
const HEADER_BYTES = 32;
const FLAG_HOLD = 1;
const PHASES = ["waiting", "countdown", "playing", "intermission"];
const SNAPSHOT_HEADER_KEYS = ["t", "ack", "tick", "phase", "timeLeft"];
const SNAPSHOT_ROW_KEYS = [
  ["pr", 5, 6],
  ["np", 11, 12],
  ["mt", 9, 255],
  ["ms", 5, 255],
  ["zn", 6, 7],
  ["cv", 6, 8],
  ["ab", 8, 255],
  ["fs", 10, 255],
  ["ic", 7, 7],
  ["bp", 9, 9]
];
const SNAPSHOT_JSON_KEYS = [
  ["score", "a", true],
  ["ev", "a", false],
  ["pk", "a", true],
  ["pw", "a", true],
  ["dw", "a", true],
  ["me", "o", false],
  ["sc", "o", false],
  ["md", "o", false],
  ["hold", "a", true],
  ["ld", "a", true],
  ["rl", "a", false]
];
const ROW_ABSENT = 65535;
const JSON_OTHER = 255;
const JSON_ID = new Map(SNAPSHOT_JSON_KEYS.map(([k], i) => [k, i]));
const ROW_ID = new Map(SNAPSHOT_ROW_KEYS.map(([k], i) => [k, i]));
const KNOWN = /* @__PURE__ */ new Set([...SNAPSHOT_HEADER_KEYS, "players", ...ROW_ID.keys(), ...JSON_ID.keys()]);
const POOLED_ROWS = /* @__PURE__ */ new Set(["pr", "np"]);
const PLAYER_FIXED_BYTES = 60;
const BIT_GROUNDED = 1;
const BIT_ALIVE = 2;
const BIT_EMOTE = 4;
const BIT_SPRINT = 8;
const BIT_DROP = 16;
const BIT_ZOOM = 32;
const BIT_PAIR = 64;
const BIT_SLIDE = 128;
const HAS_VX = 1;
const HAS_VZ = 2;
const HAS_FX = 4;
const HAS_ST = 8;
const HAS_SN = 16;
const HAS_CL = 32;
const HAS_CH = 64;
const HAS_ZL = 128;
const HAS_LN = 256;
const HAS_DG = 512;
const HAS_OH = 1024;
const HAS_SB = 2048;
const HAS_SW = 4096;
const isInt = (v, lo, hi) => typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi;
const isNum = (v) => typeof v === "number";
class Unfit extends Error {
}
class SnapshotBinaryEncoder {
  /** Why encoding stopped (a snapshot this format can't carry exactly): `encode` answers null from then on. */
  failed = null;
  pool = [];
  capacity = 16 * 1024;
  buf;
  dv;
  u8;
  at = 0;
  text = new TextEncoder();
  strings = /* @__PURE__ */ new Map();
  /** A buffer the reader has finished with (it must hold no view of it): written again by a later `encode`. */
  recycle(buf) {
    if (buf.byteLength >= this.capacity && buf.byteLength <= SNAPSHOT_BINARY_MAX_BYTES && this.pool.length < 8) this.pool.push(buf);
  }
  encode(msg) {
    if (this.failed !== null) return null;
    this.use(this.pool.pop() ?? new ArrayBuffer(this.capacity));
    try {
      this.write(msg);
      return this.buf;
    } catch (e) {
      this.failed = e instanceof Error ? e.message : String(e);
      return null;
    }
  }
  use(buf) {
    this.buf = buf;
    this.dv = new DataView(buf);
    this.u8 = new Uint8Array(buf);
    this.at = 0;
  }
  /** Room for `n` more bytes (a longer buffer, with what is written so far, when there isn't). */
  need(n) {
    const want = this.at + n;
    if (want <= this.buf.byteLength) return;
    if (want > SNAPSHOT_BINARY_MAX_BYTES) throw new Unfit("the snapshot is longer than a binary message may be");
    let size = this.buf.byteLength * 2;
    while (size < want) size *= 2;
    size = Math.min(size, SNAPSHOT_BINARY_MAX_BYTES);
    const old = this.u8;
    const at = this.at;
    this.use(new ArrayBuffer(size));
    this.u8.set(old.subarray(0, at));
    this.at = at;
    this.capacity = size;
    this.pool.length = 0;
  }
  write(msg) {
    if (msg.t !== "snapshot" || !isInt(msg.tick, 0, 4294967295) || !isInt(msg.ack, 0, 4294967295) || !isNum(msg.timeLeft)) throw new Unfit("header values out of range");
    const phase = PHASES.indexOf(msg.phase);
    if (phase < 0) throw new Unfit(`unknown phase ${String(msg.phase)}`);
    if (!Array.isArray(msg.players) || !Array.isArray(msg.pr) || !Array.isArray(msg.np) || !Array.isArray(msg.score) || !Array.isArray(msg.ev) || !Array.isArray(msg.pk)) throw new Unfit("a required list is missing");
    const dv = this.dv;
    dv.setUint32(0, SNAPSHOT_BINARY_MAGIC, true);
    dv.setUint16(4, SNAPSHOT_BINARY_VERSION, true);
    dv.setUint16(6, msg.hold !== void 0 ? FLAG_HOLD : 0, true);
    dv.setUint32(12, msg.tick, true);
    dv.setUint32(16, msg.ack, true);
    dv.setFloat64(20, msg.timeLeft, true);
    dv.setUint32(28, phase, true);
    this.at = HEADER_BYTES;
    this.writePlayers(msg.players);
    const rec = msg;
    for (const [key, min, max] of SNAPSHOT_ROW_KEYS) this.writeRows(key, rec[key], min, max);
    let other = null;
    for (const k in rec) if (!KNOWN.has(k) && rec[k] !== void 0) (other ??= {})[k] = rec[k];
    this.need(1);
    const countAt = this.at++;
    let count = 0;
    for (let id = 0; id < SNAPSHOT_JSON_KEYS.length; id++) {
      const v = rec[SNAPSHOT_JSON_KEYS[id][0]];
      if (v === void 0) continue;
      this.writeJson(id, v);
      count++;
    }
    if (other) {
      this.writeJson(JSON_OTHER, other);
      count++;
    }
    this.u8[countAt] = count;
    this.dv.setUint32(8, this.at, true);
  }
  writePlayers(players) {
    if (players.length > 65535) throw new Unfit("too many players");
    const strings = this.strings;
    strings.clear();
    for (const p of players) if (p.st !== void 0 && !strings.has(p.st)) strings.set(p.st, strings.size);
    if (strings.size > 65535) throw new Unfit("too many strings");
    this.need(2);
    this.dv.setUint16(this.at, strings.size, true);
    this.at += 2;
    for (const s of strings.keys()) {
      if (typeof s !== "string") throw new Unfit("a bot state is not a string");
      this.need(1 + s.length * 3);
      const n = this.text.encodeInto(s, this.u8.subarray(this.at + 1)).written;
      if (n > 255) throw new Unfit("a bot state is too long");
      this.u8[this.at] = n;
      this.at += 1 + n;
    }
    this.need(2 + players.length * (PLAYER_FIXED_BYTES + 55));
    const dv = this.dv;
    let at = this.at;
    dv.setUint16(at, players.length, true);
    at += 2;
    for (const p of players) {
      let fields = 11;
      const pos = p.p;
      if (!isInt(p.s, 0, 255) || !Array.isArray(pos) || pos.length !== 3 || !isNum(pos[0]) || !isNum(pos[1]) || !isNum(pos[2]) || !isNum(p.vy) || !isNum(p.yaw) || !isNum(p.pitch)) throw new Unfit("a player entry is out of range");
      if (p.g !== 0 && p.g !== 1 || p.alive !== 0 && p.alive !== 1 || !isInt(p.hp, -32768, 32767) || !isInt(p.ar, -32768, 32767) || !isInt(p.w, 0, 65535) || !isInt(p.pu, 0, 255)) throw new Unfit("a player entry is out of range");
      let bits = (p.g ? BIT_GROUNDED : 0) | (p.alive ? BIT_ALIVE : 0);
      if (p.em !== void 0) {
        if (p.em !== 1) throw new Unfit("em out of range");
        bits |= BIT_EMOTE;
        fields++;
      }
      if (p.sr !== void 0) {
        if (p.sr !== 1) throw new Unfit("sr out of range");
        bits |= BIT_SPRINT;
        fields++;
      }
      if (p.dr !== void 0) {
        if (p.dr !== 1) throw new Unfit("dr out of range");
        bits |= BIT_DROP;
        fields++;
      }
      if (p.zm !== void 0) {
        if (p.zm !== 1) throw new Unfit("zm out of range");
        bits |= BIT_ZOOM;
        fields++;
      }
      if (p.dw !== void 0) {
        if (p.dw !== 1) throw new Unfit("dw out of range");
        bits |= BIT_PAIR;
        fields++;
      }
      if (p.sd !== void 0) {
        if (p.sd !== 1) throw new Unfit("sd out of range");
        bits |= BIT_SLIDE;
        fields++;
      }
      const maskAt = at + 2;
      dv.setUint8(at, p.s);
      dv.setUint8(at + 1, bits);
      dv.setFloat64(at + 4, pos[0], true);
      dv.setFloat64(at + 12, pos[1], true);
      dv.setFloat64(at + 20, pos[2], true);
      dv.setFloat64(at + 28, p.vy, true);
      dv.setFloat64(at + 36, p.yaw, true);
      dv.setFloat64(at + 44, p.pitch, true);
      dv.setInt16(at + 52, p.hp, true);
      dv.setInt16(at + 54, p.ar, true);
      dv.setUint16(at + 56, p.w, true);
      dv.setUint8(at + 58, p.pu);
      dv.setUint8(at + 59, 0);
      at += PLAYER_FIXED_BYTES;
      let mask = 0;
      if (p.vx !== void 0) {
        if (!isNum(p.vx)) throw new Unfit("vx out of range");
        mask |= HAS_VX;
        dv.setFloat64(at, p.vx, true);
        at += 8;
      }
      if (p.vz !== void 0) {
        if (!isNum(p.vz)) throw new Unfit("vz out of range");
        mask |= HAS_VZ;
        dv.setFloat64(at, p.vz, true);
        at += 8;
      }
      if (p.fx !== void 0) {
        if (!isInt(p.fx, 0, 4294967295)) throw new Unfit("fx out of range");
        mask |= HAS_FX;
        dv.setUint32(at, p.fx, true);
        at += 4;
      }
      if (p.st !== void 0) {
        mask |= HAS_ST;
        dv.setUint16(at, strings.get(p.st), true);
        at += 2;
      }
      if (p.sn !== void 0) {
        if (p.sn !== 1 && p.sn !== 2) throw new Unfit("sn out of range");
        mask |= HAS_SN;
        dv.setUint8(at++, p.sn);
      }
      if (p.cl !== void 0) {
        if (!isInt(p.cl, 0, 255)) throw new Unfit("cl out of range");
        mask |= HAS_CL;
        dv.setUint8(at++, p.cl);
      }
      if (p.ch !== void 0) {
        if (p.ch !== 1 && p.ch !== 2) throw new Unfit("ch out of range");
        mask |= HAS_CH;
        dv.setUint8(at++, p.ch);
      }
      if (p.zl !== void 0) {
        const zl = p.zl;
        if (!Array.isArray(zl) || zl.length !== 3 || !isNum(zl[0]) || !isNum(zl[1]) || !isNum(zl[2])) throw new Unfit("zl out of range");
        mask |= HAS_ZL;
        dv.setFloat64(at, zl[0], true);
        dv.setFloat64(at + 8, zl[1], true);
        dv.setFloat64(at + 16, zl[2], true);
        at += 24;
      }
      if (p.ln !== void 0) {
        if (!isInt(p.ln, -127, 127)) throw new Unfit("ln out of range");
        mask |= HAS_LN;
        dv.setInt8(at++, p.ln);
      }
      if (p.dg !== void 0) {
        const dg = p.dg;
        if (!Array.isArray(dg) || dg.length !== 2 || !isInt(dg[0], 1, 2) || !isInt(dg[1], 0, 255)) throw new Unfit("dg out of range");
        mask |= HAS_DG;
        dv.setUint8(at++, dg[0]);
        dv.setUint8(at++, dg[1]);
      }
      if (p.oh !== void 0) {
        if (!isInt(p.oh, 0, 65535)) throw new Unfit("oh out of range");
        mask |= HAS_OH;
        dv.setUint16(at, p.oh, true);
        at += 2;
      }
      if (p.sb !== void 0) {
        if (p.sb !== 1) throw new Unfit("sb out of range");
        mask |= HAS_SB;
      }
      if (p.sw !== void 0) {
        if (!isInt(p.sw, 0, 99)) throw new Unfit("sw out of range");
        mask |= HAS_SW;
        dv.setUint8(at++, p.sw);
      }
      dv.setUint16(maskAt, mask, true);
      for (let m = mask; m; m &= m - 1) fields++;
      let have = 0;
      for (const k in p) if (p[k] !== void 0) have++;
      if (have !== fields) throw new Unfit("a player entry has a field the binary format does not know");
    }
    this.at = at;
  }
  writeRows(key, rows, min, max) {
    this.need(2);
    if (rows === void 0) {
      this.dv.setUint16(this.at, ROW_ABSENT, true);
      this.at += 2;
      return;
    }
    if (!Array.isArray(rows) || rows.length >= ROW_ABSENT) throw new Unfit(`${key} is not a list of rows`);
    this.dv.setUint16(this.at, rows.length, true);
    this.at += 2;
    for (const row of rows) {
      if (!Array.isArray(row) || row.length < min || row.length > max) throw new Unfit(`a row of ${key} has a length the binary format does not know`);
      const n = row.length;
      this.need(1 + n * 8);
      const dv = this.dv;
      let at = this.at;
      dv.setUint8(at++, n);
      for (let i = 0; i < n; i++) {
        const v = row[i];
        if (typeof v !== "number") throw new Unfit(`a row of ${key} holds something that is not a number`);
        dv.setFloat64(at, v, true);
        at += 8;
      }
      this.at = at;
    }
  }
  writeJson(id, value) {
    const json = JSON.stringify(value);
    this.need(5 + json.length * 3);
    const n = this.text.encodeInto(json, this.u8.subarray(this.at + 5)).written;
    this.u8[this.at] = id;
    this.dv.setUint32(this.at + 1, n, true);
    this.at += 5 + n;
  }
}
const newShell = () => ({ players: [], made: [], rows: /* @__PURE__ */ new Map() });
const blankPlayer = () => ({ s: 0, p: [0.5, 0.5, 0.5], vy: 0.5, g: 0, yaw: 0.5, pitch: 0.5, hp: 0, ar: 0, alive: 0, w: 0, pu: 0, vx: void 0, vz: void 0, fx: void 0, st: void 0, sn: void 0, em: void 0, sr: void 0, cl: void 0, ch: void 0, dr: void 0, zl: void 0, zm: void 0, dw: void 0, sd: void 0, ln: void 0, dg: void 0, oh: void 0, sb: void 0, sw: void 0 });
class SnapshotBinaryDecoder {
  /** Why the last `decode` gave null. */
  error = null;
  ring = [];
  ringSize;
  slot = 0;
  dirty = false;
  dv;
  u8;
  at = 0;
  end = 0;
  text = new TextDecoder("utf-8", { fatal: true });
  strings = [];
  interned = /* @__PURE__ */ new Map();
  internedCount = 0;
  /** Rows that mostly stand still, as last read: an unchanged row (or list) is handed out again. */
  keptRows = /* @__PURE__ */ new Map();
  /** Kept JSON fields: the text's bytes last read and its value. */
  keptJson = /* @__PURE__ */ new Map();
  scratch = new Float64Array(255);
  constructor(opts = {}) {
    this.ringSize = Math.max(0, Math.floor(opts.ring ?? 0));
  }
  /**
   * The snapshot last decoded was handed on to something that may keep it: the next `decode` fills the next
   * objects of the ring. Without it the next one overwrites the same objects (a snapshot merged into a newer
   * one before anyone saw it costs nothing).
   */
  commit() {
    if (!this.dirty) return;
    this.dirty = false;
    if (this.ringSize) this.slot = (this.slot + 1) % this.ringSize;
  }
  decode(data) {
    try {
      this.error = null;
      return this.read(data);
    } catch (e) {
      this.error = e instanceof Error ? e.message : String(e);
      return null;
    }
  }
  bad(why) {
    throw new Unfit(why);
  }
  take(n) {
    const at = this.at;
    if (n < 0 || at + n > this.end) this.bad("truncated");
    this.at = at + n;
    return at;
  }
  read(data) {
    const u8 = data instanceof Uint8Array ? data : new Uint8Array(data);
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    if (u8.byteLength < HEADER_BYTES) this.bad("truncated header");
    if (dv.getUint32(0, true) !== SNAPSHOT_BINARY_MAGIC) this.bad("not a binary snapshot");
    const version = dv.getUint16(4, true);
    if (version !== SNAPSHOT_BINARY_VERSION) this.bad(`binary snapshot version ${version} (this reads ${SNAPSHOT_BINARY_VERSION})`);
    const flags = dv.getUint16(6, true);
    const length = dv.getUint32(8, true);
    if (length < HEADER_BYTES || length > u8.byteLength || length > SNAPSHOT_BINARY_MAX_BYTES) this.bad("bad length");
    const phase = PHASES[dv.getUint32(28, true)];
    if (phase === void 0) this.bad("bad phase");
    this.dv = dv;
    this.u8 = u8;
    this.at = HEADER_BYTES;
    this.end = length;
    const pooled = this.ringSize > 0 && !(flags & FLAG_HOLD);
    const shell = pooled ? this.ring[this.slot] ??= newShell() : newShell();
    const players = this.readPlayers(shell);
    const msg = { t: "snapshot", ack: dv.getUint32(16, true), tick: dv.getUint32(12, true), phase, timeLeft: dv.getFloat64(20, true), players, score: [], ev: [], pr: [], pk: [], np: [] };
    const rec = msg;
    for (const [key, min, max] of SNAPSHOT_ROW_KEYS) {
      const rows = this.readRows(key, min, max, shell);
      if (rows) rec[key] = rows;
      else if (key === "pr" || key === "np") this.bad(`${key} is missing`);
    }
    const count = this.u8[this.take(1)];
    let seen2 = 0;
    let last = -1;
    for (let i = 0; i < count; i++) {
      const head = this.take(5);
      const id = this.u8[head];
      const n = dv.getUint32(head + 1, true);
      const from = this.take(n);
      if (id === JSON_OTHER) {
        if (i !== count - 1) this.bad("fields out of order");
        const other = this.parse(from, n);
        if (typeof other !== "object" || other === null || Array.isArray(other)) this.bad("bad extra fields");
        for (const k of Object.keys(other)) if (!KNOWN.has(k) && k !== "__proto__") rec[k] = other[k];
        continue;
      }
      const spec = SNAPSHOT_JSON_KEYS[id];
      if (!spec || id <= last) this.bad("fields out of order");
      last = id;
      const value = spec[2] ? this.kept(id, from, n) : this.parse(from, n);
      if (typeof value !== "object" || value === null || Array.isArray(value) !== (spec[1] === "a")) this.bad(`bad ${spec[0]}`);
      rec[spec[0]] = value;
      if (id < 3) seen2 |= 1 << id;
    }
    if (seen2 !== 7) this.bad("a required list is missing");
    if (this.at !== length) this.bad("bytes left over");
    if ((flags & FLAG_HOLD) !== 0 !== (msg.hold !== void 0)) this.bad("bad flags");
    if (pooled) this.dirty = true;
    return msg;
  }
  readPlayers(shell) {
    const dv = this.dv;
    const u8 = this.u8;
    const nStrings = dv.getUint16(this.take(2), true);
    if (nStrings > this.end - this.at) this.bad("truncated");
    const strings = this.strings;
    for (let i = 0; i < nStrings; i++) {
      const n = u8[this.take(1)];
      strings[i] = this.intern(this.take(n), n);
    }
    strings.length = nStrings;
    const count = dv.getUint16(this.take(2), true);
    if (count * PLAYER_FIXED_BYTES > this.end - this.at) this.bad("truncated");
    const out = shell.players;
    const made = shell.made;
    out.length = count;
    for (let i = 0; i < count; i++) {
      let at = this.take(PLAYER_FIXED_BYTES);
      const p = made[i] ??= blankPlayer();
      const bits = u8[at + 1];
      const mask = dv.getUint16(at + 2, true);
      if (bits & -256 || mask & -8192) this.bad("unknown player fields");
      p.s = u8[at];
      p.g = bits & BIT_GROUNDED ? 1 : 0;
      p.alive = bits & BIT_ALIVE ? 1 : 0;
      p.em = bits & BIT_EMOTE ? 1 : void 0;
      p.sr = bits & BIT_SPRINT ? 1 : void 0;
      p.dr = bits & BIT_DROP ? 1 : void 0;
      p.zm = bits & BIT_ZOOM ? 1 : void 0;
      p.dw = bits & BIT_PAIR ? 1 : void 0;
      p.sd = bits & BIT_SLIDE ? 1 : void 0;
      const pos = p.p;
      pos[0] = dv.getFloat64(at + 4, true);
      pos[1] = dv.getFloat64(at + 12, true);
      pos[2] = dv.getFloat64(at + 20, true);
      p.vy = dv.getFloat64(at + 28, true);
      p.yaw = dv.getFloat64(at + 36, true);
      p.pitch = dv.getFloat64(at + 44, true);
      p.hp = dv.getInt16(at + 52, true);
      p.ar = dv.getInt16(at + 54, true);
      p.w = dv.getUint16(at + 56, true);
      p.pu = u8[at + 58];
      if (mask & HAS_VX) p.vx = dv.getFloat64(this.take(8), true);
      else p.vx = void 0;
      if (mask & HAS_VZ) p.vz = dv.getFloat64(this.take(8), true);
      else p.vz = void 0;
      if (mask & HAS_FX) p.fx = dv.getUint32(this.take(4), true);
      else p.fx = void 0;
      if (mask & HAS_ST) {
        const st = strings[dv.getUint16(this.take(2), true)];
        if (st === void 0) this.bad("bad string index");
        p.st = st;
      } else p.st = void 0;
      if (mask & HAS_SN) {
        const sn = u8[this.take(1)];
        if (sn !== 1 && sn !== 2) this.bad("bad stance");
        p.sn = sn;
      } else p.sn = void 0;
      if (mask & HAS_CL) p.cl = u8[this.take(1)];
      else p.cl = void 0;
      if (mask & HAS_CH) {
        const ch = u8[this.take(1)];
        if (ch !== 1 && ch !== 2) this.bad("bad canopy");
        p.ch = ch;
      } else p.ch = void 0;
      if (mask & HAS_ZL) {
        at = this.take(24);
        p.zl = [dv.getFloat64(at, true), dv.getFloat64(at + 8, true), dv.getFloat64(at + 16, true)];
      } else p.zl = void 0;
      if (mask & HAS_LN) p.ln = dv.getInt8(this.take(1));
      else p.ln = void 0;
      if (mask & HAS_DG) {
        at = this.take(2);
        p.dg = [u8[at], u8[at + 1]];
      } else p.dg = void 0;
      if (mask & HAS_OH) p.oh = dv.getUint16(this.take(2), true);
      else p.oh = void 0;
      p.sb = mask & HAS_SB ? 1 : void 0;
      p.sw = mask & HAS_SW ? u8[this.take(1)] : void 0;
      out[i] = p;
    }
    return out;
  }
  readRows(key, min, max, shell) {
    const dv = this.dv;
    const count = dv.getUint16(this.take(2), true);
    if (count === ROW_ABSENT) return null;
    if (count * (1 + min * 8) > this.end - this.at) this.bad("truncated");
    if (POOLED_ROWS.has(key)) {
      let pool = shell.rows.get(key);
      if (!pool) shell.rows.set(key, pool = { out: [], made: [] });
      const out2 = pool.out;
      out2.length = count;
      for (let i = 0; i < count; i++) {
        const n = this.u8[this.take(1)];
        if (n < min || n > max) this.bad(`bad ${key} row`);
        let at = this.take(n * 8);
        const row = pool.made[i] ??= [];
        if (row.length !== n) row.length = n;
        for (let j = 0; j < n; j++, at += 8) row[j] = dv.getFloat64(at, true);
        out2[i] = row;
      }
      return out2;
    }
    const prev = this.keptRows.get(key);
    const scratch = this.scratch;
    let out = prev && prev.length === count ? prev : null;
    let fresh = null;
    for (let i = 0; i < count; i++) {
      const n = this.u8[this.take(1)];
      if (n < min || n > max) this.bad(`bad ${key} row`);
      let at = this.take(n * 8);
      const old = prev?.[i];
      let same2 = old !== void 0 && old.length === n;
      for (let j = 0; j < n; j++, at += 8) {
        const v = dv.getFloat64(at, true);
        scratch[j] = v;
        if (same2 && !Object.is(old[j], v)) same2 = false;
      }
      if (same2 && !fresh) continue;
      if (!fresh) {
        fresh = prev ? prev.slice(0, i) : [];
        out = null;
      }
      if (same2) fresh.push(old);
      else {
        const row = new Array(n);
        for (let j = 0; j < n; j++) row[j] = scratch[j];
        fresh.push(row);
      }
    }
    const rows = fresh ?? out ?? (prev ? prev.slice(0, count) : []);
    this.keptRows.set(key, rows);
    return rows;
  }
  /** A short string of the table (a bot state), the same string object for the same bytes. */
  intern(from, n) {
    const u8 = this.u8;
    let h = 2166136261;
    for (let i = 0; i < n; i++) h = Math.imul(h ^ u8[from + i], 16777619);
    const list = this.interned.get(h);
    if (list) {
      for (const e of list) {
        if (e.bytes.length !== n) continue;
        let i = 0;
        while (i < n && e.bytes[i] === u8[from + i]) i++;
        if (i === n) return e.s;
      }
    }
    const s = this.text.decode(u8.subarray(from, from + n));
    if (this.internedCount < 1024) {
      this.internedCount++;
      const e = { bytes: u8.slice(from, from + n), s };
      if (list) list.push(e);
      else this.interned.set(h, [e]);
    }
    return s;
  }
  parse(from, n) {
    const u8 = this.u8;
    if (n === 2 && u8[from] === 91 && u8[from + 1] === 93) return [];
    if (n === 2 && u8[from] === 123 && u8[from + 1] === 125) return {};
    return JSON.parse(this.text.decode(u8.subarray(from, from + n)));
  }
  /** A kept JSON field: the value read last time when its text is the same, byte for byte. */
  kept(id, from, n) {
    const u8 = this.u8;
    const had = this.keptJson.get(id);
    if (had && had.bytes.length === n) {
      const b = had.bytes;
      let i = 0;
      while (i < n && b[i] === u8[from + i]) i++;
      if (i === n) return had.value;
    }
    const value = this.parse(from, n);
    this.keptJson.set(id, { bytes: u8.slice(from, from + n), value });
    return value;
  }
}
function endedReaders() {
  return {
    phase: () => "ended",
    spec: () => ({ spectator: false, can: false, out: true, killCam: null, killCamEnd: null, following: -1, free: false }),
    rules: () => null,
    timeLeft: () => 0,
    host: () => null
  };
}
const meshes = /* @__PURE__ */ new Map();
const listeners = /* @__PURE__ */ new Set();
function offerPropMesh(file, mesh) {
  if (meshes.has(file) || !/^(props|kit)\//.test(file)) return;
  meshes.set(file, mesh);
  for (const l of listeners) l(file, mesh);
}
function watchPropMeshes(each) {
  for (const [f, m] of meshes) each(f, m);
  listeners.add(each);
  return () => void listeners.delete(each);
}
function attachPropShots(physics, map) {
  const wanted = new Set(propShotFiles(map));
  const shapes = new PropShotShapes();
  for (const f of wanted) {
    const m = meshes.get(f);
    if (m) shapes.add(f, m);
  }
  physics.usePropShots(shapes, map);
  const listen = (file, mesh) => {
    if (!wanted.has(file) || shapes.get(file)) return;
    shapes.add(file, mesh);
    physics.refreshPropShots();
  };
  listeners.add(listen);
  return () => {
    listeners.delete(listen);
    physics.clearPropShots();
    shapes.free();
  };
}
function tapPropModels(models) {
  const load = models.load.bind(models);
  const seen2 = /* @__PURE__ */ new Set();
  models.load = (path, soon = false) => {
    const p = load(path, soon);
    if (!seen2.has(path) && /^(props|kit)\//.test(path)) {
      seen2.add(path);
      p.then((c) => offerPropModel(path, c), () => seen2.delete(path));
    }
    return p;
  };
}
function offerPropModel(path, container) {
  if (!/^(props|kit)\//.test(path)) return;
  const positions = [];
  const indices = [];
  try {
    for (const m of container.meshes) {
      if (!(m instanceof Mesh) || !m.getTotalVertices() || !m.getIndices()) continue;
      m.computeWorldMatrix(true);
      const d = VertexData.ExtractFromMesh(m, true, true);
      d.transform(m.getWorldMatrix());
      if (!d.positions || !d.indices) continue;
      const first = positions.length / 3;
      for (const p of d.positions) positions.push(p);
      for (const i of d.indices) indices.push(first + i);
    }
  } catch {
    return;
  }
  if (indices.length >= 3) offerPropMesh(path, { positions: new Float32Array(positions), indices: new Uint32Array(indices) });
}
function targetLabel(name, wearing, roulette) {
  return roulette && wearing && wearing.toLowerCase() !== name.toLowerCase() ? `${name} · ${wearing}` : name;
}
const ZONES = ["Body", "Head", "Legs"];
function targetReadout(ev, healthScale = 1) {
  const dmg = Math.max(0, Math.round(ev.n));
  const hits = dmg > 0 ? Math.ceil(PLAYER.maxHealth * healthScale / dmg) : 0;
  const parts = [ev.d > 0 ? `${ZONES[ev.z] ?? "Body"} · ${ev.d} m` : "Blast"];
  if (ev.p && ev.p > 1) parts.push(`${ev.p} pellets`);
  parts.push(String(dmg));
  if (hits > 0) parts.push(hits === 1 ? "1 hit to down" : `${hits} hits to down`);
  return parts.join(" · ");
}
class VotePad {
  cursor = 0;
  prev = [];
  stick = 0;
  poll(pad, cards) {
    const down = pad ? pad.buttons.map((b) => b.pressed || b.value > 0.4) : [];
    const was = this.prev;
    this.prev = down;
    if (!pad || cards < 1) return { moved: false, cast: null };
    const x = pad.axes[0] ?? 0;
    const dir = x < -0.6 ? -1 : x > 0.6 ? 1 : 0;
    let step = dir !== this.stick ? dir : 0;
    this.stick = dir;
    if (down[15] && !was[15]) step += 1;
    if (down[14] && !was[14]) step -= 1;
    const before = this.cursor;
    this.cursor = Math.max(0, Math.min(cards - 1, this.cursor + Math.sign(step)));
    const cast = down[0] && !was[0] ? this.cursor : null;
    return { moved: this.cursor !== before, cast };
  }
}
const escapeHtml$7 = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
class MapVoteHud {
  constructor(vote, picture = () => null) {
    this.vote = vote;
    this.picture = picture;
    const host = document.getElementById("hud") ?? document.body;
    this.panel = document.createElement("div");
    this.panel.id = "map-vote";
    this.panel.hidden = true;
    this.panel.setAttribute("role", "group");
    this.panel.setAttribute("aria-label", "Vote for the next map");
    host.append(this.panel);
    window.addEventListener("keydown", this.onKey, { capture: true });
    if (typeof requestAnimationFrame === "function") {
      const loop = () => {
        this.pollPad();
        this.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
    }
    this.panel.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-i]");
      if (b && !b.disabled) this.cast(Number(b.dataset.i));
    });
  }
  vote;
  picture;
  panel;
  state = null;
  /** Your vote, as you cast it (the host's count follows a moment later). */
  mine = null;
  /** The card a controller has lit (A votes it). */
  pad = new VotePad();
  raf = 0;
  drawnMode = inputMode();
  onKey = (e) => {
    if (!this.open || this.state?.w !== void 0 || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const n = /^(?:Digit|Numpad)([1-4])$/.exec(e.code)?.[1];
    if (!n) return;
    const i = Number(n) - 1;
    if (i >= (this.state?.o.length ?? 0)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    this.cast(i);
  };
  get open() {
    return !!this.state && !this.panel.hidden;
  }
  /** The vote as the host sends it (null: over). */
  update(v) {
    const fresh = !!v && (!this.state || this.state.o.map((o) => o.map).join() !== v.o.map((o) => o.map).join());
    if (fresh || !v) this.mine = null;
    this.state = v;
    this.render();
  }
  /** The leading map now (the winner once closed), for the scoreboard's "Next map" line. */
  leader() {
    const s = this.state;
    if (!s) return null;
    const i = s.w ?? s.n.reduce((best, n, k) => n > (s.n[best] ?? 0) ? k : best, 0);
    const o = s.o[i];
    return o ? { map: o.name, mode: o.mode } : null;
  }
  /** A controller while the vote is up (once a frame): left / right and the stick move the highlight, A votes. */
  pollPad() {
    const pad = [...navigator.getGamepads?.() ?? []].find((g) => g?.connected && g.mapping === "standard");
    const mode = inputMode();
    if (mode !== this.drawnMode) {
      this.drawnMode = mode;
      this.render();
    }
    const s = this.state;
    const live = !!s && this.open && s.w === void 0;
    const r = this.pad.poll(live ? pad ?? void 0 : void 0, s?.o.length ?? 0);
    if (r.moved) this.render();
    if (r.cast !== null) this.cast(r.cast);
  }
  cast(i) {
    if (!this.state || this.state.w !== void 0) return;
    this.mine = i;
    this.vote(i);
    this.render();
  }
  /** The ballot drawn for (its maps): the cards are built once and updated in place, so a tap never lands on a card being replaced. */
  built = "";
  render() {
    const s = this.state;
    this.panel.hidden = !s;
    document.getElementById("hud")?.classList.toggle("vote-on", !!s);
    if (!s) {
      this.built = "";
      return void this.panel.replaceChildren();
    }
    const key = s.o.map((o) => `${o.map}:${o.mode}`).join();
    if (key !== this.built) {
      this.built = key;
      const cards = s.o.map((o, i) => {
        const pic = this.picture(o.map);
        return `<button type="button" class="mv-card" data-i="${i}" data-map="${escapeHtml$7(o.map)}"><span class="mv-pic"${pic ? ` style="background-image:url('${encodeURI(pic)}')"` : ""}><kbd>${i + 1}</kbd></span><span class="mv-name">${escapeHtml$7(o.name)}</span><span class="mv-mode">${escapeHtml$7(MODE_LABELS[o.mode] ?? o.mode)}</span><span class="mv-votes"><i></i><b></b><span></span></span></button>`;
      }).join("");
      this.panel.innerHTML = `<div class="mv-head"><h3></h3><span class="mv-left" aria-live="polite"></span></div><div class="mv-cards">${cards}</div><p class="mv-hint"></p>`;
    }
    const done2 = s.w !== void 0;
    const total = s.n.reduce((a, b) => a + b, 0);
    const set = (el2, text) => {
      if (el2 && el2.textContent !== text) el2.textContent = text;
    };
    const h3 = this.panel.querySelector("h3");
    const title = done2 ? `Next map: ${s.o[s.w]?.name ?? ""}` : "Vote for the next map";
    if (h3.dataset.t !== title) {
      h3.dataset.t = title;
      h3.innerHTML = done2 ? `Next map: <b>${escapeHtml$7(s.o[s.w]?.name ?? "")}</b>` : "Vote for the next map";
    }
    set(this.panel.querySelector(".mv-left"), done2 ? `${s.by === "host" ? "Tie: the host decided · " : s.by === "order" ? "Tie · " : s.by === "none" ? "No votes · " : ""}Loading in ${VOTE_RESULT_SECONDS} s` : `${s.left} s`);
    this.panel.querySelectorAll(".mv-card").forEach((b, i) => {
      b.classList.toggle("mine", this.mine === i);
      b.classList.toggle("cursor", inputMode() === "pad" && this.pad.cursor === i && !done2);
      b.classList.toggle("won", done2 && s.w === i);
      b.classList.toggle("lost", done2 && s.w !== i);
      b.disabled = done2;
      b.setAttribute("aria-pressed", String(this.mine === i));
      const n = s.n[i] ?? 0;
      b.querySelector(".mv-votes i").style.width = `${total ? Math.round(n / total * 100) : 0}%`;
      set(b.querySelector(".mv-votes b"), String(n));
      set(b.querySelector(".mv-votes span"), n === 1 ? "vote" : "votes");
    });
    const hint = this.panel.querySelector(".mv-hint");
    hint.hidden = done2;
    set(hint, inputMode() === "pad" ? this.mine === null ? "◀ ▶ choose · A vote" : "Voted: ◀ ▶ choose · A to change it" : this.mine === null ? `Press 1-${s.o.length}, click or tap a map` : "Voted: change it any time until the vote closes");
    this.panel.classList.toggle("closed", done2);
    this.layout();
  }
  /** The scoreboard and the awards make room above the cards (style.css `vote-on`). */
  layout() {
    const hud = document.getElementById("hud");
    if (!hud) return;
    hud.style.setProperty("--vote-h", `${this.panel.offsetHeight + 16}px`);
    const aw = document.getElementById("match-awards");
    hud.style.setProperty("--awards-h", aw && !aw.hidden && aw.offsetHeight ? `${aw.offsetHeight + 8}px` : "0px");
  }
  /** For tests: what the panel shows. */
  debug() {
    const s = this.state;
    return { open: this.open, maps: s?.o.map((o) => o.map) ?? [], votes: s?.n ?? [], left: s?.left ?? 0, mine: this.mine, winner: s && s.w !== void 0 ? s.o[s.w]?.map ?? null : null };
  }
  dispose() {
    if (this.raf && typeof cancelAnimationFrame === "function") cancelAnimationFrame(this.raf);
    window.removeEventListener("keydown", this.onKey, { capture: true });
    document.getElementById("hud")?.classList.remove("vote-on");
    this.panel.remove();
  }
}
const PORTAL_NEAR = 2.5;
const TELEPORT = 3;
const PAD_COOLDOWN_MS = 900;
class GameplayFxWatch {
  constructor(pads, portals, play) {
    this.pads = pads;
    this.portals = portals;
    this.play = play;
  }
  pads;
  portals;
  play;
  seen = /* @__PURE__ */ new Map();
  update(poses, now = performance.now()) {
    for (const p of poses) {
      const s = this.seen.get(p.slot);
      if (!s) {
        this.seen.set(p.slot, { x: p.x, y: p.y, z: p.z, alive: p.alive, grounded: p.grounded, zip: p.zip, pad: -Infinity });
        continue;
      }
      if (p.alive && !s.alive) this.play("spawn", { x: p.x, y: p.y + 0.1, z: p.z });
      else if (p.alive) {
        const jump = Math.hypot(p.x - s.x, p.y - s.y, p.z - s.z);
        if (jump > TELEPORT && this.portals.some((q) => Math.hypot(q.pos.x - s.x, q.pos.z - s.z) < PORTAL_NEAR)) {
          this.play("portal", { x: s.x, y: s.y + 1, z: s.z });
          this.play("portal", { x: p.x, y: p.y + 1, z: p.z });
        }
        if (s.grounded && !p.grounded && p.y >= s.y && now - s.pad > PAD_COOLDOWN_MS) {
          const pad = this.pads.find((q) => Math.hypot(q.pos.x - s.x, q.pos.z - s.z) <= PAD_RADIUS && Math.abs(q.pos.y - s.y) < 0.8);
          if (pad) {
            s.pad = now;
            this.play("pad", { x: pad.pos.x, y: pad.pos.y + 0.1, z: pad.pos.z });
          }
        }
        if (p.zip !== void 0 && s.zip === void 0) this.play("zipline", { x: p.x, y: p.y + 2.1, z: p.z });
      }
      s.x = p.x;
      s.y = p.y;
      s.z = p.z;
      s.alive = p.alive;
      s.grounded = p.grounded;
      s.zip = p.zip;
    }
  }
  forget(slot) {
    this.seen.delete(slot);
  }
}
const COLOUR_VISIONS = ["default", "redgreen", "tritan"];
const KEY$2 = "tiletrigger.colourVision";
const isColourVision = (v) => COLOUR_VISIONS.includes(v);
function loadColourVision() {
  try {
    const v = localStorage.getItem(KEY$2);
    return isColourVision(v) ? v : "default";
  } catch {
    return "default";
  }
}
let current = null;
function colourVision() {
  return current ??= loadColourVision();
}
function saveColourVision(v) {
  current = v;
  try {
    localStorage.setItem(KEY$2, v);
  } catch {
  }
}
const TEAM_SAFE_COLOURS = {
  redgreen: ["#f0901e", "#2f7fe8", "#c6eef2", "#9a6a4a", "#9a9a9a", "#6a7488", "#ffd8a0", "#8fd0ff"],
  tritan: ["#e8306a", "#20b0c8", "#f0e442", "#6a7488", "#c6eef2", "#9a9a9a", "#c879c8", "#7a4aa8"]
};
function teamColourFor(index, own, v = colourVision()) {
  if (v === "default") return own;
  const pal = TEAM_SAFE_COLOURS[v];
  return pal[index % pal.length];
}
function visionTeams(teams, v = colourVision()) {
  if (v === "default") return teams;
  return teams.map((t, i) => ({ ...t, color: teamColourFor(i, t.color, v) }));
}
const CAPTION_MODES = ["off", "on", "dir"];
const KEY$1 = "tiletrigger.captions";
const CAPTIONS_EVENT = "tiletrigger:captions";
const parseCaptionMode = (v) => CAPTION_MODES.find((m) => m === v) ?? "off";
function captionMode() {
  try {
    return parseCaptionMode(localStorage.getItem(KEY$1));
  } catch {
    return "off";
  }
}
function saveCaptionMode(m, fromAccount = false) {
  try {
    localStorage.setItem(KEY$1, parseCaptionMode(m));
  } catch {
  }
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(CAPTIONS_EVENT, { detail: fromAccount }));
}
const CAPTION_RULES = [
  { prefix: "fire.knife", text: null, rank: 0 },
  { prefix: "fire.shotgun.pump", text: null, rank: 0 },
  { prefix: "fire.cycle", text: null, rank: 0 },
  { prefix: "fire.", text: "Gunfire", friend: "Friendly gunfire", rank: 2 },
  { prefix: "throw", text: "Grenade!", friend: "Friendly grenade", rank: 3 },
  { prefix: "explosion.debris", text: null, rank: 0 },
  { prefix: "explosion.vehicle", text: null, rank: 0 },
  { prefix: "explosion", text: "Explosion", rank: 3 },
  { prefix: "bullet.flyby", text: "Near miss", rank: 2 },
  { prefix: "footstep", text: "Footsteps", friend: null, steady: true, rank: 1 },
  { prefix: "reload.", text: "Reloading", friend: null, rank: 1 },
  { prefix: "vehicle.engine", text: "Vehicle", steady: true, rank: 1 },
  { prefix: "vehicle.crash", text: "Crash", rank: 1 },
  { prefix: "door.", text: "Door", rank: 0 },
  { prefix: "break.glass", text: "Glass breaks", rank: 0 },
  { prefix: "break.wall", text: "Wall breaks", rank: 1 },
  { prefix: "trap.warn", text: "Warning beep", rank: 2 },
  { prefix: "trap.", text: "Trap", rank: 1 },
  { prefix: "water.splash", text: "Splash", rank: 0 },
  // Sound pass 2: grenades knocking on the ground, and the loops of what burns or pulls while it lasts.
  { prefix: "bounce", text: "Grenade bounces", friend: "Friendly grenade bounces", rank: 3 },
  { prefix: "loop.fire", text: "Fire burning", steady: true, rank: 1 },
  { prefix: "loop.gas", text: "Gas hissing", steady: true, rank: 2 },
  { prefix: "loop.smoke", text: "Smoke hissing", steady: true, rank: 0 },
  { prefix: "loop.pull", text: "Gravity pull", steady: true, rank: 2 },
  { prefix: "loop.flare", text: "Flare burning", steady: true, rank: 2 },
  { prefix: "ambience", text: null, rank: 0 },
  { prefix: "objective.new", text: "Objective updated", global: true, rank: 2 },
  { prefix: "objective.complete", text: "Objective complete", global: true, rank: 2 },
  { prefix: "cue.alarm", text: "Alarm", global: true, rank: 2 },
  { prefix: "cue.buzzer", text: "Objective lost", global: true, rank: 2 },
  { prefix: "cue.chime", text: "Objective chime", global: true, rank: 1 },
  { prefix: "ui.heartbeat", text: "Heartbeat (low health)", global: true, steady: true, rank: 1 }
];
function captionRule(id, rules = CAPTION_RULES) {
  for (let i = 0; i < rules.length; i++) {
    const p = rules[i].prefix;
    if (id === p || id.startsWith(p) && (p.endsWith(".") || id[p.length] === ".")) return i;
  }
  return -1;
}
const DIRS = ["ahead", "right", "behind", "left"];
const NO_DIR = 4;
const ARROWS = ["▲", "▶", "▼", "◀", ""];
function directionOf(ear, yaw, at) {
  const dx = at.x - ear.x;
  const dz = at.z - ear.z;
  const fwd = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  const right = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  if (fwd * fwd + right * right < 0.25) return NO_DIR;
  const a = Math.atan2(right, fwd);
  const q = Math.PI / 4;
  if (Math.abs(a) <= q) return 0;
  if (Math.abs(a) >= 3 * q) return 2;
  return a > 0 ? 1 : 3;
}
const FAR_SHARE = 0.4;
const SELF_RADIUS = 1.5;
const MAX_LINES = 4;
const HOLD_MS = 2e3;
const FADE_MS = 500;
const CALM_FADE_MS = 800;
const RENDER_MS = 250;
const MAX_COUNT = 99;
function captionText(line, rules = CAPTION_RULES) {
  const r = rules[line.rule];
  const base = (line.friend && r.friend !== void 0 ? r.friend : r.text) ?? "";
  let s = base;
  if (line.dir !== NO_DIR) {
    const where = `${line.far ? "far " : ""}${DIRS[line.dir]}`;
    s = base.endsWith("!") ? `${base} ${where}` : `${base}, ${where}`;
  }
  if (line.count > 1) s += ` ×${line.count}`;
  return s;
}
class CaptionStack {
  constructor(rules = CAPTION_RULES) {
    this.rules = rules;
  }
  rules;
  lines = [];
  spare = [];
  /** Bumped when the lines change (the screen redraws only then). */
  version = 0;
  /** A sound heard: rule index, a teammate's, direction (or NO_DIR), far. Returns whether it was kept. */
  push(rule, friend, dir, far, now) {
    const r = this.rules[rule];
    if (!r) return false;
    const text = friend && r.friend !== void 0 ? r.friend : r.text;
    if (text === null) return false;
    const key = ((rule * 2 + (friend ? 1 : 0)) * 8 + dir) * 2 + (far ? 1 : 0);
    const lines = this.lines;
    for (let i = 0; i < lines.length; i++) {
      const l2 = lines[i];
      if (l2.key !== key) continue;
      if (now - l2.last < HOLD_MS) {
        if (!r.steady && l2.count < MAX_COUNT) l2.count++;
        l2.last = now;
        if (i !== lines.length - 1) lines.push(lines.splice(i, 1)[0]);
        this.version++;
        return true;
      }
      this.release(i);
      break;
    }
    this.expire(now);
    if (lines.length >= MAX_LINES) {
      let drop = -1;
      for (let i = 0; i < lines.length; i++) {
        const a = lines[i];
        const b = drop < 0 ? null : lines[drop];
        if (!b || this.rules[a.rule].rank < this.rules[b.rule].rank || this.rules[a.rule].rank === this.rules[b.rule].rank && a.last < b.last) drop = i;
      }
      if (this.rules[lines[drop].rule].rank > r.rank) return false;
      this.release(drop);
    }
    const l = this.spare.pop() ?? { key: 0, rule: 0, friend: false, dir: 0, far: false, count: 0, first: 0, last: 0 };
    l.key = key;
    l.rule = rule;
    l.friend = friend;
    l.dir = dir;
    l.far = far;
    l.count = 1;
    l.first = now;
    l.last = now;
    lines.push(l);
    this.version++;
    return true;
  }
  /** Drop the lines that have faded out (HOLD_MS plus `fade`). */
  expire(now, fade = FADE_MS) {
    for (let i = this.lines.length - 1; i >= 0; i--) if (now - this.lines[i].last >= HOLD_MS + fade) this.release(i);
  }
  clear() {
    while (this.lines.length) this.release(this.lines.length - 1);
  }
  release(i) {
    this.spare.push(this.lines.splice(i, 1)[0]);
    this.version++;
  }
}
class SoundCaptions {
  constructor(audio, relation, host = () => document.getElementById("hud"), clock = () => performance.now()) {
    this.audio = audio;
    this.relation = relation;
    this.host = host;
    this.clock = clock;
    if (typeof window !== "undefined") window.addEventListener(CAPTIONS_EVENT, this.onMode);
    this.setMode(this.mode);
  }
  audio;
  relation;
  host;
  clock;
  stack = new CaptionStack();
  ruleOf = /* @__PURE__ */ new Map();
  mode = captionMode();
  el = null;
  rows = [];
  drawnVersion = -1;
  drawnAt = -Infinity;
  onMode = () => this.setMode(captionMode());
  /** Counts for the tests and the perf report: sounds heard, captions kept. */
  stats = { heard: 0, kept: 0, renders: 0 };
  /** Browser tests (?test=1): the last captions made, with where they came from and where you were facing. */
  log = null;
  setMode(mode) {
    this.mode = mode;
    if (mode === "off") {
      if (this.audio.onSound === this.hear) this.audio.onSound = null;
      this.stack.clear();
      if (this.el) this.el.hidden = true;
    } else {
      this.audio.onSound = this.hear;
    }
  }
  /** The audio system's hook (AudioSystem.onSound). */
  hear = (id, at, dist, cull, by) => {
    let rule = this.ruleOf.get(id);
    if (rule === void 0) this.ruleOf.set(id, rule = captionRule(id));
    if (rule < 0) return;
    const r = CAPTION_RULES[rule];
    if (!at && !r.global) return;
    if (by !== void 0 && at && dist < SELF_RADIUS) return;
    this.stats.heard++;
    const friend = by !== void 0 && this.relation(by) === "friend";
    const dir = at && this.mode === "dir" ? directionOf(this.audio.earAt, this.audio.earYaw, at) : NO_DIR;
    if (!this.stack.push(rule, friend, dir, this.mode === "dir" && !!at && dist > cull * FAR_SHARE, this.clock())) return;
    this.stats.kept++;
    if (this.log && at) {
      const ear = this.audio.earAt;
      const line = this.stack.lines[this.stack.lines.length - 1];
      this.log.push({ id, by: by ?? null, at: { ...at }, ear: { x: ear.x, y: ear.y, z: ear.z }, yaw: this.audio.earYaw, dir: dir === NO_DIR ? "" : DIRS[dir], text: line ? captionText(line) : "" });
      if (this.log.length > 50) this.log.shift();
    }
  };
  /** Browser tests: the mode, the lines shown (as drawn), the log and the counts. */
  debug() {
    const shown = this.el && !this.el.hidden ? [...this.el.querySelectorAll(".cap:not([hidden]) .cap-text")].map((e) => e.textContent ?? "") : [];
    return { mode: this.mode, shown, lines: this.stack.lines.map((l) => captionText(l)), log: this.log ?? [], stats: { ...this.stats } };
  }
  /** Once a frame: redraws when something changed, at most every RENDER_MS. */
  update(now) {
    if (this.mode === "off") return;
    if (now - this.drawnAt < RENDER_MS) return;
    const calm = reduceFlashing();
    const fade = calm ? CALM_FADE_MS : FADE_MS;
    this.stack.expire(now, fade);
    const lines = this.stack.lines;
    let fading = 0;
    for (const l of lines) if (now - l.last >= HOLD_MS) fading++;
    const version = this.stack.version * 8 + fading;
    if (version === this.drawnVersion) return;
    this.drawnVersion = version;
    this.drawnAt = now;
    this.stats.renders++;
    const el2 = this.ensureEl();
    if (!el2) return;
    el2.hidden = lines.length === 0;
    el2.classList.toggle("calm", calm);
    while (this.rows.length < lines.length) {
      const row = document.createElement("div");
      row.className = "cap";
      const arrow = document.createElement("span");
      arrow.className = "cap-dir";
      const text = document.createElement("span");
      text.className = "cap-text";
      row.append(arrow, text);
      el2.append(row);
      this.rows.push(row);
    }
    for (let i = 0; i < this.rows.length; i++) {
      const row = this.rows[i];
      const l = lines[i];
      if (!l) {
        if (!row.hidden) row.hidden = true;
        continue;
      }
      row.hidden = false;
      const text = captionText(l);
      const [arrow, label] = row.children;
      if (label.textContent !== text) label.textContent = text;
      const a = ARROWS[l.dir] ?? "";
      if (arrow.textContent !== a) arrow.textContent = a;
      arrow.hidden = a === "";
      row.classList.toggle("far", l.far);
      row.classList.toggle("friend", l.friend);
      row.classList.toggle("out", now - l.last >= HOLD_MS);
      row.dataset.dir = l.dir === NO_DIR ? "" : DIRS[l.dir];
    }
  }
  ensureEl() {
    if (this.el?.isConnected) return this.el;
    const host = this.host();
    if (!host) return null;
    const el2 = document.createElement("div");
    el2.id = "captions";
    el2.setAttribute("role", "log");
    el2.setAttribute("aria-live", "off");
    host.append(el2);
    this.el = el2;
    this.rows = [];
    return el2;
  }
  dispose() {
    if (typeof window !== "undefined") window.removeEventListener(CAPTIONS_EVENT, this.onMode);
    if (this.audio.onSound === this.hear) this.audio.onSound = null;
    this.el?.remove();
    this.el = null;
    this.rows = [];
  }
}
function syncPrefs() {
  const p = currentAccount() ? cachedProfile() : null;
  if (!p) return;
  const prefs = p.prefs ?? {};
  const add2 = {};
  if (prefs.captions !== void 0) {
    if (parseCaptionMode(prefs.captions) !== captionMode()) saveCaptionMode(parseCaptionMode(prefs.captions), true);
  } else if (captionMode() !== "off") add2.captions = captionMode();
  if (prefs.colourVision !== void 0) {
    if (isColourVision(prefs.colourVision) && prefs.colourVision !== colourVision()) saveColourVision(prefs.colourVision);
  } else if (colourVision() !== "default") add2.colourVision = colourVision();
  if (Object.keys(add2).length) void saveProfile({ prefs: { ...prefs, ...add2 } }).catch(() => void 0);
}
const FX_BUDGET_MS = 4;
const FX_BUDGET_CUT_MS = 2;
const FX_STALE_MS = 400;
class EventFx {
  stats = { queued: 0, onTime: 0, late: 0, dropped: 0, most: 0, longestMs: 0 };
  /** Off: every visual runs when handed in (`?perfoff=eventfx`). */
  immediate;
  /** Fixed budget (ms; Infinity: no budget), or null for the governed one. */
  budgetMs;
  queue = [];
  /** The far ones of a drain, and finished jobs kept for the next visuals (a fight hands in hundreds a second). */
  rest = [];
  spare = [];
  drains = 0;
  /** While this says so (a hidden tab: no frames come to run them), visuals run when handed in. */
  passThrough;
  constructor(opts = {}) {
    this.immediate = opts.immediate ?? !perfOn("eventfx");
    this.passThrough = opts.passThrough ?? (() => false);
    this.budgetMs = opts.budgetMs ?? null;
    this.near2 = (opts.near ?? 15) ** 2;
  }
  near2;
  /** Visuals waiting. */
  get waiting() {
    return this.queue.length;
  }
  /**
   * Hand in a visual: `run` draws it, `at` is where (none: treated as near). `transient`: a passing visual that may be let
   * go if it has to wait (flashes, tracers, sparks); otherwise it always runs.
   */
  add(run, at, transient, now = performance.now()) {
    this.stats.queued++;
    if (this.immediate || this.passThrough()) {
      this.stats.onTime++;
      run();
      return;
    }
    const j = this.spare.pop() ?? { run: null, at: null, transient: false, frame: 0, queuedAt: 0 };
    j.run = run;
    j.at = at;
    j.transient = transient;
    j.frame = this.drains;
    j.queuedAt = now;
    this.queue.push(j);
  }
  /** Whether a job shows near `eye`. */
  nearTo(job, eye) {
    const at = job.at;
    if (at === null) return true;
    if (!Array.isArray(at)) return this.nearPoint(at, eye);
    const list = at;
    if (!list.length) return true;
    for (let i = 0; i < list.length; i++) if (this.nearPoint(list[i], eye)) return true;
    return false;
  }
  nearPoint(p, eye) {
    return (p.x - eye.x) ** 2 + (p.y - eye.y) ** 2 + (p.z - eye.z) ** 2 < this.near2;
  }
  /** A job done (run or let go): kept for the next visual, holding nothing. */
  retire(j) {
    j.run = null;
    j.at = null;
    if (this.spare.length < 512) this.spare.push(j);
  }
  /**
   * At a frame's start: run what is waiting, near ones first, then oldest first until `budgetMs` is spent (at least one).
   * `clock` is for tests.
   */
  drain(eye, level, now = performance.now(), clock = () => performance.now()) {
    const frame = this.drains++;
    const q = this.queue;
    if (!q.length) return;
    this.stats.most = Math.max(this.stats.most, q.length);
    const budget = this.budgetMs ?? FX_BUDGET_MS - (FX_BUDGET_MS - FX_BUDGET_CUT_MS) * Math.max(0, Math.min(1, level));
    const t0 = clock();
    const rest = this.rest;
    rest.length = 0;
    this.queue = this.spareQueue;
    this.queue.length = 0;
    for (let i = 0; i < q.length; i++) {
      const j = q[i];
      if (this.nearTo(j, eye)) this.runJob(j, frame);
      else rest.push(j);
    }
    q.length = 0;
    this.spareQueue = q;
    let ran = 0;
    for (let i = 0; i < rest.length; i++) {
      const j = rest[i];
      if (j.transient && j.frame < frame && now - j.queuedAt > FX_STALE_MS) {
        this.stats.dropped++;
        this.retire(j);
        continue;
      }
      if (ran > 0 && clock() - t0 >= budget) {
        const added = this.queue;
        const next = this.spareQueue;
        next.length = 0;
        for (let k = i; k < rest.length; k++) next.push(rest[k]);
        for (let k = 0; k < added.length; k++) next.push(added[k]);
        added.length = 0;
        this.spareQueue = added;
        this.queue = next;
        break;
      }
      this.runJob(j, frame);
      ran++;
    }
    rest.length = 0;
    this.stats.longestMs = Math.max(this.stats.longestMs, clock() - t0);
  }
  /** Run one job (counted on time or late) and keep its record. */
  runJob(j, frame) {
    if (j.frame < frame) this.stats.late++;
    else this.stats.onTime++;
    const run = j.run;
    this.retire(j);
    try {
      run?.();
    } catch (e) {
      console.error(e);
    }
  }
  /** The queue's other list (drain swaps them). */
  spareQueue = [];
  /** Run everything waiting now (the match is ending, the page is hidden: nothing should be left half-shown). */
  flushAll() {
    const q = this.queue;
    this.queue = [];
    for (const j of q) {
      this.stats.onTime++;
      const run = j.run;
      this.retire(j);
      try {
        run?.();
      } catch (e) {
        console.error(e);
      }
    }
  }
  /** Drop everything waiting (a new round, leaving the match). */
  clear() {
    for (const j of this.queue) this.retire(j);
    this.queue = [];
  }
}
function fxBudgetFrom(search, automated) {
  const q = new URLSearchParams(search).get("fxbudget");
  if (q === "auto") return null;
  const n = q === null || q === "" ? NaN : Number(q);
  if (Number.isFinite(n) && n >= 0) return n;
  return automated ? Infinity : null;
}
const DEALT_HEAD = 1;
const DEALT_ARMOUR = 2;
const DEALT_KILL = 4;
const DEALT_TARGET = 8;
const NUMBER_MS = 900;
const MAX_NUMBERS = 24;
class DamageNumbers {
  constructor(root) {
    this.root = root;
  }
  root;
  live = [];
  /** The newest host tick shown (entries repeat over a few snapshots). */
  lastTick = -1;
  /** A snapshot's entries: shows the new ones (when the option is on). */
  take(entries, now) {
    if (!entries?.length) return;
    if (entries[0][0] < this.lastTick - 120) this.lastTick = -1;
    let newest = this.lastTick;
    const on = damageNumbersOn();
    for (const [tick, amount, flags, x, y, z] of entries) {
      if (tick <= this.lastTick) continue;
      newest = Math.max(newest, tick);
      if (on && amount > 0) this.add(amount, flags, { x, y, z }, now);
    }
    this.lastTick = newest;
  }
  /** A new match or host: its ticks start again. */
  reset() {
    this.lastTick = -1;
    for (const n of this.live) n.el.remove();
    this.live.length = 0;
  }
  add(amount, flags, at, now) {
    const el2 = document.createElement("span");
    el2.className = "dmg-num";
    if (flags & DEALT_TARGET) el2.classList.add("target");
    else {
      if (flags & DEALT_HEAD) el2.classList.add("head");
      if (flags & DEALT_ARMOUR) el2.classList.add("armour");
      if (flags & DEALT_KILL) el2.classList.add("kill");
    }
    el2.textContent = String(Math.round(amount));
    const sameSpot = this.live.filter((n) => Math.hypot(n.at.x - at.x, n.at.y - at.y, n.at.z - at.z) < 0.6).length;
    el2.style.setProperty("--dx", `${[0, 14, -14, 28, -28][sameSpot % 5]}px`);
    el2.style.visibility = "hidden";
    this.root.append(el2);
    this.live.push({ el: el2, at, born: now, frames: 0, passes: 0 });
    while (this.live.length > MAX_NUMBERS) this.live.shift().el.remove();
  }
  /** Each frame: follow the targets on screen, drop the finished ones. */
  update(project, now) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const n = this.live[i];
      if (now - n.born > NUMBER_MS && n.frames >= 3 || now - n.born > NUMBER_MS * 4 && n.passes > 0) {
        n.el.remove();
        this.live.splice(i, 1);
        continue;
      }
      n.passes++;
      const s = project(n.at);
      if (!s) {
        n.el.style.visibility = "hidden";
        continue;
      }
      n.el.style.visibility = "";
      n.frames++;
      n.el.style.transform = `translate(${Math.round(s.x)}px, ${Math.round(s.y)}px)`;
    }
  }
  /** Tests: the numbers showing now. */
  shown() {
    return this.live.map((n) => `${n.el.textContent}${n.el.classList.contains("head") ? "h" : ""}${n.el.classList.contains("armour") ? "a" : ""}${n.el.classList.contains("kill") ? "k" : ""}${n.el.classList.contains("target") ? "t" : ""}`);
  }
}
const BURST_GAP_MS = 450;
const SETTLED = 5e-4;
const PANEL_MRAD = 60;
const BODY_25M_MRAD = 0.3 / 25 * 1e3;
class SprayReadout {
  constructor(root) {
    this.root = root;
    const ns = "http://www.w3.org/2000/svg";
    this.svg = document.createElementNS(ns, "svg");
    this.svg.setAttribute("viewBox", `${-PANEL_MRAD} ${-PANEL_MRAD} ${PANEL_MRAD * 2} ${PANEL_MRAD * 2}`);
    const ring = document.createElementNS(ns, "circle");
    ring.setAttribute("r", String(BODY_25M_MRAD));
    ring.setAttribute("class", "ring");
    const cross = document.createElementNS(ns, "path");
    cross.setAttribute("d", `M${-PANEL_MRAD} 0H${PANEL_MRAD}M0 ${-PANEL_MRAD}V${PANEL_MRAD}`);
    cross.setAttribute("class", "axes");
    this.dots = document.createElementNS(ns, "g");
    this.svg.append(cross, ring, this.dots);
    this.label = document.createElement("small");
    const title = document.createElement("b");
    title.textContent = "Spray pattern";
    root.replaceChildren(title, this.svg, this.label);
  }
  root;
  points = [];
  origin = null;
  lastShot = -Infinity;
  settledIn = null;
  weapon = "";
  svg;
  dots;
  label;
  /** A round of yours left along `dir` (a single-round hitscan gun). */
  shot(weapon, dir, now) {
    const yaw = Math.atan2(dir.x, dir.z);
    const pitch = Math.asin(Math.max(-1, Math.min(1, dir.y)));
    if (now - this.lastShot > BURST_GAP_MS || weapon !== this.weapon || !this.origin) {
      this.points = [];
      this.origin = { yaw, pitch };
      this.weapon = weapon;
    }
    let dy = yaw - this.origin.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.points.push([-dy * 1e3, -(pitch - this.origin.pitch) * 1e3]);
    if (this.points.length > 60) this.points.shift();
    this.lastShot = now;
    this.settledIn = null;
  }
  /** Each frame: the panel shows while the option is on and you have shot; times the settle from your gun's recoil offset. */
  update(recoil, now) {
    const on = sprayReadoutOn() && this.points.length > 0;
    this.root.hidden = !on;
    if (!on) return;
    if (this.settledIn === null && now - this.lastShot > 0 && Math.abs(recoil.rp) < SETTLED && Math.abs(recoil.ry) < SETTLED) this.settledIn = now - this.lastShot;
    const ns = "http://www.w3.org/2000/svg";
    if (this.dots.childElementCount !== this.points.length) {
      this.dots.replaceChildren(
        ...this.points.map(([x, y], i) => {
          const c = document.createElementNS(ns, "circle");
          c.setAttribute("cx", x.toFixed(2));
          c.setAttribute("cy", y.toFixed(2));
          c.setAttribute("r", i === 0 ? "2.6" : "1.8");
          c.setAttribute("class", i === 0 ? "first" : "");
          return c;
        })
      );
    }
    const n = this.points.length;
    const mx = this.points.reduce((s, p) => s + p[0], 0) / n;
    const my = this.points.reduce((s, p) => s + p[1], 0) / n;
    const spread = Math.max(...this.points.map(([x, y]) => Math.hypot(x - mx, y - my)));
    const settle = this.settledIn === null ? now - this.lastShot < 2e3 ? "…" : "–" : `${Math.round(this.settledIn / 10) * 10} ms`;
    this.label.textContent = `${n} round${n === 1 ? "" : "s"} · group ${spread.toFixed(1)} mrad · settles ${settle}`;
  }
  /** Tests: the burst as plotted (milliradians). */
  pattern() {
    return this.points.map(([x, y]) => [x, y]);
  }
}
const angleLerp = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
class MountState {
  constructor(map, physics) {
    this.physics = physics;
    const teams = map.entities.some((e) => e.kind === "mount" && e.faction) ? visionTeams(mapTeams(map, MAX_TEAMS)) : [];
    map.entities.forEach((e, index) => {
      const plane = e.kind === "airplane";
      if (e.kind !== "mount" && !plane) return;
      const def = plane ? airCraftDef(e.craft) : getMountDef(e.model);
      if (!def) return;
      const start = plane ? routePose(airRoute(e), 0) : null;
      const pos = start ? start.pos : { x: e.position[0], y: e.position[1], z: e.position[2] };
      const yaw = start ? start.yaw : e.kind === "mount" ? e.yaw : 0;
      const body = physics.createBox({ x: pos.x, y: pos.y + def.half[1], z: pos.z }, { x: def.half[0], y: def.half[1], z: def.half[2] }, yaw);
      if (plane) physics.setBoxEnabled(body, false);
      const team = e.kind === "mount" && e.faction ? teams.find((t) => t.id === e.faction)?.color ?? null : null;
      const tint = e.kind === "mount" && def.kind !== "sentry" ? mountTint(e.skin, team) : null;
      this.mounts.set(index, { index, def, model: def.id, pos, yaw, aimYaw: yaw, aimPitch: 0, health: 100, alive: true, wreck: false, burning: false, charging: 0, arcing: false, wreckGoneAt: 0, seats: def.seats.map(() => -1), supply: def.resupply?.uses ?? 0, tint, shown: { pos: { ...pos }, yaw, aimYaw: yaw, aimPitch: 0 }, vel: { x: 0, y: 0, z: 0 }, spin: 0, tick: -1, at: 0, body, susp: null });
    });
  }
  physics;
  mounts = /* @__PURE__ */ new Map();
  /** Where arc sentries started winding up since the last takeCharges. */
  charges = [];
  /** Arc sentries that started winding up since the last call (where they stand), for their warning sound. */
  takeCharges() {
    const out = this.charges;
    this.charges = [];
    return out;
  }
  apply(list, tick = -1) {
    if (!list) return;
    const now = performance.now();
    for (const s of list) {
      const m = this.mounts.get(s[0]) ?? (s[0] >= BUILT_MOUNT_BASE ? this.addBuilt(s) : void 0);
      if (!m) continue;
      const pos = { x: s[1], y: s[2], z: s[3] };
      const dt = m.tick >= 0 && tick > m.tick ? (tick - m.tick) / TICK_RATE : 0;
      if (dt > 0 && dt < 0.5) {
        const k = 0.5;
        m.vel = { x: m.vel.x + ((pos.x - m.pos.x) / dt - m.vel.x) * k, y: m.vel.y + ((pos.y - m.pos.y) / dt - m.vel.y) * k, z: m.vel.z + ((pos.z - m.pos.z) / dt - m.vel.z) * k };
        m.spin += (Math.atan2(Math.sin(s[4] - m.yaw), Math.cos(s[4] - m.yaw)) / dt - m.spin) * k;
      } else if (dt >= 0.5) {
        m.vel = { x: 0, y: 0, z: 0 };
        m.spin = 0;
      }
      if (tick >= 0) m.tick = tick;
      if (dt > 0 && dt < 0.5 && m.at > 0) {
        const due = m.at + dt * 1e3;
        m.at = Math.min(now, due + (now - due) * 0.1);
      } else m.at = now;
      m.pos = pos;
      m.yaw = s[4];
      m.aimYaw = s[5];
      m.aimPitch = s[6];
      m.health = s[7];
      const flags = s[8];
      const alive = (flags & MOUNT_FLAG_ALIVE) !== 0;
      const wreck = (flags & MOUNT_FLAG_WRECK) !== 0;
      if (!m.alive && alive) {
        m.shown = { pos: { ...m.pos }, yaw: m.yaw, aimYaw: m.aimYaw, aimPitch: m.aimPitch };
        m.vel = { x: 0, y: 0, z: 0 };
        m.spin = 0;
      }
      if (m.wreck && !wreck && !alive) m.wreckGoneAt = now;
      if (alive || wreck) m.wreckGoneAt = 0;
      m.alive = alive;
      m.wreck = wreck;
      m.burning = (flags & MOUNT_FLAG_BURNING) !== 0;
      const charging = (flags & MOUNT_FLAG_CHARGING) !== 0;
      if (charging && !m.charging) this.charges.push({ ...m.pos });
      m.charging = charging ? m.charging || now : 0;
      m.arcing = (flags & MOUNT_FLAG_ARC) !== 0;
      m.seats = s.slice(9, 9 + m.def.seats.length);
      m.supply = m.def.resupply ? s[9 + m.def.seats.length] ?? 0 : 0;
      const solid = (alive || wreck) && !m.def.airplane;
      this.physics.setBoxEnabled(m.body, solid);
      if (solid) this.physics.setBoxPose(m.body, { x: m.pos.x, y: m.pos.y + m.def.half[1], z: m.pos.z }, m.yaw);
    }
    this.physics.commit();
  }
  /**
   * The suspension entries of a snapshot (`ms`, see suspensionSnapshot): latest values, drawn eased by View.suspend.
   * Undefined (none sent): every vehicle goes back to the drawn-only suspension.
   */
  applySuspension(list) {
    const seen2 = /* @__PURE__ */ new Set();
    for (const e of list ?? []) {
      const m = this.mounts.get(e[0]);
      if (!m) continue;
      seen2.add(m.index);
      const wheel = e.slice(5).map((v) => v / 100);
      m.susp = { h: e[1] / 100, p: e[2] / 1e3, r: e[3] / 1e3, steer: e[4] / 100, wheel };
    }
    for (const m of this.mounts.values()) if (!seen2.has(m.index)) m.susp = null;
  }
  /** A sentry someone built (Classes): not on the map, so it first shows up in a snapshot. */
  addBuilt(s) {
    const def = MOUNT_DEFS.sentry;
    const pos = { x: s[1], y: s[2], z: s[3] };
    const yaw = s[4];
    const body = this.physics.createBox({ x: pos.x, y: pos.y + def.half[1], z: pos.z }, { x: def.half[0], y: def.half[1], z: def.half[2] }, yaw);
    const m = { index: s[0], def, model: def.id, pos, yaw, aimYaw: yaw, aimPitch: 0, health: 100, alive: false, wreck: false, burning: false, charging: 0, arcing: false, wreckGoneAt: 0, seats: [], supply: 0, tint: null, shown: { pos: { ...pos }, yaw, aimYaw: yaw, aimPitch: 0 }, vel: { x: 0, y: 0, z: 0 }, spin: 0, tick: -1, at: 0, body, susp: null };
    this.mounts.set(m.index, m);
    return m;
  }
  /**
   * Ease the drawn poses toward where each mount is now: its latest state
   * carried on by its motion since that snapshot (at most a few frames'
   * worth), so a fast vehicle glides between snapshots instead of surging
   * at each one.
   */
  smooth(dt) {
    const k = Math.min(1, dt * 18);
    const now = performance.now();
    for (const m of this.mounts.values()) {
      const p = m.shown.pos;
      const ahead = m.alive ? Math.min(0.1, (now - m.at) / 1e3) : 0;
      const want = { x: m.pos.x + m.vel.x * ahead, y: m.pos.y + m.vel.y * ahead, z: m.pos.z + m.vel.z * ahead };
      if (Math.hypot(want.x - p.x, want.z - p.z) > 8) m.shown.pos = want;
      else m.shown.pos = { x: p.x + (want.x - p.x) * k, y: p.y + (want.y - p.y) * k, z: p.z + (want.z - p.z) * k };
      m.shown.yaw = angleLerp(m.shown.yaw, m.yaw + m.spin * ahead, k);
      m.shown.aimYaw = angleLerp(m.shown.aimYaw, m.aimYaw, k);
      m.shown.aimPitch += (m.aimPitch - m.shown.aimPitch) * k;
    }
  }
  /** Every slot riding in something. */
  riders() {
    const out = /* @__PURE__ */ new Set();
    for (const m of this.mounts.values()) for (const s of m.seats) if (s >= 0) out.add(s);
    return out;
  }
  /** Every rider (slot) and their seat: the mount and the seat's offset (the seat point riders are drawn on). */
  seatedRiders() {
    const out = /* @__PURE__ */ new Map();
    for (const m of this.mounts.values()) {
      if (!m.alive) continue;
      m.seats.forEach((s, i) => {
        const seat = m.def.seats[i];
        if (s >= 0 && seat) out.set(s, { mount: m.index, offset: seat.offset });
      });
    }
    return out;
  }
  /** Riders in a real seat (SeatDef.seated), drawn sitting: the way the seat faces and its floor under the cushion. */
  sitters() {
    const out = /* @__PURE__ */ new Map();
    for (const m of this.mounts.values())
      m.seats.forEach((s, i) => {
        const seat = m.def.seats[i];
        if (s >= 0 && seat?.seated) out.set(s, { yaw: m.shown.yaw + (seat.facing ?? 0), legDrop: seat.legDrop ?? SEAT_LEG_DROP, straddle: seat.straddle ?? 0 });
      });
    return out;
  }
  /** A resupply vehicle (MountDef.resupply) whose reach point you stand at (Use resupplies there), or null. */
  resupplyInReach(feet) {
    let best = null;
    let bestD = Infinity;
    for (const m of this.mounts.values()) {
      if (!m.alive || !m.def.resupply) continue;
      const d = resupplyReach(m.def.resupply, m.pos, m.yaw, feet);
      if (d !== null && d < bestD) {
        best = m;
        bestD = d;
      }
    }
    return best;
  }
  /** A vehicle in reach whose every seat is taken (the prompt says so instead of offering nothing), or null. */
  fullInReach(feet) {
    for (const m of this.mounts.values()) {
      if (!m.alive || m.def.kind !== "vehicle" || !m.def.seats.length || m.seats.includes(-1) || m.def.airplane) continue;
      if (enterReach(m.def, m.pos, m.yaw, feet) !== null) return m;
    }
    return null;
  }
  /** The mount you would get into from here, and the seat (same rule as the server: driver, then gunner, then passengers). */
  enterable(feet) {
    let best = null;
    let bestD = Infinity;
    for (const m of this.mounts.values()) {
      if (!m.alive || !m.def.seats.length || !m.seats.includes(-1) || m.def.airplane) continue;
      const d = enterReach(m.def, m.pos, m.yaw, feet);
      if (d !== null && d < bestD) {
        best = m;
        bestD = d;
      }
    }
    if (!best) return null;
    for (const role of ["driver", "gunner", "passenger"]) {
      const seat = best.def.seats.findIndex((s, i) => s.role === role && best.seats[i] === -1);
      if (seat >= 0) return { mount: best, seat };
    }
    return null;
  }
}
function ownBodyDrawn(o) {
  if (!o.alive) return false;
  if (o.seated) return o.rideView === "chase";
  return o.thirdPerson && !o.tpClose;
}
const DB_NAME = "tiletrigger-navmesh";
const STORE = "navmesh";
const MAX_ENTRIES = 8;
const MAX_BYTES = 80 * 1024 * 1024;
const promised = (req) => new Promise((resolve, reject) => {
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error ?? new Error("storage failed"));
});
const done = (t) => new Promise((resolve, reject) => {
  t.oncomplete = () => resolve();
  t.onerror = () => reject(t.error ?? new Error("storage failed"));
  t.onabort = () => reject(t.error ?? new Error("storage refused"));
});
function openDb(factory) {
  return new Promise((resolve) => {
    try {
      const req = factory.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "key" });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}
async function openNavStore(build, factory = typeof indexedDB === "undefined" ? void 0 : indexedDB, dev = isDev(), limits = { entries: MAX_ENTRIES, bytes: MAX_BYTES }) {
  if (!factory || !build || dev) return null;
  const db = await openDb(factory);
  if (!db) return null;
  const full = (key) => `${build}|${key}`;
  return {
    async get(key) {
      try {
        const t = db.transaction(STORE, "readwrite");
        const store = t.objectStore(STORE);
        const row = await promised(store.get(full(key)));
        if (!row) return void 0;
        store.put({ ...row, used: Date.now() });
        await done(t).catch(() => void 0);
        return row.nav;
      } catch {
        return void 0;
      }
    },
    async put(key, nav) {
      try {
        const bytes = nav.mesh.byteLength + (nav.walkReach?.byteLength ?? 0) + nav.parkour.length * 100;
        if (bytes > limits.bytes) return;
        const t = db.transaction(STORE, "readwrite");
        const store = t.objectStore(STORE);
        const rows = (await promised(store.getAll())).filter((r) => r.key !== full(key));
        rows.sort((a, b) => (a.key.startsWith(`${build}|`) ? 1 : 0) - (b.key.startsWith(`${build}|`) ? 1 : 0) || a.used - b.used);
        let total = rows.reduce((n, r) => n + r.bytes, 0) + bytes;
        let count = rows.length + 1;
        for (const r of rows) {
          if (count <= limits.entries && total <= limits.bytes && r.key.startsWith(`${build}|`)) break;
          store.delete(r.key);
          total -= r.bytes;
          count--;
        }
        store.put({ key: full(key), nav, bytes, used: Date.now() });
        await done(t);
      } catch {
      }
    }
  };
}
function isDev() {
  try {
    return false;
  } catch {
    return false;
  }
}
const BOT_DEBUG_EVERY = Math.round(TICK_RATE / 4);
const MAX_EARLY_MESSAGES = 64;
const MAX_CATCH_UP_TICKS = 4;
const HIDDEN_CATCH_UP_TICKS = 150;
const simWake = {
  wakes: 0,
  ticks: 0,
  maxBatch: 0,
  /** Ticks dropped to resync after falling behind. */
  dropped: 0,
  /** Compressing friends' streams (ms), and the characters compressed. */
  zipMs: 0,
  zipChars: 0,
  /** Time spent ticking (ms) and the slowest single wake. */
  ms: 0,
  maxWakeMs: 0,
  /** Each tick's time (ms, the step and its snapshots), the latest 20,000: perf runs read percentiles. */
  tickMs: [],
  reset() {
    this.wakes = this.ticks = this.maxBatch = this.dropped = this.ms = this.maxWakeMs = this.zipMs = this.zipChars = 0;
    this.tickMs.length = 0;
  }
};
globalThis.__simWake = simWake;
const capOf = (map, rules) => mapPlayerCaps(map, rules.mode).max;
const FRIEND_SILENT_MS = 2e4;
const FRIEND_LOADING_SILENT_MS = 6e4;
const FRIEND_STALLED_SILENT_MS = 6e4;
const LINK_UP_FRESH_MS = 6e3;
function silentLimit(r, now) {
  if (!r.loaded) return FRIEND_LOADING_SILENT_MS;
  return r.upAt !== void 0 && now - r.upAt < LINK_UP_FRESH_MS ? FRIEND_STALLED_SILENT_MS : FRIEND_SILENT_MS;
}
const FRIEND_JOINS_PER_MINUTE = 12;
const SUCCESSOR_KEEP_SECONDS = 30;
class MatchHost {
  constructor(map, opts, sink) {
    this.map = map;
    this.opts = opts;
    this.sink = sink;
  }
  map;
  opts;
  sink;
  stopped = false;
  timer;
  match;
  /** Ends bullets' shot shapes for the match (game/propShotMeshes.ts). */
  detachShots = null;
  me;
  mod;
  control;
  bots;
  remotes = /* @__PURE__ */ new Map();
  joins = new KeyedLimiter({ perMinute: FRIEND_JOINS_PER_MINUTE, burst: FRIEND_JOINS_PER_MINUTE });
  /** Browser keys the host banned (this game only). */
  banned = /* @__PURE__ */ new Set();
  /** Text chat's gate (net/chat.ts): per sender limits, the word filter. */
  chat = new ChatRelay();
  hidden = false;
  factsSent = "";
  /**
   * The map rotation's next map (display name) and mode, set by the page that keeps the rotation: a match
   * that ends says so to everyone (round_end `up`), and the page takes everyone there after the scoreboard.
   */
  upNext = null;
  /** Between matches: the vote on the next map (the page picks the maps and travels to the winner; sim/mapVote.ts). */
  vote = null;
  cap = Infinity;
  /** Called with the match once it runs (the page's test hooks). */
  onMatch;
  /** Ticking time and wake count, for perf probes on the page's thread: (ms, ticks) per wake, without delivery to the local player. */
  onWake;
  /** How long the match took to make (ms; the navmesh most of it, unless it was handed one: `Match.navReused`). */
  loadMs = 0;
  /** Load the simulation, start the match and its loop. Resolves once the welcome has gone out. */
  async start() {
    const [mod] = await Promise.all([__vitePreload(() => import("./match-DRYaP8uL.js"), true ? __vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58]) : void 0), initPhysics()]);
    await mod.initNavigation();
    if (this.stopped) return;
    const { Match, BotFiller, HostControl } = mod;
    const cp = this.opts.restore;
    const rules = cp?.rules ?? this.opts.rules ?? rulesForMap(this.map);
    const test = this.opts.test;
    const t0 = performance.now();
    let nav = this.opts.nav ?? null;
    let from = nav ? "the navigation check's navmesh" : "";
    const store = perfOn("navcache") && !this.opts.lean ? await openNavStore(mod.navBuildId()).catch(() => null) : null;
    if (this.stopped) return;
    if (!nav && store) {
      const key = mod.mapNavKey(this.map, rules);
      const kept = await store.get(key);
      if (this.stopped) return;
      if (kept) {
        nav = { key, nav: kept };
        from = "the navmesh kept from an earlier match";
      }
    }
    const match = new Match(this.map, rules, test ? test.seed : Math.floor(Math.random() * 1e6), { startGate: true, nav, ...this.opts.lean ? { lean: true } : {}, ...this.opts.drive ? { drive: this.opts.drive } : {}, ...this.opts.akimbo ? { akimbo: true } : {} });
    this.loadMs = Math.round(performance.now() - t0);
    this.detachShots = attachPropShots(match.physics, this.map);
    console.info(`match made in ${this.loadMs} ms (${match.lean ? "lean range: no navmesh" : match.navReused ? from || "the navmesh kept in this thread" : "navmesh built"})`);
    this.opts.nav = null;
    const built = match.navBuilt;
    match.navBuilt = null;
    if (built && store) setTimeout(() => void store.put(built.key, built.nav), 2e3);
    const bots = new BotFiller(match, BOT_DIFFICULTIES[cp?.skill ?? this.opts.difficulty], { botSet: this.opts.botSet ?? null });
    const fill = Math.min(cp?.fill ?? this.opts.botFill, MAX_PLAYER_SLOTS);
    let me;
    if (cp) {
      const placed = /* @__PURE__ */ new Map();
      me = bots.restore(cp, fill, { name: this.opts.name, ...this.opts.look ? { look: this.opts.look } : {} }, placed);
      match.resume(cp.phase, cp.timeLeft, cp.teams);
      this.resumeVote(match, me, cp, placed);
      for (const key of cp.banned ?? []) this.banned.add(key);
      if (cp.listing) this.listing = { name: cp.listing.name };
    } else {
      me = match.addHuman(this.opts.name, this.opts.look);
      if (this.opts.party) me.party = this.opts.party;
      if (this.opts.rankPoints !== void 0) me.rankPoints = this.opts.rankPoints;
      if (this.opts.emblem) me.emblem = this.opts.emblem;
      if (this.opts.title) me.title = this.opts.title;
      if (this.opts.carry) match.applyCarry(me, this.opts.carry);
      if (this.opts.hand) match.holdOnSpawn(me, this.opts.hand);
      const at = this.opts.startAt;
      if (at) match.startHere(me, { pos: { x: at.pos[0], y: at.pos[1], z: at.pos[2] }, yaw: at.yaw, pitch: at.pitch });
    }
    me.account = !!this.opts.verified;
    match.setOptics(me.slot, this.opts.optics);
    if (test?.god) me.invulnerable = true;
    const control = new HostControl(match, bots, fill, "Host", Math.max(this.opts.maxPlayers ?? BROWSER_MAX_PLAYERS, fill));
    control.onNextRules = () => this.rulesChanged();
    Object.assign(this, { match, me, mod, control, bots });
    this.cap = capOf(this.map, rules);
    if (!cp) bots.rebalance(control.fill);
    if (!cp && this.opts.spectate) bots.spectate(me.slot, control.fill);
    this.onMatch?.(match, me, mod);
    this.sink.local({ t: "welcome", protocol: PROTOCOL_VERSION, slot: me.slot, maxSlots: MAX_PLAYER_SLOTS, tickRate: TICK_RATE, snapshotInterval: SNAPSHOT_INTERVAL_TICKS, map: this.map, rules, sc: match.scenario.fullState(), spectate: 1, ts: 1, ch: 1 });
    this.sink.local({ t: "roster", players: match.roster() });
    this.sink.local({ t: "host", state: control.state() });
    this.voteToAll();
    this.sendFacts();
    for (const r of this.remotes.values()) {
      const early = r.early ?? [];
      r.early = null;
      for (const text of early) this.message(r.id, text);
    }
    this.loop(match);
  }
  loop(match) {
    let events = [];
    const tickMs = 1e3 / TICK_RATE;
    let next = performance.now();
    let statsAt = next;
    let tickTotal = 0;
    let tickMax = 0;
    let aiTotal = 0;
    let ticks = 0;
    let late = 0;
    let pingRounds = 0;
    const wake = () => {
      if (this.stopped) return;
      const now = performance.now();
      const most = this.hidden ? HIDDEN_CATCH_UP_TICKS : MAX_CATCH_UP_TICKS;
      let n = 0;
      let localMs = 0;
      const w0 = now;
      for (; now >= next && n < most; n++) {
        const s = performance.now();
        const stepped = match.step();
        if (this.upNext) {
          for (const ev of stepped) if (ev.e === "round_end" && !ev.next) ev.up = { ...this.upNext };
        }
        events.push(...stepped);
        if (this.vote) this.tendVote(match, stepped);
        if (match.tick % SNAPSHOT_INTERVAL_TICKS === 0) {
          const snap = match.snapshot(events);
          const l0 = performance.now();
          const me = this.me;
          this.sink.local({ t: "snapshot", ack: me.lastSeq, me: match.privateState(me.slot), ...snap });
          localMs += performance.now() - l0;
          const guests = [...this.remotes.values()].filter((r) => r.slot !== null);
          if (guests.length) {
            const texts = encodeSnapshots(snap, guests.map((r) => ({ slot: r.slot, ack: match.slots[r.slot]?.lastSeq ?? 0, me: match.privateState(r.slot), stream: r.stream })));
            guests.forEach((r, i) => this.sink.send(r.id, texts[i]));
          }
          events = [];
        }
        const ms2 = performance.now() - s;
        if (simWake.tickMs.length < 2e4) simWake.tickMs.push(ms2);
        tickTotal += ms2;
        tickMax = Math.max(tickMax, ms2);
        aiTotal += match.lastAiMs;
        ticks++;
        next += tickMs;
        if (match.tick % 30 === 0) this.sendFacts();
        if (this.botDebugOn && match.tick % BOT_DEBUG_EVERY === 0) this.sendBotDebug(match);
        if (match.teamMoved !== this.teamMoved) {
          this.teamMoved = match.teamMoved;
          this.rosterToAll();
        }
        const bots = this.bots;
        if (bots?.settling && match.tick % Math.round(TICK_RATE / 4) === 0 && this.control && bots.stage(this.control.fill)) {
          this.rosterToAll();
          if (!bots.settling) this.announce({ t: "host", state: this.control.state() });
        }
      }
      if (n) {
        const ms2 = performance.now() - w0;
        simWake.wakes++;
        simWake.ticks += n;
        simWake.maxBatch = Math.max(simWake.maxBatch, n);
        simWake.ms += ms2;
        simWake.maxWakeMs = Math.max(simWake.maxWakeMs, ms2);
        this.onWake?.(ms2 - localMs, n);
      }
      if (now - next > tickMs) {
        const behind = Math.floor((now - next) / tickMs);
        late += behind;
        simWake.dropped += behind;
        next = now;
      }
      if (now - statsAt >= 1e3) {
        statsAt = now;
        const all = match.combatants();
        this.sink.local({
          t: "stats",
          tickMsAvg: ticks ? tickTotal / ticks : 0,
          tickMsMax: tickMax,
          aiMsAvg: ticks ? aiTotal / ticks : 0,
          snapshotBytes: 0,
          bytesPerSecPerClient: 0,
          humans: all.filter((c) => c.kind === "human").length,
          bots: all.filter((c) => c.kind === "bot").length,
          lateTicks: late
        });
        tickTotal = tickMax = aiTotal = ticks = late = 0;
        if (this.remotes.size || match.combatants().some((c) => c.away)) this.watchAway(match);
        if (this.remotes.size || this.successor) this.tendSuccessor(match);
        if (this.remotes.size && ++pingRounds % 2 === 0) {
          const p = [this.me.slot, 0, ...[...this.remotes.values()].flatMap((r) => r.slot !== null && r.rtt !== void 0 ? [r.slot, r.rtt] : [])];
          this.announce({ t: "pings", p });
        }
      }
      this.timer = setTimeout(wake, Math.max(0, next - performance.now()));
    };
    wake();
  }
  /** Once a second: idle friends (never the host's own player), kept places, silent links. */
  watchAway(match) {
    const { bots, control } = this;
    if (!bots || !control) return;
    const friends = [...this.remotes.values()].filter((r) => r.slot !== null);
    const changes = bots.watch(control.fill, new Set(friends.map((r) => r.slot)));
    for (const slot of changes.warn) {
      const r = friends.find((f) => f.slot === slot);
      if (r) this.sink.send(r.id, JSON.stringify({ t: "notice", text: `You're idle: move or a bot plays for you in ${this.mod?.AWAY.warnSeconds ?? 15} s` }));
    }
    for (const slot of changes.away) this.announce({ t: "notice", text: `${match.slots[slot]?.away?.name ?? "A player"} is away: a bot plays for them` });
    for (const slot of changes.kick) {
      const r = friends.find((f) => f.slot === slot);
      if (!r) continue;
      const name = match.slots[slot]?.away?.name ?? "A player";
      this.sink.send(r.id, JSON.stringify({ t: "reject", reason: `Removed for being idle (${this.mod?.AWAY.kickMinutes ?? 10} minutes)` }));
      this.leave(r);
      this.remotes.delete(r.id);
      this.sink.close(r.id, 500);
      this.announce({ t: "notice", text: `${name} was removed for being idle` });
    }
    if (changes.kick.length) this.rosterToAll();
    if (changes.away.length || changes.released.length) this.rosterToAll();
    const now = Date.now();
    const slept = now - this.lastWatch > 5e3 || this.hidden || now - this.pageHeardAt > 5e3;
    this.lastWatch = now;
    for (const r of friends) {
      if (slept) r.heardAt = now;
      else if (now - r.heardAt > silentLimit(r, now)) {
        const up = r.upAt !== void 0 && now - r.upAt < LINK_UP_FRESH_MS;
        console.warn(`closing ${this.match?.slots[r.slot]?.name ?? "a friend"}'s link: silent ${((now - r.heardAt) / 1e3).toFixed(0)} s${r.loaded ? "" : " (loading)"}${up ? " (connection up)" : ""}`);
        this.sink.close(r.id, 0);
        this.closed(r.id);
      }
    }
  }
  /** When watchAway last ran (ms). */
  lastWatch = Date.now();
  /** The page's tab was hidden or shown again (a hidden tab's timers wake rarely: catch up further then). */
  setHidden(hidden) {
    this.hidden = hidden;
  }
  /**
   * The bot debug view (`?botdebug=1`, host or offline: BOT_AI_PLAN.md Phase D item 4): frames a few times a second
   * while on. Not while a friend plays in the match (it shows every bot, enemies included, through walls).
   */
  botDebugOn = false;
  setBotDebug(on) {
    this.botDebugOn = on;
  }
  sendBotDebug(match) {
    for (const r of this.remotes.values()) if (r.slot !== null) return;
    this.sink.botdebug?.(match.botDebugFrame());
  }
  /** When this browser's own player last sent inputs (ms): the page is alive and passing friends' messages on. */
  pageHeardAt = Date.now();
  input(inputs) {
    this.pageHeardAt = Date.now();
    if (this.match && this.me) this.match.queueInputs(this.me.slot, inputs);
  }
  ready() {
    if (this.match && this.me) this.match.ready(this.me.slot);
  }
  /** This browser's own player spectates by choice (a bot fills the place), or joins play again. */
  spectate(on) {
    const { match, me, bots, control } = this;
    if (!match || !me || !bots || !control) return;
    if (on) {
      if (!bots.spectate(me.slot, control.fill)) return;
    } else {
      const back = bots.rejoin(me.slot, control.fill);
      if (!back) return;
      back.account = me.account;
      if (me.invulnerable) back.invulnerable = true;
      this.me = back;
    }
    this.announce({ t: "notice", text: `${me.name} ${on ? "is spectating" : "joined the game"}` }, true);
    this.rosterToAll();
  }
  /** Team switches seen (Match.teamMoved): the roster goes out again when it moves. */
  teamMoved = 0;
  /** This browser's own player asks to switch team at their next spawn (Match.switchTeam; a msg event answers). */
  switchTeam(i) {
    if (this.match && this.me) this.match.switchTeam(this.me.slot, i);
  }
  /** This browser's own player's line of text chat (the chat box): through the same gate as a friend's. */
  chatLocal(x, toTeam) {
    if (this.me) this.relayChat(this.me.slot, x, toTeam, null);
  }
  /** The team a slot plays for (null: free-for-all, or out of play spectating). */
  teamOf(slot) {
    return slot !== null && this.match?.teams ? this.match.slots[slot]?.faction ?? null : null;
  }
  /**
   * A line of text chat (docs/MULTIPLAYER_PROTOCOL.md section 29) from `slot` (a friend's link `from`, or null: this
   * browser's player): through the gate (limits, filter), then to everyone, or to the sender's team. A refused
   * line's reason goes back to the sender alone. Friends' lines pass through here and nowhere else.
   */
  relayChat(slot, raw, toTeam, from) {
    if (!this.match || this.stopped) return;
    const verdict = this.chat.say(slot, raw);
    if (!verdict.ok) {
      if (!verdict.why) return;
      const why = { t: "chat", s: CHAT_SYSTEM, x: verdict.why };
      return from === null ? this.sink.local(why) : this.sink.send(from, JSON.stringify(why));
    }
    const team = this.teamOf(slot);
    const tm = toTeam && !!team;
    const msg = { t: "chat", s: slot, x: verdict.text, ...tm ? { tm: 1 } : {} };
    if (this.me && chatHears(tm, team, this.teamOf(this.me.slot))) this.sink.local(msg);
    const text = JSON.stringify(msg);
    for (const r of this.remotes.values()) if (r.slot !== null && chatHears(tm, team, this.teamOf(r.slot))) this.sink.send(r.id, text);
  }
  /** This browser's own player's optic choices changed (pause menu → Settings → Optic): everyone gets the roster again. */
  setOptics(op) {
    if (this.match && this.me && this.match.setOptics(this.me.slot, op)) this.rosterToAll();
  }
  /** A friend spectates by choice, or joins play again. */
  friendSpectates(r, on) {
    const { match, bots, control } = this;
    if (!match || !bots || !control) return;
    const name = match.slots[r.slot]?.name ?? match.roster().find((p) => p.slot === r.slot)?.name ?? "A player";
    if (!(on ? bots.spectate(r.slot, control.fill) : bots.rejoin(r.slot, control.fill))) return;
    this.announce({ t: "notice", text: `${name} ${on ? "is spectating" : "joined the game"}` });
    this.rosterToAll();
  }
  /** What the local player would take into the next map of a chain (score and weapons). */
  carry() {
    return this.match && this.me && !this.stopped ? this.match.carryOf(this.me) : null;
  }
  /** The match's host settings now (null before it runs). */
  hostState() {
    return this.stopped ? null : this.control?.state() ?? null;
  }
  /**
   * Between matches: the page (which knows our suite) opens the vote on these maps; the scoreboard stays up while
   * everyone votes. Only during the intermission, and only once per match end.
   */
  openVote(options) {
    const { match, me } = this;
    if (!match || !me || this.stopped || this.vote || match.intermissionEnds === null || options.length < 2) return;
    this.vote = new MapVote(options.slice(0, 4), match.tick + VOTE_SECONDS * TICK_RATE, me.slot);
    match.holdIntermission(match.tick + MapVote.ticks() + TICK_RATE);
    this.voteToAll();
  }
  /**
   * Host handoff: the old host's open (or just closed) vote goes on here: the same ballot, everyone's votes on
   * their new places, the time it had left (closed: its winner, as the old host decided it, and the travel).
   */
  resumeVote(match, me, cp, placed) {
    const cv = cp.vote;
    if (!cv || match.intermissionEnds === null) return;
    const votes = cv.votes.flatMap(([i, o]) => {
      const c = placed.get(i);
      return c ? [[c.slot, o]] : [];
    });
    const won = cv.w !== void 0 ? { w: cv.w, ...cv.by ? { by: cv.by } : {} } : null;
    this.vote = MapVote.resumed(cv.o, match.tick + cv.left * TICK_RATE, me.slot, votes, won);
    match.holdIntermission(match.tick + (won ? VOTE_RESULT_SECONDS + 4 : cv.left + VOTE_RESULT_SECONDS + 1) * TICK_RATE);
  }
  /** The open vote for a checkpoint (`order`: the slots in the checkpoint's player order), or undefined. */
  voteCheckpoint(match, order) {
    const v = this.vote;
    if (!v) return void 0;
    const index = new Map(order.map((slot, i) => [slot, i]));
    const st = v.state(match.tick);
    const votes = v.ballots().flatMap(([slot, o]) => index.has(slot) ? [[index.get(slot), o]] : []);
    return { o: st.o, votes, left: st.left, ...st.w !== void 0 ? { w: st.w, ...st.by ? { by: st.by } : {} } : {} };
  }
  /** This browser's player votes (the host: its vote breaks a tie). */
  voteLocal(i) {
    if (this.me) this.castVote(this.me.slot, i);
  }
  castVote(slot, i) {
    if (this.vote?.cast(slot, i)) this.voteToAll();
  }
  voteToAll() {
    const v = this.vote;
    if (!v || !this.match) return;
    this.announce({ t: "vote", v: v.state(this.match.tick) });
    this.checkpointAt = 0;
  }
  /** Each tick of an open vote: close it on time (the page travels to the winner), a fresh count every second; over once a round starts. */
  tendVote(match, stepped) {
    const v = this.vote;
    if (stepped.some((e) => e.e === "round_start")) {
      this.vote = null;
      return this.announce({ t: "vote", v: null });
    }
    if (v.closed) return;
    match.holdIntermission(v.planned + (VOTE_RESULT_SECONDS + 1) * TICK_RATE);
    if (v.tick(match.tick, match.intermissionEnds)) {
      match.holdIntermission(match.tick + (VOTE_RESULT_SECONDS + 4) * TICK_RATE);
      this.voteToAll();
    } else if (match.tick % TICK_RATE === 0) this.voteToAll();
  }
  /** Where the map rotation goes after this match (null: nowhere, the match replays). */
  setUpNext(next) {
    this.upNext = next;
  }
  /** The host's controls (bots, skill, style, restart, end). Returns the error, if it was refused. */
  command(cmd) {
    const c = this.control;
    if (!c || this.stopped) return "The match has not started";
    if (cmd.c === "kick" || cmd.c === "ban") {
      const r2 = [...this.remotes.values()].find((x) => x.slot === cmd.slot);
      if (!r2 || r2.slot === null) return cmd.slot === this.me?.slot ? "You can't remove yourself" : "Only friends who joined can be removed (bots come and go by themselves)";
      const name = this.match?.slots[r2.slot]?.name ?? "A player";
      if (cmd.c === "ban" && r2.pk) this.banned.add(r2.pk);
      const why = cmd.reason ? `: ${cmd.reason}` : "";
      this.sink.send(r2.id, JSON.stringify({ t: "reject", reason: cmd.c === "ban" ? `You were banned from this game${why}` : `The host removed you from the game${why}` }));
      this.leave(r2);
      this.remotes.delete(r2.id);
      this.sink.close(r2.id, 500);
      this.announce({ t: "notice", text: `${name} was ${cmd.c === "ban" ? "banned" : "kicked"}` });
      this.rosterToAll();
      return null;
    }
    const r = c.apply(cmd);
    if (r.error) return r.error;
    if (r.notice) this.announce({ t: "notice", text: r.notice });
    if (cmd.c === "restart" || cmd.c === "rules") this.announce({ t: "rules", rules: c.match.rules });
    this.announce({ t: "roster", players: c.match.roster() });
    this.announce({ t: "host", state: c.state() });
    this.sendFacts();
    return null;
  }
  /** The rules in play changed by themselves (a new round began with the ones saved for it): everyone's HUD, and the host's panel, follow. */
  rulesChanged() {
    const c = this.control;
    if (!c || this.stopped) return;
    this.announce({ t: "rules", rules: c.match.rules });
    this.announce({ t: "host", state: c.state() });
    this.sendFacts();
  }
  /** Go offline: every friend is told why and disconnected, and bots take their places again. */
  dropGuests(reason) {
    const text = JSON.stringify({ t: "reject", reason });
    for (const r of [...this.remotes.values()]) {
      if (r.slot !== null) {
        this.sink.send(r.id, text);
        this.leave(r);
      }
      this.remotes.delete(r.id);
      this.sink.close(r.id, 500);
    }
    if (this.control && !this.stopped) this.announce({ t: "roster", players: this.control.match.roster() });
  }
  /** Tell everyone something ("Changing map to …"); `guestsOnly` when the page has shown it to its player already. */
  notice(text, guestsOnly = false) {
    this.announce({ t: "notice", text }, guestsOnly);
  }
  /** A friend's link opened (Host game). Before the match runs, what they say waits for it. */
  open(id, zip = false) {
    if (this.stopped || this.opts.test) return this.sink.close(id, 0);
    this.remotes.set(id, { id, slot: null, early: this.match ? null : [], stream: new SnapshotStream(), heardAt: Date.now() });
    if (zip) this.sink.compress?.(id);
  }
  /** Text from a friend's link. */
  message(id, text) {
    const r = this.remotes.get(id);
    const { match, bots, control } = this;
    if (!r) return;
    r.heardAt = Date.now();
    if (r.early || !match || !bots || !control) return void (r.early && r.early.length < MAX_EARLY_MESSAGES && r.early.push(text));
    const msg = parseClientMessage(text);
    if (!msg) return;
    if (msg.t === "hello" && r.slot === null) {
      if (msg.protocol !== PROTOCOL_VERSION) {
        this.sink.send(id, JSON.stringify({ t: "reject", reason: `protocol ${msg.protocol} unsupported (host speaks ${PROTOCOL_VERSION})` }));
        return this.drop(id);
      }
      if (msg.pk && (this.banned.has(msg.pk) || this.banned.has(handoffKey(`pk:${msg.pk}`)))) {
        this.sink.send(id, JSON.stringify({ t: "reject", reason: "You were banned from this game" }));
        return this.drop(id);
      }
      r.pk = msg.pk;
      if (this.guests >= BROWSER_HOST_MAX_GUESTS) {
        this.sink.send(id, JSON.stringify({ t: "reject", reason: `match full (a player-hosted game takes up to ${BROWSER_HOST_MAX_GUESTS} friends)` }));
        return this.drop(id);
      }
      if (!this.joins.allow("all")) {
        this.sink.send(id, JSON.stringify({ t: "reject", reason: "Too many people are joining right now: try again in a minute" }));
        return this.drop(id);
      }
      const name = r.account?.name ?? joinName(msg.name);
      const key = r.account ? `sub:${r.account.sub}` : msg.pk ? `pk:${msg.pk}` : null;
      const old = key ? [...this.remotes.values()].find((o) => o !== r && o.slot !== null && (o.account ? `sub:${o.account.sub}` : o.pk ? `pk:${o.pk}` : null) === key) : void 0;
      if (old) {
        console.warn(`${name}'s new link replaces their old one`);
        this.remotes.delete(old.id);
        bots.hold(old.slot, "dropped", key, control.fill);
        this.sink.guest(old.id, null);
        this.sink.close(old.id, 0);
      }
      const back = key ? bots.reclaim(key, name) ?? bots.reclaim(handoffKey(key), name) : null;
      const people = match.combatants().filter((c) => c.kind === "human").length + match.spectatorCount;
      const most = Math.max(this.cap, control.fill);
      if (!back && people >= most) {
        this.sink.send(id, JSON.stringify({ t: "reject", reason: `match full (${this.map.metadata.name} takes ${most} players in this mode)` }));
        return this.drop(id);
      }
      const player = back ?? bots.join(name, msg.look, control.fill, msg.party);
      if (!player) {
        this.sink.send(id, JSON.stringify({ t: "reject", reason: "match full" }));
        return this.drop(id);
      }
      r.slot = player.slot;
      if (msg.rx !== void 0) player.rankPoints = msg.rx;
      player.emblem = msg.em;
      player.title = msg.tt;
      match.setOptics(player.slot, msg.op);
      player.account = !!r.account?.name;
      this.sink.guest(id, player.slot);
      this.sink.send(id, JSON.stringify({ t: "welcome", protocol: PROTOCOL_VERSION, slot: player.slot, maxSlots: MAX_PLAYER_SLOTS, tickRate: TICK_RATE, snapshotInterval: SNAPSHOT_INTERVAL_TICKS, map: this.map, rules: match.rules, sc: match.scenario.fullState(), spectate: 1, ts: 1, ch: 1 }));
      if (back) this.announce({ t: "notice", text: `${name} is back` });
      this.rosterToAll();
      if (this.vote) this.sink.send(id, JSON.stringify({ t: "vote", v: this.vote.state(match.tick) }));
      if (this.successorSent) this.sink.send(id, this.successorSent);
    } else if (msg.t === "input" && r.slot !== null) {
      if (bots.input(r.slot, msg.inputs)) {
        this.announce({ t: "notice", text: `${match.slots[r.slot]?.name ?? "A player"} is back` });
        this.rosterToAll();
      }
    } else if (msg.t === "spectate" && r.slot !== null) this.friendSpectates(r, msg.on);
    else if (msg.t === "team" && r.slot !== null) match.switchTeam(r.slot, msg.i);
    else if (msg.t === "optics" && r.slot !== null) {
      if (match.setOptics(r.slot, msg.op)) this.rosterToAll();
    } else if (msg.t === "vote" && r.slot !== null) this.castVote(r.slot, msg.i);
    else if (msg.t === "chat" && r.slot !== null) this.relayChat(r.slot, msg.x, msg.tm === 1, id);
    else if (msg.t === "ready" && r.slot !== null) {
      r.loaded = true;
      match.ready(r.slot);
    } else if (msg.t === "ping") {
      if (msg.rtt !== void 0) r.rtt = msg.rtt;
      this.sink.send(id, JSON.stringify({ t: "pong", id: msg.id, ct: msg.ct }));
    } else if (msg.t === "standby" && r.slot !== null) this.standingBy(r, msg.code);
    else if ((msg.t === "host" || msg.t === "admin") && r.slot !== null) this.sink.send(id, JSON.stringify({ t: "host", state: null, error: "Only the host can change the match" }));
  }
  /** A friend's link closed: a bot plays their place, kept a while for them to reconnect (or, with no key, takes it over). */
  /** The page saw this friend's connection up (every few seconds): a silent friend with it up gets longer (FRIEND_STALLED_SILENT_MS). */
  linkUp(id) {
    const r = this.remotes.get(id);
    if (r) r.upAt = Date.now();
  }
  closed(id) {
    const r = this.remotes.get(id);
    if (!r) return;
    this.remotes.delete(id);
    if (r.slot === null || this.stopped || !this.control) return;
    this.chat.forget(r.slot);
    if (this.vote?.forget(r.slot)) this.voteToAll();
    this.control.bots.hold(r.slot, "dropped", r.account ? `sub:${r.account.sub}` : r.pk ? `pk:${r.pk}` : null, this.control.fill);
    this.sink.guest(r.id, null);
    this.rosterToAll();
  }
  /**
   * Host handoff: the friend named to take over (asked to stand by until `code` comes back), when they were
   * asked, and since when they've been ready (their code came).
   */
  successor = null;
  /**
   * A friend with a clearly better connection, asked to stand by to replace a successor that is ready: the
   * successor stays named until they answer, so the match is never without one in between.
   */
  candidate = null;
  /** Friends who were asked and never answered (they aren't asked again), and everyone asked. */
  passedOver = /* @__PURE__ */ new Set();
  asked = /* @__PURE__ */ new Set();
  checkpointAt = 0;
  /** The successor message friends were last sent ('' before any). */
  successorSent = "";
  /** The game browser listing (the page tells us), for the successor to carry on. */
  listing = null;
  /** The page listed (or unlisted) the match in the game browser. */
  setListing(listing) {
    this.listing = listing;
  }
  /** A friend's key as the match holds places by it: their account, else their browser key. */
  keyOf(r) {
    return r.account ? `sub:${r.account.sub}` : r.pk ? `pk:${r.pk}` : null;
  }
  /**
   * Once a second with friends in: keep one of them named successor (the best connection, asked to stand
   * by first), tell everyone who it is and its code, and send it a fresh checkpoint every few seconds.
   */
  tendSuccessor(match) {
    const now = Date.now();
    const friends = [...this.remotes.values()].filter((r) => r.slot !== null && !match.slots[r.slot]?.away);
    let s = this.successor;
    const current2 = s ? friends.find((r) => r.id === s.id) : void 0;
    if (s && !current2) s = null;
    if (s && !s.code && now - s.askedAt > STANDBY_ANSWER_SECONDS * 1e3) {
      this.passedOver.add(s.id);
      s = null;
    }
    let c = this.candidate;
    if (c && (!friends.some((r) => r.id === c.id) || now - c.askedAt > STANDBY_ANSWER_SECONDS * 1e3)) {
      this.passedOver.add(c.id);
      c = null;
    }
    const rtt = (r) => r.rtt ?? 999;
    const best = friends.filter((r) => !this.passedOver.has(r.id)).sort((a, b) => rtt(a) - rtt(b) || a.id - b.id)[0];
    if (!s && c) {
      s = { id: c.id, code: null, askedAt: c.askedAt, since: 0 };
      c = null;
    } else if (!s && best) {
      s = { id: best.id, code: null, askedAt: now, since: 0 };
      this.ask(best.id);
    } else if (s?.code && current2 && best && !c && best.id !== s.id && rtt(best) + 80 < rtt(current2) && rtt(best) < rtt(current2) * 0.6 && now - s.since >= SUCCESSOR_KEEP_SECONDS * 1e3) {
      c = { id: best.id, askedAt: now };
      this.ask(best.id);
    }
    this.candidate = c;
    this.successor = s;
    this.announceSuccessor();
    this.sendFacts();
    if (s?.code && now - this.checkpointAt >= CHECKPOINT_EVERY_SECONDS * 1e3) this.sendCheckpoint();
  }
  /**
   * A friend asked to stand by answered with its code: it's the successor now. A late answer (we'd moved on
   * to asking someone else) still counts while nobody else is ready. Friends never asked are ignored.
   */
  standingBy(r, code) {
    const s = this.successor;
    if (!this.asked.has(r.id) || r.slot === null || !isJoinCode(code)) return;
    const replacing = this.candidate?.id === r.id;
    if (s?.code && s.id !== r.id && !replacing) return;
    if (replacing) this.candidate = null;
    this.passedOver.delete(r.id);
    this.successor = { id: r.id, code, askedAt: s?.id === r.id ? s.askedAt : Date.now(), since: s?.id === r.id && s.code === code ? s.since : Date.now() };
    this.announceSuccessor();
    this.sendFacts();
    this.sendCheckpoint();
  }
  /** Ask a friend to stand by (open a join code of their own to take the match over on). */
  ask(id) {
    this.asked.add(id);
    this.sink.send(id, JSON.stringify({ t: "standby" }));
  }
  /** Tell every friend who takes over (and where), when that changes. */
  announceSuccessor() {
    const s = this.successor;
    const r = s?.code ? this.remotes.get(s.id) : void 0;
    const msg = s?.code && r && r.slot !== null ? { t: "successor", code: s.code, slot: r.slot, name: this.match?.slots[r.slot]?.name ?? "A player" } : { t: "successor", code: "" };
    const text = JSON.stringify(msg);
    if (text === this.successorSent || !this.successorSent && !s?.code) return;
    this.successorSent = text;
    for (const g of this.remotes.values()) if (g.slot !== null) this.sink.send(g.id, text);
  }
  /** The match as it stands, to the successor only. */
  sendCheckpoint() {
    const s = this.successor;
    const r = s ? this.remotes.get(s.id) : void 0;
    if (!s?.code || !r || r.slot === null) return;
    const cp = this.checkpoint(r.slot);
    if (!cp) return;
    this.checkpointAt = Date.now();
    this.sink.send(r.id, JSON.stringify({ t: "checkpoint", cp }));
  }
  /** A checkpoint of the match for a successor at `successor` (net/handoff.ts): people by hashed key only. */
  checkpoint(successor) {
    const { match, control, bots, me } = this;
    if (!match || !control || !bots || this.stopped) return null;
    const keys2 = /* @__PURE__ */ new Map();
    for (const r of this.remotes.values()) {
      const key = r.slot !== null ? this.keyOf(r) : null;
      if (key) keys2.set(r.slot, key);
    }
    const keyOf2 = (c) => {
      const key = keys2.get(c.slot) ?? (c === me ? this.opts.selfKey : c.away?.key) ?? null;
      return key ? handoffKey(key) : null;
    };
    const teams = match.mode ? [...match.mode.teamScores()] : void 0;
    return {
      v: 1,
      map: this.map.metadata.id,
      rules: match.rules,
      phase: match.phase,
      timeLeft: match.timeLeftSeconds(),
      fill: control.fill,
      skill: bots.skill.id,
      ...teams?.length ? { teams } : {},
      players: match.checkpointPlayers(keyOf2, successor),
      .../* @__PURE__ */ ((squads) => squads ? { squads } : {})(match.checkpointSquads()),
      .../* @__PURE__ */ ((vote) => vote ? { vote } : {})(this.voteCheckpoint(match, match.combatants().map((c) => c.slot))),
      ...this.banned.size ? { banned: [...this.banned].map((k) => k.startsWith("h:") ? k : handoffKey(`pk:${k}`)) } : {},
      ...this.listing ? { listing: { name: this.listing.name } } : {}
    };
  }
  /** The page checked a friend's account ticket (their hello follows). */
  verified(id, sub, name) {
    const r = this.remotes.get(id);
    if (r && r.slot === null) r.account = { sub, ...name ? { name } : {} };
  }
  /** Friends playing in this match. */
  get guests() {
    return [...this.remotes.values()].filter((r) => r.slot !== null).length;
  }
  stop() {
    if (this.stopped) return;
    this.stopped = true;
    clearTimeout(this.timer);
    this.detachShots?.();
    this.detachShots = null;
    this.match?.destroy();
  }
  /** Test hook: run `src` (a function's source) against the match: `(match, me, arg, module) => …`. */
  evaluate(src, arg) {
    if (!this.match) throw new Error("The match has not started");
    const fn = new Function(`return (${src})`)();
    return fn(this.match, this.me, arg, this.mod);
  }
  /** The range's weapon picker (game/rangePicker.ts): this browser's player holds `id` now and from each spawn, in place of the last one picked. Ranges only. */
  hand(id) {
    if (!this.opts.range || !this.me || !this.match) return;
    this.match.holdOnSpawn(this.me, id, true);
  }
  /** Test hook: hand the local player a weapon, full. */
  give(id) {
    const me = this.me;
    if (!me) return;
    const def = getWeapon(id);
    me.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: def.alt?.max ?? 0 });
    me.current = weaponCode(def);
    me.raiseTicks = 0;
  }
  drop(id) {
    this.remotes.delete(id);
    this.sink.close(id, 0);
  }
  leave(r) {
    if (r.slot !== null) this.chat.forget(r.slot);
    if (r.slot !== null && this.control && !this.stopped) this.control.bots.leave(r.slot, this.control.fill);
    r.slot = null;
    this.sink.guest(r.id, null);
  }
  rosterToAll() {
    if (this.match) this.announce({ t: "roster", players: this.match.roster() });
  }
  /** Notices, rosters and the host's settings: to this player, and (except the settings) to every friend. */
  announce(msg, guestsOnly = false) {
    if (!guestsOnly) this.sink.local(msg);
    if (msg.t === "host") return;
    const text = JSON.stringify(msg);
    for (const r of this.remotes.values()) if (r.slot !== null) this.sink.send(r.id, text);
  }
  /** Binary snapshots' buffers back from the page (sinkTo writes the next ones into them). */
  snapshotBuffers(bufs) {
    this.sink.recycle?.(bufs);
  }
  /** The page could not read a binary snapshot: objects from now on. */
  snapshotObjects() {
    this.sink.objectsOnly?.();
  }
  sendFacts() {
    const c = this.control;
    if (!c || !this.match || !this.me || this.stopped) return;
    const facts = { state: c.state(), rules: this.match.rules, carry: this.match.carryOf(this.me), ...this.successor?.code ? { successor: this.successor.id } : {} };
    const key = JSON.stringify(facts);
    if (key === this.factsSent) return;
    this.factsSent = key;
    this.sink.facts(facts);
  }
}
function sinkTo(post, opts = {}) {
  const zips = /* @__PURE__ */ new Map();
  let binary = opts.snap === SNAPSHOT_BINARY_VERSION ? new SnapshotBinaryEncoder() : null;
  return {
    local: (msg) => {
      if (binary && msg.t === "snapshot") {
        const b = binary.encode(msg);
        if (b) return post({ k: "snap", b }, [b]);
        console.warn(`binary snapshots off: ${binary.failed}`);
        binary = null;
      }
      post({ k: "local", msg });
    },
    recycle: (bufs) => {
      if (binary) for (const b of bufs) binary.recycle(b);
    },
    objectsOnly: () => void (binary = null),
    send: (id, text) => {
      const zip = zips.get(id);
      if (!zip) return post({ k: "send", id, text });
      const t0 = performance.now();
      const pieces = zip.pieces(text);
      simWake.zipMs += performance.now() - t0;
      simWake.zipChars += text.length;
      post({ k: "bytes", id, pieces }, pieces.map((p) => p.buffer));
    },
    compress: (id) => void zips.set(id, new Zipper()),
    close: (id, delay) => {
      zips.delete(id);
      post({ k: "close", id, delay });
    },
    guest: (id, slot) => post({ k: "guest", id, slot }),
    facts: (facts) => post({ k: "facts", facts }),
    botdebug: (f) => post({ k: "botdebug", f })
  };
}
function dispatchToHost(host, m, post) {
  switch (m.k) {
    case "propshape":
      return offerPropMesh(m.file, { positions: m.positions, indices: m.indices });
    case "input":
      return host.input(m.inputs);
    case "ready":
      return host.ready();
    case "spectate":
      return host.spectate(m.on);
    case "team":
      return host.switchTeam(m.i);
    case "optics":
      return host.setOptics(m.op);
    case "chat":
      return host.chatLocal(m.x, m.tm === 1);
    case "cmd": {
      const error = host.command(m.cmd);
      if (error) post({ k: "local", msg: { t: "host", state: host.hostState(), error } });
      return;
    }
    case "upnext":
      return host.setUpNext(m.next);
    case "voteopen":
      return host.openVote(m.options);
    case "vote":
      return host.voteLocal(m.i);
    case "drop":
      return host.dropGuests(m.reason);
    case "notice":
      return host.notice(m.text, m.guestsOnly);
    case "open":
      return host.open(m.id, m.zip);
    case "msg":
      return host.message(m.id, m.text);
    case "verified":
      return host.verified(m.id, m.sub, m.name);
    case "closed":
      return host.closed(m.id);
    case "up":
      return host.linkUp(m.id);
    case "hidden":
      return host.setHidden(m.v);
    case "listing":
      return host.setListing(m.listing);
    case "give":
      return host.give(m.id);
    case "hand":
      return host.hand(m.id);
    case "botdebug":
      return host.setBotDebug(m.on);
    case "eval":
      try {
        post({ k: "eval", req: m.req, ok: true, value: host.evaluate(m.src, m.arg) });
      } catch (err) {
        post({ k: "eval", req: m.req, ok: false, error: err.message });
      }
      return;
    case "stop":
      return host.stop();
    case "snapbufs":
      return host.snapshotBuffers(m.bufs);
    case "snapobjects":
      return host.snapshotObjects();
    case "warm":
    case "warmnav":
      return;
  }
}
const INTERP_DELAY_TICKS = 6;
const BUFFER_TICKS = TICK_RATE * 2;
const INTERP_KEEPS_SNAPSHOTS = Math.ceil(BUFFER_TICKS / SNAPSHOT_INTERVAL_TICKS) + 1;
const CLOCK_GAIN = 0.05;
const CLOCK_RESYNC_TICKS = 6;
const EXTRAPOLATE_TICKS = 5;
const LATE_RUN_RESYNC = 12;
class Interpolator {
  frames = [];
  latestTick = 0;
  /** Smoothed server tick minus local time in ticks (null before the first snapshot). */
  clockOffset = null;
  /** Snapshots in a row that came far later than the estimate. */
  lateRun = 0;
  /** `hold`: slots left out of this snapshot to save bandwidth; they are drawn from the frames that had them. */
  push(tick, players, projectiles = [], hold, now = performance.now()) {
    if (tick <= this.latestTick && this.frames.length) return;
    if (perfOn("netgarbage")) {
      const byslot = /* @__PURE__ */ new Map();
      for (const p of players) byslot.set(p.s, p);
      const shots = /* @__PURE__ */ new Map();
      for (const q of projectiles) shots.set(q[0], [q[1], q[2], q[3], q[4] ?? 0, q[5] ?? -1]);
      const frame = { tick, players: byslot, projectiles: shots };
      if (hold?.length) frame.hold = new Set(hold);
      this.frames.push(frame);
    } else this.frames.push({ tick, players: new Map(players.map((p) => [p.s, p])), projectiles: new Map(projectiles.map(([id, x, y, z, v, owner]) => [id, [x, y, z, v ?? 0, owner ?? -1]])), ...hold?.length ? { hold: new Set(hold) } : {} });
    this.latestTick = tick;
    const offset = tick - now / 1e3 * TICK_RATE;
    const late = this.clockOffset !== null && offset < this.clockOffset - CLOCK_RESYNC_TICKS;
    this.lateRun = late ? this.lateRun + 1 : 0;
    if (this.clockOffset === null || offset > this.clockOffset + CLOCK_RESYNC_TICKS || this.lateRun > LATE_RUN_RESYNC) {
      if (netProbe.on && this.clockOffset !== null) netProbe.resyncs++;
      this.clockOffset = offset;
      this.lateRun = 0;
    } else if (!late) this.clockOffset += (offset - this.clockOffset) * CLOCK_GAIN;
    while (this.frames.length > 2 && this.frames[0].tick < tick - BUFFER_TICKS) this.frames.shift();
  }
  /** The (fractional) server tick remote players are currently drawn at. Sent with inputs for lag compensation. */
  renderTick(now = performance.now()) {
    if (!this.frames.length) return 0;
    return Math.min(this.drawTick(now), this.latestTick);
  }
  /** The tick players are drawn at: renderTick, but allowed a little past the newest snapshot. */
  drawTick(now) {
    const estServerTick = now / 1e3 * TICK_RATE + (this.clockOffset ?? this.latestTick);
    const tick = Math.min(estServerTick - INTERP_DELAY_TICKS, this.latestTick + EXTRAPOLATE_TICKS);
    if (now >= this.lastDraw.at) this.lastDraw = { at: now, tick: Math.max(tick, this.lastDraw.tick) };
    return Math.min(this.lastDraw.tick, this.latestTick + EXTRAPOLATE_TICKS);
  }
  lastDraw = { at: -Infinity, tick: -Infinity };
  /** The two buffered frames around `renderTick` and the blend factor between them. */
  bracket(renderTick) {
    let a = this.frames[0];
    let b = a;
    for (const f of this.frames) {
      if (f.tick <= renderTick) a = f;
      if (f.tick >= renderTick) {
        b = f;
        break;
      }
      b = f;
    }
    const span = b.tick - a.tick;
    return { a, b, t: span > 0 ? Math.max(0, Math.min(1, (renderTick - a.tick) / span)) : 1 };
  }
  /** Interpolated projectile positions by ID. */
  sampleProjectiles(now = performance.now()) {
    const out = /* @__PURE__ */ new Map();
    if (!this.frames.length) return out;
    const { a, b, t } = this.bracket(this.renderTick(now));
    for (const [id, pb] of b.projectiles) {
      const pa = a.projectiles.get(id) ?? pb;
      out.set(id, [pa[0] + (pb[0] - pa[0]) * t, pa[1] + (pb[1] - pa[1]) * t, pa[2] + (pb[2] - pa[2]) * t, pb[3], pb[4]]);
    }
    return out;
  }
  sample(now = performance.now()) {
    if (!this.frames.length) return [];
    const drawTick = this.drawTick(now);
    const renderTick = Math.min(drawTick, this.latestTick);
    let a = this.frames[0];
    let b = a;
    for (const f of this.frames) {
      if (f.tick <= renderTick) a = f;
      if (f.tick >= renderTick) {
        b = f;
        break;
      }
      b = f;
    }
    const n = this.frames.length;
    if (netProbe.on) {
      netProbe.sampled++;
      if (drawTick > this.latestTick) netProbe.extrapolated++;
    }
    if (drawTick > this.latestTick && n > 1) {
      a = this.frames[n - 2];
      b = this.frames[n - 1];
    }
    const span = b.tick - a.tick;
    const t = span > 0 ? Math.max(0, Math.min(1 + EXTRAPOLATE_TICKS / span, (drawTick - a.tick) / span)) : 1;
    const out = [];
    const last = this.frames[this.frames.length - 1];
    const held = last.hold || b.hold ? [...last.players.keys(), ...last.hold ?? []].filter((slot) => !b.players.has(slot)) : [];
    const pairs = [];
    for (const [slot, pb] of b.players) {
      if (a !== b && a.hold?.has(slot)) held.push(slot);
      else pairs.push([slot, a.players.get(slot), pb, t]);
    }
    for (const slot of held) {
      let f0;
      let fa;
      let fb;
      for (const f of this.frames) {
        if (!f.players.has(slot)) continue;
        if (f.tick <= renderTick) {
          f0 = fa;
          fa = f;
        } else {
          fb = f;
          break;
        }
      }
      if (!fb && fa && f0) {
        const gap = fa.tick - f0.tick;
        pairs.push([slot, f0.players.get(slot), fa.players.get(slot), gap > 0 ? Math.min(2, (renderTick - f0.tick) / gap) : 1]);
        continue;
      }
      if (netProbe.on && !fb) netProbe.frozen++;
      const pa = (fa ?? fb)?.players.get(slot);
      const pb = (fb ?? fa)?.players.get(slot);
      if (!pa || !pb) continue;
      const span2 = fa && fb ? fb.tick - fa.tick : 0;
      pairs.push([slot, pa, pb, span2 > 0 ? Math.max(0, Math.min(1, (renderTick - fa.tick) / span2)) : 1]);
    }
    for (const [slot, pa, pb, t2] of pairs) {
      const jumped = pa ? Math.hypot(pb.p[0] - pa.p[0], pb.p[1] - pa.p[1], pb.p[2] - pa.p[2]) > 6 : false;
      const blend = pa && pa.alive === pb.alive && !jumped ? t2 : 1;
      const from = blend === 1 || !pa ? pb : pa;
      out.push({
        slot,
        x: from.p[0] + (pb.p[0] - from.p[0]) * blend,
        y: from.p[1] + (pb.p[1] - from.p[1]) * blend,
        z: from.p[2] + (pb.p[2] - from.p[2]) * blend,
        yaw: from.yaw + angleDelta(from.yaw, pb.yaw) * blend,
        pitch: from.pitch + (pb.pitch - from.pitch) * blend,
        alive: pb.alive === 1,
        grounded: pb.g === 1,
        ...pb.sn ? { stance: pb.sn } : {},
        ...pb.sr ? { sprinting: true } : {},
        ...pb.sd ? { sliding: true } : {},
        ...pb.dg ? { dodge: pb.dg[0] === 2 ? 2 : 1, dodgeTicks: from.dg && from.dg[0] === pb.dg[0] && from.dg[1] <= pb.dg[1] ? from.dg[1] + (pb.dg[1] - from.dg[1]) * blend : pb.dg[1] * blend } : {},
        ...(from.ln ?? 0) || pb.ln ? { lean: (from.ln ?? 0) + ((pb.ln ?? 0) - (from.ln ?? 0)) * blend } : {},
        ...pb.zm ? { scoped: true } : {},
        ...pb.dw ? { pair: true } : {},
        ...pb.oh ? { shield: weaponByCode(pb.oh) } : {},
        ...pb.sb ? { shieldUp: true } : {},
        ...pb.sw !== void 0 ? { shieldLeft: pb.sw } : {},
        ...pb.em ? { emote: true } : {},
        ...pb.ch ? { chute: pb.ch } : {},
        ...pb.zl ? { zip: pb.zl[0], zipSpeed: Math.abs(pb.zl[2]) } : {},
        weapon: pb.w,
        powerups: pb.pu,
        status: pb.fx ?? 0,
        state: pb.st
      });
    }
    return out;
  }
}
let keys = null;
let fetchedAt = 0;
const seen = /* @__PURE__ */ new Map();
function hubKeys(force = false) {
  if (!keys || force && Date.now() - fetchedAt > 3e4) {
    fetchedAt = Date.now();
    const url = hubApi("ticket-keys");
    keys = url ? fetch(url, { signal: AbortSignal.timeout(6e3) }).then((r) => r.ok ? r.json() : { keys: [] }).then((j) => new Map((j.keys ?? []).flatMap((k) => typeof k.kid === "string" && typeof k.x === "string" && k.x.length < 100 ? [[k.kid, k.x]] : []))).catch(() => /* @__PURE__ */ new Map()) : Promise.resolve(/* @__PURE__ */ new Map());
  }
  return keys;
}
const unb64 = (s) => {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
};
async function checkTicket(ticket, code) {
  if (typeof ticket !== "string" || ticket.length > 1e3 || typeof crypto === "undefined" || !crypto.subtle) return null;
  const [body, sig] = ticket.split(".");
  if (!body || !sig) return null;
  let claims;
  try {
    claims = JSON.parse(new TextDecoder().decode(unb64(body)));
  } catch {
    return null;
  }
  if (typeof claims.kid !== "string" || typeof claims.sub !== "string" || !claims.sub || claims.sub.length > 128) return null;
  if (claims.code !== code || typeof claims.exp !== "number" || claims.exp * 1e3 < Date.now() || typeof claims.jti !== "string") return null;
  if (claims.name !== void 0 && !(typeof claims.name === "string" && /^[A-Za-z0-9][A-Za-z0-9_.-]{2,15}$/.test(claims.name))) return null;
  let x = (await hubKeys()).get(claims.kid);
  if (!x) x = (await hubKeys(true)).get(claims.kid);
  if (!x) return null;
  try {
    const key = await crypto.subtle.importKey("jwk", { kty: "OKP", crv: "Ed25519", x }, { name: "Ed25519" }, false, ["verify"]);
    if (!await crypto.subtle.verify({ name: "Ed25519" }, key, unb64(sig), new TextEncoder().encode(body))) return null;
  } catch {
    return null;
  }
  const now = Date.now();
  for (const [j, exp] of seen) if (exp * 1e3 < now) seen.delete(j);
  if (seen.has(claims.jti)) return null;
  seen.set(claims.jti, claims.exp);
  return { sub: claims.sub, ...typeof claims.name === "string" ? { name: claims.name } : {} };
}
function helloTicket(text) {
  if (text.length > 4096 || !text.includes('"ticket"')) return null;
  try {
    const m = JSON.parse(text);
    return m.t === "hello" && typeof m.ticket === "string" ? m.ticket : null;
  } catch {
    return null;
  }
}
class PlayTracker {
  constructor(now = () => Date.now()) {
    this.now = now;
  }
  now;
  open = /* @__PURE__ */ new Map();
  /** Finished stays by account: the time played, and whether any lasted past EARLY_QUIT_MINUTES. */
  done = /* @__PURE__ */ new Map();
  /** A friend's link (`id`) proved this account. */
  joined(id, sub) {
    this.open.set(id, { sub, from: this.now() });
  }
  /** Signed-in friends still in: their link, account and since when (ms; a host's vouch at a match's end, Phase 4 of player profiles). */
  stays() {
    return [...this.open].map(([id, s]) => ({ id, sub: s.sub, from: s.from }));
  }
  /** A friend's link closed. */
  left(id) {
    const s = this.open.get(id);
    if (!s) return;
    this.open.delete(id);
    this.add(s.sub, this.now() - s.from);
  }
  add(sub, ms2) {
    const d = this.done.get(sub) ?? { ms: 0, stayed: false };
    d.ms += ms2;
    d.stayed ||= ms2 >= EARLY_QUIT_MINUTES * 6e4;
    this.done.set(sub, d);
  }
  /**
   * The report as the match ends: everyone still in stops now. `host`: the host's own account (signed in) and when
   * the match started. Reading it closes every stay (a tracker reports once).
   */
  report(code, contentHash, host) {
    const t = this.now();
    for (const id of [...this.open.keys()]) this.left(id);
    if (host) this.add(host.sub, t - host.since);
    const players = [...this.done].slice(0, MAX_REPORTED_PLAYERS).map(([sub, d]) => ({ sub, minutes: Math.round(d.ms / 6e4 * 10) / 10, early: !d.stayed }));
    this.done.clear();
    return { code, contentHash, players };
  }
}
const SIM_KEY = "tiletrigger.sim";
const SNAPSHOT_RING = INTERP_KEEPS_SNAPSHOTS + 11;
const RETURN_BUFFERS = 4;
const LINK_UP_EVERY_MS = 2e3;
function simThreadWanted() {
  if (typeof Worker === "undefined") return "main";
  try {
    if (new URLSearchParams(location.search).get("sim") === "main") return "main";
    if (localStorage.getItem(SIM_KEY) === "main") return "main";
  } catch {
  }
  return "worker";
}
let spare = null;
function newSimWorker() {
  return new Worker(new URL(
    /* @vite-ignore */
    "/assets/simWorker-C66LzbEA.js",
    import.meta.url
  ), { type: "module", name: "match" });
}
function prewarmSimWorker(next) {
  if (spare && next) return void spare.postMessage({ k: "warmnav", map: next.map, rules: next.rules });
  if (spare || simThreadWanted() !== "worker") return;
  try {
    const w = newSimWorker();
    w.onerror = () => {
      w.terminate();
      if (spare === w) spare = null;
    };
    w.postMessage({ k: "warm" });
    if (next) w.postMessage({ k: "warmnav", map: next.map, rules: next.rules });
    spare = w;
  } catch {
    spare = null;
  }
}
class LocalTransport {
  constructor(map, opts) {
    this.map = map;
    this.opts = opts;
  }
  map;
  opts;
  label = "local";
  rttMs = 0;
  bytesIn = 0;
  /** Time from start() to the welcome message, for the TEST transition budget. */
  startupMs = 0;
  /** Where the match runs (known once started). */
  thread = null;
  stopped = false;
  worker;
  /** Stops handing the match's worker prop models' triangles (bullets' shot shapes). */
  stopShapeFeed = null;
  inThread;
  /** What we've told the host before it existed (and, with a worker, until it welcomed us: replayed if it fails). */
  early = [];
  welcomed = false;
  facts = null;
  /** Friends playing in this match (Host game), by the id the host knows them by. */
  links = /* @__PURE__ */ new Map();
  nextLink = 1;
  /** Friends were sent `travel`: give it time to arrive before their links close. */
  departing = false;
  /** Every few seconds: which friends' links are up (the match gives a stalled friend longer: MatchHost.linkUp). */
  upTimer;
  evals = /* @__PURE__ */ new Map();
  nextEval = 1;
  onVisibility;
  onMessage;
  onBotDebug;
  onClose;
  /** With the match in a worker: a page that fell behind handles the snapshots waiting for it as one. */
  snapshots;
  /** With the match in a worker: reads its binary snapshots (asked for in `start`; `?perfoff=snapbin` asks for objects). */
  decoder;
  /** Buffers of snapshots read, on their way back to the worker. */
  spent = [];
  /** Binary snapshots read (perf runs and tests: `window.__sim.binary`). */
  binarySnapshots = 0;
  /**
   * The in-game bot debug view (`?botdebug=1`, host or offline: game/botDebugView.ts): frames from the match a few
   * times a second while `onFrame` is given; null turns it off.
   */
  botDebug(onFrame) {
    this.onBotDebug = onFrame ?? void 0;
    if (this.worker || this.inThread) this.toHost({ k: "botdebug", on: !!onFrame });
  }
  /** A browser test's deterministic match (testMode.ts): offline only. */
  get testMode() {
    return !!this.opts.test;
  }
  /** What the local player would take into the next map of a chain (score and weapons), or null before the match runs. */
  carry() {
    if (this.stopped) return null;
    return this.inThread ? this.inThread.carry() : this.facts?.carry ?? null;
  }
  /**
   * How many people can play: friends take bots' places up to the match's size,
   * and the host's browser takes BROWSER_HOST_MAX_GUESTS friends at most (its upload carries their snapshots).
   */
  get capacity() {
    return Math.max(1, Math.min(this.facts?.state.fill ?? this.opts.botFill, MAX_PLAYER_SLOTS, 1 + BROWSER_HOST_MAX_GUESTS));
  }
  /** The match's host settings now (null before it runs). */
  hostState() {
    return this.stopped ? null : this.facts?.state ?? null;
  }
  /** The rules the match plays now (the host may have changed team sizes and bot style), or null before it runs. */
  liveRules() {
    return this.stopped ? null : this.facts?.rules ?? null;
  }
  /**
   * The host runs the match (this browser's player: offline, or Host game).
   * A map change is the session's (it restarts the match on the new map);
   * everything else happens there, live. A refused command comes back as a
   * `host` message with its error. Friends can't: their commands are refused.
   */
  host(cmd) {
    if (this.stopped || !this.facts) return "The match has not started";
    this.toHost({ k: "cmd", cmd });
    return null;
  }
  /** Where the map rotation (kept by the page) goes after this match: the end-of-match scoreboard says so to everyone. */
  setUpNext(next) {
    this.toHost({ k: "upnext", next });
  }
  /** Go offline: every friend is told why and disconnected, and bots take their places again (the match carries on). */
  dropGuests(reason) {
    this.toHost({ k: "drop", reason });
  }
  /**
   * The game browser listing (or none): if the match is handed on, the successor lists it under the same name.
   * Its ID and secret stay on this page until we leave: then the successor gets them with its goodbye (sayGoodbye).
   */
  setListing(listing) {
    this.listing = listing?.id && listing.secret ? { id: listing.id, secret: listing.secret } : null;
    this.toHost({ k: "listing", listing: listing ? { name: listing.name } : null });
  }
  listing = null;
  /** Tell everyone the map is about to change ("Changing map to …"). */
  notice(text) {
    if (!this.stopped) this.onMessage?.({ t: "notice", text });
    this.toHost({ k: "notice", text, guestsOnly: true });
  }
  /** Host game, map change: friends get `travel` and reconnect by themselves to the same join code, where the next match lets them in. */
  travelGuests(mapName) {
    const text = JSON.stringify({ t: "travel", map: mapName });
    for (const r of this.links.values()) if (r.slot !== null) r.link.send(text);
    this.departing = true;
  }
  /**
   * This host is leaving on purpose (left the match, the tab is closing): every friend is told (`bye`) before the
   * links close, so they know it wasn't a network drop. Sent from the page: the match may stop before it could.
   */
  sayGoodbye() {
    if (this.departing || this.stopped || this.saidBye) return;
    const text = JSON.stringify({ t: "bye" });
    const heir = this.listing && this.facts?.successor !== void 0 ? this.facts.successor : null;
    const theirs = JSON.stringify({ t: "bye", ...this.listing ? { listing: this.listing } : {} });
    for (const [id, r] of this.links) if (r.slot !== null) r.link.send(id === heir ? theirs : text);
    this.saidBye = true;
  }
  saidBye = false;
  /** Players connected from elsewhere (Host game). */
  get guests() {
    return [...this.links.values()].filter((r) => r.slot !== null).length;
  }
  start(onMessage, onClose) {
    const t0 = performance.now();
    this.onMessage = (m) => {
      if (m.t === "welcome" && !this.welcomed) {
        this.welcomed = true;
        this.early = [];
        this.startupMs = performance.now() - t0;
      }
      onMessage(m);
    };
    this.onClose = onClose;
    this.onVisibility = () => this.toHost({ k: "hidden", v: document.hidden });
    if (typeof document.addEventListener === "function") document.addEventListener("visibilitychange", this.onVisibility);
    if (typeof window.addEventListener === "function") window.addEventListener("pagehide", this.onPageHide);
    const drive = typeof location === "undefined" ? null : new URLSearchParams(location.search).get("drive");
    const akimbo = typeof location !== "undefined" && new URLSearchParams(location.search).get("akimbo") === "1" && allowedHere();
    const start = { k: "start", map: this.map, opts: { selfKey: `pk:${playerKey()}`, maxPlayers: deviceMaxPlayers(), ...opticsHello().op ? { optics: opticsHello().op } : {}, ...drive === "classic" || drive === "rigid" || drive === "own" ? { drive } : {}, ...akimbo ? { akimbo: true } : {}, ...this.opts }, hidden: document.hidden };
    if (!(simThreadWanted() === "worker" && this.startWorker(start))) this.startHere(start);
    if (this.onBotDebug) this.toHost({ k: "botdebug", on: true });
    if (this.worker) this.stopShapeFeed = watchPropMeshes((file, m) => this.worker?.postMessage({ k: "propshape", file, positions: m.positions, indices: m.indices }));
  }
  /** The match in a module worker. False when one can't be made here. */
  startWorker(first) {
    let start = first;
    let worker;
    try {
      worker = spare ?? newSimWorker();
      spare = null;
    } catch {
      return false;
    }
    this.worker = worker;
    this.thread = "worker";
    const decoder = perfOn("snapbin") ? new SnapshotBinaryDecoder({ ring: SNAPSHOT_RING }) : void 0;
    this.decoder = decoder;
    if (decoder && start.k === "start") start = { ...start, snap: SNAPSHOT_BINARY_VERSION };
    this.snapshots = new SnapshotCoalescer((m) => {
      if (m.t === "snapshot") decoder?.commit();
      if (!this.stopped) this.onMessage?.(m);
    });
    worker.onmessage = (e) => this.receive(e.data);
    worker.onerror = (e) => {
      e.preventDefault();
      if (this.stopped) return;
      if (!this.welcomed) {
        console.warn("match worker failed, running the match on the page instead", e.message);
        return this.fallBack(start);
      }
      const error = new Error(`match worker: ${e.message || "error"}`);
      window.setTimeout(() => {
        throw error;
      });
    };
    worker.postMessage(start);
    for (const m of this.early) worker.postMessage(m);
    this.installHooks();
    return true;
  }
  /** The match on the page's own thread (no workers, or asked for). */
  startHere(start) {
    if (start.k !== "start") return;
    this.thread = "main";
    const post = (m) => this.receive(m);
    const host = new MatchHost(start.map, start.opts, sinkTo(post));
    this.inThread = host;
    host.setHidden(start.hidden);
    host.onWake = (ms2, ticks) => perfProbe.on && perfProbe.addSim(ms2, ticks);
    host.onMatch = (match) => window.__match = match;
    const early = this.early.splice(0);
    for (const m of early) if (m.k !== "start") dispatchToHost(host, m, post);
    this.installHooks();
    host.start().catch((e) => post({ k: "failed", error: e.message }));
  }
  fallBack(start) {
    this.worker?.terminate();
    this.worker = void 0;
    this.snapshots = void 0;
    this.decoder = void 0;
    this.spent = [];
    this.startHere(start);
  }
  /** The test hooks this transport put on the page (installHooks): taken off when it closes. */
  hook;
  installHooks() {
    const transport = this;
    const hook = {
      mode: this.thread ?? "main",
      get backlog() {
        return transport.snapshots?.backlog ?? null;
      },
      get binary() {
        return transport.binarySnapshots;
      },
      eval: (src, arg) => new Promise((resolve, reject) => {
        const req = this.nextEval++;
        this.evals.set(req, { resolve, reject });
        this.toHost({ k: "eval", req, src, arg });
      })
    };
    const w = window;
    this.hook = hook;
    w.__sim = hook;
    w.__give = (id) => this.toHost({ k: "give", id });
  }
  /** To the match: posted to the worker, called on this thread, or kept until there is a match. */
  toHost(m) {
    if (this.stopped) return;
    if (this.worker) {
      if (!this.welcomed) this.early.push(m);
      this.worker.postMessage(m);
    } else if (this.inThread) dispatchToHost(this.inThread, m, (r) => this.receive(r));
    else this.early.push(m);
  }
  /** From the match. */
  receive(m) {
    if (this.stopped) return;
    switch (m.k) {
      case "local":
        if (this.snapshots) return this.snapshots.push(m.msg);
        return this.onMessage?.(m.msg);
      case "snap": {
        const msg = this.decoder?.decode(m.b) ?? null;
        if (!msg) {
          if (!this.snapRefused) {
            this.snapRefused = true;
            console.warn(`binary snapshot not read (${this.decoder?.error ?? "not asked for"}): asking for objects`);
            this.toHost({ k: "snapobjects" });
          }
          return;
        }
        this.binarySnapshots++;
        this.spent.push(m.b);
        if (this.spent.length >= RETURN_BUFFERS) {
          const bufs = this.spent;
          this.spent = [];
          this.worker?.postMessage({ k: "snapbufs", bufs }, bufs);
        }
        if (this.snapshots) return this.snapshots.push(msg);
        return this.onMessage?.(msg);
      }
      case "facts":
        this.facts = m.facts;
        return;
      case "send":
        return this.links.get(m.id)?.link.send(m.text);
      case "bytes":
        return this.links.get(m.id)?.link.sendPieces?.(m.pieces);
      case "close": {
        const r = this.links.get(m.id);
        this.links.delete(m.id);
        if (r) window.setTimeout(() => r.link.close(), m.delay);
        return;
      }
      case "guest": {
        const r = this.links.get(m.id);
        if (r) r.slot = m.slot;
        return;
      }
      case "failed":
        return this.fail(`local match failed: ${m.error}`);
      case "botdebug":
        return this.onBotDebug?.(m.f);
      case "eval": {
        const p = this.evals.get(m.req);
        this.evals.delete(m.req);
        if (m.ok) p?.resolve(m.value);
        else p?.reject(new Error(m.error));
        return;
      }
    }
  }
  snapRefused = false;
  fail(reason) {
    const cb = this.onClose;
    this.close();
    cb?.(reason);
  }
  /** This game's join code while it's hosted (friends' account tickets are for it); set by the session. */
  joinCode = null;
  /** Signed-in friends and how long they played (the end-of-match report on a community map: communityPlays.ts). */
  plays = new PlayTracker();
  /** Signed-in friends playing now: their slot, account and since when (ms): the host's end-of-match vouch. */
  accountSlots() {
    return this.plays.stays().flatMap((s) => {
      const slot = this.links.get(s.id)?.slot;
      return slot === null || slot === void 0 ? [] : [{ slot, sub: s.sub, from: s.from }];
    });
  }
  /** Let a friend into this match (Host game). Links arriving while the match loads wait for it (a map change brings everyone back at once). */
  accept(link) {
    if (this.stopped || this.testMode) return link.close();
    const id = this.nextLink++;
    this.links.set(id, { link, slot: null });
    this.toHost({ k: "open", id, ...link.zip ? { zip: true } : {} });
    this.upTimer ??= window.setInterval(() => {
      for (const [lid, r] of this.links) if (r.link.connected?.()) this.toHost({ k: "up", id: lid });
    }, LINK_UP_EVERY_MS);
    let held = null;
    let first = true;
    link.onMessage((text) => {
      if (held) return void (held.length < 64 && held.push(text));
      const ticket = first ? helloTicket(text) : null;
      first = false;
      const code = this.joinCode;
      if (!ticket || !code) return this.toHost({ k: "msg", id, text });
      const waiting = held = [text];
      void checkTicket(ticket, code).then((proof) => {
        if (proof && this.links.has(id)) {
          this.toHost({ k: "verified", id, sub: proof.sub, ...proof.name ? { name: proof.name } : {} });
          this.plays.joined(id, proof.sub);
        }
        held = null;
        for (const t of waiting) this.toHost({ k: "msg", id, text: t });
      });
    });
    link.onClose(() => {
      this.plays.left(id);
      if (!this.links.delete(id)) return;
      this.toHost({ k: "closed", id });
    });
  }
  flush() {
    this.snapshots?.flush();
  }
  sendInputs(inputs) {
    if (inputs.length) this.toHost({ k: "input", inputs });
  }
  sendReady() {
    this.toHost({ k: "ready" });
  }
  sendSpectate(on) {
    this.toHost({ k: "spectate", on });
  }
  sendTeam(i) {
    this.toHost({ k: "team", ...i === void 0 ? {} : { i } });
  }
  sendVote(i) {
    this.toHost({ k: "vote", i });
  }
  /** The range's weapon picker: hold this weapon now and from each spawn (ranges only: MatchHost.hand). */
  sendHand(id) {
    this.toHost({ k: "hand", id });
  }
  sendOptics(op) {
    this.toHost({ k: "optics", op });
  }
  sendChat(x, team) {
    this.toHost({ k: "chat", x, ...team ? { tm: 1 } : {} });
  }
  /** Between matches: open the vote on these maps (the page picked them from our suite). */
  openVote(options) {
    this.toHost({ k: "voteopen", options });
  }
  onPageHide = () => this.sayGoodbye();
  close() {
    this.stopShapeFeed?.();
    this.stopShapeFeed = null;
    if (this.stopped) return;
    this.sayGoodbye();
    const links = [...this.links.values()].map((r) => r.link);
    if (this.departing) window.setTimeout(() => links.forEach((l) => l.close()), 3e3);
    else if (this.saidBye && links.length) window.setTimeout(() => links.forEach((l) => l.close()), 1e3);
    else links.forEach((l) => l.close());
    if (typeof window.removeEventListener === "function") window.removeEventListener("pagehide", this.onPageHide);
    window.clearInterval(this.upTimer);
    this.upTimer = void 0;
    this.links.clear();
    const w = window;
    if (this.hook && w.__sim === this.hook) {
      delete w.__sim;
      delete w.__give;
    }
    if (this.inThread) delete w.__match;
    this.toHost({ k: "stop" });
    this.stopped = true;
    this.snapshots?.clear();
    this.worker?.terminate();
    this.worker = void 0;
    this.inThread = void 0;
    if (this.onVisibility && typeof document.removeEventListener === "function") document.removeEventListener("visibilitychange", this.onVisibility);
    for (const p of this.evals.values()) p.reject(new Error("The match ended"));
    this.evals.clear();
  }
}
const TEAM_COLOURS = ["#4aa3ff", "#ff5a4a", "#5ad16a", "#ffd23f", "#c77dff", "#ff9f43"];
const LABEL_RANGE = 90;
const hex = (h, a = 1) => {
  const n = parseInt(h.slice(1), 16);
  return new Color4((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255, a);
};
class BotDebugView {
  constructor(scene, camera, name) {
    this.scene = scene;
    this.camera = camera;
    this.name = name;
    this.root = document.createElement("div");
    this.root.className = "botdebug";
    this.root.setAttribute("data-testid", "botdebug");
    Object.assign(this.root.style, { position: "fixed", inset: "0", pointerEvents: "none", zIndex: "40", font: "11px/1.25 ui-monospace, Menlo, monospace", color: "#fff" });
    this.panel = document.createElement("div");
    this.panel.className = "botdebug-panel";
    Object.assign(this.panel.style, { position: "absolute", right: "8px", top: "112px", maxHeight: "60vh", overflow: "hidden", background: "rgba(0,0,0,0.62)", padding: "6px 8px", borderRadius: "4px", whiteSpace: "pre" });
    this.root.appendChild(this.panel);
    document.body.appendChild(this.root);
  }
  scene;
  camera;
  name;
  lines = null;
  frame = null;
  root;
  panel;
  labels = /* @__PURE__ */ new Map();
  teams = /* @__PURE__ */ new Map();
  p = new Vector3();
  colour(team) {
    if (!team) return "#dddddd";
    let i = this.teams.get(team);
    if (i === void 0) this.teams.set(team, i = this.teams.size);
    return TEAM_COLOURS[i % TEAM_COLOURS.length];
  }
  /** A new frame from the match: the world's lines rebuilt, the panel rewritten. */
  update(f) {
    this.frame = f;
    this.lines?.dispose();
    this.lines = null;
    const segs = [];
    const cols = [];
    const add2 = (pts, c, up = 0.15) => {
      if (pts.length < 2) return;
      segs.push(pts.map((p) => new Vector3(p.x, p.y + up, p.z)));
      cols.push(pts.map(() => c));
    };
    for (const b of f.bots) {
      if (!b.alive) continue;
      const c = hex(this.colour(b.team));
      const route = [b.pos, ...b.path];
      add2(route, c);
      const end = route[route.length - 1];
      if (b.goal && Math.hypot(b.goal.x - end.x, b.goal.z - end.z) > 0.5) add2([end, b.goal], hex(this.colour(b.team), 0.4), 0.3);
      for (const m of b.memory) add2([m.pos, { x: m.pos.x, y: m.pos.y + 2.2, z: m.pos.z }], hex(m.source === "shot" ? "#ff7a00" : m.source === "callout" ? "#ffb347" : "#ffcf80"), 0);
      if (b.watch) for (const a of b.watch.looks) add2([b.watch.spot, { x: b.watch.spot.x + Math.sin(a) * 4, y: b.watch.spot.y, z: b.watch.spot.z + Math.cos(a) * 4 }], hex("#3de0ff"), 1.5);
    }
    const red = hex("#ff2a2a");
    for (const x of f.failed) {
      const g = x.goal;
      add2([{ x: g.x - 0.6, y: g.y, z: g.z - 0.6 }, { x: g.x + 0.6, y: g.y, z: g.z + 0.6 }], red, 0.2);
      add2([{ x: g.x - 0.6, y: g.y, z: g.z + 0.6 }, { x: g.x + 0.6, y: g.y, z: g.z - 0.6 }], red, 0.2);
      add2([x.from, g], hex("#8a1010", 0.6), 0.25);
    }
    if (segs.length) {
      const mesh = CreateLineSystem("botdebug_lines", { lines: segs, colors: cols }, this.scene);
      mesh.isPickable = false;
      mesh.alwaysSelectAsActiveMesh = true;
      mesh.renderingGroupId = 1;
      this.lines = mesh;
    }
    this.panel.textContent = this.table(f);
    const live = new Set(f.bots.map((b) => b.slot));
    for (const [slot, el2] of this.labels) {
      if (live.has(slot)) continue;
      el2.remove();
      this.labels.delete(slot);
    }
  }
  /** Why a bot stood (empty: it is on its way, or fighting on the move). */
  static stopped(b) {
    if (!b.alive) return "dead";
    if (b.moving) return "";
    return b.doing;
  }
  table(f) {
    const rows = [`bots ${f.bots.length}  failed searches ${f.failed.length}  callouts (3 s) ${f.callouts.length}`, "name           team  role    skill  state       doing       choice   top scores                stopped     fails stuck"];
    for (const b of f.bots) {
      const top = Object.entries(b.scores).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(", ");
      rows.push(
        [
          this.name(b.slot).slice(0, 14).padEnd(14),
          (b.team ?? "-").slice(0, 5).padEnd(5),
          (b.role ?? "-").slice(0, 7).padEnd(7),
          b.skill.padEnd(6),
          b.state.padEnd(11),
          b.doing.padEnd(11),
          (b.option ?? "-").padEnd(8),
          top.slice(0, 25).padEnd(25),
          BotDebugView.stopped(b).padEnd(11),
          String(b.failures).padStart(5),
          String(b.stuck).padStart(5)
        ].join(" ")
      );
    }
    return rows.join("\n");
  }
  /** Every frame: the labels over the bots, where the camera sees them. */
  draw() {
    const f = this.frame;
    const cam = this.camera();
    if (!f || !cam) return;
    const engine = this.scene.getEngine();
    const w = engine.getRenderWidth();
    const h = engine.getRenderHeight();
    const canvas = engine.getRenderingCanvas();
    const sx = (canvas?.clientWidth ?? w) / w;
    const sy = (canvas?.clientHeight ?? h) / h;
    const rect = canvas?.getBoundingClientRect();
    const vp = cam.viewport.toGlobal(w, h);
    const tm = this.scene.getTransformMatrix();
    const eye = cam.globalPosition;
    for (const b of f.bots) {
      let el2 = this.labels.get(b.slot);
      if (!el2) {
        el2 = document.createElement("div");
        Object.assign(el2.style, { position: "absolute", transform: "translate(-50%, -100%)", background: "rgba(0,0,0,0.55)", padding: "1px 4px", borderRadius: "3px", whiteSpace: "pre", textAlign: "center" });
        this.root.appendChild(el2);
        this.labels.set(b.slot, el2);
      }
      this.p.set(b.pos.x, b.pos.y + 2.3, b.pos.z);
      const far = Vector3.Distance(this.p, eye);
      const s = Vector3.Project(this.p, Matrix.IdentityReadOnly, tm, vp);
      if (!b.alive || far > LABEL_RANGE || s.z < 0 || s.z > 1) {
        el2.style.display = "none";
        continue;
      }
      el2.style.display = "";
      el2.style.left = `${(rect?.left ?? 0) + s.x * sx}px`;
      el2.style.top = `${(rect?.top ?? 0) + s.y * sy}px`;
      el2.style.borderBottom = `2px solid ${this.colour(b.team)}`;
      const why = BotDebugView.stopped(b);
      const goal = b.goal ? ` ${Math.round(Math.hypot(b.goal.x - b.pos.x, b.goal.z - b.pos.z))} m` : "";
      const text = `${this.name(b.slot)}
${b.state}/${b.doing}${goal}${why ? `
stopped: ${why}` : ""}`;
      if (el2.textContent !== text) el2.textContent = text;
    }
  }
  dispose() {
    this.lines?.dispose();
    this.lines = null;
    this.root.remove();
    this.labels.clear();
  }
}
function botDebugWanted() {
  try {
    return new URLSearchParams(location.search).get("botdebug") === "1";
  } catch {
    return false;
  }
}
const KEEP = 3600;
const HITCH_MS = 50;
const WINDOW_S = 5;
const SPLIT_KEYS = ["characters", "charAnim", "charSkin", "charHands", "effects", "ragdolls", "flames", "hud", "net", "game", "renderScene", "renderCull", "renderShadow", "renderPost"];
function frameSplit(f) {
  const y = f.sys ?? [];
  const at = (i) => y[i] ?? 0;
  const inRender = at(SYS.anim) + at(SYS.skin);
  const systems = at(SYS.avatars) + at(SYS.fx) + at(SYS.ragdoll) + at(SYS.flames) + at(SYS.hud);
  return {
    characters: at(SYS.avatars) + inRender,
    charAnim: at(SYS.anim),
    charSkin: at(SYS.skin),
    charHands: at(SYS.hands),
    effects: at(SYS.fx),
    ragdolls: at(SYS.ragdoll),
    flames: at(SYS.flames),
    hud: at(SYS.hud),
    net: f.msg,
    game: Math.max(0, f.js - systems),
    renderScene: Math.max(0, f.render - inRender - at(SYS.shadow) - at(SYS.post)),
    renderCull: at(SYS.cull),
    renderShadow: at(SYS.shadow),
    renderPost: at(SYS.post)
  };
}
function frameCounts(f) {
  const n = f.n ?? [];
  return { animated: n[COUNT.animated] ?? 0, skinned: n[COUNT.skinned] ?? 0, ragdolls: n[COUNT.ragdolls] ?? 0, lasting: n[COUNT.lasting] ?? 0, effects: n[COUNT.effects] ?? 0, built: n[COUNT.built] ?? 0 };
}
let gpu = null;
function gpuName() {
  if (gpu !== null) return gpu;
  try {
    const gl = document.createElement("canvas").getContext("webgl");
    const ext = gl?.getExtension("WEBGL_debug_renderer_info");
    gpu = gl && (ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) || "unknown";
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    gpu = "unknown";
  }
  return gpu;
}
const avg = (xs) => xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0;
const pct$1 = (xs, q) => {
  if (!xs.length) return 0;
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
};
const ms = (x) => `${x.toFixed(1)} ms`;
const SPLIT_LABEL = {
  characters: "chars",
  charAnim: " clips",
  charSkin: " skin",
  charHands: " hands",
  effects: "effects",
  ragdolls: "ragdolls",
  flames: "flames",
  hud: "hud",
  net: "net in",
  game: "other",
  renderScene: "r.scene",
  renderCull: " culling",
  renderShadow: "r.shadow",
  renderPost: "r.post"
};
const onWorker = (frames) => frames.every((f) => f.ticks === 0);
class PerfOverlay {
  counts = [];
  shown = false;
  /** The memory readout (fix 3a), read once a second while shown. */
  memoryAt = 0;
  memoryText = "";
  memory() {
    const now = performance.now();
    if (now - this.memoryAt >= 1e3) {
      this.memoryAt = now;
      this.memoryText = memoryLine();
    }
    return this.memoryText;
  }
  /** Show or hide: the frame probe runs while shown (or while a recording or a trace wants it). */
  set visible(on) {
    if (on === this.shown) return;
    this.shown = on;
    if (on) {
      perfProbe.frames = [];
      this.counts = [];
    }
    perfProbe.keep = KEEP;
    perfProbe.use("overlay", on);
  }
  get visible() {
    return this.shown;
  }
  /** After each rendered frame: what it drew. */
  noteFrame(c) {
    this.counts.push(c);
    if (this.counts.length > KEEP) this.counts.splice(0, this.counts.length - KEEP);
  }
  /** The newest frames covering the last `seconds`. */
  recent(seconds) {
    const frames = perfProbe.frames;
    let t = 0;
    let i = frames.length;
    while (i > 0 && t < seconds * 1e3) t += frames[--i].dt;
    const n = frames.length - i;
    return { frames: frames.slice(i), counts: this.counts.slice(-n) };
  }
  /** The overlay's lines (label → value), over the last few seconds. */
  lines() {
    const { frames, counts } = this.recent(WINDOW_S);
    if (!frames.length) return { performance: "measuring…" };
    const dt = frames.map((f) => f.dt);
    const seconds = dt.reduce((s, x) => s + x, 0) / 1e3;
    const hitches = perfProbe.frames.filter((f) => f.dt > HITCH_MS).length;
    const sim = avg(frames.map((f) => f.sim));
    const net = avg(frames.map((f) => f.msg));
    const game = avg(frames.map((f) => f.js));
    const render = avg(frames.map((f) => f.render));
    const c = (k) => Math.round(avg(counts.map((x) => x[k])));
    const splits = frames.map(frameSplit);
    const sp = (k) => avg(splits.map((x) => x[k])).toFixed(1);
    const n = frames.map(frameCounts);
    const cn = (k) => Math.round(avg(n.map((x) => x[k])));
    return {
      fps: `${(frames.length / seconds).toFixed(0)}  (frame ${ms(avg(dt))}, slowest 5% ${ms(pct$1(dt, 0.95))}, worst ${Math.round(Math.max(...dt))} ms)`,
      hitches: `${hitches} over ${HITCH_MS} ms in the last minute`,
      "frame split": `sim ${onWorker(frames) ? "on a worker" : sim.toFixed(1)} · net ${net.toFixed(1)} · game ${game.toFixed(1)} · render ${render.toFixed(1)} ms`,
      render: `scene ${sp("renderScene")} (culling ${sp("renderCull")}) · shadows ${sp("renderShadow")} · post ${sp("renderPost")} ms`,
      systems: `characters ${sp("characters")} (clips ${sp("charAnim")}, of which hands ${sp("charHands")}, skinning ${sp("charSkin")}) · effects ${sp("effects")} · ragdolls ${sp("ragdolls")} · flames ${sp("flames")} · hud ${sp("hud")} · other game ${sp("game")} ms`,
      drawn: `${c("draws")} draws · ${c("meshes")} meshes · ${c("casters")} shadow casters`,
      "": `${c("characters")} characters (${cn("animated")} animated, ${cn("skinned")} skinned a frame) · ${c("effects")} effects · ${cn("lasting")} lasting · ${cn("ragdolls")} ragdolls awake`,
      memory: this.memory(),
      gpu: gpuName(),
      report: "Pause → Settings → Copy performance report"
    };
  }
  /** The text to paste when reporting a slowdown: the machine, the settings, the match and the last minute's frames. */
  report(ctx) {
    const frames = perfProbe.frames;
    const dt = frames.map((f) => f.dt);
    const seconds = dt.reduce((s, x) => s + x, 0) / 1e3;
    const field2 = (k) => frames.map((f) => f[k]);
    const line = (name, xs) => `${name.padEnd(8)} avg ${ms(avg(xs))}, slowest 5% ${ms(pct$1(xs, 0.95))}, worst ${ms(xs.length ? Math.max(...xs) : 0)}`;
    const count = (k) => {
      const xs = this.counts.map((c) => c[k]);
      return `${Math.round(avg(xs))} avg, ${xs.length ? Math.max(...xs) : 0} most`;
    };
    const splits = frames.map(frameSplit);
    const counts = frames.map(frameCounts);
    const perFrame = (k) => {
      const xs = counts.map((c) => c[k]);
      return `${avg(xs).toFixed(1)} avg / ${xs.length ? Math.max(...xs) : 0} most`;
    };
    const nav = navigator;
    return [
      `Tile Trigger v${"0.10.0"} (${"7ddc2e9ef"}) performance report, ${(/* @__PURE__ */ new Date()).toISOString()}`,
      "",
      `Browser   ${navigator.userAgent}`,
      `Machine   ${navigator.hardwareConcurrency ?? "?"} cores${nav.deviceMemory ? `, ${nav.deviceMemory} GB` : ""}; screen ${screen.width}×${screen.height} at ${devicePixelRatio}×; window ${innerWidth}×${innerHeight}`,
      `GPU       ${gpuName()}`,
      `Renderer  ${ctx.renderer}; graphics ${loadGraphicsQuality()}, render scale ${loadRenderScale()}, frame cap ${currentFrameCap() || "none"}; governor ${governor.level.toFixed(2)} (${governor.ups} up, ${governor.downs} down)`,
      `Match     ${ctx.map}, ${ctx.mode}, ${ctx.players} players; ${ctx.match}; ping ${ctx.ping}`,
      "",
      `Frames    ${frames.length} over ${seconds.toFixed(0)} s: ${seconds ? (frames.length / seconds).toFixed(1) : 0} fps`,
      line("frame", dt),
      `hitches   ${dt.filter((x) => x > HITCH_MS).length} over ${HITCH_MS} ms, ${dt.filter((x) => x > 100).length} over 100 ms, ${dt.filter((x) => x > 250).length} over 250 ms`,
      onWorker(frames) ? "sim      runs on a worker thread, off this one" : line("sim", field2("sim")),
      line("net", field2("msg")),
      line("game", field2("js")),
      line("render", field2("render")),
      "",
      "Per system (ms a frame; docs/PERF_TOOLS.md):",
      ...SPLIT_KEYS.map((k) => line(SPLIT_LABEL[k], splits.map((x) => x[k]))),
      "",
      `draws     ${count("draws")}`,
      `meshes    ${count("meshes")}`,
      `shadows   ${count("casters")} shadow casters`,
      `people    ${count("characters")} characters drawn`,
      `effects   ${count("effects")}`,
      `per frame ${["animated", "skinned", "ragdolls", "lasting", "built"].map((k) => `${k} ${perFrame(k)}`).join(", ")}`,
      `memory    ${memoryLine()}`,
      // Each time the GPU dropped the page's WebGL context, and how long until it and the characters came back.
      `context   ${contextLossLine()}`,
      "",
      // A body drawn in a T-pose, from this or an earlier game (poseCheck.ts).
      ...poseReportLines()
    ].join("\n");
  }
}
const TOLL_MS = 8;
const TOLL_SECONDS = 30;
const CLEAN_MS = 4;
const CLEAN_SECONDS_FIRST = 20;
let refreshMs = 1e3 / 60;
let cleanSeconds = 0;
let told = false;
const TAB_SLOWING_TEXT = "This tab is slowing down after a long session. Reloading the page usually brings the speed back (MapMaker reopens your map).";
class TabToll {
  lastStart = 0;
  dts = [];
  outside = 0;
  frames = 0;
  secondAt = 0;
  overSeconds = 0;
  /** The last second's figure: outside our script, ms a frame (late frames count, others are 0). */
  lastSecondMs = 0;
  /** Seconds in a row over TOLL_MS. */
  get streak() {
    return this.overSeconds;
  }
  /**
   * One frame: our callback ran from `start` to `end` (performance.now). `capFps` is the frame cap (0 for none).
   * Returns true the one time the note should be shown.
   */
  frame(start, end, capFps, hidden) {
    const prev = this.lastStart;
    this.lastStart = start;
    if (!prev) {
      this.secondAt = start;
      return false;
    }
    const dt = start - prev;
    if (hidden || dt > 1e3) {
      this.reset(start);
      return false;
    }
    const busy = end - start;
    this.dts.push(dt);
    const period = Math.max(refreshMs, capFps > 0 ? 1e3 / capFps : 0);
    const due = Math.max(1, Math.ceil(busy / period - 0.05)) * period;
    if (dt > due * 1.25) this.outside += Math.max(0, dt - busy);
    this.frames++;
    if (start - this.secondAt < 1e3) return false;
    return this.second(start);
  }
  reset(now) {
    this.secondAt = now;
    this.dts = [];
    this.outside = 0;
    this.frames = 0;
  }
  second(now) {
    const sorted = this.dts.sort((a, b) => a - b);
    const p10 = sorted[Math.floor(sorted.length * 0.1)];
    if (p10 !== void 0 && sorted.length >= 10) refreshMs = Math.max(4, Math.min(refreshMs, p10));
    this.lastSecondMs = this.frames ? this.outside / this.frames : 0;
    this.reset(now);
    if (this.lastSecondMs < CLEAN_MS) cleanSeconds++;
    this.overSeconds = this.lastSecondMs > TOLL_MS ? this.overSeconds + 1 : 0;
    if (told || this.overSeconds < TOLL_SECONDS || cleanSeconds < CLEAN_SECONDS_FIRST) return false;
    told = true;
    return true;
  }
}
const tabSlowingTold = () => told;
const RECORDING_FORMAT = "tiletrigger-perf-recording";
const RECORDING_VERSION = 1;
const BUCKETS = [0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 75, 100, 150, 250, 500, 1e3];
const MAX_HITCHES = 2e3;
const MEMORY_FIELDS = ["heapMB", "heapTotalMB", "scenes", "meshes", "materials", "geometries", "textures", "gpuTextures", "gpuTextureMB", "renderTargets", "skeletons", "domNodes", "workers"];
const SECOND_FIELDS = [
  "t",
  "frames",
  "frameAvg",
  "frameP95",
  "frameMax",
  ...SPLIT_KEYS.map((k) => `${k}Avg`),
  ...SPLIT_KEYS.map((k) => `${k}Max`),
  "draws",
  "meshes",
  "casters",
  "characters",
  "effectsDrawn",
  ...COUNT_NAMES,
  "shadersNew",
  "serverTickAvg",
  "serverTickMax",
  "outsideMs",
  ...MEMORY_FIELDS,
  // The frame governor's level at the second's end (frameGovernor.ts; 0 nothing cut, 1 every knob at its most).
  "governLevel"
];
const round = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d;
function watchMainThread(keepMs = 5e3) {
  const seen2 = [];
  const observers = [];
  const keep = () => {
    const old = performance.now() - keepMs;
    while (seen2.length && seen2[0].start + seen2[0].dur < old) seen2.shift();
  };
  const take = [];
  const watch = (type, f) => {
    try {
      const add2 = (entries) => {
        if (!entries.length) return;
        for (const e of entries) seen2.push(f(e));
        seen2.sort((a, b) => a.start - b.start);
        keep();
      };
      const o = new PerformanceObserver((list) => add2(list.getEntries()));
      o.observe({ type, buffered: false });
      observers.push(o);
      take.push(() => add2(o.takeRecords()));
    } catch {
    }
  };
  watch("longtask", (e) => ({ start: e.startTime, dur: e.duration }));
  watch("long-animation-frame", (e) => {
    const l = e;
    const scripts = [...l.scripts ?? []].sort((a, b) => b.duration - a.duration).slice(0, 3);
    return {
      start: e.startTime,
      dur: e.duration,
      blocking: round(l.blockingDuration ?? 0, 1),
      scripts: scripts.map((x) => `${round(x.duration, 0)} ms ${x.sourceFunctionName || x.invoker || "?"} ${(x.sourceURL ?? "").split("/").pop() ?? ""}`.trim()),
      ...l.renderStart ? { render: round(l.renderStart - e.startTime, 1) } : {}
    };
  });
  return {
    blocks: (from, to) => seen2.filter((b) => b.start < to && b.start + b.dur > from),
    /** Entries the browser has queued but not yet delivered, taken in now. */
    flush: () => take.forEach((t) => t()),
    stop: () => observers.forEach((o) => o.disconnect())
  };
}
class PerfRecorder {
  constructor(ctx) {
    this.ctx = ctx;
    perfProbe.keep ||= 3600;
    perfProbe.use("record", true);
  }
  ctx;
  started = /* @__PURE__ */ new Date();
  t0 = performance.now();
  second = [];
  secondAt = performance.now();
  seconds = [];
  hitches = [];
  hitchCount = 0;
  hist = /* @__PURE__ */ new Map();
  frames = 0;
  shaders0 = -1;
  shadersAt = 0;
  header = null;
  main = watchMainThread();
  /** Hitches whose main-thread record is still to come (the browser reports a frame after it has ended). */
  pending = [];
  /** After each rendered frame (the probe's last sample and what it drew). */
  noteFrame(c) {
    const f = perfProbe.last;
    if (!f) return;
    perfProbe.last = null;
    this.frames++;
    const split = frameSplit(f);
    this.histAdd("frame", f.dt);
    for (const k of SPLIT_KEYS) this.histAdd(k, split[k]);
    this.second.push({ f, c });
    if (f.dt > HITCH_MS) this.hitch(f, split, c);
    const now = performance.now();
    if (now - this.secondAt >= 1e3) this.flushSecond(now);
  }
  histAdd(key, ms2) {
    let h = this.hist.get(key);
    if (!h) this.hist.set(key, h = new Array(BUCKETS.length + 1).fill(0));
    let i = 0;
    while (i < BUCKETS.length && ms2 > BUCKETS[i]) i++;
    h[i]++;
  }
  hitch(f, split, c) {
    this.hitchCount++;
    if (this.hitches.length >= MAX_HITCHES) return;
    const x = this.ctx();
    const n = frameCounts(f);
    const busy = f.sim + f.msg + f.js + f.render;
    const shaders = x.shaders;
    const end = performance.now();
    const hitch = {
      t: round((performance.now() - this.t0) / 1e3, 2),
      dt: round(f.dt, 1),
      busy: round(busy, 1),
      outside: round(Math.max(0, f.dt - busy), 1),
      // The worn-down tab's toll at the time (fix 3d): its last second, and whether the match has said a reload helps.
      tab: { outsideMs: round(x.outsideMs, 1), slowing: tabSlowingTold() },
      split: Object.fromEntries(SPLIT_KEYS.map((k) => [k, round(split[k], 2)])),
      pos: x.pos?.map((v) => round(v, 1)) ?? null,
      map: x.map,
      inView: { characters: c.characters, effects: c.effects, lasting: n.lasting, ragdolls: n.ragdolls, draws: c.draws, meshes: c.meshes, casters: c.casters },
      counts: n,
      shadersNew: this.shaders0 >= 0 ? shaders - this.shadersAt : 0,
      main: null,
      quality: { graphics: loadGraphicsQuality(), renderScale: loadRenderScale(), frameCap: currentFrameCap() || null },
      server: x.server ? { tickAvg: round(x.server.tickMsAvg), tickMax: round(x.server.tickMsMax), aiAvg: round(x.server.aiMsAvg), late: x.server.lateTicks, bots: x.server.bots, ...x.server.split ? { split: x.server.split } : {} } : null
    };
    this.hitches.push(hitch);
    this.pending.push({ hitch, from: end - f.dt, to: end });
  }
  /**
   * The browser's long tasks and long animation frames over each pending hitch (`all`: every one, else those that ended
   * over a second ago, by when the browser has reported them).
   */
  settle(now, all = false) {
    if (!this.pending.length) return;
    this.main.flush();
    const left = [];
    for (const p of this.pending) {
      if (!all && p.to > now - 1e3) {
        left.push(p);
        continue;
      }
      const blocks = this.main.blocks(p.from, p.to);
      const mainLong = blocks.filter((b) => b.blocking === void 0).reduce((t, b) => t + Math.min(p.to, b.start + b.dur) - Math.max(p.from, b.start), 0);
      p.hitch.main = { longTasks: round(mainLong, 1), frames: blocks.filter((b) => b.blocking !== void 0).map((b) => ({ dur: round(b.dur, 1), blocking: b.blocking, ...b.render !== void 0 ? { render: b.render } : {}, scripts: b.scripts })) };
    }
    this.pending = left;
  }
  flushSecond(now) {
    this.settle(now);
    const rows = this.second;
    this.second = [];
    this.secondAt = now;
    if (!rows.length) return;
    const x = this.ctx();
    if (!this.header) this.header = x;
    if (this.shaders0 < 0) this.shaders0 = this.shadersAt = x.shaders;
    const shadersNew = x.shaders - this.shadersAt;
    this.shadersAt = x.shaders;
    const dt = rows.map((r) => r.f.dt);
    const splits = rows.map((r) => frameSplit(r.f));
    const counts = rows.map((r) => r.f.n ?? []);
    const drawn = (k) => round(avg(rows.map((r) => r.c[k])), 1);
    this.seconds.push([
      round((now - this.t0) / 1e3, 1),
      rows.length,
      round(avg(dt)),
      round(pct$1(dt, 0.95)),
      round(Math.max(...dt), 1),
      ...SPLIT_KEYS.map((k) => round(avg(splits.map((s) => s[k])), 3)),
      ...SPLIT_KEYS.map((k) => round(Math.max(...splits.map((s) => s[k])), 2)),
      drawn("draws"),
      drawn("meshes"),
      drawn("casters"),
      drawn("characters"),
      drawn("effects"),
      ...COUNT_NAMES.map((_, i) => round(avg(counts.map((n) => n[i] ?? 0)), 2)),
      shadersNew,
      x.server ? round(x.server.tickMsAvg) : -1,
      x.server ? round(x.server.tickMsMax) : -1,
      round(x.outsideMs, 1),
      ...((m) => MEMORY_FIELDS.map((k) => m[k] ?? -1))(memorySample()),
      round(governor.level)
    ]);
  }
  /** Stop: the recording as the file's object. */
  finish() {
    perfProbe.use("record", false);
    this.flushSecond(performance.now());
    this.settle(performance.now(), true);
    this.main.stop();
    const x = this.header ?? this.ctx();
    const nav = navigator;
    return {
      format: RECORDING_FORMAT,
      version: RECORDING_VERSION,
      app: `${"0.10.0"} (${"7ddc2e9ef"})`,
      started: this.started.toISOString(),
      ended: (/* @__PURE__ */ new Date()).toISOString(),
      seconds: round((performance.now() - this.t0) / 1e3, 1),
      frames: this.frames,
      hitchMs: HITCH_MS,
      hitchCount: this.hitchCount,
      machine: {
        browser: navigator.userAgent,
        cores: navigator.hardwareConcurrency ?? null,
        memoryGB: nav.deviceMemory ?? null,
        gpu: gpuName(),
        screen: `${screen.width}x${screen.height}@${devicePixelRatio}`,
        window: `${innerWidth}x${innerHeight}`
      },
      settings: { renderer: x.renderer, graphics: loadGraphicsQuality(), renderScale: loadRenderScale(), frameCap: currentFrameCap() || null },
      match: { map: x.map, mode: x.mode, players: x.players, match: x.match },
      buckets: BUCKETS,
      histograms: Object.fromEntries(this.hist),
      secondFields: SECOND_FIELDS,
      perSecond: this.seconds,
      hitches: this.hitches,
      // The memory readout's snapshots in this recording (a Test start, Back to MapMaker) and the page's limit.
      memory: { limitMB: memorySample().heapLimitMB, snapshots: memorySnapshots.filter((m) => m.t * 1e3 >= this.t0), tabSlowing: { told: tabSlowingTold(), overMs: TOLL_MS, forSeconds: TOLL_SECONDS } }
    };
  }
}
function downloadJson(name, data) {
  const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1e4);
}
function fileStamp(map) {
  const t = (/* @__PURE__ */ new Date()).toISOString().replace(/[:T]/g, "-").slice(0, 19);
  return `${map.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "match"}-${t}`;
}
function captureTrace(seconds, name, meta) {
  perfProbe.spans = [];
  perfProbe.trace = true;
  perfProbe.use("trace", true);
  performance.mark("tt:trace start");
  return new Promise((done2) => {
    setTimeout(() => {
      performance.mark("tt:trace end");
      perfProbe.trace = false;
      perfProbe.use("trace", false);
      const spans = perfProbe.spans;
      perfProbe.spans = [];
      const traceEvents = [
        { name: "process_name", ph: "M", pid: 1, tid: 1, args: { name: "Tile Trigger page" } },
        { name: "thread_name", ph: "M", pid: 1, tid: 1, args: { name: "main thread (tt: spans)" } },
        ...spans.map((s) => ({ name: s.name.replace(/^tt:/, ""), cat: "tiletrigger", ph: "X", ts: s.ts, dur: s.dur, pid: 1, tid: 1 }))
      ];
      downloadJson(`${name}.trace.json`, { traceEvents, displayTimeUnit: "ms", metadata: { ...meta, app: `${"0.10.0"} (${"7ddc2e9ef"})`, gpu: gpuName() } });
      done2(spans.length);
    }, seconds * 1e3);
  });
}
const LIVE_KEYS = ["bots", "teams", "skill", "botStyle", "botCast", "botSet", "mixPickups", "dropWeapons", "weaponSet"];
const LIVE_IDS = ["arcade-bots", "setup-teams", "arcade-skill", "arcade-style", "setup-bot-types", "arcade-botset", "arcade-ranks", "arcade-mix", "arcade-weapons", "arcade-drops"];
const PATCHED = ["scoreLimit", "minutes", "scoreAuto", "timeAuto", "respawn", "friendlyFire", "weather", "dayCycle", "btSwap"];
function setupOfMatch(r, s, key) {
  const rlTeams = !!r.roulette && r.mode === "core.tdm";
  const mode = rlTeams ? "core.roulette" : r.mode;
  const base = DEFAULT_RULES[mode];
  const teams = isTeamMode(mode) && s.teams ? s.sizes?.length === s.teams ? [...s.sizes] : Array.from({ length: s.teams }, () => s.teamSize ?? 1) : void 0;
  const bt = mode === "core.breakthrough";
  const score = bt ? r.breakthroughPool ?? 1 : r.scoreLimit;
  const minutes = Math.round((bt ? r.breakthroughSectorSeconds ?? 240 : r.timeLimitSeconds) / 60);
  const sug = suggestedLimits(rlTeams ? "core.tdm" : mode, teams ? teams.reduce((a, b) => a + b, 0) : s.fill, teams);
  const out = { map: key, mode, bots: Math.max(0, s.fill - 1), skill: s.skill, scoreLimit: score, minutes, scoreAuto: score === sug.scoreLimit, timeAuto: minutes === sug.minutes };
  const put = (k, v, when = true) => {
    if (when && v !== void 0 && v !== false) out[k] = v;
  };
  if (teams) out.teams = teams;
  put("teamNames", r.teamNames);
  put("teamColors", r.teamColors);
  if (r.teamAssign === "random" || r.teamAssign === "fixed") out.assign = r.teamAssign;
  if (r.teamAssign === "fixed") out.playerTeam = r.hostTeam ?? 0;
  put("leaders", r.leaders === "vip" ? "vip" : r.leaders ? "on" : void 0);
  if (r.fireteams) {
    out.fireteams = true;
    out.squadSize = r.fireteams;
  }
  if (r.bodySizes === false) out.sizes = false;
  if (r.characterStats === false) out.stats = false;
  put("randomChars", r.randomCharacters);
  if (r.emotes === false) out.emotes = false;
  if (s.style !== "mixed") out.botStyle = s.style;
  if (s.cast !== void 0 ? s.cast !== null : r.botCast) out.botCast = [...(s.cast !== void 0 ? s.cast : r.botCast) ?? []];
  if (r.themedNames === false) out.themedNames = false;
  if (r.killstreaks === false) out.killstreaks = false;
  put("powerupsOff", r.powerupsOff?.length ? [...r.powerupsOff] : void 0);
  const rules = s.rules;
  put("mixPickups", rules ? rules.mixPickups : r.mixPickups);
  if ((rules ? rules.dropWeapons : r.dropWeapons) === false) out.dropWeapons = false;
  if (r.akimbo === false) out.akimbo = false;
  put("weaponSet", (rules ? rules.weaponSet : r.weaponSet) ?? void 0);
  put("weather", r.weather);
  if (r.dayCycle !== void 0) out.dayCycle = r.dayCycle;
  if (r.squadSpawn === false) out.squadSpawn = false;
  put("gravity", r.gravity);
  if (r.fallDamage !== void 0) out.fallDamage = r.fallDamage;
  if (r.friendlyFire && r.friendlyFire !== "off") out.friendlyFire = r.friendlyFire;
  put("spears", r.weapons === "spears");
  put("discs", r.weapons === "discs");
  put("classes", r.classes);
  put("classLimit", r.classLimit || void 0, !!r.classes);
  put("vehicleDamage", r.vehicleDamage === "normal" ? void 0 : r.vehicleDamage);
  put("lethality", r.lethality === "standard" ? void 0 : r.lethality);
  put("ballistics", r.ballistics === "standard" ? void 0 : r.ballistics);
  if (r.respawnDelayTicks !== base.respawnDelayTicks) out.respawn = Math.round(r.respawnDelayTicks / TICK_RATE);
  put("flagReturn", r.flagReturnSeconds !== 30 ? r.flagReturnSeconds : void 0, mode === "core.ctf" || mode === "core.forts");
  put("hill", r.hillSeconds !== 60 ? r.hillSeconds : void 0, mode === "core.koth");
  if (mode === "core.forts") {
    out.fortBuild = (r.fortBuildSeconds ?? 150) / 60;
    out.fortCombat = (r.fortCombatSeconds ?? 300) / 60;
    out.fortCycles = r.fortCycles ?? 1;
    out.fortBudget = r.fortBudget ?? 420;
  }
  put("btSwap", r.breakthroughSwap, bt);
  if (r.roulette || mode === "core.roulette") {
    if (r.rouletteSignature === false) out.rlSignature = false;
    if (r.rouletteJackpots === false) out.rlJackpots = false;
    if (r.rouletteStreakPick === false) out.rlPick = false;
    put("rlRerolls", r.rouletteRerolls);
    put("rlSwap", r.rouletteSwapOnKill);
    put("rlVariety", r.rouletteVariety);
    put("rlTeams", rlTeams);
    if (rlTeams) out.bots = Math.max(0, (r.teamSizes ?? []).reduce((a, b) => a + b, 0) - 1);
  }
  put("botSet", !s.mapBots && s.botSet ? s.botSet : void 0);
  return out;
}
const same$1 = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
function setupChanges(base, draft) {
  const live = [];
  const restart = [];
  const keys2 = /* @__PURE__ */ new Set([...Object.keys(base), ...Object.keys(draft)]);
  const modeSame = base.mode === draft.mode;
  for (const k of keys2) {
    if (same$1(base[k], draft[k])) continue;
    if (k === "scoreLimit" && draft.scoreAuto && base.scoreAuto || k === "minutes" && draft.timeAuto && base.timeAuto) continue;
    const isLive = LIVE_KEYS.includes(k) && modeSame && (k !== "teams" || (base.teams?.length ?? 0) === (draft.teams?.length ?? 0));
    (isLive ? live : restart).push(k);
  }
  return { live, restart, patched: restart.every((k) => PATCHED.includes(k)) };
}
function restartPatch(next) {
  const p = { scoreLimit: next.scoreLimit, timeLimitSeconds: next.timeLimitSeconds, respawnDelayTicks: next.respawnDelayTicks, friendlyFire: next.friendlyFire ?? "off", weather: next.weather ?? null, dayCycle: next.dayCycle ?? null };
  if (next.mode === "core.breakthrough") {
    p.breakthroughPool = next.breakthroughPool;
    p.breakthroughSectorSeconds = next.breakthroughSectorSeconds;
    p.breakthroughSwap = !!next.breakthroughSwap;
  }
  return p;
}
const WORDS = {
  mode: "mode",
  teams: "teams",
  scoreLimit: "score",
  minutes: "time",
  scoreAuto: "score",
  timeAuto: "time",
  respawn: "respawn delay",
  friendlyFire: "friendly fire",
  squadSpawn: "spawn on teammates",
  sizes: "character sizes",
  stats: "character stats",
  randomChars: "random characters",
  killstreaks: "kill streaks",
  powerupsOff: "power-ups",
  mixPickups: "mixed pickups",
  dropWeapons: "weapon drops",
  akimbo: "akimbo",
  weaponSet: "weapon set",
  botStyle: "bot style",
  botCast: "bot types",
  themedNames: "themed names",
  botSet: "your bots",
  skill: "bot skill",
  bots: "bots",
  fallDamage: "fall damage",
  vehicleDamage: "vehicle damage",
  teamNames: "team names",
  teamColors: "team colours",
  assign: "your team",
  playerTeam: "your team",
  btSwap: "second round",
  fireteams: "fireteams",
  squadSize: "squad size",
  leaders: "team leaders",
  spears: "weapons",
  discs: "weapons",
  classLimit: "classes"
};
const changeWords = (keys2) => [...new Set(keys2.map((k) => WORDS[k] ?? String(k).replace(/([A-Z])/g, " $1").toLowerCase()))];
const SKILL_LABELS = { easy: "Easy", normal: "Normal", hard: "Hard" };
const STYLE_LABELS = { mixed: "Mixed", arena: "Arena", tactical: "Tactical" };
const FF_LABELS = { off: "Off", half: "Half", on: "Full" };
function resumeKeys() {
  const cap = document.createElement("span");
  cap.className = "key-cap";
  cap.setAttribute("aria-hidden", "true");
  cap.append(...glyphs("Esc", "B", "b"));
  return cap;
}
const nextRules = (s) => s.rules ? { ...s.rules, ...s.pending ?? {} } : null;
const LIVE_RULES = ["mixPickups", "dropWeapons", "weaponSet"];
const same = (a, b) => (a ?? null) === (b ?? null) || !!a && !!b && a.length === b.length && a.every((x, i) => x === b[i]);
const rulePhrases = (p) => [
  ...p.scoreLimit !== void 0 ? [`score ${p.scoreLimit}`] : [],
  ...p.timeLimitSeconds !== void 0 ? [`time ${p.timeLimitSeconds ? `${Math.round(p.timeLimitSeconds / 60)} min` : "∞"}`] : [],
  ...p.respawnDelayTicks !== void 0 ? [`respawn ${Math.round(p.respawnDelayTicks / TICK_RATE)} s`] : [],
  ...p.friendlyFire !== void 0 ? [`friendly fire ${FF_LABELS[p.friendlyFire].toLowerCase()}`] : [],
  ...p.dayCycle !== void 0 ? [`day cycle ${dayCycleLabel(p.dayCycle)}`] : [],
  ...p.weather !== void 0 ? [`weather ${isWeatherChoice(p.weather) ? WEATHER_PRESETS[p.weather].label.toLowerCase() : "the map's"}`] : []
];
class HostPanel {
  constructor(hooks, title) {
    this.hooks = hooks;
    this.title = title;
    this.render();
  }
  hooks;
  title;
  root = el$1("details", { id: "host-controls", class: "host-controls" });
  /** The Host tab's foot (the pause menu puts it in its own foot): Resume, Apply, what Apply will do, the status. */
  foot = el$1("div", { class: "hc-foot", id: "hc-foot" });
  state = null;
  /** Settings being edited, applied together. */
  draft = null;
  status = el$1("p", { class: "hint hc-status", id: "hc-status" });
  /** People in the match besides you (kick and ban). */
  people = [];
  /** Team modes: people on each team besides you, and your team (null: spectating, or not known). */
  teamPeople = null;
  peopleKey = "";
  /** The rotation this browser keeps (offline, Host game); a server's comes in its HostState. */
  ownRotation = null;
  /** Shown first while you run the match (the Host tab's Online block); back in its home otherwise. */
  lead = null;
  /** The match's map (presets and the fit check are worked out from it), once known. */
  map = null;
  /** Even teams in the team editor (shown on while the teams are matched). */
  even = true;
  /** Why the last change to the teams stopped short (a limit). */
  stopped = null;
  /** The fit check's details are showing. */
  fitOpen = false;
  /** Apply & restart was pressed once with other people in the match: the next press does it. */
  armed = null;
  /**
   * When changed rules that need a new match apply: 'now' (Apply & restart: the match starts over with them) or
   * 'next' (Save for next match: they wait for the next match, after this one's scoreboard or Restart match, and
   * this one carries on). The host's choice stays while the panel does.
   */
  when = "now";
  /** Match Setup's tabs (hooks.setup): the view, the match as a setup, the host's edit of it; `none`: not for this map. */
  view = null;
  noView = false;
  base = null;
  baseKey = "";
  edit = null;
  grid = el$1("div", { class: "hc-grid" });
  /** The match's settings now (null: you don't run it). A change being edited stays where the match hasn't changed it meanwhile. */
  setState(state) {
    const prev = this.state;
    const d = this.draft;
    this.state = state;
    if (!state) this.draft = null;
    else {
      const fresh = { fill: state.fill, sizes: this.sizesOf(state), skill: state.skill, style: state.style, cast: state.cast, rules: nextRules(state) };
      if (d && prev && prev.map === state.map && prev.mode === state.mode) {
        if (prev.fill === state.fill && same(this.sizesOf(prev), fresh.sizes) && d.sizes.length === fresh.sizes.length) {
          fresh.fill = d.fill;
          fresh.sizes = d.sizes;
        }
        if (prev.skill === state.skill) fresh.skill = d.skill;
        if (prev.style === state.style) fresh.style = d.style;
        if (same(prev.cast, state.cast)) fresh.cast = d.cast;
        const was = nextRules(prev);
        if (d.rules && fresh.rules && was) {
          for (const k of Object.keys(fresh.rules)) if (was[k] === fresh.rules[k]) fresh.rules[k] = d.rules[k];
        }
      }
      this.draft = fresh;
    }
    this.render();
  }
  /** The match's map: the size presets and the fit check are worked out from it. */
  setMap(map) {
    this.map = map;
    if (this.state) this.render();
  }
  /**
   * The roster's people (not bots), you left out: whoever runs the match can kick or ban them. `teams`: how
   * many of them are on each team, and yours (team modes), so each team reads as who's on it.
   */
  setPeople(people, teams = null) {
    const key = `${people.map((p) => `${p.slot}:${p.name}`).join("|")}/${teams ? `${teams.others.join()}:${teams.you}` : ""}`;
    if (key === this.peopleKey) return;
    this.peopleKey = key;
    this.people = people;
    this.teamPeople = teams;
    if (this.state) this.render();
  }
  /** The rotation kept by this browser (null: the host's state carries it, or there is none). */
  setRotation(rotation) {
    this.ownRotation = rotation;
    if (this.state) this.render();
  }
  /** Put `node` (with its listeners) first while you run the match; otherwise it sits first in `home`. */
  setLead(node, home) {
    this.lead = { node, home };
    if (this.state) this.render();
  }
  /** Take the panel off the page; the lead goes back home (the next match's panel picks it up). */
  remove() {
    if (this.lead && this.lead.node.parentElement !== this.lead.home) this.lead.home.prepend(this.lead.node);
    this.lead = null;
    this.view?.close();
    this.root.remove();
    this.foot.remove();
  }
  get controlling() {
    return !!this.state;
  }
  /** Remove a person (the Players card's Kick; also a player's card): they may rejoin. Only someone in the match. */
  kick(slot) {
    if (!this.controlling || !this.people.some((p) => p.slot === slot)) return false;
    this.hooks.command({ c: "kick", slot });
    return true;
  }
  setStatus(text, error = false) {
    this.status.textContent = text;
    this.status.classList.toggle("error", error);
  }
  /** The match's own cards: Match (change map, restart, end) and the people (kick, ban), and the panel's summary line. */
  matchCards(s, now) {
    const pending = s.pending && Object.keys(s.pending).length ? s.pending : null;
    const routine = [];
    if (this.hooks.changeMap) {
      const mapBtn = el$1("button", { id: "hc-map", textContent: "Change map…", title: "Pick another map (and mode): the match starts over there with the same players and bots" });
      mapBtn.addEventListener("click", () => this.hooks.changeMap?.());
      routine.push(mapBtn);
    }
    const restart = el$1("button", { id: "hc-restart", class: "danger", textContent: "Restart match", title: pending ? "Start over with the rules saved for the next match (asks for a second click)" : "Start the match over on this map (asks for a second click)" });
    confirmTwice(restart, "Click again to restart", () => this.hooks.command({ c: "restart" }));
    const end = el$1("button", { id: "hc-end", class: "danger", textContent: "End match", title: "End the match now and show the scoreboard (asks for a second click)" });
    confirmTwice(end, "Click again to end", () => this.hooks.command({ c: "end" }));
    const matchCard = card("Match", null, ...routine.length ? [el$1("div", { class: "hc-actions" }, ...routine)] : [], el$1("div", { class: "hc-actions hc-danger" }, restart, end));
    const people = this.people.length ? [
      card(
        "Players",
        null,
        ...this.people.map((p) => {
          const kick = el$1("button", { id: `hc-kick-${p.slot}`, textContent: "Kick", title: `Remove ${p.name} (they may rejoin)` });
          kick.addEventListener("click", () => this.hooks.command({ c: "kick", slot: p.slot }));
          const ban = el$1("button", { id: `hc-ban-${p.slot}`, class: "danger", textContent: "Ban", title: `Remove ${p.name} and keep them out` });
          ban.addEventListener("click", () => window.confirm(`Ban ${p.name} from this ${this.title === "Admin" ? "server" : "game"}?`) && this.hooks.command({ c: "ban", slot: p.slot }));
          return el$1("div", { class: "hc-row hc-person" }, el$1("span", { textContent: p.name }), kick, ban);
        })
      )
    ] : [];
    const label = s.teams ? now.every((n) => n === now[0]) ? teamsLabel(s.teams, now[0]) : now.join("v") : `${s.fill} players`;
    const summary = el$1("summary", {}, `Match (${this.title.toLowerCase()})`, el$1("small", { textContent: ` ${label} · ${MODE_LABELS[s.mode]} · ${SKILL_LABELS[s.skill]} bots` }));
    return { summary, matchCard, people };
  }
  /**
   * The Host tab as Match Setup (hooks.setup): Match Setup's tabs for the match, then the match's own cards (the
   * Online block, Match, the rotation, the people). False where it can't be (the match not known yet, a map Match
   * Setup doesn't list): the panel's own settings then. The tabs stay on the page across redraws (scroll, focus);
   * a change in the match itself (Apply, a restart) starts the edit again from it.
   */
  drawSetup(s) {
    const hook = this.hooks.setup;
    const base = hook && !this.noView ? hook.base() : null;
    if (!hook || !base) return false;
    const key = JSON.stringify(base);
    if (key !== this.baseKey) {
      this.baseKey = key;
      this.base = base;
      this.edit = structuredClone(base);
      this.view?.set(this.edit);
    }
    if (!this.view) {
      this.view = hook.panel(this.edit, (x) => {
        this.edit = x;
        if (this.state) this.drawSetupFoot(this.state);
      });
      if (!this.view) {
        this.noView = true;
        return false;
      }
    }
    const { summary, matchCard, people } = this.matchCards(s, this.sizesOf(s));
    const open = this.root.open;
    if (this.root.children[1] !== this.view.root) this.root.replaceChildren(summary, this.view.root, this.grid);
    else this.root.firstElementChild.replaceWith(summary);
    this.grid.replaceChildren(...this.lead ? [this.lead.node] : [], matchCard, ...this.rotationSection(s), ...people);
    this.root.open = open;
    this.drawSetupFoot(s);
    return true;
  }
  /** What the edit changes now, in the foot's words ("+2 bots", "hard bots", "mixed pickups on"). */
  livePhrases(s, b, e, keys2) {
    const out = [];
    const total = (x) => x.teams ? x.teams.reduce((a, n) => a + n, 0) : x.bots + 1;
    const delta = total(e) - total(b);
    if (delta) out.push(`${delta > 0 ? "+" : "−"}${Math.abs(delta)} bot${Math.abs(delta) === 1 ? "" : "s"}`);
    else if (keys2.includes("teams")) out.push(e.teams.join("v"));
    if (keys2.includes("skill")) out.push(`${SKILL_LABELS[e.skill].toLowerCase()} bots`);
    if (keys2.includes("botStyle")) out.push(`${STYLE_LABELS[e.botStyle ?? "mixed"].toLowerCase()} style`);
    if (keys2.includes("botCast")) out.push("bot characters");
    if (keys2.includes("botSet")) out.push("your bots");
    if (keys2.includes("mixPickups")) out.push(`mixed pickups ${e.mixPickups ? "on" : "off"}`);
    if (keys2.includes("dropWeapons")) out.push(`weapon drops ${e.dropWeapons === false ? "off" : "on"}`);
    if (keys2.includes("weaponSet")) out.push(`${e.weaponSet ? getWeaponSet(e.weaponSet).name : `the map's (${getWeaponSet(s.mapWeaponSet).name})`} weapons`);
    return out;
  }
  /** The restart's changes in words: score and time with what they'll be, a switch on or off ("score 16", "spawn on teammates off"). */
  restartPhrases(b, e, keys2) {
    const rest = keys2.filter((k) => !["scoreLimit", "scoreAuto", "minutes", "timeAuto"].includes(k));
    const on = (k) => {
      const v = typeof e[k] === "boolean" ? e[k] : typeof b[k] === "boolean" ? !b[k] : null;
      return v === null ? "" : v ? " on" : " off";
    };
    return [
      ...keys2.includes("scoreLimit") || keys2.includes("scoreAuto") ? [`score ${e.scoreLimit}`] : [],
      ...keys2.includes("minutes") || keys2.includes("timeAuto") ? [`time ${e.minutes ? `${e.minutes} min` : "∞"}`] : [],
      ...new Set(rest.map((k) => `${changeWords([k])[0]}${on(k)}`))
    ];
  }
  /**
   * The foot with Match Setup's tabs: Resume, then one button saying what it will do: Apply now (every change
   * applies live) or Restart with these (one needs a new match: it starts over with all of them); a line saying what.
   */
  drawSetupFoot(s) {
    const b = this.base;
    const e = this.edit;
    if (!b || !e) return;
    const c = setupChanges(b, e);
    const restart = c.restart.length > 0;
    const any = restart || c.live.length > 0;
    const resume = el$1("button", { type: "button", class: "primary", id: "hc-resume", textContent: "Resume", title: "Back to the game (Esc)" });
    resume.prepend(resumeKeys());
    resume.addEventListener("click", () => this.hooks.resume?.());
    const apply = el$1("button", { type: "button", class: `hc-apply${restart ? " restart" : ""}`, id: "hc-apply", textContent: restart ? "Restart with these" : "Apply now", disabled: !any });
    apply.title = !any ? "Change something above first" : restart ? "Start the match over with these settings (scores reset): some only change with a new match" : "Apply these changes now (bots join or leave one at a time)";
    apply.addEventListener("click", () => {
      if (!any) return;
      if (restart && this.people.length && !this.armed) {
        apply.textContent = "Click again to restart";
        apply.classList.add("armed");
        this.armed = setTimeout(() => {
          this.armed = null;
          if (apply.isConnected && this.state) this.drawSetupFoot(this.state);
        }, 3e3);
        return;
      }
      if (this.armed) clearTimeout(this.armed);
      this.armed = null;
      this.applySetup(s, e, c);
    });
    const live = this.livePhrases(s, b, e, c.live);
    const text = !any ? "No changes" : restart ? `${[...live, ...this.restartPhrases(b, e, c.restart)].join(", ")}: the match starts over with them` : live.join(", ");
    const what = el$1("span", { class: "hc-changes", id: "hc-changes", textContent: text, title: text });
    this.foot.replaceChildren(resume, apply, what, this.status);
  }
  /**
   * Apply the edit: what changes live through the host's commands (bots, the live rules); a restart that the match
   * takes itself (score, time, respawn, friendly fire, weather) as its rules then Restart; any other, a new match
   * with the whole setup (hooks.setup.restart).
   */
  applySetup(s, e, c) {
    const map = this.map && this.map.metadata.id === s.map ? this.map : null;
    if (!map) return;
    if (c.restart.length && !c.patched) return this.hooks.setup?.restart(e);
    const next = rulesFromSetup(e, map, s.max);
    const cmd = { c: "bots" };
    if (c.live.includes("bots") || c.live.includes("teams")) {
      const sizes = next.rules.teamSizes;
      if (s.teams && sizes) {
        if (sizes.every((n) => n === sizes[0])) cmd.teamSize = sizes[0];
        else cmd.teamSizes = [...sizes];
      } else cmd.fill = next.fill;
    }
    if (c.live.includes("skill")) cmd.skill = e.skill;
    if (c.live.includes("botStyle")) cmd.style = e.botStyle ?? "mixed";
    if (c.live.includes("botCast")) cmd.cast = e.botCast ?? null;
    if (c.live.includes("botSet")) cmd.botSet = e.botSet ?? null;
    if (Object.keys(cmd).length > 1) this.hooks.command(cmd);
    const rules = c.restart.length ? restartPatch(next.rules) : {};
    if (c.live.includes("mixPickups")) rules.mixPickups = !!e.mixPickups;
    if (c.live.includes("dropWeapons")) rules.dropWeapons = e.dropWeapons !== false;
    if (c.live.includes("weaponSet")) rules.weaponSet = e.weaponSet ?? null;
    if (Object.keys(rules).length) this.hooks.command({ c: "rules", rules });
    if (c.restart.length) this.hooks.command({ c: "restart" });
  }
  /**
   * The map rotation: the maps played in turn after each match, each in its mode. Add (the map picker),
   * remove, move up and down, start from a preset, shuffle, skip to the next now; "Next up" says where the
   * match goes. Every change sends the whole list (the host checks it).
   */
  rotationSection(s) {
    const hook = this.hooks.rotation;
    const r = this.ownRotation ?? s.rotation ?? null;
    if (!hook || !r) return [];
    const entries = r.entries.map((e) => ({ map: e.map, mode: e.mode }));
    const set = (list2) => this.hooks.command({ c: "rotation", entries: list2 });
    const next = r.next !== null ? r.entries[r.next] : void 0;
    const head = el$1("p", { class: "hc-rot-next", id: "hc-rot-next", textContent: next ? `Next up: ${next.name} · ${MODE_LABELS[next.mode]}` : r.vote ? "Empty: everyone votes on the next map from our maps for this mode. Add maps to put them on the ballot first." : "Empty: the match replays this map. Add maps, or start from a preset." });
    const list = el$1("ol", { class: "hc-rot", id: "hc-rot-list" });
    r.entries.forEach((e, i) => {
      const button = (id, text, title, disabled, act) => {
        const b = el$1("button", { id: `hc-rot-${id}-${i}`, textContent: text, title, disabled });
        b.addEventListener("click", act);
        return b;
      };
      const swap = (j) => {
        const l = [...entries];
        [l[i], l[j]] = [l[j], l[i]];
        set(l);
      };
      const label = el$1("span", { textContent: `${e.name} ` }, el$1("small", { textContent: MODE_LABELS[e.mode] }));
      const li = el$1(
        "li",
        { class: i === r.current ? "now" : i === r.next ? "next" : "", title: i === r.current ? "Playing now" : i === r.next ? "Next up" : "" },
        label,
        button("up", "↑", "Move up", i === 0, () => swap(i - 1)),
        button("down", "↓", "Move down", i === r.entries.length - 1, () => swap(i + 1)),
        button("del", "✕", "Remove", false, () => set(entries.filter((_, j) => j !== i)))
      );
      list.append(li);
    });
    const add2 = el$1("button", { id: "hc-rot-add", textContent: "Add map…", title: `Pick a map and mode for the rotation (up to ${ROTATION_MAX})`, disabled: r.entries.length >= ROTATION_MAX });
    add2.addEventListener("click", () => hook.add());
    const preset = el$1("select", { id: "hc-rot-preset", title: "Replace the rotation with a built-in one" });
    preset.append(new Option("Start from a preset…", ""));
    for (const p of hook.presets) {
      const o = new Option(`${p.name} (${p.maps.length})`, p.id);
      o.title = p.description;
      preset.append(o);
    }
    preset.addEventListener("change", () => {
      const p = hook.presets.find((x) => x.id === preset.value);
      if (p) this.hooks.command({ c: "rotation", entries: p.maps.map((m) => ({ map: m.map, mode: m.mode })), shuffle: p.shuffle });
    });
    const shuffle = el$1("input", { type: "checkbox", id: "hc-rot-shuffle", checked: r.shuffle });
    shuffle.addEventListener("change", () => this.hooks.command({ c: "rotation", shuffle: shuffle.checked }));
    const skip2 = el$1("button", { id: "hc-rot-skip", textContent: "Skip to next", title: next ? `Go to ${next.name} now` : "The rotation is empty", disabled: !next });
    skip2.addEventListener("click", () => this.hooks.command({ c: "skip" }));
    const clear = el$1("button", { id: "hc-rot-clear", textContent: "Clear", title: "Empty the rotation (matches replay their map)", disabled: !r.entries.length });
    clear.addEventListener("click", () => set([]));
    const vote = r.vote === void 0 ? null : el$1("input", { type: "checkbox", id: "hc-rot-vote", checked: r.vote });
    vote?.addEventListener("change", () => this.hooks.command({ c: "rotation", vote: vote.checked }));
    const voteRow = vote ? [el$1("div", { class: "hc-row hc-rot-tools" }, el$1("label", { class: "hc-check", title: "At the end of a match everyone votes on the next map: two or three of our maps that fit the players here, the rotation's next first. Ties go to your vote. Off: plain rotation (an empty one replays the map)." }, vote, " Vote on the next map"))] : [];
    return [
      card(
        "Rotation",
        null,
        head,
        ...r.entries.length ? [list] : [],
        el$1("div", { class: "hc-row hc-rot-tools" }, add2, preset),
        el$1("div", { class: "hc-row hc-rot-tools" }, el$1("label", { class: "hc-check" }, shuffle, " Shuffle"), skip2, clear),
        ...voteRow
      )
    ];
  }
  /** The Bots window over the pause menu: Apply sends the whole set (the match swaps bots in one at a time). */
  openBots(s) {
    if (document.getElementById("bot-manager")) return;
    releasePointer();
    const teams = s.teams ? Array.from({ length: s.teams }, (_, i) => ({ name: s.teamNames?.[i] ?? DEFAULT_TEAMS[i]?.name ?? `Team ${i + 1}`, color: s.teamColors?.[i] ?? DEFAULT_TEAMS[i]?.color ?? "#00d1ff" })) : [];
    const players = s.teams ? this.sizesOf(s).reduce((a, b) => a + b, 0) : s.fill;
    const opener = document.getElementById("hc-bots");
    const win = botManager({
      set: s.botSet ?? null,
      teams,
      presets: BOT_SET_PRESETS,
      applyLabel: "Apply",
      note: `Applies to this match now: bots swap in one at a time. ${players} players in all, you included.`,
      players: Math.max(0, players - 1),
      onApply: (set) => this.hooks.command({ c: "bots", botSet: set }),
      onClose: () => (document.getElementById("hc-bots") ?? opener)?.focus()
    });
    (document.getElementById("pause") ?? document.body).append(win);
  }
  /** Every team's size (an older server only says the largest). */
  sizesOf(s) {
    if (!s.teams) return [];
    return s.sizes?.length === s.teams ? [...s.sizes] : Array.from({ length: s.teams }, () => s.teamSize ?? 1);
  }
  /** The draft as a match setup, for the presets and the fit check (the map's own rules otherwise). */
  asSetup(s, d) {
    return { map: s.map, mode: s.mode, bots: Math.max(0, d.fill - 1), skill: d.skill, scoreLimit: d.rules?.scoreLimit ?? 0, minutes: Math.round((d.rules?.timeLimitSeconds ?? 0) / 60), ...s.teams ? { teams: [...d.sizes] } : {} };
  }
  /**
   * What the draft changes, as short phrases for the foot ("+2 bots", "score 16"): `live`, now; `restart`, the rules
   * that need a new match, against what plays now (Apply & restart plays them, any saved for the next match too);
   * `fresh`, those not saved for the next match yet (Save for next match saves them).
   */
  changes(s, d) {
    const now = this.sizesOf(s);
    const live = [];
    const total = (sizes, fill) => s.teams ? sizes.reduce((a, b) => a + b, 0) : fill;
    const delta = total(d.sizes, d.fill) - total(now, s.fill);
    if (delta) live.push(`${delta > 0 ? "+" : "−"}${Math.abs(delta)} bot${Math.abs(delta) === 1 ? "" : "s"}`);
    else if (s.teams && !same(d.sizes, now)) live.push(d.sizes.join("v"));
    if (d.skill !== s.skill) live.push(`${SKILL_LABELS[d.skill].toLowerCase()} bots`);
    if (d.style !== s.style) live.push(`${STYLE_LABELS[d.style].toLowerCase()} style`);
    if (d.cast !== void 0 && !same(d.cast, s.cast)) live.push("bot characters");
    const liveRules = {};
    const restartRules = {};
    const freshRules = {};
    const want = nextRules(s);
    const r = d.rules;
    if (r && want && s.rules) {
      for (const k of Object.keys(r)) {
        if (LIVE_RULES.includes(k)) {
          if (r[k] !== s.rules[k]) liveRules[k] = r[k];
          continue;
        }
        if (r[k] !== s.rules[k] || r[k] !== want[k]) restartRules[k] = r[k];
        if (r[k] !== want[k]) freshRules[k] = r[k];
      }
      if (liveRules.mixPickups !== void 0) live.push(`mixed pickups ${liveRules.mixPickups ? "on" : "off"}`);
      if (liveRules.dropWeapons !== void 0) live.push(`weapon drops ${liveRules.dropWeapons ? "on" : "off"}`);
      if (liveRules.weaponSet !== void 0) live.push(`${liveRules.weaponSet ? getWeaponSet(liveRules.weaponSet).name : `the map's (${getWeaponSet(s.mapWeaponSet).name})`} weapons`);
    }
    return { live, restart: rulePhrases(restartRules), fresh: rulePhrases(freshRules), liveRules, restartRules, freshRules };
  }
  /**
   * Send what the draft changes: the live part now, then the rules, then (`when` 'now', when any needs it) the
   * restart. 'next': the rules wait for the next match (the match keeps them: HostControl's pending rules).
   */
  apply(when) {
    const s = this.state;
    const d = this.draft;
    if (!s || !d) return;
    const c = this.changes(s, d);
    const now = this.sizesOf(s);
    const cmd = { c: "bots" };
    if (s.teams) {
      if (!same(d.sizes, now)) {
        if (d.sizes.every((n) => n === d.sizes[0])) cmd.teamSize = d.sizes[0];
        else cmd.teamSizes = [...d.sizes];
      }
    } else if (d.fill !== s.fill) cmd.fill = d.fill;
    if (d.skill !== s.skill) cmd.skill = d.skill;
    if (d.style !== s.style) cmd.style = d.style;
    if (d.cast !== void 0 && !same(d.cast, s.cast)) cmd.cast = d.cast;
    if (Object.keys(cmd).length > 1) this.hooks.command(cmd);
    const rules = { ...c.liveRules, ...when === "now" ? c.restartRules : c.freshRules };
    if (Object.keys(rules).length) this.hooks.command({ c: "rules", rules });
    if (when === "now" && c.restart.length) this.hooks.command({ c: "restart" });
  }
  render() {
    const open = this.root.open;
    const s = this.state;
    const d = this.draft;
    this.root.hidden = !s && !this.hooks.login;
    if (!s || !d) {
      if (this.lead && this.lead.node.parentElement !== this.lead.home) this.lead.home.prepend(this.lead.node);
      const token = el$1("input", { id: "hc-token", type: "password", placeholder: "Admin token", autocomplete: "off" });
      const login = el$1("button", { id: "hc-login", textContent: "Log in" });
      login.addEventListener("click", () => token.value.trim() && this.hooks.login?.(token.value.trim()));
      this.root.replaceChildren(el$1("summary", {}, "Server admin"), el$1("p", { class: "hint", textContent: "The server's ADMIN_TOKEN lets you change bots and map, restart and end the match." }), el$1("div", { class: "hc-row" }, token, login), this.status);
      this.root.open = open;
      this.foot.replaceChildren();
      return;
    }
    if (this.drawSetup(s)) return;
    const redraw = () => this.render();
    const now = this.sizesOf(s);
    const map = this.map && this.map.metadata.id === s.map ? this.map : null;
    const coop = s.mode === "core.coop" || s.mode === "core.zombies" || s.mode === "core.horde";
    const r = d.rules;
    const players = s.teams ? d.sizes.reduce((a, b) => a + b, 0) : d.fill;
    const sug = r && limitsScale(s.mode) ? suggestedLimits(s.mode, players, s.teams ? d.sizes : void 0) : null;
    const suggestion = [];
    const bt = s.mode === "core.breakthrough";
    const btSecs = r?.breakthroughSectorSeconds ?? 240;
    if (r && sug) {
      const size = s.teams && d.sizes.length <= 4 ? d.sizes.join("v") : `${players} players`;
      const off = bt ? r.breakthroughPool !== sug.scoreLimit || btSecs !== sug.minutes * 60 : r.scoreLimit !== sug.scoreLimit || r.timeLimitSeconds !== sug.minutes * 60;
      const use = el$1("button", { type: "button", class: "link", id: "hc-use-suggested", textContent: "Use suggested", title: "Set the score and time suggested for this many players and bots (they apply with a new match: Apply & restart, or Save for next match)" });
      use.addEventListener("click", () => {
        if (bt) {
          r.breakthroughPool = sug.scoreLimit;
          r.breakthroughSectorSeconds = sug.minutes * 60;
        } else {
          r.scoreLimit = sug.scoreLimit;
          r.timeLimitSeconds = sug.minutes * 60;
        }
        redraw();
      });
      suggestion.push(el$1("p", { class: "setup-hint limits-line", id: "hc-suggest" }, el$1("span", { textContent: `Suggested for ${size}: ${limitsText(s.mode, sug)}${bt ? " a sector" : ""}.` }), ...off ? [use] : []));
    }
    const fields = !r ? [] : bt ? [
      field("Reinforcements", "Respawns per attacker (the pool is this times the attacking team, topped up by half as much for each sector taken).", stepper({ value: r.breakthroughPool, min: 1, max: BREAKTHROUGH_POOL_MAX, id: "hc-score", label: "reinforcements per attacker", onChange: (v) => (r.breakthroughPool = v, redraw()) }), { restart: true }),
      field("Sector time", "Minutes each sector puts on the clock (taking one adds the next one's).", stepper({ value: Math.round(btSecs / 60), min: 1, max: 15, id: "hc-minutes", fmt: (v) => `${v} min`, onChange: (v) => (r.breakthroughSectorSeconds = v * 60, redraw()) }), { restart: true }),
      field("Second round", "A second round with the sides swapped.", choice([["off", "One round"], ["on", "Swap sides"]], r.breakthroughSwap ? "on" : "off", (v) => (r.breakthroughSwap = v === "on", redraw()), "hc-bt-swap"), { restart: true })
    ] : [
      // Small scores step by one (a capture, a round); big ones by more (10, 50, 100).
      field("Score limit", "Score that wins (0: none).", stepper({ value: r.scoreLimit, min: 0, max: SCORE_LIMIT_MAX, step: r.scoreLimit < 50 ? 1 : scoreStep(r.scoreLimit), id: "hc-score", label: "score limit", onChange: (v) => (r.scoreLimit = v, redraw()) }), { restart: true }),
      field("Time limit", "Minutes until the match ends (∞: none).", stepper({ value: Math.round(r.timeLimitSeconds / 60), min: 0, max: 120, id: "hc-minutes", fmt: (v) => v ? `${v} min` : "∞", onChange: (v) => (r.timeLimitSeconds = v * 60, redraw()) }), { restart: true })
    ];
    const win = r ? [card("To win", null, el$1("div", { class: "field-grid" }, ...fields), ...suggestion)] : [];
    const rows = [];
    const setup = this.asSetup(s, d);
    const deviceMax = s.max;
    if (map) {
      const pickPlayers = mapPickPlayers(map.metadata.recommendedPlayers);
      const presets = sizePresets(s.mode, map, { teams: s.teams || void 0, deviceMax, device: "this match", pickPlayers }).filter((p) => !s.teams || p.teams?.length === s.teams);
      const on = matchingPreset(setup, map, presets, deviceMax);
      rows.push(
        sizeChips(presets, on, s.teams ? d.sizes.join("v") : `${d.fill} players`, (p) => {
          if (p.teams) {
            d.sizes = [...p.teams];
            this.even = p.teams.every((n) => n === p.teams[0]);
          } else d.fill = p.players ?? d.fill;
          this.stopped = null;
          redraw();
        }, "hc-sizes")
      );
    }
    if (s.teams) {
      const names = d.sizes.map((_, i) => s.teamNames?.[i] ?? DEFAULT_TEAMS[i]?.name ?? `Team ${i + 1}`);
      rows.push(
        teamEditor({
          id: "hc",
          state: { sizes: d.sizes, names, colors: d.sizes.map((_, i) => s.teamColors?.[i] ?? DEFAULT_TEAMS[i]?.color ?? "#00d1ff"), you: this.teamPeople?.you ?? null },
          ...this.teamPeople ? { people: this.teamPeople.others } : {},
          countLocked: "The number of teams is set when the match starts: change it from Play → Match setup, or Change map.",
          namesLocked: "Names and colours are set when the match starts (Play → Match setup).",
          cap: { max: s.max, by: "device" },
          device: "this match",
          mode: s.mode,
          even: { on: this.even && d.sizes.every((n) => n === d.sizes[0]), onToggle: (on) => this.even = on },
          stopped: this.stopped,
          onChange: (next, stopped) => {
            d.sizes = next.sizes;
            this.stopped = stopped;
            redraw();
          }
        }),
        el$1("p", { class: "setup-hint", textContent: "Bots join or leave to fit, at once when you Apply. People who join take bots' places. Drag a bot pip to move it to another team." })
      );
    } else {
      rows.push(
        settingRow(coop ? "Squad" : "Players", coop ? "You and your bot squadmates." : "Everyone in the match, you included; bots fill the rest.", stepper({ value: d.fill, min: 1, max: s.max, id: "hc-players", label: coop ? "squad" : "players", onChange: (v) => (d.fill = v, redraw()) })),
        el$1("p", { class: "setup-hint", id: "hc-players-line", textContent: `${peopleAndBots(1 + this.people.length, Math.max(0, d.fill - 1 - this.people.length), coop ? "squadmate" : "bot")}. People who join take bots' places.` })
      );
    }
    let fitTag = null;
    if (map) {
      const fit = setupFit(setup, map, { deviceMax, device: "this match", pickPlayers: mapPickPlayers(map.metadata.recommendedPlayers) });
      fitTag = fitChip(fit, this.fitOpen, () => (this.fitOpen = !this.fitOpen, redraw()), "hc-fit");
      const shown = this.fitOpen ? fit.items : fit.items.filter((i) => i.level === "problem");
      const fix = (f) => {
        if (f.teams && f.teams.length === d.sizes.length) d.sizes = [...f.teams];
        else if (f.players) d.fill = f.players;
        redraw();
      };
      if (shown.length) rows.unshift(fitList(shown, fix, "hc-fit-list"));
    }
    const live = el$1("span", { class: "when-tag live", textContent: "Live", title: "Changes the match now (Apply)" });
    const botRows = [
      settingRow("Bot skill", "Easy bots aim slowly and miss often; hard ones react fast, use cover and lead their shots.", choice(HOST_BOT_SKILLS.map((v) => [v, SKILL_LABELS[v]]), d.skill, (v) => (d.skill = v, redraw()), "hc-skill")),
      settingRow("Bot style", "Mixed: every character plays its own way. Arena: always moving (Quake). Tactical: careful, cover, held angles (Counter-Strike).", choice(HOST_BOT_STYLES.map((v) => [v, STYLE_LABELS[v]]), d.style, (v) => (d.style = v, redraw()), "hc-style"))
    ];
    if (s.botSet !== void 0) {
      const bots = el$1("button", { id: "hc-bots", textContent: "Bots…", title: "Your own bots: names, looks, skill, style, team and squad (the window applies them live: bots swap in one at a time)" });
      bots.addEventListener("click", () => this.openBots(s));
      botRows.push(settingRow("Bot set", "Your own bots by name, look, skill, style, team and squad; random bots fill the rest unless the set says only these.", el$1("div", { class: "bot-set-line" }, el$1("span", { class: "bot-set-sum", id: "hc-bots-sum", textContent: `${s.mapBots ? "The map's: " : ""}${botSetLabel(s.botSet)}`, title: `${s.mapBots ? "The map's own bots: " : ""}${botSetLabel(s.botSet)}` }), bots)));
    }
    if (d.cast !== void 0) {
      botRows.push(el$1("div", { class: "bot-block", id: "hc-bot-types" }, el$1("h4", { class: "pane-title" }, "Bot types ", infoTip("Which characters random bots play (every one ticked: all; Map's own: the map maker's choice). Random bots out of it change look and name when you Apply. Your bot set keeps its own.")), botTypePicker({ value: d.cast ?? void 0, mapCast: s.mapCast ?? [], id: "hc-cast", onChange: (v) => (d.cast = v ?? null, redraw()) })));
    }
    const ruleRows = [];
    if (r) {
      ruleRows.push(
        settingRow("Respawn delay", "Seconds before players are back in.", stepper({ value: Math.round(r.respawnDelayTicks / TICK_RATE), min: 0, max: 30, id: "hc-respawn", fmt: (v) => `${v} s`, onChange: (v) => (r.respawnDelayTicks = v * TICK_RATE, redraw()) }), { restart: true }),
        settingRow("Friendly fire", "Whether shots and blasts hurt teammates.", choice(["off", "half", "on"].map((v) => [v, FF_LABELS[v]]), r.friendlyFire, (v) => (r.friendlyFire = v, redraw()), "hc-ff", isTeamMode(s.mode) || coop ? null : `No teammates in ${MODE_LABELS[s.mode]}.`), { restart: true })
      );
      if (s.rules?.mixPickups !== void 0) ruleRows.push(settingRow("Mix up weapon pickups", 'Every weapon pickup not marked "keep fixed" in MapMaker holds a random weapon of the same kind as the one placed there, and a new one each time it comes back. Applies at once.', choice([["off", "Off"], ["on", "On"]], r.mixPickups ? "on" : "off", (v) => (r.mixPickups = v === "on", redraw()), "hc-mix"), { live: true }));
      if (s.rules?.weaponSet !== void 0 && s.mode !== "core.discs") ruleRows.push(settingRow("Weapon set", "What everyone spawns with and what the weapon and grenade pickups hold (Map default: the map maker's choice). Applies at once: the pickups change now, and everyone's next life spawns with the set.", weaponSetSelect(r.weaponSet ?? void 0, s.mapWeaponSet ?? "standard", (v) => (r.weaponSet = v ?? null, redraw()), "hc-weapons"), { live: true }));
      if (s.rules?.weather !== void 0) ruleRows.push(settingRow("Weather", `Rain, snow, wind and fog for everyone (fog: everyone sees less far). Map: the map maker's choice (${s.mapWeather ?? "Clear"}). Fixed while a match plays: it changes from the next match.`, weatherSelect(r.weather ?? void 0, s.mapWeather ?? "Clear", (v) => (r.weather = v ?? null, redraw()), "hc-weather"), { restart: true }));
      if (s.rules?.dayCycle !== void 0) ruleRows.push(settingRow("Day cycle", `The time of day moves while the match plays: a whole day in this many minutes, from the map's time of day. Maps cycle over 24 minutes unless their maker chose another length or Off. Map: the map maker's choice (${dayCycleLabel(s.mapDayCycle ?? 24)}). Off: the time stays fixed. It changes from the next match.`, dayCycleSelect(r.dayCycle ?? void 0, s.mapDayCycle ?? 24, (v) => (r.dayCycle = v ?? null, redraw()), "hc-daycycle"), { restart: true }));
      if (s.rules?.dropWeapons !== void 0 && s.mode !== "core.discs") ruleRows.push(settingRow("Drop weapon on death", "A fallen player's or bot's primary with ammo left lies at the body for 30 s, with exactly that ammo; the rest of what they carried is recycled. Applies at once (off clears the ones lying about).", choice([["on", "On"], ["off", "Off"]], r.dropWeapons ? "on" : "off", (v) => (r.dropWeapons = v === "on", redraw()), "hc-drops"), { live: true }));
    }
    const pending = s.pending && Object.keys(s.pending).length ? s.pending : null;
    if (pending) ruleRows.push(el$1("p", { class: "hc-pending", id: "hc-pending", textContent: `Saved for the next match: ${rulePhrases(pending).join(", ")}. They play once this match ends (or on Restart match, or a map change).` }));
    const { summary, matchCard, people } = this.matchCards(s, now);
    const teamsTitle = s.teams ? isTwoTeamMode(s.mode) ? "Teams" : "Players & teams" : coop ? "Squad" : "Players";
    this.root.replaceChildren(
      summary,
      el$1(
        "div",
        { class: "hc-grid" },
        ...this.lead ? [this.lead.node] : [],
        ...win,
        card(teamsTitle, fitTag ? el$1("span", { class: "hc-tags" }, fitTag, live) : live, ...rows),
        card("Bots", live.cloneNode(true), ...botRows),
        ...ruleRows.length ? [card("Rules", null, ...ruleRows)] : [],
        matchCard,
        ...this.rotationSection(s),
        ...people
      )
    );
    this.root.open = open;
    this.drawFoot(s, d);
  }
  /**
   * The foot, always in view: Resume, then Apply, named by what it will do: Apply now (everything changes live),
   * Apply & restart (a rule that needs a new match changed: the match starts over with it) or Save for next match
   * (those rules wait for the next match and this one carries on). While such a rule has changed, beside it the
   * choice between the last two (Restart now | Next match); then a line saying what will happen, and the status.
   */
  drawFoot(s, d) {
    const c = this.changes(s, d);
    const rules = c.restart.length > 0;
    const next = rules && this.when === "next";
    const restart = rules && !next;
    const any = c.live.length > 0 || (next ? c.fresh.length > 0 : rules);
    const resume = el$1("button", { type: "button", class: "primary", id: "hc-resume", textContent: "Resume", title: "Back to the game (Esc)" });
    resume.prepend(resumeKeys());
    resume.addEventListener("click", () => this.hooks.resume?.());
    const saving = next && (c.fresh.length > 0 || !c.live.length);
    const apply = el$1("button", { type: "button", class: `hc-apply${restart ? " restart" : saving ? " next" : ""}`, id: "hc-apply", textContent: restart ? "Apply & restart" : saving ? "Save for next match" : "Apply now", disabled: !any });
    apply.title = !any ? next ? "Saved already: the next match plays with it" : "Change something above first" : restart ? "Apply these changes and start the match over (scores reset): some rules only change with a new match" : next ? `Keep the changed rules for the next match (after this one's scoreboard, or Restart match): this match carries on${c.live.length ? "; players and bots change now" : ""}` : "Apply these changes now (bots join or leave one at a time)";
    const others = this.people.length;
    apply.addEventListener("click", () => {
      if (!any) return;
      if (restart && others && !this.armed) {
        apply.textContent = "Click again to restart";
        apply.classList.add("armed");
        this.armed = setTimeout(() => {
          this.armed = null;
          if (apply.isConnected) this.drawFoot(s, d);
        }, 3e3);
        return;
      }
      if (this.armed) clearTimeout(this.armed);
      this.armed = null;
      this.apply(next ? "next" : "now");
    });
    const when = rules ? [
      segmented(
        [
          ["now", "Restart now", null, "hc-when-now", "Apply restarts the match now with the changed rules (scores reset)."],
          ["next", "Next match", null, "hc-when-next", "Save the changed rules for the next match: this one carries on, and they play after its scoreboard (or when you restart it, or change map). Players and bots still change now."]
        ],
        this.when,
        (v) => {
          this.when = v;
          this.drawFoot(s, d);
          document.getElementById(`hc-when-${v}`)?.focus();
        },
        { id: "hc-when", label: "When the rule changes apply" }
      )
    ] : [];
    const list = (xs) => xs.join(", ");
    const text = !rules ? c.live.length ? list(c.live) : "No changes" : restart ? `${list([...c.live, ...c.restart])}: the match restarts now` : [c.live.length ? `${list(c.live)} now` : "", c.fresh.length ? `${list(c.fresh)} from the next match` : `saved for the next match: ${list(c.restart)}`].filter(Boolean).join("; ");
    const what = el$1("span", { class: "hc-changes", id: "hc-changes", textContent: text, title: text });
    this.foot.replaceChildren(resume, apply, ...when, what, this.status);
  }
}
function card(title, tag, ...children) {
  return el$1("section", { class: "hc-card" }, el$1("h4", { class: "hc-card-title" }, el$1("span", { textContent: title }), ...tag ? [tag] : []), ...children);
}
function confirmTwice(button, ask, act) {
  const label = button.textContent ?? "";
  let armed = null;
  button.addEventListener("click", () => {
    if (armed) {
      clearTimeout(armed);
      armed = null;
      button.textContent = label;
      button.classList.remove("armed");
      act();
      return;
    }
    button.textContent = ask;
    button.classList.add("armed");
    armed = setTimeout(() => {
      armed = null;
      button.textContent = label;
      button.classList.remove("armed");
    }, 3e3);
  });
}
const $$1 = (id) => document.getElementById(id);
class PauseMenu {
  constructor(hooks, signal) {
    this.hooks = hooks;
    for (const b of this.tabButtons()) b.addEventListener("click", () => this.show(b.dataset.tab), { signal });
    const back = document.getElementById("pause-back");
    if (back) {
      back.addEventListener("click", () => this.back(), { signal });
      const label = back.querySelector(".back-label");
      if (label) this.backLabels.push(label);
    }
    this.buildHints(signal);
    const pause = document.getElementById("pause");
    if (pause) {
      const watch = new MutationObserver(() => this.refresh());
      watch.observe(pause, { childList: true });
      signal.addEventListener("abort", () => watch.disconnect());
    }
    document.addEventListener("fullscreenchange", () => this.refresh(), { signal });
    this.show("match");
  }
  hooks;
  tab = "match";
  prevPad = [];
  backLabels = [];
  /** The footer's Back and Resume hints (Back steps aside where it would resume; Resume is the controller's Menu). */
  backHint = null;
  resumeHint = null;
  fullscreenLabel = null;
  /** The footer's key hints, each a button doing what its key does. */
  buildHints(signal) {
    const bar = document.getElementById("pause-hints");
    if (!bar) return;
    const hint = (id, keys2, label, title, act) => {
      const b = document.createElement("button");
      b.type = "button";
      b.id = id;
      b.className = "hint-btn";
      b.title = title;
      const text = document.createElement("span");
      text.textContent = label;
      b.append(...keys2, text);
      b.addEventListener("click", act, { signal });
      bar.append(b);
      return text;
    };
    bar.replaceChildren();
    this.backLabels.push(hint("pause-hint-back", glyphs("Esc", "B", "b"), "Back", "Back one level (Esc, controller B)", () => this.back()));
    hint("pause-hint-resume", glyphs("Esc", "Menu", "menu").slice(1), "Resume", "Back into the match (controller Menu)", () => this.hooks.resume());
    this.backHint = document.getElementById("pause-hint-back");
    this.resumeHint = document.getElementById("pause-hint-resume");
    this.resumeHint?.classList.add("pad-only");
    const resume = document.getElementById("resume");
    if (resume && !resume.querySelector(".key-cap")) {
      const cap = document.createElement("span");
      cap.className = "key-cap";
      cap.setAttribute("aria-hidden", "true");
      cap.append(...glyphs("Esc", "B", "b"));
      resume.prepend(cap);
    }
    const [prev, next] = [keyFor("menuPrev"), keyFor("menuNext")];
    hint("pause-hint-tabs", [...glyphs(prev, "LB"), ...glyphs(next, "RB")], "Tabs", `Next tab (${prev} / ${next}, controller LB / RB)`, () => this.cycle(1));
    if (fullscreenSupported()) this.fullscreenLabel = hint("pause-hint-fullscreen", glyphs("F11"), "Fullscreen", "Fullscreen on or off (F11)", () => void toggleFullscreen());
  }
  /** What Back does from here, on the Back button and the footer's hint. */
  refresh() {
    const overlay = this.hooks.overlay();
    const label = overlay ? "Back" : this.tab === "host" ? "Resume" : this.tab !== "match" ? "Back" : this.hooks.top?.label ?? "Resume";
    for (const l of this.backLabels) l.textContent = label;
    const back = document.getElementById("pause-back");
    if (back) back.title = overlay ? "Close the window (Esc)" : this.tab === "host" ? "Back to the game (Esc)" : this.tab !== "match" ? "Back to Match (Esc)" : `${label} (Esc)`;
    const resumes = this.backResumes;
    if (back) back.hidden = resumes;
    if (this.backHint) this.backHint.hidden = resumes;
    if (this.resumeHint) this.resumeHint.hidden = resumes;
    document.getElementById("resume")?.classList.toggle("keyed", resumes);
    if (this.fullscreenLabel) this.fullscreenLabel.textContent = isFullscreen() ? "Exit fullscreen" : "Fullscreen";
  }
  tabButtons() {
    return [...document.querySelectorAll("#pause .pause-tabs [data-tab]")];
  }
  /** Show or hide a tab (the Host tab is for whoever runs the match). */
  setTabVisible(tab, visible) {
    const b = this.tabButtons().find((x) => x.dataset.tab === tab);
    if (b) b.hidden = !visible;
    if (!visible && this.tab === tab) this.show("match");
  }
  show(tab) {
    this.tab = tab;
    for (const b of this.tabButtons()) {
      const on = b.dataset.tab === tab;
      b.classList.toggle("on", on);
      b.setAttribute("aria-selected", String(on));
    }
    for (const s of document.querySelectorAll("#pause .pause-sec")) s.hidden = s.dataset.sec !== tab;
    const foot = document.getElementById("pause-host-foot");
    if (foot) foot.hidden = tab !== "host";
    this.refresh();
    this.hooks.opened?.(tab);
  }
  /** Next or previous visible tab. */
  cycle(dir) {
    const tabs = this.tabButtons().filter((b) => !b.hidden);
    const at = tabs.findIndex((b) => b.dataset.tab === this.tab);
    const next = tabs[(at + dir + tabs.length) % tabs.length];
    if (next) this.show(next.dataset.tab);
  }
  /** A window is open over the menu (the Bots window, a map picker, a confirm): Esc closes it first. */
  get dialogOpen() {
    return !!this.hooks.overlay();
  }
  /** Back (Esc, B) resumes from here: the Match tab with nothing open and no `top` hook, or the Host tab. */
  get backResumes() {
    return !this.hooks.overlay() && (this.tab === "host" || this.tab === "match" && !this.hooks.top);
  }
  /** On the Match tab with no dialog open: one more Esc would leave the menu. */
  get atTop() {
    return !this.hooks.overlay() && this.tab === "match";
  }
  /** Esc / B / Back: close the dialog, else back to Match (the Host tab: resume), else resume (or the `top` hook). One level per call. */
  back() {
    const overlay = this.hooks.overlay();
    if (overlay) {
      const cancel = overlay.querySelector("[data-cancel], #hm-close");
      if (cancel) cancel.click();
      else overlay.remove();
      this.refresh();
      return;
    }
    if (this.tab === "host") return this.hooks.resume();
    if (this.tab !== "match") return this.show("match");
    if (this.hooks.top) return this.hooks.top.act();
    this.hooks.resume();
  }
  /** Move the focus through what can be pressed in the dialog, or the open tab and the footer. */
  moveFocus(dir) {
    const scope = this.hooks.overlay() ?? $$1("pause");
    const items = [...scope.querySelectorAll('button, input, select, summary, [tabindex="0"]')].filter((e) => !e.disabled && e.offsetParent !== null && !e.closest(".pause-tabs"));
    if (!items.length) return;
    const at = items.indexOf(document.activeElement);
    const next = items[at < 0 ? dir > 0 ? 0 : items.length - 1 : (at + dir + items.length) % items.length];
    next.focus();
    next.scrollIntoView({ block: "nearest" });
  }
  /** Keys while paused; true when the menu used the key. */
  key(e) {
    const t = e.target;
    const typing = !!t && (t.tagName === "INPUT" && t.type !== "checkbox" && t.type !== "range" ? true : t.tagName === "SELECT");
    if (typing) return false;
    if (isMenuKey("menuPrev", e.code) || isMenuKey("menuNext", e.code)) {
      this.cycle(isMenuKey("menuNext", e.code) ? 1 : -1);
      return true;
    }
    if ((e.code === "ArrowDown" || e.code === "ArrowUp") && t?.type !== "range") {
      this.moveFocus(e.code === "ArrowDown" ? 1 : -1);
      return true;
    }
    return false;
  }
  /** Once a frame while paused: a controller drives the menu. */
  lastPadPoll = 0;
  pollPad() {
    const pad = [...navigator.getGamepads?.() ?? []].find((g) => g?.connected && g.mapping === "standard");
    if (!pad) return;
    const down = pad.buttons.map((b) => b.pressed);
    const now = performance.now();
    if (now - this.lastPadPoll > 250) this.prevPad = down;
    this.lastPadPoll = now;
    const pressed = (i) => !!down[i] && !this.prevPad[i];
    if (pressed(PAD$1.up)) this.moveFocus(-1);
    if (pressed(PAD$1.down)) this.moveFocus(1);
    if (pressed(PAD$1.lb)) this.cycle(-1);
    if (pressed(PAD$1.rb)) this.cycle(1);
    if (pressed(PAD$1.a)) document.activeElement?.click();
    if (pressed(PAD$1.b)) this.back();
    if (pressed(PAD$1.start)) this.hooks.resume();
    this.prevPad = down;
  }
}
const COVER_TAKE_REACH = 1.7;
function coverShape(kind) {
  const deploy = kind ? weaponByCode(kind)?.deploy : void 0;
  if (deploy) {
    const e = deployExtent(deploy.boxes);
    return { boxes: deploy.boxes, half: [e.halfX, e.height / 2, e.halfZ], model: deploy.model, stretch: true };
  }
  const half2 = THROWABLE_DEFS.sandbag.projectile.cover.half;
  return { boxes: [{ half: [half2[0], half2[1], half2[2]], at: [0, 0] }], half: half2, model: THROWABLE_DEFS.sandbag.view?.cover, stretch: false };
}
class CoverState {
  constructor(scene, physics, broke, models) {
    this.scene = scene;
    this.physics = physics;
    this.broke = broke;
    this.models = models;
  }
  scene;
  physics;
  broke;
  models;
  covers = /* @__PURE__ */ new Map();
  takenIds = /* @__PURE__ */ new Set();
  warmed = /* @__PURE__ */ new Set();
  material = null;
  apply(list) {
    const seen2 = /* @__PURE__ */ new Set();
    let changed = false;
    for (const [id, x, y, z, yaw, , kind, owner] of list ?? []) {
      seen2.add(id);
      if (this.covers.has(id)) continue;
      const pos = { x, y, z };
      const shape = coverShape(kind);
      const bodies = deployBoxes(shape.boxes, pos, yaw).map((p) => this.physics.createBox(p.centre, p.half, yaw));
      this.covers.set(id, { node: this.build(id, pos, yaw, shape), bodies, pos, hy: shape.half[1], kind, owner });
      changed = true;
    }
    for (const [id, c] of this.covers) {
      if (seen2.has(id)) continue;
      for (const b of c.bodies) this.physics.removeCollider(b);
      c.node.dispose();
      this.covers.delete(id);
      if (!this.takenIds.delete(id)) this.broke({ x: c.pos.x, y: c.pos.y + c.hy, z: c.pos.z });
      changed = true;
    }
    if (changed) this.physics.commit();
  }
  /** Your own planted shield within reach of `feet` (Use takes it back: the server's rule, Match.takeShield). */
  mineInReach(slot, feet) {
    for (const c of this.covers.values()) {
      if (c.owner === slot && c.kind && Math.hypot(c.pos.x - feet.x, c.pos.z - feet.z) < COVER_TAKE_REACH && Math.abs(c.pos.y - feet.y) < 1.2) return { kind: c.kind };
    }
    return null;
  }
  /** Load a planted model ahead (the local player carries a shield that plants), once. */
  warm(model) {
    if (!this.models || this.warmed.has(model)) return;
    this.warmed.add(model);
    void this.models.load(model, true).catch(() => this.warmed.delete(model));
  }
  /** Cover `id` was taken back by its planter (the `plant` event): it goes without breaking. */
  taken(id) {
    this.takenIds.add(id);
  }
  /** Its model filling the collision box (sandbags without one: two staggered rows of bags). */
  build(id, pos, yaw, shape) {
    this.material ??= Object.assign(new StandardMaterial("sandbag", this.scene), { diffuseColor: Color3.FromHexString("#b39b6b"), specularColor: Color3.Black() });
    const node = new TransformNode(`cover_${id}`, this.scene);
    node.position.set(pos.x, pos.y, pos.z);
    node.rotation.y = yaw;
    const [hx, hy, hz] = shape.half;
    const wall = shape.model;
    if (wall && this.models) {
      void this.models.instantiate(wall, `coverwall_${id}`).then((m) => {
        if (node.isDisposed()) return m.dispose();
        if (shape.stretch) fitToBox(m, hx, hy, hz);
        m.parent = node;
        m.position.y = hy;
      });
      return node;
    }
    const rows = 3;
    const h = hy * 2 / rows;
    for (let r = 0; r < rows; r++) {
      const count = r % 2 ? 3 : 4;
      const w = hx * 2 / count;
      for (let i = 0; i < count; i++) {
        const bag = CreateCapsule(`bag_${id}`, { radius: h * 0.55, height: w * 1.05, tessellation: 8, subdivisions: 1 }, this.scene);
        bag.rotation.z = Math.PI / 2;
        bag.scaling.set(1, 1, hz * 2 / (h * 1.1));
        bag.position.set(-hx + w * (i + 0.5), h * (r + 0.5), 0);
        bag.material = this.material;
        bag.parent = node;
      }
    }
    return node;
  }
  dispose() {
    for (const c of this.covers.values()) c.node.dispose();
    this.covers.clear();
  }
}
function fitToBox(m, hx, hy, hz) {
  const { min, max } = m.getHierarchyBoundingVectors(true);
  const w = (max.x - min.x) / 2;
  const h = (max.y - min.y) / 2;
  const d = (max.z - min.z) / 2;
  if (!(w > 0) || !(h > 0)) return;
  const kx = hx / w;
  m.scaling.x *= kx;
  m.scaling.y *= hy / h;
  m.scaling.z *= d > 0 ? Math.max(kx, Math.min(hz / d, kx * 2)) : kx;
}
const ICE_MELT_SECONDS = 0.6;
function meltLeft(t) {
  const k = Math.max(0, Math.min(1, t / ICE_MELT_SECONDS));
  return 1 - k * k;
}
class IceBlocks {
  constructor(scene, physics, shards) {
    this.scene = scene;
    this.physics = physics;
    this.shards = shards;
  }
  scene;
  physics;
  shards;
  blocks = /* @__PURE__ */ new Map();
  material = null;
  /** Blocks that went because their prisoner died (the `ice` event's `x`), by slot, till the snapshot drops them. */
  shattered = /* @__PURE__ */ new Set();
  /** The slots held in ice now (the frozen player's own prediction stands still: LocalPlayer.iced). */
  heldSlots() {
    return new Set([...this.blocks.values()].map((b) => b.slot));
  }
  /** The `ice` event's shatter flag: that slot's block breaks rather than melts when it goes. */
  shatter(slot) {
    this.shattered.add(slot);
  }
  apply(list) {
    const seen2 = /* @__PURE__ */ new Set();
    let changed = false;
    for (const [id, slot, x, y, z, hx, hy] of list ?? []) {
      seen2.add(id);
      if (this.blocks.has(id)) continue;
      const pos = { x, y, z };
      const body = this.physics.createBox({ x, y: y + hy, z }, { x: hx, y: hy, z: hx }, 0, void 0, true);
      this.blocks.set(id, { node: this.build(id, pos, hx, hy), body, slot, pos, half: { x: hx, y: hy } });
      changed = true;
    }
    for (const [id, b] of this.blocks) {
      if (seen2.has(id)) continue;
      this.physics.removeCollider(b.body);
      this.blocks.delete(id);
      changed = true;
      if (this.shattered.delete(b.slot)) {
        b.node.dispose();
        this.shards({ x: b.pos.x, y: b.pos.y + b.half.y, z: b.pos.z }, b.half.x);
      } else this.melt(b.node);
    }
    if (changed) this.physics.commit();
  }
  /** A block of ice: a see-through box with a thinner skin inside (a rim of frost at its edges), filling the body's place. */
  build(id, pos, hx, hy) {
    this.material ??= Object.assign(new StandardMaterial("ice_block", this.scene), {
      diffuseColor: Color3.FromHexString("#cdeeff"),
      emissiveColor: Color3.FromHexString("#2a4250"),
      specularColor: new Color3(0.9, 0.95, 1),
      specularPower: 48,
      alpha: 0.42
    });
    const node = new TransformNode(`ice_${id}`, this.scene);
    node.position.set(pos.x, pos.y, pos.z);
    const outer = CreateBox(`ice_${id}_outer`, { width: hx * 2, height: hy * 2, depth: hx * 2 }, this.scene);
    outer.position.y = hy;
    const inner = CreateBox(`ice_${id}_inner`, { width: hx * 1.7, height: hy * 1.85, depth: hx * 1.7 }, this.scene);
    inner.position.y = hy;
    inner.rotation.y = 0.12;
    for (const m of [outer, inner]) {
      m.material = this.material;
      m.isPickable = false;
      m.parent = node;
    }
    return node;
  }
  /** Sink and go over ICE_MELT_SECONDS. */
  melt(node) {
    const start = performance.now();
    const obs = this.scene.onBeforeRenderObservable.add(() => {
      const left = meltLeft((performance.now() - start) / 1e3);
      node.scaling.set(1, Math.max(0.01, left), 1);
      if (left > 0) return;
      this.scene.onBeforeRenderObservable.remove(obs);
      node.dispose();
    });
  }
  dispose() {
    for (const b of this.blocks.values()) {
      this.physics.removeCollider(b.body);
      b.node.dispose();
    }
    this.blocks.clear();
  }
}
class AmmoBoxState {
  constructor(scene, physics, models) {
    this.scene = scene;
    this.physics = physics;
    this.models = models;
  }
  scene;
  physics;
  models;
  boxes = /* @__PURE__ */ new Map();
  apply(list) {
    const seen2 = /* @__PURE__ */ new Set();
    let changed = false;
    for (const [id, x, y, z, yaw, , uses, deployed] of list ?? []) {
      seen2.add(id);
      const had = this.boxes.get(id);
      if (had) {
        had.uses = uses;
        continue;
      }
      const pos = { x, y, z };
      const [hx, hy, hz] = AMMO_BOX_HALF;
      const body = this.physics.createBox({ x: pos.x, y: pos.y + hy, z: pos.z }, { x: hx, y: hy, z: hz }, yaw);
      this.boxes.set(id, { node: this.build(id, pos, yaw), body, pos, uses, deployed: deployed === 1 });
      changed = true;
    }
    for (const [id, b] of this.boxes) {
      if (seen2.has(id)) continue;
      this.physics.removeCollider(b.body);
      b.node.dispose();
      this.boxes.delete(id);
      changed = true;
    }
    if (changed) this.physics.commit();
  }
  /** The crate model, standing on the ground point, turned to the box's yaw. */
  build(id, pos, yaw) {
    const node = new TransformNode(`ammobox_${id}`, this.scene);
    node.position.set(pos.x, pos.y, pos.z);
    node.rotation.y = yaw;
    void this.models.instantiate(AMMO_BOX_MODEL, `ammobox_${id}_model`).then((m) => {
      if (node.isDisposed()) return m.dispose();
      m.parent = node;
      const { min } = m.getHierarchyBoundingVectors(true);
      m.position.y -= min.y - pos.y;
      for (const mesh of m.getChildMeshes()) mesh.isPickable = false;
    });
    return node;
  }
  /** The box with stock whose reach your feet are in (the server's rule: Match.resupplyAtBox), or null. */
  inReach(feet) {
    let best = null;
    let bestD = Infinity;
    for (const b of this.boxes.values()) {
      if (b.uses <= 0 || Math.abs(feet.y - b.pos.y) > 1.6) continue;
      const d = Math.hypot(feet.x - b.pos.x, feet.z - b.pos.z);
      if (d <= AMMO_BOX_REACH && d < bestD) {
        best = b;
        bestD = d;
      }
    }
    return best && { uses: best.uses, deployed: best.deployed };
  }
  dispose() {
    for (const b of this.boxes.values()) b.node.dispose();
    this.boxes.clear();
  }
}
const PIECE_COLOR = {
  block: "#a0723f",
  plank: "#b3854d",
  wall: "#8f6436",
  metal_wall: "#7d8791",
  ramp: "#a87a45",
  stairs: "#9c6e3c",
  crate: "#5f6b45",
  sandbags: "#b39b6b"
};
const escapeHtml$6 = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
class FortsClient {
  constructor(view, physics, map, teams, myTeam, audio) {
    this.view = view;
    this.physics = physics;
    this.map = map;
    this.teams = teams;
    this.myTeam = myTeam;
    this.audio = audio;
    this.bases = fortFlagBases(map, teams);
    this.midfield = this.bases ? fortMidfield(this.bases[0], this.bases[1]) : null;
    this.spawns = map.entities.filter((e) => e.kind === "spawn").map((e) => ({ x: e.position[0], y: e.position[1], z: e.position[2] }));
    this.panel = document.createElement("div");
    this.panel.id = "fort-panel";
    (document.getElementById("hud") ?? document.body).append(this.panel);
  }
  view;
  physics;
  map;
  teams;
  myTeam;
  audio;
  /** Picked piece (FORT_PIECE_KINDS index) and quarter turns. */
  kind = 0;
  rot = 0;
  fo = null;
  pieces = /* @__PURE__ */ new Map();
  midfield;
  bases;
  spawns;
  barrier = null;
  materials = /* @__PURE__ */ new Map();
  ghost = null;
  ghostOk = null;
  ghostBad = null;
  panel;
  /** Why the ghost can't go where it is (shown under the picker), or ''. */
  why = "";
  lastPanel = "";
  loaded = false;
  get scene() {
    return this.view.scene;
  }
  get pieceKind() {
    return FORT_PIECE_KINDS[this.kind] ?? "block";
  }
  /** The `build` field for inputs: piece plus quarter turns × 16. */
  get code() {
    return this.kind + this.rot * 16;
  }
  get building() {
    return this.fo?.[0] === FORT_BUILD;
  }
  /** Is this the Builder in hand during the build phase? */
  holding(held, heldId) {
    return this.building && heldId === BUILDER_WEAPON;
  }
  pick(i) {
    if (i >= 0 && i < FORT_PIECE_KINDS.length) this.kind = i;
  }
  cycle(steps) {
    const n = FORT_PIECE_KINDS.length;
    this.kind = ((this.kind + Math.sign(steps)) % n + n) % n;
  }
  rotate() {
    this.rot = (this.rot + 1) % 4;
  }
  teamIndex() {
    const id = this.myTeam();
    return this.teams.slice(0, 2).findIndex((t) => t.id === id);
  }
  // ---------------------------------------------------------------- snapshots
  apply(md) {
    if (!md?.fo) return;
    this.fo = md.fo;
    this.setBarrier(md.fo[0] === FORT_BUILD);
    if (md.fp) this.applyPieces(md.fp);
  }
  applyPieces(list) {
    const seen2 = /* @__PURE__ */ new Set();
    let changed = false;
    const quiet = !this.loaded;
    this.loaded = true;
    for (const [id, k, team, x, y, z, rot, hp] of list) {
      seen2.add(id);
      const kind = FORT_PIECE_KINDS[k];
      if (!kind) continue;
      const have = this.pieces.get(id);
      if (have) {
        if (have.health !== hp) {
          have.health = hp;
          this.paint(have);
        }
        continue;
      }
      const base = { x, y, z };
      const boxes = fortPieceBoxes(kind, rot, base);
      const colliders = boxes.map((b) => this.physics.createBox(centre(b), half(b)));
      const piece = { id, kind, team, base, rot, boxes, colliders, health: hp, node: new TransformNode(`fort_${id}`, this.scene) };
      this.build(piece);
      this.pieces.set(id, piece);
      changed = true;
      if (!quiet) this.audio?.play("impact.thud", { at: centre(fortBounds(boxes)), gain: 0.6 });
    }
    for (const [id, p] of this.pieces) {
      if (seen2.has(id)) continue;
      for (const c of p.colliders) this.physics.removeCollider(c);
      p.node.dispose();
      this.pieces.delete(id);
      changed = true;
      const b = fortBounds(p.boxes);
      const at = centre(b);
      this.view.debris(at, PIECE_COLOR[p.kind], Math.min(1.2, 0.4 + (b.max.y - b.min.y) * 0.3));
      if (!this.building) this.audio?.play(FORT_PIECES[p.kind].tier === "metal" ? "impact.heavy" : "break.wall", { at });
    }
    if (changed) this.physics.commit();
  }
  material(kind, shade) {
    const key = `${kind}_${shade}`;
    let m = this.materials.get(key);
    if (!m) {
      m = new StandardMaterial(`fort_${key}`, this.scene);
      m.diffuseColor = Color3.FromHexString(PIECE_COLOR[kind]).scale([1, 0.72, 0.48][shade]);
      m.specularColor = FORT_PIECES[kind].tier === "metal" ? new Color3(0.35, 0.35, 0.35) : new Color3(0.05, 0.05, 0.05);
      this.materials.set(key, m);
    }
    return m;
  }
  teamMaterial(team) {
    const key = `team_${team}`;
    let m = this.materials.get(key);
    if (!m) {
      m = new StandardMaterial(`fort_${key}`, this.scene);
      const c = Color3.FromHexString(this.teams[team]?.color ?? "#ffffff");
      m.diffuseColor = c;
      m.emissiveColor = c.scale(0.35);
      this.materials.set(key, m);
    }
    return m;
  }
  /** Boxes for each part, a sloped deck on ramps, and a strip of team colour along the top. */
  build(p) {
    const mat = this.material(p.kind, 0);
    p.boxes.forEach((b, i) => {
      const box = CreateBox(`fort_${p.id}_${i}`, { width: b.max.x - b.min.x, height: b.max.y - b.min.y, depth: b.max.z - b.min.z }, this.scene);
      box.position.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2);
      box.material = mat;
      box.parent = p.node;
      box.receiveShadows = true;
    });
    const def = FORT_PIECES[p.kind];
    const all = fortBounds(p.boxes);
    if (def.rise === "ramp") {
      const [w, h, d] = def.size;
      const deck = CreateBox(`fort_${p.id}_deck`, { width: w, height: 0.14, depth: Math.hypot(d, h) }, this.scene);
      const pivot = new TransformNode(`fort_${p.id}_pivot`, this.scene);
      pivot.position.set(p.base.x, p.base.y, p.base.z);
      pivot.rotation.y = p.rot * Math.PI / 2;
      pivot.parent = p.node;
      deck.parent = pivot;
      deck.position.set(0, h / 2 + 0.08, 0);
      deck.rotation.x = -Math.atan2(h, d);
      deck.material = mat;
    } else if (!def.rise) {
      const strip = CreateBox(`fort_${p.id}_team`, { width: all.max.x - all.min.x + 0.02, height: 0.06, depth: all.max.z - all.min.z + 0.02 }, this.scene);
      strip.position.set((all.min.x + all.max.x) / 2, all.max.y - 0.03, (all.min.z + all.max.z) / 2);
      strip.material = this.teamMaterial(p.team);
      strip.parent = p.node;
    }
    this.paint(p);
  }
  /** Darker as it takes damage. */
  paint(p) {
    const shade = p.health > 66 ? 0 : p.health > 33 ? 1 : 2;
    const mat = this.material(p.kind, shade);
    for (const m of p.node.getChildMeshes()) if (!m.name.endsWith("_team")) m.material = mat;
  }
  setBarrier(on) {
    if (!this.midfield) return;
    if (on && !this.barrier) {
      const m = this.midfield;
      const body = this.physics.createBox(m.mid, FORT_BARRIER_HALF, m.yaw);
      this.physics.commit();
      const b = this.map.bounds;
      const length = b ? Math.hypot(b.max[0] - b.min[0], b.max[1] - b.min[1]) : 300;
      const node = new TransformNode("fort_barrier", this.scene);
      const wall = CreateBox("fort_barrier_field", { width: length, height: 16, depth: 0.05 }, this.scene);
      const mat = new StandardMaterial("fort_barrier", this.scene);
      mat.diffuseColor = Color3.FromHexString("#4fd3ff");
      mat.emissiveColor = Color3.FromHexString("#2aa8ff");
      mat.alpha = 0.16;
      mat.backFaceCulling = false;
      wall.material = mat;
      wall.parent = node;
      wall.position.y = 6;
      wall.isPickable = false;
      node.position.set(m.mid.x, m.mid.y, m.mid.z);
      node.rotation.y = m.yaw;
      this.barrier = { body, node };
    } else if (!on && this.barrier) {
      this.physics.removeCollider(this.barrier.body);
      this.physics.commit();
      this.barrier.node.getChildMeshes().forEach((m) => m.material?.dispose());
      this.barrier.node.dispose();
      this.barrier = null;
    }
  }
  get barrierUp() {
    return this.barrier !== null;
  }
  // ---------------------------------------------------------------- per frame
  /**
   * Ghost preview and panel. `eye` is null when dead; `holding` while the
   * Builder is in hand in the build phase.
   */
  frame(eye, yaw, pitch, holding, poses, self) {
    const team = this.teamIndex();
    let base = null;
    this.why = "";
    if (holding && eye && team >= 0 && this.midfield && this.bases && this.fo) {
      const kind = this.pieceKind;
      base = fortAimPlacement(this.physics, eye, yaw, pitch, kind, this.rot);
      if (!base) this.why = "Aim at the ground or a piece";
      else if (FORT_PIECES[kind].cost > (this.fo[4 + team] ?? 0)) this.why = "Not enough build points";
      else if ((this.fo[6 + team] ?? 0) >= FORT_MAX_PIECES) this.why = "Your team has built all it can";
      else {
        const bodies = poses.filter((p) => p.alive).map((p) => ({ x: p.x, y: p.y, z: p.z }));
        if (self) bodies.push(self);
        this.why = fortPlacementProblem(
          {
            physics: this.physics,
            side: this.midfield.side,
            pieces: [...this.pieces.values()],
            bodies,
            keepClear: [...this.bases.map((pos) => ({ pos, r: FORT_FLAG_CLEARANCE })), ...this.spawns.map((pos) => ({ pos, r: FORT_SPAWN_CLEARANCE }))]
          },
          team,
          kind,
          this.rot,
          base
        ) ?? "";
      }
    }
    this.drawGhost(base);
    this.drawPanel(holding, team);
  }
  drawGhost(base) {
    if (!base) {
      if (this.ghost) this.ghost.node.setEnabled(false);
      return;
    }
    const key = `${this.pieceKind}_${this.rot}`;
    if (this.ghost?.key !== key) {
      this.ghost?.node.dispose();
      this.ghostOk ??= Object.assign(new StandardMaterial("fort_ghost_ok", this.scene), { diffuseColor: Color3.FromHexString("#4dff88"), emissiveColor: Color3.FromHexString("#3cff7a"), alpha: 0.4 });
      this.ghostBad ??= Object.assign(new StandardMaterial("fort_ghost_bad", this.scene), { diffuseColor: Color3.FromHexString("#ff5040"), emissiveColor: Color3.FromHexString("#ff3a28"), alpha: 0.4 });
      const node = new TransformNode("fort_ghost", this.scene);
      fortPieceBoxes(this.pieceKind, this.rot, { x: 0, y: 0, z: 0 }).forEach((b, i) => {
        const box = CreateBox(`fort_ghost_${i}`, { width: b.max.x - b.min.x + 0.02, height: b.max.y - b.min.y + 0.02, depth: b.max.z - b.min.z + 0.02 }, this.scene);
        box.position.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2);
        box.isPickable = false;
        box.parent = node;
      });
      this.ghost = { node, key };
    }
    const g = this.ghost;
    g.node.setEnabled(true);
    g.node.position.set(base.x, base.y, base.z);
    const mat = this.why ? this.ghostBad : this.ghostOk;
    for (const m of g.node.getChildMeshes()) m.material = mat;
  }
  drawPanel(holding, team) {
    const fo = this.fo;
    if (!fo) return;
    const [phase, secs, cycle, cycles, p0, p1, c0, c1, budget] = fo;
    const mine = team === 1 ? { points: p1, count: c1, other: c0 } : { points: p0, count: c0, other: c1 };
    const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
    const phaseText = phase === FORT_BUILD ? "Build phase" : "Combat";
    const parts = [
      `<div class="fp-phase${phase === FORT_BUILD ? " build" : ""}" data-phase="${phase}"><b>${phaseText}</b> <span>${clock}</span>${cycles > 1 ? ` <small>cycle ${cycle}/${cycles}</small>` : ""}</div>`,
      `<div class="fp-stats"><span data-points="${mine.points}">Build points <b>${mine.points}</b> / ${budget}</span><span>Pieces <b>${mine.count}</b> · theirs ${mine.other}</span></div>`
    ];
    if (holding) {
      parts.push(
        `<div class="fp-pieces">${FORT_PIECE_KINDS.map((k, i) => {
          const d = FORT_PIECES[k];
          const cls = `${i === this.kind ? "on" : ""}${d.cost > mine.points ? " poor" : ""}`;
          return `<span class="${cls}" data-kind="${k}"><kbd>${i + 1}</kbd>${escapeHtml$6(d.label)} <em>${d.cost}</em></span>`;
        }).join("")}</div>`,
        `<div class="fp-why">${this.why ? escapeHtml$6(this.why) : "&nbsp;"}</div>`,
        `<div class="fp-help">LMB place · RMB pick up · R turn · 1-8 / wheel: piece</div>`
      );
    }
    const html = parts.join("");
    if (html !== this.lastPanel) {
      this.panel.innerHTML = html;
      this.lastPanel = html;
    }
  }
  dispose() {
    this.setBarrier(false);
    for (const p of this.pieces.values()) {
      for (const c of p.colliders) this.physics.removeCollider(c);
      p.node.dispose();
    }
    this.pieces.clear();
    this.ghost?.node.dispose();
    for (const m of this.materials.values()) m.dispose();
    this.ghostOk?.dispose();
    this.ghostBad?.dispose();
    this.panel.remove();
  }
}
const centre = (b) => ({ x: (b.min.x + b.max.x) / 2, y: (b.min.y + b.max.y) / 2, z: (b.min.z + b.max.z) / 2 });
const half = (b) => ({ x: (b.max.x - b.min.x) / 2, y: (b.max.y - b.min.y) / 2, z: (b.max.z - b.min.z) / 2 });
const escapeHtml$5 = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const HOSTAGE_SLOT_BASE = 9e5;
class ModeHud {
  constructor(hud, view, map, teams, mode, slot) {
    this.hud = hud;
    this.view = view;
    this.map = map;
    this.teams = teams;
    this.mode = mode;
    this.slot = slot;
    this.visuals = new ModeVisuals(view.scene, map, teams, mode);
    hud.waitLabel = mode === "core.elim" || mode === "core.bomb" || mode === "core.hostage" ? "Out until the next round" : "Respawning…";
    this.sectors = mode === "core.breakthrough" ? breakthroughSectors(map) : [];
    if (mode === "core.breakthrough") {
      this.warning = document.createElement("div");
      this.warning.id = "bt-warning";
      this.warning.hidden = true;
      (document.getElementById("hud") ?? document.body).append(this.warning);
    }
  }
  hud;
  view;
  map;
  teams;
  mode;
  slot;
  md;
  visuals;
  /** Breakthrough: the sectors in order, and the fall-back warning over the crosshair. */
  sectors;
  warning = null;
  /** Breakthrough: is my team attacking this round? */
  get attacking() {
    const bt = this.md?.bt;
    return !!bt && this.teams[bt[2]]?.id === this.myTeam?.id;
  }
  /** Breakthrough: an objective's label, kind and sector, from its map entity. */
  btObjective(i) {
    const e = this.map.entities[i];
    return e?.kind === "objective" ? { label: e.label, kind: e.objective, sector: e.sector } : { label: "?", kind: "zone", sector: 0 };
  }
  /** Breakthrough: the objectives in play as minimap blips (labelled squares, held at the rim when far). */
  minimapBlips() {
    const bo = this.md?.bo;
    if (!bo) return [];
    return bo.flatMap(([i, state]) => {
      if (state !== BT_OBJ_ACTIVE && state !== BT_OBJ_PLANTED) return [];
      const e = this.map.entities[i];
      if (!e) return [];
      const o = this.btObjective(i);
      return [{ x: e.position[0], z: e.position[2], color: state === BT_OBJ_PLANTED ? "#ff4a3a" : BT_COLORS[o.kind], label: o.label }];
    });
  }
  /** Flags drawn (for tests). */
  get flagCount() {
    return this.visuals.flagCount;
  }
  /** Breakthrough objectives showing in the world (for tests). */
  get objectiveCount() {
    return this.visuals.objectiveCount;
  }
  /** Latest mode state (for tests). */
  get state() {
    return this.md;
  }
  get myTeam() {
    return this.hud.team(this.slot());
  }
  teamName(id) {
    return this.teams.find((t) => t.id === id)?.name ?? "Nobody";
  }
  snapshot(md) {
    if (!md) return;
    this.md = md;
    this.hud.setModeScores(md.ts);
  }
  /** Announcer lines for objective events (sounds are played by SessionAudio). */
  event(ev) {
    const mine = this.myTeam?.id;
    const me = this.slot();
    const name = (s) => s === me ? "You" : this.hud.name(s);
    if (ev.e === "flag") {
      const ours = ev.team === mine;
      const team = this.teamName(ev.team);
      const text = ev.a === "take" ? ours ? "Your flag has been taken!" : ev.s === me ? "You have the flag! Take it home!" : `${name(ev.s)} has the ${team} flag!` : ev.a === "drop" ? ours ? "Your flag has been dropped!" : `The ${team} flag has been dropped!` : ev.a === "return" ? ours ? "Your flag has been returned" : `The ${team} flag has been returned` : ours ? `${this.teamName(this.teams.find((t) => t.id !== ev.team)?.id ?? null)} captured your flag!` : ev.s === me ? "You captured the flag!" : "Flag captured!";
      this.hud.showMessage(text, ev.a === "capture" ? 3.5 : 2.5);
    } else if (ev.e === "hill") {
      if (ev.a === "move") this.hud.showMessage("The hill has moved!", 2.5);
      else if (ev.team !== null) this.hud.showMessage(ev.team === mine ? "Your team holds the hill" : `${this.teamName(ev.team)} hold the hill!`, 2);
    } else if (ev.e === "hostage") {
      const rescuer = mine === this.teams[0]?.id;
      const text = ev.a === "rescue" ? rescuer ? "Hostage rescued!" : "A hostage has been rescued!" : ev.a === "follow" ? ev.s === me ? "The hostage follows you: take it to a rescue zone" : rescuer ? "" : "A hostage is being taken!" : ev.s === null && rescuer ? "A hostage was left behind" : "";
      if (text) this.hud.showMessage(text, 2.5);
    } else if (ev.e === "bomb") {
      const attacker = mine === this.teams[0]?.id;
      const site = ev.i !== void 0 ? this.siteLabel(ev.i) : "";
      const text = ev.a === "plant" ? attacker ? `Bomb planted at ${site}! Defend it` : `Bomb planted at ${site}! Defuse it` : ev.a === "defuse" ? "Bomb defused!" : ev.a === "explode" ? "The bomb exploded!" : ev.a === "pickup" ? ev.s === me ? "You have the bomb: plant it at a site (E, then hold still)" : attacker ? `${name(ev.s)} has the bomb` : "" : attacker ? "The bomb has been dropped!" : "";
      if (text) this.hud.showMessage(text, 3);
    } else if (ev.e === "elim") {
      if (ev.a === "start") this.hud.showMessage(`Round ${ev.round}: fight!`, 2);
      else this.hud.showMessage(ev.team === null ? `Round ${ev.round} drawn` : ev.team === mine ? `Your team wins round ${ev.round}!` : `${this.teamName(ev.team)} win round ${ev.round}`, 3);
    } else if (ev.e === "bt") {
      const text = this.btLine(ev, mine);
      if (text) this.hud.showMessage(text, ev.a === "round" || ev.a === "sector" ? 4 : 3);
    }
  }
  /** Breakthrough's announcer: the same news worded for each side. */
  btLine(ev, mine) {
    const attacker = ev.team === mine;
    const o = ev.i !== void 0 ? this.btObjective(ev.i) : null;
    const me = this.slot();
    switch (ev.a) {
      case "capture":
        return o?.kind === "final" ? attacker ? `${o.label} is ours!` : `${o?.label} has fallen!` : attacker ? `Zone ${o?.label} captured!` : `Zone ${o?.label} lost!`;
      case "plant":
        return ev.s === me ? `Charge set on ${o?.label}: defend it!` : attacker ? `Charge planted on ${o?.label}! Defend it` : `Charge planted on ${o?.label}! Defuse it`;
      case "defuse":
        return ev.s === me ? `You defused the charge on ${o?.label}` : attacker ? `Our charge on ${o?.label} was defused!` : `Charge on ${o?.label} defused!`;
      case "destroy":
        return attacker ? `Target ${o?.label} destroyed!` : `We lost ${o?.label}!`;
      case "sector": {
        const s = this.sectors[ev.n ?? 0];
        const name = s?.name ?? `Sector ${sectorLetter(ev.n ?? 0)}`;
        const last = (ev.n ?? 0) + 1 >= this.sectors.length;
        if (last) return "";
        return attacker ? `${name} taken! Push on` : `${name} lost! Fall back to the next line`;
      }
      case "round": {
        const won = ev.team === mine;
        const breakthrough = ev.team !== null && this.teams[this.md?.bt?.[2] ?? 0]?.id === ev.team;
        return breakthrough ? won ? "We broke through!" : "They broke through!" : won ? "The line held!" : "Our attack is spent: the line held";
      }
      case "start":
        return `Round ${ev.n}: sides swapped. ${attacker ? "You attack!" : "You defend!"}`;
      case "pool":
        if (ev.n === 0) return attacker ? "Out of reinforcements: last stand!" : "Their reinforcements are spent!";
        return attacker ? "Reinforcements running low!" : "";
    }
    return "";
  }
  /** Hostages as poses to draw like players (slots from HOSTAGE_SLOT_BASE), the rescued ones gone. */
  hostagePoses() {
    return (this.md?.hg ?? []).flatMap(
      (h, i) => h[4] === HOSTAGE_RESCUED ? [] : [{ slot: HOSTAGE_SLOT_BASE + i, x: h[0], y: h[1], z: h[2], yaw: h[3], pitch: 0, alive: true, grounded: true, weapon: -1, powerups: 0, status: 0 }]
    );
  }
  siteLabel(i) {
    const e = this.map.entities[i];
    return e?.kind === "bombsite" ? e.label : "?";
  }
  /** Per frame: world visuals, the status line and objective markers. */
  frame(poses, eye, yaw, now) {
    const md = this.md;
    this.visuals.update(md, poses, this.slot(), eye ? { x: eye.x, y: eye.y - 1.6, z: eye.z } : null, now);
    if (!md) return;
    const mine = this.myTeam?.id;
    const parts = [];
    const markers = [];
    const mark = (id, p, color, icon, label) => {
      if (!eye) return;
      const dist = Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z);
      const text = `${label}${label ? " · " : ""}${Math.round(dist)} m`;
      const screen2 = this.view.project({ x: p.x, y: p.y + 2.9, z: p.z });
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (screen2 && screen2.x > 30 && screen2.x < w - 30 && screen2.y > 60 && screen2.y < h - 30) {
        markers.push({ id, x: screen2.x, y: screen2.y, color, icon, label: text });
        return;
      }
      const bearing = Math.atan2(p.x - eye.x, p.z - eye.z) - yaw;
      const a = Math.atan2(Math.sin(bearing), Math.cos(bearing));
      markers.push({ id, x: w / 2 + Math.sin(a) * (w / 2 - 70), y: h / 2 - Math.cos(a) * (h / 2 - 70), color, icon, label: text, edge: a });
    };
    for (const row of md.fl ?? []) {
      const [ti, state, x, y, z, carrier, secs] = row;
      const t = this.teams[ti];
      if (!t) continue;
      const ours = t.id === mine;
      const word = state === FLAG_CARRIED ? carrier === this.slot() ? "You have it" : `Taken · ${escapeHtml$5(this.hud.name(carrier))}` : state === FLAG_DROPPED ? `Dropped · ${secs}s` : "Home";
      const cls = `ms${state === FLAG_CARRIED ? " taken" : ""}${carrier === this.slot() && state === FLAG_CARRIED ? " me" : ""}`;
      parts.push(`<span class="${cls}" data-flag="${t.id}" data-state="${["home", "taken", "dropped"][state]}" style="color:${t.color}"><b>⚑</b><em>${teamSymbolSvg(ti)}${escapeHtml$5(ours ? "Your flag" : `${t.name} flag`)}: ${word}</em></span>`);
      const pose = state === FLAG_CARRIED ? poses.find((p) => p.slot === carrier) : void 0;
      const at = pose ? { x: pose.x, y: pose.y, z: pose.z } : { x, y, z };
      if (carrier !== this.slot() && (!ours || state !== 0)) mark(`flag_${t.id}`, at, t.color, "⚑", ours ? state === FLAG_CARRIED ? "Stop them" : "Return" : state === FLAG_CARRIED ? "Escort" : "Take");
    }
    if (md.fl) {
      const carrying = md.fl.find((r) => r[1] === FLAG_CARRIED && r[5] === this.slot());
      const base = this.map.entities.find((e) => e.kind === "flag" && e.team === mine);
      if (carrying && base && this.myTeam) mark("base", { x: base.position[0], y: base.position[1], z: base.position[2] }, this.myTeam.color, "⌂", "Home");
    }
    if (md.hl) {
      const [index, holder, secs] = md.hl;
      const e = this.map.entities[index];
      const who = holder >= 0 ? this.teams[holder] : void 0;
      const color = who?.color ?? (holder === -2 ? "#ffb03b" : "#f2f2f2");
      const word = holder === -2 ? "Contested" : who ? `${teamSymbolSvg(holder)}${escapeHtml$5(who.name)} holding` : "Nobody holding";
      parts.push(`<span class="ms" data-hill="${holder}" style="color:${color}"><b>▲</b><em>Hill: ${word}${secs ? ` · moves in ${secs}s` : ""}</em></span>`);
      if (e) mark("hill", { x: e.position[0], y: e.position[1], z: e.position[2] }, color, "▲", "Hill");
    }
    if (md.el) {
      const [round2, next, ...alive] = md.el;
      const counts = this.teams.map((t, i) => `<span style="color:${t.color}">${teamSymbolSvg(i)}${alive[i] ?? 0}</span>`).join(" v ");
      parts.push(`<span class="ms" data-round="${round2}" style="color:#f2f2f2"><em>Round ${round2} · ${next ? `next round in ${next}s` : `${counts} standing`}</em></span>`);
    }
    if (md.hg) {
      const rescuer = mine === this.teams[0]?.id;
      const me = this.slot();
      const total = md.hg.length;
      const rescued = md.hg.filter((h) => h[4] === HOSTAGE_RESCUED).length;
      const mineLed = md.hg.filter((h) => h[4] === HOSTAGE_FOLLOWING && h[5] === me).length;
      parts.push(`<span class="ms" style="color:#3ddc84"><b>✚</b><em>Hostages: ${rescued} of ${total} rescued (${Math.max(1, Math.ceil(total / 2))} to win)${mineLed ? ` · ${mineLed} following you` : ""}</em></span>`);
      md.hg.forEach((h, i) => {
        if (h[4] === HOSTAGE_RESCUED) return;
        const at = { x: h[0], y: h[1], z: h[2] };
        if (h[4] === HOSTAGE_WAITING) mark(`hostage_${i}`, at, "#e8d8a0", "H", rescuer ? `Rescue (${hintKey("use")})` : "Guard");
        else if (!rescuer) mark(`hostage_${i}`, at, "#ff4a3a", "H", "Stop them");
      });
      if (rescuer && mineLed) {
        for (const [i, e] of this.map.entities.entries()) if (e.kind === "rescue") mark(`rescue_${i}`, { x: e.position[0], y: e.position[1], z: e.position[2] }, "#3ddc84", "✚", "Rescue zone");
      }
    }
    if (md.bm) {
      const [state, x, y, z, carrier, secs, progress, actor, site] = md.bm;
      const attacker = mine === this.teams[0]?.id;
      const me = this.slot();
      const at = { x, y, z };
      let word = "";
      if (state === BOMB_PLANTED) word = `Planted at ${this.siteLabel(site)} · ${secs}s`;
      else if (state === BOMB_DROPPED) word = "Dropped";
      else if (state === BOMB_CARRIED) word = carrier === me ? "You carry it" : attacker ? `Carried by ${escapeHtml$5(this.hud.name(carrier))}` : "With the attackers";
      parts.push(`<span class="ms" data-bomb="${state}" style="color:${state === BOMB_PLANTED ? "#ff4a3a" : "#ffb03b"}"><b>✱</b><em>Bomb: ${word}</em></span>`);
      if (progress >= 0 && actor === me) parts.push(`<span class="ms" style="color:#fff"><em>${state === BOMB_PLANTED ? "Defusing" : "Planting"} ${progress}% — hold still</em></span>`);
      if (state === BOMB_PLANTED) mark("bomb", at, "#ff4a3a", "✱", attacker ? "Defend" : "Defuse");
      else if (attacker && state === BOMB_DROPPED) mark("bomb", at, "#ffb03b", "✱", "Pick up");
      if (state !== BOMB_PLANTED) {
        for (const [i, e] of this.map.entities.entries()) if (e.kind === "bombsite") mark(`site_${i}`, { x: e.position[0], y: e.position[1], z: e.position[2] }, "#ff7a2a", e.label, attacker ? carrier === me ? "Plant" : "Site" : "Guard");
      }
    }
    if (md.bt) this.btFrame(md, parts, mark, eye);
    this.hud.setModeStatus(parts.join(""));
    this.hud.setModeMarkers(markers);
  }
  /**
   * Breakthrough on the HUD: the sector strip (taken, in play, to come), the round, the attackers' reinforcements;
   * the objectives in play with their state (a zone's capture, a charge's fuse) and markers on them; your own plant or
   * defuse; and, left behind the line, the fall-back warning with its countdown.
   */
  btFrame(md, parts, mark, eye) {
    const [round2, rounds, , active, pool, , next, outcome] = md.bt;
    const attacking = this.attacking;
    const me = this.slot();
    const strip = this.sectors.map((s, i) => `<i class="bt-sec ${i < active ? "done" : i === active ? "on" : "next"}" title="${escapeHtml$5(s.name)}">${sectorLetter(i)}</i>`).join("");
    const current2 = this.sectors[active];
    const where = outcome !== BT_ROUND_PLAYING ? outcome === BT_ROUND_ATTACKERS ? "Broken through" : "The line held" : current2 ? escapeHtml$5(current2.name) : "";
    const side = attacking ? "Attack" : "Defend";
    parts.push(`<span class="ms bt-strip" data-bt-sector="${active}" data-bt-side="${attacking ? "attack" : "defend"}" style="color:${attacking ? "#ff8a3a" : "#5ab0ff"}"><b>${side}</b>${strip}<em>${where}${rounds > 1 ? ` · round ${round2}/${rounds}` : ""}${next ? ` · next round in ${next}s` : ""}</em></span>`);
    parts.push(`<span class="ms bt-pool" data-bt-pool="${pool}" style="color:${pool === 0 ? "#ff4a3a" : pool < 10 ? "#ffb03b" : "#f2f2f2"}"><b>⚑</b><em>Reinforcements ${pool}</em></span>`);
    const near = (p, r) => !!eye && Math.hypot(p.x - eye.x, p.z - eye.z) <= r && Math.abs(eye.y - 1.6 - p.y) < 2;
    let need = 0;
    let gone = 0;
    for (const [i, state, progress, extra, actor] of md.bo ?? []) {
      const o = this.btObjective(i);
      const e = this.map.entities[i];
      if (!e || o.sector !== current2?.order) continue;
      if (o.kind === "target") {
        need++;
        if (state === BT_OBJ_DONE) gone++;
      }
      if (state !== BT_OBJ_ACTIVE && state !== BT_OBJ_PLANTED && state !== BT_OBJ_DONE) continue;
      const at = { x: e.position[0], y: e.position[1], z: e.position[2] };
      const color = state === BT_OBJ_PLANTED ? "#ff4a3a" : BT_COLORS[o.kind];
      let word;
      if (o.kind === "target") word = state === BT_OBJ_DONE ? "destroyed" : state === BT_OBJ_PLANTED ? `charge ${extra}s` : "standing";
      else if (state === BT_OBJ_DONE) word = "captured";
      else word = `${progress}%${extra === BT_IN_BOTH ? " · contested" : extra === BT_IN_ATTACKERS ? " · taking" : extra === BT_IN_DEFENDERS ? " · held" : ""}`;
      parts.push(`<span class="ms bt-obj" data-bt-obj="${escapeHtml$5(o.label)}" data-state="${state}" style="color:${state === BT_OBJ_DONE ? "#8a93a6" : color}"><b>${o.kind === "target" ? "✱" : "◆"}</b><em>${escapeHtml$5(o.label)} ${word}</em></span>`);
      if (state === BT_OBJ_DONE) continue;
      const label = o.kind === "target" ? state === BT_OBJ_PLANTED ? attacking ? "Defend" : "Defuse" : attacking ? "Plant" : "Guard" : attacking ? o.kind === "final" ? "Take" : "Capture" : "Hold";
      mark(`bt_${i}`, at, color, o.label, label);
      if (actor === me && progress >= 0) parts.push(`<span class="ms me"><em>${state === BT_OBJ_PLANTED ? "Defusing" : "Planting"} ${progress}% — hold still</em></span>`);
      else if (o.kind === "target" && near(at, (e.kind === "objective" ? e.radius : 2) + 0.2) && (attacking && state === BT_OBJ_ACTIVE || !attacking && state === BT_OBJ_PLANTED)) {
        parts.push(`<span class="ms me"><em>E: ${attacking ? "plant a charge" : "defuse"}, then hold still</em></span>`);
      }
    }
    if (current2 && need > (current2.need ?? need) && outcome === BT_ROUND_PLAYING) parts.push(`<span class="ms" style="color:#ff7a5a"><em>Targets: ${gone} of ${current2.need} destroyed (${need} to choose from)</em></span>`);
    const behind = md.bf?.find(([slot]) => slot === me);
    if (this.warning) {
      this.warning.hidden = !behind;
      if (behind) {
        const text = behind[1] > 0 ? `Fall back behind the line! ${behind[1]}` : "Fall back behind the line!";
        if (this.warning.textContent !== text) this.warning.textContent = text;
        this.warning.classList.toggle("hurting", behind[1] === 0);
      }
    }
    this.hud.waitLabel = attacking && pool === 0 ? "Out of reinforcements" : "Respawning…";
  }
  dispose() {
    this.visuals.dispose();
    this.warning?.remove();
    this.hud.setModeScores(null);
    this.hud.setModeStatus("");
    this.hud.setModeMarkers([]);
    this.hud.waitLabel = "Respawning…";
  }
}
const SQUAD_COLOR = "#ffb347";
const PLACE_LABEL = { hold: "H", go: "G", defend: "D" };
class SquadHud {
  constructor(root, portraitOf) {
    this.root = root;
    this.portraitOf = portraitOf;
  }
  root;
  portraitOf;
  el = null;
  list = null;
  squad = null;
  /** The cards by slot (made once each; a portrait asked for once per look). */
  cards = /* @__PURE__ */ new Map();
  lastKey = "";
  /** Your squad from the snapshot's squads (null: you lead none, or the variant is off). */
  read(fs, me) {
    let mine = null;
    if (fs) {
      for (const a of fs) {
        const v = readSquad(a);
        if (v.members.includes(me)) {
          mine = v;
          break;
        }
      }
    }
    this.squad = mine;
    return mine;
  }
  get current() {
    return this.squad;
  }
  /** Is this player one of your squadmates (not you)? */
  isMate(slot, me) {
    return !!this.squad && slot !== me && this.squad.members.includes(slot);
  }
  /** The panel, once a snapshot: the order line and a card per squadmate. */
  update(me, mate) {
    const s = this.squad;
    if (!s) {
      if (this.el) this.el.hidden = true;
      return;
    }
    const el2 = this.ensure();
    el2.hidden = false;
    const order = ORDER_LABELS[s.order];
    const spacing = SPACING_TEXT[s.spacing];
    el2.querySelector("#squad-order b").textContent = order;
    const role = el2.querySelector("#squad-order em");
    role.textContent = s.role ? SQUAD_ROLE_TEXT[s.role] : "";
    role.hidden = !s.role;
    role.dataset.role = s.role ?? "";
    const sp = el2.querySelector("#squad-order i");
    sp.textContent = spacing;
    sp.hidden = !spacing;
    const mates = s.members.filter((m) => m !== me).map(mate);
    const key = mates.map((m) => `${m.slot}:${Math.round(m.hp * 20)}:${m.alive ? 1 : 0}:${m.look ?? ""}:${m.name}`).join("|");
    if (key === this.lastKey) return;
    this.lastKey = key;
    const keep = new Set(mates.map((m) => m.slot));
    for (const [slot, c] of this.cards) {
      if (keep.has(slot)) continue;
      c.el.remove();
      this.cards.delete(slot);
    }
    for (const m of mates) {
      let c = this.cards.get(m.slot);
      if (!c) {
        const card2 = document.createElement("div");
        card2.className = "sq-mate";
        card2.dataset.slot = String(m.slot);
        const img = document.createElement("img");
        img.alt = "";
        const name = document.createElement("span");
        name.className = "sq-name";
        const hp = document.createElement("span");
        hp.className = "sq-hp";
        const bar = document.createElement("i");
        hp.append(bar);
        card2.append(img, name, hp);
        c = { el: card2, look: void 0, bar, name };
        this.cards.set(m.slot, c);
      }
      this.list.append(c.el);
      if (c.look !== m.look) {
        c.look = m.look;
        const img = c.el.querySelector("img");
        img.removeAttribute("src");
        const want = m.look;
        if (want) void this.portraitOf?.(want).then((src) => c.look === want && (img.src = src), () => void 0);
      }
      c.name.textContent = m.name;
      const pct2 = m.alive ? Math.max(0, Math.min(1, m.hp)) : 0;
      c.bar.style.width = `${Math.round(pct2 * 100)}%`;
      c.el.classList.toggle("down", !m.alive);
      c.el.classList.toggle("low", m.alive && pct2 < 0.35);
      c.el.title = m.alive ? `${m.name} · ${Math.round(pct2 * 100)}%` : `${m.name} · down`;
    }
  }
  /** Squad markers for the minimap: your squadmates alive (ringed dots) and the order's place. */
  blips(me, at) {
    const s = this.squad;
    if (!s) return [];
    const out = [];
    for (const m of s.members) {
      if (m === me) continue;
      const p = at(m);
      if (p?.alive) out.push({ x: p.x, z: p.z, color: SQUAD_COLOR, ring: true });
    }
    if (s.place) out.push({ x: s.place.x, z: s.place.z, color: SQUAD_COLOR, label: PLACE_LABEL[s.order] ?? "" });
    return out;
  }
  ensure() {
    if (this.el) return this.el;
    const el2 = document.createElement("div");
    el2.id = "squad-hud";
    el2.innerHTML = '<div id="squad-order"><small>Squad</small><em hidden></em><b></b><i hidden></i></div><div class="sq-mates"></div>';
    this.root.append(el2);
    this.el = el2;
    this.list = el2.querySelector(".sq-mates");
    return el2;
  }
}
class CappedTimer {
  constructor(cap = 0.1) {
    this.cap = cap;
  }
  cap;
  /** Seconds left; 0 or less: done. */
  left = 0;
  /** The last frame's time (ms), or null: none yet. */
  last = null;
  /** Start (or restart) it: `seconds` of drawn frames from the next frame on. */
  start(seconds) {
    this.left = seconds;
  }
  /** Each frame (`now` in ms); `run` false: the time passes without counting (held). True while time is left. */
  frame(now, run = true) {
    const step = this.last === null ? 0 : Math.min(this.cap, Math.max(0, (now - this.last) / 1e3));
    this.last = now;
    if (run && this.left > 0) this.left -= step;
    return this.left > 0;
  }
}
const escapeHtml$4 = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const CARD_STEP_CAP = 0.1;
const GLOW = { peak: 0.55, calmPeak: 0.32, easeIn: 0.45, calmEaseIn: 1.2, hold: 1.6, fadeOut: 1.6 };
class RouletteHud {
  constructor(hud, input, map, rules, slot, portraitOf) {
    this.hud = hud;
    this.input = input;
    this.map = map;
    this.rules = rules;
    this.slot = slot;
    this.portraitOf = portraitOf;
    const host = document.getElementById("hud") ?? document.body;
    this.root = el("div", "rl-layer");
    this.glow = el("div", "rl-glow");
    this.card = el("div", "rl-card");
    this.next = el("div", "rl-next");
    this.pick = el("div", "rl-pick");
    this.storm = el("div", "rl-storm");
    for (const e of [this.card, this.next, this.pick, this.storm]) e.hidden = true;
    this.glow.style.opacity = "0";
    this.glow.style.backgroundImage = `url(${glowPicture().toDataURL()})`;
    this.root.append(this.glow, this.card, this.next, this.pick, this.storm);
    host.append(this.root);
  }
  hud;
  input;
  map;
  rules;
  slot;
  portraitOf;
  root;
  card;
  glow;
  pick;
  next;
  storm;
  /** The spawn card's time, over drawn frames (a hitch as the new body is built doesn't use it up unseen). */
  cardTime = new CappedTimer(CARD_STEP_CAP);
  /** The glow's start (ms), or 0: none. */
  glowAt = 0;
  /** The glow's brightest since the last jackpot began (tests). */
  glowPeak = 0;
  me = null;
  offerKey = "";
  stormState = null;
  dispose() {
    this.root.remove();
    this.input.roulettePick = 0;
    this.input.rouletteReroll = false;
  }
  /** The look's name, its body line and the weapon it spawns holding. */
  describe(look, jackpot, tiny = false) {
    const rules = this.rules() ?? {};
    const set = weaponSetInPlay(rules, this.map);
    const sig = rouletteSignatures(rules) ? signatureWeapon(look, jackpot, set) : null;
    return { name: getLook(look).name, line: bodyLine(look, rules, tiny ? "tiny" : null), weapon: sig ? CORE_WEAPONS[sig]?.displayName ?? null : null };
  }
  /** You spawned as `look` (`roll` 1 jackpot, 2 tiny): the spawn card for a couple of seconds; a jackpot's glow. */
  spawned(look, roll) {
    const d = this.describe(look, roll === 1, roll === 2);
    this.card.className = `rl-card${roll === 1 ? " jackpot" : roll === 2 ? " tiny" : ""}`;
    this.card.innerHTML = `${roll === 1 ? "<em>Jackpot!</em>" : roll === 2 ? "<em>Tiny roll!</em>" : ""}<small>You are</small><b>${escapeHtml$4(d.name)}</b><span>${escapeHtml$4(d.line)}</span>${d.weapon ? `<i>${escapeHtml$4(d.weapon)}${roll === 1 ? " · +armour" : ""}</i>` : ""}`;
    this.card.hidden = false;
    this.cardTime.start(SPAWN_CARD_SECONDS);
    if (roll === 1) {
      this.glowAt = performance.now();
      this.glowPeak = 0;
    }
    this.hidePick();
  }
  /** Roulette's events: announcer lines and the feed, the storm (the awards are the match's: awardsHud.ts). */
  event(ev) {
    if (ev.e !== "rl") return;
    const me = ev.s === this.slot();
    switch (ev.a) {
      case "jackpot":
        if (!me) this.hud.say(ev.s, `hit the jackpot as ${getLook(ev.l).name}!`);
        break;
      case "pick":
        if (me) this.hud.showMessage("Streak pick! Choose your next character when you respawn", 3);
        break;
      case "token":
        if (me) this.hud.showMessage(`Reroll token earned (${ev.n} held)`, 2);
        break;
      case "giant":
        if (me) this.hud.showMessage("Giant Slayer! +1", 2);
        else this.hud.say(ev.s, `Giant Slayer: downed ${this.hud.name(ev.t)}`);
        break;
      case "air":
        if (me) this.hud.showMessage("Air kill! +1", 1.5);
        break;
      case "variety":
        if (me) this.hud.showMessage(`Variety bonus +1 (${ev.n} characters)`, 2);
        break;
      case "swap":
        if (me) this.hud.showMessage(`You are now ${getLook(ev.l).name}`, 2);
        break;
      case "reroll":
        if (me) this.hud.showMessage(`Rerolled: next up ${getLook(ev.l).name}`, 2);
        break;
      case "storm":
        if (ev.n === 2) this.hud.showMessage(ev.g !== void 0 && ev.g > (this.rules()?.gravity ?? 1) ? "Gravity surge!" : "Gravity storm: float!", 2.5);
        else if (ev.n === 0) this.hud.showMessage("The gravity storm is over", 2);
        break;
    }
  }
  /** Your own Roulette state (the private snapshot) and whether you are alive: the death screen. */
  state(rp, alive, phase) {
    this.me = rp ?? null;
    const down = !alive && phase === "playing" && !!rp;
    if (!alive && !this.hold) this.hideCard();
    const offer = down && rp?.o && (rp.oc ?? -1) < 0 ? rp.o : null;
    const tokens = rp?.t ?? 0;
    this.input.roulettePick = offer ? offer.length : 0;
    this.input.rouletteReroll = down && tokens > 0;
    if (offer) this.showPick(offer, rp.oj ?? 0, tokens);
    else this.hidePick();
    if (down && !offer && rp) {
      const chosen = rp.o && rp.oc !== void 0 && rp.oc >= 0 ? rp.o[rp.oc] : null;
      const look = chosen ?? rp.n;
      const d = this.describe(look, false);
      const key = `${look}|${tokens}|${chosen ? 1 : 0}`;
      if (this.next.dataset.key !== key) {
        this.next.dataset.key = key;
        this.next.innerHTML = `<small>${chosen ? "You chose" : "Next up"}</small><b>${escapeHtml$4(d.name)}</b><span>${escapeHtml$4(d.line)}</span>${tokens > 0 && !chosen ? `<button type="button" class="rl-reroll" id="rl-reroll">${escapeHtml$4(hintKey("reload"))}: reroll <small>(${tokens} ${tokens === 1 ? "token" : "tokens"})</small></button>` : ""}`;
        this.next.querySelector("button")?.addEventListener("click", () => this.input.chooseRoulette(ROULETTE_SAY_REROLL));
      }
      this.next.hidden = false;
    } else this.next.hidden = true;
  }
  showPick(cards, jackpots, tokens) {
    const key = `${cards.join()}|${jackpots}|${tokens}`;
    if (this.offerKey === key && !this.pick.hidden) return;
    this.offerKey = key;
    this.pick.innerHTML = "";
    this.pick.append(Object.assign(document.createElement("h3"), { textContent: "Streak pick: choose your next character" }));
    const row = document.createElement("div");
    row.className = "rl-pick-row";
    cards.forEach((look, i) => {
      const jp = (jackpots & 1 << i) !== 0;
      const d = this.describe(look, jp);
      const b = document.createElement("button");
      b.type = "button";
      b.className = `rl-pick-card${jp ? " jackpot" : ""}`;
      b.id = `rl-pick-${i}`;
      b.dataset.look = look;
      b.innerHTML = `<kbd>${i + 1}</kbd><img alt="" /><b>${escapeHtml$4(d.name)}</b><span>${escapeHtml$4(d.line)}</span>${d.weapon ? `<i>${escapeHtml$4(d.weapon)}</i>` : ""}${jp ? "<em>Jackpot</em>" : ""}`;
      b.addEventListener("click", () => this.input.chooseRoulette(ROULETTE_SAY_PICK + i));
      const img = b.querySelector("img");
      void this.portraitOf?.(look).then((src) => img.src = src, () => void 0);
      row.append(b);
    });
    this.pick.append(row, Object.assign(document.createElement("p"), { textContent: `Press 1, 2 or 3 (or click)${tokens > 0 ? ` · ${hintKey("reload")}: reroll the three` : ""}. The first if you don't choose.` }));
    this.pick.hidden = false;
  }
  hidePick() {
    if (this.pick.hidden) return;
    this.pick.hidden = true;
    this.offerKey = "";
  }
  /** Lunar's gravity storm (the snapshot's `rl`): the warning's countdown, then the storm's line. */
  stormSnapshot(rl) {
    this.stormState = rl ?? null;
    if (!rl || rl[0] === 0) {
      this.storm.hidden = true;
      return;
    }
    const heavy = rl[3] > (this.rules()?.gravity ?? 1) * 100;
    const text = rl[0] === 1 ? `Gravity storm in ${Math.max(1, Math.min(STORM_WARN_SECONDS, rl[1]))}` : `${heavy ? "Gravity surge" : "Gravity storm"}: ${rl[1]} s`;
    if (this.storm.textContent !== text) this.storm.textContent = text;
    this.storm.className = `rl-storm${rl[0] === 2 ? " on" : ""}${heavy ? " heavy" : ""}`;
    this.storm.hidden = false;
  }
  /** Off the playing field (the scoreboard, the countdown): the card, the storm and the death screen go. */
  phase(phase) {
    if (phase !== "playing") {
      if (!this.hold) this.hideCard();
      this.storm.hidden = true;
      this.next.hidden = true;
      this.hidePick();
    }
  }
  hideCard() {
    this.card.hidden = true;
    this.cardTime.start(0);
  }
  /** Tests (pictures on a slow page): the card and the glow stay as they are while held. */
  hold = false;
  /** Each frame: the card's time, the glow's ease (in, hold, out; never a flash). */
  frame(now) {
    const cardOn = this.cardTime.frame(now, !this.hold);
    if (this.hold) return;
    if (!this.card.hidden && !cardOn) this.card.hidden = true;
    if (!this.glowAt) return;
    const calm = reduceFlashing();
    const t = (now - this.glowAt) / 1e3;
    const easeIn = calm ? GLOW.calmEaseIn : GLOW.easeIn;
    const peak = calm ? GLOW.calmPeak : GLOW.peak;
    let v;
    if (t < easeIn) v = peak * smooth(t / easeIn);
    else if (t < easeIn + GLOW.hold) v = peak;
    else if (t < easeIn + GLOW.hold + GLOW.fadeOut) v = peak * (1 - smooth((t - easeIn - GLOW.hold) / GLOW.fadeOut));
    else {
      v = 0;
      this.glowAt = 0;
    }
    this.glow.style.opacity = v.toFixed(3);
    this.glowPeak = Math.max(this.glowPeak, v);
  }
  /** The jackpot glow as drawn (its picture and its opacity now): the flashing flow lays it over the frames it grabs. */
  glowOverlay() {
    return { image: glowPicture(), opacity: Number(this.glow.style.opacity || 0) };
  }
  /** For tests: the glow's opacity now, the storm and the state last seen. */
  debug() {
    return { glow: Number(this.glow.style.opacity || 0), glowPeak: this.glowPeak, storm: this.stormState, me: this.me };
  }
}
let glowCanvas = null;
function glowPicture() {
  if (glowCanvas) return glowCanvas;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 144;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.save();
  ctx.translate(128, 72);
  ctx.scale(1, 144 / 256);
  const g = ctx.createRadialGradient(0, 0, 70, 0, 0, 182);
  g.addColorStop(0, "rgba(255, 196, 60, 0)");
  g.addColorStop(0.55, "rgba(255, 196, 60, 0.35)");
  g.addColorStop(1, "rgba(255, 196, 60, 0.9)");
  ctx.fillStyle = g;
  ctx.fillRect(-128, -128, 256, 256);
  ctx.restore();
  return glowCanvas = c;
}
const smooth = (x) => {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
};
function el(tag, id) {
  const e = document.createElement(tag);
  e.id = id;
  return e;
}
const escapeHtml$3 = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
class AwardsHud {
  constructor(hud, slot, squad = () => null) {
    this.hud = hud;
    this.slot = slot;
    this.squad = squad;
    const host = document.getElementById("hud") ?? document.body;
    this.panel = document.createElement("div");
    this.panel.id = "match-awards";
    this.panel.hidden = true;
    host.append(this.panel);
  }
  hud;
  slot;
  squad;
  panel;
  aw = [];
  dispose() {
    this.panel.parentElement?.classList.remove("awards-on");
    this.panel.remove();
  }
  event(ev) {
    if (ev.e === "awards") {
      this.aw = ev.aw;
      this.hud.setSquadAwards(ev.aw);
    } else if (ev.e === "callout") {
      const me = this.slot();
      const them = (s) => this.hud.name(s);
      if (ev.a === "revenge") {
        if (ev.s === me) this.hud.showMessage(`Revenge on ${them(ev.t)}!`, 2);
        else if (ev.t === me) this.hud.showMessage(`${them(ev.s)} got their revenge`, 2);
      } else if (ev.s === me) this.hud.showMessage(`You're ${them(ev.t)}'s nemesis: ${ev.n ?? 3} in a row`, 2.5);
      else if (ev.t === me) this.hud.showMessage(`${them(ev.s)} is your nemesis: ${ev.n ?? 3} in a row`, 2.5);
    }
  }
  /** The awards while the scoreboard is up (intermission); cleared once the next round is under way. */
  phase(phase) {
    const show = phase === "intermission" && this.aw.length > 0;
    if (show && this.panel.hidden) {
      this.panel.innerHTML = `<h3>Awards</h3>${this.shown().map((a) => {
        const t = awardText(a, (s) => this.hud.name(s));
        if (a[0] === "squadmvp" && a[3] === this.squad()) t.title = "Your Squad's MVP";
        return `<div class="award ${a[0]}"><b>${escapeHtml$3(t.title)}</b><span>${escapeHtml$3(t.line)}</span></div>`;
      }).join("")}`;
    }
    this.panel.hidden = !show;
    const hud = this.panel.parentElement;
    if (hud && hud.classList.contains("awards-on") !== show) {
      hud.classList.toggle("awards-on", show);
      hud.style.setProperty("--awards-h", show ? `${this.panel.offsetHeight + 8}px` : "0px");
    }
    if (phase !== "intermission" && phase !== "playing") {
      if (this.aw.length) this.hud.setSquadAwards([]);
      this.aw = [];
    }
  }
  /** The awards on the panel: the match's, Best Squad, and one Squad MVP (yours, else the best squad's). */
  shown() {
    const mine = this.squad();
    const best = this.aw.find((a) => a[0] === "bestsquad")?.[3];
    const mvp = this.aw.find((a) => a[0] === "squadmvp" && a[3] === mine) ?? this.aw.find((a) => a[0] === "squadmvp" && a[3] === best);
    return this.aw.filter((a) => a[0] !== "squadmvp" || a === mvp);
  }
  /** For tests: the awards last given. */
  debug() {
    return { awards: this.aw.length, kinds: this.aw.map((a) => a[0]), shown: this.shown().map((a) => a[0]) };
  }
  /** Tests and the flashing flow's picture: show these awards as the scoreboard would. */
  show(aw) {
    this.aw = aw;
    this.hud.setSquadAwards(aw);
    this.panel.hidden = true;
    this.phase("intermission");
  }
}
const escapeHtml$2 = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const pctOf = (l) => l.need ? Math.min(100, l.into / l.need * 100) : 100;
const time = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const UNLOCK_NOUN = { character: "character", weapon: "weapon", map: "map", mode: "mode", tileset: "tileset" };
const FILL_MS = 1200;
const LEVEL_PAUSE_MS = 500;
class ProgressScreen {
  el;
  timers = [];
  shownFor = null;
  constructor(host) {
    this.el = document.createElement("div");
    this.el.id = "match-progress";
    this.el.hidden = true;
    host.append(this.el);
  }
  get open() {
    return !this.el.hidden;
  }
  /** Show a match's progress (again, if hidden for the Tab board: the bar stays where it got to). */
  show(p) {
    this.el.hidden = false;
    this.el.parentElement?.classList.add("progress-on");
    if (this.shownFor === p) return;
    this.shownFor = p;
    this.clearTimers();
    const ups = p.after.level - p.before.level;
    const s = p.stats;
    const stat = (label2, v) => `<div><b>${escapeHtml$2(v)}</b><span>${label2}</span></div>`;
    this.el.classList.remove("level-up", "calm");
    this.el.dataset.done = "";
    this.el.innerHTML = `<div class="mp-head"><h3>Match XP</h3><b class="mp-gain">+${p.xp} XP</b></div>
<div class="mp-lines">${p.lines.map((l) => `<span class="mp-line ${l.id}">${escapeHtml$2(l.label)} <b>+${l.xp}</b></span>`).join("")}</div>
<div class="mp-level"><b class="mp-lvl">Level ${p.before.level}</b><div class="mp-bar" role="progressbar" aria-label="Level progress"><i class="mp-fill"></i></div><span class="mp-num"></span></div>
<div class="mp-up" aria-live="polite"></div>
<div class="mp-stats">${[
      stat("Kills", String(s.kills)),
      stat("Deaths", String(s.deaths)),
      stat("Assists", String(s.assists)),
      stat("Accuracy", s.accuracy === null ? "–" : `${s.accuracy}%`),
      stat("Headshots", String(s.headshots)),
      stat("Best streak", String(s.bestStreak)),
      ...s.waves !== void 0 ? [stat("Waves survived", String(s.waves))] : [],
      stat("Time", time(s.seconds))
    ].join("")}</div>
<div class="mp-unlocks"><h4>Unlocked</h4>${p.unlocked.length ? p.unlocked.map((u) => `<div class="mp-unlock ${u.kind}" data-key="${escapeHtml$2(`${u.kind}:${u.id}`)}"><small>New ${UNLOCK_NOUN[u.kind]}</small><b>${escapeHtml$2(u.name)}</b></div>`).join("") : '<span class="mp-none">Nothing new this match</span>'}</div>`;
    const fill = this.el.querySelector(".mp-fill");
    const num = this.el.querySelector(".mp-num");
    const lvl = this.el.querySelector(".mp-lvl");
    const bar = this.el.querySelector(".mp-bar");
    const setBar = (pct2, ms2) => {
      fill.style.transition = ms2 ? `width ${ms2}ms ease-out` : "none";
      fill.style.width = `${pct2}%`;
      bar.setAttribute("aria-valuenow", String(Math.round(pct2)));
    };
    const label = (l) => num.textContent = l.need ? `${l.into} / ${l.need} XP` : `${l.xp} XP`;
    setBar(pctOf(p.before), 0);
    label(p.before);
    const done2 = () => {
      const cards = [...this.el.querySelectorAll(".mp-unlock")];
      const calm = reduceFlashing();
      if (calm) this.el.classList.add("calm-cards");
      const gap = calm ? 600 : 350;
      cards.forEach((c, i) => later(i * gap, () => c.classList.add("shown")));
      later(cards.length ? (cards.length - 1) * gap + (calm ? 1200 : 600) : 0, () => this.el.dataset.done = "1");
    };
    const later = (ms2, f) => this.timers.push(window.setTimeout(f, ms2));
    later(50, () => {
      if (!ups) {
        setBar(pctOf(p.after), FILL_MS);
        label(p.after);
        later(FILL_MS, done2);
        return;
      }
      setBar(100, FILL_MS * 0.6);
      later(FILL_MS * 0.6, () => {
        lvl.textContent = `Level ${p.after.level}`;
        this.el.classList.add("level-up", ...reduceFlashing() ? ["calm"] : []);
        this.el.querySelector(".mp-up").textContent = ups > 1 ? `Level up ×${ups}: level ${p.after.level}` : `Level up: level ${p.after.level}`;
        setBar(0, 0);
        label(p.after);
        later(LEVEL_PAUSE_MS, () => {
          setBar(pctOf(p.after), FILL_MS * 0.6);
          later(FILL_MS * 0.6, done2);
        });
      });
    });
  }
  /** Hide it (the Tab board, or the intermission over). `forget`: the match is over, so the next show starts afresh. */
  hide(forget = false) {
    this.el.hidden = true;
    this.el.parentElement?.classList.remove("progress-on");
    if (forget) {
      this.clearTimers();
      this.shownFor = null;
    }
  }
  dispose() {
    this.clearTimers();
    this.el.parentElement?.classList.remove("progress-on");
    this.el.remove();
  }
  clearTimers() {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
  }
}
const gunRound = (w) => {
  const d = CORE_WEAPONS[w];
  return !!d && !d.projectile && d.kind !== "melee";
};
function matchResult(ev, slot, team) {
  if (ev.outcome) return ev.outcome === "victory" ? "win" : "loss";
  if ("team" in ev) return !team ? "none" : ev.team === null || ev.team === void 0 ? "draw" : ev.team === team ? "win" : "loss";
  return ev.winner === null ? "draw" : ev.winner === slot ? "win" : "loss";
}
class CareerTally {
  constructor(me, enemies, now) {
    this.me = me;
    this.enemies = enemies;
    this.startedAt = now;
  }
  me;
  enemies;
  kills = 0;
  deaths = 0;
  /** Assists (the kill event's `as`): enemies you hurt that someone else downed. */
  assists = 0;
  shots = 0;
  hits = 0;
  headshots = 0;
  bestStreak = 0;
  streak = 0;
  weapons = /* @__PURE__ */ new Map();
  /** Rounds fired and hits on enemies by gun (Phase 3: Profile's Weapons). */
  rounds = /* @__PURE__ */ new Map();
  /** When counting started (performance.now ms; browser tests move it back to make a short match count). */
  startedAt;
  /** The summary was made: nothing more counts until the next round starts. */
  done = false;
  /** A new round (the match replayed or moved on): counting starts again. */
  reset(now) {
    this.kills = this.deaths = this.assists = this.shots = this.hits = this.headshots = this.bestStreak = this.streak = 0;
    this.weapons.clear();
    this.rounds.clear();
    this.startedAt = now;
    this.done = false;
  }
  event(ev) {
    if (this.done) return;
    const me = this.me();
    if (me < 0) return;
    if (ev.e === "shot") {
      if (ev.s !== me || !gunRound(ev.w)) return;
      const flying = ev.fl?.length ? new Set(ev.fl) : null;
      const r = this.roundsOf(ev.w);
      for (let i = 0; i < ev.to.length; i++) {
        this.shots++;
        r[0]++;
        const h = ev.hit[i];
        if (!flying?.has(i) && h !== null && h !== void 0 && h !== me && this.enemies(me, h)) {
          this.hits++;
          r[1]++;
        }
      }
    } else if (ev.e === "impact") {
      if (ev.s === me && gunRound(ev.w) && ev.hit !== null && ev.hit !== me && this.enemies(me, ev.hit)) {
        this.hits++;
        const r = this.roundsOf(ev.w);
        r[1] = Math.min(r[0], r[1] + 1);
      }
    } else if (ev.e === "kill") {
      if (ev.victim === me) {
        this.deaths++;
        this.streak = 0;
      } else if (ev.killer === me && !ev.tk) {
        this.kills++;
        this.streak++;
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        if (ev.hs) this.headshots++;
        if (CORE_WEAPONS[ev.weapon]) this.weapons.set(ev.weapon, (this.weapons.get(ev.weapon) ?? 0) + 1);
      } else if (ev.as?.includes(me)) this.assists = Math.min(MATCH_LIMITS.kills, this.assists + 1);
    }
  }
  roundsOf(w) {
    let r = this.rounds.get(w);
    if (!r) this.rounds.set(w, r = [0, 0]);
    return r;
  }
  /**
   * The match ended: its summary, or null when it doesn't count (you were in it under MATCH_MIN_SECONDS, or it was
   * already summed). `myTeam`: your team's id in a team mode, else null.
   */
  finish(ev, mode, myTeam, now, map = "") {
    if (this.done) return null;
    this.done = true;
    const seconds = Math.min(MATCH_LIMITS.seconds, Math.round((now - this.startedAt) / 1e3));
    if (seconds < MATCH_MIN_SECONDS) return null;
    const result = matchResult(ev, this.me(), myTeam);
    const weaponKills = Object.fromEntries([...this.weapons].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, MATCH_WEAPONS));
    const weaponRounds = Object.fromEntries([...this.rounds].filter(([, r]) => r[0] > 0).sort((a, b) => b[1][0] - a[1][0] || (a[0] < b[0] ? -1 : 1)).slice(0, MATCH_WEAPONS).map(([id, r]) => [id, [r[0], r[1]]]));
    return { mode, result, kills: this.kills, deaths: this.deaths, ...this.assists ? { assists: this.assists } : {}, shots: this.shots, hits: this.hits, headshots: this.headshots, bestStreak: this.bestStreak, seconds, weaponKills, ...map ? { map: cleanMapName(map) } : {}, ...Object.keys(weaponRounds).length ? { weaponRounds } : {}, at: Math.floor(Date.now() / 1e3) };
  }
}
const escapeHtml$1 = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const pct = (v) => v === null ? "–" : `${Math.round(v)}%`;
function careerHeadline(c) {
  if (!c.matches) return "Career: no matches yet";
  return `Career: ${c.matches} ${c.matches === 1 ? "match" : "matches"} · ${c.wins} ${c.wins === 1 ? "win" : "wins"} (${pct(careerWinRate(c))}) · K/D ${careerKd(c).toFixed(2)} · ${pct(careerAccuracy(c))} accuracy · ${weaponName(favouriteWeapon(c))}`;
}
function playerCardLines(p, hub) {
  const title = titleName(hub?.title ?? p.title);
  const fav = hub?.favClass ? className(hub.favClass) : "";
  const tag = p.kind === "acct" || p.kind === "you" && p.username ? "✓" : p.kind === "bot" ? "BOT" : p.kind === "you" ? "YOU" : "GUEST";
  const career = p.kind === "bot" ? "A bot: no career" : p.career ? careerHeadline(p.career) : p.kind === "guest" ? "A guest: their career stays in their own browser" : hub === void 0 ? "Career: loading…" : hub ? careerHeadline(hub.career) : "Career: not available right now";
  return {
    tag,
    sub: [title, p.character, p.cls ? p.cls : fav ? `★ ${fav}` : ""].filter(Boolean).join(" · "),
    match: `This match: ${p.kills} K · ${p.deaths} D`,
    career,
    // Phase 4: what other people's hosts counted for them.
    vouched: hub && p.kind === "acct" ? vouchedLine(hub.vouched) : ""
  };
}
class PlayerCardView {
  constructor(portraitOf, loadCard2) {
    this.portraitOf = portraitOf;
    this.loadCard = loadCard2;
    this.el = document.createElement("div");
    this.el.id = "player-card";
    this.el.className = "player-card panel";
    this.el.hidden = true;
    this.el.setAttribute("role", "dialog");
    this.img = document.createElement("img");
    this.img.alt = "";
    this.text = document.createElement("div");
    this.text.className = "plc-text";
    const close = document.createElement("button");
    close.type = "button";
    close.className = "plc-close";
    close.textContent = "×";
    close.title = "Close";
    close.addEventListener("click", () => this.close());
    this.actionsEl = document.createElement("div");
    this.actionsEl.className = "plc-actions";
    this.el.append(this.img, this.text, close, this.actionsEl);
    document.body.append(this.el);
    document.addEventListener("pointerdown", this.outside, true);
  }
  portraitOf;
  loadCard;
  el;
  img;
  text;
  actionsEl;
  /** The buttons for a card's player (the session's: Mute, and Kick for whoever runs the match); none: no row. */
  actions;
  subject = null;
  /** The row the open card sits beside (placed again as it grows: its portrait, its buttons). */
  row = null;
  hub = void 0;
  /** Bumped at each show: a late portrait or hub card for an earlier one is dropped. */
  shown = 0;
  outside = (e) => {
    if (this.el.hidden || this.el.contains(e.target)) return;
    if (e.target?.closest?.(".sb-click")) return;
    this.close();
  };
  get open() {
    return !this.el.hidden;
  }
  get slot() {
    return this.open ? this.subject?.slot ?? null : null;
  }
  /** Open the card for `p` beside `row` (a scoreboard row); the same player again closes it. */
  show(p, look, row) {
    if (this.open && this.subject?.slot === p.slot && this.subject.name === p.name) return this.close();
    this.subject = p;
    const shown = ++this.shown;
    this.hub = p.kind === "acct" && p.username ? void 0 : null;
    this.img.hidden = true;
    this.img.removeAttribute("src");
    void this.portraitOf?.(look).then(
      (src) => {
        if (this.shown !== shown) return;
        this.img.src = src;
        this.img.hidden = false;
        this.place(this.row);
      },
      () => void 0
    );
    if (p.kind === "acct" && p.username) {
      void this.loadCard(p.username).catch(() => null).then((card2) => {
        if (this.shown !== shown || !this.subject) return;
        this.hub = card2 && card2.username.toLowerCase() === p.username.toLowerCase() ? card2 : null;
        this.draw();
        this.place(this.row);
      });
    }
    this.row = row;
    this.draw();
    this.el.hidden = false;
    this.place(row);
  }
  /** The match moved on (scores changed): the open card's kills and deaths. */
  refresh(p) {
    if (!this.open || this.subject?.slot !== p.slot) return;
    this.subject = { ...p };
    this.draw();
  }
  close() {
    this.el.hidden = true;
    this.subject = null;
    this.shown++;
  }
  dispose() {
    document.removeEventListener("pointerdown", this.outside, true);
    this.el.remove();
  }
  draw() {
    const p = this.subject;
    if (!p) return;
    const l = playerCardLines(p, this.hub);
    const tagCls = l.tag === "✓" ? "acct in" : l.tag === "GUEST" ? "acct guest" : "acct pick";
    this.el.dataset.kind = p.kind;
    const acts = this.actions?.(p) ?? [];
    this.actionsEl.hidden = !acts.length;
    this.actionsEl.replaceChildren(
      ...acts.map((a) => {
        const b = document.createElement("button");
        b.type = "button";
        b.id = a.id;
        b.textContent = a.label;
        b.title = a.title;
        if (a.danger) b.className = "danger";
        if (a.on !== void 0) b.setAttribute("aria-pressed", String(a.on));
        b.addEventListener("click", () => {
          a.act();
          this.draw();
        });
        return b;
      })
    );
    this.text.innerHTML = `<div class="plc-who">${emblemSvg(this.hub?.emblem ?? p.emblem)}<b>${escapeHtml$1(p.name)}</b><i class="${tagCls}">${l.tag}</i></div>${l.sub ? `<div class="plc-sub">${escapeHtml$1(l.sub)}</div>` : ""}<div class="plc-match">${escapeHtml$1(l.match)}</div><div class="plc-career">${escapeHtml$1(l.career)}</div>${l.vouched ? `<div class="plc-vouched">${escapeHtml$1(l.vouched)}</div>` : ""}`;
  }
  /** Beside the row (right of it, else left), kept on screen. */
  place(row) {
    const r = row?.getBoundingClientRect();
    const w = this.el.offsetWidth || 320;
    const h = this.el.offsetHeight || 120;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let x = r ? r.right + 8 + w <= vw ? r.right + 8 : Math.max(8, r.left - 8 - w) : (vw - w) / 2;
    if (r && x + w > vw - 8) x = Math.max(8, vw - 8 - w);
    let y = r ? r.top - 8 : (vh - h) / 2;
    y = Math.max(8, Math.min(vh - h - 8, y));
    if (r && x < r.right && x + w > r.left) y = Math.min(vh - h - 8, r.bottom + 6);
    this.el.style.left = `${Math.round(x)}px`;
    this.el.style.top = `${Math.round(y)}px`;
  }
}
const SPIKE_MIN = 300;
const SPIKE_RATIO = 8;
const SETTLE_MS = 100;
const SETTLE_MAX = 60;
const STALE_MS = 250;
class LookFilter {
  /**
   * @param scale per-browser normalisation, multiplied into every delta
   *   (e.g. for a browser that reports smaller movement than the others).
   */
  constructor(scale2 = 1) {
    this.scale = scale2;
  }
  scale;
  x = 0;
  y = 0;
  /** Running typical move size (an average of recent magnitudes). */
  typical = 0;
  lockedAt = -Infinity;
  /** When the movement waiting for take() began (NaN: none waiting). */
  pendingSince = NaN;
  last = null;
  stats = { events: 0, resummed: 0, settle: 0, spikes: 0, duplicates: 0 };
  /** The pointer was (re)locked at time `t`: forget history, ignore the jump that follows. */
  reset(t) {
    this.x = this.y = 0;
    this.typical = 0;
    this.lockedAt = t;
    this.last = null;
    this.pendingSince = NaN;
  }
  push(m) {
    this.stats.events++;
    let { dx, dy } = m;
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
    if (m.coalesced && m.coalesced.length > 1) {
      let sx = 0;
      let sy = 0;
      for (const c of m.coalesced) {
        sx += Number.isFinite(c.dx) ? c.dx : 0;
        sy += Number.isFinite(c.dy) ? c.dy : 0;
      }
      if (Math.abs(sx) > Math.abs(dx) + 0.01 || Math.abs(sy) > Math.abs(dy) + 0.01) this.stats.resummed++;
      if (Math.abs(sx) > Math.abs(dx)) dx = sx;
      if (Math.abs(sy) > Math.abs(dy)) dy = sy;
    }
    if (dx === 0 && dy === 0) return;
    const mag = Math.hypot(dx, dy);
    if (m.t - this.lockedAt < SETTLE_MS && mag > SETTLE_MAX) {
      this.stats.settle++;
      return;
    }
    const last = this.last;
    if (last && m.t === last.t && dx === last.dx && dy === last.dy) {
      this.stats.duplicates++;
      return;
    }
    if (mag > Math.max(SPIKE_MIN, this.typical * SPIKE_RATIO)) {
      this.stats.spikes++;
      this.typical += (Math.min(mag, SPIKE_MIN) - this.typical) * 0.5;
      return;
    }
    this.typical += (mag - this.typical) * 0.3;
    this.last = { dx, dy, t: m.t };
    if (m.t - this.pendingSince > STALE_MS) this.x = this.y = 0;
    if (this.x === 0 && this.y === 0) this.pendingSince = m.t;
    this.x += dx * this.scale;
    this.y += dy * this.scale;
  }
  /** The movement since the last call, in normalised pixels. */
  take() {
    const out = { dx: this.x, dy: this.y };
    this.x = this.y = 0;
    this.pendingSince = NaN;
    return out;
  }
}
function zoomLookScale(fov, baseFov, adsFov, multiplier = 1) {
  if (!(fov > 0) || fov >= baseFov) return 1;
  const ratio = Math.tan(fov / 2) / Math.tan(baseFov / 2);
  const k = Math.min(1, (baseFov - fov) / Math.max(1e-6, baseFov - adsFov));
  return ratio * (1 + (multiplier - 1) * k);
}
function browserLookScale(userAgent, hasCoalesced) {
  const safari = /^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(userAgent);
  return safari && !hasCoalesced ? 2 : 1;
}
const MOUSE_SENSITIVITY = 22e-4;
const HAS_COALESCED = typeof PointerEvent !== "undefined" && typeof PointerEvent.prototype.getCoalescedEvents === "function";
const WHEEL_HOLD_MS = 180;
function eventTime(e) {
  const now = performance.now();
  const t = e.timeStamp;
  return typeof t === "number" && t > 0 && t <= now ? t : now;
}
const TAP_MS = 400;
const MOUSE_BITS = [["Mouse0", 1], ["Mouse2", 2], ["Mouse1", 4], ["MouseSide", 24]];
const TOUCH_LOOK = 55e-4;
const PITCH_LIMIT = 1.5;
const KEY_TURN = 2.4;
const STICK_TURN = 3.4;
const PAD_PRONE_MS = 400;
const PAD = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, back: 8, start: 9, l3: 10, r3: 11, up: 12, down: 13, left: 14, right: 15 };
const deadzone = (v, dz = STICK_DEADZONE) => Math.abs(v) < dz ? 0 : Math.sign(v) * ((Math.abs(v) - dz) / (1 - dz));
class InputState {
  constructor(canvas) {
    this.canvas = canvas;
    const opts = { signal: this.abort.signal };
    this.setBindings(this.b);
    const off = onBindingsChange((b) => this.setBindings(b));
    this.abort.signal.addEventListener?.("abort", off);
    window.addEventListener("gamepadconnected", () => this.checkPadMapping(), opts);
    window.addEventListener(
      "keydown",
      (e) => {
        if (this.typing) return;
        if (e.code === "Tab" || e.code === "F3" || e.code === "F5") e.preventDefault();
        else if (this.locked && !e.metaKey && !e.ctrlKey && e.code !== "Escape" && !/^F\d+$/.test(e.code)) e.preventDefault();
        this.keyDown(e);
      },
      opts
    );
    window.addEventListener(
      "keyup",
      (e) => {
        if (this.locked && (e.code === "AltLeft" || e.code === "AltRight")) e.preventDefault();
        this.keyUp(e.code, eventTime(e));
      },
      opts
    );
    window.addEventListener(
      "blur",
      () => {
        this.keys.clear();
        this.throwAiming = false;
        this.aimLatch.cancel();
        this.wheelKeyAt = this.padWheelAt = 0;
        this.closeWheel(false);
      },
      opts
    );
    const buttons = (e) => {
      if (e.pointerType === "touch") return;
      const press = this.locked || e.target === canvas;
      if (this.spectating && this.locked && e.type === "pointerdown") {
        if (e.buttons & 1 && !this.keys.has("Mouse0")) this.specStep++;
        if (e.buttons & 2 && !this.keys.has("Mouse2")) this.specStep--;
        this.specUsed = true;
      }
      for (const [code, bits] of MOUSE_BITS) {
        const was = this.keys.has(code);
        const now = (e.buttons & bits) !== 0 && (press || was);
        if (now && !was) this.keyDown({ code, repeat: false });
        else if (!now && was) this.keyUp(code);
      }
    };
    window.addEventListener("pointerdown", buttons, opts);
    window.addEventListener("pointerup", buttons, opts);
    canvas.addEventListener("contextmenu", (e) => e.preventDefault(), opts);
    window.addEventListener(
      "mouseup",
      (e) => {
        if (this.locked && (e.button === 3 || e.button === 4)) e.preventDefault();
      },
      opts
    );
    window.addEventListener(
      "wheel",
      (e) => {
        if (this.locked && !this.wheelOpen) this.scroll(e);
      },
      opts
    );
    window.addEventListener(
      "pointermove",
      (e) => {
        buttons(e);
        if (!this.locked || e.pointerType === "touch") return;
        const subs = HAS_COALESCED ? e.getCoalescedEvents() : [];
        this.look.push({ dx: e.movementX, dy: e.movementY, t: e.timeStamp, coalesced: subs.length > 1 ? subs.map((c) => ({ dx: c.movementX, dy: c.movementY })) : void 0 });
      },
      opts
    );
    document.addEventListener("pointerlockchange", (e) => this.look.reset(e.timeStamp), opts);
    window.addEventListener("focus", (e) => this.look.reset(e.timeStamp), opts);
    window.__lookStats = this.look.stats;
  }
  canvas;
  yaw = 0;
  pitch = 0;
  /** Zoomed aim lowers look speed by this factor (set by the session each frame: zoomLookScale). */
  sensitivityScale = 1;
  /** The same for the right stick (set by the session each frame: zoomLookScale with the stick's own aim sensitivity). */
  padSensitivityScale = 1;
  /** Locked-pointer deltas, cleaned and summed until the next frame (see lookFilter.ts). */
  look = new LookFilter(browserLookScale(navigator.userAgent, HAS_COALESCED));
  /** The player's own look settings (Options / pause menu). */
  mouse = loadMousePrefs();
  /** Keys and mouse buttons down now, by code (keyBindings.ts: `KeyQ`, `Mouse0`…). */
  keys = /* @__PURE__ */ new Set();
  /** Actions an on-screen control holds (touchControls.ts: virtualAction). */
  virt = /* @__PURE__ */ new Set();
  /** The bindings table, and code → the actions bound to it. */
  b = bindings();
  byCode = /* @__PURE__ */ new Map();
  /** Set by the session each frame: seated in a vehicle or turret (its own keys work, the on-foot moves don't). */
  inVehicle = false;
  /** The scoreboard pinned open by a tap of its key (shared with the wheel) or touch's Scores button. */
  scoreboardPinned = false;
  /** Aim down the sights: held or toggled (Options → Accessibility, combatPrefs.ts). */
  aimLatch = new AimLatch();
  jumpQueued = false;
  /** A jump for the tick after the next one sampled (jumpAfterStanding). */
  jumpNext = false;
  reloadQueued = false;
  useQueued = false;
  /** A press of Dodge (V; the pad's B while aiming; touch's Dodge) waiting for the next input: sent once, like Use. */
  dodgeQueued = false;
  throwQueued = false;
  /** G is held: aiming a throw. */
  throwAiming = false;
  /** Crouch / prone toggles (C, Z). */
  crouchOn = false;
  /** Respawn asked for (K, or the pause menu): sent with the next input. */
  respawnQueued = false;
  /** The quick-message menu is open (B): digits pick a message instead of a weapon. */
  msgMenu = false;
  /**
   * Fireteams: the order wheel may open now (set by the session: you lead a squad, alive, on foot). Then B held opens
   * the order wheel (a tap still opens the quick-message menu), as does a controller's d-pad up held (a tap pings),
   * and the Orders button on a phone.
   */
  ordersOn = false;
  /** When B (orders on) or the d-pad's up went down (0: not held), and whether that press opened the order wheel. */
  msgKeyAt = 0;
  msgWheeled = false;
  padOrderAt = 0;
  /** How the order wheel last closed, until the session reads it (as wheelClosed is for weapons). */
  orderClosed = null;
  /** How the quick-chat wheel last closed, until the session reads it (as orderClosed). */
  chatClosed = null;
  /** The ping wheel (its key held, the controller's d-pad up held, touch's Ping button): closed with a pick (true), without (false), or still open / never (null). */
  pingClosed = null;
  /** The ping key went down at (performance.now(), 0: not held): a tap pings, a hold opens the ping wheel. */
  pingKeyAt = 0;
  /** The ping wheel may open (alive, on foot: the session sets it each frame). */
  pingOn = false;
  /** A controller wheel opened from another wheel (no button held for it): A picks, d-pad up lets go. */
  padLatched = false;
  /** Open a wheel from another one's slice (the ping wheel's Quick chat…): by the controller, it stays until A or d-pad up. */
  openWheelFrom(by, kind) {
    const how = by === "pad" ? "pad" : by === "key" ? "key" : "touch";
    if (!this.openWheel(how, kind)) return false;
    if (how === "pad") this.padLatched = true;
    return true;
  }
  /** Who opened the wheel that is open (key, controller, touch), or null. */
  get wheelOpener() {
    return this.wheelBy;
  }
  /**
   * Typing in the chat box (chatBox.ts): the keyboard is the box's, not the game's (keys held went up when it
   * opened). The mouse and a controller still play.
   */
  typing = false;
  /** A quick message or emote to send with the next input. */
  sayQueued = 0;
  /** Classes: how many classes there are (0: the match has none), and whether the class screen is open (L or ,): digits pick a class. */
  classCount = 0;
  classMenu = false;
  proneOn = false;
  /** Set by the session: right mouse fires the held weapon's second trigger instead of aiming (melee heavy swings). */
  altTrigger = false;
  /**
   * Set by the session while you hold a pair (dual wielding; with `altTrigger`): the aim button is the second gun's
   * trigger, a press and release of it between two ticks still fires, and on touch the Fire button pulls both.
   */
  pairTrigger = false;
  /**
   * Set by the session while the weapon in hand fires its second trigger first (AltFire.first: the Battle Axe's
   * blunderbuss): the fire and second-trigger buttons trade places, so the trigger fires the barrel and right mouse
   * (LT, middle mouse) swings the axe; holding the barrel's trigger stops a sprint as the trigger always does.
   */
  swapTriggers = false;
  /**
   * Set by the session: the weapon in hand has a scope or optic, so Shift (a controller's sprint) holds your breath
   * through it rather than sprinting, and doesn't let a toggled aim go (sprintPressed).
   */
  breathScope = false;
  /** The aim button went down since the last tick sampled (pairTrigger). */
  altTap = false;
  /** Weapon category requested with its key (1-based, in the wheel's order; 0 = none pending). */
  slotRequest = 0;
  /** The fire mode key was pressed (sim/fireModes.ts). */
  fireModeQueued = false;
  /** Mouse wheel steps since last read (+ = next weapon). */
  wheelSteps = 0;
  /** Fixed keys' jobs by code (F3, F5). */
  onToggle = /* @__PURE__ */ new Map();
  /** Press actions' jobs by action id (keyBindings.ts: lastWeapon, bigMap, thirdPerson, vehicleCamera, specCamera, joinGame, switchTeam). */
  onAction = /* @__PURE__ */ new Map();
  /**
   * Out of play (dead, or spectating by choice), set by the session: clicks, the arrow keys (following) and
   * a controller's shoulder buttons pick whom to watch instead of playing (takeSpectate). `spectatingFree`:
   * the free camera flies, so the arrow keys turn it as usual.
   */
  spectating = false;
  spectatingFree = false;
  specStep = 0;
  specToggle = false;
  /** A spectator control was used (a pick, the camera toggle, Y): the session sends it as activity. */
  specUsed = false;
  /** Gamepad state from the last frame: sticks, and which buttons were down (for presses). */
  pad = { move: { x: 0, y: 0 }, fire: false, zoom: false, sprint: false, jump: false, use: false, leanL: false, leanR: false, back: false, prev: [] };
  /**
   * The d-pad's left and right, each press told apart where it began: pressed while aiming it is a lean (held, until let
   * go or the aim ends; never a weapon switch); pressed otherwise it is a weapon switch, made when let go, unless the
   * aim began meanwhile. `at` is when it went down, 0 for not held.
   */
  dpad = { l: { at: 0, lean: false, aimed: false }, r: { at: 0, lean: false, aimed: false } };
  /** When B went down (0: not held), and whether the hold already made prone (a tap is the crouch). */
  padBAt = 0;
  padBProne = false;
  /** A controller has been used since the page loaded (its sticks and triggers count). */
  padActive = false;
  /** Weapon wheel: whether it's open, and where it points (x right, y down; length up to 1). */
  wheelOpen = false;
  /** Which wheel is open: the weapon wheel or (Fireteams) the order wheel. Only one at a time. */
  wheelKind = "weapon";
  wheelAim = { x: 0, y: 0 };
  /** Set by the session each frame: whether the wheel may open now (alive, on foot). */
  canOpenWheel = true;
  /** What opened the wheel (letting go of it picks), and when the wheel key / Y went down (0: not held). */
  wheelBy = null;
  wheelKeyAt = 0;
  /** The key that is holding the wheel open (or about to). */
  wheelCode = "";
  padWheelAt = 0;
  /** How the wheel last closed, until the session reads it: true picks the highlighted weapon, false cancels. */
  wheelClosed = null;
  /** The fire button that picked from the wheel is still down: no shot until it's let go. */
  fireLatch = false;
  /** Phones and tablets (touchControls.ts): play is on without pointer lock, and the on-screen controls feed this class. */
  touchEngaged = false;
  /** An overlay that takes the keys and the mouse (the ranges' weapon picker): out of play while it's up. */
  blocked = false;
  /** On a range: the controller's View button opens the weapon picker (onAction 'rangePicker') instead of holding up the scoreboard. */
  rangePicker = false;
  /** Called when touch play starts or stops (the session shows or hides the pause menu). */
  onEngage;
  touchMove = { x: 0, y: 0 };
  touchLook = { dx: 0, dy: 0 };
  abort = new AbortController();
  /** Take a bindings table (keyBindings.ts): read when the match starts and whenever Options changes it. */
  setBindings(b) {
    this.b = b;
    const by = /* @__PURE__ */ new Map();
    for (const [action, keys2] of Object.entries(b)) for (const k of keys2) if (k) by.set(k, [...by.get(k) ?? [], action]);
    this.byCode = by;
  }
  /** Whether an action is held now: one of its keys (or mouse buttons), or an on-screen control. */
  active(action) {
    if (this.virt.has(action)) return true;
    const k = this.b[action];
    return !!k && (!!k[0] && this.keys.has(k[0]) || !!k[1] && this.keys.has(k[1]));
  }
  /**
   * A key going down, from the keyboard, the mouse or an on-screen control: each code's actions (keyBindings.ts) do
   * their job here once, so touch plays through the same path.
   */
  keyDown(e) {
    const code = e.code;
    const acts = this.byCode.get(code) ?? [];
    if (!e.repeat) this.onToggle.get(code)?.();
    this.keys.add(code);
    const digit = /^Digit([1-9])$/.exec(code);
    if (digit && !e.repeat) {
      const n = Number(digit[1]);
      if (this.roulettePick && n <= this.roulettePick) return this.chooseRoulette(ROULETTE_SAY_PICK + n - 1);
      if (this.classMenu) {
        if (n <= this.classCount) this.chooseClass(n - 1);
        return;
      }
    }
    if (this.msgMenu && !e.repeat) {
      const q = QUICK_MESSAGE_KEYS.indexOf(code);
      if (q >= 0) {
        if (q < QUICK_MESSAGES.length) this.sayQueued = q + 1;
        this.msgMenu = false;
        return;
      }
    }
    const wheelHere = acts.includes("weaponWheel");
    if (wheelHere && !e.repeat) {
      this.wheelKeyAt = eventTime(e);
      this.wheelCode = code;
      if (!acts.some((a) => bindAction(a)?.tap)) this.openWheel("key");
    }
    if (this.wheelOpen && !e.repeat && code.startsWith("Mouse") && acts.includes("fire")) {
      this.closeWheel(true);
      this.fireLatch = true;
    }
    for (const a of acts) if (a !== "weaponWheel" && !(wheelHere && bindAction(a)?.tap)) this.press(a, e.repeat);
  }
  /** An action's key went down (`repeat`: the key's auto-repeat). */
  press(a, repeat) {
    const once = !repeat;
    const foot = !this.inVehicle;
    switch (a) {
      case "jump":
        if (!foot) return;
        this.jumpQueued = true;
        if (once) this.crouchOn = this.proneOn = false;
        return;
      case "vehicleUp":
        if (!foot) this.jumpQueued = true;
        return;
      case "sprint":
        if (once && foot) {
          this.crouchOn = this.proneOn = false;
          this.sprintPressed();
        }
        return;
      case "reload":
        if (once && this.rouletteReroll) this.chooseRoulette(ROULETTE_SAY_REROLL);
        else this.reloadQueued = true;
        return;
      case "aim":
        if (once) {
          this.aimLatch.press();
          this.altTap = true;
        }
        return;
      case "use":
        if (once) this.useQueued = true;
        return;
      case "dodge":
        if (once && foot) this.dodgeQueued = true;
        return;
      case "respawn":
        if (once) this.respawnQueued = true;
        return;
      // Crouch and prone are toggles; jumping or sprinting gets you up.
      case "crouch":
        if (once && foot) {
          this.crouchOn = !this.crouchOn;
          this.proneOn = false;
        }
        return;
      case "prone":
        if (once && foot) {
          this.proneOn = !this.proneOn;
          this.crouchOn = false;
        }
        return;
      // Hold to aim a throw (the arc shows), let go to throw.
      case "throw":
        if (once) this.throwAiming = true;
        return;
      // The quick-message menu (Fireteams: held, the order wheel instead: frame() opens it, keyUp tells a tap from a hold).
      case "quickMessage":
        if (!once) return;
        if (this.ordersOn) {
          this.msgKeyAt = performance.now();
          this.msgWheeled = false;
        } else this.msgMenu = !this.msgMenu;
        return;
      case "fireMode":
        if (once) this.fireModeQueued = true;
        return;
      case "dance":
        if (once) this.sayQueued = EMOTE_DANCE;
        return;
      // A tap pings what you aim at; held, the ping wheel opens (frame(); the callouts: session.ts updatePingWheel).
      case "ping":
        if (once) this.pingKeyAt = performance.now();
        return;
      case "classMenu":
        if (once && this.classCount) {
          this.classMenu = !this.classMenu;
          this.msgMenu = false;
        }
        return;
      case "nextWeapon":
      case "prevWeapon":
        if (once) this.wheelSteps += a === "nextWeapon" ? 1 : -1;
        return;
      // Following someone: the previous or next player (the camera follows them, so turning does nothing).
      case "specNext":
      case "specPrev":
        if (once && this.spectating && !this.spectatingFree) {
          this.specStep += a === "specNext" ? 1 : -1;
          this.specUsed = true;
        }
        return;
    }
    const n = CATEGORY_ACTIONS.indexOf(a);
    if (n >= 0) {
      if (once) this.slotRequest = n + 1;
      return;
    }
    if (once) this.onAction.get(a)?.();
  }
  keyUp(code, at = performance.now()) {
    this.keys.delete(code);
    for (const a of this.byCode.get(code) ?? []) this.release(a, code, at);
  }
  /** An action's key (`code`) let go (`at`: when, on performance.now()'s clock). */
  release(a, code, at = performance.now()) {
    if (a === "ping" && this.pingKeyAt && !this.active(a)) {
      this.pingKeyAt = 0;
      if (this.wheelOpen && this.wheelKind === "ping" && this.wheelBy === "key") this.closeWheel(true);
      else if (!this.wheelOpen) this.sayQueued = PING;
    } else if (a === "quickMessage" && this.msgKeyAt && !this.active(a)) {
      const wheeled = this.msgWheeled;
      this.msgKeyAt = 0;
      this.msgWheeled = false;
      if (this.wheelOpen && this.wheelKind === "order" && this.wheelBy === "key") this.closeWheel(true);
      else if (!wheeled) this.msgMenu = !this.msgMenu;
    } else if (a === "weaponWheel" && code === this.wheelCode) {
      const held = this.wheelKeyAt;
      this.wheelKeyAt = 0;
      this.wheelCode = "";
      const taps = (this.byCode.get(code) ?? []).filter((t) => bindAction(t)?.tap);
      if (this.wheelOpen && this.wheelBy === "key" && this.wheelKind === "weapon") {
        const quick = held > 0 && taps.length > 0 && at - held < WHEEL_HOLD_MS;
        this.closeWheel(!quick);
        if (quick) for (const t of taps) this.tap(t);
      } else if (held && !this.wheelOpen && at - held < TAP_MS) for (const t of taps) this.tap(t);
    } else if (a === "throw" && this.throwAiming && !this.active(a)) {
      this.throwAiming = false;
      this.throwQueued = true;
    }
  }
  /**
   * A weapon switch cancels a throw being aimed (G or the pad's LB held; owner, 2026-11-25): letting go then throws
   * nothing, the throwable stays carried. The throw only ever leaves on the release (BUTTON_THROW for one tick), and
   * its fuse starts as it leaves the hand, so nothing reaches the match: host and client agree, no ghost throw.
   * A throw already let go (queued for the next tick) still goes.
   */
  cancelThrow() {
    this.throwAiming = false;
  }
  /** A tap action on the wheel's key. */
  tap(a) {
    if (a === "scoreboard") this.scoreboardPinned = !this.scoreboardPinned;
    else this.onAction.get(a)?.();
  }
  /** Whether the scoreboard shows: pinned (a tap, touch's Scores), or its own key held (one it shares with the wheel only while the wheel can't open). */
  get scoreboardShown() {
    if (this.scoreboardPinned || this.pad.back) return true;
    if (!this.active("scoreboard")) return false;
    const wheel = this.b.weaponWheel ?? ["", ""];
    const shared = (this.b.scoreboard ?? ["", ""]).every((k) => !k || !this.keys.has(k) || wheel.includes(k));
    return !shared || !this.canOpenWheel;
  }
  /** Touch's Scores button: show or hide the board. */
  toggleScoreboard() {
    this.scoreboardPinned = !this.scoreboardPinned;
  }
  /** Touch: jump one tick from now, once the tick sampled next has stood you up. A tap on the pad's middle that a
   * slow page first took for a hold has already crouched you, and a jump pressed while crouched only stands you up
   * (movement.ts): the tap stood you up and never jumped.
   */
  jumpAfterStanding() {
    this.jumpNext = true;
  }
  /** An on-screen control pressing or letting go of an action (touchControls.ts): exactly what its key does. */
  virtualAction(action, down) {
    if (down) {
      const repeat = this.virt.has(action);
      this.virt.add(action);
      this.press(action, repeat);
    } else if (this.virt.delete(action)) this.release(action, "");
  }
  /** Touch: the movement pad (x right, y forward; each −1..1). */
  setTouchMove(x, y) {
    this.touchMove.x = x;
    this.touchMove.y = y;
  }
  /** Touch: a look drag of (dx, dy) pixels, turned into view with the next frame. */
  addTouchLook(dx, dy) {
    this.touchLook.dx += dx;
    this.touchLook.dy += dy;
  }
  /** Touch play on or off (Resume, the pause button): it stands in for pointer lock. */
  setTouchEngaged(on) {
    if (this.touchEngaged === on) return;
    this.touchEngaged = on;
    if (!on) {
      for (const k of [...this.keys]) this.keyUp(k);
      for (const a of [...this.virt]) this.virtualAction(a, false);
      this.setTouchMove(0, 0);
      this.touchLook.dx = this.touchLook.dy = 0;
      this.closeWheel(false);
    }
    this.onEngage?.();
  }
  /** Open the weapon wheel, or (`kind` 'order') the order wheel, when the session allows it now. True if it opened. */
  openWheel(by, kind = "weapon") {
    if (this.wheelOpen || !(kind === "order" ? this.ordersOn : kind === "chat" ? this.chatOn : kind === "ping" ? this.pingOn : this.canOpenWheel)) return false;
    this.wheelOpen = true;
    this.wheelKind = kind;
    this.wheelBy = by;
    this.wheelAim.x = this.wheelAim.y = 0;
    if (kind === "order" || kind === "chat" || kind === "ping") {
      if (kind === "order") this.orderClosed = null;
      else if (kind === "ping") this.pingClosed = null;
      else this.chatClosed = null;
      this.msgMenu = false;
    } else this.wheelClosed = null;
    return true;
  }
  /** Close the wheel: `pick` takes what it points at (the weapon, or the order); otherwise nothing changes. */
  closeWheel(pick) {
    if (!this.wheelOpen) return;
    this.wheelOpen = false;
    this.wheelBy = null;
    if (this.wheelKind === "order") this.orderClosed = pick;
    else if (this.wheelKind === "chat") this.chatClosed = pick;
    else if (this.wheelKind === "ping") this.pingClosed = pick;
    else this.wheelClosed = pick;
    this.wheelKind = "weapon";
  }
  /** How the order wheel closed since last asked: true (give the order it points at), false (cancelled) or null. */
  takeOrderClose() {
    const c = this.orderClosed;
    this.orderClosed = null;
    return c;
  }
  /** How the quick-chat wheel closed since last asked: true (send the line it points at), false (cancelled) or null. */
  /** The ping wheel's close since the last call (true: with a pick), or null. */
  takePingClose() {
    const c = this.pingClosed;
    this.pingClosed = null;
    return c;
  }
  takeChatClose() {
    const c = this.chatClosed;
    this.chatClosed = null;
    return c;
  }
  /** Quick chat may open now (set by the session each frame: quick messages on, in play or watching). */
  chatOn = false;
  /** The chat box opened (on) or closed: the keys held go up, so nothing keeps moving while you type. */
  setTyping(on) {
    if (this.typing === on) return;
    this.typing = on;
    if (on) {
      for (const k of [...this.keys]) if (!k.startsWith("Mouse")) this.keyUp(k);
      this.msgMenu = false;
    }
  }
  /** Send `say` (an order: fireteams.ts orderSay) with the next input. */
  queueSay(say) {
    this.sayQueued = say;
  }
  /** How the wheel closed since last asked: true (pick), false (cancelled) or null (it didn't). */
  takeWheelClose() {
    const c = this.wheelClosed;
    this.wheelClosed = null;
    return c;
  }
  /** Point the wheel (x right, y down), kept within the unit circle. */
  aimWheel(x, y) {
    const len = Math.hypot(x, y);
    const k = len > 1 ? 1 / len : 1;
    this.wheelAim.x = x * k;
    this.wheelAim.y = y * k;
  }
  dispose() {
    this.abort.abort();
  }
  /** In play: the mouse is captured, or (phones and tablets) touch play is on. */
  get locked() {
    return !this.blocked && (document.pointerLockElement === this.canvas || this.touchEngaged);
  }
  get zooming() {
    if (this.pairTrigger) return false;
    return this.locked && !this.wheelOpen && this.aiming() || !!window.__autoInput?.zoom;
  }
  /**
   * Whether you aim down the sights now: the aim action (right mouse by default, a controller's LT) held, or with Aim
   * set to Toggle, pressed once to aim and again to stop (touch's Aim button too: it holds the action while pressed). A melee
   * weapon's heavy swing (`altTrigger`) is always held.
   */
  aiming() {
    const down = this.active("aim") || this.pad.zoom;
    const mode = this.altTrigger ? "hold" : combatPrefs().aim;
    return this.aimShown = this.aimLatch.update(down, mode);
  }
  /** Whether you aimed at the last read (touch's Aim button lights with it). */
  aimShown = false;
  /**
   * Sprint pressed (Shift, a controller's L3, touch's Sprint): a toggled aim lets go so you break into a sprint, as in
   * most shooters (held aim still wins while the button is down). Not with a scope or optic in hand, where Shift holds
   * your breath, nor for a melee weapon's heavy swing (always held). A reload keeps a toggled aim: the sights come back
   * up when it ends.
   */
  sprintPressed() {
    if (!this.breathScope && !this.altTrigger) this.aimLatch.cancel();
  }
  /** Let a toggled aim go: a weapon change, death, a vehicle (the session calls it). */
  cancelAim() {
    this.aimLatch.cancel();
  }
  /** The sprint key (Shift by default), or a controller's sprint button: through a scope it holds your breath (it sprints otherwise). */
  get holdingBreath() {
    return this.active("sprint") || this.pad.sprint;
  }
  /**
   * Once per rendered frame: arrow keys and a controller's right stick turn the
   * view; the controller's buttons are read here too (Gamepad API is polled).
   */
  frame(dt) {
    const move = this.look.take();
    const touch = { dx: this.touchLook.dx, dy: this.touchLook.dy };
    this.touchLook.dx = this.touchLook.dy = 0;
    if (!this.locked) {
      this.closeWheel(false);
      this.aimLatch.cancel();
      return;
    }
    if (this.wheelKeyAt && !this.wheelOpen && performance.now() - this.wheelKeyAt >= WHEEL_HOLD_MS) this.openWheel("key");
    if (this.msgKeyAt && !this.msgWheeled && !this.wheelOpen && performance.now() - this.msgKeyAt >= WHEEL_HOLD_MS && this.openWheel("key", "order")) this.msgWheeled = true;
    if (this.pingKeyAt && !this.wheelOpen && performance.now() - this.pingKeyAt >= WHEEL_HOLD_MS && !this.openWheel("key", "ping")) this.pingKeyAt = 0;
    if (!this.active("fire") && !this.pad.fire) this.fireLatch = false;
    const scale2 = this.sensitivityScale * this.mouse.sensitivity;
    const invert = this.mouse.invertY ? -1 : 1;
    if (this.wheelOpen) {
      this.aimWheel(this.wheelAim.x + move.dx / 120, this.wheelAim.y + move.dy / 120);
      this.pollPad(dt, scale2, invert);
      return;
    }
    this.yaw += move.dx * MOUSE_SENSITIVITY * scale2;
    this.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, this.pitch - move.dy * MOUSE_SENSITIVITY * scale2 * invert));
    this.yaw += touch.dx * TOUCH_LOOK * scale2;
    this.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, this.pitch - touch.dy * TOUCH_LOOK * scale2 * invert));
    const key = (pos, neg) => (this.active(pos) ? 1 : 0) - (this.active(neg) ? 1 : 0);
    if (!this.spectating || this.spectatingFree) {
      this.yaw += key("lookRight", "lookLeft") * KEY_TURN * scale2 * dt;
      this.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, this.pitch + key("lookUp", "lookDown") * KEY_TURN * 0.7 * scale2 * invert * dt));
    }
    this.pollPad(dt, scale2, invert);
  }
  /** Told once per pad (by id) that its layout isn't standard, so the game ignores it. Set by the session (a HUD message). */
  onNotice = null;
  noticed = /* @__PURE__ */ new Set();
  /** A connected pad without the standard layout, and no standard one: say so once per pad (calm, a message, no flash). */
  checkPadMapping() {
    const pads = [...navigator.getGamepads?.() ?? []].filter((g) => !!g?.connected);
    if (pads.some((g) => g.mapping === "standard")) return;
    for (const g of pads) {
      if (this.noticed.has(g.id)) continue;
      this.noticed.add(g.id);
      this.onNotice?.("Controller found, but this browser doesn't report a standard layout for it. Try Chrome or Edge, or an Xbox or PlayStation controller.");
    }
  }
  pollPad(dt, scale2, invert) {
    this.checkPadMapping();
    const pad = [...navigator.getGamepads?.() ?? []].find((g) => g?.connected && g.mapping === "standard");
    const p = this.pad;
    if (!pad) {
      p.move = { x: 0, y: 0 };
      p.fire = p.zoom = p.sprint = p.jump = p.use = p.leanL = p.leanR = p.back = false;
      this.dpad.l.at = this.dpad.r.at = this.padBAt = 0;
      return;
    }
    const down = pad.buttons.map((b) => b.pressed || b.value > 0.4);
    const pressed = (i) => !!down[i] && !p.prev[i];
    const dz = this.mouse.padDeadzone;
    const [lx = 0, ly = 0, rx = 0, ry = 0] = pad.axes.map((v) => deadzone(v, dz));
    scale2 = this.padSensitivityScale * this.mouse.padLook;
    if (down.some(Boolean) || lx || ly || rx || ry) this.padActive = true;
    p.move = { x: lx, y: -ly };
    if (this.wheelOpen) {
      if (Math.hypot(rx, ry) > 0.35) this.aimWheel(rx * 1.5, ry * 1.5);
    } else {
      this.yaw += rx * Math.abs(rx) * STICK_TURN * scale2 * dt;
      this.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, this.pitch - ry * Math.abs(ry) * STICK_TURN * 0.7 * scale2 * invert * dt));
    }
    p.fire = !!down[PAD.rt];
    p.zoom = !!down[PAD.lt];
    p.back = !this.rangePicker && !!down[PAD.back];
    if (this.rangePicker && pressed(PAD.back)) this.onAction.get("rangePicker")?.();
    if (pressed(PAD.start)) document.exitPointerLock?.();
    if (pressed(PAD.lt) && !this.spectating) this.aimLatch.press();
    p.jump = !!down[PAD.a];
    p.use = !!down[PAD.rb];
    if (this.spectating) {
      if (pressed(PAD.rb)) this.specStep++;
      if (pressed(PAD.lb)) this.specStep--;
      if (pressed(PAD.y)) this.specToggle = true;
      if (down.some(Boolean) || lx || ly || rx || ry) this.specUsed = true;
      p.leanL = p.leanR = false;
      this.dpad.l.at = this.dpad.r.at = this.padBAt = 0;
      p.prev = down;
      return;
    }
    if (pressed(PAD.l3)) {
      p.sprint = !p.sprint;
      if (p.sprint) this.sprintPressed();
    }
    if (!lx && !ly) p.sprint = false;
    if (pressed(PAD.a)) {
      this.jumpQueued = true;
      this.crouchOn = this.proneOn = false;
    }
    if (pressed(PAD.x)) this.reloadQueued = true;
    if (pressed(PAD.rb)) this.useQueued = true;
    const aimingForB = this.altTrigger || combatPrefs().aim === "hold" ? p.zoom || this.active("aim") : this.aimShown;
    if (!this.inVehicle && pressed(PAD.b) && aimingForB) {
      this.dodgeQueued = true;
      this.padBAt = 0;
    } else if (this.inVehicle) {
      if (pressed(PAD.b)) this.crouchOn = !this.crouchOn;
      this.padBAt = 0;
    } else {
      const now = performance.now();
      if (pressed(PAD.b)) {
        this.padBAt = now;
        this.padBProne = false;
      }
      if (down[PAD.b] && this.padBAt && !this.padBProne && now - this.padBAt >= PAD_PRONE_MS) {
        this.padBProne = true;
        this.proneOn = !this.proneOn;
        this.crouchOn = false;
      }
      if (!down[PAD.b] && p.prev[PAD.b] && this.padBAt) {
        if (!this.padBProne) {
          this.crouchOn = !this.crouchOn;
          this.proneOn = false;
        }
        this.padBAt = 0;
      }
    }
    if (pressed(PAD.y)) this.padWheelAt = performance.now();
    if (down[PAD.y] && this.padWheelAt && !this.wheelOpen && performance.now() - this.padWheelAt >= WHEEL_HOLD_MS) this.openWheel("pad");
    if (!down[PAD.y] && p.prev[PAD.y]) {
      if (this.wheelOpen && this.wheelBy === "pad" && this.wheelKind === "weapon") this.closeWheel(true);
      else if (this.padWheelAt && performance.now() - this.padWheelAt < WHEEL_HOLD_MS) this.wheelSteps += 1;
      this.padWheelAt = 0;
    }
    const aimingNow = aimingForB;
    const dpadSide = (d, i) => {
      let switched = false;
      if (pressed(i)) {
        d.at = performance.now();
        d.lean = d.aimed = aimingNow;
      }
      if (d.at) {
        if (aimingNow) d.aimed = true;
        if (!down[i]) {
          switched = !d.aimed;
          d.at = 0;
          d.lean = false;
        }
      }
      return { lean: !!d.at && d.lean && aimingNow, switched };
    };
    const r = dpadSide(this.dpad.r, PAD.right);
    const l = dpadSide(this.dpad.l, PAD.left);
    p.leanR = r.lean;
    p.leanL = l.lean;
    if (r.switched) this.wheelSteps += 1;
    if (l.switched) this.wheelSteps -= 1;
    if (this.padLatched && this.wheelOpen && this.wheelBy === "pad") {
      if (pressed(PAD.a)) this.closeWheel(true);
      else if (pressed(PAD.up)) this.closeWheel(false);
      p.prev = down;
      return;
    }
    if (!this.wheelOpen) this.padLatched = false;
    const upWheel = this.ordersOn ? "order" : this.pingOn ? "ping" : "chat";
    if (pressed(PAD.up)) {
      if (this.ordersOn || this.chatOn || this.pingOn) this.padOrderAt = performance.now();
      else this.sayQueued = PING;
    }
    if (down[PAD.up] && this.padOrderAt && !this.wheelOpen && performance.now() - this.padOrderAt >= WHEEL_HOLD_MS && !this.openWheel("pad", upWheel)) this.padOrderAt = 0;
    if (!down[PAD.up] && p.prev[PAD.up]) {
      if (this.wheelOpen && this.wheelBy === "pad" && (this.wheelKind === "order" || this.wheelKind === "chat" || this.wheelKind === "ping")) this.closeWheel(true);
      else if (this.padOrderAt && performance.now() - this.padOrderAt < WHEEL_HOLD_MS) this.sayQueued = PING;
      this.padOrderAt = 0;
    }
    if (pressed(PAD.down)) this.respawnQueued = true;
    if (pressed(PAD.lb)) this.throwAiming = true;
    if (!down[PAD.lb] && p.prev[PAD.lb] && this.throwAiming) {
      this.throwAiming = false;
      this.throwQueued = true;
    }
    if (pressed(PAD.r3)) {
      this.onAction.get("thirdPerson")?.();
      this.onAction.get("vehicleCamera")?.();
    }
    p.prev = down;
  }
  /** Consume the spectator picks since last asked: `step` (+ next, - previous), the camera toggle (Space, Y), and whether any control was used. */
  takeSpectate() {
    const out = { step: this.specStep, toggle: this.specToggle, used: this.specUsed };
    this.specStep = 0;
    this.specToggle = false;
    this.specUsed = false;
    return out;
  }
  /** The camera key (Space by default; Y on a controller) while watching: switch between following and the free camera. */
  toggleSpectateCamera() {
    this.specToggle = true;
    this.specUsed = true;
  }
  /** The free camera's climb: its up key (E; or the right trigger), its down key (Q or Ctrl; or the left trigger). Free camera only. */
  spectateVertical() {
    const auto = window.__autoInput;
    if (auto?.up) return auto.up;
    return (this.active("freeUp") || this.pad.fire ? 1 : 0) - (this.active("freeDown") || this.pad.zoom ? 1 : 0);
  }
  /** The free camera's faster key (Shift) held. */
  get freeFast() {
    return this.active("freeFast");
  }
  /** Consume a pending fire mode switch (its key: U). */
  takeFireModeSwitch() {
    const s = this.fireModeQueued;
    this.fireModeQueued = false;
    return s;
  }
  /** Consume a pending weapon category request (its key's number, 1-based; Fort Wars' builder: the piece). */
  takeSlotRequest() {
    const s = this.slotRequest;
    this.slotRequest = 0;
    return s;
  }
  /** Scroll so far towards the next step (pixels), when the last step was, and the last scroll event. */
  scrollAcc = 0;
  scrollStepAt = 0;
  scrollAt = 0;
  /**
   * One weapon step per notch of a mouse wheel, and per ~60 px of a trackpad or smooth-scrolling mouse (which send
   * dozens of small events per flick: one step each skipped through several weapons at once), at most one step per
   * 90 ms, so a flick's momentum doesn't keep cycling.
   */
  scroll(e) {
    const now = e.timeStamp;
    const px = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
    if (now - this.scrollAt > 250 || Math.sign(px) !== Math.sign(this.scrollAcc)) this.scrollAcc = 0;
    this.scrollAt = now;
    this.scrollAcc += px;
    if (Math.abs(this.scrollAcc) < 50 || now - this.scrollStepAt < 90) return;
    const code = this.scrollAcc > 0 ? "WheelDown" : "WheelUp";
    for (const a of this.byCode.get(code) ?? []) this.press(a, false);
    this.scrollAcc = 0;
    this.scrollStepAt = now;
  }
  /** Consume accumulated wheel steps. */
  takeWheel() {
    const w = this.wheelSteps;
    this.wheelSteps = 0;
    return w;
  }
  /** Sample movement axes and buttons for one simulation tick. */
  /** Classes: pick class `index` (CLASS_IDS order), sent with the next input; closes the class screen. */
  chooseClass(index) {
    this.sayQueued = CLASS_SAY_BASE + index;
    this.classMenu = false;
  }
  /** Roulette's death screen (rouletteHud.ts): cards of a streak pick on offer (1-3 choose), and a reroll token to spend (R). */
  roulettePick = 0;
  rouletteReroll = false;
  /** Roulette: pick a card or spend a reroll token (ROULETTE_SAY_*), sent with the next input (the pointer may be free: a click on a card). */
  chooseRoulette(say) {
    this.sayQueued = say;
  }
  sample() {
    const auto = window.__autoInput;
    if (auto) {
      const once = auto.once ?? 0;
      auto.once = 0;
      return { forward: auto.forward ?? 0, right: auto.right ?? 0, buttons: (auto.buttons ?? 0) | once };
    }
    if (!this.locked) {
      if (this.sayQueued >= ROULETTE_SAY_PICK || this.sayQueued >= CLASS_SAY_BASE) {
        const say2 = this.sayQueued;
        this.sayQueued = 0;
        return { forward: 0, right: 0, buttons: 0, say: say2 };
      }
      return { forward: 0, right: 0, buttons: 0 };
    }
    const axis = (pos, neg) => (this.active(pos) ? 1 : 0) - (this.active(neg) ? 1 : 0);
    let buttons = 0;
    if (this.jumpQueued || this.active(this.inVehicle ? "vehicleUp" : "jump") || this.pad.jump) buttons |= BUTTON_JUMP;
    if (this.active("fire") || this.pad.fire) buttons |= BUTTON_FIRE;
    if (this.reloadQueued) buttons |= BUTTON_RELOAD;
    const aim = this.aiming();
    if (aim) buttons |= this.altTrigger ? BUTTON_ALT : BUTTON_ZOOM;
    if (this.pairTrigger && (this.altTap || this.touchEngaged && this.virt.has("fire"))) buttons |= BUTTON_ALT;
    this.altTap = false;
    if (this.active("altFire")) buttons |= BUTTON_ALT;
    if (this.throwQueued) buttons |= BUTTON_THROW;
    if (this.active("melee")) buttons |= BUTTON_MELEE;
    if (this.wheelOpen) buttons &= -2155;
    if (this.fireLatch) buttons &= ~BUTTON_FIRE;
    if (this.swapTriggers) buttons = swapFireButtons(buttons);
    if ((this.active("sprint") || this.pad.sprint) && !aim && !(this.swapTriggers && buttons & BUTTON_ALT)) buttons |= BUTTON_SPRINT;
    if (this.inVehicle ? this.crouchOn || this.active("vehicleDown") : this.crouchOn) buttons |= BUTTON_CROUCH;
    if (this.proneOn) buttons |= BUTTON_PRONE;
    if (this.useQueued) buttons |= BUTTON_USE;
    if (this.dodgeQueued) buttons |= BUTTON_DODGE;
    if (this.active("use") || this.pad.use) buttons |= BUTTON_USE_HOLD;
    if (this.active("leanLeft") || this.pad.leanL) buttons |= BUTTON_LEAN_LEFT;
    if (this.active("leanRight") || this.pad.leanR) buttons |= BUTTON_LEAN_RIGHT;
    if (this.respawnQueued) buttons |= BUTTON_RESPAWN;
    this.respawnQueued = false;
    this.jumpQueued = this.jumpNext;
    this.jumpNext = false;
    this.reloadQueued = false;
    this.useQueued = false;
    this.dodgeQueued = false;
    this.throwQueued = false;
    const say = this.sayQueued;
    this.sayQueued = 0;
    const clamp2 = (v) => Math.max(-1, Math.min(1, v));
    return { forward: clamp2(axis("forward", "back") + this.pad.move.y + this.touchMove.y), right: clamp2(axis("right", "left") + this.pad.move.x + this.touchMove.x), buttons, ...say ? { say } : {} };
  }
}
function swapFireButtons(buttons) {
  const fire = buttons & BUTTON_FIRE;
  const alt = buttons & BUTTON_ALT;
  return buttons & -35 | (fire ? BUTTON_ALT : 0) | (alt ? BUTTON_FIRE : 0);
}
const CONTEXT_LINGER_MS = 600;
const TOUCH_NOTE_KEY = "tiletrigger.touchNote";
const TOUCH_NOTE_MS = 7e3;
const PAD_CENTRE = 0.32;
const LONG_PRESS_MS = 380;
const PAD_SLIDE = 0.5;
const SPRINT_PAST = 1.2;
const DEADZONE = 0.12;
class TouchControls {
  constructor(input, parent, hooks) {
    this.input = input;
    this.hooks = hooks;
    const signal = this.abort.signal;
    this.el = document.createElement("div");
    this.el.id = "touch-ui";
    this.el.hidden = true;
    const look = div("tc-look");
    const pad = div("tc-pad");
    for (const d of ["up", "right", "down", "left"]) pad.append(div(`tc-arm ${d}`));
    const knob = div("tc-knob");
    const jump = div("tc-jump");
    jump.innerHTML = "<span>Jump</span><small>hold: crouch</small>";
    pad.append(knob, jump);
    const btn = (cls, label, title) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `tc-btn ${cls}`;
      b.textContent = label;
      b.setAttribute("aria-label", title);
      return b;
    };
    const fire = btn("tc-fire", "Fire", "Fire (drag to aim)");
    this.aimBtn = btn("tc-aim", "Aim", "Aim down the sights");
    const melee = btn("tc-melee", "Melee", "Quick melee");
    const dodge = btn("tc-dodge", "Dodge", "Dodge: a quick step; crouched or sprinting, a combat roll");
    const reload = btn("tc-reload", "Reload", "Reload");
    this.reloadBtn = reload;
    const use = btn("tc-use", "Use", "Use: vehicles, doors, pickups");
    const thrw = btn("tc-throw", "Throw", "Hold to aim a throw, let go to throw");
    this.context = [
      { key: "use", btn: use, at: -1e9 },
      { key: "reload", btn: reload, at: -1e9 },
      { key: "throw", btn: thrw, at: -1e9 }
    ];
    for (const c of this.context) c.btn.classList.add("tc-idle");
    this.wheelBtn = btn("tc-wheel", "Weapons", "Weapon wheel");
    this.ordersBtn = btn("tc-orders", "Orders", "Squad orders (the order wheel)");
    this.ordersBtn.hidden = true;
    const pause = btn("tc-pause", "II", "Pause");
    this.chatBtn = btn("tc-chat", "Chat", "Quick chat: a message for your team, or type a line");
    this.chatBtn.hidden = true;
    this.pingBtn = btn("tc-ping", "Ping", "Ping: mark an enemy, a place or an item for your team");
    this.pingBtn.hidden = true;
    this.scoresBtn = btn("tc-scores", "", "Scores: tap to show or hide the scoreboard");
    const cluster = div("tc-cluster");
    cluster.append(fire, this.aimBtn, melee, dodge, reload, use, thrw, this.wheelBtn, this.ordersBtn);
    this.el.append(look, pad, cluster, pause, this.chatBtn, this.pingBtn, this.scoresBtn);
    this.watchBar = div("tc-watch");
    this.watchBar.hidden = true;
    const watchBtn = (label, title, action) => {
      const b = btn("tc-wbtn", label, title);
      b.addEventListener(
        "pointerdown",
        (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.input.virtualAction(action, true);
          this.input.virtualAction(action, false);
        },
        { signal }
      );
      return b;
    };
    this.joinBtn = watchBtn("Join", "Join the game", "joinGame");
    this.watchBar.append(watchBtn("◀", "Previous player", "specPrev"), watchBtn("Camera", "Follow players or fly the free camera", "specCamera"), watchBtn("▶", "Next player", "specNext"), this.joinBtn);
    this.el.append(this.watchBar);
    this.rotate = div("");
    this.rotate.id = "touch-rotate";
    this.rotate.innerHTML = "<div><b>Turn your phone sideways</b><small>Tile Trigger plays in landscape</small></div>";
    parent.append(this.el, this.rotate);
    const opts = { signal };
    const stop = (e) => {
      e.preventDefault();
      e.stopPropagation();
    };
    const track = (target, h) => {
      const fingers = /* @__PURE__ */ new Set();
      target.addEventListener(
        "pointerdown",
        (e) => {
          stop(e);
          try {
            target.setPointerCapture(e.pointerId);
          } catch {
          }
          fingers.add(e.pointerId);
          h.down(e);
        },
        opts
      );
      target.addEventListener(
        "pointermove",
        (e) => {
          if (fingers.has(e.pointerId)) h.move?.(e);
        },
        opts
      );
      const end = (e) => {
        if (!fingers.delete(e.pointerId)) return;
        h.up(e);
      };
      target.addEventListener("pointerup", end, opts);
      target.addEventListener("pointercancel", end, opts);
      target.addEventListener("lostpointercapture", end, opts);
    };
    const dragLook = () => {
      const last = /* @__PURE__ */ new Map();
      return {
        start: (e) => last.set(e.pointerId, { x: e.clientX, y: e.clientY }),
        move: (e) => {
          const l = last.get(e.pointerId);
          if (!l) return;
          this.input.addTouchLook(e.clientX - l.x, e.clientY - l.y);
          last.set(e.pointerId, { x: e.clientX, y: e.clientY });
        },
        end: (e) => last.delete(e.pointerId)
      };
    };
    const lookDrag = dragLook();
    track(look, { down: lookDrag.start, move: lookDrag.move, up: lookDrag.end });
    const fireDrag = dragLook();
    track(fire, {
      down: (e) => {
        fireDrag.start(e);
        fire.classList.add("on");
        this.input.virtualAction("fire", true);
      },
      move: fireDrag.move,
      up: (e) => {
        fireDrag.end(e);
        fire.classList.remove("on");
        this.input.virtualAction("fire", false);
      }
    });
    const holdKey = (b, action) => track(b, {
      down: () => {
        b.classList.add("on");
        this.input.virtualAction(action, true);
      },
      up: () => {
        b.classList.remove("on");
        this.input.virtualAction(action, false);
      }
    });
    holdKey(melee, "melee");
    holdKey(dodge, "dodge");
    holdKey(reload, "reload");
    holdKey(use, "use");
    holdKey(thrw, "throw");
    track(this.aimBtn, {
      down: () => this.input.virtualAction("aim", true),
      up: () => this.input.virtualAction("aim", false)
    });
    track(this.wheelBtn, {
      down: () => {
        if (this.input.wheelOpen) this.input.closeWheel(false);
        else this.input.openWheel("touch");
      },
      up: () => void 0
    });
    track(this.ordersBtn, {
      down: () => {
        if (this.input.wheelOpen) this.input.closeWheel(false);
        else this.input.openWheel("touch", "order");
      },
      up: () => void 0
    });
    track(this.chatBtn, {
      down: () => {
        if (this.input.wheelOpen) this.input.closeWheel(false);
        else this.input.openWheel("touch", "chat");
      },
      up: () => void 0
    });
    track(this.pingBtn, {
      down: () => {
        if (this.input.wheelOpen) this.input.closeWheel(false);
        else this.input.openWheel("touch", "ping");
      },
      up: () => void 0
    });
    track(pause, { down: () => this.hooks.pause(), up: () => void 0 });
    track(this.scoresBtn, { down: () => this.input.toggleScoreboard(), up: () => void 0 });
    let centre2 = null;
    let sprinting = false;
    const vec = (e) => {
      const r = pad.getBoundingClientRect();
      const half2 = r.width / 2;
      return { x: (e.clientX - r.left - half2) / half2, y: (e.clientY - r.top - half2) / half2 };
    };
    const setMove = (x, y) => {
      const len = Math.hypot(x, y);
      const k = len > 1 ? 1 / len : 1;
      const mx = Math.abs(x * k) < DEADZONE ? 0 : x * k;
      const my = Math.abs(y * k) < DEADZONE ? 0 : y * k;
      this.input.setTouchMove(mx, -my);
      knob.style.transform = `translate(${mx * 100}%, ${my * 100}%)`;
      const sprint = len > SPRINT_PAST && -y / len > 0.75;
      if (sprint !== sprinting) {
        sprinting = sprint;
        this.input.virtualAction("sprint", sprint);
        pad.classList.toggle("sprint", sprint);
      }
    };
    const endCentre = () => {
      if (!centre2) return;
      clearTimeout(centre2.timer);
      jump.classList.remove("on");
      centre2 = null;
    };
    track(pad, {
      down: (e) => {
        const v = vec(e);
        if (Math.hypot(v.x, v.y) < PAD_CENTRE) {
          jump.classList.add("on");
          const c = {
            id: e.pointerId,
            at: e.timeStamp,
            long: false,
            timer: window.setTimeout(() => {
              requestAnimationFrame(() => {
                if (centre2 !== c) return;
                c.long = true;
                this.input.virtualAction("crouch", true);
                this.input.virtualAction("crouch", false);
                navigator.vibrate?.(15);
              });
            }, LONG_PRESS_MS)
          };
          centre2 = c;
        } else setMove(v.x, v.y);
      },
      move: (e) => {
        const v = vec(e);
        if (centre2?.id === e.pointerId) {
          if (Math.hypot(v.x, v.y) < PAD_SLIDE) return;
          endCentre();
        }
        setMove(v.x, v.y);
      },
      up: (e) => {
        if (centre2?.id === e.pointerId) {
          const tap = e.timeStamp - centre2.at < LONG_PRESS_MS;
          if (tap && centre2.long) {
            this.input.virtualAction("crouch", true);
            this.input.virtualAction("crouch", false);
          }
          if (tap && centre2.long && !this.input.crouchOn && !this.input.spectating) {
            this.input.jumpAfterStanding();
          } else if (tap) {
            const act = this.input.spectating ? "specCamera" : "jump";
            this.input.virtualAction(act, true);
            this.input.virtualAction(act, false);
          }
          endCentre();
        }
        setMove(0, 0);
      }
    });
    this.el.addEventListener("contextmenu", (e) => e.preventDefault(), opts);
    const layout = () => applyTouchLayout(document.documentElement, touchLayout(), window.innerHeight);
    layout();
    window.addEventListener(TOUCH_LAYOUT_EVENT, layout, opts);
    window.addEventListener("resize", layout, opts);
  }
  input;
  hooks;
  el;
  rotate;
  abort = new AbortController();
  aimBtn;
  wheelBtn;
  /** Fireteams: the order wheel's button (shown while you lead a squad). */
  ordersBtn;
  /** Quick chat (the chat wheel; its last slice types a line when the host relays chat). */
  chatBtn;
  /** Ping (the ping wheel: mark an enemy, a place or an item for your team), when you have a team to tell. */
  pingBtn;
  /** Whether the Ping button shows (the session: a team or co-op match). */
  pingShown = false;
  watchBar;
  /** The scorebar's tap target (proposal 6 in docs/MOBILE_AUDIT.md). */
  scoresBtn;
  joinBtn;
  /** The context buttons, and when each was last wanted (performance.now()). */
  context;
  reloadBtn;
  note = null;
  noted = false;
  /** Shown while you play; hidden in the pause menu. Keeps the Aim and Weapons buttons' state in step. */
  setActive(on) {
    if (this.el.hidden === !on) return;
    this.el.hidden = !on;
    if (on) this.showNote();
    if (!on && this.input.scoreboardPinned) this.input.toggleScoreboard();
  }
  /** Out of play: the watching buttons (Join for spectators by choice); null hides them. */
  setWatching(w) {
    if (this.watchBar.hidden !== !w) this.watchBar.hidden = !w;
    if (w && this.joinBtn.hidden === w.join) this.joinBtn.hidden = !w.join;
  }
  /**
   * The first match on a phone: one line pointing to the button settings, for a few seconds (never again after).
   * Only where the match shows first-time tips (not in browser tests unless they ask).
   */
  showNote() {
    if (this.noted || !this.hooks.tips) return;
    this.noted = true;
    try {
      if (localStorage.getItem(TOUCH_NOTE_KEY)) return;
      localStorage.setItem(TOUCH_NOTE_KEY, "1");
    } catch {
      return;
    }
    const note = div("tc-note");
    note.setAttribute("role", "status");
    note.textContent = "Buttons too big or small? Options → Controls → Touch";
    this.el.append(note);
    this.note = note;
    window.setTimeout(() => note.classList.add("gone"), TOUCH_NOTE_MS);
    window.setTimeout(() => (note.remove(), this.note === note && (this.note = null)), TOUCH_NOTE_MS + 600);
  }
  /**
   * Once a frame: the toggle buttons show their state, and the context buttons (Use, Reload, Throw) show when they can
   * act. A button held down stays until let go; one wanted a moment ago stays a little longer (no flicker at a
   * door's edge); they fade (CSS), never flash.
   */
  update(ctx) {
    if (ctx) {
      const now = performance.now();
      const label = ctx.plant ? "Plant" : "Reload";
      if (this.reloadBtn.textContent !== label) {
        this.reloadBtn.textContent = label;
        this.reloadBtn.setAttribute("aria-label", ctx.plant ? "Plant the shield as cover" : "Reload");
      }
      for (const c of this.context) {
        if (ctx[c.key]) c.at = now;
        const idle = now - c.at > CONTEXT_LINGER_MS && !c.btn.classList.contains("on");
        if (c.btn.classList.contains("tc-idle") !== idle) c.btn.classList.toggle("tc-idle", idle);
      }
    }
    this.aimBtn.classList.toggle("on", this.input.aimShown && this.input.locked);
    this.scoresBtn.classList.toggle("on", this.input.scoreboardPinned);
    this.wheelBtn.classList.toggle("on", this.input.wheelOpen && this.input.wheelKind === "weapon");
    if (this.ordersBtn.hidden === this.input.ordersOn) this.ordersBtn.hidden = !this.input.ordersOn;
    this.ordersBtn.classList.toggle("on", this.input.wheelOpen && this.input.wheelKind === "order");
    if (this.chatBtn.hidden === this.input.chatOn) this.chatBtn.hidden = !this.input.chatOn;
    this.chatBtn.classList.toggle("on", this.input.wheelOpen && this.input.wheelKind === "chat");
    const ping = this.pingShown && this.input.pingOn;
    if (this.pingBtn.hidden === ping) this.pingBtn.hidden = !ping;
    this.pingBtn.classList.toggle("on", this.input.wheelOpen && this.input.wheelKind === "ping");
  }
  dispose() {
    this.abort.abort();
    this.el.remove();
    this.rotate.remove();
  }
}
function div(cls) {
  const d = document.createElement("div");
  if (cls) d.className = cls;
  return d;
}
function entryCategory(e) {
  const def = e.weaponId ? weaponByCode(e.code) : void 0;
  return def ? wheelCategoryOf(def) : null;
}
function wheelEntries(codes, inventory, held) {
  const out = [];
  for (const code of codes) {
    const def = weaponByCode(code);
    const a = inventory.get(code);
    if (!def || !a) continue;
    const ammo = def.heat ? `${Math.round(a[3])}°` : def.magazine === 0 ? def.alt?.reload ? `∞ · ${a[2]} / ${a[1]}` : "∞" : `${a[0]} / ${a[1]}`;
    out.push({ code, name: def.displayName, ammo, empty: def.magazine > 0 && !def.heat && a[0] === 0 && a[1] === 0, held: code === held, weaponId: def.id });
  }
  return out;
}
const DEAD = 0.3;
class WeaponWheel {
  el;
  ring;
  label;
  dot;
  entries = [];
  items = [];
  hover = -1;
  key = "";
  /** A finger points the wheel (the input keeps where it points, as it does for the mouse). */
  onPoint;
  /** A finger picked an entry on the wheel (touch): the session closes it with a pick. */
  onTouchPick;
  /** A finger let go on the middle: close without switching. */
  onTouchCancel;
  /** `id`: the overlay's id ('order-wheel': Fireteams' order wheel, the same ring with orders on it, no icons). */
  constructor(parent, id = "weapon-wheel") {
    this.el = document.createElement("div");
    this.el.id = id;
    this.el.hidden = true;
    this.ring = document.createElement("div");
    this.ring.className = "ww-ring";
    this.label = document.createElement("div");
    this.label.className = "ww-centre";
    this.dot = document.createElement("i");
    this.dot.className = "ww-dot";
    this.ring.append(this.label, this.dot);
    this.el.append(this.ring);
    parent.append(this.el);
    const point = (e) => {
      const r = this.ring.getBoundingClientRect();
      const half2 = r.width / 2;
      const x = (e.clientX - r.left - half2) / half2;
      const y = (e.clientY - r.top - half2) / half2;
      this.aim(x, y);
      this.onPoint?.(x, y);
      return Math.hypot(x, y);
    };
    let outside = false;
    this.el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        this.el.setPointerCapture(e.pointerId);
      } catch {
      }
      outside = point(e) > 1.1;
    });
    this.el.addEventListener("pointermove", (e) => {
      if (this.el.hasPointerCapture?.(e.pointerId)) point(e);
    });
    this.el.addEventListener("pointerup", (e) => {
      if (!this.el.hasPointerCapture?.(e.pointerId)) return;
      point(e);
      if (this.hover >= 0 && !outside) this.onTouchPick?.();
      else this.onTouchCancel?.();
    });
  }
  get shown() {
    return !this.el.hidden;
  }
  /** Open (or refresh) the wheel with these weapons. */
  show(entries) {
    const key = entries.map((e) => `${e.code}:${e.ammo}:${e.empty ? 1 : 0}:${e.held ? 1 : 0}`).join(",");
    if (this.shown && key === this.key) return;
    const layout = !this.shown || entries.map((e) => e.code).join() !== this.entries.map((e) => e.code).join();
    this.key = key;
    this.entries = entries;
    if (layout) {
      for (const it of this.items) it.remove();
      const n = entries.length;
      const fit = Math.min(25, 2 * Math.PI * 37 / Math.max(n, 1) * 0.92);
      this.ring.style.setProperty("--ww-item", `${fit.toFixed(2)}%`);
      this.ring.classList.toggle("compact", n > 9);
      this.ring.classList.toggle("dense", n > 16);
      this.items = entries.map((e, i) => {
        const it = document.createElement("div");
        it.className = "ww-item";
        it.dataset.code = String(e.code);
        const a = i / n * Math.PI * 2;
        it.style.left = `${50 + Math.sin(a) * 37}%`;
        it.style.top = `${50 - Math.cos(a) * 37}%`;
        const icon = e.weaponId ? weaponIcon(e.weaponId, "ww-icon") : null;
        const name = document.createElement("b");
        const ammo = document.createElement("small");
        it.append(...icon ? [icon] : [], name, ammo);
        this.ring.append(it);
        return it;
      });
      this.hover = -1;
    }
    entries.forEach((e, i) => {
      const it = this.items[i];
      it.querySelector("b").textContent = e.name;
      it.querySelector("small").textContent = e.ammo;
      it.classList.toggle("empty", e.empty);
      it.classList.toggle("held", e.held);
    });
    this.el.hidden = false;
    this.paint();
  }
  /** Point the wheel (x right, y down; the rim is length 1). */
  aim(x, y) {
    const len = Math.hypot(x, y);
    const n = this.entries.length;
    let hover = -1;
    if (n && len >= DEAD) {
      const a = (Math.atan2(x, -y) + Math.PI * 2) % (Math.PI * 2);
      hover = Math.round(a / (Math.PI * 2 / n)) % n;
    }
    const k = len > 1 ? 1 / len : 1;
    this.dot.style.left = `${50 + x * k * 37}%`;
    this.dot.style.top = `${50 + y * k * 37}%`;
    if (hover === this.hover) return;
    this.hover = hover;
    this.paint();
  }
  /** The weapon highlighted now, or null. */
  get picked() {
    return this.hover >= 0 ? this.entries[this.hover]?.code ?? null : null;
  }
  /** Close the wheel; returns the weapon it pointed at (or null). */
  hide() {
    const pick = this.picked;
    this.el.hidden = true;
    this.hover = -1;
    this.key = "";
    return pick;
  }
  dispose() {
    this.el.remove();
  }
  paint() {
    this.items.forEach((it, i) => it.classList.toggle("on", i === this.hover));
    const e = this.hover >= 0 ? this.entries[this.hover] : this.entries.find((x) => x.held);
    this.label.replaceChildren();
    if (!e) return;
    const b = document.createElement("b");
    b.textContent = e.name;
    const s = document.createElement("small");
    s.textContent = e.empty ? "Empty" : e.ammo;
    this.label.append(b, s);
  }
}
const SLICE_IN = 0.2;
const SLICE_OUT = 0.56;
const ARC_R = 0.8;
const CAT_DEAD = 0.25;
const CAT_OUTER = 0.72;
const SLICE_ANGLE = Math.PI * 2 / WHEEL_CATEGORIES.length;
function arcAngles(k, n, pick) {
  const step = Math.min(0.55, Math.PI * 1.8 / Math.max(1, n - 1));
  return Array.from({ length: n }, (_, i) => {
    let off = (i - pick + n) % n;
    if (off > (n - 1) / 2) off -= n;
    return k * SLICE_ANGLE + off * step;
  });
}
const angleOf = (x, y) => (Math.atan2(x, -y) + Math.PI * 2) % (Math.PI * 2);
const turn = (a, b) => ((a - b) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
function categoryAim(x, y, slices, open) {
  const len = Math.hypot(x, y);
  if (len < CAT_DEAD) return null;
  const a = angleOf(x, y);
  if (len >= CAT_OUTER && open >= 0 && slices[open]?.count) {
    const s2 = slices[open];
    const at = arcAngles(open, s2.count, s2.pick);
    const half2 = at.length > 1 ? Math.abs(at[1] - at[0]) / 2 : SLICE_ANGLE / 2;
    let best = -1;
    let bestD = Infinity;
    at.forEach((t, i) => {
      const d = Math.abs(turn(a, t));
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    if (bestD <= Math.max(half2, SLICE_ANGLE / 2) + 0.02) return { slice: open, item: best };
  }
  const k = Math.round(a / SLICE_ANGLE) % WHEEL_CATEGORIES.length;
  const s = slices[k];
  if (!s?.count) return null;
  if (len >= CAT_OUTER && k !== open) return categoryAim(x, y, slices, k);
  return { slice: k, item: s.pick };
}
class CategoryWheel {
  el;
  ring;
  label;
  dot;
  sliceEls = [];
  sliceTags = [];
  arcs = [];
  /** Each slice's weapons (in order) and the index of its last pick. */
  slices = WHEEL_CATEGORIES.map(() => ({ entries: [], pick: 0 }));
  items = WHEEL_CATEGORIES.map(() => []);
  open = -1;
  hover = null;
  layoutKey = "";
  key = "";
  /** The keys that pick each slice (Options → Controls), shown on the slices. */
  keyLabels = WHEEL_CATEGORIES.map((_, i) => String(i + 1));
  onPoint;
  onTouchPick;
  onTouchCancel;
  constructor(parent, id = "weapon-wheel") {
    this.el = document.createElement("div");
    this.el.id = id;
    this.el.hidden = true;
    this.ring = document.createElement("div");
    this.ring.className = "ww-ring ww-cats";
    const svgNs = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNs, "svg");
    svg.setAttribute("viewBox", "-1 -1 2 2");
    svg.setAttribute("class", "ww-slices");
    const pt = (r, a) => `${(Math.sin(a) * r).toFixed(4)} ${(-Math.cos(a) * r).toFixed(4)}`;
    WHEEL_CATEGORIES.forEach((cat, k) => {
      const a0 = (k - 0.5) * SLICE_ANGLE + 0.012;
      const a1 = (k + 0.5) * SLICE_ANGLE - 0.012;
      const path = document.createElementNS(svgNs, "path");
      path.setAttribute("d", `M ${pt(SLICE_OUT, a0)} A ${SLICE_OUT} ${SLICE_OUT} 0 0 1 ${pt(SLICE_OUT, a1)} L ${pt(SLICE_IN, a1)} A ${SLICE_IN} ${SLICE_IN} 0 0 0 ${pt(SLICE_IN, a0)} Z`);
      path.setAttribute("class", "ww-slice");
      path.dataset.cat = cat;
      svg.append(path);
      this.sliceEls.push(path);
      const tag = document.createElement("div");
      tag.className = "ww-slice-tag";
      tag.dataset.cat = cat;
      const mid = (SLICE_IN + SLICE_OUT) / 2;
      tag.style.left = `${50 + Math.sin(k * SLICE_ANGLE) * mid * 50}%`;
      tag.style.top = `${50 - Math.cos(k * SLICE_ANGLE) * mid * 50}%`;
      this.ring.append(tag);
      this.sliceTags.push(tag);
      const arc = document.createElement("div");
      arc.className = "ww-arc";
      arc.dataset.cat = cat;
      this.ring.append(arc);
      this.arcs.push(arc);
    });
    this.ring.prepend(svg);
    this.label = document.createElement("div");
    this.label.className = "ww-centre";
    this.dot = document.createElement("i");
    this.dot.className = "ww-dot";
    this.ring.append(this.label, this.dot);
    this.el.append(this.ring);
    parent.append(this.el);
    const point = (e) => {
      const r = this.ring.getBoundingClientRect();
      const half2 = r.width / 2;
      const rx = (e.clientX - r.left - half2) / half2;
      const ry = (e.clientY - r.top - half2) / half2;
      const x = rx / ARC_R;
      const y = ry / ARC_R;
      this.aim(x, y);
      this.onPoint?.(x, y);
      return Math.hypot(rx, ry);
    };
    let outside = false;
    this.el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        this.el.setPointerCapture(e.pointerId);
      } catch {
      }
      outside = point(e) > 1.05;
    });
    this.el.addEventListener("pointermove", (e) => {
      if (this.el.hasPointerCapture?.(e.pointerId)) point(e);
    });
    this.el.addEventListener("pointerup", (e) => {
      if (!this.el.hasPointerCapture?.(e.pointerId)) return;
      point(e);
      if (this.hover && !outside) this.onTouchPick?.();
      else this.onTouchCancel?.();
    });
  }
  get shown() {
    return !this.el.hidden;
  }
  /** Open (or refresh) the wheel with these weapons and each slice's last pick (by weapon code). */
  show(entries, picks = /* @__PURE__ */ new Map()) {
    const key = entries.map((e) => `${e.code}:${e.ammo}:${e.empty ? 1 : 0}:${e.held ? 1 : 0}`).join(",") + `|${[...picks].join()}|${this.keyLabels.join()}`;
    if (this.shown && key === this.key) return;
    this.key = key;
    const slices = WHEEL_CATEGORIES.map(() => ({ entries: [], pick: 0 }));
    for (const e of entries) {
      const cat = entryCategory(e);
      if (cat) slices[WHEEL_CATEGORIES.indexOf(cat)].entries.push(e);
    }
    slices.forEach((s, k) => {
      const want = picks.get(WHEEL_CATEGORIES[k]);
      const at = s.entries.findIndex((e) => e.code === want);
      const held = s.entries.findIndex((e) => e.held);
      s.pick = at >= 0 ? at : held >= 0 ? held : 0;
    });
    this.slices = slices;
    const layout = slices.map((s) => `${s.entries.map((e) => e.code).join(".")}@${s.pick}`).join("/");
    if (!this.shown || layout !== this.layoutKey) {
      this.layoutKey = layout;
      this.build();
      if (!this.shown) this.open = -1;
      this.hover = null;
    }
    slices.forEach((s, k) => {
      s.entries.forEach((e, i) => {
        const it = this.items[k][i];
        it.querySelector("small").textContent = e.ammo;
        it.classList.toggle("empty", e.empty);
        it.classList.toggle("held", e.held);
      });
      const tag = this.sliceTags[k];
      const pick = s.entries[s.pick];
      tag.replaceChildren();
      const kb = document.createElement("kbd");
      kb.textContent = this.keyLabels[k] ?? "";
      const name = document.createElement("b");
      name.textContent = WHEEL_CATEGORY_LABELS[WHEEL_CATEGORIES[k]];
      const icon = pick?.weaponId ? weaponIcon(pick.weaponId, "ww-icon") : null;
      const count = document.createElement("small");
      count.textContent = s.entries.length ? `${s.entries.length}` : "";
      tag.append(kb, ...icon ? [icon] : [], name, count);
      const empty = !s.entries.length;
      tag.classList.toggle("empty", empty);
      this.sliceEls[k].classList.toggle("empty", empty);
      const held = s.entries.some((e) => e.held);
      tag.classList.toggle("held", held);
      this.sliceEls[k].classList.toggle("held", held);
    });
    this.el.hidden = false;
    this.paint();
  }
  /** Lay out every slice's outer arc (only the open one shows). */
  build() {
    this.slices.forEach((s, k) => {
      const arc = this.arcs[k];
      arc.replaceChildren();
      const at = arcAngles(k, s.entries.length, s.pick);
      this.items[k] = s.entries.map((e, i) => {
        const it = document.createElement("div");
        it.className = "ww-item";
        it.dataset.code = String(e.code);
        it.style.left = `${50 + Math.sin(at[i]) * ARC_R * 50}%`;
        it.style.top = `${50 - Math.cos(at[i]) * ARC_R * 50}%`;
        const icon = e.weaponId ? weaponIcon(e.weaponId, "ww-icon") : null;
        const name = document.createElement("b");
        name.textContent = e.name;
        const ammo = document.createElement("small");
        it.append(...icon ? [icon] : [], name, ammo);
        arc.append(it);
        return it;
      });
    });
  }
  /** Point the wheel (x right, y down; full tilt is length 1, on the outer arc). */
  aim(x, y) {
    const hover = categoryAim(x, y, this.slices.map((s) => ({ count: s.entries.length, pick: s.pick })), this.open);
    const len = Math.hypot(x, y);
    const k = len > 1 ? 1 / len : 1;
    this.dot.style.left = `${50 + x * k * ARC_R * 50}%`;
    this.dot.style.top = `${50 + y * k * ARC_R * 50}%`;
    if (hover && hover.slice !== this.open) this.open = hover.slice;
    if (hover?.slice === this.hover?.slice && hover?.item === this.hover?.item) return;
    this.hover = hover;
    this.paint();
  }
  /** The weapon pointed at now, or null. */
  get picked() {
    return this.hover ? this.slices[this.hover.slice]?.entries[this.hover.item]?.code ?? null : null;
  }
  /** The slice open now (its arc showing), or null. */
  get openCategory() {
    return this.open >= 0 ? WHEEL_CATEGORIES[this.open] : null;
  }
  /** Close the wheel; returns the weapon it pointed at (or null). */
  hide() {
    const pick = this.picked;
    this.el.hidden = true;
    this.hover = null;
    this.open = -1;
    this.key = "";
    return pick;
  }
  dispose() {
    this.el.remove();
  }
  paint() {
    this.arcs.forEach((arc, k) => arc.classList.toggle("open", k === this.open));
    this.sliceEls.forEach((p, k) => p.classList.toggle("on", k === this.hover?.slice));
    this.sliceTags.forEach((t, k) => t.classList.toggle("on", k === this.hover?.slice));
    this.items.forEach((list, k) => list.forEach((it, i) => it.classList.toggle("on", k === this.hover?.slice && i === this.hover.item)));
    const e = this.hover ? this.slices[this.hover.slice]?.entries[this.hover.item] : this.slices.flatMap((s2) => s2.entries).find((x) => x.held);
    this.label.replaceChildren();
    if (!e) return;
    const b = document.createElement("b");
    b.textContent = e.name;
    const s = document.createElement("small");
    s.textContent = e.empty ? "Empty" : e.ammo;
    this.label.append(b, s);
  }
}
const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const LINE_SECONDS = 12;
const CLOSED_LINES = 5;
const KEPT_LINES = 40;
class ChatBox {
  el;
  log;
  bar;
  input;
  channel;
  send;
  isOpen = false;
  /** The box's channel: your team (team modes) or everyone. */
  toTeam = false;
  /** Team modes: the channel can be your team. */
  teams = false;
  /** A line typed and sent (Enter, or Send). */
  onSend;
  /** The box opened or closed (the session gives the keyboard to it and back). */
  onOpen;
  constructor(parent) {
    this.el = document.createElement("div");
    this.el.id = "chat";
    this.log = document.createElement("div");
    this.log.id = "chat-log";
    this.log.setAttribute("role", "log");
    this.log.setAttribute("aria-live", "polite");
    this.bar = document.createElement("div");
    this.bar.id = "chat-bar";
    this.bar.hidden = true;
    this.channel = document.createElement("button");
    this.channel.type = "button";
    this.channel.id = "chat-channel";
    this.channel.title = "Who hears it: your team or everyone (Tab)";
    this.channel.addEventListener("pointerdown", (e) => e.preventDefault());
    this.channel.addEventListener("click", () => this.flip());
    this.input = document.createElement("input");
    this.input.id = "chat-input";
    this.input.type = "text";
    this.input.maxLength = CHAT_MAX_CHARS;
    this.input.autocomplete = "off";
    this.input.spellcheck = false;
    this.input.enterKeyHint = "send";
    this.input.setAttribute("aria-label", "Chat message");
    this.send = document.createElement("button");
    this.send.type = "button";
    this.send.id = "chat-send";
    this.send.textContent = "Send";
    this.send.addEventListener("pointerdown", (e) => e.preventDefault());
    this.send.addEventListener("click", () => this.submit());
    const hint = document.createElement("small");
    hint.id = "chat-hint";
    hint.textContent = "Enter: send · Tab: team or all · Esc: close";
    this.bar.append(this.channel, this.input, this.send, hint);
    this.el.append(this.log, this.bar);
    parent.append(this.el);
    this.input.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Enter") {
        e.preventDefault();
        this.submit();
      } else if (e.key === "Escape") {
        e.preventDefault();
        this.close();
      } else if (e.key === "Tab") {
        e.preventDefault();
        this.flip();
      }
    });
    this.input.addEventListener("keyup", (e) => e.stopPropagation());
    this.drawChannel();
  }
  get open() {
    return this.isOpen;
  }
  /** Open the box (`team`: on your team's channel; absent: the last one), the keyboard in it. */
  show(team) {
    if (team !== void 0) this.toTeam = team && this.teams;
    this.drawChannel();
    if (!this.isOpen) {
      this.isOpen = true;
      this.bar.hidden = false;
      this.el.classList.add("open");
      this.onOpen?.(true);
    }
    this.input.focus({ preventScroll: true });
    this.log.scrollTop = this.log.scrollHeight;
  }
  /** Close the box (what was typed is kept for next time, unless sent). */
  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.bar.hidden = true;
    this.el.classList.remove("open");
    this.input.blur();
    this.onOpen?.(false);
  }
  /** A line in the log (text chat, a quick message, or the host's word). */
  add(line) {
    const row = document.createElement("div");
    row.className = `chat-line${line.from < 0 ? " sys" : ""}${line.quick ? " quick" : ""}`;
    const tag = line.team ? '<i class="chat-tag">TEAM</i> ' : "";
    row.innerHTML = line.from < 0 ? escapeHtml(line.text) : `${tag}<b style="color:${line.color}">${escapeHtml(line.name)}:</b> ${escapeHtml(line.text)}`;
    this.log.append(row);
    while (this.log.children.length > KEPT_LINES) this.log.firstElementChild?.remove();
    const lines = [...this.log.children];
    for (let i = 0; i < lines.length - CLOSED_LINES; i++) lines[i].classList.add("gone");
    window.setTimeout(() => row.classList.add("gone"), LINE_SECONDS * 1e3);
    if (this.isOpen) this.log.scrollTop = this.log.scrollHeight;
  }
  /** What the log shows (tests): each line's text and whether it has gone from the closed view. */
  lines() {
    return [...this.log.children].map((r) => ({ text: r.textContent ?? "", gone: r.classList.contains("gone") }));
  }
  dispose() {
    this.close();
    this.el.remove();
  }
  submit() {
    const text = this.input.value.trim();
    if (text) this.onSend?.(text, this.toTeam && this.teams);
    this.input.value = "";
    this.close();
  }
  flip() {
    if (!this.teams) return;
    this.toTeam = !this.toTeam;
    this.drawChannel();
    this.input.focus({ preventScroll: true });
  }
  drawChannel() {
    const team = this.toTeam && this.teams;
    this.channel.textContent = team ? "Team" : "All";
    this.channel.classList.toggle("team", team);
    this.channel.disabled = !this.teams;
    this.input.placeholder = team ? "Say to your team…" : "Say to everyone…";
  }
}
const KEY = "cs.chatMuted";
const MUTE_MAX = 200;
const keyOf = (name) => name.trim().toLowerCase();
function storage() {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}
class MuteList {
  constructor(store = storage()) {
    this.store = store;
    let list = [];
    try {
      list = JSON.parse(store?.getItem(KEY) ?? "[]");
    } catch {
      list = [];
    }
    this.names = Array.isArray(list) ? list.filter((n) => typeof n === "string" && !!n).map(keyOf).slice(-MUTE_MAX) : [];
  }
  store;
  names;
  has(name) {
    return !!name && this.names.includes(keyOf(name));
  }
  /** Mute (on) or unmute `name`; kept on the device at once. */
  set(name, on) {
    const k = keyOf(name);
    if (!k) return;
    this.names = this.names.filter((n) => n !== k);
    if (on) this.names.push(k);
    if (this.names.length > MUTE_MAX) this.names = this.names.slice(-MUTE_MAX);
    try {
      this.store?.setItem(KEY, JSON.stringify(this.names));
    } catch {
    }
  }
  toggle(name) {
    const on = !this.has(name);
    this.set(name, on);
    return on;
  }
  get size() {
    return this.names.length;
  }
}
class WeaponRequest {
  /** The weapon code asked for (0: none). */
  want = 0;
  /** The first input sequence that carried it (0: not sent yet). */
  since = 0;
  ask(code) {
    if (code === this.want) return;
    this.want = code;
    this.since = 0;
  }
  /** An input went out (with `want` in it). */
  sent(seq) {
    if (this.want && !this.since) this.since = seq;
  }
  /** A snapshot: the host applied inputs up to `ack` and has `held` in hand. */
  snapshot(held, ack) {
    if (this.want && this.since && ack >= this.since && held === this.want) this.clear();
  }
  /** What you hold now or are switching to, for stepping on from: the request while it is one you still have. */
  current(held, has) {
    if (this.want && !has(this.want)) this.clear();
    return this.want || held;
  }
  clear() {
    this.want = 0;
    this.since = 0;
  }
}
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const keyMarkup = (s) => esc(s).replace(/\[([^\]]+)\]/g, (_, k) => `<kbd>${k.startsWith("@") ? esc(hintKey(k.slice(1))) : k}</kbd>`);
class CoachHud {
  constructor(root, touch, tutorial) {
    this.touch = touch;
    this.tip = document.createElement("div");
    this.tip.id = "coach-tip";
    this.tip.setAttribute("role", "status");
    this.tip.setAttribute("aria-live", "polite");
    root.append(this.tip);
    if (!tutorial) return;
    const p = document.createElement("div");
    p.id = "tutorial";
    p.className = "coach-panel";
    p.innerHTML = `<div class="tut-head"><span class="tut-kicker">Tutorial</span><span class="tut-count"></span><button type="button" id="tutorial-skip" class="tut-skip" title="Skip the tutorial and go back to the main menu">Skip${touch ? "" : " <small>Esc pauses</small>"}</button></div><div class="tut-dots">${TUTORIAL_STEPS.map(() => "<i></i>").join("")}</div><b class="tut-title"></b><p class="tut-text"></p><div class="tut-bar"><i></i></div>`;
    p.querySelector("#tutorial-skip").addEventListener("click", (e) => {
      e.stopPropagation();
      tutorial.onSkip();
    });
    root.append(p);
    this.panel = p;
  }
  touch;
  panel = null;
  tip;
  shownTip = null;
  drawn = "";
  justDone = 0;
  /** The tutorial's card, as it stands. `stepDone`: a step just finished (its tick shows for a moment). */
  tutorial(t, stepDone, now) {
    const p = this.panel;
    if (!p) return;
    if (stepDone) this.justDone = now + 0.7;
    const step = t.step;
    const total = TUTORIAL_STEPS.length;
    const key = step ? `${t.index}` : "done";
    if (key !== this.drawn) {
      this.drawn = key;
      p.dataset.step = step?.id ?? "done";
      p.querySelector(".tut-count").textContent = `${Math.min(t.index + 1, total)} / ${total}`;
      p.querySelectorAll(".tut-dots i").forEach((d, i) => {
        d.className = i < t.index ? "done" : i === t.index ? "on" : "";
      });
      p.querySelector(".tut-title").textContent = step ? step.title : "Tutorial complete";
      p.querySelector(".tut-text").innerHTML = step ? keyMarkup(this.touch ? step.touch : step.kb) : keyMarkup(this.touch ? "You're ready. Practise here as long as you like; [II] then Leave goes back to the menu, where Quick Play starts a match." : "You're ready. Practise here as long as you like; [Esc] then Leave goes back to the menu, where Quick Play starts a match.");
      p.querySelector("#tutorial-skip").hidden = !step;
    }
    p.classList.toggle("just-done", now < this.justDone);
    p.querySelector(".tut-bar i").style.width = `${Math.round(t.progress * 100)}%`;
  }
  /** The tip to show (null: none). */
  setTip(id) {
    if (id === this.shownTip) return;
    this.shownTip = id;
    if (id) {
      this.tip.innerHTML = `<span class="tip-kicker">Tip</span> ${keyMarkup(this.touch ? TIP_TEXT[id].touch : TIP_TEXT[id].kb)}`;
      this.tip.dataset.tip = id;
    }
    this.tip.classList.toggle("on", !!id);
  }
  dispose() {
    this.tip.remove();
    this.panel?.remove();
  }
}
const MAX_PENDING = 120;
const ORDER = new Map(WEAPONS_BY_SLOT.map((w) => [w.id, weaponCode(w)]));
const STANCE_SPREAD = [1, 0.7, 0.5];
const HALT_EASE_MS = 250;
const SMOOTH_EASE_MS = 100;
const SMOOTH_MAX_M = 0.8;
const SMOOTH_MIN_M = 0.03;
class LocalPlayer {
  constructor(physics) {
    this.physics = physics;
    this.collider = physics.createPlayerCollider();
  }
  physics;
  state = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: false };
  alive = false;
  health = 100;
  armor = 0;
  /** Held weapon code (predicted). */
  held = 0;
  /** Owned weapons: code -> [magazine, reserve, second-trigger rounds, heat %] (server values, adjusted by predicted shots). */
  inventory = /* @__PURE__ */ new Map();
  /** The map's jump pads (launches are predicted like the server's). */
  pads = [];
  liquids = [];
  ladders = [];
  /** The map's ziplines (E grabs one; riding is predicted like the server's), and your team for team-only lines. */
  ziplines = [];
  team = () => null;
  /** The look you play now (its `locomotion`: floaters stay upright, gliders can't crouch; stanceFor), as the server has it. */
  look = () => void 0;
  /** Your body size (BODY_SIZES scale), the same the server uses. */
  scale = 1;
  /** Jetpack fuel units (see JET), or null without a jetpack. */
  jetFuel = null;
  /** Carrying a glider (canopies open as gliders, as on the server). */
  glider = false;
  /** Seated in a turret or vehicle: the server moves you, so movement isn't predicted. */
  mounted = false;
  /** Driving a rigid vehicle: it is predicted (vehiclePrediction.ts; the session sets it up from PrivateState.vp). */
  vehicle = null;
  /** The seat's gun (set by the session while seated), its heat, and whether the seat can't shoot at all (driving). */
  seatGun = null;
  seatAmmo = [0, 0, 0, 0];
  /** The seat gun's rounds aboard when limited (the Tank's shells, PrivateState.mo[3]); null: it never runs dry. */
  seatShells = null;
  unarmed = false;
  /** Movement multiplier from status effects (server value). */
  statusSpeed = 1;
  /** Held in a freeze blast's block of ice (the snapshot's `ic` lists this player): no movement at all, as the server. */
  iced = false;
  /** A second trigger's own cooldown (AltFire.cooldownTicks), by weapon code: the predicted tick it is ready. */
  altReady = /* @__PURE__ */ new Map();
  /** Your body's own speed, jump and stamina (size class and character stats; server values). */
  bodySpeed = 1;
  jump = 1;
  stamina = 1;
  /** Classes: extra jumps in the air your class has (the Runner's double jump). */
  airJumps = 0;
  /** Ground hazards from the latest snapshot (oil makes movement slick). */
  zones = [];
  /**
   * Moving platforms (map movers): put their colliders where they are at a
   * tick and carry feet standing on them, exactly as the server does.
   */
  platforms = null;
  /** The map's portals, and whether one (entity index) is switched on (replicated scenario state): crossings are predicted like the server's. */
  portals = [];
  portalOn = () => true;
  /** View turn (radians) from portals walked through in live prediction, for the session to add to your yaw (replays never turn it again). */
  portalTurn = 0;
  /** Server tick the latest predicted input will run on (estimate: snapshot tick + inputs not yet acknowledged). */
  predTick = 0;
  /**
   * Gunplay state mirrored exactly from the server (gunplay.ts): the
   * mechanical recoil offset (the camera shows it, and it is where rounds
   * go), spray, sights, and the reload in progress with its stages.
   */
  gun = newGunState();
  reload = null;
  /** Weapons with a magazine in but no round chambered. */
  unchambered = /* @__PURE__ */ new Set();
  /** Rounds fired since drawing the held weapon (tracer intervals). */
  rounds = 0;
  /** Angles sent with the last input (mouse movement is measured from them to counter recoil). */
  lastYaw = 0;
  lastPitch = 0;
  prevButtons = 0;
  /** Match rules the drawn rounds fly by (ballistics). */
  rules = {};
  /** The match's combat rules (shared sim/combatRules.ts), so ammo and reloads predict as the host plays them. */
  combat = STANDARD_COMBAT;
  /**
   * What each input the host hasn't acknowledged did to the gun in hand's reload and ammunition, in order (a switch,
   * a reload step, a reload started or stopped, rounds spent, a magazine fed). Reconciling replays it on the host's
   * reload and magazines, so prediction and match agree on the tick the gun is ready (before 2026-12-05 the host's
   * reload was only moved on by the count of those inputs: one that ended within them never chambered, one they
   * started was dropped, rounds they spent came back, and the gun came up a tick or more apart, after a reload or a
   * switch). Not for pairs (reconcilePair has their own).
   */
  gunLog = /* @__PURE__ */ new Map();
  /** The input being predicted, while its gun ops are logged (0: none, as in a replay). */
  logSeq = 0;
  /** Trigger state mirrored from the server rules (semi-auto latch, spin-up, burst). */
  semiLatch = false;
  windup = 0;
  burstLeft = 0;
  burstTimer = 0;
  burstEvery = 0;
  /** The fire mode you want for each weapon you hold (by code; sim/fireModes.ts), sent with every input. */
  wantedModes = /* @__PURE__ */ new Map();
  /** Fire modes as the host applies them (WeaponState.mode): the inputs' values, step for step. */
  appliedModes = /* @__PURE__ */ new Map();
  /** Switch the held weapon to its next fire mode; returns the new mode, or null when it has only one. */
  cycleFireMode() {
    const def = this.weapon;
    if (def && !this.seatGun && this.offs.has(this.held)) {
      this.wantedModes.set(this.held, this.wantedModes.get(this.held) === 1 ? 0 : 1);
      return firingOf(def);
    }
    if (!def || fireModeCount(def) < 2 || this.seatGun) return null;
    const next = nextFireMode(def, this.wantedModes.get(this.held) ?? 0);
    this.wantedModes.set(this.held, next);
    return firingOf(def, next);
  }
  /** The held weapon's fire mode (as wanted: the host takes it with the next input), or null when it has one. */
  fireMode() {
    const def = this.weapon;
    if (!def || fireModeCount(def) < 2) return null;
    return firingOf(def, this.wantedModes.get(this.held) ?? 0);
  }
  /**
   * Dual wielding (docs/GUNPLAY_SPEC.md, "Akimbo / Dual Wield"): the second guns you hold, by weapon code
   * (PrivateState.ow: magazine, no round chambered, put away), predicted like the inventory; and the second gun's own
   * trigger and reload, mirrored from the match (Combatant.fireCooldown2 and the rest).
   */
  offs = /* @__PURE__ */ new Map();
  reload2 = null;
  reloadTicks2 = 0;
  fireCooldown2 = 0;
  semiLatch2 = false;
  /**
   * Rounds a pair fired in inputs the host may not have seen yet ([input seq, weapon code, first gun's, second
   * gun's]): taken off the host's magazines on each snapshot, so the two counts don't jump back up between a shot
   * and its acknowledgement and neither gun fires rounds it doesn't have.
   */
  pairShots = [];
  /** The pair in hand's trade, or null: the weapon `code` has its second gun and it is out. */
  pairOf(code = this.held) {
    const o = this.offs.get(code);
    const def = o && !o.away ? weaponByCode(code) : void 0;
    return def ? akimboOf(def) : null;
  }
  /** Whether a pair is in your hands now (not from a seat's gun): the second trigger is the second gun's, and nothing aims. */
  get paired() {
    return !this.seatGun && this.pairOf() !== null;
  }
  /**
   * Which of a pair's guns a hand is on now, [the gun you held, the second gun]: one reloads at a time, and the other's
   * reload, when asked for, waits its turn (that gun still fires, so it shows its rounds).
   */
  pairReloading() {
    const first = this.reload && this.reloadTicks > 0 ? this.reload : null;
    const second = this.reload2 && this.reloadTicks2 > 0 ? this.reload2 : null;
    if (!second) return [!!first, false];
    const turn2 = pairReloadTurn(first, second, this.inventory.get(this.held)?.[0] ?? 0, this.offs.get(this.held)?.mag ?? 0);
    return [turn2 === 1, turn2 === 2];
  }
  /** With a second gun of the held weapon: 'pair' (both out, as wanted: the host takes it with the next input) or 'single'; null without one. */
  pairMode() {
    if (!this.offs.has(this.held) || this.seatGun) return null;
    return this.wantedModes.get(this.held) === 1 ? "single" : "pair";
  }
  /** Carried grenades or mines. */
  throwable = null;
  reloadTicks = 0;
  raiseTicks = 0;
  speedTicks = 0;
  damageTicks = 0;
  /** The other power-ups' timers (sim/powerups.ts), counted down as the server does (in each move). */
  power = noPowers();
  /** Whether each input's predicted move ended sprinting (by seq): where a replay starts, for the sprint exit. */
  sprintAfter = /* @__PURE__ */ new Map();
  collider;
  pending = [];
  seq = 0;
  /** The last input's sequence number: the game's own clock (one a tick), for readouts timed in game time. */
  get inputSeq() {
    return this.seq;
  }
  fireCooldown = 0;
  corrections = 0;
  lastCorrection = 0;
  /** Gravity multiple in force (match rules over the map's), so prediction falls like the server. */
  gravity = 1;
  /** The map's low-gravity zones (see mapGravityZones), applied exactly as the server applies them. */
  gravityZones = [];
  /** Position at the start of the latest predicted tick (drawing blends from it to `state.pos`). */
  prevPos = null;
  /**
   * Where to draw you between ticks: prediction runs at 60 Hz, screens often refresh faster,
   * so without blending the camera and your third-person body step instead of gliding.
   * `alpha` is how far into the next tick (0..1); big jumps (respawns, teleports) snap.
   */
  renderPos(alpha, now = performance.now()) {
    const p = this.prevPos;
    const c = this.eased(this.state.pos, now);
    if (!p || Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z) > 2) return c;
    const k = Math.min(1, Math.max(0, alpha));
    return { x: p.x + (c.x - p.x) * k, y: p.y + (c.y - p.y) * k, z: p.z + (c.z - p.z) * k };
  }
  /**
   * The match is over (owner, 2026-11-29: "when the game ends it seems to freeze and stutter… it lags movement but tugs
   * us back in place"). From the end signal (a snapshot in intermission) the host takes no more input, so neither does
   * prediction: no move, no shot, nothing kept to replay; the inputs it predicted past the host's last tick are dropped,
   * and the step back to where the host ended you is eased out over HALT_EASE_MS instead of snapped. `resume` with the
   * next round (or any phase but intermission).
   */
  halt() {
    if (this.halted) return;
    this.halted = true;
    this.haltFrom = { ...this.state.pos };
    this.burstLeft = 0;
    this.windup = 0;
  }
  resume() {
    this.halted = false;
    this.haltFrom = null;
    this.halt0 = null;
  }
  /** Whether the match's end has stopped prediction (halt). */
  get stopped() {
    return this.halted;
  }
  halted = false;
  /** Where prediction had you when it halted, until the first reconcile after it eases from there (`halt0`). */
  haltFrom = null;
  halt0 = null;
  /** Small corrections eased (SMOOTH_MAX_M): how many, for tests and the net report. */
  smoothed = 0;
  /** What is left of the ease at `now` (the offset still drawn), or null. */
  easeLeft(now) {
    const e = this.halt0;
    if (!e) return null;
    const t = (now - e.at) / e.ms;
    if (t >= 1) {
      this.halt0 = null;
      return null;
    }
    const k = 1 - t * t * (3 - 2 * t);
    return { x: e.off.x * k, y: e.off.y * k, z: e.off.z * k };
  }
  /** `pos` plus what is left of the ease (the halt's overshoot, or a small correction's step, fading out). */
  eased(pos, now) {
    const off = this.easeLeft(now);
    return off ? { x: pos.x + off.x, y: pos.y + off.y, z: pos.z + off.z } : pos;
  }
  /** The drawn offset from the true position now (0 when none): tests and the readouts. */
  drawnOffset(now = performance.now()) {
    const off = this.easeLeft(now);
    return off ? Math.hypot(off.x, off.y, off.z) : 0;
  }
  /** Where your eyes are (they drop when you crouch or go prone, and lean out with a peek, as the host has them: eyePoint). */
  get eye() {
    if (!this.state.lean) return { x: this.state.pos.x, y: this.state.pos.y + eyeHeightOf(this.state, eyeScaleOf(this.scale, this.mounted)), z: this.state.pos.z };
    return eyePoint(this.state.pos, this.lastYaw, this.state.stance ?? 0, this.state.lean, this.scale);
  }
  get weapon() {
    const def = weaponByCode(this.held);
    return def && fittedWeapon(def, attachmentMods(def.id, myOpticsNow()));
  }
  /** Owned weapon codes in slot order (for wheel cycling and number keys). */
  ownedCodes() {
    return WEAPONS_BY_SLOT.map((w) => ORDER.get(w.id)).filter((code) => this.inventory.has(code));
  }
  /** Where the camera and the rounds point: the view plus the mechanical recoil offset. */
  aimAngles(yaw, pitch) {
    return { yaw: yaw + this.gun.ry, pitch: Math.max(-1.55, Math.min(1.55, pitch + this.gun.rp)) };
  }
  /**
   * Where a round fired with this input goes (Match.aimOf): the view plus the recoil; in third person, first
   * turned from the eye onto what the crosshair is on. (The host works that out against the players as you saw
   * them too; this cosmetic copy only against the level.)
   */
  shotAim(input) {
    if (!(input.buttons & BUTTON_THIRD_PERSON) || this.seatGun) return this.aimAngles(input.yaw, input.pitch);
    const a = thirdPersonAim((o, d, max) => this.physics.raycastWorld(o, d, max), this.eye, input.yaw, input.pitch);
    return this.aimAngles(a.yaw, a.pitch);
  }
  /**
   * Predict one tick. Returns the input to send, any predicted shot, and the
   * part of this tick's mouse movement that went into countering recoil
   * (`absorbed`, pitch and yaw): the caller adds it back to its view angles,
   * because that movement brought the recoil down instead of turning the view.
   */
  tick(sample, yaw, pitch, weapon, viewTick) {
    let absorbed = null;
    if (this.alive) {
      const [cp, cy] = counterFrom(this.gun, pitch - this.lastPitch, angleDelta(this.lastYaw, yaw));
      if (cp || cy) {
        counterRecoil(this.gun, cp, cy);
        pitch += cp;
        yaw += cy;
        absorbed = [cp, cy];
      }
    }
    this.lastYaw = yaw;
    this.lastPitch = pitch;
    const input = { seq: ++this.seq, ...sample, yaw, pitch, weapon, viewTick, ...absorbed ? { rc: absorbed } : {} };
    const modeCode = weapon && this.inventory.has(weapon) ? weapon : this.held;
    const modeDef = weaponByCode(modeCode);
    if (modeDef?.fireModes) input.fireMode = clampFireMode(modeDef, this.wantedModes.get(modeCode));
    else if (this.offs.has(modeCode)) input.fireMode = this.wantedModes.get(modeCode) === 1 ? 1 : 0;
    this.prevPos = { ...this.state.pos };
    let shot = null;
    let shot2 = null;
    if (this.halted) {
      this.predTick++;
      return { input, shot, shot2, absorbed };
    }
    if (this.alive) {
      this.logSeq = input.seq;
      if (weapon && weapon !== this.held && this.inventory.has(weapon)) {
        this.held = weapon;
        this.logGun(["held", weapon]);
        const pair = this.pairOf();
        this.raiseTicks = pair && this.weapon ? akimboRaise(this.weapon, pair) : this.weapon?.raiseTicks ?? 0;
        this.cancelReload();
        this.windup = 0;
        this.burstLeft = 0;
        this.gun.shots = 0;
        this.gun.spray = 0;
        this.gun.ads = 0;
        this.rounds = 0;
      }
      const applied = this.pairInput(input, this.held, this.offs.get(this.held), true);
      const sprinted = !!this.state.sprint;
      const rapidLeft = this.power.rapid;
      if (!this.mounted) this.state = this.move(this.state, applied, this.predTick + 1, true);
      else this.vehicle?.step(input);
      if (this.fireCooldown > 0) this.fireCooldown--;
      if (this.fireCooldown2 > 0) this.fireCooldown2--;
      const rapid = rapidSteps(rapidLeft, rapidFireRate(this.damageTicks > 0));
      if (rapid) {
        this.fireCooldown = Math.max(0, this.fireCooldown - rapid);
        this.fireCooldown2 = Math.max(0, this.fireCooldown2 - rapid);
      }
      if (this.raiseTicks > 0) this.raiseTicks--;
      if (!this.mounted && sprinted && !this.state.sprint) this.raiseTicks = Math.max(this.raiseTicks, this.handling(this.held).sprintExit);
      if (!this.mounted && this.state.roll) this.raiseTicks = Math.max(this.raiseTicks, rollRaise(this.state, this.handling(this.held).sprintExit));
      this.sprintAfter.set(input.seq, !!this.state.sprint);
      this.sprintAfter.delete(input.seq - 600);
      this.advanceReload();
      if (rapidSteps(rapidLeft, RAPID_RELOAD) && this.reloadTicks > 0) this.advanceReload();
      [shot, shot2] = this.predictFire(applied);
      if ((shot || shot2) && this.paired) this.pairShots.push([input.seq, this.held, shot && !shot.alt ? 1 : 0, shot2 ? 1 : 0]);
      this.logSeq = 0;
    }
    this.predTick++;
    this.pending.push(input);
    if (this.pending.length > MAX_PENDING) this.gunLog.delete(this.pending.shift().seq);
    return { input, shot, shot2, absorbed };
  }
  /**
   * One input as the host applies it to someone with a second gun `o` of the held weapon `code` (Match.applyInputs):
   * its fire mode sets the second gun away or out (`live`: with the host's side effects, a toggle beating a reload),
   * and with the pair out the aim button is dropped and the second trigger takes the sprint button with it.
   */
  pairInput(input, code, o, live) {
    if (!o || this.seatGun) return input;
    if (input.fireMode !== void 0 && o.away !== (input.fireMode === 1)) {
      o.away = input.fireMode === 1;
      if (live) {
        this.cancelReload();
        this.semiLatch2 = false;
        if (!o.away) this.pairOut(code);
      }
    }
    if (o.away) return input;
    const buttons = input.buttons & ~BUTTON_ZOOM & (input.buttons & BUTTON_ALT ? ~BUTTON_SPRINT : -1);
    return buttons === input.buttons ? input : { ...input, buttons };
  }
  /** The second gun comes out (Match.pairOut): its raise before its first round, and no sights. */
  pairOut(code, since = 0) {
    const def = weaponByCode(code);
    const pair = def && akimboOf(def);
    if (!def || !pair) return;
    this.fireCooldown2 = Math.max(this.fireCooldown2, akimboRaise(def, pair) - since);
    this.gun.ads = 0;
  }
  /** The second gun's ammunition as the reload code sees it: its magazine over the weapon's one reserve (`storeOff` writes back). */
  offBox(o, ammo) {
    return { mag: o.mag, reserve: ammo[1], unchambered: o.unchambered };
  }
  storeOff(o, ammo, b) {
    o.mag = b.mag;
    ammo[1] = b.reserve;
    o.unchambered = !!b.unchambered;
  }
  /** The held weapon's ammunition as the reload code sees it (written back with `storeBox`). */
  box(code, ammo) {
    return { mag: ammo[0], reserve: ammo[1], unchambered: this.unchambered.has(code), alt: ammo[2] };
  }
  storeBox(code, ammo, b) {
    ammo[0] = b.mag;
    ammo[1] = b.reserve;
    ammo[2] = b.alt ?? ammo[2];
    if (b.unchambered) this.unchambered.add(code);
    else this.unchambered.delete(code);
  }
  /** An input's gun op, logged while it is predicted (gunLog). */
  logGun(op) {
    if (!this.logSeq) return;
    const ops = this.gunLog.get(this.logSeq);
    if (ops) ops.push(op);
    else this.gunLog.set(this.logSeq, [op]);
  }
  /**
   * The gun in hand as the host will have it after the inputs it hasn't seen: its reload and magazines from the host's
   * (acknowledged) state, then each pending input's logged ops (gunLog) in the host's order (Match.applyInputs).
   */
  replayGun(me, serverHeld) {
    this.held = serverHeld;
    this.reloadTicks = me.rl;
    this.reload = me.rd && me.rl > 0 ? { kind: RELOAD_KINDS[me.rd[0]] ?? "tactical", t: me.rd[1], total: me.rd[2], stage: me.rd[3] } : null;
    for (const input of this.pending) {
      for (const op of this.gunLog.get(input.seq) ?? []) {
        const def = this.weapon;
        const ammo = this.inventory.get(this.held);
        if (op[0] === "held") {
          if (this.inventory.has(op[1])) this.held = op[1];
        } else if (op[0] === "advance") this.advanceReload();
        else if (op[0] === "start") this.startReload();
        else if (op[0] === "cancel") this.cancelReload(op[1]);
        else if (op[0] === "spend") {
          if (ammo) ammo[op[1]] = Math.max(0, ammo[op[1]] - op[2]);
        } else if (def && ammo) {
          if (op[0] === "feed") this.feedHeld(def, ammo, void 0);
          else this.fillHeld(def, ammo, void 0);
        }
      }
    }
  }
  /** The server's reload, step for step: ammunition follows the stages. */
  advanceReload() {
    this.logGun(["advance"]);
    const def = this.weapon;
    const ammo = this.inventory.get(this.held);
    const o = this.offs.get(this.held);
    const pair = this.pairOf();
    if (!this.reload2 || this.reloadTicks2 === 0 || !def || !ammo || !o || !pair) {
      this.reload2 = null;
      this.reloadTicks2 = 0;
    }
    if (this.reload && (this.reloadTicks === 0 || !def || !ammo)) this.reload = null;
    if (!this.reload) this.reloadTicks = 0;
    if (!def || !ammo || !this.reload && !this.reload2) return;
    const loader = pair ? akimboLoader(def) : def;
    if (this.reload2 && o && pairReloadTurn(this.reload, this.reload2, ammo[0], o.mag) === 2) {
      const b2 = this.offBox(o, ammo);
      let run2 = this.reload2;
      if (run2.t === 0) run2 = beginReload(loader, b2);
      if (run2) run2 = stepReload(loader, b2, run2);
      this.storeOff(o, ammo, b2);
      this.reload2 = run2;
      this.reloadTicks2 = run2 ? Math.max(1, run2.total - run2.t) : 0;
      return;
    }
    const b = this.box(this.held, ammo);
    let run = this.reload;
    if (pair && run.t === 0) run = beginReload(loader, b);
    if (run) run = stepReload(loader, b, run);
    this.reload = run;
    this.storeBox(this.held, ammo, b);
    this.reloadTicks = this.reload ? Math.max(1, this.reload.total - this.reload.t) : 0;
  }
  startReload() {
    this.logGun(["start"]);
    const def = this.weapon;
    const ammo = this.inventory.get(this.held);
    if (this.reloadTicks > 0 || !def || !ammo) return;
    if (!this.combat.reloads && def.magazine > 0) return;
    const run = beginReload(this.pairOf() ? akimboLoader(def) : def, this.box(this.held, ammo));
    if (!run) return;
    this.reload = run;
    this.reloadTicks = run.total;
    this.burstLeft = 0;
  }
  /** The second gun's reload (Match.startReloadOff). */
  startReloadOff() {
    const def = this.weapon;
    const ammo = this.inventory.get(this.held);
    const o = this.offs.get(this.held);
    if (this.reloadTicks2 > 0 || !def || !ammo || !o || !this.pairOf() || !this.combat.reloads) return;
    const run = beginReload(akimboLoader(def), this.offBox(o, ammo));
    if (!run) return;
    this.reload2 = run;
    this.reloadTicks2 = run.total;
  }
  /** `which`: 1 the gun's, 2 the second gun's of a pair, 0 both (Match.cancelReload). */
  cancelReload(which = 0) {
    this.logGun(["cancel", which]);
    if (which !== 2) {
      this.reload = null;
      this.reloadTicks = 0;
    }
    if (which !== 1) {
      this.reload2 = null;
      this.reloadTicks2 = 0;
    }
  }
  /** A weapon's handling (spec §27): its running speed and sprint-exit time; full speed with nothing in hand. */
  handling(code, pair = this.pairOf(code)) {
    const def = weaponByCode(code);
    if (!def) return { move: 1, sprintExit: 0 };
    const h = gunplayOf(def).handling;
    return pair && pair.move !== 0 ? { move: akimboMove(h.move, pair), sprintExit: h.sprintExit } : h;
  }
  /** The shield on your off arm is raised now (the second trigger held: shared sim/offhand.ts), as last predicted. */
  shieldUp = false;
  /** Whether this input raises a shield with `held` in hand (the host's rule: shared sim/offhand.ts raisableShield). */
  shieldRaised(input, held) {
    if (!(input.buttons & BUTTON_ALT)) return false;
    const def = weaponByCode(held);
    if (!def || !def.offhand && !def.withShield) return false;
    return !!raisableShield(def, def.offhand ? [] : [...this.inventory.keys()].map((c) => weaponByCode(c)).filter((d) => !!d));
  }
  /** Same order as the server: move with the current boost, then count the boost down. `held`: the weapon in hand for it. */
  move(state, input, tick, live = false, held = this.held, pair = this.pairOf(held)) {
    if (this.platforms) {
      this.platforms.poseAt(tick);
      const ridden = this.platforms.carry(state.pos, tick);
      if (ridden) state = { ...state, pos: ridden };
    }
    if (this.iced) {
      if (this.speedTicks > 0) this.speedTicks--;
      return { ...state, velY: 0, vx: 0, vz: 0 };
    }
    const jet = this.jetFuel !== null && this.jetFuel >= JET.burn;
    const before = state;
    const raised = this.shieldRaised(input, held);
    if (live) this.shieldUp = raised;
    if (raised) input = { ...input, buttons: input.buttons & ~BUTTON_SPRINT };
    const pm = powerMove(this.power);
    let next = applyPads(this.pads, stepMovement(this.physics, this.collider, state, input, (this.speedTicks > 0 ? SPEED_BOOST : 1) * pm.speed * this.bodySpeed * this.statusSpeed, TICK_DT, this.traction(state.pos), { liquids: this.liquids, jet, ladders: this.ladders, scale: this.scale, jump: this.jump * pm.jump, stamina: this.stamina, gravity: this.gravity * pm.gravity, weaponMove: this.handling(held, pair).move * (raised ? SHIELD_RAISE_MOVE : 1), locomotion: locomotionOf(this.look()), ...this.gravityZones.length ? { gravityZones: this.gravityZones } : {}, ...this.airJumps ? { airJumps: this.airJumps } : {}, ...this.jetFuel !== null ? { jetpack: true } : {}, ...this.glider ? { glider: true } : {}, ...this.ziplines.length ? { ziplines: this.ziplines, team: this.team() } : {} }));
    const through = this.portals.length && next.zip === void 0 ? applyPortals(this.portals, before, next, this.portalOn, this.scale, bodyHeightOf(next, this.scale)) : null;
    if (through) {
      next = through.state;
      if (live) this.portalTurn += through.turn;
    }
    if (this.jetFuel !== null) this.jetFuel = stepJetFuel(this.jetFuel, !!next.jet);
    if (this.speedTicks > 0) this.speedTicks--;
    tickPowers(this.power);
    return next;
  }
  traction(pos) {
    for (const z of this.zones) {
      if (ZONE_KINDS[z[0]] === "oil" && zoneContains("oil", { x: z[1], y: z[2], z: z[3] }, z[4], pos)) return OIL_TRACTION;
    }
    return 1;
  }
  /**
   * Mirrors the server's trigger rules (semi-auto, burst, spin-up, heat,
   * reload interrupts, recoil and spray) so tracers, the HUD and the camera
   * match what will happen. Same order as Match.applyInputs.
   */
  predictFire(input) {
    const def = this.seatGun ?? this.weapon;
    const ammo = this.seatGun ? this.seatAmmo : this.inventory.get(this.held);
    const fireDown = (input.buttons & BUTTON_FIRE) !== 0;
    const pressed = input.buttons & ~this.prevButtons;
    this.prevButtons = input.buttons;
    if (!fireDown) this.semiLatch = false;
    if (!(input.buttons & BUTTON_ALT)) this.semiLatch2 = false;
    if (!def || !ammo) return [null, null];
    const paired = this.seatGun ? null : this.pairOf();
    const off = paired ? this.offs.get(this.held) : void 0;
    if ((this.reload || this.reload2) && (pressed & BUTTON_SPRINT && input.forward > 0 || pressed & BUTTON_USE)) this.cancelReload();
    if (input.buttons & BUTTON_RELOAD) {
      this.startReload();
      if (paired) this.startReloadOff();
    }
    const gp = gunplayWith(def, bracedMods(attachmentMods(def.id, myOpticsNow()), this.state.stance ?? 0));
    if (!this.seatGun && input.fireMode !== void 0 && def.fireModes) this.appliedModes.set(this.held, clampFireMode(def, input.fireMode));
    const firing = firingOf(def, this.seatGun ? 0 : this.appliedModes.get(this.held));
    const bottomless = this.power.bottomless > 0 && !this.seatGun;
    if (bottomless) {
      this.fillHeld(def, ammo, off);
      this.logGun(["fill"]);
      if (this.reload || this.reload2) this.cancelReload();
    } else if (!this.seatGun && this.feedHeld(def, ammo, off) && !this.combat.reloads && (this.reload || this.reload2)) this.cancelReload();
    if (!bottomless && !this.seatGun) this.logGun(["feed"]);
    stepAds(this.gun, gp.accuracy, !!(input.buttons & BUTTON_ZOOM) && !this.seatGun && !paired && !(this.state.roll && !this.mounted));
    const ready = (a) => this.seatGun ? a[0] : roundsReady(this.box(this.held, a));
    if (this.reload && !this.seatGun && this.fireCooldown === 0 && this.raiseTicks === 0) {
      const swing = def.kind === "melee" && (fireDown && !this.semiLatch || (pressed & BUTTON_MELEE) !== 0);
      const shoot = fireDown && !this.semiLatch && ready(ammo) > 0 || input.buttons & BUTTON_ALT && !fireDown && def.alt?.reload && ammo[2] >= def.alt.cost;
      if (swing || shoot) this.cancelReload(paired ? 1 : 0);
    }
    const first = this.trigger(def, ammo, input, fireDown, ready, firing, paired);
    const shot = first.shot;
    let fired = first.fired;
    let shot2 = null;
    if (paired && off) {
      const rounds = off.unchambered ? 0 : off.mag;
      const up = this.fireCooldown2 === 0 && this.raiseTicks === 0 && (input.buttons & BUTTON_ALT) !== 0 && !this.semiLatch2;
      if (this.reload2 && up && rounds > 0) this.cancelReload(2);
      if (up && this.reloadTicks2 === 0 && this.statusSpeed !== 0 && !this.unarmed && this.state.zip === void 0) {
        if (rounds === 0) this.startReloadOff();
        else {
          off.mag--;
          this.fireCooldown2 = firing.interval;
          this.semiLatch2 = firing.mode !== "auto";
          shot2 = this.primaryShot(def, input, [off.mag, ammo[1], 0, 0], firing, paired, true);
          shot2.off = true;
          fired = true;
        }
      }
    }
    if (!this.seatGun && this.statusSpeed !== 0 && !fired) {
      if (pressed & BUTTON_MELEE && !this.mounted && def.kind !== "melee" && (this.reload || this.reload2)) this.cancelReload();
      const armed = !this.unarmed && !(this.state.zip !== void 0 && !oneHanded(def));
      const timers = { reloadTicks: this.reloadTicks, fireCooldown: this.fireCooldown, raiseTicks: this.raiseTicks, burstLeft: this.burstLeft };
      if (armed && input.buttons & BUTTON_AUTO_RELOAD && autoReloadDue(def, this.box(this.held, ammo), timers, (input.buttons & BUTTON_SPRINT) !== 0 && input.forward > 0 || (input.buttons & BUTTON_MELEE) !== 0)) this.startReload();
      if (armed && paired && off && input.buttons & BUTTON_AUTO_RELOAD && autoReloadDue(def, this.offBox(off, ammo), { reloadTicks: this.reloadTicks2, fireCooldown: this.fireCooldown2, raiseTicks: this.raiseTicks, burstLeft: 0 }, (input.buttons & BUTTON_SPRINT) !== 0 && input.forward > 0 || (input.buttons & BUTTON_MELEE) !== 0)) this.startReloadOff();
    }
    if (!fired) recoilIdle(this.gun, firing.kick, gp.accuracy, firing.interval);
    if (bottomless) {
      this.fillHeld(def, ammo, off);
      this.logGun(["fill"]);
    } else if (!this.seatGun) {
      this.feedHeld(def, ammo, off);
      this.logGun(["feed"]);
    }
    return [shot, shot2];
  }
  /** Combat rules (as the server, Match: feedMagazine): unlimited ammo keeps the reserve full; reloads off feed the magazine. */
  feedHeld(def, ammo, off) {
    if (this.combat.reloads && this.combat.ammo !== "unlimited") return false;
    const w = { def, mag: ammo[0], reserve: ammo[1], unchambered: this.unchambered.has(this.held) || void 0, off: off ? { mag: off.mag, unchambered: off.unchambered || void 0 } : void 0 };
    if (!feedMagazine(w, this.combat)) return false;
    ammo[0] = w.mag;
    ammo[1] = w.reserve;
    if (!w.unchambered) this.unchambered.delete(this.held);
    if (off && w.off) {
      off.mag = w.off.mag;
      off.unchambered = !!w.off.unchambered;
    }
    return true;
  }
  /** Bottomless Mag: the held gun's magazine (and a second gun's) full, a round chambered (sim/powerups.ts fillMagazine). */
  fillHeld(def, ammo, off) {
    const w = { def, mag: ammo[0], unchambered: this.unchambered.has(this.held) || void 0, off: off ? { mag: off.mag, unchambered: off.unchambered || void 0 } : void 0 };
    if (!fillMagazine(w)) return;
    ammo[0] = w.mag;
    this.unchambered.delete(this.held);
    if (off && w.off) {
      off.mag = w.off.mag;
      off.unchambered = false;
    }
  }
  /** The trigger itself. `fired`: a primary round (or swing) went off, as the server counts it. */
  trigger(def, ammo, input, fireDown, ready, firing = firingOf(def), paired = null) {
    const none = { shot: null, fired: false };
    if (def.windupTicks) {
      const able = fireDown && this.raiseTicks === 0 && this.reloadTicks === 0 && ammo[3] < 100 && (def.magazine === 0 || ready(ammo) > 0);
      this.windup = able ? Math.min(def.windupTicks, this.windup + 1) : Math.max(0, this.windup - 2);
    }
    if (this.unarmed || this.state.zip !== void 0 && !this.seatGun && !oneHanded(def)) return none;
    if (this.burstLeft > 0) {
      if (--this.burstTimer > 0) return none;
      if (ready(ammo) === 0 || this.reloadTicks > 0 || this.statusSpeed === 0) {
        this.burstLeft = 0;
        return none;
      }
      ammo[0]--;
      if (!this.seatGun) this.logGun(["spend", 0, 1]);
      this.burstLeft--;
      this.burstTimer = this.burstEvery || (def.burst?.intervalTicks ?? 1);
      return { shot: this.primaryShot(def, input, ammo, firing), fired: true };
    }
    if (this.fireCooldown > 0 || this.raiseTicks > 0 && !this.seatGun || this.reloadTicks > 0 || this.statusSpeed === 0) return none;
    if (fireDown) {
      if (this.semiLatch || def.windupTicks && this.windup < def.windupTicks) return none;
      if (def.magazine > 0 && ready(ammo) === 0) {
        if (inHand(def)) this.semiLatch = true;
        else if (!this.seatGun) this.startReload();
        return none;
      }
      if (this.seatGun && this.seatShells !== null) {
        if (this.seatShells <= 0 || def.heat && ammo[3] >= 100) return none;
        this.seatShells--;
      }
      if (def.heat) {
        if (ammo[3] >= 100) return none;
        ammo[3] = Math.min(100, ammo[3] + def.heat.perShot * 100);
      }
      if (def.magazine > 0 && !inHand(def)) {
        ammo[0]--;
        if (!this.seatGun) this.logGun(["spend", 0, 1]);
      }
      this.fireCooldown = firing.interval;
      this.semiLatch = firing.mode !== "auto";
      if (firing.burst) {
        this.burstLeft = firing.burst.count - 1;
        this.burstTimer = this.burstEvery = firing.burst.intervalTicks;
      }
      if (def.windupResets) this.windup = 0;
      return { shot: this.primaryShot(def, input, ammo, firing, paired), fired: true };
    }
    if (input.buttons & BUTTON_ALT && def.alt) {
      const a = def.alt;
      const code = this.held;
      if (a.cooldownTicks && this.predTick < (this.altReady.get(code) ?? 0)) return none;
      if (a.ammo === "heat") {
        if (ammo[3] >= 100) return none;
        ammo[3] = Math.min(100, ammo[3] + a.cost);
        if (a.cooldownTicks) this.altReady.set(code, this.predTick + a.cooldownTicks);
        this.fireCooldown = a.fireIntervalTicks;
        return { shot: { def, ends: [], alt: true }, fired: false };
      }
      if (a.ammo === "own" ? ammo[2] < a.cost : ammo[0] < a.cost) {
        if ((a.ammo === "shared" || a.reload) && !this.seatGun) this.startReload();
        return none;
      }
      if (a.ammo === "own") ammo[2] -= a.cost;
      else ammo[0] -= a.cost;
      if (!this.seatGun) this.logGun(["spend", a.ammo === "own" ? 2 : 0, a.cost]);
      if (a.cooldownTicks) this.altReady.set(code, this.predTick + a.cooldownTicks);
      this.fireCooldown = a.fireIntervalTicks;
      const aim = this.shotAim(input);
      if (a.kick) recoilShot(this.gun, a.kick);
      if (a.kind !== "hitscan") return { shot: { def, ends: [], alt: true }, fired: false };
      return { shot: this.hitscanShot(def, aim, a.pellets ?? def.pellets, a.spread ?? def.spread, true, input.seq, SHOT_TRIGGER.alt, a.range), fired: false };
    }
    return none;
  }
  /** A primary round: spread from the gunplay model, then the recoil kick (as the server does in Match.fire). */
  primaryShot(def, input, ammo, firing, paired = null, off = false) {
    const gp = gunplayWith(def, bracedMods(attachmentMods(def.id, myOpticsNow()), this.state.stance ?? 0));
    const aim = this.shotAim(input);
    const run = this.prevPos ? Math.hypot(this.state.pos.x - this.prevPos.x, this.state.pos.z - this.prevPos.z) / TICK_DT / PLAYER.runSpeed : 0;
    const ctx = { run, airborne: !this.state.grounded, stance: STANCE_SPREAD[this.state.stance ?? 0] ?? 1 };
    let spread = !gp.accuracy ? def.spread * (paired ? def.pellets > 1 ? paired.pattern : paired.cone : 1) : paired ? akimboCone(paired, spreadOf(gp.accuracy, this.gun, ctx), def.pellets > 1 ? def.spread : 0) : shotCone(def, gp.accuracy, this.gun, ctx);
    if (gp.accuracy) spread += noScopeSpread(def.view.zoomFov, this.gun.ads);
    if (paired) recoilShot(this.gun, akimboKick(gp.kick, paired.kick));
    else if (def.kind !== "melee") recoilShot(this.gun, firing && firing.index > 0 ? firing.kick : gp.kick);
    if (def.kind !== "hitscan") return { def, ends: [] };
    const shot = this.hitscanShot(def, aim, def.pellets, spread, false, input.seq, off ? SHOT_TRIGGER.off : SHOT_TRIGGER.primary);
    if (gp.ballistic) shot.tracer = isTracer(gp.ballistic, this.rounds, ammo[0]);
    this.rounds++;
    return shot;
  }
  hitscanShot(def, aim, pellets, spread, alt, seq, trigger, reach = def.range) {
    const eye = this.eye;
    const ends = [];
    const times = [];
    const bal = alt ? null : gunplayOf(def).ballistic;
    const phys = bal ? bulletPhysics(bal, this.rules) : null;
    const along = viewDirection(aim.yaw, aim.pitch);
    for (let i = 0; i < pellets; i++) {
      const dir = shotSpreadDir(along, spread, shotRoll(seq, i, trigger));
      if (phys) {
        const t = traceBullet(eye, dir, phys, def.range, (o, d2, len) => this.physics.raycastHit(o, d2, len)?.dist ?? null);
        ends.push(t.end);
        times.push(t.time);
        continue;
      }
      const d = this.physics.raycastHit(eye, dir, reach)?.dist ?? reach;
      ends.push({ x: eye.x + dir.x * d, y: eye.y + dir.y * d, z: eye.z + dir.z * d });
    }
    return { def, ends, seq, ...alt ? { alt } : {}, ...phys ? { speed: phys.speed, times } : {} };
  }
  /** Server reconciliation. */
  reconcile(server, ack, me, serverTick) {
    const wasAlive = this.alive;
    this.alive = server.alive === 1;
    this.health = server.hp;
    this.armor = server.ar;
    this.pending = this.halted ? [] : this.pending.filter((i) => i.seq > ack);
    if (this.vehicle && me?.vp && me.vp[0] === this.vehicle.mount) this.vehicle.reconcile(me.vp, this.pending);
    if (me) {
      this.inventory = new Map(me.inv.map(([code, mag, reserve, alt, heat]) => [code, [mag, reserve, alt ?? 0, heat ?? 0]]));
      this.statusSpeed = (me.ms ?? 1e3) / 1e3;
      [this.bodySpeed, this.jump, this.stamina] = (me.bs ?? [1e3, 1e3, 1e3]).map((v) => v / 1e3);
      this.mounted = !!me.mo;
      this.seatAmmo = [0, 0, 0, me.mo?.[2] ?? 0];
      this.seatShells = me.mo?.[3] ?? null;
      this.throwable = me.gr ? { kind: THROWABLES[me.gr[0]] ?? "frag", count: me.gr[1] } : null;
      this.speedTicks = me.sp;
      this.damageTicks = me.dm;
      this.power = powersFromWire(me.px);
      this.jetFuel = me.jp ?? null;
      this.airJumps = me.cl ? CLASS_DEFS[CLASS_IDS[me.cl[0]] ?? "rocketeer"].airJumps ?? 0 : 0;
      this.glider = me.gl === 1;
      this.reloadTicks = Math.max(0, me.rl - this.pending.length);
      this.raiseTicks = Math.max(0, me.rs - this.pending.length);
      this.unchambered = new Set(me.uc ?? []);
      this.reload = me.rd && this.reloadTicks > 0 ? { kind: RELOAD_KINDS[me.rd[0]] ?? "tactical", t: me.rd[1] + this.pending.length, total: me.rd[2], stage: me.rd[3] } : null;
      this.reconcilePair(me, server.w, ack);
      for (const seq of this.gunLog.keys()) if (seq <= ack) this.gunLog.delete(seq);
      if (!this.offs.size && this.alive && !this.mounted) this.replayGun(me, server.w);
    }
    if (!wasAlive && this.alive) {
      this.gun = newGunState();
      this.rounds = 0;
      this.fireCooldown2 = 0;
      this.semiLatch2 = false;
    }
    const pendingSwitch = [...this.pending].reverse().find((i) => i.weapon && this.inventory.has(i.weapon))?.weapon;
    this.held = pendingSwitch ?? server.w;
    const before = this.state.pos;
    const beforeState = this.state;
    const sta = me?.sta;
    this.state = {
      pos: { x: server.p[0], y: server.p[1], z: server.p[2] },
      velY: server.vy,
      grounded: server.g === 1,
      ...server.vx || server.vz ? { vx: server.vx ?? 0, vz: server.vz ?? 0 } : {},
      ...server.sn ? { stance: server.sn } : {},
      ...server.ch ? { chute: server.ch } : {},
      ...server.dr ? { drop: true } : {},
      ...server.zl ? { zip: server.zl[0], zs: server.zl[1], zv: server.zl[2] } : {},
      // The sprint (a slide starts from one), a slide under way, the stamina moves' cooldown and the lean (sim/moves.ts).
      ...server.sr ? { sprint: true } : {},
      ...me?.mv?.[0] ? { slide: me.mv[0] } : {},
      ...me?.mv?.[1] ? { moveCd: me.mv[1] } : {},
      ...me?.mv?.[2] ? { dodge: me.mv[2], ...me.mv[3] ? { roll: true } : {} } : {},
      ...server.ln ? { lean: server.ln } : {},
      ...sta ? { ...sta[0] < 1e3 ? { stamina: sta[0] / 1e3 } : {}, ...sta[1] ? { rest: sta[1] } : {}, ...sta[2] ? { winded: true } : {} } : {},
      // Double jumps already used and whether jump was held, so a replay doesn't jump again.
      ...me?.cl && me.cl[4] & 3 ? { airJumps: me.cl[4] & 3 } : {},
      ...me?.cl && me.cl[4] & 4 ? { jumpHeld: true } : {}
    };
    let t = serverTick ?? this.predTick - this.pending.length;
    if (this.alive && !this.mounted) {
      let held = server.w;
      let raise = me ? me.rs : this.raiseTicks;
      let sprinted = this.sprintAfter.get(ack) ?? false;
      for (const input of this.pending) {
        if (input.weapon && input.weapon !== held && this.inventory.has(input.weapon)) {
          held = input.weapon;
          const def = weaponByCode(held);
          const pair = this.serverPair(held);
          raise = def && pair ? akimboRaise(def, pair) : def?.raiseTicks ?? 0;
        }
        const o = this.replayOffs.get(held);
        const applied = o ? this.pairInput(input, held, o, false) : input;
        this.state = this.move(this.state, applied, ++t, false, held, this.serverPair(held));
        if (raise > 0) raise--;
        if (sprinted && !this.state.sprint) raise = Math.max(raise, this.handling(held).sprintExit);
        if (this.state.roll) raise = Math.max(raise, rollRaise(this.state, this.handling(held).sprintExit));
        sprinted = !!this.state.sprint;
        this.sprintAfter.set(input.seq, sprinted);
      }
      if (me) this.raiseTicks = raise;
    } else t += this.pending.length;
    for (const seq of this.sprintAfter.keys()) if (seq < ack) this.sprintAfter.delete(seq);
    this.predTick = t;
    const err = distance(before, this.state.pos);
    if (this.haltFrom) {
      const from = this.haltFrom;
      this.haltFrom = null;
      const off = { x: from.x - this.state.pos.x, y: from.y - this.state.pos.y, z: from.z - this.state.pos.z };
      const far = Math.hypot(off.x, off.y, off.z);
      this.halt0 = this.alive && far > 1e-3 && far < 2 ? { off, at: performance.now(), ms: HALT_EASE_MS } : null;
      this.prevPos = null;
      return;
    }
    if (wasAlive && this.alive && err > 0.01) {
      this.corrections++;
      this.lastCorrection = err;
    }
    if (err >= SMOOTH_MIN_M) {
      const now = performance.now();
      const left = this.easeLeft(now);
      const off = { x: before.x - this.state.pos.x + (left?.x ?? 0), y: before.y - this.state.pos.y + (left?.y ?? 0), z: before.z - this.state.pos.z + (left?.z ?? 0) };
      if (wasAlive && smoothable(this, beforeState, err, Math.hypot(off.x, off.y, off.z))) {
        this.halt0 = { off, at: now, ms: SMOOTH_EASE_MS };
        this.smoothed++;
      } else if (this.halt0 && this.halt0.ms !== HALT_EASE_MS) this.halt0 = null;
    }
  }
  /** Second guns as the host has them at the acknowledged input (put away or out), stepped through the pending inputs in a replay. */
  replayOffs = /* @__PURE__ */ new Map();
  serverPair(code) {
    const o = this.replayOffs.get(code);
    const def = o && !o.away ? weaponByCode(code) : void 0;
    return def ? akimboOf(def) : null;
  }
  /**
   * The second guns and the second gun's reload from the host (PrivateState.ow, rl2, rd2). Magazines are the host's,
   * as the inventory's are; a second gun put away or brought out by inputs the host hasn't seen stays as predicted.
   */
  reconcilePair(me, serverHeld, ack) {
    const before = this.offs;
    if (this.pairShots.length) this.pairShots = this.pairShots.filter((p) => p[0] > ack);
    this.offs = /* @__PURE__ */ new Map();
    this.replayOffs = /* @__PURE__ */ new Map();
    for (const [code, mag, flags] of me.ow ?? []) {
      const away = ((flags ?? 0) & 2) !== 0;
      this.replayOffs.set(code, { away });
      let now = away;
      let held = serverHeld;
      for (const i of this.pending) {
        if (i.weapon && i.weapon !== held && this.inventory.has(i.weapon)) held = i.weapon;
        if (held === code && i.fireMode !== void 0) now = i.fireMode === 1;
      }
      this.offs.set(code, { mag, unchambered: ((flags ?? 0) & 1) !== 0, away: now });
      if (!before.has(code) && code === this.held && !now) this.pairOut(code, this.pending.length);
    }
    if (!this.offs.size) {
      this.pairShots.length = 0;
      this.reload2 = null;
      this.reloadTicks2 = 0;
      return;
    }
    for (const [, code, first2, second2] of this.pairShots) {
      const ammo = this.inventory.get(code);
      const o = this.offs.get(code);
      if (!ammo || !o || code !== serverHeld) continue;
      if (first2 && me.rl === 0) ammo[0] = Math.max(0, ammo[0] - first2);
      if (second2 && !me.rl2) o.mag = Math.max(0, o.mag - second2);
    }
    const rd2 = me.rd2 && (me.rl2 ?? 0) > 0 ? me.rd2 : null;
    const second = rd2 ? { kind: RELOAD_KINDS[rd2[0]] ?? "tactical", t: rd2[1], total: rd2[2], stage: rd2[3] } : null;
    if (!second) {
      this.reload2 = null;
      this.reloadTicks2 = 0;
      return;
    }
    const first = me.rd && me.rl > 0 ? { kind: RELOAD_KINDS[me.rd[0]] ?? "tactical", t: me.rd[1], total: me.rd[2], stage: me.rd[3] } : null;
    const main = this.inventory.get(serverHeld)?.[0] ?? 0;
    const turn2 = pairReloadTurn(first, second, main, this.offs.get(serverHeld)?.mag ?? 0);
    const n = this.pending.length;
    if (turn2 === 2) {
      second.t += n;
      this.reloadTicks2 = Math.max(0, me.rl2 - n);
      this.reload2 = this.reloadTicks2 > 0 ? second : null;
      this.reload = first;
      this.reloadTicks = first ? me.rl : 0;
    } else {
      this.reload2 = second;
      this.reloadTicks2 = me.rl2;
    }
  }
  get pendingCount() {
    return this.pending.length;
  }
}
function smoothable(p, before, err, drawn) {
  if (!p.alive || p.mounted || p.stopped || p.vehicle) return false;
  if (err >= SMOOTH_MAX_M || drawn >= SMOOTH_MAX_M * 2) return false;
  for (const s of [before, p.state]) if (s.climb || s.zip !== void 0 || s.chute || s.drop) return false;
  return true;
}
const SPRINT_AFTER_FIRE_TICKS = 30;
const SPRINT_AFTER_CYCLE_TICKS = 15;
class TriggerLatch {
  /** Ticks left before a held sprint counts again. */
  rest = 0;
  /** A pull made while the gun was coming up, held until it is up. */
  buffered = false;
  /** The same for the second trigger of a pair. */
  buffered2 = false;
  /**
   * One tick's buttons, as sent. `raising`: the gun isn't up yet (LocalPlayer.raiseTicks > 0); `sprinting`: this
   * tick starts in a sprint (a pull now ends it and starts the exit time); `cycleTicks`: the held gun's fire interval;
   * `paired`: a pair is in hand, so BUTTON_ALT is the second gun's trigger.
   */
  apply(buttons, raising, sprinting, cycleTicks = 0, paired = false) {
    let b = buttons;
    if (b & BUTTON_FIRE && (raising || sprinting)) this.buffered = true;
    if (this.buffered) {
      b |= BUTTON_FIRE;
      if (!raising && !sprinting) this.buffered = false;
    }
    if (!paired) this.buffered2 = false;
    else {
      if (b & BUTTON_ALT && (raising || sprinting)) this.buffered2 = true;
      if (this.buffered2) {
        b |= BUTTON_ALT;
        if (!raising && !sprinting) this.buffered2 = false;
      }
    }
    if (b & BUTTON_FIRE || paired && b & BUTTON_ALT) this.rest = Math.max(SPRINT_AFTER_FIRE_TICKS, cycleTicks + SPRINT_AFTER_CYCLE_TICKS);
    else if (this.rest > 0) this.rest--;
    if (this.rest > 0) b &= ~BUTTON_SPRINT;
    return b;
  }
  /** A new life, a seat or a match: nothing carried over. */
  reset() {
    this.rest = 0;
    this.buffered = this.buffered2 = false;
  }
}
const SHOT_SPREAD_MAX = 0.05;
function shotDelay(behind, frameTime) {
  const budget = Math.min(SHOT_SPREAD_MAX, Math.max(0, frameTime - TICK_DT));
  return Math.max(0, budget - Math.max(0, behind));
}
function predictVehicles() {
  try {
    return new URLSearchParams(globalThis.location?.search ?? "").get("vehiclepredict") !== "0";
  } catch {
    return true;
  }
}
const SNAP = 6;
const slerp$1 = (a, b, k) => {
  let d = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w;
  const s = d < 0 ? -1 : 1;
  d *= s;
  const q = { x: a.x + (s * b.x - a.x) * k, y: a.y + (s * b.y - a.y) * k, z: a.z + (s * b.z - a.z) * k, w: a.w + (s * b.w - a.w) * k };
  const l = Math.hypot(q.x, q.y, q.z, q.w) || 1;
  return { x: q.x / l, y: q.y / l, z: q.z / l, w: q.w / l };
};
class VehiclePrediction {
  constructor(mount, def, setup, physics, body, wire) {
    this.mount = mount;
    this.def = def;
    this.setup = setup;
    this.physics = physics;
    const rapier = rigidWireRapier(wire);
    this.probe = rapier ? null : physics.createChassisProbe(setup.probeR, setup.probeHalf);
    this.chassis = rapier ? physics.createChassisBody(setup.hullPoints, setup.hullBorder, setup.com, [1 / setup.invI[0], 1 / setup.invI[1], 1 / setup.invI[2]], setup.hullFriction) : null;
    this.world = physics.chassisWorld(this.probe, body, this.chassis ?? void 0);
    this.state = rigidFromWire(setup, wire);
    this.prev = cloneRigid(this.state);
  }
  mount;
  def;
  setup;
  physics;
  state;
  /** The state a tick before, to draw between the two. */
  prev;
  /** The drawn correction still to fade: position (m) and orientation (what the drawn one is turned from the true). */
  errPos = { x: 0, y: 0, z: 0 };
  errRot = { x: 0, y: 0, z: 0, w: 1 };
  world;
  /** The hull: a Rapier body (driving physics 4, as the host's), or the capsule the step sweeps (`?drive=own` hosts). */
  probe;
  chassis;
  /** Corrections taken (count, and the largest and last in metres), for the net lab and browser tests. */
  corrections = 0;
  lastCorrection = 0;
  worstCorrection = 0;
  dispose() {
    if (this.probe) this.physics.removeCollider(this.probe);
    if (this.chassis) this.physics.removeChassisBody(this.chassis);
  }
  /** One predicted tick with this input (as the host turns it into the drive: Match.applyInputs). */
  step(input) {
    this.prev = cloneRigid(this.state);
    this.advance(this.state, input);
  }
  advance(s, input) {
    const yaw = yawPitchRoll(s.q).yaw;
    const right = input.buttons & BUTTON_STEER_LOOK ? lookSteer(input.right, input.yaw, yaw, rigidSpeeds(s).forward) : input.right;
    stepRigid(s, this.setup, this.world, { forward: input.forward, right, brake: !!(input.buttons & BUTTON_JUMP), piloted: true }, TICK_DT);
  }
  /** The host's state (PrivateState.vp), with the inputs it hasn't seen yet stepped again on top. */
  reconcile(wire, pending) {
    const fresh = rigidFromWire(this.setup, wire);
    if (!fresh) return;
    const before = this.state;
    let prev = cloneRigid(fresh);
    for (const input of pending) {
      prev = cloneRigid(fresh);
      this.advance(fresh, input);
    }
    const d = { x: before.pos.x - fresh.pos.x, y: before.pos.y - fresh.pos.y, z: before.pos.z - fresh.pos.z };
    const err = Math.hypot(d.x, d.y, d.z);
    this.state = fresh;
    this.prev = pending.length ? prev : cloneRigid(fresh);
    if (err > SNAP) {
      this.errPos = { x: 0, y: 0, z: 0 };
      this.errRot = { x: 0, y: 0, z: 0, w: 1 };
      return;
    }
    this.errPos = { x: this.errPos.x + d.x, y: this.errPos.y + d.y, z: this.errPos.z + d.z };
    const b = mul(this.errRot, before.q);
    this.errRot = mul(b, conj(fresh.q));
    if (err > 0.01) {
      this.corrections++;
      this.lastCorrection = err;
      this.worstCorrection = Math.max(this.worstCorrection, err);
    }
  }
  /** Let the correction fade by `dt` seconds (once a frame). */
  fade(dt) {
    const k = Math.exp(-10 * dt);
    this.errPos = { x: this.errPos.x * k, y: this.errPos.y * k, z: this.errPos.z * k };
    this.errRot = slerp$1({ x: 0, y: 0, z: 0, w: 1 }, this.errRot, k);
  }
  /** The pose to draw, `alpha` of the way from the last tick to this one, the fading correction on top. */
  pose(alpha) {
    const a = Math.max(0, Math.min(1, alpha));
    const p = this.prev;
    const s = this.state;
    const pos = { x: p.pos.x + (s.pos.x - p.pos.x) * a + this.errPos.x, y: p.pos.y + (s.pos.y - p.pos.y) * a + this.errPos.y, z: p.pos.z + (s.pos.z - p.pos.z) * a + this.errPos.z };
    const q = mul(this.errRot, slerp$1(p.q, s.q, a));
    const { yaw, pitch, roll } = yawPitchRoll(q);
    return { pos, yaw, pitch, roll, steer: s.steer, comp: s.comp.map((c, i) => (p.comp[i] ?? c) + (c - (p.comp[i] ?? c)) * a), speed: rigidSpeeds(s).forward };
  }
  /** Where a point of the vehicle (its frame) is in the predicted state now. */
  point(o) {
    const d = rotate(this.state.q, { x: o[0], y: o[1], z: o[2] });
    return { x: this.state.pos.x + d.x, y: this.state.pos.y + d.y, z: this.state.pos.z + d.z };
  }
}
function mul(a, b) {
  return {
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w
  };
}
function conj(q) {
  return { x: -q.x, y: -q.y, z: -q.z, w: q.w };
}
const VOICE_LINES = Object.keys(ownerAudio.announcer);
const DISABLED_LINES = new Set(
  Object.entries(ownerAudio.announcer).filter(([, v]) => v.disabled).map(([id]) => id)
);
const ACTIVE_LINES = VOICE_LINES.filter((id) => !DISABLED_LINES.has(id));
let voiceAsked = false;
function loadVoiceLines(audio) {
  if (voiceAsked) return;
  voiceAsked = true;
  audio.onUnlock(
    () => void audio.load().then(() => {
      const go = () => {
        const ctx = audio.context;
        if (!ctx) return;
        for (const id of ACTIVE_LINES) {
          void fetch(versioned(`${"/"}voice/${id}.ogg`)).then((res) => res.ok ? res.arrayBuffer() : Promise.reject(new Error(`${res.status}`))).then((data) => ctx.decodeAudioData(data)).then(
            (buf) => {
              audio.voice.set(id, buf);
              audio.stats.voice++;
            },
            (err) => {
              audio.stats.voiceFailed++;
              console.warn(`announcer line ${id} failed to load`, err);
            }
          );
        }
      };
      if (typeof requestIdleCallback === "function") requestIdleCallback(go, { timeout: 4e3 });
      else setTimeout(go, 1e3);
    })
  );
}
const PRIORITY = { flow: 0, objective: 1, multi: 2, streak: 3, special: 4, hype: 5 };
const COOLDOWN = 2.5;
const BREATH = 0.3;
const MULTI_KILL_WINDOW$1 = 4;
const BLAST_WINDOW = 0.25;
const DOME_SHOT_RANGE = 40;
const STALE = { flow: 8, objective: 5, multi: 3, streak: 3.5, special: 3.5, hype: 4 };
const HYPE_CHANCE = 1 / 2;
const HYPE_GAP = 8;
const HYPE_BEAT = 0.8;
const LEAD_GAP = 60;
const HYPE_LINES = ["this_is_wild", "incredible", "can_you_believe_it", "i_freakin_love_it", "did_you_see_that", "give_me_more"];
const STREAK_LINES = /* @__PURE__ */ new Map([
  [3, "give_me_more"],
  [5, "killing_spree"],
  [7, "this_is_wild"],
  [10, "eviscerator"],
  [12, "can_you_believe_it"],
  [15, "never_stop"],
  [20, "server_overload"],
  [25, "mega_kill"]
]);
const FILL_LINES = HYPE_LINES.filter((l) => ![...STREAK_LINES.values()].includes(l));
const HEADSHOT_LINES = ["headshot", "brain_cave", "dome_shot"];
class Announcer {
  constructor(out, me, rng = Math.random) {
    this.out = out;
    this.me = me;
    this.rng = rng;
  }
  out;
  me;
  rng;
  queue = [];
  /** When the next line may start, and when the last one ends. */
  freeAt = 0;
  lastEnd = 0;
  lastHypeAt = -Infinity;
  lastHype = null;
  headshotTurn = 0;
  /** Your kills this life, your kills in the current chain, deaths since your last kill. */
  life = 0;
  chain = 0;
  chainAt = -Infinity;
  chainExplosive = false;
  /** This life: the longest chain announced, and every line said for its kills (none is said twice in a life). */
  bestChain = 0;
  lifeLines = /* @__PURE__ */ new Set();
  /** Whether the last line heard was a hype line (two never come back to back). */
  lastWasHype = false;
  blastKills = 0;
  blastKey = null;
  blastAt = -Infinity;
  dryDeaths = 0;
  /** Everyone's kills this life (for "Later, gator": you end a streak of 5 or more). */
  lives = /* @__PURE__ */ new Map();
  /** Once a match. */
  saidOneMinute = false;
  saidTenLeft = false;
  fightAt = -Infinity;
  lastTime = null;
  leading = null;
  leadAt = -Infinity;
  lastAliveRound = null;
  /** Lines said, for tests. */
  said = [];
  /** A new match (or rejoining): forget the last one's counts. */
  reset() {
    this.queue = [];
    this.life = this.chain = this.blastKills = this.dryDeaths = 0;
    this.chainAt = this.blastAt = -Infinity;
    this.newLife();
    this.lives.clear();
    this.saidOneMinute = this.saidTenLeft = false;
    this.lastTime = null;
    this.leading = null;
    this.lastAliveRound = null;
  }
  // ------------------------------------------------------------ the queue
  push(what, prio, group, now) {
    this.queue = this.queue.filter((p) => p.group !== group);
    this.queue.push({ what, prio, group, at: now });
  }
  line(line, prio, now, group = line) {
    if (DISABLED_LINES.has(line)) return;
    this.push({ line }, prio, group, now);
  }
  /** A Kenney announcer sound through the same queue (win, lose, tie: lines the owner's set has no match for). */
  sound(id, prio, now, group = id) {
    this.push({ sound: id }, prio, group, now);
  }
  /** Call every frame: say the most important waiting line once the last one is done. */
  update(now) {
    this.queue = this.queue.filter((p) => now - p.at <= STALE[p.prio]);
    if (!this.queue.length || now < this.freeAt) return;
    this.queue.sort((a, b) => PRIORITY[a.prio] - PRIORITY[b.prio] || a.at - b.at);
    const next = this.queue[0];
    if (next.prio === "hype" && now < this.lastEnd + HYPE_BEAT) return;
    this.queue.shift();
    if (next.prio === "hype" && this.lastWasHype) return;
    let secs;
    if ("line" in next.what) {
      secs = this.out.speak(next.what.line);
      if (secs === null) {
        const fb = FALLBACKS[next.what.line];
        secs = fb ? this.out.sound(fb) : null;
      }
      if (secs !== null) this.said.push(next.what.line);
    } else {
      secs = this.out.sound(next.what.sound);
      if (secs !== null) this.said.push(next.what.sound);
    }
    if (secs === null) return;
    this.lastWasHype = next.prio === "hype";
    this.lastEnd = now + secs;
    this.freeAt = Math.max(now + COOLDOWN, this.lastEnd + BREATH);
  }
  /** What waits to be said (tests). */
  waiting() {
    return this.queue.map((p) => "line" in p.what ? p.what.line : p.what.sound);
  }
  // ------------------------------------------------------------ match flow
  /** The start countdown's seconds left: "3, 2, 1, FIGHT!" begins at 3 so its "FIGHT" lands on the start. */
  countdown(secondsLeft, now) {
    if (secondsLeft !== 3 || now - this.fightAt < 6) return false;
    const secs = this.out.speak("fight_321");
    if (secs === null) return false;
    this.said.push("fight_321");
    this.fightAt = now;
    this.queue = this.queue.filter((p) => p.group !== "fight");
    this.lastEnd = now + secs;
    this.freeAt = Math.max(now + COOLDOWN, this.lastEnd + BREATH);
    return true;
  }
  /** The match or a round started (Fight!): the countdown's line if it hasn't just been said. */
  started(now) {
    if (now - this.fightAt < 6) return;
    this.fightAt = now;
    this.line("fight_321", "flow", now, "fight");
  }
  /** Each snapshot while playing: the match clock (seconds; 0 when there is none). */
  clock(timeLeft, now) {
    const before = this.lastTime;
    this.lastTime = timeLeft;
    if (this.saidOneMinute || before === null || timeLeft <= 0) return;
    if (before > 60 && timeLeft <= 60 && timeLeft > 45) {
      this.saidOneMinute = true;
      this.line("one_minute_left", "flow", now);
    }
  }
  /**
   * Each snapshot while playing: the leader's score (the leading team's in team modes), the score limit (0: none),
   * and whether you (FFA) or your team lead outright.
   */
  scores(leader, limit, iLead, now) {
    if (!this.saidTenLeft && limit >= 20 && leader >= limit - 10 && leader < limit) {
      this.saidTenLeft = true;
      this.line("ten_kills_left", "flow", now);
    }
    const was = this.leading;
    this.leading = iLead;
    if (was === false && iLead && leader > 0 && now - this.leadAt >= LEAD_GAP) {
      this.leadAt = now;
      this.line("hail_to_the_cheet", "special", now);
    }
  }
  /** A Breakthrough or Bomb round's end, by side. */
  sideWon(attackers, now) {
    this.line(attackers ? "attackers_win" : "defenders_win", "flow", now, "round");
  }
  /** The match is over: you top the board (the long line), and the next map loads after the scoreboard. */
  matchOver(topScorer2, nextMap, now) {
    if (topScorer2) this.line("this_is_my_rifle", "flow", now);
    if (nextMap) this.line("next_in_queue", "flow", now + 0.01);
  }
  // ------------------------------------------------------------ objectives (heard by all)
  flag(action, now) {
    const line = { take: "flag_taken", drop: "flag_dropped", return: "flag_returned", capture: "flag_captured" }[action];
    this.line(line, "objective", now, "flag");
  }
  bomb(action, now) {
    this.line(action === "plant" ? "bomb_planted" : "bomb_disarmed", "objective", now, "bomb");
  }
  /** Elimination rounds: you're the last one standing on your team (once a round). */
  lastAlive(round2, now) {
    if (this.lastAliveRound === round2) return;
    this.lastAliveRound = round2;
    this.line("timmy", "objective", now);
  }
  /** Roulette: your life rolled the jackpot. */
  jackpot(now) {
    this.line("tree_fiddy", "special", now);
  }
  // ------------------------------------------------------------ kills (yours only)
  kill(k, now) {
    const me = this.me();
    const victimStreak = this.lives.get(k.victim) ?? 0;
    this.lives.delete(k.victim);
    if (k.killer !== null && k.killer !== k.victim) {
      if (k.tk) this.lives.delete(k.killer);
      else this.lives.set(k.killer, (this.lives.get(k.killer) ?? 0) + 1);
    }
    if (k.victim === me) {
      this.life = 0;
      this.chain = 0;
      this.newLife();
      if (++this.dryDeaths >= 3) {
        this.dryDeaths = 0;
        this.line("irate_now", "special", now);
      }
      return;
    }
    if (k.killer !== me) return;
    if (k.tk) {
      this.life = 0;
      this.chain = 0;
      this.newLife();
      return;
    }
    this.dryDeaths = 0;
    this.life++;
    if (now - this.chainAt <= MULTI_KILL_WINDOW$1) {
      this.chain++;
      this.chainExplosive &&= !!k.explosive;
    } else {
      this.chain = 1;
      this.chainExplosive = !!k.explosive;
    }
    this.chainAt = now;
    if (k.explosive && k.blast && k.blast === this.blastKey && now - this.blastAt <= BLAST_WINDOW) this.blastKills++;
    else this.blastKills = k.explosive ? 1 : 0;
    this.blastKey = k.explosive ? k.blast ?? null : null;
    this.blastAt = now;
    let said = false;
    const multi = this.multiLine();
    if (multi) {
      this.lifeLine(multi, "multi", now, "multi");
      said = true;
    }
    const streak = STREAK_LINES.get(this.life);
    if (streak && !this.lifeLines.has(streak)) {
      this.lifeLine(streak, "streak", now, "streak");
      said = true;
    }
    const special = victimStreak >= 5 ? "later_gator" : k.explosive && k.victimAnimal ? "blew_up_a_dog" : k.melee ? "twist_his_eggplant" : k.headshot ? this.headshotLine(k.distance) : null;
    if (special && !DISABLED_LINES.has(special)) {
      this.line(special, "special", now, "special");
      said = true;
    }
    if (!said && this.life >= 2 && now - this.lastHypeAt >= HYPE_GAP && this.rng() < HYPE_CHANCE) {
      const pool = FILL_LINES.filter((l) => l !== this.lastHype);
      this.lastHypeAt = now;
      this.lastHype = pool[Math.floor(this.rng() * pool.length)] ?? pool[0];
      this.line(this.lastHype, "hype", now, "hype");
    }
  }
  /** A new life (or a new match): the spree, its best chain and the lines it said start again. */
  newLife() {
    this.bestChain = 0;
    this.lifeLines.clear();
  }
  /** A line about this life's spree: remembered, so it isn't said again before you die. */
  lifeLine(line, prio, now, group) {
    this.lifeLines.add(line);
    this.line(line, prio, now, group);
  }
  /**
   * The chain's line, if it is news: a chain longer than any announced this life (Double and Triple once a life at
   * most), never a line this life has said already; four or more from one blast is Server overload, once a life.
   */
  multiLine() {
    const n = this.chain;
    if (this.blastKills >= 4 && !this.lifeLines.has("server_overload")) {
      this.bestChain = Math.max(this.bestChain, n);
      return "server_overload";
    }
    if (n < 2 || n <= this.bestChain) return null;
    let line = n >= 8 ? "server_overload" : n >= 6 ? "mega_kill" : n === 5 ? "multi_kill" : n === 4 ? "quadra_kill" : n === 3 ? "triple_kill" : "double_kill";
    if ((n === 2 || n === 3) && this.chainExplosive && !this.lifeLines.has("mr_boombastic")) line = "mr_boombastic";
    if (this.lifeLines.has(line)) return null;
    this.bestChain = n;
    return line;
  }
  headshotLine(distance2) {
    if (distance2 !== null && distance2 !== void 0 && distance2 >= DOME_SHOT_RANGE) return "dome_shot";
    const line = HEADSHOT_LINES[this.headshotTurn % HEADSHOT_LINES.length];
    this.headshotTurn++;
    return line;
  }
}
const FALLBACKS = {
  fight_321: "announce.fight",
  double_kill: "announce.multikill",
  triple_kill: "announce.multikill",
  quadra_kill: "announce.multikill",
  multi_kill: "announce.multikill",
  mega_kill: "announce.multikill",
  server_overload: "announce.multikill",
  mr_boombastic: "announce.multikill"
};
function topScorer(scores, slot) {
  const mine = scores.find((x) => x.s === slot)?.k ?? 0;
  return mine > 0 && scores.every((x) => x.s === slot || x.k < mine);
}
const ACTIVE_MAX = 6;
const ACTIVE_REACH = 45;
const NOTE_MS = 900;
function activeSoundIds() {
  const out = /* @__PURE__ */ new Set();
  for (const k of ZONE_KINDS) {
    const s = zoneActiveSound(k, 0);
    if (s) out.add(s);
  }
  const lyingDefault = activeSoundOf(void 0, "lying");
  if (lyingDefault) out.add(lyingDefault);
  for (const w of Object.values(CORE_WEAPONS)) {
    const s = activeSoundOf(w.view.activeSound, activeSoundUse(w.projectile, w.alt?.projectile));
    if (s) out.add(s);
  }
  for (const t of Object.values(THROWABLE_DEFS)) {
    const s = activeSoundOf(t.activeSound, activeSoundUse(t.projectile));
    if (s) out.add(s);
  }
  return out;
}
let lying = null;
function lyingSounds() {
  if (lying) return lying;
  const byVisual = /* @__PURE__ */ new Map();
  const add2 = (visual, s) => byVisual.set(visual, [...byVisual.get(visual) ?? [], s]);
  for (const w of Object.values(CORE_WEAPONS)) {
    if (!w.projectile) continue;
    const use = activeSoundUse(w.projectile, w.alt?.projectile);
    add2(w.projectile.visual, use === "lying" ? activeSoundOf(w.view.activeSound, use) : null);
  }
  for (const t of Object.values(THROWABLE_DEFS)) {
    const use = activeSoundUse(t.projectile);
    add2(t.projectile.visual, use === "lying" ? activeSoundOf(t.activeSound, use) : null);
  }
  lying = /* @__PURE__ */ new Map();
  for (const [visual, sounds] of byVisual) if (sounds.length === 1 && sounds[0]) lying.set(PROJECTILE_VISUALS.indexOf(visual), sounds[0]);
  return lying;
}
class LoopSet {
  constructor(audio) {
    this.audio = audio;
  }
  audio;
  playing = /* @__PURE__ */ new Map();
  /** `want`: key -> what should play there this frame. */
  sync(want, now, fadeOut = 0.4) {
    for (const [key, p] of this.playing) {
      const w = want.get(key);
      if (w && w.id === p.id && !!w.at === p.positioned) continue;
      p.h?.stop(fadeOut);
      this.playing.delete(key);
    }
    for (const [key, w] of want) {
      let p = this.playing.get(key);
      if (!p) {
        p = { id: w.id, h: null, noted: 0, positioned: !!w.at };
        this.playing.set(key, p);
      }
      if (!p.h || p.h.stopped) {
        p.h = this.audio.loop(w.id, { ...w.at ? { at: w.at } : {}, gain: w.gain, rate: w.rate ?? 1, fadeIn: w.fadeIn ?? 0.3 });
        if (p.h) p.noted = now;
        continue;
      }
      p.h.set({ ...w.at ? { at: w.at } : {}, gain: w.gain, ...w.rate !== void 0 ? { rate: w.rate } : {} });
      if (this.audio.note && now - p.noted >= NOTE_MS) {
        p.noted = now;
        this.audio.note(w.id, w.at);
      }
    }
  }
  stop(fade = 0.3) {
    for (const p of this.playing.values()) p.h?.stop(fade);
    this.playing.clear();
  }
}
class ActiveSounds {
  loops;
  constructor(audio) {
    this.loops = new LoopSet(audio);
  }
  get count() {
    return this.loops.playing.size;
  }
  update(zones, shells, ear, now) {
    const near = [];
    for (const z of zones ?? []) {
      const kind = ZONE_KINDS[z[0]];
      if (!kind) continue;
      const id = zoneActiveSound(kind, z[6]);
      if (!id) continue;
      const at = { x: z[1], y: z[2] + (kind === "singularity" ? 0 : 0.3), z: z[3] };
      const d = Math.hypot(at.x - ear.x, at.y - ear.y, at.z - ear.z);
      if (d > ACTIVE_REACH) continue;
      const size = kind === "fire" ? Math.min(1.25, Math.max(0.6, z[4] / 3)) : 1;
      near.push({ key: `z${z[0]}:${Math.round(z[1] * 10)}:${Math.round(z[3] * 10)}`, id, at, d, gain: size * Math.min(1, Math.max(0, z[5]) / 0.5) });
    }
    if (shells?.size) {
      const sounds = lyingSounds();
      for (const [pid, s] of shells) {
        const id = sounds.get(s[3]);
        if (!id) continue;
        const at = { x: s[0], y: s[1], z: s[2] };
        const d = Math.hypot(at.x - ear.x, at.y - ear.y, at.z - ear.z);
        if (d <= ACTIVE_REACH) near.push({ key: `p${pid}`, id, at, d, gain: 1 });
      }
    }
    near.sort((a, b) => a.d - b.d);
    const want = /* @__PURE__ */ new Map();
    for (const n of near.slice(0, ACTIVE_MAX)) want.set(n.key, { id: n.id, at: n.at, gain: n.gain, fadeIn: n.id === "loop.pull" ? 0.15 : 0.35 });
    this.loops.sync(want, now);
  }
  stop() {
    this.loops.stop(0.2);
  }
}
const ENGINE_SOUNDS = ["vehicle.engine.car", "vehicle.engine.heavy", "vehicle.engine.hover", "vehicle.engine.flyer"];
function engineSoundOf(def) {
  const v = def.vehicle;
  if (v?.fly) return "vehicle.engine.flyer";
  if (v?.hover) return "vehicle.engine.hover";
  if (def.turret || (v?.mass ?? 0) >= 3) return "vehicle.engine.heavy";
  return "vehicle.engine.car";
}
function engineVoice(sound, pace) {
  const p = Math.max(0, Math.min(1, pace));
  const [lo, span] = sound === "vehicle.engine.heavy" ? [0.8, 0.45] : sound === "vehicle.engine.flyer" ? [0.9, 0.35] : sound === "vehicle.engine.hover" ? [0.9, 0.5] : [0.85, 0.6];
  return { rate: lo + p * span, gain: 0.6 + p * 0.5 };
}
const ENGINE_OTHERS = 2;
const ENGINE_REACH = 60;
class EngineSounds {
  loops;
  constructor(audio) {
    this.loops = new LoopSet(audio);
  }
  get count() {
    return this.loops.playing.size;
  }
  update(mounts, mine, ear, now) {
    const running = [];
    for (const m of mounts) {
      if (!m.alive || m.def.kind !== "vehicle" || !m.seats.some((s) => s >= 0)) continue;
      const d = m.index === mine ? -1 : Math.hypot(m.shown.pos.x - ear.x, m.shown.pos.y - ear.y, m.shown.pos.z - ear.z);
      if (d <= ENGINE_REACH) running.push({ m, d });
    }
    running.sort((a, b) => a.d - b.d);
    const want = /* @__PURE__ */ new Map();
    for (const { m, d } of running.slice(0, mine === null ? ENGINE_OTHERS : ENGINE_OTHERS + 1)) {
      const id = engineSoundOf(m.def);
      const pace = Math.hypot(m.vel.x, m.vel.z) / (m.def.vehicle?.maxSpeed || 25);
      const { rate, gain } = engineVoice(id, pace);
      want.set(`${m.index}${d < 0 ? "me" : ""}`, { id, ...d < 0 ? {} : { at: { x: m.shown.pos.x, y: m.shown.pos.y + 0.6, z: m.shown.pos.z } }, gain: d < 0 ? gain * 0.8 : gain, rate, fadeIn: 0.4 });
    }
    this.loops.sync(want, now, 0.6);
  }
  stop() {
    this.loops.stop(0.3);
  }
}
const INDOOR_OUTDOOR_LEFT = 0.15;
class AmbienceBed {
  loops;
  id;
  /** The map's indoor bed (`ambience.indoor.<id>`; map format v59), null: none. */
  indoorId;
  /** The levels it last played at (tests, the e2e flow): the outdoor bed's and the indoor bed's. */
  outdoorGain = 0;
  indoorGain = 0;
  constructor(audio, map) {
    this.loops = new LoopSet(audio);
    const bed = ambienceFor(map);
    this.id = bed ? `ambience.${bed}` : null;
    const indoor = indoorAmbienceFor(map);
    this.indoorId = indoor ? `ambience.indoor.${indoor}` : null;
  }
  /** The beds this map plays (to load with the match). */
  get ids() {
    return [this.id, this.indoorId].filter((i) => !!i);
  }
  /**
   * How loud the outdoor bed plays for a weather and shelter (0 in the open, 1 under a roof): a third lower under a
   * roof; with an indoor bed (`indoorBed`), down to INDOOR_OUTDOOR_LEFT of itself, the indoor one fading in instead.
   */
  static level(w, shelter, indoorBed = false) {
    const covered = w ? Math.max(w.fall === "rain" ? w.amount : 0, w.wind * 0.7) : 0;
    const s = Math.max(0, Math.min(1, shelter));
    return (1 - covered * 0.45) * (1 - s * (indoorBed ? 1 - INDOOR_OUTDOOR_LEFT : 0.35));
  }
  /** `shelter`: the weather's roof test (rain and snow only); `indoor`: the listener's indoor level (audio/roomEcho.ts ListenerRoom, 0-1, eased over a second). */
  update(w, shelter, indoor, now) {
    const inside = Math.max(0, Math.min(1, indoor));
    const want = /* @__PURE__ */ new Map();
    this.outdoorGain = this.id ? AmbienceBed.level(w, Math.max(shelter, inside), !!this.indoorId) : 0;
    if (this.id) want.set("bed", { id: this.id, gain: this.outdoorGain, fadeIn: 2 });
    this.indoorGain = this.indoorId ? inside : 0;
    if (this.indoorId && inside > 0) want.set("indoor", { id: this.indoorId, gain: this.indoorGain, fadeIn: 0.1 });
    if (want.size || this.loops.playing.size) this.loops.sync(want, now, 0.3);
  }
  /** Whether the indoor bed is sounding (the e2e flow). */
  get indoorPlaying() {
    const p = this.loops.playing.get("indoor");
    return !!p?.h && !p.h.stopped;
  }
  get playing() {
    return [...this.loops.playing.values()].some((p) => !!p.h && !p.h.stopped);
  }
  stop() {
    this.loops.stop(1.2);
  }
}
const $comment = `Layered explosions (docs/AUDIO.md "Layered explosions"): which recordings each layer picks from (unused: none). Move an id between lists to change it, and add it to "pinned" so tools/content/explosion-layers.mjs --write keeps it there. "trim" (dB) levels each to its layer, "skip" (s) starts a take that far in; "measures" are the tool's, for reference.`;
const layers = { "crack": ["explosion.alt.4", "explosion.alt.5"], "body": ["explosion", "explosion.alt.3", "explosion.alt.7"], "rumble": ["explosion.alt.1", "explosion.alt.2", "explosion.thunder.1", "explosion.thunder.2", "explosion.thunder.3", "explosion.thunder.4"], "debris": ["explosion.debris", "explosion.alt.10"], "unused": ["explosion.alt.6", "explosion.alt.8", "explosion.alt.9"] };
const trim = { "explosion": 0.1, "explosion.debris": 3.4, "explosion.alt.1": -2.8, "explosion.alt.2": -2.8, "explosion.alt.3": 0.1, "explosion.thunder.1": 3.1, "explosion.thunder.2": 0.2, "explosion.thunder.3": 5.9, "explosion.thunder.4": 0.2, "explosion.alt.4": -1.9, "explosion.alt.5": 0.1, "explosion.alt.6": 0, "explosion.alt.7": 0.1, "explosion.alt.8": 0, "explosion.alt.9": 0, "explosion.alt.10": -2.8 };
const skip = { "explosion.alt.3": 0.05, "explosion.alt.4": 0.07, "explosion.alt.5": 0.2 };
const pinned = [];
const measures = { "explosion": { "length": 2, "loud": -5.1, "attack": 310, "head": 628, "centroid": 307, "low": 0.51 }, "explosion.debris": { "length": 1.2, "loud": -13.4, "attack": 100, "head": 627, "centroid": 2122, "low": 0.18 }, "explosion.alt.1": { "length": 3.48, "loud": -5.2, "attack": 180, "head": 1015, "centroid": 180, "low": 0.93 }, "explosion.alt.2": { "length": 3.49, "loud": -5.2, "attack": 180, "head": 637, "centroid": 86, "low": 0.96 }, "explosion.alt.3": { "length": 1.21, "loud": -5.1, "attack": 80, "head": 345, "centroid": 397, "low": 0.63 }, "explosion.thunder.1": { "length": 3.47, "loud": -11.1, "attack": 80, "head": 216, "centroid": 205, "low": 0.45 }, "explosion.thunder.2": { "length": 3.43, "loud": -8.2, "attack": 170, "head": 299, "centroid": 394, "low": 0.19 }, "explosion.thunder.3": { "length": 3.48, "loud": -13.9, "attack": 20, "head": 320, "centroid": 331, "low": 0.18 }, "explosion.thunder.4": { "length": 3.48, "loud": -8.2, "attack": 100, "head": 465, "centroid": 387, "low": 0.19 }, "explosion.alt.4": { "length": 1.57, "loud": -5.1, "attack": 100, "head": 872, "centroid": 2245, "low": 0.38 }, "explosion.alt.5": { "length": 0.95, "loud": -7.1, "attack": 230, "head": 1231, "centroid": 433, "low": 0.72 }, "explosion.alt.6": { "length": 3.1, "loud": -8.2, "attack": 360, "head": 551, "centroid": 694, "low": 0.55 }, "explosion.alt.7": { "length": 3.29, "loud": -5.1, "attack": 0, "head": 338, "centroid": 214, "low": 0.63 }, "explosion.alt.8": { "length": 3.45, "loud": -5, "attack": 2060, "head": 42, "centroid": 124, "low": 0.86 }, "explosion.alt.9": { "length": 3.49, "loud": -7.8, "attack": 3010, "head": 305, "centroid": 470, "low": 0.3 }, "explosion.alt.10": { "length": 1.15, "loud": -7.2, "attack": 120, "head": 369, "centroid": 77, "low": 0.97 } };
const layerFile = {
  $comment,
  layers,
  trim,
  skip,
  pinned,
  measures
};
const EXPLOSION_LAYERS = ["crack", "body", "rumble", "debris"];
const SPEED_OF_SOUND = 343;
const NEAR_FULL = 10;
const NEAR_GONE = 50;
const DEBRIS_FROM = 0.55;
const SMALL_R = 1.5;
const BIG_R = 7;
const BURST_MS = 150;
const BURST_FULL = 3;
const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
function blastSize(radius, vehicle = false) {
  if (vehicle) return 1;
  return clamp01((radius - SMALL_R) / (BIG_R - SMALL_R));
}
class NoRepeat {
  constructor(ids, random = Math.random) {
    this.ids = ids;
    this.random = random;
  }
  ids;
  random;
  last = -1;
  pick() {
    const n = this.ids.length;
    if (!n) return null;
    if (n === 1) return this.ids[0];
    let i = Math.floor(this.random() * (this.last < 0 ? n : n - 1));
    if (this.last >= 0 && i >= this.last) i++;
    this.last = Math.min(n - 1, i);
    return this.ids[this.last];
  }
}
const dbToGain = (db) => Math.pow(10, db / 20);
class ExplosionVoice {
  pickers;
  trim;
  skip;
  slots = EXPLOSION_LAYERS.map((layer) => ({ layer, id: "", gain: 0, rate: 1, delay: 0, lowpass: 2e4, offset: 0, echo: 0 }));
  out = [];
  burstAt = -Infinity;
  burstCount = 0;
  constructor(table = layerFile, random = Math.random) {
    this.pickers = {
      crack: new NoRepeat(table.layers.crack ?? [], random),
      body: new NoRepeat(table.layers.body ?? [], random),
      rumble: new NoRepeat(table.layers.rumble ?? [], random),
      debris: new NoRepeat(table.layers.debris ?? [], random)
    };
    this.trim = table.trim ?? {};
    this.skip = table.skip ?? {};
  }
  /** Every recording a layer may play (to load them with the game's sounds). */
  get ids() {
    return EXPLOSION_LAYERS.flatMap((l) => this.pickers[l].ids);
  }
  put(layer, id, gain, rate, delay, lowpass, echo, own = false) {
    if (!id || gain <= 0.02) return;
    const v = this.slots[EXPLOSION_LAYERS.indexOf(layer)];
    v.id = id;
    v.gain = gain * (own ? 1 : dbToGain(this.trim[id] ?? 0));
    v.rate = rate;
    v.delay = delay;
    v.lowpass = lowpass;
    v.offset = own ? 0 : this.skip[id] ?? 0;
    v.echo = echo;
    this.out.push(v);
  }
  /** The recordings one blast plays. The list and its entries are reused: read them before the next call. */
  plan(b) {
    this.out.length = 0;
    const s = blastSize(b.radius, b.vehicle);
    const d = Math.max(0, b.dist);
    if (b.now - this.burstAt < BURST_MS) this.burstCount++;
    else this.burstCount = 1;
    this.burstAt = b.now;
    const full = this.burstCount <= BURST_FULL;
    const echo = b.indoors ? 0.3 + 0.3 * s : 0;
    const near = 1 - clamp01((d - NEAR_FULL) / (NEAR_GONE - NEAR_FULL));
    const far = clamp01((d - NEAR_FULL) / 90);
    const own = !!b.override;
    const body = own ? b.override : this.pickers.body.pick();
    this.put("body", body, (0.6 + 0.4 * s) * (1 - 0.4 * far), own ? 1 : 1.12 - 0.27 * s, 0, 2e4, echo, own);
    if (!full) return this.out;
    this.put("crack", this.pickers.crack.pick(), (0.35 + 0.35 * (1 - s)) * near, 1.12 - 0.2 * s, 0, 2e4, echo);
    const rumble2 = (0.2 + 0.8 * s) * (0.35 + 0.65 * far) * (b.indoors ? 0.5 : 1);
    this.put("rumble", this.pickers.rumble.pick(), rumble2, 1 - 0.15 * s, d / SPEED_OF_SOUND, Math.max(220, 3e3 / (1 + d / 40)), 0);
    if (s >= DEBRIS_FROM || b.vehicle) this.put("debris", this.pickers.debris.pick(), 0.5 + 0.4 * s, 1, 0.2 + 0.25 * s + d / SPEED_OF_SOUND, 2e4, echo * 0.5);
    return this.out;
  }
}
const STRIDE = 2.3;
const MULTI_KILL_WINDOW = 4;
const BLAST_KILL_MS = 300;
const MAX_IMPACTS_PER_SHOT = 2;
function weaponSoundIds() {
  const out = /* @__PURE__ */ new Set();
  for (const def of Object.values(CORE_WEAPONS)) {
    out.add(def.view.sound ?? `fire.${def.id.replace(/^core\./, "")}`);
    if (def.view.altShot?.sound) out.add(def.view.altShot.sound);
    if (def.view.reloadSound) out.add(def.view.reloadSound);
    if (def.view.cycle?.sound) out.add(def.view.cycle.sound);
    if (def.view.explosionSound) out.add(def.view.explosionSound);
    if (def.view.impactSound) out.add(def.view.impactSound);
  }
  for (const t of Object.values(THROWABLE_DEFS)) if (t.explosionSound) out.add(t.explosionSound);
  for (const id of activeSoundIds()) out.add(id);
  return out;
}
function bounceSoundOf(impact) {
  switch (impact) {
    case "impact.metal":
    case "impact.sheet":
      return "bounce.metal";
    case "impact.wood":
      return "bounce.wood";
    case "impact.soft":
      return "bounce.soft";
    case "water.splash":
      return "water.splash";
    default:
      return "bounce.hard";
  }
}
function explosionSoundOf(weapon) {
  if (!weapon) return "explosion";
  const own = CORE_WEAPONS[weapon]?.view.explosionSound ?? THROWABLE_DEFS[weapon.replace(/^core\./, "")]?.explosionSound;
  return own ?? "explosion";
}
const impactSoundOf = (weapon) => CORE_WEAPONS[weapon]?.view.impactSound ?? null;
const fireSound = (weaponId) => CORE_WEAPONS[weaponId]?.view.sound ?? `fire.${weaponId.replace(/^core\./, "")}`;
const tuple = (p) => ({ x: p[0], y: p[1], z: p[2] });
const ARC_SOUND_MS = 300;
const FLYBY_NEAR = 1.6;
const FLYBY_FROM_GUN = 4;
function flybyPoint(from, to, ear) {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  const len2 = dx * dx + dy * dy + dz * dz;
  if (len2 < 1e-6) return null;
  const t = ((ear.x - from.x) * dx + (ear.y - from.y) * dy + (ear.z - from.z) * dz) / len2;
  if (t <= 0 || t >= 1) return null;
  const p = { x: from.x + dx * t, y: from.y + dy * t, z: from.z + dz * t };
  if (Math.hypot(p.x - ear.x, p.y - ear.y, p.z - ear.z) > FLYBY_NEAR) return null;
  if (Math.sqrt(len2) * t < FLYBY_FROM_GUN) return null;
  return p;
}
class SessionAudio {
  constructor(audio, localSlot) {
    this.audio = audio;
    this.localSlot = localSlot;
    this.announcer = new Announcer(
      {
        speak: (line) => audio.speak(line),
        sound: (id) => {
          const secs = audio.duration(id);
          if (secs !== null) audio.play(id, { announcer: true });
          return secs;
        }
      },
      localSlot
    );
    if (typeof audio.onUnlock === "function") loadVoiceLines(audio);
    if (typeof audio.want === "function") audio.want([...weaponSoundIds(), ...this.boom.ids]);
  }
  audio;
  localSlot;
  pickupAt = /* @__PURE__ */ new Map();
  entities = [];
  doc = null;
  strides = /* @__PURE__ */ new Map();
  localStride = 0;
  wasGrounded = true;
  fallSpeed = 0;
  prevReload = 0;
  /** The second gun's reload (a pair), as `prevReload`. */
  prevReload2 = 0;
  prevHeld = 0;
  dryFireAt = 0;
  recentKills = [];
  fences = [];
  humAt = 0;
  /** Force fields (block index and the run of its long side) and when one last hummed. */
  fields = [];
  fieldHumAt = 0;
  /** When each arc sentry (mount index) last crackled: its arc hits ten times a second, heard every ARC_SOUND_MS. */
  arcSoundAt = /* @__PURE__ */ new Map();
  /** Recent blasts (who, with what, when; `key` tells them apart), for the announcer's explosive kills. */
  blasts = [];
  blastCount = 0;
  /** Breakthrough: the team attacking this round. */
  btAttackers = null;
  /** The announcer's "3, 2, 1, FIGHT!" is under way (the countdown's beeps give way). */
  countingDown = false;
  /** The owner's announcer (audio/announcer.ts): lines on match flow, objectives and your kills. */
  announcer;
  /** A player's look (the roster's, or this life's): "blew up a dog" asks if it is an animal. */
  lookOf = () => void 0;
  /** Your own position (the predicted one), for a kill's distance. */
  myPos = () => void 0;
  /** At the match's end: whether you top the board (most kills, nobody level with you). */
  topScorer = () => false;
  /** Bomb mode: the attacking team (the mode's first), else null. */
  bombAttackers = () => null;
  /** The low-health warning's heartbeat (lowHealth.ts): louder as it gets worse, never loud. */
  heartbeat(level) {
    this.audio.play("ui.heartbeat", { gain: 0.45 + 0.55 * Math.max(0, Math.min(1, level)) });
  }
  /** Whether a block (entity index) is up: force fields only hum while they stand. */
  blockPresent = () => true;
  /** Your team in team modes (null otherwise), for objective and round announcements. */
  myTeam = () => null;
  /**
   * The sound of a round from `from` landing at `to` in the level: its surface type's sound family (game/fxMap.ts
   * impactSoundId; the session asks the view what it struck). Default: the one generic impact.
   */
  worldImpact = () => "impact.world";
  /**
   * The footstep for feet at `at`: the recorded steps of the surface under them (game/fxMap.ts footstepSoundId; the
   * session asks the view what is underfoot, from the map on this machine, so nothing is sent). Default: the plain one.
   */
  stepSound = () => "footstep";
  /**
   * The room echo a blast at `at` rings in (null: not under a roof; the view's room probe, audio/roomEcho.ts): its
   * crack and body go to that room's echo, small or large.
   */
  roomAt = () => null;
  /** Layered explosions (audio/explosionLayers.ts): picks each blast's recordings. */
  boom = new ExplosionVoice();
  /** play()'s options for a blast's layers, reused (nothing allocated per blast but the audio nodes). */
  boomOpts = { at: { x: 0, y: 0, z: 0 }, gain: 1, rate: 1, delay: 0, lowpass: 2e4, offset: 0, echo: 0, room: "small", caption: void 0 };
  /** Whether a kill of this victim makes the wet splat: blood is shown (the map's setting and the player's) and the victim's blood is a liquid (not bone dust or a wisp). */
  bloodOn = () => true;
  /**
   * One blast's layered sound (audio/explosionLayers.ts): crack, body (the weapon's Explosion pick when it has one),
   * the far rumble and, after a big one, debris. Only the body captions ("Explosion", as before); the other layers
   * ride as `explosion.debris`, which captions nothing.
   */
  blast(at, radius, vehicle, weapon) {
    const own = explosionSoundOf(weapon);
    const ear = this.audio.earAt ?? at;
    const dist = Math.hypot(at.x - ear.x, at.y - ear.y, at.z - ear.z);
    const o = this.boomOpts;
    o.at = at;
    const room = this.roomAt(at);
    o.room = room ?? "small";
    const voices = this.boom.plan({ radius, dist, indoors: room !== null, vehicle, override: own === "explosion" ? null : own, now: performance.now() });
    for (const v of voices) {
      o.gain = v.gain;
      o.rate = v.rate;
      o.delay = v.delay;
      o.lowpass = v.lowpass;
      o.offset = v.offset;
      o.echo = v.echo;
      o.caption = v.layer === "body" ? void 0 : "explosion.debris";
      this.audio.play(v.id, o);
    }
  }
  /** Every frame: the announcer says what's waiting once the last line is done. */
  tick(now) {
    this.announcer.update(now / 1e3);
  }
  /** An arc sentry starting its wind-up on someone: the warning (break its line of sight). */
  sentryCharge(at) {
    this.audio.play("trap.warn", { at });
  }
  setMap(doc) {
    this.entities = doc.entities;
    this.doc = doc;
    this.fences = Object.values(borderStyles(doc)).includes("fence") ? borderShockLines(doc, 0) : [];
    for (const e of doc.entities) {
      if (e.kind !== "trap" || e.trap !== "shock" || e.activation !== "always" || !e.startEnabled) continue;
      const run = fenceRun(e);
      this.fences.push({ a: run.a, b: run.b, y0: e.position[1], height: ELECTRIC_FENCE.height, push: null, entity: null });
    }
    for (const e of doc.entities) if (e.kind === "pickup") this.pickupAt.set(e.id, tuple(e.position));
    this.fields = [];
    doc.entities.forEach((e, i) => {
      if (e.kind !== "block" || !e.field) return;
      const [w, h, d] = e.size;
      const along = w >= d ? w / 2 : d / 2;
      const [ax, az] = w >= d ? [Math.cos(e.yaw), -Math.sin(e.yaw)] : [Math.sin(e.yaw), Math.cos(e.yaw)];
      const [x, , z] = e.position;
      this.fields.push({ i, line: { a: [x - ax * along, z - az * along], b: [x + ax * along, z + az * along], y0: e.position[1], height: h, push: null, entity: null } });
    });
  }
  /** Someone or something going into water (the view's splash effects call this). */
  splash(at) {
    this.audio.play("water.splash", { at });
  }
  joined() {
  }
  /**
   * One tick of the start countdown (`secondsLeft`), or the "Go!" when it ends. At 3 the announcer's "3, 2, 1,
   * FIGHT!" starts (its FIGHT on the Go), and the beeps under it stop; without it, the old "Fight!" on the Go.
   */
  countdownBeep(go, secondsLeft = 0, now = performance.now()) {
    if (go) {
      this.countingDown = false;
      this.announcer.started(now / 1e3);
      return;
    }
    if (this.announcer.countdown(secondsLeft, now / 1e3)) this.countingDown = true;
    if (!this.countingDown) this.audio.play("message");
  }
  /** A shot the local player just fired (predicted); `delay`: seconds to wait, its tick's place in a slow frame (shotDelay). */
  localShot(def, alt = false, delay = 0, pan = 0) {
    const own = alt ? def.view.altShot : void 0;
    if (own) this.audio.play(own.sound, { rate: own.rate ?? 1, gain: 1.15, delay });
    else this.audio.play(alt && def.alt?.kind === "projectile" && def.alt.ammo === "own" ? "fire.launcher" : fireSound(def.id), { ...pan ? { delay, pan } : { delay }, ...alt ? {} : shotVoice(attachmentModsFor(def)) });
    const cycle = def.view.cycle;
    if (cycle) this.audio.play(cycle.sound, pan ? { delay: delay + cycle.at, pan } : { delay: delay + cycle.at });
  }
  /** A moment of play read off movement (gameplayFxWatch.ts): a jump pad throwing someone sounds its launch. */
  gameplayMoment(key, at) {
    if (key === "pad") this.audio.play("pad.launch", { at });
  }
  /** Your own punch or kick: a swish as you throw it. */
  localStrike() {
    this.audio.play("fire.knife", { gain: 0.6 });
  }
  /** The selector clicked over to another fire mode: the magazine's metal click, quieter and higher (a small part). */
  fireModeClick() {
    this.audio.play("reload.start", { gain: 0.45, rate: 1.4 });
  }
  /** The fire button is down with an empty magazine. */
  dryFire(now) {
    if (now - this.dryFireAt < 300) return;
    this.dryFireAt = now;
    this.audio.play("dryfire");
  }
  /** Per-tick local movement: footsteps and landings (none while `mounted`: riding in a seat). */
  localStep(local, before, speedScale, mounted = false) {
    const s = local.state;
    if (!local.alive || mounted) {
      this.wasGrounded = true;
      this.fallSpeed = 0;
      this.localStride = 0;
      return;
    }
    if (s.zip !== void 0) {
      this.whirr(-1, void 0, Math.abs(s.zv ?? 0));
      this.fallSpeed = 0;
      this.prevReload = local.reloadTicks;
      return;
    }
    if (s.grounded) {
      if (!this.wasGrounded && this.fallSpeed > 5) this.audio.play("land", { gain: Math.min(1.4, this.fallSpeed / 9) });
      this.localStride += Math.hypot(s.pos.x - before.x, s.pos.z - before.z);
      if (this.localStride > STRIDE * speedScale) {
        this.localStride = 0;
        this.audio.play(this.stepSound(s.pos), { gain: 0.7 });
      }
    } else {
      this.fallSpeed = -s.velY;
    }
    this.wasGrounded = s.grounded;
    this.fenceHum(s.pos);
    this.fieldHum(s.pos);
  }
  /** The low hum of a standing force field nearby (and only while it is up). */
  fieldHum(pos) {
    if (!this.fields.length) return;
    const now = performance.now();
    if (now - this.fieldHumAt < 1700) return;
    let best = null;
    for (const f of this.fields) {
      if (!this.blockPresent(f.i) || pos.y < f.line.y0 - 3 || pos.y > f.line.y0 + f.line.height + 2) continue;
      const n = shockLineNearest(f.line, pos.x, pos.z);
      if (!best || n.dist < best.dist) best = n;
    }
    if (!best || best.dist > 12) return;
    this.fieldHumAt = now;
    this.audio.play("fence.hum", { at: { x: best.x, y: pos.y + 1.2, z: best.z }, gain: 0.55 });
  }
  /** The hum of a live electric fence nearby, from its nearest point (each buzz is 2 s; they overlap). */
  fenceHum(pos) {
    if (!this.fences.length) return;
    const now = performance.now();
    if (now - this.humAt < 1700) return;
    let best = null;
    for (const l of this.fences) {
      const n = shockLineNearest(l, pos.x, pos.z);
      if (!best || n.dist < best.dist) best = n;
    }
    if (!best || best.dist > 16) return;
    this.humAt = now;
    this.audio.play("fence.hum", { at: { x: best.x, y: pos.y + 1.6, z: best.z } });
  }
  /** Per-frame local weapon state: reload and weapon-raise cues. */
  localWeapon(local) {
    if (local.alive) {
      if (local.held !== this.prevHeld && this.prevHeld !== 0) this.audio.play("weapon.raise");
      const pan = local.paired ? { pan: gunPan(true, "right") } : {};
      const reload = weaponByCode(local.held)?.view.reloadSound ?? "reload.start";
      if (local.reloadTicks > 0 && this.prevReload === 0) this.audio.play(reload, pan);
      if (local.reloadTicks === 0 && this.prevReload > 0 && local.held === this.prevHeld) this.audio.play("reload.end", pan);
      const second = local.paired ? local.reloadTicks2 : 0;
      if (second > 0 && this.prevReload2 === 0) this.audio.play(reload, { pan: gunPan(true, "left") });
      if (second === 0 && this.prevReload2 > 0 && local.paired && local.held === this.prevHeld) this.audio.play("reload.end", { pan: gunPan(true, "left") });
    }
    this.prevHeld = local.alive ? local.held : 0;
    this.prevReload = local.alive ? local.reloadTicks : 0;
    this.prevReload2 = local.alive && local.paired ? local.reloadTicks2 : 0;
  }
  /** When each rider's (slot; -1 you) zipline whirr last started. */
  whirrAt = /* @__PURE__ */ new Map();
  /** A zipline trolley running: the whirr again every ~0.6 s (each one overlaps the last), pitched by speed. */
  whirr(slot, at, speed) {
    const now = performance.now();
    if (now - (this.whirrAt.get(slot) ?? 0) < 600) return;
    this.whirrAt.set(slot, now);
    if (this.whirrAt.size > 64) this.whirrAt.clear();
    this.audio.play("zip.whirr", { ...at ? { at } : {}, rate: 0.75 + Math.min(1, speed / 20) * 0.6, gain: 0.5 + Math.min(1, speed / 15) * 0.6 });
  }
  /** Per-frame remote movement: footsteps from interpolated poses (none for `riding`: slots in a seat). */
  remoteSteps(poses, riding = /* @__PURE__ */ new Set()) {
    const me = this.localSlot();
    for (const p of poses) {
      if (p.slot === me) continue;
      if (p.alive && p.zip !== void 0) this.whirr(p.slot, { x: p.x, y: p.y + 2, z: p.z }, p.zipSpeed ?? 0);
      const prev = this.strides.get(p.slot);
      if (!p.alive || !prev || riding.has(p.slot)) {
        this.strides.set(p.slot, { x: p.x, z: p.z, acc: 0 });
        continue;
      }
      const d = Math.hypot(p.x - prev.x, p.z - prev.z);
      prev.acc = d > 3 ? 0 : prev.acc + d;
      prev.x = p.x;
      prev.z = p.z;
      if (prev.acc > STRIDE) {
        prev.acc = 0;
        const at = { x: p.x, y: p.y, z: p.z };
        this.audio.play(this.stepSound(at), { at, by: p.slot });
      }
    }
  }
  /** Server events. `poses` gives remote positions for events that carry none. */
  /** Whether a player is under spawn protection now (set by the session): your hits on them ping off the shield. */
  shielded;
  /** Your hit, by sound (GUNPLAY_SPEC §21): a bright ding for the head, a dull clank for armor, a ping off a shield, the tick for flesh. */
  hitSound(hits, zones, armor) {
    if (!hits.some((h) => h !== null && h !== void 0)) return;
    if (this.shielded && hits.every((h) => h === null || h === void 0 || this.shielded(h))) {
      this.audio.play("ui.hit.armor", { rate: 1.7, gain: 0.7 });
      return;
    }
    const head = zones?.some((z, i) => z === 1 && hits[i] !== null && hits[i] !== void 0) ?? false;
    this.audio.play(head ? "ui.hit.head" : armor ? "ui.hit.armor" : "ui.hit");
  }
  event(ev, poses, now) {
    const me = this.localSlot();
    const poseOf = (slot) => {
      const p = poses().find((q) => q.slot === slot);
      return p && { x: p.x, y: p.y + PLAYER.eyeHeight, z: p.z };
    };
    switch (ev.e) {
      case "shot": {
        const mine = ev.s === me;
        const altLaunch = ev.alt && getWeapon(ev.w).alt?.kind === "projectile" && getWeapon(ev.w).alt?.ammo === "own";
        const own = ev.alt ? getWeapon(ev.w).view.altShot : void 0;
        if (!mine && own) this.audio.play(own.sound, { at: tuple(ev.from), rate: own.rate ?? 1, gain: 1.15, by: ev.s, caption: "fire.shot" });
        else if (!mine) this.audio.play(altLaunch ? "fire.launcher" : fireSound(ev.w), { at: tuple(ev.from), by: ev.s, caption: "fire.shot", ...ev.alt ? {} : shotVoice(attachmentModsFor(getWeapon(ev.w), ev.s)) });
        const cycle = getWeapon(ev.w).view.cycle;
        if (!mine && cycle) this.audio.play(cycle.sound, { at: tuple(ev.from), delay: cycle.at, by: ev.s, caption: "fire.cycle" });
        const ear = mine ? void 0 : poseOf(me);
        if (ear) {
          for (let i = 0; i < ev.to.length; i++) {
            if (ev.hit[i] === me) continue;
            const by = flybyPoint(tuple(ev.from), tuple(ev.to[i]), ear);
            if (by) {
              this.audio.play("bullet.flyby", { at: by });
              break;
            }
          }
        }
        let impacts = 0;
        const ownHit = impactSoundOf(ev.w);
        const def = getWeapon(ev.w);
        const perVictim = /* @__PURE__ */ new Map();
        ev.to.forEach((to, i) => {
          if (ev.fl?.includes(i)) return;
          const hit = ev.hit[i];
          if (hit !== null && hit !== void 0) {
            const v = perVictim.get(hit);
            perVictim.set(hit, { at: v?.at ?? to, pellets: (v?.pellets ?? 0) + 1, head: (v?.head ?? false) || ev.z?.[i] === 1 });
            return;
          }
          if (impacts >= MAX_IMPACTS_PER_SHOT) return;
          impacts++;
          const sound = this.worldImpact(tuple(ev.from), tuple(to));
          if (sound) this.audio.play(sound, { at: tuple(to) });
          if (ownHit) this.audio.play(ownHit, { at: tuple(to) });
        });
        for (const [victim, v] of perVictim) {
          const heavy = v.head || ((ev.alt ? def.alt?.damage : void 0) ?? def.damage) * v.pellets >= 45;
          const at = victim === me ? void 0 : tuple(v.at);
          this.audio.play(heavy ? "impact.heavy" : "impact.body", { at, gain: victim === me ? 0.6 : 1 });
          this.audio.play("impact.thud", { at, gain: 0.8 });
        }
        if (mine) this.hitSound(ev.hit, ev.z, !!ev.ar);
        break;
      }
      case "impact": {
        if (ev.gone) break;
        const def = getWeapon(ev.w);
        if (ev.hit !== null) {
          const head = ev.z === 1;
          const at = ev.hit === me ? void 0 : tuple(ev.to);
          this.audio.play(head || def.damage >= 45 ? "impact.heavy" : "impact.body", { at, gain: ev.hit === me ? 0.6 : 1 });
          this.audio.play("impact.thud", { at, gain: 0.8 });
        } else {
          const sound = this.worldImpact(tuple(ev.from), tuple(ev.to));
          if (sound) this.audio.play(sound, { at: tuple(ev.to) });
          const ownHit = impactSoundOf(ev.w);
          if (ownHit) this.audio.play(ownHit, { at: tuple(ev.to) });
        }
        if (ev.s === me) this.hitSound([ev.hit], ev.z !== void 0 ? [ev.z] : void 0, !!ev.ar);
        break;
      }
      case "bounce": {
        const at = tuple(ev.p);
        const sound = bounceSoundOf(this.worldImpact({ x: at.x, y: at.y + 0.4, z: at.z }, { x: at.x, y: at.y - 0.3, z: at.z }));
        this.audio.play(sound, { at, gain: Math.min(1.2, 0.35 + ev.n / 10), by: ev.s });
        break;
      }
      case "land": {
        const at = ev.hit === me ? void 0 : tuple(ev.to);
        if (ev.hit !== null) this.audio.play("impact.body", { at, gain: ev.hit === me ? 0.5 : 0.8 });
        else if (!ev.b) {
          const sound = this.worldImpact(tuple(ev.from), tuple(ev.to));
          if (sound) this.audio.play(sound, { at: tuple(ev.to), gain: 0.8 });
        }
        const ownHit = impactSoundOf(ev.w);
        if (ownHit) this.audio.play(ownHit, { at, gain: ev.b ? 0.5 : 1 });
        break;
      }
      case "melee": {
        if (ev.u) {
          const at = poseOf(ev.s);
          const hitAt = ev.hit !== null && ev.hit !== me ? poseOf(ev.hit) : void 0;
          if (ev.s !== me && at) this.audio.play("fire.knife", { at, gain: 0.6 });
          if (ev.hit !== null) {
            this.audio.play("impact.body", hitAt ? { at: hitAt, gain: 0.9 } : { gain: 0.6 });
            this.audio.play("impact.thud", hitAt ? { at: hitAt } : {});
            if (ev.s === me) this.audio.play("ui.hit");
          }
          break;
        }
        if (ev.s !== me) {
          const at = poseOf(ev.s);
          if (at) this.audio.play("fire.knife", { at });
          if (at && ev.hit !== null) this.audio.play("knife.hit", { at });
        } else if (ev.hit !== null) {
          this.audio.play("knife.hit");
          this.audio.play("ui.hit");
        }
        break;
      }
      case "knock": {
        const at = ev.t === me ? void 0 : poseOf(ev.t);
        this.audio.play("impact.thud", at ? { at } : {});
        if (ev.s === me) this.audio.play("ui.hit");
        break;
      }
      case "explode": {
        const at = tuple(ev.p);
        if (ev.w) {
          this.blasts = [...this.blasts.filter((b) => now - b.at < BLAST_KILL_MS), { s: ev.s, w: ev.w, at: now, key: `b${++this.blastCount}` }];
        }
        if (ev.m !== void 0) this.audio.play("explosion.vehicle", { at });
        this.blast(at, ev.r, ev.m !== void 0, ev.w);
        if (ev.m !== void 0) this.audio.play("vehicle.crash", { at, gain: 0.7 });
        break;
      }
      case "ice": {
        const at = ev.s === me ? void 0 : tuple(ev.p);
        if (ev.on) this.audio.play("glass.crack", { at, gain: 0.8 });
        else if (ev.x) this.audio.play("break.glass", { at, gain: 0.6 });
        break;
      }
      case "crash": {
        this.audio.play("vehicle.crash", { at: tuple(ev.p), gain: 0.4 + ev.n * 0.8 });
        break;
      }
      case "resupply": {
        if (!ev.ok) break;
        if (ev.s === me) this.audio.play("pickup.ammo");
        else {
          const at = poseOf(ev.s);
          if (at) this.audio.play("pickup.ammo", { at, gain: 0.7 });
        }
        break;
      }
      case "pickup": {
        const fx = getItem(ev.item)?.effect;
        const kind = fx?.kind ?? "ammo";
        const id = fx?.kind === "powerup" && fx.powerup !== "speed" && fx.powerup !== "damage" ? `powerup.${fx.powerup}` : `pickup.${kind}`;
        if (ev.s === me) this.audio.play(id);
        else {
          const at = this.pickupAt.get(ev.id) ?? poseOf(ev.s);
          if (at) this.audio.play(id, { at, gain: 0.7 });
        }
        break;
      }
      case "kill": {
        const at = ev.victim === me ? void 0 : poseOf(ev.victim);
        if (ev.victim === me) this.audio.play("death");
        else if (at) this.audio.play("death", { at });
        if (at && this.bloodOn(ev.victim)) this.audio.play("blood.splat", { at });
        if (ev.killer === me && ev.victim !== me && !ev.tk) {
          const t = now / 1e3;
          this.recentKills = [...this.recentKills.filter((k) => t - k < MULTI_KILL_WINDOW), t];
          const step = Math.min(4, this.recentKills.length) - 1;
          this.audio.play("ui.kill.confirm", { rate: 1 + step * 0.12 });
          this.audio.play("ui.kill", { rate: 1 + step * 0.122, gain: 0.8 });
        }
        this.announceKill(ev, poses, now);
        break;
      }
      case "round_end": {
        const t = now / 1e3;
        if (ev.team !== void 0) this.announcer.sound(ev.team === null ? "announce.tie" : ev.team === this.myTeam() ? "announce.win" : "announce.lose", "flow", t, "result");
        else this.announcer.sound(ev.winner === null ? "announce.tie" : ev.winner === me ? "announce.win" : "announce.lose", "flow", t, "result");
        this.announcer.matchOver(this.topScorer(), !!(ev.next || ev.up), t + 1e-3);
        break;
      }
      // Objective modes: existing cues, chosen by whether it is good or bad news for your team.
      case "flag": {
        const ours = ev.team === this.myTeam();
        if (ev.a === "take") this.audio.play(ours ? "cue.alarm" : ev.s === me ? "pickup.powerup" : "objective.new");
        else if (ev.a === "drop") this.audio.play("message");
        else if (ev.a === "return") this.audio.play("cue.chime");
        else this.audio.play(ours ? "cue.buzzer" : "objective.complete");
        this.announcer.flag(ev.a, now / 1e3);
        break;
      }
      case "hill":
        if (ev.a === "move") this.audio.play("objective.new");
        else if (ev.team !== null) this.audio.play(ev.team === this.myTeam() ? "cue.chime" : "cue.buzzer", { gain: 0.6 });
        break;
      case "hostage":
        if (ev.a === "rescue") this.audio.play("objective.complete");
        else if (ev.a === "follow" && ev.s === me) this.audio.play("cue.chime");
        break;
      case "bomb":
        if (ev.a === "plant" || ev.a === "defuse") this.announcer.bomb(ev.a, now / 1e3);
        if (ev.a === "plant") this.audio.play("cue.alarm");
        else if (ev.a === "defuse") this.audio.play("objective.complete");
        else if (ev.a === "pickup" && ev.s === me) this.audio.play("pickup.powerup");
        else if (ev.a === "drop") this.audio.play("message");
        break;
      // Breakthrough (`team`: the attackers, but on a round's end the winners): good or bad news for your side.
      case "bt": {
        const ours = ev.team === this.myTeam();
        if (ev.a === "plant") this.audio.play("cue.alarm");
        else if (ev.a === "capture" || ev.a === "destroy" || ev.a === "defuse") this.audio.play(ours === (ev.a !== "defuse") ? "objective.complete" : "cue.buzzer");
        else if (ev.a === "sector") this.audio.play(ours ? "objective.new" : "cue.alarm");
        else if (ev.a === "round") this.announcer.sideWon(ev.team === this.btAttackers, now / 1e3);
        else if (ev.a === "start") {
          this.btAttackers = ev.team ?? null;
          this.announcer.started(now / 1e3);
        } else if (ev.a === "pool" && ours) this.audio.play("cue.alarm");
        if (ev.a === "plant" || ev.a === "defuse") this.announcer.bomb(ev.a, now / 1e3);
        break;
      }
      case "elim": {
        const t = now / 1e3;
        const attackers = this.bombAttackers();
        if (ev.a === "start") this.announcer.started(t);
        else if (attackers && ev.team !== null) this.announcer.sideWon(ev.team === attackers, t);
        else this.announcer.sound(ev.team === null ? "announce.tie" : ev.team === this.myTeam() ? "announce.win" : "announce.lose", "flow", t, "round");
        break;
      }
      case "round_start":
        this.recentKills = [];
        this.announcer.started(now / 1e3);
        break;
      case "rl":
        if (ev.a === "jackpot" && ev.s === me) this.announcer.jackpot(now / 1e3);
        break;
      case "door":
        this.audio.play(ev.open ? "door.open" : "door.close", { at: this.entityAt(ev.i, 1.5) });
        break;
      case "use":
        if (ev.s === me) this.audio.play(ev.ok ? "button.press" : "use.denied");
        else if (ev.ok) this.audio.play("button.press", { at: this.entityAt(ev.i, 1.2) });
        break;
      case "arc":
        if (ev.m !== void 0 && ev.pts[0]) {
          const now2 = performance.now();
          if (now2 - (this.arcSoundAt.get(ev.m) ?? -Infinity) >= ARC_SOUND_MS) {
            this.arcSoundAt.set(ev.m, now2);
            this.audio.play("fire.arc", { at: tuple(ev.pts[0]), gain: 0.8 });
          }
        } else if (ev.s === -1 && ev.pts[0]) this.audio.play("trap.shock", { at: tuple(ev.pts[0]) });
        break;
      case "trap": {
        const e = this.entities[ev.i];
        if (e?.kind !== "trap") break;
        const at = this.entityAt(ev.i, 0.5);
        if (ev.warn) this.audio.play("trap.warn", { at });
        else if (e.trap !== "mine") this.audio.play(`trap.${e.trap}`, { at });
        break;
      }
      case "thit": {
        this.audio.play("impact.metal", { at: this.entityAt(ev.i, 1.2), gain: 0.9 });
        if (ev.s === me) this.audio.play(ev.z === 1 ? "ui.hit.head" : "ui.hit");
        break;
      }
      case "crack": {
        const pane = this.doc && glassAt(this.doc, ev.i);
        if (pane) this.audio.play("glass.crack", { at: pane.box.center });
        break;
      }
      case "broken": {
        const e = this.entities[ev.i];
        const pane = this.doc && glassAt(this.doc, ev.i);
        if (pane) {
          this.audio.play("break.glass", { at: pane.box.center });
          break;
        }
        const wall = this.doc && wallSectionAt(this.doc, ev.i);
        if (wall) {
          this.audio.play("break.wall", { at: wall.bounds.center });
          this.audio.play("explosion.debris", { at: wall.bounds.center });
          break;
        }
        if (e?.kind === "block" && e.field) {
          this.audio.play("trap.shock", { at: this.entityAt(ev.i, e.size[1] / 2), gain: 0.6 });
          break;
        }
        if (e?.kind === "prop") {
          if (!getProp(e.model)?.breakable?.blast) this.audio.play(getProp(e.model)?.breakable ? "break.crate" : propBreakLook(e.model).sound, { at: this.entityAt(ev.i, 0.6) });
          break;
        }
        if (e?.kind !== "destructible" || e.model === "barrel" || e.model === "gas" || e.model === "generator") break;
        this.audio.play(e.model === "wall" ? "break.wall" : e.model === "glass" ? "break.glass" : "break.crate", { at: this.entityAt(ev.i, e.model === "glass" ? 1.7 : 0.6) });
        if (e.model === "wall") this.audio.play("explosion.debris", { at: this.entityAt(ev.i, 1) });
        break;
      }
      case "plant": {
        const at = ev.s === me ? void 0 : poseOf(ev.s);
        const sound = ev.on ? "impact.metal" : "pickup.weapon";
        if (ev.s === me) this.audio.play(sound);
        else if (at) this.audio.play(sound, { at, by: ev.s });
        break;
      }
      case "shield": {
        const at = ev.s === me ? void 0 : poseOf(ev.s);
        for (const snd of shieldWearSound(weaponByCode(ev.w), ev.k)) {
          if (ev.s === me) this.audio.play(snd.id, { gain: snd.gain, ...snd.rate ? { rate: snd.rate } : {} });
          else if (at) this.audio.play(snd.id, { at, by: ev.s, gain: snd.gain, ...snd.rate ? { rate: snd.rate } : {} });
        }
        break;
      }
      case "throw": {
        const at = ev.s === me ? void 0 : poseOf(ev.s);
        if (ev.s === me) this.audio.play("throw");
        else if (at) this.audio.play("throw", { at, by: ev.s });
        break;
      }
      case "cue":
        this.audio.play(ev.cue === "boom" ? "explosion" : `cue.${ev.cue}`);
        break;
      case "obj":
        this.audio.play(ev.st === 2 ? "objective.complete" : ev.st === 3 ? "cue.buzzer" : "objective.new");
        break;
      case "msg":
        this.audio.play("message");
        break;
    }
  }
  /** A kill for the announcer: yours (multi-kills, streaks, special kills), your death, and everyone's streaks. */
  announceKill(ev, poses, now) {
    const me = this.localSlot();
    const mine = ev.killer === me && ev.victim !== me;
    let distance2 = null;
    let blast = null;
    if (mine) {
      const from = this.myPos();
      const p = poses().find((q) => q.slot === ev.victim);
      if (from && p) distance2 = Math.hypot(p.x - from.x, p.y - from.y, p.z - from.z);
      blast = this.blasts.find((b) => b.s === ev.killer && b.w === ev.weapon && now - b.at < BLAST_KILL_MS)?.key ?? null;
    }
    const melee = ev.weapon === UNARMED.punch.id || ev.weapon === UNARMED.kick.id || CORE_WEAPONS[ev.weapon]?.kind === "melee";
    this.announcer.kill(
      { killer: ev.killer, victim: ev.victim, tk: !!ev.tk, headshot: !!ev.hs, distance: distance2, melee, explosive: blast !== null, blast, victimAnimal: mine && lookGroup(this.lookOf(ev.victim)) === "animals" },
      now / 1e3
    );
  }
  entityAt(i, lift) {
    const e = this.entities[i];
    return e && { x: e.position[0], y: e.position[1] + lift, z: e.position[2] };
  }
}
function shotVoice(m) {
  return { ...m.loud !== void 0 ? { gain: m.loud } : {}, ...m.muffled ? { muffle: true } : {}, ...m.heard !== void 0 ? { reach: m.heard } : {} };
}
const REPEAT_MS = 1200;
class WeatherAudio {
  constructor(audio) {
    this.audio = audio;
  }
  audio;
  rainAt = -Infinity;
  windAt = -Infinity;
  /** Copies started (tests). */
  started = { rain: 0, wind: 0 };
  /** How loud each bed plays for a weather, 0-1 (`shelter`: 0 in the open, 1 under a roof). */
  static levels(w, shelter) {
    const rain = w.fall === "rain" ? w.amount * (1 - shelter * 0.6) : 0;
    const wind = Math.min(1, w.wind + (w.fall === "snow" ? w.amount * 0.25 : 0)) * (1 - shelter * 0.5);
    return { rain, wind };
  }
  /** Every frame in play (`now`: performance.now()). */
  update(w, shelter, now) {
    const { rain, wind } = WeatherAudio.levels(w, shelter);
    if (rain > 0.02 && now - this.rainAt >= REPEAT_MS) {
      this.rainAt = now;
      this.started.rain++;
      this.audio.play("weather.rain", { gain: 0.35 + rain * 0.9 });
    }
    if (wind > 0.02 && now - this.windAt >= REPEAT_MS) {
      this.windAt = now;
      this.started.wind++;
      this.audio.play("weather.wind", { gain: 0.25 + wind * 0.9, rate: 0.9 + wind * 0.2 });
    }
  }
}
function slerp(a, b, t) {
  let { x, y, z, w } = b;
  let cos = a.x * x + a.y * y + a.z * z + a.w * w;
  if (cos < 0) {
    cos = -cos;
    x = -x;
    y = -y;
    z = -z;
    w = -w;
  }
  let k0 = 1 - t;
  let k1 = t;
  if (cos < 0.9995) {
    const th = Math.acos(cos);
    const sn = Math.sin(th);
    k0 = Math.sin((1 - t) * th) / sn;
    k1 = Math.sin(t * th) / sn;
  }
  const q = { x: a.x * k0 + x * k1, y: a.y * k0 + y * k1, z: a.z * k0 + z * k1, w: a.w * k0 + w * k1 };
  const l = Math.hypot(q.x, q.y, q.z, q.w) || 1;
  return { x: q.x / l, y: q.y / l, z: q.z / l, w: q.w / l };
}
class ScenarioState {
  constructor(map, physics) {
    this.map = map;
    this.bodies = new ScenarioBodies(physics, map);
    this.movers = new Movers(map);
    this.objectives = map.logic.objectives.map((o) => o.startActive ? 1 : 0);
    map.entities.forEach((e, i) => {
      if (!isPhysicalBarrel(e)) return;
      const h = DESTRUCTIBLE_SPECS[e.model].half.y;
      this.barrelStart.set(i, { pos: { x: e.position[0], y: e.position[1] + h, z: e.position[2] }, rot: yawRot(e.yaw), lit: false });
    });
  }
  map;
  entities = /* @__PURE__ */ new Map();
  objectives = [];
  /** Visible timers as [timer index, seconds left, local time the value arrived]. */
  timers = [];
  /** Movers (lifts, drawbridges): legs from the server; poses are worked out for any tick. */
  movers;
  bodies;
  posedTick = NaN;
  /** Physics barrels' placed poses (their middles), by entity index. */
  barrelStart = /* @__PURE__ */ new Map();
  /** Physics barrels moved off their place: the last few `bp` rows each (oldest first), drawn between them. */
  barrelSamples = /* @__PURE__ */ new Map();
  /** Where barrels that left the rows last were (barrelAt). */
  barrelLast = /* @__PURE__ */ new Map();
  /** Bumped when the barrels' rows change (the drawn poses need working out again). */
  barrelVersion = 0;
  /**
   * The snapshot's physics barrels (`bp`, sim/barrels.ts) at server tick `tick`: kept for drawing between snapshots, and
   * each one's collider in the prediction physics put where the newest row has it. Rows missing: back where placed.
   */
  applyBarrels(rows, tick) {
    if (!this.barrelStart.size || !rows && !this.barrelSamples.size) return;
    const seen2 = /* @__PURE__ */ new Set();
    for (const r of rows ?? []) {
      const i = r[0];
      if (!this.barrelStart.has(i)) continue;
      seen2.add(i);
      const sample = { tick, pos: { x: r[1] / 100, y: r[2] / 100, z: r[3] / 100 }, rot: { x: r[4] / 1e3, y: r[5] / 1e3, z: r[6] / 1e3, w: r[7] / 1e3 }, lit: (r[8] & BARREL_LIT) !== 0 };
      const l = Math.hypot(sample.rot.x, sample.rot.y, sample.rot.z, sample.rot.w) || 1;
      sample.rot = { x: sample.rot.x / l, y: sample.rot.y / l, z: sample.rot.z / l, w: sample.rot.w / l };
      let list = this.barrelSamples.get(i);
      if (!list) this.barrelSamples.set(i, list = []);
      const last = list.at(-1);
      if (last && last.tick >= tick) list.length = 0;
      list.push(sample);
      if (list.length > 4) list.shift();
      this.bodies.setPose(i, sample.pos, sample.rot);
    }
    for (const i of [...this.barrelSamples.keys()]) {
      if (seen2.has(i)) continue;
      this.barrelLast.set(i, this.barrelSamples.get(i).at(-1).pos);
      this.barrelSamples.delete(i);
      const s0 = this.barrelStart.get(i);
      this.bodies.setPose(i, s0.pos, s0.rot);
    }
    this.bodies.commit();
    this.barrelVersion++;
  }
  /**
   * Physics barrels off their place as drawn at server tick `tick` (fractional: the remote players' clock), blended
   * between the rows around it (held at the newest past it). Barrels not listed are where they were placed.
   */
  barrelPoses(tick, out = /* @__PURE__ */ new Map()) {
    out.clear();
    for (const [i, list] of this.barrelSamples) {
      let a = list[0];
      let b = a;
      for (const s of list) {
        if (s.tick <= tick) a = s;
        if (s.tick >= tick) {
          b = s;
          break;
        }
        b = s;
      }
      if (b.tick < a.tick) b = a;
      const t = b.tick > a.tick ? Math.min(1, Math.max(0, (tick - a.tick) / (b.tick - a.tick))) : 1;
      out.set(i, {
        pos: { x: a.pos.x + (b.pos.x - a.pos.x) * t, y: a.pos.y + (b.pos.y - a.pos.y) * t, z: a.pos.z + (b.pos.z - a.pos.z) * t },
        rot: slerp(a.rot, b.rot, t),
        lit: b.lit
      });
    }
    return out;
  }
  /** Where a physics barrel's middle is as last heard (off its place, or just gone from there), or undefined. */
  barrelAt(i) {
    return this.barrelSamples.get(i)?.at(-1)?.pos ?? this.barrelLast.get(i);
  }
  /** A physics barrel's placed pose (its middle), or undefined for anything else. */
  barrelHome(i) {
    return this.barrelStart.get(i);
  }
  apply(sc, now = performance.now()) {
    if (!sc) return;
    for (const [i, a, b] of sc.es ?? []) {
      this.entities.set(i, [a, b]);
      const kind = this.map.entities[i]?.kind;
      if (kind === "door") this.bodies.setDoorOpen(i, a / 100);
      else if (kind === "destructible" || kind === "target" || kind === "prop" || kind === "block" || i >= this.map.entities.length) this.bodies.setSolid(i, a > 0);
      else if (kind === "mover") {
        this.movers.decode(i, a, b);
        this.posedTick = NaN;
      }
    }
    if (sc.es?.length) this.bodies.commit();
    if (sc.ob) this.objectives = sc.ob;
    if (sc.tm) this.timers = sc.tm.map(([k, secs]) => [k, secs, now]);
  }
  /** Whether a portal (entity index) is switched on (its start state until the server says otherwise). */
  portalOn = (i) => {
    const s = this.entities.get(i);
    if (s) return s[0] > 0;
    const e = this.map.entities[i];
    return e?.kind === "portal" ? e.startEnabled : false;
  };
  /** Whether a block (entity index) is there: dropped and hidden blocks carry nobody. */
  present = (i) => {
    const s = this.entities.get(i);
    if (s) return s[0] > 0;
    const e = this.map.entities[i];
    return !(e?.kind === "block" && e.startHidden);
  };
  /** Put moving platforms' colliders where they are at `tick` (prediction runs this before each move). */
  poseAt(tick) {
    if (!this.movers.defs.length || tick === this.posedTick) return;
    this.posedTick = tick;
    for (const t of this.movers.transforms(tick)) this.bodies.setTransform(t.block.i, t.center, t.rot);
    this.bodies.commit();
  }
  /** Where feet standing on a moving platform are carried from `tick - 1` to `tick` (null: not riding). */
  carry(feet, tick) {
    if (!this.movers.defs.length) return null;
    return this.movers.carry(feet, tick, this.present);
  }
  /** Seconds left on a visible timer, counted down locally between updates. */
  timerLeft(entry, now = performance.now()) {
    return Math.max(0, entry[1] - Math.floor((now - entry[2]) / 1e3));
  }
  state(i) {
    return this.entities.get(i);
  }
  /** Locked doors and manual doors can be used; buttons when enabled; team-only ones by their team. Mirrors Scenario.usable. */
  usable(i, team = null) {
    const e = this.map.entities[i];
    if ((e?.kind === "door" || e?.kind === "button") && !teamAllows(e.team, team)) return false;
    if (e?.kind === "door") return !e.auto || (this.entities.get(i)?.[1] ?? (e.locked ? 1 : 0)) === 1;
    return e?.kind === "button";
  }
}
const PREF_KEY = "tiletrigger.vehicleCamera";
const DEFAULT_VIEWS = { ground: "cockpit", air: "cockpit" };
const DRIVER_LOOK_LIMIT = 2.3;
const SEAT_PITCH_MIN = -0.5;
const SEAT_PITCH_MAX = 0.75;
const CHASE_RECENTRE_DELAY = 1.1;
const COCKPIT_EYE_FOLLOW = 5;
function vehicleClass(def) {
  return def.vehicle?.fly || def.airplane ? "air" : "ground";
}
function loadVehicleViews() {
  try {
    const p = JSON.parse(localStorage.getItem(PREF_KEY) ?? "{}");
    const pick = (v, d) => v === "cockpit" || v === "chase" ? v : d;
    return { ground: pick(p.ground, DEFAULT_VIEWS.ground), air: pick(p.air, DEFAULT_VIEWS.air) };
  } catch {
    return { ...DEFAULT_VIEWS };
  }
}
function saveVehicleViews(v) {
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify(v));
  } catch {
  }
}
function rayBoxExit(from, dir, center, half2, yaw) {
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  const d = { x: from.x - center.x, y: from.y - center.y, z: from.z - center.z };
  const o = [d.x * c - d.z * s, d.y, d.x * s + d.z * c];
  const v = [dir.x * c - dir.z * s, dir.y, dir.x * s + dir.z * c];
  let near = -Infinity;
  let far = Infinity;
  for (let i = 0; i < 3; i++) {
    const h = half2[i];
    if (Math.abs(v[i]) < 1e-9) {
      if (Math.abs(o[i]) > h) return null;
      continue;
    }
    const t1 = (-h - o[i]) / v[i];
    const t2 = (h - o[i]) / v[i];
    near = Math.max(near, Math.min(t1, t2));
    far = Math.min(far, Math.max(t1, t2));
  }
  return near <= far && far >= 0 ? far : null;
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const ease = (dt, rate) => Math.min(1, dt * rate);
class VehicleCamera {
  views = loadVehicleViews();
  /** The ride (index and seat) the state below belongs to. */
  key = null;
  lastYaw = 0;
  leftYaw = 0;
  leftPitch = 0;
  idle = 0;
  tiltX = 0;
  tiltZ = 0;
  orbitYaw = 0;
  dist = 0;
  reach = null;
  fov = 0;
  /** The cockpit eye's eased offset from the level pose (see RideFrame.levelEye). */
  eyeOff = null;
  /** Classic or look-to-steer (Options); `steersByLook` tells the session to send BUTTON_STEER_LOOK. */
  steer = loadSteerMode();
  /** Whether driving `def` from `seat` steers toward the look right now. */
  steersByLook(def, seat) {
    return this.steer === "look" && VehicleCamera.drives(def, seat) && vehicleClass(def) === "ground";
  }
  /** The view a driver of `def` gets now. */
  viewFor(def) {
    return this.views[vehicleClass(def)];
  }
  /** H while driving: switch this class of vehicle between cockpit and chase, and remember it. */
  toggle(def) {
    const cls = vehicleClass(def);
    this.views = { ...this.views, [cls]: this.views[cls] === "cockpit" ? "chase" : "cockpit" };
    saveVehicleViews(this.views);
    this.reach = null;
    return this.views[cls];
  }
  /** Out of the ride: the next one starts fresh (and the on-foot view never sees any of this). */
  reset() {
    this.key = null;
  }
  /** Whether the seat's view is the driver's choice (cockpit or chase) rather than a fixed seat view. */
  static drives(def, seat) {
    return def.seats[seat]?.role === "driver" && def.kind === "vehicle" && !def.airplane;
  }
  update(dt, r, look, cast, baseFov) {
    const seat = r.def.seats[r.seat];
    const role = seat?.role ?? "passenger";
    const driver = VehicleCamera.drives(r.def, r.seat);
    const key = `${r.index}:${r.seat}`;
    if (key !== this.key) {
      this.key = key;
      this.lastYaw = r.yaw;
      if (driver) look.yaw = r.yaw;
      this.leftYaw = look.yaw;
      this.leftPitch = look.pitch;
      this.idle = 0;
      this.tiltX = this.tiltZ = 0;
      this.orbitYaw = look.yaw;
      this.dist = 0;
      this.reach = null;
      this.fov = baseFov;
      this.eyeOff = null;
    }
    const byLook = this.steersByLook(r.def, r.seat);
    const looked = Math.abs(wrap(look.yaw - this.leftYaw)) > 1e-5 || Math.abs(look.pitch - this.leftPitch) > 1e-5;
    this.idle = looked ? 0 : this.idle + dt;
    const turn2 = wrap(r.yaw - this.lastYaw);
    this.lastYaw = r.yaw;
    if (role !== "gunner" && !byLook) look.yaw += turn2;
    let rel = wrap(look.yaw - r.yaw);
    let want = rel;
    if (seat?.arc !== void 0 && role === "gunner") {
      const off = seat.facing ?? 0;
      want = off + clamp(wrap(rel - off), -seat.arc, seat.arc);
    } else if (driver) want = clamp(rel, -DRIVER_LOOK_LIMIT, DRIVER_LOOK_LIMIT);
    look.pitch = clamp(look.pitch, SEAT_PITCH_MIN, SEAT_PITCH_MAX);
    const mode = r.def.airplane ? "chase" : driver ? this.viewFor(r.def) : "seat";
    if (mode === "chase" && driver && !byLook && this.idle > CHASE_RECENTRE_DELAY) {
      want *= 1 - ease(dt, 2.5);
      look.pitch *= 1 - ease(dt, 2.5);
    }
    look.yaw += wrap(want - rel);
    rel = want;
    this.leftYaw = look.yaw;
    this.leftPitch = look.pitch;
    const air = vehicleClass(r.def) === "air";
    if (mode !== "chase") {
      this.reach = null;
      this.fov = baseFov;
      const follow = role === "gunner" ? 0 : air ? 0.6 : 0.35;
      const maxX = air ? 0.35 : 0.1;
      const maxZ = air ? 0.35 : 0.07;
      this.tiltX += (clamp(r.tilt.pitch * follow, -maxX, maxX) - this.tiltX) * ease(dt, 3);
      this.tiltZ += (clamp(r.tilt.roll * follow, -maxZ, maxZ) - this.tiltZ) * ease(dt, 3);
      const c = Math.cos(rel);
      const s = Math.sin(rel);
      const rx = this.tiltX * c - this.tiltZ * s;
      const rz = this.tiltX * s + this.tiltZ * c;
      this.orbitYaw = look.yaw;
      let eye = driver ? r.cockpitEye : r.seatEye;
      if (driver && r.levelEye) {
        const want2 = { x: r.cockpitEye.x - r.levelEye.x, y: r.cockpitEye.y - r.levelEye.y, z: r.cockpitEye.z - r.levelEye.z };
        const o = this.eyeOff ??= want2;
        const k = ease(dt, COCKPIT_EYE_FOLLOW);
        o.x += (want2.x - o.x) * k;
        o.y += (want2.y - o.y) * k;
        o.z += (want2.z - o.z) * k;
        eye = { x: r.levelEye.x + o.x, y: r.levelEye.y + o.y, z: r.levelEye.z + o.z };
      }
      return { pos: eye, yaw: look.yaw, pitch: look.pitch - rx, roll: rz, fov: baseFov, mode };
    }
    this.tiltX = this.tiltZ = 0;
    this.eyeOff = null;
    const [, hy, hz] = r.def.half;
    const pivot = { x: r.pos.x, y: r.pos.y + hy * 2 + 0.5, z: r.pos.z };
    const speed = Math.hypot(r.vel.x, air ? r.vel.y : 0, r.vel.z);
    const frac = clamp(speed / (r.def.vehicle?.maxSpeed ?? 20), 0, 1);
    this.orbitYaw += wrap(look.yaw - this.orbitYaw) * ease(dt, 5);
    const orbitPitch = clamp(look.pitch * 0.7 - 0.24, -1.1, 0.5);
    const wantDist = r.def.airplane ? 10 + hz * 1.5 : 3.2 + hz * 1.6 + hy + frac * (2 + hz * 0.6);
    this.dist = this.dist ? this.dist + (wantDist - this.dist) * ease(dt, 2) : wantDist;
    const fwd = viewDirection(this.orbitYaw, orbitPitch);
    const back = { x: -fwd.x, y: -fwd.y, z: -fwd.z };
    const hit = cast(pivot, back, this.dist + 0.4);
    const allowed = hit === null ? this.dist : Math.max(0.5, hit - 0.4);
    this.reach = this.reach === null || allowed < this.reach ? allowed : this.reach + (allowed - this.reach) * ease(dt, 3);
    this.fov += (baseFov * (1 + 0.14 * frac) - this.fov) * ease(dt, 3);
    const d = this.reach;
    return { pos: { x: pivot.x + back.x * d, y: pivot.y + back.y * d, z: pivot.z + back.z * d }, yaw: this.orbitYaw, pitch: orbitPitch + 0.08, roll: 0, fov: this.fov, mode };
  }
}
function matchGoal(rules) {
  const n = rules.scoreLimit;
  const minutes = Math.round(rules.timeLimitSeconds / 60);
  const most = (what) => minutes > 0 ? `Most ${what} in ${minutes} min` : `Most ${what}`;
  switch (rules.mode) {
    case "core.deathmatch":
    case "core.roulette":
    case "core.discs":
      return n > 0 ? `First to ${n} kills` : most("kills");
    case "core.tdm":
      return n > 0 ? `First team to ${n} kills` : most("kills");
    case "core.ctf":
      return n > 0 ? `First to ${n} captures` : most("captures");
    case "core.koth":
      return n > 0 ? `Hold the hill: first to ${n} points` : "Hold the hill";
    case "core.elim":
      return n > 0 ? `Last team standing: first to ${n} rounds` : "Last team standing";
    case "core.bomb":
      return n > 0 ? `Plant or defuse: first to ${n} rounds` : "Plant or defuse the bomb";
    case "core.hostage":
      return n > 0 ? `Rescue or guard: first to ${n} rounds` : "Rescue or guard the hostages";
    case "core.breakthrough":
      return "Attack the sectors, or hold them";
    case "core.forts":
      return "Build your fort, then take their flag";
    case "core.coop":
      return "Complete the mission together";
    case "core.zombies":
      return "Survive the waves";
    case "core.horde":
      return "Hold out against the waves";
  }
}
const KILL_CAM_SECONDS = 3.5;
const KILL_CAM_FRAME_MS = 250;
const KILL_CAM_TURN = 0.45;
const FREE_CAM_SPEED = 9;
const FREE_CAM_FAST = 24;
function spectateRule(o) {
  const open = !o.teamMode || o.pureSpectator || o.offline || o.runsMatch;
  return { teamOnly: !open, freeCam: open };
}
const lerpAngle = (a, b, t) => a + angleDelta(a, b) * t;
function freeCamBounds(map) {
  const b = map.bounds ?? fitBounds(map, 12);
  if (!b) return null;
  let low = Infinity;
  let high = -Infinity;
  for (const e of map.entities) {
    low = Math.min(low, e.position[1]);
    high = Math.max(high, e.position[1]);
  }
  if (!Number.isFinite(low)) low = high = 0;
  return { min: { x: b.min[0], y: low - 10, z: b.min[1] }, max: { x: b.max[0], y: high + 60, z: b.max[1] } };
}
class SpectatorCam {
  kill = null;
  /** How the last kill cam ended: skipped (a key), over (its time ran out), or null (in progress, reset or none yet). */
  killCamEnd = null;
  /** The slot followed (-1: none yet). */
  following = -1;
  /** Flying the free camera. */
  free = false;
  /** The free camera's position (set from the view when it starts). */
  freePos = null;
  /** You died to `killer` (a player or NPC, not yourself): the kill cam starts. */
  startKillCam(o) {
    this.kill = { killer: o.killer, weapon: o.weapon, length: (o.seconds ?? KILL_CAM_SECONDS) * 1e3, shown: 0, drawnAt: null, body: { ...o.body }, from: o.from, yaw: o.yaw, pitch: o.pitch, lastSeen: null };
    this.killCamEnd = null;
    this.following = -1;
  }
  /** The kill cam in progress (null when it isn't), for the banner. `left`: seconds of it still to draw. */
  killCam() {
    const k = this.kill;
    if (!k) return null;
    if (k.shown >= k.length) {
      this.kill = null;
      this.killCamEnd = "over";
      return null;
    }
    return { killer: k.killer, weapon: k.weapon, left: (k.length - k.shown) / 1e3 };
  }
  /** Skip the kill cam (a spectator key). */
  endKillCam() {
    if (this.kill) this.killCamEnd = "skipped";
    this.kill = null;
  }
  /** Back in play: everything resets for the next time. */
  reset() {
    this.kill = null;
    this.killCamEnd = null;
    this.free = false;
    this.freePos = null;
  }
  /**
   * The kill cam's view this frame: from behind and above your body, turning (over KILL_CAM_TURN) from where
   * you looked to the killer (`target`: their chest as drawn), or to where the shot came from when they
   * aren't in view. Called once a frame it's drawn: that's what runs its time.
   */
  killCamPose(now, target, cast) {
    const k = this.kill;
    if (!k) return null;
    if (k.drawnAt !== null) k.shown += Math.min(KILL_CAM_FRAME_MS, Math.max(0, now - k.drawnAt));
    k.drawnAt = now;
    if (target) k.lastSeen = { ...target };
    const look = target ?? k.lastSeen ?? k.from;
    const head = { x: k.body.x, y: k.body.y + 1.6, z: k.body.z };
    if (!look) return { pos: head, yaw: k.yaw, pitch: k.pitch };
    const dx = look.x - head.x;
    const dz = look.z - head.z;
    const flat = Math.hypot(dx, dz) || 1;
    const off = { x: -dx / flat * 2.6, y: 1.4, z: -dz / flat * 2.6 };
    const len = Math.hypot(off.x, off.y, off.z);
    const dir = { x: off.x / len, y: off.y / len, z: off.z / len };
    const hit = cast(head, dir, len);
    const d = hit === null ? len : Math.max(0.3, hit - 0.25);
    const pos = { x: head.x + dir.x * d, y: head.y + dir.y * d, z: head.z + dir.z * d };
    const aim = lookAngles(pos, look);
    const t = Math.min(1, k.shown / 1e3 / KILL_CAM_TURN);
    const e = 1 - (1 - t) * (1 - t);
    return { pos, yaw: lerpAngle(k.yaw, aim.yaw, e), pitch: k.pitch + (aim.pitch - k.pitch) * e };
  }
  /** Whom to follow among `candidates` (in slot order): the one followed now if still there, else the first. */
  target(candidates) {
    if (!candidates.length) return null;
    const now = candidates.find((c) => c.slot === this.following);
    if (now) return now;
    this.following = candidates[0].slot;
    return candidates[0];
  }
  /** Next (+1) or previous (-1) player to follow. */
  cycle(step, candidates) {
    if (!candidates.length || !step) return;
    const i = candidates.findIndex((c) => c.slot === this.following);
    const n = candidates.length;
    const next = i < 0 ? step > 0 ? 0 : n - 1 : ((i + Math.sign(step)) % n + n) % n;
    this.following = candidates[next].slot;
  }
  /** Over the shoulder of whom you follow, pulled in where a wall is in the way. */
  followPose(watch, cast) {
    const fwd = viewDirection(watch.yaw, 0.25);
    const at = { x: watch.x, y: watch.y + 1.7, z: watch.z };
    const back = { x: -fwd.x, y: 0.35, z: -fwd.z };
    const len = Math.hypot(back.x, back.y, back.z);
    const dir = { x: back.x / len, y: back.y / len, z: back.z / len };
    const hit = cast(at, dir, 3.2);
    const d = hit === null ? 3.2 : Math.max(0.4, hit - 0.25);
    return { pos: { x: at.x + dir.x * d, y: at.y + dir.y * d, z: at.z + dir.z * d }, yaw: watch.yaw, pitch: -0.2 };
  }
  /** Start (or stop) the free camera, from `from` (the view as it is). */
  setFree(on, from) {
    this.free = on;
    this.freePos = on ? { ...from } : null;
  }
  /** Where the free camera is (null when it isn't flying). */
  get freeAt() {
    return this.freePos;
  }
  /**
   * One step of the free camera: `forward`/`right` (-1..1) along the view, `up` (-1..1) straight up, for
   * `dt` seconds, kept inside `bounds`. Returns whether it moved.
   */
  moveFree(dt, forward, right, up, yaw, pitch, fast, bounds) {
    const p = this.freePos;
    if (!p || !forward && !right && !up) return false;
    const speed = (fast ? FREE_CAM_FAST : FREE_CAM_SPEED) * dt;
    const f = viewDirection(yaw, pitch);
    const r = { x: Math.cos(yaw), z: -Math.sin(yaw) };
    p.x += (f.x * forward + r.x * right) * speed;
    p.y += (f.y * forward + up) * speed;
    p.z += (f.z * forward + r.z * right) * speed;
    if (bounds) {
      p.x = Math.min(bounds.max.x, Math.max(bounds.min.x, p.x));
      p.y = Math.min(bounds.max.y, Math.max(bounds.min.y, p.y));
      p.z = Math.min(bounds.max.z, Math.max(bounds.min.z, p.z));
    }
    return true;
  }
}
function followable(poses, me, rule, teamOf, npcBase) {
  const mine = teamOf(me);
  return poses.filter((p) => p.alive && p.slot !== me && p.slot < npcBase && (!rule.teamOnly || mine !== void 0 && teamOf(p.slot) === mine)).sort((a, b) => a.slot - b.slot);
}
const PING_STYLES = {
  mark: { color: "#ffd24a", icon: "●", word: "", name: "Mark", hint: "What you aim at", ms: 6e3, callout: "Look here!" },
  enemy: { color: "#ff3b3b", icon: "◆", word: "Enemy", name: "Enemy", hint: "The one in your sights", ms: 4e3, callout: "Enemy here!" },
  go: { color: "#4ad6ff", icon: "▲", word: "Go", name: "Go here", hint: "Head for this spot", ms: 8e3, callout: "Go here!" },
  danger: { color: "#ff9f1a", icon: "!", word: "Danger", name: "Danger", hint: "Watch this spot", ms: 8e3, callout: "Danger here!" },
  item: { color: "#7dff7a", icon: "+", word: "Item", name: "Item", hint: "The pickup nearest the spot", ms: 8e3, callout: "Item here!" },
  defend: { color: "#c39bff", icon: "■", word: "Defend", name: "Defend", hint: "Hold this spot", ms: 1e4, callout: "Defend here!" }
};
const pingStyle = (kind) => PING_STYLES[kind ?? "mark"];
const itemName = (id) => {
  try {
    return getItem(id)?.displayName ?? "Item";
  } catch {
    return "Item";
  }
};
const pingCallout = (kind, item) => kind === "item" && item ? `${itemName(item)} here!` : pingStyle(kind).callout;
const CHAT_WHEEL_TYPE = 99;
const moveKeys = () => {
  const k = ["forward", "left", "back", "right"].map((a) => hintKey(a));
  return k.every((x) => x.length === 1) ? k.join("") : k.join("/");
};
const MULTI_KILL_MS = 4e3;
const PROGRESS_BOARD_MS = 2e3;
const PROGRESS_SECS = 5;
const PRIZE_REACH = 1.1;
const LEAN_VIEW_ROLL = 0.07;
const DODGE_VIEW_ROLL = 0.035;
const ROLL_VIEW_ROLL = 0.06;
const LOADING_BOARD_HOLD_MS = 1600;
const MATCH_CHARACTERS_FIRST_MS = 9e4;
const LOADING_STAGE_AFTER_MS = 4e3;
const $ = (id) => document.getElementById(id);
class GameSession {
  constructor(opts) {
    this.opts = opts;
    this.view = new GameView(opts.engine);
    tapPropModels(this.view.models);
    this.view.showHitboxes = loadHitboxOverlay();
    this.view.insigniaOf = (slot) => slot < NPC_ID_BASE ? this.hud.insignia(slot) : null;
    this.hud.onRankUp = (slot) => this.view.rankUp(slot);
    this.hud.rankPoints = () => opts.career?.points?.() ?? 0;
    if (botDebugWanted() && opts.transport instanceof LocalTransport) {
      const v = this.botDebug = new BotDebugView(this.view.scene, () => this.view.scene.activeCamera, (slot) => this.hud.name(slot));
      opts.transport.botDebug((f) => v.update(f));
    }
    this.input = new InputState(opts.canvas);
    this.input.onNotice = (text) => this.hud.showMessage(text, 6);
    this.hud.categoryKeys = CATEGORY_ACTIONS.map((a) => hintKey(a));
    this.sfx = new SessionAudio(opts.audio, () => this.slot);
    this.sfx.shielded = (slot) => this.shieldedSlots.has(slot);
    this.captions = new SoundCaptions(opts.audio, (slot) => {
      if (this.allied) return slot < NPC_ID_BASE ? "friend" : "enemy";
      const mine = this.hud.team(this.slot);
      return mine && mine.id === this.hud.team(slot)?.id ? "friend" : "enemy";
    });
    if (testMode()) this.captions.log = [];
    syncPrefs();
    this.weatherSound = new WeatherAudio(opts.audio);
    this.activeSound = new ActiveSounds(opts.audio);
    this.engineSound = new EngineSounds(opts.audio);
    this.showStats = opts.showStats || loadPerfOverlay();
    this.input.onToggle.set("F3", () => this.setShowStats(!this.showStats));
    this.input.onAction.set("bigMap", () => {
      if (!this.bigMap) return;
      this.bigMap.hidden = !this.bigMap.hidden;
      if (!this.bigMap.hidden) this.hud.pickup(`Map (${hintKey("bigMap")} to put it away)`);
    });
    if (opts.exitOnF5) this.input.onToggle.set("F5", () => this.exit());
    this.input.onAction.set("specCamera", () => {
      if (this.outOfPlay || this.spectator || this.local && !this.local.alive && this.phase === "playing") this.input.toggleSpectateCamera();
    });
    this.input.onAction.set("joinGame", () => {
      if (this.spectator) this.setSpectating(false);
    });
    this.input.onAction.set("switchTeam", () => this.switchTeam());
    const ride = () => {
      const r = this.seat && this.local?.alive ? this.mounts?.mounts.get(this.seat[0]) : void 0;
      return r && r.def.kind === "vehicle" && !r.def.airplane ? r : void 0;
    };
    this.input.onAction.set("vehicleCamera", () => {
      const r = ride();
      if (!r) return;
      const k = hintKey("vehicleCamera");
      if (VehicleCamera.drives(r.def, this.seat[1])) {
        const view = this.vehicleCam.toggle(r.def);
        this.hud.pickup(view === "chase" ? `Chase camera (${k} for the cockpit)` : `Cockpit view (${k} for the chase camera)`);
      } else this.hud.pickup("Riders look out from their seat (the driver can use the chase camera)");
    });
    this.input.onAction.set("thirdPerson", () => {
      if (ride()) return;
      this.thirdPerson = !this.thirdPerson;
      this.hud.pickup(this.thirdPerson ? `Third-person view (${hintKey("thirdPerson")} to go back)` : "First-person view");
    });
    this.input.onAction.set("lastWeapon", () => {
      if (this.lastWeapon && this.local?.inventory.has(this.lastWeapon)) this.requestWeapon(this.lastWeapon);
    });
    this.wheel.onPoint = (x, y) => this.input.aimWheel(x, y);
    this.wheel.onTouchPick = () => this.input.closeWheel(true);
    this.wheel.onTouchCancel = () => this.input.closeWheel(false);
    this.orderWheel.onPoint = (x, y) => this.input.aimWheel(x, y);
    this.orderWheel.onTouchPick = () => this.input.closeWheel(true);
    this.orderWheel.onTouchCancel = () => this.input.closeWheel(false);
    this.pingWheel.onPoint = (x, y) => this.input.aimWheel(x, y);
    this.pingWheel.onTouchPick = () => this.input.closeWheel(true);
    this.pingWheel.onTouchCancel = () => this.input.closeWheel(false);
    this.chatWheel.onPoint = (x, y) => this.input.aimWheel(x, y);
    this.chatWheel.onTouchPick = () => this.input.closeWheel(true);
    this.chatWheel.onTouchCancel = () => this.input.closeWheel(false);
    this.input.onAction.set("chat", () => this.openChat());
    this.input.onAction.set("teamChat", () => this.openChat(true));
    this.chatBox.onSend = (text, team) => this.opts.transport.sendChat?.(text, team);
    this.chatBox.onOpen = (on) => {
      this.input.setTyping(on);
      this.chatLocked = on && this.input.locked;
    };
    if (isTouchDevice()) {
      this.touch = new TouchControls(this.input, $("hud"), { pause: () => this.input.setTouchEngaged(false), tips: this.opts.tips !== false });
      this.input.onEngage = () => {
        this.touch?.setActive(this.input.touchEngaged);
        this.updatePause();
      };
    }
    this.hud.reset();
    const fresh = $("loading-screen").hidden;
    this.hud.showLoading(fresh ? { name: "Loading", mode: "", picture: null } : null, 0.1);
    this.hud.setLoadingCard({ goal: "" });
    this.setUpCoach();
    const signal = this.abort.signal;
    const offOptics = onOpticsChange((op) => {
      ownOpticsChanged();
      this.opts.transport.sendOptics?.({ ...op });
    });
    signal.addEventListener("abort", offOptics);
    const lock = () => {
      opts.audio.unlock();
      if (this.touch) {
        if (!this.input.touchEngaged && !isFullscreen() && !testMode()) void toggleFullscreen().then(() => screen.orientation.lock?.("landscape")).catch(() => void 0);
        this.input.setTouchEngaged(true);
        return;
      }
      requestMouse(opts.canvas);
    };
    this.takeMouse = lock;
    if (opts.range && opts.transport instanceof LocalTransport) this.wireRangePicker(opts.transport, lock, signal);
    opts.canvas.addEventListener("click", lock, { signal });
    $("resume").addEventListener("click", lock, { signal });
    $("exitmatch").addEventListener("click", () => this.confirmLeave(), { signal });
    $("respawn-now").addEventListener(
      "click",
      () => {
        this.input.respawnQueued = true;
        lock();
      },
      { signal }
    );
    $("pause-spectate").addEventListener(
      "click",
      () => {
        this.setSpectating(!this.spectator);
        lock();
      },
      { signal }
    );
    $("pause-team").addEventListener("click", () => this.switchTeam(), { signal });
    this.hud.onJoinTeam = (team) => this.switchTeam(team);
    $("exitmatch").textContent = opts.exitLabel;
    this.pauseMenu = new PauseMenu(
      {
        resume: () => {
          lock();
          ((this.pauseMenu.tab === "host" ? document.getElementById("hc-resume") : null) ?? $("resume")).focus();
        },
        overlay: () => document.getElementById("bm-pick-wrap") ?? document.getElementById("bot-manager") ?? document.getElementById("leave-confirm") ?? document.getElementById("online-confirm") ?? this.mapPicker,
        opened: () => this.drawPause(true),
        // MapMaker TEST: back from the top goes back to MapMaker.
        ...opts.exitOnF5 ? { top: { label: "MapMaker", act: () => this.exit() } } : opts.range ? { top: { label: opts.rangeBack ?? "Armory", act: () => this.exit() } } : {}
      },
      signal
    );
    $("pause-class").addEventListener(
      "click",
      () => {
        this.input.classMenu = true;
        lock();
      },
      { signal }
    );
    const hostBtn = $("host-game");
    const hostInfo = $("host-info");
    hostBtn.hidden = !opts.hostable || !(opts.transport instanceof LocalTransport) || this.offlineOnly;
    hostInfo.hidden = true;
    hostBtn.textContent = "Host with code only (not listed)";
    hostBtn.disabled = false;
    hostBtn.addEventListener("click", () => void this.startHosting(hostBtn, hostInfo), { signal });
    if (opts.hosting && opts.transport instanceof LocalTransport) {
      const local = opts.transport;
      this.peerHost = opts.hosting.peer;
      this.peerHost.admit = (link) => local.accept(link);
      local.joinCode = this.peerHost.code;
      if (opts.hosting.listing !== void 0) {
        $("host-list").checked = true;
        $("host-name").value = opts.hosting.listing;
      }
      void this.showHostInfo(hostBtn, hostInfo, this.peerHost.code);
    }
    this.hostPanel = this.makeHostPanel();
    $("go-online").addEventListener("click", () => this.peerHost ? void 0 : hubSetting() ? this.confirmGoOnline() : void this.goOnline(false), { signal });
    $("go-offline").addEventListener("click", () => this.peerHost && this.goOffline(), { signal });
    const pub = $("host-public");
    const listBox = $("host-list");
    const listName = $("host-name");
    pub.hidden = hostBtn.hidden || !hubSetting();
    listBox.checked = !!opts.hosting && opts.hosting.listing !== void 0;
    listName.value = opts.hosting?.listing ?? "";
    const showName = () => listName.hidden = !listBox.checked;
    showName();
    listBox.addEventListener("change", () => (showName(), this.updateListing()), { signal });
    listName.addEventListener("change", () => this.updateListing(), { signal });
    if (!opts.hosting && opts.autoHost) void this.goOnline(false);
    const sens = $("mouse-sens");
    const sensVal = $("mouse-sens-val");
    const zoomSens = $("zoom-sens");
    const zoomSensVal = $("zoom-sens-val");
    const padLook = $("pad-look");
    const padLookVal = $("pad-look-val");
    const padZoom = $("pad-zoom");
    const padZoomVal = $("pad-zoom-val");
    const padDead = $("pad-dead");
    const padDeadVal = $("pad-dead-val");
    const invert = $("mouse-invert");
    const assist = $("aim-assist");
    const showMouse = () => {
      assist.checked = this.input.mouse.aimAssist;
      sens.value = String(this.input.mouse.sensitivity);
      sensVal.textContent = `${this.input.mouse.sensitivity.toFixed(1)}×`;
      zoomSens.value = String(this.input.mouse.zoomSensitivity);
      zoomSensVal.textContent = `${this.input.mouse.zoomSensitivity.toFixed(2)}×`;
      padLook.value = String(this.input.mouse.padLook);
      padLookVal.textContent = `${this.input.mouse.padLook.toFixed(2)}×`;
      padZoom.value = String(this.input.mouse.padZoom);
      padZoomVal.textContent = `${this.input.mouse.padZoom.toFixed(2)}×`;
      padDead.value = String(this.input.mouse.padDeadzone);
      padDeadVal.textContent = this.input.mouse.padDeadzone.toFixed(2);
      invert.checked = this.input.mouse.invertY;
    };
    showMouse();
    const mouseChanged = () => {
      this.input.mouse = { sensitivity: Number(sens.value) || 1, zoomSensitivity: Number(zoomSens.value) || 1, padLook: Number(padLook.value) || 1, padZoom: Number(padZoom.value) || 1, padDeadzone: Number(padDead.value) || 0.15, invertY: invert.checked, aimAssist: assist.checked };
      saveMousePrefs(this.input.mouse);
      showMouse();
    };
    sens.addEventListener("input", mouseChanged, { signal });
    zoomSens.addEventListener("input", mouseChanged, { signal });
    for (const r of [padLook, padZoom, padDead]) r.addEventListener("input", mouseChanged, { signal });
    invert.addEventListener("change", mouseChanged, { signal });
    assist.addEventListener("change", mouseChanged, { signal });
    const perfBox = $("perf-overlay");
    perfBox.checked = this.showStats;
    perfBox.addEventListener("change", () => this.setShowStats(perfBox.checked), { signal });
    const reportBtn = $("perf-report");
    const reportNote = $("perf-report-note");
    reportBtn.addEventListener(
      "click",
      () => {
        if (!this.perf.visible) {
          this.setShowStats(true);
          reportNote.textContent = "Measuring now: play a minute (as when it was slow), then copy the report.";
          return;
        }
        const text = this.perf.report({
          renderer: this.opts.rendererKind,
          match: this.opts.transport.label,
          map: this.map?.metadata.name ?? "?",
          mode: this.rules?.mode ?? "?",
          players: this.view.avatarCount + 1,
          ping: `${this.opts.transport.rttMs.toFixed(0)} ms`
        });
        void navigator.clipboard?.writeText(text).then(
          () => reportNote.textContent = "Copied: paste it into a message.",
          () => reportNote.textContent = "Copying was blocked: select the report below and copy it."
        );
        const box = document.getElementById("perf-report-text");
        box.value = text;
        box.hidden = false;
      },
      { signal }
    );
    const recordBtn = $("perf-record");
    const recordNote = $("perf-record-note");
    recordBtn.addEventListener(
      "click",
      () => {
        if (this.recorder) {
          this.stopRecording();
          recordBtn.textContent = "Start recording";
          recordNote.textContent = "Saved to your downloads: send that file.";
          return;
        }
        this.recorder = new PerfRecorder(() => this.recorderContext());
        recordBtn.textContent = "Stop and save";
        recordNote.textContent = "Recording: play on. Stop here (or leave the match) to save the file.";
      },
      { signal }
    );
    const traceBtn = $("perf-trace");
    traceBtn.addEventListener(
      "click",
      () => {
        if (traceBtn.disabled) return;
        traceBtn.disabled = true;
        recordNote.textContent = "Tracing for 10 s: close this menu and play.";
        const x = this.recorderContext();
        void captureTrace(10, `tiletrigger-${fileStamp(x.map)}`, { map: x.map, mode: x.mode, players: x.players, renderer: x.renderer }).then((n) => {
          traceBtn.disabled = false;
          recordNote.textContent = `Trace saved to your downloads (${n} spans).`;
        });
      },
      { signal }
    );
    const bloodBox = $("blood-toggle");
    bloodBox.checked = this.view.blood.enabled;
    bloodBox.addEventListener(
      "change",
      () => {
        this.view.blood.enabled = bloodBox.checked;
        try {
          localStorage.setItem(BLOOD_PREF_KEY, bloodBox.checked ? "on" : "off");
        } catch {
        }
      },
      { signal }
    );
    this.sfx.bloodOn = (victim) => this.view.blood.wet(this.view.bloodKind(victim));
    const ranksBox = $("ranks-toggle");
    ranksBox.checked = ranksOn();
    ranksBox.addEventListener("change", () => {
      saveRanksOn(ranksBox.checked);
      this.hud.updateRanks(this.scores, this.slot);
    }, { signal });
    window.addEventListener(RANKS_EVENT, () => ranksBox.checked = ranksOn(), { signal });
    const flashBox = $("reduce-flashing");
    flashBox.checked = reduceFlashing();
    flashBox.addEventListener("change", () => saveReduceFlashing(flashBox.checked), { signal });
    window.addEventListener(REDUCE_FLASHING_EVENT, () => flashBox.checked = reduceFlashing(), { signal });
    const aimSel = $("aim-mode");
    const shakeSel = $("camera-shake");
    const vibBox = $("pad-vibration");
    const vibStrength = $("pad-vibration-strength");
    $("pad-vibration-row").hidden = !vibrationSupported();
    const showCombat = () => {
      const c = combatPrefs();
      aimSel.value = c.aim;
      shakeSel.value = c.shake;
      vibBox.checked = c.vibration;
      vibStrength.value = String(c.vibrationStrength);
      vibStrength.disabled = !c.vibration;
    };
    showCombat();
    aimSel.addEventListener("change", () => saveCombatPrefs({ aim: aimSel.value }), { signal });
    shakeSel.addEventListener("change", () => saveCombatPrefs({ shake: shakeSel.value }), { signal });
    vibBox.addEventListener("change", () => saveCombatPrefs({ vibration: vibBox.checked }), { signal });
    vibStrength.addEventListener("change", () => {
      saveCombatPrefs({ vibrationStrength: Number(vibStrength.value) });
      rumble(hitRumble(0.6), this.input.padActive);
    }, { signal });
    window.addEventListener(COMBAT_PREFS_EVENT, showCombat, { signal });
    const roomBox = $("room-lights");
    roomBox.checked = roomLightsOn();
    roomBox.addEventListener("change", () => saveRoomLights(roomBox.checked), { signal });
    window.addEventListener(ROOM_LIGHTS_EVENT, () => roomBox.checked = roomLightsOn(), { signal });
    this.sfx.worldImpact = (from, to) => {
      const struck = this.view.surfaceStruck(from, to);
      return impactSoundId(struck ? impactStyle(struck).sound : "hard");
    };
    this.sfx.roomAt = (at) => this.rooms.sizeAt(at, performance.now());
    this.opts.audio.roomEcho = (_id, at) => {
      if (!at) return this.listenerRoom.size;
      const ear = this.opts.audio.earAt;
      return Math.abs(at.x - ear.x) + Math.abs(at.z - ear.z) > ROOM.far ? null : this.rooms.sizeAt(at, performance.now());
    };
    this.sfx.stepSound = (at) => {
      const under = this.view.surfaceUnder(at);
      return under ? footstepSoundId(under) : "footstep";
    };
    this.sfx.blockPresent = (i) => this.scenario?.present(i) ?? true;
    this.view.scenario.liquids.fx.onSplash = (at) => this.sfx.splash(at);
    const bodiesSel = $("bodies-setting");
    bodiesSel.value = this.view.bodies;
    bodiesSel.addEventListener(
      "change",
      () => {
        this.view.bodies = bodiesSel.value === "fade" ? "fade" : "stay";
        try {
          localStorage.setItem(BODIES_PREF_KEY, this.view.bodies);
        } catch {
        }
      },
      { signal }
    );
    window.addEventListener("tiletrigger:first-person", () => this.view.setFirstPersonMode(loadFirstPersonMode()), { signal });
    bindFullscreenButton($("pause-fullscreen"), signal);
    document.addEventListener("pointerlockchange", () => this.updatePause(), { signal });
    window.addEventListener(
      "keydown",
      (e) => {
        if (this.fightHint && !this.fightHint.hidden && !this.input.locked && e.code !== "Escape" && !e.repeat && !/^(F\d+|Shift|Control|Alt|Meta|Tab)/.test(e.code)) this.takeMouse?.();
        if (e.code === "Escape" && !this.input.locked && $("pause").hidden && !this.pauseAsked && (this.loadingUp || this.phase === "countdown" || !this.engaged)) {
          this.pauseAsked = true;
          this.updatePause();
          if (!this.loadingUp && this.phase !== "countdown") {
            e.preventDefault();
            e.stopPropagation();
            return;
          }
        }
        if (this.picker?.isOpen && $("pause").hidden) {
          if (e.code === "Escape" && !e.repeat) this.picker.close(false);
          else if (this.picker.key(e)) e.preventDefault();
          if (e.code === "Escape" || e.target !== this.picker.root.querySelector("input")) e.stopImmediatePropagation();
          return;
        }
        const paused = !$("pause").hidden;
        if (paused && e.code !== "Escape" && this.pauseMenu.key(e)) {
          e.preventDefault();
          e.stopImmediatePropagation();
          return;
        }
        if (e.code !== "Escape") return;
        const dialog = this.pauseMenu.dialogOpen;
        if (this.input.locked && !dialog) {
          if (pageHoldsEscape() && !e.repeat) document.exitPointerLock();
          return;
        }
        if (this.input.locked) releasePointer();
        if (!paused && this.voteHud?.open && !this.votePause) {
          this.votePause = true;
          return this.updatePause();
        }
        if (!paused && !dialog) return;
        e.preventDefault();
        e.stopPropagation();
        if (browserTookEscape(e)) return;
        const t = e.target;
        if (t && (t.tagName === "TEXTAREA" || t.tagName === "INPUT" && !["checkbox", "radio", "range", "button"].includes(t.type))) return t.blur();
        this.pauseMenu.back();
      },
      { signal, capture: true }
    );
    opts.transport.start(
      (m) => {
        if (!perfProbe.on) return this.onMessage(m);
        const t0 = performance.now();
        this.onMessage(m);
        const t1 = performance.now();
        perfProbe.msg += t1 - t0;
        if (perfProbe.trace) perfProbe.mark("tt:net in", t0, t1);
      },
      // The link closed by itself: after the welcome that's a lost connection (a sleeping phone, a network blip), not a refusal.
      (reason) => this.exit(reason, this.welcomed && !this.rejected ? "lost" : void 0)
    );
  }
  opts;
  view;
  hud = new Hud();
  /** Damage numbers and the spray pattern (combatReadouts.ts; HUD options, off by default). */
  damageNumbers = new DamageNumbers(document.getElementById("damage-numbers"));
  spray = new SprayReadout(document.getElementById("spray-readout"));
  input;
  /** The weapon wheel by category (hold Q, hold a controller's Y, or the Weapons button on a phone). */
  wheel = new CategoryWheel(document.getElementById("hud"));
  /** Each weapon category's last pick (the wheel's quick flick and the category keys come back to it). */
  categoryPicks = new CategoryPicks();
  /** The weapon last told to categoryPicks. */
  notedHeld = 0;
  /** Fireteams: the order wheel (hold B, hold a controller's d-pad up, or the Orders button on a phone). */
  orderWheel = new WeaponWheel(document.getElementById("hud"), "order-wheel");
  /** The quick-chat wheel (the controller's d-pad up held; touch's Chat button): the quick messages on a ring. */
  chatWheel = new WeaponWheel(document.getElementById("hud"), "chat-wheel");
  /** The ping wheel (the ping key held, the controller's d-pad up held, touch's Ping): Mark and the callouts. */
  pingWheel = new WeaponWheel(document.getElementById("hud"), "ping-wheel");
  /** Text chat and quick messages, bottom left (chatBox.ts); the box opens with Enter or the team chat key. */
  chatBox = new ChatBox(document.getElementById("hud"));
  /** Players muted on this device (chatMute.ts): their chat and quick messages are not shown. */
  mutes = new MuteList();
  /** The host relays text chat (its welcome said `ch`). */
  chatHost = false;
  /** Chat lines that came (shown or muted), for the tests. */
  chatHeard = 0;
  /** The chat box opened with the mouse locked: losing the lock (Esc) closes it. */
  chatLocked = false;
  /** Fireteams' squad HUD: your squad's portraits, health and order; its minimap markers and colour (Part 2). */
  squadHud = new SquadHud(document.getElementById("hud"), (look) => this.opts.portraitOf?.(look) ?? Promise.reject(new Error("no portraits")));
  /** Fireteams: you lead a squad now (its id), and its current order (the HUD's line); null: you lead none. */
  squadLed = null;
  squadOrder = null;
  /** Phones and tablets: the on-screen controls (null with a mouse). */
  touch = null;
  interp = new Interpolator();
  sfx;
  /** Sound captions (Options → Accessibility; soundCaptions.ts): idle while the setting is off. */
  captions;
  /** The weather's rain and wind (weatherAudio.ts), and the weather last shown. */
  weatherSound;
  /** Looped sounds (sound pass 2, loopAudio.ts): zones and burning flares, vehicle engines, the map's ambience bed. */
  activeSound;
  engineSound;
  ambience = null;
  /** The listener's room and the rooms sounds come from (audio/roomEcho.ts): the indoor bed and the room echoes. */
  listenerRoom = new ListenerRoom((at) => this.view.roomShape(at));
  /** Tests: hear the room from here instead of from the camera (the e2e flow walks the ear in and out of a room). */
  roomEar = null;
  rooms = new RoomCache((at) => this.view.roomShape(at));
  /** The day cycle's start hour (null: no cycle) and whether its bed is the night's now (null: no cycle). */
  dayStart = null;
  ambienceDark = null;
  weatherKey = "";
  abort = new AbortController();
  slot = -1;
  local = null;
  /** Ends bullets' shot shapes for your prediction's physics (game/propShotMeshes.ts). */
  detachShots = null;
  /** This player has had a life in this match (the first one may start looking up or down: Play from here). */
  livedBefore = false;
  /** Spawns, portals, jump pads and ziplines read off movement, for their effects (gameplayFxWatch.ts). */
  fxWatch = null;
  map = null;
  scenario = null;
  /** Physics barrels as drawn this frame (reused: ScenarioState.barrelPoses). */
  barrelPoses = /* @__PURE__ */ new Map();
  /** When each objective last changed state, for fading out finished ones on the HUD. */
  objectiveChanged = /* @__PURE__ */ new Map();
  phase = "playing";
  timeLeft = 0;
  scores = [];
  serverStats = null;
  winner = null;
  /** Last known health fraction of every player and NPC, for the target bar. */
  hp = /* @__PURE__ */ new Map();
  rules = null;
  /** Your recent kills (ms), for the multi-kill rhythm of the kill marker. */
  killTimes = [];
  /** Out of play: the kill cam, following someone and the free camera (spectatorCam.ts). */
  specCam = new SpectatorCam();
  /** Your trigger and sprint before each input goes out (triggerLatch.ts). */
  triggerLatch = new TriggerLatch();
  /** Your rounds as drawn, settled by the match's word on where they went (ownRounds.ts: one shot, one hole). */
  /** What the match's messages start on screen (flashes, tracers, holes, blood, blasts), run on the frame's time (eventFx.ts). */
  eventFx = new EventFx({
    budgetMs: fxBudgetFrom(typeof location === "undefined" ? "" : location.search, !!testMode() || typeof navigator !== "undefined" && navigator.webdriver === true),
    passThrough: () => typeof document !== "undefined" && document.hidden
  });
  ownRounds = new OwnRounds({ removeHole: (r) => this.view.impacts.removeHole(r), moveHole: (r, by) => this.view.impacts.moveHole(r, by) });
  /** The frame time, smoothed (s): how far a slow frame's shots are spread back to their ticks (shotDelay). */
  frameEwma = 1 / 60;
  /** Spectating by choice (the roster marks you `sp`): out of the match until you join again. */
  spectator = false;
  /** Your match for your career (careerTally.ts) and your profile card under the scoreboard (profileCard.ts): with `opts.career` only. */
  careerTally = null;
  profileCard = null;
  /** Another player's card, opened from a scoreboard row (playerCard.ts). */
  playerCard = null;
  /** The host lets players spectate by choice (welcome `spectate`). */
  canSpectate = false;
  /** The host lets players switch team mid-match (welcome `ts`) and this is a team mode. */
  canSwitchTeam = false;
  /** Out of play this frame: spectating, or dead in a running match. */
  outOfPlay = false;
  /** Something to use in reach (the use prompt's own test, updateScenarioHud): touch's Use button shows. */
  useHere = false;
  /** The latest shot that hit you: who fired it and from where (the kill cam looks there when the killer isn't in view). */
  lastHitBy = null;
  /** Where the free camera may fly. */
  freeBounds = null;
  /** The view angles sent last tick (turning while watching counts as activity). */
  sentLook = { yaw: NaN, pitch: NaN };
  /** The name shown for whoever you just hit (targetLabel: in Roulette, with the character they wear this life). */
  targetLabel(target) {
    const name = this.hud.name(target);
    if (target >= NPC_ID_BASE) return name;
    return targetLabel(name, builtInLook(this.looks.get(target))?.name, !!this.rules && rouletteOn(this.rules));
  }
  /** Hit confirmation on the crosshair for your shot: head, armor or body, told apart by shape (and by sound, in SessionAudio). */
  /** The drag a weapon's rounds fly with under this match's ballistics, so drawn rounds slow as the host's do. */
  dragOf(def) {
    const b = def ? gunplayOf(def).ballistic : null;
    return b ? bulletPhysics(b, this.rules ?? {}).drag : 0;
  }
  /** A round of `def` fired from `from` hit you: the view's hit kick (view.hitKick), a pellet its share of the blast. */
  kickMe(def, from) {
    if (!def) return;
    const me = this.view.cameraPosition();
    const dx = from.x - me.x;
    const dz = from.z - me.z;
    const len = Math.hypot(dx, dz) || 1;
    const side = (dx * Math.cos(this.input.yaw) - dz * Math.sin(this.input.yaw)) / len;
    const power = stoppingPower(def) / Math.max(1, def.pellets);
    this.view.hitKick(power, side);
    rumble(hitRumble(power * Math.max(1, Math.min(3, def.pellets / 3))), this.input.padActive);
  }
  hitFeedback(hits, zones, armor) {
    const target = hits.find((h) => h !== null && h !== void 0);
    if (target === void 0) return;
    const head = zones?.some((z, i) => z === 1 && hits[i] !== null && hits[i] !== void 0) ?? false;
    const shield = hits.every((h, i) => h === null || h === void 0 || this.shieldedSlots.has(h) || zones?.[i] === SHIELD_ZONE);
    this.hud.hit(shield ? "shield" : head ? "head" : armor ? "armor" : "body");
    this.hud.showTarget(this.targetLabel(target), this.hp.get(target) ?? 1, target >= NPC_ID_BASE ? "#e74c3c" : this.hud.team(target)?.color ?? "#ff8a3d", target >= NPC_ID_BASE ? -1 : this.hud.teamIndex(target));
  }
  /** Players under spawn protection in the last snapshot (FX_PROTECTED): your hits on them show the shield marker. */
  shieldedSlots = /* @__PURE__ */ new Set();
  /** Held weapon, life and seat last frame: a change lets a toggled aim go. */
  aimState = "";
  outcome = null;
  /** Role and faction of each NPC seen, for names and looks. */
  npcInfo = /* @__PURE__ */ new Map();
  /** Character look of each player slot (from the roster). */
  looks = /* @__PURE__ */ new Map();
  /** Tests (the flashing flow's jackpot moment): Roulette's jackpot card and glow, as a jackpot life shows them, in any match. */
  testJackpot() {
    if (!this.map) return;
    this.rouletteHud ??= new RouletteHud(this.hud, this.input, this.map, () => this.rules, () => this.slot, this.opts.portraitOf);
    this.rouletteHud.spawned(this.looks.get(this.slot) ?? DEFAULT_LOOK, 1);
  }
  /** A player plays another look from now (Random characters): their body, size, portrait and arms follow. */
  relook(slot, look) {
    this.looks.set(slot, look);
    const entry = this.lastRoster?.find((p) => p.slot === slot);
    if (entry) {
      entry.look = look;
      this.hud.setRoster(this.lastRoster);
    }
    if (slot === this.slot) {
      this.view.setLocalLook(look);
      if (this.local) this.local.scale = this.sizeOf(slot);
      const want = look;
      this.portraitLook = want;
      void this.opts.portraitOf?.(want).then((src) => {
        if (this.portraitLook !== want) return;
        this.hud.setPortrait(src);
        this.profileCard?.setPortrait(src);
      }, () => void 0);
    }
    this.view.characters.preload({ look });
  }
  /** The look the HUD portrait is (being) shown for: a late portrait for an earlier body doesn't replace a newer one. */
  portraitLook = null;
  /** A player's body scale: their look's size (class, or its own size stat), as the match plays it (Character sizes and stats). */
  sizeOf(slot) {
    const size = matchStats(this.looks.get(slot), this.rules ?? {}).size;
    return this.rlTiny.has(slot) ? size * TINY_SIZE : size;
  }
  botStates = [];
  /** The bot debug view (`?botdebug=1`, host or offline: botDebugView.ts), when asked for. */
  botDebug = null;
  outbox = [];
  /** The whole-map canvas (M). */
  bigMap = document.getElementById("bigmap");
  showStats;
  closed = false;
  /** Pickups currently taken (hidden until they respawn). */
  taken = /* @__PURE__ */ new Set();
  /** Random weapon pickups holding something other than what was placed (snapshot `pw`). */
  pickupItems = /* @__PURE__ */ new Map();
  /** Weapons the fallen dropped, lying now (snapshot `dw`). */
  drops = [];
  /** The weapon the player asked for, until the host has switched to it (weaponRequest.ts). */
  weaponAsk = new WeaponRequest();
  /** Ground hazards from the latest snapshot, and your own status effects. */
  zones = [];
  /** Turrets, sentries and vehicles, and your seat in one: [mount entity index, seat, gun heat %]. */
  mounts;
  /** Where riders are drawn (on their seats, see riderPlacement.ts). */
  riderPlacement = new RiderPlacement();
  covers;
  ammoBoxes;
  /** Freeze blasts' blocks of ice (snapshot `ic`): drawn, and solid in the prediction physics. */
  ice;
  /** Seconds of UAV sweep left for your side: enemies show on the minimap. */
  uav = 0;
  /** H: a camera over your shoulder, to see your own character. */
  thirdPerson = false;
  /** What you carried when the kept first-person guns were last trimmed (View.trimViewmodels): the map and its codes. */
  carriedInventory = null;
  carried = "";
  /** Third person: your own gun's last turn from the view onto the crosshair point (tests: `__cs.tpAim()`). */
  tpAim = null;
  /** Riding: the cockpit or chase camera (H switches while driving, remembered per ground / air). */
  vehicleCam = new VehicleCamera();
  /** The riding view this frame (cockpit, chase or a rider's seat), null on foot: for tests. */
  rideView = null;
  /** The join code's registration while this match is hosted for friends. */
  peerHost;
  /** The pause menu's Match section (bots, map, restart, end) and the match's settings while you run it. */
  hostPanel;
  hostState = null;
  mapPicker = null;
  /** The pause menu's tabs, keys and controller. */
  pauseMenu;
  /** When the pause menu's scores were last drawn. */
  pauseDrawnAt = 0;
  /** The host has a relay set up (Options → Relay), for the game browser's badge. */
  relayOn = false;
  tpClose = false;
  /** Your position as drawn this frame (blended between prediction ticks). */
  drawnPos = { x: 0, y: 0, z: 0 };
  /** Smoothed ground speed of drawnPos (m/s). */
  drawnSpeed = 0;
  /** Seconds your minimap stays jammed (enemy Counter-UAV), and your kill streak. */
  jam = 0;
  streak = 0;
  /** Classes: whether the match has them, every player's class (CLASS_IDS index), and your own class state (PrivateState.cl). */
  classesOn = false;
  classOf = /* @__PURE__ */ new Map();
  myClass = null;
  /** Disc Arena: your power disc and throws left (PrivateState.dp). */
  myDisc = null;
  /** Team pings on screen: where, who (an enemy when `target` is set), until when. */
  pings = [];
  nextPingId = 1;
  seat = null;
  localStatus = 0;
  /** Your worn shield's health left (whole percent, your snapshot's `sw`; undefined: whole or none): the bar and its wear. */
  localShieldLeft;
  lastWeapon = 0;
  /**
   * Quick melee pressed: a melee weapon in hand swings (its kick and sound
   * here; the server lands it); otherwise a punch, or a kick moving forward or
   * straight after a punch (the server's rule, sim UNARMED), shown at once.
   */
  localStrike(def, forward, now) {
    if (def?.kind === "melee") {
      this.view.kick(def);
      this.sfx.localShot(def);
      return;
    }
    if (now < this.meleeReadyAt || def?.projectile?.disc) return;
    const kind = unarmedStrike(forward, (now - this.punchedAt) / 1e3 * TICK_RATE);
    this.meleeReadyAt = now + UNARMED[kind].cooldownTicks / TICK_RATE * 1e3;
    this.punchedAt = kind === "punch" ? now : -1e9;
    this.view.localStrike(kind, this.jabNext);
    if (kind === "punch") this.jabNext = !this.jabNext;
    this.sfx.localStrike();
  }
  /** The weapons you carry (the shield arm: shared sim/offhand.ts), kept while your inventory is the same. */
  carriedDefsOf;
  carriedDefs(inv) {
    if (this.carriedDefsOf?.inv !== inv) {
      this.carriedDefsOf = { inv, defs: [...inv.keys()].map((c) => weaponByCode(c)).filter((d) => !!d) };
      for (const d of this.carriedDefsOf.defs) if (d.deploy) this.covers?.warm(d.deploy.model);
    }
    return this.carriedDefsOf.defs;
  }
  /**
   * Your own pair in third person (dual wielding): how far into its reload dip each gun is (the gun you held, the
   * second), as first person dips them: one hand reloads at a time, so only the gun whose turn it is goes down.
   */
  ownPairDip(local) {
    const weapon = local.weapon;
    if (!local.paired || !weapon) return void 0;
    const [turn1, turn2] = local.pairReloading();
    const first = turn1 ? reloadDipAmount(local.reloadTicks, local.reload?.total ?? weapon.reloadTicks) : 0;
    const second = turn2 ? reloadDipAmount(local.reloadTicks2, local.reload2?.total ?? weapon.reloadTicks) : 0;
    return first || second ? [first, second] : void 0;
  }
  /** A remote player's next punch: jab and cross in turn. */
  nextPunch(slot) {
    const jab = this.punches.get(slot) ?? true;
    this.punches.set(slot, !jab);
    return jab ? "jab" : "melee";
  }
  /** Quick melee, as you see it: the key held last input, when the next strike is ready, the last punch (ms), and jab or cross next. */
  meleeHeld = false;
  meleeReadyAt = 0;
  punchedAt = -1e9;
  jabNext = true;
  /** Remote players' next punch: jab or cross, alternating. */
  punches = /* @__PURE__ */ new Map();
  /** Capture the Flag, King of the Hill, Elimination: flags, hill, status line, markers, announcer. */
  modeHud = null;
  /** The end-of-match awards and the revenge and nemesis callouts (awardsHud.ts), every mode. */
  awardsHud = null;
  /** The post-match screen (progressScreen.ts): after the scoreboard, your XP and level; never during play. */
  progressScreen = null;
  /** This match's progress, and when (performance.now ms) the screen may take over from the scoreboard. */
  progress = null;
  /** The map's prize bubbles you haven't found (net/unlocks.ts; map v58): where, and the unlock each holds. */
  prizes = [];
  /** Prize bubbles found this match (unlock keys): the post-match screen's Unlocked row shows what they gave. */
  matchFinds = [];
  /** A wave mode's last [wave, left, seconds to the next, best] (Zombies, Horde): for the waves survived. */
  lastWaves = null;
  /** Between matches: the vote on the next map (mapVoteHud.ts), and whether Esc asked for the pause menu over it. */
  voteHud = null;
  votePause = false;
  voteTravelling = false;
  /** Kills in this life by slot (the kill-streak burst at 3, 5, 10...: content/vfx.json map.gameplay streak). */
  lifeKills = /* @__PURE__ */ new Map();
  /** A kill: the killer's streak this life, and its burst over them at 3, 5, 7, 10, 15, 20... */
  streakMoment(ev, poses) {
    this.lifeKills.delete(ev.victim);
    if (ev.killer === null || ev.killer === void 0 || ev.killer === ev.victim) return;
    if (ev.tk) return void this.lifeKills.delete(ev.killer);
    const n = (this.lifeKills.get(ev.killer) ?? 0) + 1;
    this.lifeKills.set(ev.killer, n);
    if (!(n === 3 || n === 5 || n === 7 || n >= 10 && n % 5 === 0) || document.hidden) return;
    if (ev.killer === this.slot && !this.thirdPerson) return void this.hud.showMessage(`${n} kills in a row!`, 1.5);
    const p = ev.killer === this.slot && this.local ? this.local.state.pos : poses().find((x) => x.slot === ev.killer);
    if (p) {
      const at = this.view.towardCamera({ x: p.x, y: p.y + 2.1, z: p.z }, 0.3);
      this.view.playGameplayFx("streak", at, { calmable: true, size: this.view.farSize(at) });
    }
  }
  /** Elimination and Bomb: the round now (its `elim` start event). */
  elimRound = 0;
  /**
   * The announcer's snapshot lines (docs/AUDIO_MUSIC_ANNOUNCER_PLAN.md): the clock's last minute, the leader 10 from
   * the score limit (kill modes), you or your team taking the lead, and being the last one standing on your team in
   * Elimination and Bomb.
   */
  announceSnapshot(timeLeft, players) {
    const a = this.sfx.announcer;
    const now = performance.now() / 1e3;
    const mode = this.rules?.mode;
    if (!mode || mode === "core.coop" || mode === "core.zombies" || mode === "core.horde") return;
    a.clock(timeLeft, now);
    const totals = this.hud.teamTotals(this.scores);
    const team = this.hud.team(this.slot)?.id;
    let leader;
    let iLead;
    if (totals.size && team) {
      const mine = totals.get(team) ?? 0;
      const rivals = [...totals].filter(([id]) => id !== team).map(([, n]) => n);
      leader = Math.max(mine, ...rivals);
      iLead = rivals.every((n) => mine > n);
    } else {
      const mine = this.scores.find((x) => x.s === this.slot)?.k ?? 0;
      const others = this.scores.filter((x) => x.s !== this.slot).map((x) => x.k);
      leader = Math.max(mine, ...others);
      iLead = others.every((n) => mine > n);
    }
    const killScored = mode === "core.deathmatch" || mode === "core.tdm" || mode === "core.roulette";
    a.scores(leader, killScored ? this.rules?.scoreLimit ?? 0 : 0, iLead, now);
    if ((mode === "core.elim" || mode === "core.bomb") && team) {
      const mates = players.filter((p) => this.hud.team(p.s)?.id === team);
      const meAlive = mates.some((p) => p.s === this.slot && p.alive === 1);
      const others = mates.filter((p) => p.s !== this.slot);
      const enemiesUp = players.some((p) => p.alive === 1 && this.hud.team(p.s)?.id !== team);
      if (meAlive && others.length > 0 && others.every((p) => p.alive !== 1) && enemiesUp) a.lastAlive(this.elimRound, now);
    }
  }
  /** A hit worth showing (the `hurt` event): armour breaking, a heavy hit (and, if it was you, the screen's edge). */
  hurtMoment(ev) {
    const at = { x: ev.p[0], y: ev.p[1], z: ev.p[2] };
    const me = ev.s === this.slot;
    if (me && ev.a === "big") this.hud.heavyHit(ev.n ?? 50);
    if (me && !this.thirdPerson) return;
    const near = this.view.towardCamera(at, 0.5);
    this.view.playGameplayFx(ev.a === "armor" ? "armor.break" : "hit.big", near, { calmable: true, size: this.view.farSize(near) });
  }
  /** Spawn protection on you: a line under the crosshair until it drops (firing ends it). */
  shieldNote(on) {
    if (on) this.tips?.trigger("shield", performance.now() / 1e3);
    let el2 = document.getElementById("shield-note");
    if (!on) {
      if (el2) el2.hidden = true;
      return;
    }
    if (!el2) {
      el2 = document.createElement("div");
      el2.id = "shield-note";
      el2.textContent = "Spawn protection: firing ends it";
      (document.getElementById("hud") ?? document.body).append(el2);
    }
    el2.hidden = false;
  }
  /** Roulette (rouletteHud.ts): the spawn card, the death screen's pick and reroll, the storm, the awards. */
  rouletteHud = null;
  /** Roulette: players on a tiny roll this life (drawn and predicted smaller), on a jackpot (a gold glow); the cards coming up (preloaded). */
  rlTiny = /* @__PURE__ */ new Set();
  rlJackpot = /* @__PURE__ */ new Set();
  rlUpcoming = /* @__PURE__ */ new Set();
  /** Roulette: cards further ahead, loaded once the match has started (the loading gate waits only for the next ones). */
  rlLater = [];
  rlLoaded = /* @__PURE__ */ new Set();
  /** Fort Wars: pieces, the build-phase barrier, the Builder's ghost and panel. */
  forts = null;
  // Frame timing / instrumentation.
  acc = 0;
  last = performance.now();
  frames = 0;
  fps = 0;
  fpsAt = performance.now();
  frameMs = 0;
  /** The worn-down tab's toll each frame (fix 3d): two clock reads a frame. */
  toll = new TabToll();
  /** The performance overlay's measurements (on while it shows). */
  perf = new PerfOverlay();
  /** The match recording while "Record performance" is on (perfRecorder.ts). */
  recorder = null;
  /** What a recording (and a trace's header) needs to know about the moment. */
  recorderContext() {
    const cam = this.view.cameraPosition();
    return {
      map: this.map?.metadata.name ?? "?",
      mode: this.rules?.mode ?? "?",
      players: this.view.avatarCount + 1,
      match: this.opts.transport.label,
      renderer: this.opts.rendererKind,
      pos: this.local ? [this.local.state.pos.x, this.local.state.pos.y, this.local.state.pos.z] : [cam.x, cam.y, cam.z],
      server: this.serverStats,
      shaders: this.view.shaderCount(),
      outsideMs: this.toll.lastSecondMs
    };
  }
  /** Stop the recording and download it. */
  stopRecording() {
    const r = this.recorder;
    if (!r) return;
    this.recorder = null;
    downloadJson(`tiletrigger-perf-${fileStamp(this.map?.metadata.name ?? "match")}.json`, r.finish());
  }
  lastCorrections = 0;
  correctionsPerSec = 0;
  bytesInAt = 0;
  /** Scope sway state and breath (1 full). */
  sway = { x: 0, y: 0, t: 0 };
  breath = freshBreath();
  /** Smoothed eye height above the feet (crouching and prone lower it). */
  eyeOffset = null;
  /** First-person roll riding a zipline (eased in and out). */
  zipRoll = 0;
  /** The lean (peek), eased between ticks: how far the eye is out to the side (m, + right), and the view's roll. */
  leanSide = 0;
  leanRoll = 0;
  /**
   * The lean's sideways eye offset (eased; the eye's drop is in eyeOffset) and a gentle roll of the view with it. The
   * roll is comfort, not aim: at most LEAN_VIEW_ROLL, eased in, scaled by Camera shake (Off: none) and none with the
   * system's reduce-motion setting; the eye's move out to the side is the lean itself and always happens.
   */
  leanView(local, dt) {
    const lean = local.alive && !this.seat ? local.state.lean ?? 0 : 0;
    const stance = local.state.stance ?? 0;
    const side = leanShift(lean, stance, STANCES[stance].eye, local.scale).side;
    const calm = rollScale();
    let roll = -(lean / LEAN.steps) * LEAN_VIEW_ROLL * calm;
    const d = local.alive && !this.seat ? local.state : null;
    if (d?.dodge) {
      const kind = d.roll ? 2 : 1;
      const across = Math.max(-1, Math.min(1, ((d.vx ?? 0) * Math.cos(this.input.yaw) - (d.vz ?? 0) * Math.sin(this.input.yaw)) / Math.max(1, Math.hypot(d.vx ?? 0, d.vz ?? 0))));
      roll -= across * Math.sin(Math.PI * Math.min(1, d.dodge / dodgeTicks(kind, TICK_DT))) * (kind === 2 ? ROLL_VIEW_ROLL : DODGE_VIEW_ROLL) * calm;
    }
    const k = Math.min(1, dt * 18);
    this.leanSide += (side - this.leanSide) * k;
    this.leanRoll += (roll - this.leanRoll) * Math.min(1, dt * 10);
    if (Math.abs(this.leanSide) < 1e-4) this.leanSide = 0;
    if (Math.abs(this.leanRoll) < 1e-4) this.leanRoll = 0;
    return { side: this.leanSide, roll: this.leanRoll };
  }
  /**
   * Riding a zipline the view banks with the ride: leaning into the line's
   * sideways run across your view, and swaying a little on the cable, more
   * the faster you go. Level again once you let go.
   */
  zipLean(local, dt, now) {
    const line = local.alive && local.state.zip !== void 0 ? local.ziplines[local.state.zip] : void 0;
    let target = 0;
    if (line) {
      const v = local.state.zv ?? 0;
      const k = Math.min(1, Math.abs(v) / 15);
      const across = (Math.cos(this.input.yaw) * line.dir.x - Math.sin(this.input.yaw) * line.dir.z) * Math.sign(v || 1);
      target = -across * 0.12 * k + Math.sin(now / 1e3 * 1.9) * 0.025 * k;
    }
    target *= rollScale();
    this.zipRoll += (target - this.zipRoll) * Math.min(1, dt * 4);
    return Math.abs(this.zipRoll) < 1e-4 ? 0 : this.zipRoll;
  }
  /** Camera field of view now (eases for aiming down the sights), the scope's zoom level, and how far the gun is up to the eye. */
  fov = DEFAULT_FOV;
  zoomLevel = 0;
  scopedNow = false;
  /** How far the eye is onto a real optic (0..1, opticView.ts), and the gun it belongs to. */
  opticBlend = 0;
  opticWeapon;
  adsAmount = 0;
  markers = markerSetting();
  /** Health and armour last frame, and where the latest shot at you (or blast) came from, for the damage flash. */
  lastHealth = 100;
  /** The hold to use in progress, as the last snapshot gave it (PrivateState `hu`), and when it came. */
  holdUse = null;
  /** The low-health warning (lowHealth.ts). */
  lowHealth = new LowHealthWarning();
  lastArmor = 0;
  hurtFrom = null;
  kibPerSec = 0;
  /** The match took us in (welcome), and the server refused or removed us (reject): how an exit is reported. */
  welcomed = false;
  rejected = false;
  /**
   * Scoped sway (scopeFeel.ts; its numbers are content/optics.json `feel`): the sights drift in a slow figure of
   * eight, and the drift moves your real aim. Holding Shift steadies it while your breath lasts; run out and it sways
   * harder until you've recovered. The drift's size eases between the three, so the aim never jumps.
   */
  updateScopeSway(dt, zoomed) {
    stepBreath(this.breath, dt, this.input.holdingBreath, zoomed);
    this.hud.setBreath(this.breath.level, this.breath.spent);
    if (!zoomed) {
      this.sway = { x: 0, y: 0, t: 0 };
      return;
    }
    const amp = SCOPE_FEEL.sway * this.breath.size;
    const at = swayAt(this.sway.t += dt);
    const x = at.x * amp;
    const y = at.y * amp;
    this.input.yaw += x - this.sway.x;
    this.input.pitch += y - this.sway.y;
    this.sway.x = x;
    this.sway.y = y;
  }
  /**
   * Sniper glints (scopeFeel.ts GLINT, scopeGlint.ts): the other players who aim through a sniper scope, as the host
   * says (PlayerSnapshot.zm, people and bots alike), seen from the camera. A host older than the field never says it:
   * nobody glints there (nothing tells such a host from one where nobody is scoped, and no glint is better than a
   * wrong one). Riders are left out (their hands are on the vehicle).
   */
  updateGlints(dt, poses) {
    const riders = this.mounts?.riders();
    const sources = [];
    for (const p of poses) {
      if (p.slot === this.slot || p.slot >= NPC_ID_BASE || !p.scoped || !p.alive || riders?.has(p.slot)) continue;
      const def = weaponByCode(p.weapon);
      if (!def || opticFor(def, p.slot)?.kind.reticle !== "fine") continue;
      sources.push({ slot: p.slot, eye: { x: p.x, y: p.y + STANCES[p.stance ?? 0].eye * this.sizeOf(p.slot), z: p.z }, yaw: p.yaw, pitch: p.pitch });
    }
    this.view.glints.update(dt, this.view.cameraPosition(), this.fov, sources);
  }
  /** The scope's shadow (scopeFeel.ts EYE_BOX): where its clear picture sits on the glass, and the view it last saw. */
  eyeBox = { rx: 0, ry: 0, x: 0, y: 0 };
  eyeBoxLast = null;
  /**
   * The eye box this frame: the shadow slides with your own turning, against the gun's kick and a little with the
   * sway, and settles when the view is steady (and while you hold your breath: the sway it follows is small then).
   * `aimed`: the view with its recoil (prediction's aimAngles).
   */
  updateEyeBox(dt, scoped, fov, aimed) {
    if (!scoped || !aimed) {
      this.eyeBoxLast = null;
      return;
    }
    const [ry, rp] = [aimed.yaw - this.input.yaw, aimed.pitch - this.input.pitch];
    const last = this.eyeBoxLast;
    if (!last) this.eyeBox = freshEyeBox(reduceFlashing());
    const turn2 = last ? { x: angleDelta(last.yaw, this.input.yaw) - (this.sway.x - this.swayShown.x), y: this.input.pitch - last.pitch - (this.sway.y - this.swayShown.y) } : { x: 0, y: 0 };
    const kick = last ? { x: ry - last.ry, y: rp - last.rp } : { x: 0, y: 0 };
    this.eyeBoxLast = { yaw: this.input.yaw, pitch: this.input.pitch, ry, rp };
    this.swayShown = { x: this.sway.x, y: this.sway.y };
    const calm = reduceFlashing();
    const dir = SCOPE_FEEL.sway > 0 ? { x: this.sway.x / SCOPE_FEEL.sway, y: this.sway.y / SCOPE_FEEL.sway } : { x: 0, y: 0 };
    const e = stepEyeBox(this.eyeBox, dt, turn2, kick, fov, dir, calm);
    this.hud.setEyeBox(e.x, e.y, (calm ? EYE_BOX.calm : EYE_BOX.normal).dark);
  }
  swayShown = { x: 0, y: 0 };
  /**
   * Aim assist (an option, for touchpads and controllers): when an enemy is
   * close to the crosshair and in plain sight, the sights drift onto them, a
   * little faster the closer they already are. Never through walls.
   */
  aimAssist(eye, dt, now) {
    const mine = this.hud.team(this.slot)?.id;
    const coop = this.allied;
    const cone = 0.12;
    let best = null;
    for (const p of this.interp.sample(now)) {
      if (!p.alive || p.slot === this.slot || p.slot >= HOSTAGE_SLOT_BASE) continue;
      const npc = p.slot >= NPC_ID_BASE;
      if (!npc && (coop || mine && this.hud.team(p.slot)?.id === mine)) continue;
      const chest = { x: p.x - eye.x, y: p.y + ((p.stance ?? 0) === 2 ? 0.3 : (p.stance ?? 0) === 1 ? 0.8 : 1.25) - eye.y, z: p.z - eye.z };
      const dist = Math.hypot(chest.x, chest.y, chest.z);
      if (dist < 1 || dist > 80) continue;
      const yaw = Math.atan2(chest.x, chest.z);
      const pitch = Math.asin(chest.y / dist);
      const dy = Math.atan2(Math.sin(yaw - this.input.yaw), Math.cos(yaw - this.input.yaw));
      const dp = pitch - this.input.pitch;
      const off = Math.hypot(dy, dp);
      if (off > cone || best && off >= best.score) continue;
      const dir = { x: chest.x / dist, y: chest.y / dist, z: chest.z / dist };
      const wall = this.view.raycastLevel(eye, dir, dist);
      if (wall && wall.dist < dist - 0.5) continue;
      best = { dy, dp, score: off };
    }
    if (!best) return;
    const pull = Math.min(1, dt * (2 + 4 * (1 - best.score / cone)));
    this.input.yaw += best.dy * pull;
    this.input.pitch += best.dp * pull;
  }
  /** The ranges' weapon picker (rangePicker.ts, its own chunk: loaded with the first opening), and the last pick and when. */
  picker = null;
  pickerLoading = false;
  lastPick = null;
  /**
   * A range's weapon picker (owner, 2026-11-28): P, the controller's View or the phone's Guns button opens it (the
   * mouse goes, the game holds still under it); [ and ] put the previous or next weapon in your hands without it. A
   * pick goes to the host (LocalTransport.sendHand: Match holdOnSpawn), so the map never reloads and it stays for
   * the next life.
   */
  wireRangePicker(transport, lock, signal) {
    const held = () => this.lastPick && performance.now() - this.lastPick.at < 1500 ? this.lastPick.id : this.view.heldWeapon;
    const pick = (id) => {
      this.lastPick = { id, at: performance.now() };
      transport.sendHand(id);
    };
    const load = async () => {
      if (this.picker || this.pickerLoading) return this.picker;
      this.pickerLoading = true;
      try {
        const { RangePicker } = await __vitePreload(async () => {
          const { RangePicker: RangePicker2 } = await import("./rangePicker-DiVEvHT1.js");
          return { RangePicker: RangePicker2 };
        }, true ? __vite__mapDeps([59,60,61,53,62,27,3,4,5,6,7,63,12,9,49,64]) : void 0);
        if (this.closed) return null;
        this.picker = new RangePicker($("hud"), {
          held,
          pick,
          closed: (picked) => {
            this.input.blocked = false;
            unpad?.();
            unpad = null;
            if (picked || this.touch) lock();
            if (!this.input.locked) this.engaged = false;
            this.updatePause();
          }
        });
      } finally {
        this.pickerLoading = false;
      }
      return this.picker;
    };
    let unpad = null;
    const open = async () => {
      if (this.closed || !this.local || !$("pause").hidden) return;
      const p = await load();
      if (!p || p.isOpen) return;
      this.input.blocked = true;
      if (document.pointerLockElement) document.exitPointerLock();
      p.open();
      unpad = onPadPress((b) => void (this.picker?.isOpen && this.picker.pad(b)));
      this.updatePause();
    };
    this.input.rangePicker = true;
    this.input.onAction.set("rangePicker", () => void open());
    window.addEventListener(
      "keydown",
      (e) => {
        if (e.repeat || this.picker?.isOpen || !this.input.locked || this.input.typing) return;
        if (e.code === "KeyP") {
          e.preventDefault();
          void open();
        } else if (e.code === "BracketLeft" || e.code === "BracketRight") {
          e.preventDefault();
          const dir = e.code === "BracketRight" ? 1 : -1;
          void __vitePreload(() => import("./rangePicker-DiVEvHT1.js"), true ? __vite__mapDeps([59,60,61,53,62,27,3,4,5,6,7,63,12,9,49,64]) : void 0).then((m) => {
            const id = m.stepWeapon(held(), dir);
            pick(id);
            this.hud.pickup(getWeapon(id).displayName);
          });
        }
      },
      { signal }
    );
    if (this.touch) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "tc-btn tc-guns";
      b.id = "tc-guns";
      b.textContent = "Guns";
      b.setAttribute("aria-label", "Weapons: pick one to hold");
      b.addEventListener(
        "pointerdown",
        (e) => {
          e.preventDefault();
          e.stopPropagation();
          void open();
        },
        { signal }
      );
      this.touch.el.append(b);
    }
    if (testMode()) window.__rangePicker = open;
  }
  updatePause() {
    const was = $("pause").hidden;
    if (this.input.locked) this.engaged = true;
    const vote = !!this.voteHud?.open && !this.votePause;
    $("pause").hidden = this.input.locked || !this.local || this.closed || (this.loadingUp || this.phase === "countdown" || !this.engaged) && !this.pauseAsked || vote || !!this.picker?.isOpen;
    this.showFightHint(!this.input.locked && !!this.local && !this.closed && !this.engaged && !this.pauseAsked && !this.loadingUp && !vote && !this.picker?.isOpen);
    if (was && !$("pause").hidden) {
      this.drawPause(true);
      $("resume").focus({ preventScroll: true });
    }
  }
  /** What the pause menu shows about the match: its line (map, mode, time), the scores, your online state. */
  drawPause(now = false) {
    if ($("pause").hidden) return;
    const t = performance.now();
    if (!now && t - this.pauseDrawnAt < 500) return;
    this.pauseDrawnAt = t;
    this.hud.pauseContext();
    if (this.pauseMenu.tab === "match") {
      this.hud.renderPauseScores($("pause-scores"), this.scores, this.slot, this.phase === "intermission");
    }
    $("pause-class").hidden = !this.classesOn;
    this.drawSpectateButton();
    this.drawOpticPick();
    this.drawAttachmentPicks();
  }
  /** The gun whose optics the pause menu's Optic row lists now (drawOpticPick). */
  opticPickFor = null;
  /** The gun the pause menu's attachment picks were built for. */
  attachPicksFor = null;
  /**
   * Settings → Optic: the optic on the gun in your hands, for a gun that may carry more than one (optics.ts
   * opticChoices; docs/GUNPLAY_SPEC.md §15, "Optic choice"). A pick is kept for that gun, as the Profile's Optics
   * list keeps it, drawn at once and sent to the host (the constructor's onOpticsChange).
   */
  drawOpticPick() {
    const row = $("optic-row");
    const pick = $("optic-pick");
    const def = this.local?.alive ? this.local.weapon : void 0;
    const choices = def ? opticChoices(def) : [];
    row.hidden = !choices.length;
    if (!def || !choices.length) return void (this.opticPickFor = null);
    if (this.opticPickFor !== def.id) {
      this.opticPickFor = def.id;
      pick.replaceChildren(...choices.map((c, i) => Object.assign(document.createElement("option"), { value: c.id, textContent: i === 0 ? `${c.name} (default)` : c.name })));
      pick.onchange = () => setMyOptic(def.id, pick.value, choices[0].id);
    }
    pick.value = opticFor(def)?.id ?? choices[0].id;
  }
  /**
   * Settings → the attachments on the gun in your hands (content/attachments.json; docs/GUNPLAY_SPEC.md §15,
   * "Attachments"): one pick per slot it has, kept for that gun as the Armory keeps it, drawn at once and sent to the
   * host with the optic picks (onOpticsChange). At most ATTACHMENTS_PER_GUN on a gun.
   */
  drawAttachmentPicks() {
    const box = $("attach-rows");
    const def = this.local?.alive ? this.local.weapon : void 0;
    const slots = def ? attachmentChoices(def.id) : [];
    box.hidden = !slots.length;
    if (!def || !slots.length) return void (this.attachPicksFor = null);
    if (this.attachPicksFor !== def.id) {
      this.attachPicksFor = def.id;
      box.replaceChildren(
        ...slots.map(({ slot, kinds }) => {
          const key = attachmentKey(def.id, slot);
          const pick = Object.assign(document.createElement("select"), { id: `attach-pick-${slot}` });
          pick.append(Object.assign(document.createElement("option"), { value: "", textContent: "None" }), ...kinds.map((k) => Object.assign(document.createElement("option"), { value: k.id, textContent: k.name })));
          pick.onchange = () => {
            if (!attachmentRoom(def.id, slot, pick.value, myOptics())) pick.value = myOpticFor(key) ?? "";
            else setMyOptic(key, pick.value || null);
          };
          const row = Object.assign(document.createElement("label"), { className: "pause-row" });
          row.append(Object.assign(document.createElement("span"), { textContent: ATTACHMENT_SLOT_NAMES[slot] }), " ", pick);
          return row;
        })
      );
    }
    for (const { slot } of slots) $(`attach-pick-${slot}`).value = myOpticFor(attachmentKey(def.id, slot)) ?? "";
  }
  /** The pause menu's Spectate / Join game button (only where the host supports it), and Respawn (not while spectating). */
  drawSpectateButton() {
    const btn = $("pause-spectate");
    btn.hidden = !this.canSpectate || !this.opts.transport.sendSpectate;
    btn.textContent = this.spectator ? "Join game" : "Spectate";
    this.drawTeamButton();
    btn.title = this.spectator ? `Back into the match (${hintKey("joinGame")})` : "Leave play and watch: follow players or fly a free camera. A bot plays in your place until you join again";
    $("respawn-now").hidden = this.spectator;
  }
  /** Whether you may switch team now: the host supports it, a team mode, playing (not spectating, not between matches). */
  teamSwitchOpen() {
    return this.canSwitchTeam && !this.spectator && this.phase !== "intermission" && !!this.opts.transport.sendTeam;
  }
  /**
   * Switch team (pause menu, the boards' Join, O): to team `i`, else the next team round; asking again while a switch
   * waits stays. The host answers with a message, and the snapshot's `tm` while it waits.
   */
  switchTeam(i) {
    if (!this.teamSwitchOpen()) return;
    const waiting = this.hud.switchTeam.pending;
    this.opts.transport.sendTeam(waiting >= 0 && (i === void 0 || i === waiting) ? -1 : i);
  }
  /** The pause menu's Switch team button: shown in team modes on hosts that support it; "Stay on …" while a switch waits. */
  drawTeamButton() {
    const btn = $("pause-team");
    const open = this.teamSwitchOpen();
    this.hud.switchTeam.can = open;
    btn.hidden = !open;
    if (!open) return;
    const waiting = this.hud.switchTeam.pending;
    const mine = this.hud.rosterTeam(this.slot);
    const label = waiting >= 0 ? `Stay on ${mine?.name ?? "your team"}` : "Switch team";
    if (btn.textContent !== label) btn.textContent = label;
    btn.title = waiting >= 0 ? `Call off your switch: stay on your team (${hintKey("switchTeam")})` : `Move to the other team at your next respawn; it is refused if it would leave the teams uneven (${hintKey("switchTeam")})`;
  }
  /** Ask the host to make you a spectator (on) or put you back in the game; the roster answers (`sp`). */
  setSpectating(on) {
    if (on === this.spectator || !this.canSpectate) return;
    this.opts.transport.sendSpectate?.(on);
  }
  /** The roster says you are (or are no longer) a spectator. */
  spectatorChanged(on) {
    this.spectator = on;
    this.specCam.reset();
    if (on && this.local) this.local.alive = false;
    this.hud.showMessage(on ? `Spectating · ${hintKey("joinGame")} to join the game` : "Back in the game", 3);
    this.drawSpectateButton();
  }
  /** For browser tests: what the out-of-play camera is doing. */
  specState() {
    const c = this.view.cameraPosition();
    return { spectator: this.spectator, can: this.canSpectate, out: this.outOfPlay, killCam: this.specCam.killCam()?.killer ?? null, killCamEnd: this.specCam.killCamEnd, following: this.specCam.following, free: this.specCam.free, camera: { x: c.x, y: c.y, z: c.z }, rule: this.spectateRule() };
  }
  /** Who you may watch and whether the free camera is yours (spectatorCam.ts spectateRule). */
  spectateRule() {
    const local = this.opts.transport instanceof LocalTransport;
    return spectateRule({ teamMode: !!this.rules && isTeamMode(this.rules.mode), pureSpectator: this.spectator, offline: local, runsMatch: local || this.hostState !== null });
  }
  /** Leave: when friends play in this hosted match, it ends for them too, so ask first. */
  confirmLeave() {
    const local = this.opts.transport instanceof LocalTransport ? this.opts.transport : null;
    const friends = this.peerHost && local ? local.guests : 0;
    if (!friends) return this.exit();
    this.confirmBox("leave-confirm", "Leave the match?", `You host this game: leaving ends it for ${friends === 1 ? "your friend" : `${friends} friends`}.`, "Leave", () => this.exit(), true);
  }
  /** A short confirm over the pause menu (Esc or Cancel closes it). */
  confirmBox(id, title, text, yes, onYes, danger = false) {
    if (document.getElementById(id)) return;
    const box = document.createElement("div");
    box.id = id;
    box.className = "panel confirm";
    box.setAttribute("role", "dialog");
    const h = document.createElement("h3");
    h.className = "panel-title";
    h.textContent = title;
    const p = document.createElement("p");
    p.textContent = text;
    const cancel = document.createElement("button");
    cancel.textContent = "Cancel";
    cancel.dataset.cancel = "1";
    cancel.id = id.replace("-confirm", "-cancel");
    const ok = document.createElement("button");
    ok.className = danger ? "danger" : "primary";
    ok.id = id.replace("-confirm", "-yes");
    ok.textContent = yes;
    const actions = document.createElement("div");
    actions.className = "confirm-actions";
    actions.append(cancel, ok);
    box.append(h, p, actions);
    $("pause").append(box);
    cancel.addEventListener("click", () => (box.remove(), $("resume").focus()));
    ok.addEventListener("click", () => {
      box.remove();
      onYes();
    });
    ok.focus();
  }
  /** Open a join code for this match and show it (with an invite link) in the pause menu. */
  async startHosting(btn, info) {
    const local = this.opts.transport;
    if (!(local instanceof LocalTransport) || this.peerHost || this.offlineOnly) return;
    btn.disabled = true;
    btn.textContent = "Opening a join code…";
    try {
      const host = (await loadSignaling()).host((link) => local.accept(link));
      this.peerHost = host;
      const code = await host.start();
      if (this.closed) return host.close();
      local.joinCode = code;
      await this.showHostInfo(btn, info, code);
    } catch (e) {
      this.peerHost = void 0;
      btn.disabled = false;
      btn.textContent = "Host with code only (not listed)";
      this.hud.showMessage(`Couldn't host: ${e.message}`, 5);
    }
  }
  /** The join code and invite link in the pause menu (a new code, or one carried over a map change). */
  async showHostInfo(btn, info, code) {
    if (this.closed) return;
    const hubRelay = !!this.peerHost?.relay;
    this.relayOn = !!loadRelay() || hubRelay;
    const link = this.inviteLink(code);
    const onlyHere = /^(localhost|127\.|\[::1\])/.test(location.hostname);
    const hubHere = /^(\w+:\/\/)?(localhost|127\.|\[::1\])/.test(hubSetting());
    btn.hidden = true;
    info.hidden = false;
    info.innerHTML = `<div class="host-code">Join code <b>${code}</b></div><input readonly value="${link}" /><button id="host-copy">Copy invite link</button><p class="hint">Friends open the link (or Online → Join by code). They take bots' places; with the link they join your side (your party), and stay together into the next map. Your browser runs the match: keep this tab open.${hubRelay ? " The hub provides a relay, so friends on strict networks can connect too." : loadRelay() ? " The link carries your relay settings." : " If a friend gets &quot;couldn't connect&quot;, set a relay in Options and send a new link."}</p>${hubHere ? `<p class="hint" style="color:#ffb03b">Your community hub is set to localhost, which other computers can't reach. Friends elsewhere: clear the hub (Online → Game browser → empty → Use) and host again. Same Wi-Fi: use your computer's network address for the hub.</p>` : ""}${phoneHost() ? `<p class="hint" style="color:#ffb03b">You're hosting from a phone or tablet: the match runs on it, so if its screen turns off or you switch apps it stops for everyone. Keep it awake and plugged in, or host from a computer (or a dedicated Host Service) for a game that keeps going.</p>` : ""}${onlyHere ? `<p class="hint" style="color:#ffb03b">This link says localhost, which only works on your computer. Friends on your network: open the game at your computer's network address (for example http://192.168.1.20:5173) and host from there; over the internet, host from the published site.</p>` : ""}`;
    info.querySelector("#host-copy").addEventListener("click", () => void navigator.clipboard?.writeText(link).then(() => this.hud.pickup("Invite link copied")));
    if (onlyHere) void this.lanInvite(info, code, link);
    this.hud.showMessage(`Hosting: join code ${code}`, 5);
    this.updateListing();
  }
  /** Any valid map may be listed publicly: our suite's as they are, others (MapMaker) labelled "Community map". */
  get listable() {
    return !!this.map && !this.offlineOnly;
  }
  /** A browser test's deterministic match (testMode.ts): never hosted, listed or joined. */
  get offlineOnly() {
    return this.opts.transport instanceof LocalTransport && this.opts.transport.testMode;
  }
  /** Not one of our suite's maps: listed as a community map, with its exact version (map/identity.ts). */
  get community() {
    return !!this.map && !inSuite(this.map.metadata.id);
  }
  identityFor;
  /** The map's ID, version and content hash (hashed once per map). */
  mapIdentity() {
    if (!this.map) return null;
    if (this.identityFor?.map !== this.map) this.identityFor = { map: this.map, id: mapIdentity(this.map) };
    return this.identityFor.id;
  }
  /** The online controls and status badge, after any change (hosting, friends, listing). */
  updateOnline() {
    const local = this.opts.transport instanceof LocalTransport ? this.opts.transport : null;
    const can = !!this.opts.hostable && !!local && !!this.map && !this.offlineOnly;
    const online = !!this.peerHost;
    const goOn = $("go-online");
    const goOff = $("go-offline");
    const note = $("online-note");
    const listed = online && $("host-list").checked && !!this.advertiser;
    $("pause-online-switch").hidden = !can;
    goOn.classList.toggle("on", online);
    goOff.classList.toggle("on", !online);
    goOn.setAttribute("aria-checked", String(online));
    goOff.setAttribute("aria-checked", String(!online));
    goOn.title = hubSetting() ? "Host online: the match restarts and is listed in the game browser; friends also join with the code, taking bots' places" : "Host online: a join code and invite link for friends, who take bots' places";
    const line = $("online-state-line");
    line.hidden = !can;
    line.textContent = online ? `${listed ? "Online and listed" : "Online, code only"}: friends join with the code or the invite link, taking bots' places.` : "Offline: only you and your bots. Host online (at the bottom) lets friends join.";
    note.hidden = !can || !this.community || !hubSetting();
    note.textContent = this.community ? 'Not one of our own maps: it is listed as a "Community map".' : "";
    $("host-list").disabled = !this.listable;
    $("host-name").hidden = !$("host-list").checked;
    const where = online && local && this.peerHost ? `${listed ? "Online · listed" : "Online · code only"} · ${1 + local.guests}/${local.capacity} · code ${this.peerHost.code}${this.community ? " · Community map" : ""}` : "";
    this.hud.onlineNote = where;
    const state = $("pause-online-state");
    state.hidden = !can;
    state.textContent = online ? `${where}. Host tab: invite link, Go offline.` : "Offline: only you and bots. Host tab → Go online to let people join.";
    state.classList.toggle("on", online);
    this.pauseMenu.setTabVisible("host", !!local || this.hostPanel.controlling);
  }
  /** "Go online": a short confirm, then the match restarts and is listed (and joinable by code). */
  confirmGoOnline() {
    if (!this.listable) return;
    this.confirmBox("online-confirm", "Go online?", "The match restarts on the same map and rules (scores reset) and is listed publicly in the game browser. Friends can also join with the code.", "Go online", () => void this.goOnline(true));
  }
  /**
   * Host online, one path wherever it's chosen (the Host tab's switch, Match setup's, Host this map): a join code
   * for friends (shown in the Host tab), and the match listed publicly in the game browser when there's a community
   * hub to list it on (a match still loading lists once it has loaded); without a hub, the code only. `restart`: a
   * match under way starts over first, a fresh one for the public (scores reset, bots back to the host's count); a
   * match that is just starting is fresh already.
   */
  async goOnline(restart) {
    const local = this.opts.transport;
    if (!(local instanceof LocalTransport) || !this.opts.hostable || this.offlineOnly) return;
    const first = !this.peerHost;
    if (first && restart) local.host({ c: "restart" });
    if (hubSetting()) $("host-list").checked = true;
    if (first) await this.startHosting($("host-game"), $("host-info"));
    else this.updateListing();
    this.updateOnline();
  }
  /** "Go offline": friends are told and disconnected, the listing and join code go; the match itself carries on. */
  goOffline() {
    const local = this.opts.transport;
    if (!(local instanceof LocalTransport) || !this.peerHost) return;
    local.dropGuests("The host took the game offline");
    $("host-list").checked = false;
    this.advertiser?.stop();
    this.advertiser = void 0;
    this.peerHost.close();
    this.peerHost = void 0;
    const btn = $("host-game");
    btn.hidden = false;
    btn.disabled = false;
    btn.textContent = "Host with code only (not listed)";
    $("host-info").hidden = true;
    $("host-public-status").textContent = "Offline: only you and your bots.";
    this.hud.showMessage("Offline: friends were disconnected and the listing removed", 4);
    this.updateOnline();
  }
  /** The pause menu's Match section: the offline player and the Host game host run their match; on a dedicated server, its admin. */
  makeHostPanel(dedicated = false) {
    const t = this.opts.transport;
    const local = t instanceof LocalTransport ? t : null;
    const net = t instanceof NetTransport || dedicated && !local && t.sendCommand ? t : null;
    const panel = new HostPanel(
      {
        command: (cmd) => {
          if (local) {
            if (cmd.c === "rotation" || cmd.c === "skip") return this.rotationCommand(cmd);
            const error = local.host(cmd);
            if (error) panel.setStatus(error, true);
          } else net?.sendCommand({ t: "host", cmd });
        },
        // The foot's Resume: as the Match tab's (it asks for the mouse back).
        resume: () => $("resume").click(),
        ...(local ? this.opts.hostable : net) && this.opts.mapPicker ? { changeMap: () => this.openMapPicker() } : {},
        ...net ? { login: (token) => net.sendCommand({ t: "admin", token }) } : {},
        // Match Setup's own tabs: offline and Host game (not MapMaker's Test, a playlist or a server's admin).
        ...local && this.opts.hostable && !this.opts.chain && this.opts.setupPanel ? { setup: this.setupHook(this.opts.setupPanel) } : {},
        // The map rotation: kept by this browser (not in a playlist, whose wins move it on), or by the server (when it has one).
        ...this.opts.mapPicker && (local && this.opts.hostable && this.opts.rotation && !this.opts.chain || net) ? { rotation: { add: () => this.openMapPicker("rotation"), presets: ROTATION_PRESETS } } : {}
      },
      net ? "Admin" : "Host"
    );
    panel.root.hidden = true;
    $(net ? "pause-admin-slot" : "pause-host-slot").append(panel.root);
    $("pause-host-foot").prepend(panel.foot);
    panel.setMap(this.map);
    if (local) this.showRotation(panel);
    const online = document.getElementById("pause-online-box");
    const tab = document.querySelector('#pause .pause-sec[data-sec="host"]');
    if (local && online && tab) panel.setLead(online, tab);
    return panel;
  }
  /** The Host tab's Match Setup: the match as a setup, its tabs, and a new match with an edited one (as Change map does, on this map). */
  setupHook(panel) {
    const live = () => {
      const t = this.opts.transport;
      return t instanceof LocalTransport ? t.liveRules() ?? this.rules : this.rules;
    };
    return {
      base: () => {
        const r = live();
        const s = this.hostState;
        return r && s && this.map && this.map.metadata.id === s.map ? setupOfMatch(r, s, s.map) : null;
      },
      panel: (setup, onChange) => this.map && this.hostState ? panel({ setup, map: this.map, max: this.hostState.max, live: LIVE_IDS, onChange }) : null,
      restart: (setup) => {
        const t = this.opts.transport;
        const map = this.map;
        const s = this.hostState;
        if (!(t instanceof LocalTransport) || !map || !s || this.travel) return;
        const next = rulesFromSetup(setup, map, s.max);
        t.notice("Restarting the match with new settings…");
        this.travel = { host: { map, rules: next.rules, fill: next.fill, skill: setup.skill, botSet: setup.botSet ?? null } };
        window.setTimeout(() => this.exit("travel"), 1200);
      }
    };
  }
  /** This browser's rotation, if it keeps one here (offline, Host game; not a playlist or MapMaker TEST). */
  get ownRotation() {
    return this.opts.transport instanceof LocalTransport && this.opts.hostable && !this.opts.chain ? this.opts.rotation ?? null : null;
  }
  /** The panel shows the rotation, and the match knows where it goes next (everyone's end-of-match scoreboard says so). */
  showRotation(panel = this.hostPanel) {
    const r = this.ownRotation;
    const t = this.opts.transport;
    if (!r || !(t instanceof LocalTransport)) return;
    const name = (id) => r.info(id)?.name ?? id;
    panel.setRotation({ ...r.list.state(name), vote: r.vote.get() });
    const up = r.list.peek();
    t.setUpNext(up ? { map: name(up.entry.map), mode: up.entry.mode } : null);
  }
  /** The host changed this browser's rotation (the list, shuffle), or skipped to its next map. */
  rotationCommand(cmd) {
    const r = this.ownRotation;
    if (!r) return;
    if (cmd.c === "skip") return void this.skipRotation();
    if (cmd.entries) {
      const v = validateRotation(cmd.entries, r.info);
      if (cmd.entries.length && !v.entries.length) return this.hostPanel.setStatus(`None of those can be played: ${v.dropped.join("; ")}`, true);
      const s = this.hostState;
      r.list.set(v.entries, s ? { map: s.map, mode: s.mode } : null);
    }
    if (cmd.shuffle !== void 0) r.list.setShuffle(cmd.shuffle);
    if (cmd.vote !== void 0) r.vote.set(cmd.vote);
    this.hostPanel.setStatus("");
    this.showRotation();
  }
  /** Skip to next: the rotation's next map now (as Change map does). */
  async skipRotation() {
    const r = this.ownRotation;
    const up = r?.list.peek();
    if (!r || !up || this.travel) return;
    const map = await r.load(up.entry.map);
    if (this.closed || this.travel) return;
    if (!map) return this.hostPanel.setStatus(`${r.info(up.entry.map)?.name ?? up.entry.map} didn't load`, true);
    r.list.advance();
    this.changeMap(map, up.entry.mode);
  }
  /**
   * A match ended with nowhere else to go, the host's vote is on: two or three of our maps that fit the people here
   * (the rotation's next first; sim/mapVote.ts), and the match holds the scoreboard while everyone votes. False when
   * there's no vote to have (off, not this browser's match, fewer than two maps fit): the rotation goes on as before.
   */
  openVote() {
    const r = this.ownRotation;
    const t = this.opts.transport;
    if (!r || !(t instanceof LocalTransport) || !r.vote.get() || !this.rules || !this.map) return false;
    const people = Math.max(1, (this.lastRoster ?? []).filter((p) => !p.bot).length);
    const ahead = r.list.upcomingEntries().flatMap((e) => r.pool(e.mode).filter((c) => c.map === e.map));
    const options = pickVoteOptions({ rotation: ahead, suite: r.pool(this.rules.mode), current: this.map.metadata.id, people });
    if (options.length < 2) return false;
    t.openVote(options);
    return true;
  }
  /** The vote as the host sends it: the cards under the scoreboard, the mouse freed to pick; the winner, then (hosting) the travel. */
  voteMessage(v) {
    const hud = this.voteHud;
    if (!hud) return;
    const was = hud.open;
    hud.update(v);
    if (v && !was) {
      this.votePause = false;
      if (document.pointerLockElement) document.exitPointerLock();
    }
    const lead = hud.leader();
    this.hud.nextMap = v && v.w === void 0 ? "Voting on the next map" : lead && v ? nextMapLine(lead.map, lead.mode) : this.hud.nextMap;
    if (v?.w !== void 0) void this.voteWon(v);
    this.updatePause();
  }
  /** This browser runs the match and the vote closed: everyone to the winner, with the host's settings (as the rotation goes). */
  async voteWon(v) {
    const r = this.ownRotation;
    const t = this.opts.transport;
    const won = v.o[v.w];
    if (!r || !(t instanceof LocalTransport) || !won || this.travel || this.voteTravelling) return;
    this.voteTravelling = true;
    const t0 = performance.now();
    const map = await r.load(won.map);
    const s = this.hostState;
    const live = t.liveRules() ?? this.rules;
    const rules = live && withPending(live, s?.pending);
    this.voteTravelling = false;
    if (this.closed || this.travel || !s || !rules) return;
    if (!map) return void console.warn(`vote: ${won.map} didn't load; the match replays`);
    r.list.moveTo(won);
    const next = rulesForTravel(rules, map, s.fill, won.mode, s.teamSize);
    this.travel = { host: { map, rules: next.rules, fill: next.fill, skill: s.skill, botSet: s.mapBots ? null : s.botSet ?? null } };
    this.showRotation();
    window.setTimeout(() => !this.closed && this.exit("travel"), Math.max(0, VOTE_RESULT_SECONDS * 1e3 - (performance.now() - t0)));
  }
  /** An invite link to this match: its code, the hub and relay friends need, and your party (they join your side). */
  inviteLink(code) {
    const q = new URLSearchParams(location.search);
    const peer = q.get("peer");
    const hub = hubSetting() && hubSetting() !== builtHub() ? hubSetting() : null;
    return `${location.origin}${location.pathname}?join=${code}&party=${myParty()}${peer ? `&peer=${encodeURIComponent(peer)}` : ""}${hub ? `&hub=${encodeURIComponent(hub)}` : ""}${relayParams()}`;
  }
  /** Joined a friend's game by code: the Match tab's invite link, so you can bring more friends (they join your party). */
  showInvite() {
    const box = document.getElementById("pause-invite");
    const code = this.opts.joinCode;
    if (!box) return;
    box.hidden = !code;
    if (!code) return box.replaceChildren();
    const link = this.inviteLink(code);
    const input = document.createElement("input");
    input.readOnly = true;
    input.value = link;
    input.id = "pause-invite-link";
    const copy = document.createElement("button");
    copy.id = "pause-invite-copy";
    copy.textContent = "Copy invite link";
    copy.addEventListener("click", () => void navigator.clipboard?.writeText(link).then(() => this.hud.pickup("Invite link copied")));
    const head = document.createElement("div");
    head.className = "host-code";
    head.innerHTML = `Invite friends · code <b>${code}</b>`;
    const hint = document.createElement("p");
    hint.className = "hint";
    hint.textContent = "Friends who open your link join this match on your side (your party), taking bots' places; the party stays together into the next map.";
    box.replaceChildren(head, input, copy, hint);
  }
  /** A match ended with nowhere else to go: after the scoreboard, the rotation's next map (an empty rotation replays). */
  rotating = false;
  async rotateOn() {
    const r = this.ownRotation;
    const t = this.opts.transport;
    let up = r?.list.peek();
    if (!r || !up || !(t instanceof LocalTransport) || this.travel || this.rotating) return;
    this.rotating = true;
    const t0 = performance.now();
    const wait = Math.max(1e3, (this.rules?.intermissionTicks ?? 300) / TICK_RATE * 1e3 - 1500);
    let map = await r.load(up.entry.map);
    const people = Math.max(1, (this.lastRoster ?? []).filter((p) => !p.bot && !p.sp).length);
    for (let tries = r.list.entries.length; map && tries > 1 && mapPlayerCaps(map, up.entry.mode).max < people; tries--) {
      r.list.advance();
      up = r.list.peek();
      map = await r.load(up.entry.map);
    }
    const s = this.hostState;
    const live = t.liveRules() ?? this.rules;
    const rules = live && withPending(live, s?.pending);
    this.rotating = false;
    if (this.closed || this.travel || !s || !rules) return;
    if (!map) return void console.warn(`rotation: ${up.entry.map} didn't load; the match replays`);
    r.list.advance();
    const next = rulesForTravel(rules, map, s.fill, up.entry.mode, s.teamSize);
    this.travel = { host: { map, rules: next.rules, fill: next.fill, skill: s.skill, botSet: s.mapBots ? null : s.botSet ?? null } };
    this.showRotation();
    window.setTimeout(() => !this.closed && this.exit("travel"), Math.max(0, wait - (performance.now() - t0)));
  }
  /** Change map (or add one to the rotation): the front end's map cards (our suite only on servers, in Host game and for rotations). */
  openMapPicker(purpose = "change") {
    const s = this.hostState;
    if (!s || !this.opts.mapPicker || this.mapPicker) return;
    const local = this.opts.transport instanceof LocalTransport ? this.opts.transport : null;
    const close = () => {
      this.mapPicker?.remove();
      this.mapPicker = null;
    };
    this.mapPicker = this.opts.mapPicker({
      mode: s.mode,
      current: s.map,
      suiteOnly: !local || !!this.peerHost || purpose === "rotation",
      ...purpose === "rotation" ? { title: "Add to rotation" } : {},
      onClose: close,
      onPick: (map, mode) => {
        close();
        if (purpose === "rotation") this.addToRotation(map, mode);
        else this.changeMap(map, mode);
      }
    });
    $("pause").append(this.mapPicker);
  }
  /** The host picked a map for the end of the rotation (the whole list goes, as every rotation change does). */
  addToRotation(map, mode) {
    const entry = { map: map.metadata.id, mode };
    const own = this.ownRotation;
    const now = own ? own.list.entries : this.hostState?.rotation?.entries ?? [];
    const cmd = { c: "rotation", entries: [...now.map((e) => ({ map: e.map, mode: e.mode })), entry] };
    if (own) return this.rotationCommand(cmd);
    this.opts.transport.sendCommand?.({ t: "host", cmd });
  }
  /**
   * The host picked a map. Dedicated server: ask it (it checks the map is ours
   * and sends everyone `travel`). In the browser: tell everyone, then restart
   * the match there with the same rules and players; Host game friends follow.
   */
  changeMap(map, mode) {
    const s = this.hostState;
    const t = this.opts.transport;
    if (!s || this.travel) return;
    if (!(t instanceof LocalTransport)) {
      t.sendCommand?.({ t: "host", cmd: { c: "map", map: map.metadata.id, mode } });
      this.hostPanel.setStatus(`Changing map to ${map.metadata.name}…`);
      return;
    }
    const live = t.liveRules() ?? this.rules;
    if (!live) return;
    const next = rulesForTravel(withPending(live, s.pending), map, s.fill, mode, s.teamSize);
    t.notice(travelNotice(map.metadata.name, next.rules.mode));
    this.travel = { host: { map, rules: next.rules, fill: next.fill, skill: s.skill, botSet: s.mapBots ? null : s.botSet ?? null } };
    window.setTimeout(() => this.exit("travel"), 1200);
  }
  /** A dedicated server's LAN join addresses in the pause menu, to pass on to people on the same network. */
  showLanAddresses(lan) {
    const info = $("host-info");
    info.hidden = false;
    info.replaceChildren();
    const head = document.createElement("div");
    head.className = "host-code";
    head.textContent = "LAN join address";
    info.append(head);
    for (const addr of lan) {
      const row = document.createElement("div");
      row.className = "lan-address";
      const input = document.createElement("input");
      input.readOnly = true;
      input.value = addr;
      const copy = document.createElement("button");
      copy.textContent = "Copy";
      copy.addEventListener("click", () => void navigator.clipboard?.writeText(addr).then(() => this.hud.pickup("LAN address copied")));
      row.append(input, copy);
      info.append(row);
    }
    const hint = document.createElement("p");
    hint.className = "hint";
    hint.textContent = "People on your network: Online → LAN finds this server, or paste the address under Online → Server.";
    info.append(hint);
  }
  /**
   * Host game on a page opened at localhost: a hub on this computer knows its
   * network addresses, so offer the invite link at one of those instead.
   */
  async lanInvite(info, code, link) {
    const hub = hubAddress();
    if (!hub) return;
    try {
      const res = await fetch(`${hub.secure ? "https" : "http"}://${hub.host}:${hub.port}${hub.path}lobby/lan`, { cache: "no-store", signal: AbortSignal.timeout(2500) });
      const body = res.ok ? await res.json() : {};
      const ip = /^http:\/\/([\d.]+):/.exec(body.addresses?.[0] ?? "")?.[1];
      if (!ip || this.closed) return;
      const lanLink = link.replace(/^(\w+:\/\/)[^:/]+/, `$1${ip}`).replace(/([?&]hub=)[^&]*/, `$1${encodeURIComponent(`${ip}:${hub.port}`)}`);
      const row = document.createElement("div");
      row.className = "lan-address";
      const input = document.createElement("input");
      input.readOnly = true;
      input.value = lanLink;
      const copy = document.createElement("button");
      copy.textContent = "Copy LAN link";
      copy.addEventListener("click", () => void navigator.clipboard?.writeText(lanLink).then(() => this.hud.pickup(`LAN link for ${code} copied`)));
      row.append(input, copy);
      const hint = document.createElement("p");
      hint.className = "hint";
      hint.textContent = "Same network: this link uses your computer's network address (the game must be served there too, e.g. by the hub after pnpm build).";
      info.append(row, hint);
    } catch {
    }
  }
  /** Seconds in a row this browser's own match fell behind or rendered slowly (see noteIfSlow); -1 once noted. */
  slowSeconds = 0;
  /**
   * A big match in this browser (offline, Host game) on a device that can't keep
   * up: after a few seconds of the match falling behind real time or frames
   * crawling, one quiet line says what helps. Nothing otherwise.
   */
  /** Show or hide the performance overlay (and remember it). */
  setShowStats(on) {
    this.showStats = on;
    savePerfOverlay(on);
    const box = document.getElementById("perf-overlay");
    if (box) box.checked = on;
  }
  noteIfSlow(stats) {
    if (this.slowSeconds < 0 || !(this.opts.transport instanceof LocalTransport) || this.offlineOnly) return;
    const slow = !document.hidden && (stats.lateTicks > 12 || this.frameMs > 50);
    this.slowSeconds = slow ? this.slowSeconds + 1 : 0;
    if (this.slowSeconds < 5) return;
    this.slowSeconds = -1;
    const players = stats.humans + stats.bots;
    this.hud.showMessage(`This device is finding ${players} players heavy: fewer bots, or lower graphics in Options, will help.`, 6);
  }
  /** Set when a chain moves on (see Travel). */
  travel = null;
  dedicatedPanel = false;
  lastRoster = null;
  /** The roster's people other than you, for the host's kick and ban buttons. */
  peopleIn(players) {
    return players.filter((p) => !p.bot && p.slot !== this.slot).map((p) => ({ slot: p.slot, name: p.name }));
  }
  /** The match's teams' IDs in order (team modes), for counting the people on each. */
  teamIds = null;
  /** People on each team besides you, and your team (team modes; spectators are on none): the Host tab's teams read "You + 6 bots". */
  teamPeople(players) {
    const ids = this.teamIds;
    if (!ids) return null;
    const others = ids.map(() => 0);
    let you = null;
    for (const p of players) {
      const i = p.bot || p.sp || p.team === null ? -1 : ids.indexOf(p.team);
      if (i < 0) continue;
      if (p.slot === this.slot) you = i;
      else others[i]++;
    }
    return { others, you };
  }
  /** A won co-op map in a local match: after a moment for the results, go on to the next map of the chain. */
  chainOn(next) {
    const local = this.opts.transport;
    if (!(local instanceof LocalTransport) || !next && !this.opts.chain || this.travel) return;
    this.travel = { ...next ? { id: next } : {} };
    const wait = Math.max(1e3, (this.rules?.intermissionTicks ?? 300) / TICK_RATE * 1e3 - 600);
    this.hud.showMessage(next ? "Mission complete: on to the next map…" : "Mission complete: next mission…", wait / 1e3);
    window.setTimeout(() => {
      if (this.closed) return;
      this.travel.carry = local.carry() ?? void 0;
      this.exit("travel");
    }, wait);
  }
  advertiser;
  /** Start or stop listing the hosted match in the game browser, following the pause-menu checkbox. */
  updateListing() {
    const box = $("host-list");
    const status = $("host-public-status");
    const local = this.opts.transport;
    const host = this.peerHost;
    if (!box.checked || !host?.code || !(local instanceof LocalTransport) || !this.listable) {
      this.advertiser?.stop();
      this.advertiser = void 0;
      status.textContent = !this.listable && this.map ? "Not listed." : box.checked ? "Will be listed once you host (Go online, or Host with code)." : "Friends only: share the code or link.";
      this.updateOnline();
      return;
    }
    if (this.advertiser) return;
    if (!this.lastRoster) {
      status.textContent = "Listing as the match starts…";
      return;
    }
    const me = this.hud.rosterName(this.slot);
    const show = () => status.textContent = this.advertiser?.error ? `Not listed: ${this.advertiser.error}` : "Listed: anyone can join from Online → Game browser.";
    this.advertiser = new LobbyAdvertiser(
      () => ({
        code: host.code,
        name: $("host-name").value.trim() || `${me}'s game`,
        host: me,
        map: this.map?.metadata.name ?? "Unknown map",
        ...this.community && this.mapIdentity() ? { community: true, mapId: this.mapIdentity().mapId, versionId: this.mapIdentity().versionId, contentHash: this.mapIdentity().contentHash } : { mapId: this.map?.metadata.id },
        mode: this.rules?.mode ?? "core.deathmatch",
        players: 1 + local.guests,
        max: local.capacity,
        relay: this.relayOn,
        region: myRegion()
      }),
      show,
      // The match knows its listing's name (a successor lists the match under it if this browser goes); the page keeps its secret.
      (id, secret) => local.setListing(id ? { name: $("host-name").value.trim() || `${me}'s game`, id, secret } : null)
    );
    this.advertiser.start();
    this.listedSince ??= Date.now();
    window.addEventListener("pagehide", this.pageHideReport);
    show();
    this.updateOnline();
  }
  /** When this match was first listed (a community map's end-of-match report counts from then). */
  listedSince;
  pageHideReport = () => this.reportCommunityPlays(true);
  /**
   * A listed match on a community map ends (leaving, a map change, the tab closing): the host's report of who played
   * (signed-in players only) goes to the hub, which counts it toward Community Picks (docs/COMMUNITY_MAPS.md).
   */
  reportCommunityPlays(closing = false) {
    const local = this.opts.transport instanceof LocalTransport ? this.opts.transport : null;
    const id = this.community ? this.mapIdentity() : null;
    const code = this.peerHost?.code;
    if (!local || !id || !code || this.listedSince === void 0 || !this.map) return;
    const me = currentAccount();
    const map = this.map;
    const report = local.plays.report(code, id.contentHash, me ? { sub: me.sub, since: this.listedSince } : null);
    this.listedSince = void 0;
    void sendPlayReport(report, () => serializeMap(map), closing);
  }
  /**
   * Phase 4 of player profiles: this browser hosts a listed game and is signed in, so at the match's end it tells the
   * hub what it counted for every signed-in friend still in it (their account proven by their ticket): result, kills,
   * deaths and time in this match. The hub keeps a line only for accounts it gave a ticket for this game's code.
   */
  vouchForFriends(ev) {
    const local = this.opts.transport instanceof LocalTransport ? this.opts.transport : null;
    const code = this.peerHost?.code;
    if (!local || !code || !currentAccount() || !this.careerTally) return;
    const now = Date.now();
    const roundFrom = now - (performance.now() - this.careerTally.startedAt);
    const lines = local.accountSlots().flatMap(({ slot, sub, from }) => {
      const s = this.scores.find((x) => x.s === slot);
      const seconds = Math.round((now - Math.max(from, roundFrom)) / 1e3);
      if (!s || seconds < MATCH_MIN_SECONDS) return [];
      return [{ sub, result: matchResult(ev, slot, this.hud.team(slot)?.id ?? null), kills: s.k, deaths: s.d, seconds: Math.min(seconds, MATCH_LIMITS.seconds) }];
    });
    sendVouch({ code, mode: this.rules?.mode ?? "core.deathmatch", lines });
  }
  /** What another player's card shows of `slot` (playerCard.ts): their scoreboard line and roster entry; null when they're gone. */
  cardSubject(slot) {
    const p = this.hud.rosterOf(slot);
    const row = this.hud.boardData(this.scores, this.slot, false).groups.flatMap((g) => g.rows).find((r) => r.slot === slot);
    if (!p || !row) return null;
    const you = slot === this.slot;
    const mine = you ? this.opts.career?.card() : void 0;
    const npc = NPC_LOOKS.find((l) => l.id === p.look);
    return {
      slot,
      name: row.name,
      username: p.acct ? p.name : null,
      kind: you ? "you" : p.bot ? "bot" : p.acct ? "acct" : "guest",
      character: mine?.character ?? npc?.name ?? getLook(p.look).name,
      emblem: you ? mine?.emblem ?? p.em ?? null : p.em ?? null,
      title: you ? mine?.title ?? null : p.tt ?? null,
      cls: row.cls,
      kills: row.k,
      deaths: row.d,
      ...mine ? { career: mine.career } : {}
    };
  }
  /** The buttons on another person's card: Mute or Unmute their chat (this device), and Kick when you run the match. */
  cardActions(p) {
    if (p.kind !== "acct" && p.kind !== "guest") return [];
    const name = this.hud.rosterOf(p.slot)?.name;
    if (!name) return [];
    const muted = this.mutes.has(name);
    const out = [
      {
        id: "plc-mute",
        label: muted ? "Unmute" : "Mute chat",
        title: muted ? `Show ${name}'s chat and quick messages again` : `Hide ${name}'s chat and quick messages (remembered on this device; they aren't told)`,
        on: muted,
        act: () => {
          this.mutes.toggle(name);
          this.drawPause(true);
        }
      }
    ];
    if (this.hostPanel.controlling)
      out.push({
        id: "plc-kick",
        label: "Kick",
        title: `Remove ${name} from the match (they may rejoin)`,
        danger: true,
        act: () => {
          if (this.hostPanel.kick(p.slot)) this.playerCard?.close();
        }
      });
    return out;
  }
  exit(reason, how) {
    if (this.closed) return;
    this.closed = true;
    this.stopRecording();
    perfProbe.use("overlay", false);
    this.reportCommunityPlays();
    window.removeEventListener("pagehide", this.pageHideReport);
    this.advertiser?.stop();
    const local = this.opts.transport instanceof LocalTransport ? this.opts.transport : null;
    if (reason === "travel" && this.travel && this.peerHost && local) {
      local.travelGuests(this.travel.host?.map.metadata.name ?? this.travel.id ?? "the next map");
      const listed = $("host-list").checked;
      this.travel.hosting = { peer: this.peerHost, ...listed ? { listing: $("host-name").value } : {} };
    } else if (this.peerHost && local?.guests) {
      local.sayGoodbye();
      const peer = this.peerHost;
      window.setTimeout(() => peer.close(), 1500);
    } else this.peerHost?.close();
    const end = this.welcomed && this.welcomeMap && this.rules ? { board: this.hud.boardData(this.scores, this.slot, true), map: this.welcomeMap, rules: this.rules, fill: Math.max(2, this.lastRoster?.length ?? 2) } : void 0;
    this.hostPanel.remove();
    this.captions.dispose();
    this.playerCard?.dispose();
    this.wheel.dispose();
    this.orderWheel.dispose();
    this.chatWheel.dispose();
    this.pingWheel.dispose();
    this.hideRecap();
    this.chatBox.dispose();
    this.opts.rangeHeld?.(this.view.heldWeapon);
    this.picker?.dispose();
    this.picker = null;
    this.touch?.dispose();
    this.mapPicker?.remove();
    document.getElementById("online-confirm")?.remove();
    document.getElementById("leave-confirm")?.remove();
    $("pause-scores").replaceChildren();
    if (document.pointerLockElement) document.exitPointerLock();
    this.opts.transport.close();
    this.abort.abort();
    this.input.dispose();
    this.activeSound.stop();
    this.engineSound.stop();
    this.ambience?.stop();
    this.opts.audio.roomEcho = null;
    this.opts.audio.stopAll();
    this.modeHud?.dispose();
    this.forts?.dispose();
    this.rouletteHud?.dispose();
    this.awardsHud?.dispose();
    this.progressScreen?.dispose();
    this.progressScreen = null;
    this.voteHud?.dispose();
    this.voteHud = null;
    this.coach?.dispose();
    this.botDebug?.dispose();
    this.botDebug = null;
    document.getElementById("pause-skip-tutorial")?.remove();
    this.hud.hide();
    $("pause").hidden = true;
    this.view.dispose();
    this.dropTestHooks();
    for (const id of ["scoreboard", "pause-scores"]) document.getElementById(id)?.replaceChildren();
    this.opts.onExit(reason, this.travel ?? void 0, how ?? (this.rejected ? "rejected" : void 0), end);
  }
  /**
   * The page's automation hooks (`window.__cs`, `__tips`, `__tutorial`) hold this session: its view, scene, HUD and
   * everything they reach. Left in place after the match they kept the whole match alive under MapMaker (Iron Maw
   * with 15 bots: about 220 MB of script memory and a disposed scene per Test; the memory probe, fix 3c).
   */
  dropTestHooks() {
    const w = window;
    if (w.__cs?.view === this.view) w.__cs = { ended: true, map: w.__cs.map, slot: this.slot, hud: { nextMap: this.hud.nextMap }, ...endedReaders() };
    if (this.tips) delete w.__tips;
    if (this.tutorial) delete w.__tutorial;
  }
  /** The map as the welcome brought it (before this page added anything to it), for hosting the match again. */
  welcomeMap = null;
  /**
   * The newest snapshot's reconciliation of the local player, waiting for the next frame (reconcileLocal): a burst of
   * snapshots replays the pending inputs once, not once each (2-10 ms net spikes; PERF_STJOHNS_2026-11-14). The
   * colliders it replays against (doors, crates, vehicles) are already as that snapshot left them.
   */
  toReconcile = null;
  /** The end-of-match board is built for this round (Hud.prewarmScoreboard). */
  boardWarm = false;
  /** Reconcile the local player with the newest snapshot, if one is waiting (the frame's start; before other messages). */
  reconcileLocal() {
    const r = this.toReconcile;
    if (!r) return;
    this.toReconcile = null;
    this.local?.reconcile(...r);
  }
  onMessage(msg) {
    if (this.closed) return;
    if (msg.t !== "snapshot") this.reconcileLocal();
    switch (msg.t) {
      case "welcome": {
        this.welcomed = true;
        this.welcomeMap = msg.map;
        const loaded = loadMap(withTrackVehicles(msg.map));
        if (!loaded.ok) {
          this.exit(`invalid map: ${loaded.issues[0]?.message}`);
          return;
        }
        this.slot = msg.slot;
        this.hud.self = msg.slot;
        if (this.markers.ally !== "team") this.hud.partyColor = this.markers.ally;
        this.rules = msg.rules;
        Object.assign(crashContext, { map: inSuite(loaded.map.metadata.id) ? loaded.map.metadata.id : "custom", mode: msg.rules.mode });
        this.view.setWeaponSetLook(weaponSetInPlay(msg.rules, loaded.map)?.id);
        this.applyWeather(msg.rules, loaded.map);
        this.canSpectate = msg.spectate === 1;
        this.drawSpectateButton();
        this.freeBounds = freeCamBounds(loaded.map);
        if (msg.lan?.length) this.showLanAddresses(msg.lan);
        if (msg.dedicated && !(this.opts.transport instanceof NetTransport) && !(this.opts.transport instanceof LocalTransport) && !this.dedicatedPanel) {
          this.dedicatedPanel = true;
          this.hostPanel.remove();
          this.hostPanel = this.makeHostPanel(true);
          if (this.lastRoster) this.hostPanel.setPeople(this.peopleIn(this.lastRoster), this.teamPeople(this.lastRoster));
        }
        const teams = isTeamMode(msg.rules.mode) ? visionTeams(matchTeams(loaded.map, msg.rules)) : null;
        this.teamIds = teams?.map((t) => t.id) ?? null;
        this.hud.setTeams(teams);
        this.canSwitchTeam = msg.ts === 1 && (teams?.length ?? 0) > 1;
        this.chatHost = msg.ch === 1 && !!this.opts.transport.sendChat;
        this.chatBox.teams = (teams?.length ?? 0) > 1;
        this.hud.switchTeam.pending = -1;
        this.drawTeamButton();
        this.hud.setBoardMode(msg.rules.mode);
        this.hud.setModeLabel(msg.rules.mode === "core.coop" ? "Co-op Mission" : rouletteOn(msg.rules) && msg.rules.mode !== "core.roulette" ? `Roulette: ${MODE_LABELS[msg.rules.mode]}` : MODE_LABELS[msg.rules.mode] ?? "Deathmatch");
        this.hud.waitLabel = msg.rules.mode === "core.zombies" || msg.rules.mode === "core.horde" ? "Down: back at the next wave" : "Respawning…";
        this.view.keepBodies = msg.rules.mode === "core.zombies" || msg.rules.mode === "core.horde";
        this.classesOn = classesInPlay(msg.rules);
        this.input.classCount = this.classesOn ? CLASS_IDS.length : 0;
        this.input.classMenu = this.classesOn;
        const fav = this.classesOn ? CLASS_IDS.indexOf(this.opts.career?.favClass()) : -1;
        if (fav >= 0 && !this.myClass) {
          this.input.chooseClass(fav);
          this.input.classMenu = true;
        }
        this.hud.setMapName(loaded.map.metadata.name);
        const modeName = msg.rules.mode === "core.coop" ? "Co-op Mission" : MODE_LABELS[msg.rules.mode] ?? "Deathmatch";
        this.hud.setLoadingCard({ name: loaded.map.metadata.name, mode: modeName, picture: this.opts.mapPicture?.(loaded.map.metadata.id) ?? loaded.map.metadata.thumbnail ?? null });
        this.hud.setLoadingProgress(0.25);
        this.hud.setCountdownInfo(`${loaded.map.metadata.name} · ${modeName}`, matchGoal(msg.rules));
        this.sfx.myTeam = () => this.hud.team(this.slot)?.id ?? null;
        this.sfx.announcer.reset();
        this.sfx.lookOf = (slot) => this.looks.get(slot);
        this.sfx.myPos = () => this.local?.state.pos;
        this.sfx.topScorer = () => topScorer(this.scores, this.slot);
        this.sfx.bombAttackers = () => msg.rules.mode === "core.bomb" ? this.teamIds?.[0] ?? null : null;
        this.hud.minimap.setMap(loaded.map);
        void this.opts.portrait?.then((src) => this.portraitLook === null && this.hud.setPortrait(src), () => void 0);
        const geometry = buildMapGeometry(loaded.map);
        cachedWallSections(loaded.map, geometry);
        this.map = loaded.map;
        this.hostPanel.setMap(loaded.map);
        {
          const sky = resolveBackdrop(loaded.map).sky;
          const minutes = matchDayCycle(msg.rules, loaded.map, sky, this.pinDayCycle);
          const start = cycleStartHours(loaded.map, sky);
          this.dayStart = minutes > 0 && start !== null ? start : null;
          this.view.setDayCycle(this.dayStart !== null ? { start: this.dayStart, minutes } : null);
        }
        this.ambience?.stop();
        this.ambienceDark = this.dayStart !== null ? cricketsAt(this.dayStart) : null;
        this.ambience = new AmbienceBed(this.opts.audio, this.dayStart !== null ? { ...loaded.map, timeOfDay: this.dayStart } : loaded.map);
        this.rooms.clear();
        this.listenerRoom.reset();
        if (typeof this.opts.audio.want === "function") {
          this.opts.audio.want(this.ambience.ids);
          if (this.dayStart !== null) for (const h of [0, 12]) {
            const id = new AmbienceBed(this.opts.audio, { ...loaded.map, timeOfDay: h }).id;
            if (id) this.opts.audio.want([id]);
          }
          if (loaded.map.entities.some((e) => e.kind === "mount")) this.opts.audio.want(ENGINE_SOUNDS);
        }
        this.view.loadOrder.hold(MATCH_CHARACTERS_FIRST_MS);
        {
          const set = weaponSetInPlay(msg.rules, loaded.map);
          const ids = /* @__PURE__ */ new Set([...set ? setSpawnWeapons(set, msg.rules) : msg.rules.startingWeapons, ...set ? setWeaponsInPlay(set, msg.rules) ?? [] : []]);
          for (const e of loaded.map.entities) {
            if (e.kind !== "pickup") continue;
            const fx = getItem(e.item)?.effect;
            const pool = setPickupPool(set, e, !!msg.rules.mixPickups);
            if (fx?.kind === "weapon" && !pool) ids.add(fx.weapon);
            for (const item of pool ?? []) if (item.effect.kind === "weapon") ids.add(item.effect.weapon);
          }
          for (const id of ids) void this.view.models.load(getWeapon(id).view.model, true).catch(() => void 0);
        }
        if (this.opts.range && perfOn("rangelean")) this.view.effectsWanted = rangeEffects(loaded.map);
        this.view.buildMap(loaded.map, geometry);
        {
          const found = new Set(this.opts.career?.finds?.() ?? []);
          for (const k of found) this.view.scenario.prizeFound(k);
          this.prizes = this.opts.career?.find ? loaded.map.entities.flatMap((e) => e.kind === "prize" && e.unlock && !found.has(e.unlock) ? [{ at: e.position, key: e.unlock }] : []) : [];
          this.matchFinds = [];
        }
        if (teams && (msg.rules.mode === "core.ctf" || msg.rules.mode === "core.forts" || msg.rules.mode === "core.koth" || msg.rules.mode === "core.elim" || msg.rules.mode === "core.bomb" || msg.rules.mode === "core.hostage" || msg.rules.mode === "core.breakthrough")) this.modeHud = new ModeHud(this.hud, this.view, loaded.map, teams, msg.rules.mode, () => this.slot);
        this.awardsHud?.dispose();
        this.awardsHud = new AwardsHud(this.hud, () => this.slot, () => this.squadHud.current?.id ?? null);
        this.progressScreen?.dispose();
        this.progressScreen = this.opts.career ? new ProgressScreen(document.getElementById("hud") ?? document.body) : null;
        this.progress = null;
        this.lastWaves = null;
        if (this.opts.career && !this.careerTally) {
          const career = this.opts.career;
          this.careerTally = new CareerTally(() => this.slot, (a, b) => this.allied ? b >= NPC_ID_BASE : !(this.hud.team(a) && this.hud.team(a)?.id === this.hud.team(b)?.id), performance.now());
          const card2 = this.profileCard = new ProfileCard(this.opts.portrait);
          const tally = this.careerTally;
          this.hud.setProfileCard({ el: card2.el, refresh: (final) => card2.update(career.card(), this.spectator ? null : tally, final) });
        }
        this.playerCard ??= new PlayerCardView(this.opts.portraitOf, loadCard);
        this.playerCard.actions = (p) => this.cardActions(p);
        this.hud.isMuted = (name) => this.mutes.has(name);
        this.hud.onPlayerCard = (slot, row) => {
          const p = this.cardSubject(slot);
          const look = this.hud.rosterOf(slot)?.look;
          if (p && look) this.playerCard?.show(p, look, row);
        };
        this.voteHud?.dispose();
        this.voteHud = new MapVoteHud((i) => this.opts.transport.sendVote?.(i), (id) => this.opts.mapPicture?.(id) ?? null);
        this.showInvite();
        this.view.poseCheckName = (slot) => this.hud.name(slot);
        this.view.poseCheckWatched = () => this.outOfPlay && !this.specCam.free ? this.specCam.following : -1;
        this.view.poseCheckCamera = () => !this.outOfPlay ? this.thirdPerson ? "third person" : "first person" : this.specCam.free ? "free camera" : this.specCam.killCam() ? "kill cam" : "following";
        this.view.poseCheckMatch = `${loaded.map.metadata.name}, ${msg.rules.mode}`;
        if (rouletteOn(msg.rules)) {
          this.rouletteHud = new RouletteHud(this.hud, this.input, loaded.map, () => this.rules, () => this.slot, this.opts.portraitOf);
          this.view.auraWarm = true;
          this.view.auraOf = (slot) => {
            const outline = this.rules?.teamOutlines ? this.hud.team(slot)?.color ?? null : null;
            const glow = this.rlJackpot.has(slot) ? "#ffc93c" : null;
            return outline || glow ? { outline, glow } : null;
          };
        }
        if (msg.rules.lunar) this.view.setEffectsGravity(matchPhysics(msg.rules, loaded.map).gravity);
        this.sfx.setMap(loaded.map);
        this.sfx.joined();
        const physics = new PhysicsWorld(geometry, mapTerrainMesh(loaded.map), environmentShapes(loaded.map));
        this.local = new LocalPlayer(physics);
        this.detachShots?.();
        this.detachShots = attachPropShots(physics, loaded.map);
        this.local.pads = mapPads(loaded.map.entities, msg.rules.lunar ? LUNAR_PAD_BOOST : 1);
        this.local.ladders = mapLadders(loaded.map.entities);
        this.local.ziplines = mapZiplines(loaded.map.entities);
        this.local.team = () => this.hud.team(this.slot)?.id ?? (this.rules?.mode === "core.coop" ? "players" : null);
        this.local.look = () => this.looks.get(this.slot);
        this.local.scale = this.sizeOf(this.slot);
        this.local.gravity = matchPhysics(msg.rules, loaded.map).gravity;
        this.local.rules = { ...msg.rules.ballistics ? { ballistics: msg.rules.ballistics } : {} };
        this.local.combat = combatRulesOf(msg.rules, loaded.map);
        this.local.liquids = mapLiquids(loaded.map.entities);
        this.local.gravityZones = mapGravityZones(loaded.map.entities);
        this.local.portals = mapPortals(loaded.map.entities);
        this.fxWatch = new GameplayFxWatch(this.local.pads, this.local.portals, (key, at) => {
          this.view.playGameplayFx(key, at);
          this.sfx.gameplayMoment(key, at);
        });
        this.scenario = new ScenarioState(loaded.map, physics);
        if (this.scenario.movers.defs.length) this.local.platforms = this.scenario;
        if (this.local.portals.length) this.local.portalOn = this.scenario.portalOn;
        this.mounts = new MountState(loaded.map, physics);
        this.covers = new CoverState(this.view.scene, physics, (at) => this.view.debris(at, "#b39b6b", 0.7), this.view.models);
        this.ammoBoxes = new AmmoBoxState(this.view.scene, physics, this.view.models);
        this.ice = new IceBlocks(this.view.scene, physics, (at, size) => this.view.debris(at, "#d6f1ff", size, 12, 0.8));
        if (teams && msg.rules.mode === "core.forts") this.forts = new FortsClient(this.view, physics, loaded.map, teams, () => this.hud.team(this.slot)?.id ?? null, this.opts.audio);
        this.scenario.apply(msg.sc);
        this.hud.show();
        this.hud.npcName = (id) => this.npcLook(id)?.label;
        this.updatePause();
        if (this.peerHost) this.updateListing();
        this.updateOnline();
        window.__cs = { slot: this.slot, hud: this.hud, renderer: this.opts.rendererKind, local: this.local, view: this.view, input: this.input, wheel: this.wheel, orderWheel: this.orderWheel, squad: () => ({ led: this.squadLed, order: this.squadOrder, hud: this.squadHud.current }), mode: this.modeHud, transport: this.opts.transport, ownRounds: this.ownRounds, eventFx: this.eventFx, mounts: this.mounts, forts: this.forts, phase: () => this.phase, rideView: () => this.rideView, host: () => this.hostState, rules: () => this.rules, roulette: () => this.rouletteHud?.debug(), awards: () => this.awardsHud?.debug(), vote: () => this.voteHud?.debug() ?? null, showAwards: (aw) => this.awardsHud?.show(aw), heavyOverlay: () => this.hud.heavyOverlay(), lowHealth: () => ({ level: this.lowHealth.level, edge: this.hud.lowHealthOverlay().opacity, hold: this.holdUse ? { kind: this.holdUse.kind, done: this.holdUse.done, total: this.holdUse.total } : null }), rouletteGlow: () => this.rouletteHud?.glowOverlay() ?? null, rouletteHold: (on) => void (this.rouletteHud && (this.rouletteHud.hold = on)), jackpotGlow: () => this.testJackpot(), timeLeft: () => this.timeLeft, drawn: () => this.drawnPos, map: loaded.map.metadata.id, spec: () => this.specState(), spectate: (on) => this.setSpectating(on), thirdPerson: () => this.thirdPerson, tpAim: () => this.tpAim, viewTick: () => this.interp.renderTick(), lifeKills: this.lifeKills, damageNumbers: this.damageNumbers, spray: this.spray, career: () => this.careerTally, scope: () => ({ scoped: this.scopedNow, zoom: this.zoomLevel, fov: this.fov, breath: { ...this.breath }, eyeBox: { ...this.eyeBox }, glints: this.view.glints.shown }), roster: () => this.lastRoster, opticPick: () => this.drawOpticPick(), attachPick: () => this.drawAttachmentPicks(), captions: () => this.captions.debug(), captionsHud: this.captions, chatBox: this.chatBox, mutes: this.mutes, chatHeard: () => this.chatHeard, scores: () => this.scores, sfx: this.sfx, pings: () => this.pings, interiors: () => ({ inside: this.listenerRoom.inside, level: this.listenerRoom.level, size: this.listenerRoom.size, beds: this.ambience?.ids ?? [], outdoor: this.ambience?.outdoorGain ?? 0, indoor: this.ambience?.indoorGain ?? 0, indoorPlaying: !!this.ambience?.indoorPlaying }), roomEar: (at) => void (this.roomEar = at) };
        this.opts.onReady?.();
        if (this.opts.greeting) this.hud.showMessage(this.opts.greeting, 6);
        void this.prepareMatch();
        break;
      }
      case "reject":
        this.rejected = true;
        this.exit(msg.reason, "rejected");
        break;
      case "roster":
        this.hud.setRoster(msg.players);
        this.lastRoster = msg.players;
        this.hostPanel.setPeople(this.peopleIn(msg.players), this.teamPeople(msg.players));
        if (this.peerHost) {
          if (!this.advertiser) this.updateListing();
          this.updateOnline();
        }
        if (msg.players.find((p) => p.slot === this.slot)?.sp === 1 !== this.spectator) this.spectatorChanged(!this.spectator);
        this.looks = new Map(msg.players.map((p) => [p.slot, p.look]));
        setRosterOptics(msg.players, this.slot);
        this.view.setLocalLook(this.looks.get(this.slot));
        if (this.local) this.local.scale = this.sizeOf(this.slot);
        for (const p of msg.players) this.view.characters.preload({ look: p.look });
        break;
      case "snapshot": {
        if (this.phase === "countdown" && msg.phase === "playing") this.hud.flashGo();
        if (msg.phase === "countdown" && msg.timeLeft !== this.timeLeft && msg.timeLeft > 0) this.sfx.countdownBeep(false, msg.timeLeft);
        if (this.phase === "countdown" && msg.phase === "playing") this.sfx.countdownBeep(true);
        const phaseWas = this.phase;
        this.phase = msg.phase;
        if (msg.phase === "intermission") this.local?.halt();
        else if (phaseWas === "intermission") this.local?.resume();
        if (msg.phase === "countdown" && phaseWas === "waiting" && this.loadingUp && this.map) this.endLoading();
        if (phaseWas === "countdown" !== (msg.phase === "countdown")) this.updatePause();
        this.timeLeft = msg.timeLeft;
        this.scores = msg.score;
        if (msg.phase !== "playing") this.boardWarm = false;
        else if (!this.boardWarm && msg.timeLeft <= 10) {
          this.boardWarm = true;
          this.hud.prewarmScoreboard(msg.score, this.slot);
        }
        const open = this.playerCard?.slot;
        if (open !== null && open !== void 0) {
          const p = this.cardSubject(open);
          if (p) this.playerCard.refresh(p);
          else this.playerCard.close();
        }
        this.hud.updateRanks(msg.score, this.slot);
        if (msg.phase === "playing" && !this.spectator && !document.hidden) this.announceSnapshot(msg.timeLeft, msg.players);
        for (const p of msg.players) this.hp.set(p.s, p.hp / PLAYER.maxHealth);
        for (const n of msg.np) this.hp.set(n[0], n[6] / 100);
        for (const n of msg.np) this.npcInfo.set(n[0], { role: n[7], faction: n[8], size: n[11] ?? 1 });
        this.interp.push(msg.tick, [...msg.players, ...msg.np.map(npcAsPlayer)], msg.pr, msg.hold);
        if (netProbe.on) {
          const at = netProbe.inputAt.get(msg.ack);
          if (at !== void 0) {
            netProbe.ackMs.push(performance.now() - at);
            for (const seq of netProbe.inputAt.keys()) if (seq <= msg.ack) netProbe.inputAt.delete(seq);
          }
        }
        if (msg.ld) this.view.setLeaders(new Set(msg.ld.filter((s) => s >= 0)));
        this.hud.setLeaders(msg.ld);
        if (msg.fs || this.squadHud.current) this.squadSnapshot(msg.fs, msg.players);
        this.hud.setSquads(msg.fs ?? null);
        this.hud.setLife(msg.players);
        this.zones = msg.zn ?? [];
        this.mounts?.apply(msg.mt, msg.tick);
        for (const at of this.mounts?.takeCharges() ?? []) this.sfx.sentryCharge(at);
        this.mounts?.applySuspension(msg.ms);
        for (const ev of msg.ev ?? []) if (ev.e === "plant" && !ev.on) this.covers?.taken(ev.c);
        this.covers?.apply(msg.cv);
        for (const ev of msg.ev ?? []) if (ev.e === "ice" && !ev.on && ev.x) this.ice?.shatter(ev.s);
        this.ice?.apply(msg.ic);
        if (this.local) this.local.iced = !!this.ice?.heldSlots().has(this.slot);
        this.ammoBoxes?.apply(msg.ab);
        this.seat = msg.me?.mo ?? null;
        this.uav = msg.me?.uv ?? 0;
        this.jam = msg.me?.jm ?? 0;
        this.streak = msg.me?.ks ?? 0;
        const tm = msg.me?.tm ?? -1;
        if (tm !== this.hud.switchTeam.pending) {
          this.hud.switchTeam.pending = tm;
          this.drawTeamButton();
        }
        this.holdUse = msg.me?.hu ? { kind: HOLD_KINDS[msg.me.hu[0]] ?? "resupply", done: msg.me.hu[1], total: msg.me.hu[2], at: performance.now() } : null;
        if (this.local) this.local.zones = this.zones;
        this.localStatus = msg.players.find((p) => p.s === this.slot)?.fx ?? 0;
        this.localShieldLeft = msg.players.find((p) => p.s === this.slot)?.sw;
        this.shieldedSlots = new Set(msg.players.filter((p) => p.s !== this.slot && ((p.fx ?? 0) & FX_PROTECTED) !== 0).map((p) => p.s));
        if (this.classesOn) {
          const kept = msg.hold ? [...this.classOf].filter(([slot]) => msg.hold.includes(slot)) : [];
          this.classOf = new Map([...kept, ...msg.players.filter((p) => p.cl !== void 0).map((p) => [p.s, p.cl])]);
          this.hud.setClasses(msg.players);
        }
        this.myClass = msg.me?.cl ?? null;
        this.myDisc = msg.me?.dp ?? null;
        this.taken = new Set(msg.pk);
        this.pickupItems = new Map(msg.pw ?? []);
        this.drops = msg.dw ?? [];
        this.modeHud?.snapshot(msg.md);
        this.forts?.apply(msg.md);
        this.zombieHud(msg.md?.zb);
        if (msg.md?.zb) this.lastWaves = msg.md.zb;
        this.awardsHud?.phase(msg.phase);
        if (msg.phase !== "intermission" && this.progress) {
          this.progress = null;
          this.progressScreen?.hide(true);
        }
        this.shieldNote((this.localStatus & FX_PROTECTED) !== 0 && msg.phase === "playing");
        if (this.rouletteHud) {
          this.rouletteHud.stormSnapshot(msg.rl);
          if (msg.rl && this.local) {
            const g = msg.rl[2] / 100;
            if (this.local.gravity !== g) {
              this.local.gravity = g;
              this.view.setEffectsGravity(g);
            }
          }
          const kept = msg.hold ? [...this.rlJackpot].filter((slot) => msg.hold.includes(slot)) : [];
          this.rlJackpot = /* @__PURE__ */ new Set([...kept, ...msg.players.filter((p) => ((p.fx ?? 0) & FX_JACKPOT) !== 0).map((p) => p.s)]);
          const mine = msg.players.find((p) => p.s === this.slot);
          this.rouletteHud.state(msg.me?.rp, mine ? mine.alive === 1 : true, msg.phase);
          this.rouletteHud.phase(msg.phase);
        }
        this.scenario?.apply(msg.sc);
        this.scenario?.applyBarrels(msg.bp, msg.tick);
        const me = msg.players.find((p) => p.s === this.slot);
        if (me && this.local) {
          if (!me.alive && this.local.alive && this.classesOn) this.input.classMenu = true;
          if (me.alive && !this.local.alive) {
            this.input.yaw = me.yaw;
            this.input.pitch = this.livedBefore ? 0 : me.pitch;
            this.livedBefore = true;
            this.weaponAsk.clear();
          }
          this.trackVehicle(msg.me?.vp);
          this.toReconcile = [me, msg.ack, msg.me, msg.tick];
          if (me.alive === 1 !== this.local.alive || this.local.vehicle || !perfOn("reconcileframe")) this.reconcileLocal();
          this.damageNumbers.take(msg.me?.dd, performance.now());
          this.weaponAsk.snapshot(me.w, msg.ack);
        }
        this.botStates = msg.players.filter((p) => p.st).map((p) => `  ${this.hud.name(p.s).padEnd(14)} ${p.st}`);
        let poses;
        const posesNow = () => poses ??= this.interp.sample();
        const pairedShots = bothGunsFired(msg.ev);
        for (const ev of msg.ev) {
          if (ev.e === "spawn" && this.rouletteHud) {
            if (ev.j === 2) this.rlTiny.add(ev.s);
            else this.rlTiny.delete(ev.s);
            (ev.nx ?? []).forEach((look, i) => {
              if (this.rlLoaded.has(look)) return;
              if (i > 0 && this.rlLater) return void this.rlLater.push(look);
              this.rlLoaded.add(look);
              if (i === 0 && this.rlLater) this.rlUpcoming.add(look);
              void this.view.characters.preload({ look });
            });
          }
          if (ev.e === "spawn" && ev.l) this.relook(ev.s, ev.l);
          else if (ev.e === "spawn" && this.rouletteHud && ev.s === this.slot && this.local) this.local.scale = this.sizeOf(this.slot);
          if (ev.e === "spawn" && this.rouletteHud && ev.s === this.slot) this.rouletteHud.spawned(this.looks.get(this.slot) ?? ev.l ?? "", ev.j);
          if (ev.e === "rl" && ev.a === "swap" && ev.s !== void 0 && ev.l) this.relook(ev.s, ev.l);
          if (ev.e === "rl") this.rouletteHud?.event(ev);
          if (ev.e === "awards" || ev.e === "callout") this.awardsHud?.event(ev);
          this.careerTally?.event(ev);
          if (ev.e === "kill") this.streakMoment(ev, posesNow);
          if (ev.e === "elim" && ev.a === "start") this.elimRound = ev.round;
          if (document.hidden && VISUAL_EVENTS.has(ev.e)) continue;
          if (!document.hidden) this.sfx.event(ev, posesNow, performance.now());
          this.modeHud?.event(ev);
          if (ev.e === "hurt") this.hurtMoment(ev);
          if (ev.e === "shot") {
            const def = CORE_WEAPONS[ev.w];
            const mine = ev.s === this.slot;
            const eye = { x: ev.from[0], y: ev.from[1], z: ev.from[2] };
            let muzzleRead;
            const muzzleNow = () => muzzleRead === void 0 ? muzzleRead = mine ? null : this.view.muzzleOf(ev.s, !!ev.off) : muzzleRead;
            const color = def?.view.tracer ?? "#ffd36b";
            const strength = Math.min(2.5, Math.max(0.6, ((ev.alt ? def?.alt?.damage : void 0) ?? def?.damage ?? 20) / 25));
            if (def?.grapple) {
              const t = ev.to[0];
              const slot = ev.s;
              const muzzleNow2 = () => mine ? this.view.localMuzzle() ?? this.view.muzzleOf(slot) : this.view.muzzleOf(slot);
              if (t) this.view.addRope(muzzleNow2, { x: eye.x, y: eye.y - 0.25, z: eye.z }, { x: t[0], y: t[1], z: t[2] }, color, 0.025, 450, def.view.hookModel);
              if (mine && def.view.spent) this.view.spendViewmodel(def, def.fireIntervalTicks / 60 * 1e3);
              continue;
            }
            const flying = new Set(ev.fl ?? []);
            ev.to.forEach((t, i) => {
              const to = { x: t[0], y: t[1], z: t[2] };
              if (flying.has(i)) {
                if (!mine && ev.v && this.local) {
                  const physics = this.local.physics;
                  const v = ev.v;
                  this.eventFx.add(() => {
                    const d = { x: to.x - eye.x, y: to.y - eye.y, z: to.z - eye.z };
                    const len = Math.hypot(d.x, d.y, d.z) || 1;
                    const flight = traceBullet(eye, { x: d.x / len, y: d.y / len, z: d.z / len }, { speed: v, gravity: ev.g ?? 0, drag: this.dragOf(def) }, def?.range ?? 300, (o, dir, l) => physics.raycastHit(o, dir, l)?.dist ?? null);
                    this.view.shotVisual({ eye, muzzle: muzzleNow(), to: flight.end, color, victim: null, zone: 0, strength, def, speed: v, land: false, ...ev.off ? { off: true } : {} });
                  }, [eye, to], true);
                }
                return;
              }
              this.eventFx.add(() => {
                const wet = this.view.scenario.liquids.fx.shot(eye, to);
                if (wet) this.view.surfaceAccent("water", wet);
                if (def) this.view.hitFx(to, def);
              }, to, true);
              const victim = ev.hit[i] ?? null;
              const zone = ev.z?.[i] ?? 0;
              if (victim === this.slot) {
                this.hurtFrom = { x: eye.x, z: eye.z, at: performance.now() };
                this.lastHitBy = { slot: ev.s, from: eye, at: performance.now() };
                this.kickMe(def, eye);
              }
              if (victim !== null) {
                const d = { x: to.x - eye.x, y: to.y - eye.y, z: to.z - eye.z };
                const len = Math.hypot(d.x, d.y, d.z) || 1;
                this.view.pushPlayer(victim, { x: d.x / len * 1.4 * strength, y: zone === 1 ? 0.8 : 0.4, z: d.z / len * 1.4 * strength });
                this.view.flinchPlayer(victim, d, zone, Math.max(strength, def ? stoppingPower(def) * 2.2 : 0));
              }
              if (mine) {
                const dist = Math.hypot(to.x - eye.x, to.y - eye.y, to.z - eye.z);
                if (victim !== null) window.setTimeout(() => this.view.landRound({ eye, to, victim, zone, strength }), Math.max(0, dist / (ev.v ?? BULLET_SPEED) * 1e3 - 40));
                return;
              }
              this.eventFx.add(() => this.view.shotVisual({ eye, muzzle: muzzleNow(), to, color, victim, zone, strength, def, slot: ev.s, ...ev.v ? { speed: ev.v } : {}, ...ev.off ? { off: true } : {} }), [eye, to], true);
            });
            const marks = (ev.pn ?? []).map((p) => ({ x: p[0], y: p[1], z: p[2] }));
            const fresh = mine ? this.ownRounds.shot(ev.q, ev.alt ? SHOT_TRIGGER.alt : ev.off ? SHOT_TRIGGER.off : SHOT_TRIGGER.primary, shotStops(ev), marks, performance.now()) : null;
            for (const to of fresh ?? marks) this.eventFx.add(() => this.view.landRound({ eye, to, victim: null, zone: 0, strength }), to, false);
            if (mine) {
              this.hitFeedback(ev.hit, ev.z, !!ev.ar);
            } else {
              this.view.avatarAction(ev.s, "shoot");
              const together = pairedShots.has(ev.s);
              if (def && (def.kind !== "melee" || ev.alt)) this.eventFx.add(() => this.view.remoteFlash(ev.s, def, !!ev.alt, !!ev.off, false, together), eye, true);
            }
          } else if (ev.e === "impact") {
            const def = CORE_WEAPONS[ev.w];
            const mine = ev.s === this.slot;
            const from = { x: ev.from[0], y: ev.from[1], z: ev.from[2] };
            const to = { x: ev.to[0], y: ev.to[1], z: ev.to[2] };
            const strength = Math.min(2.5, Math.max(0.6, (def?.damage ?? 20) / 25));
            const zone = ev.z ?? 0;
            if (ev.hit === this.slot) {
              this.hurtFrom = { x: from.x, z: from.z, at: performance.now() };
              this.kickMe(def, from);
            }
            if (ev.hit !== null) {
              const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
              const len = Math.hypot(d.x, d.y, d.z) || 1;
              this.view.pushPlayer(ev.hit, { x: d.x / len * 1.4 * strength, y: zone === 1 ? 0.8 : 0.4, z: d.z / len * 1.4 * strength });
              this.view.flinchPlayer(ev.hit, d, zone, Math.max(strength, def ? stoppingPower(def) * 2.2 : 0));
            }
            const marks = (ev.pn ?? []).map((p) => ({ x: p[0], y: p[1], z: p[2] }));
            const fresh = mine ? this.ownRounds.impact(ev.q, ev.gone ? { kind: "gone" } : ev.hit !== null ? { kind: "body" } : { kind: "surface", at: to }, marks, performance.now()) : null;
            const hit = ev.hit;
            if (fresh) {
              for (const p of fresh) this.eventFx.add(() => this.view.landRound({ eye: from, to: p, victim: null, zone: 0, strength }), p, false);
              if (hit !== null) this.eventFx.add(() => this.view.landRound({ eye: from, to, victim: hit, zone, strength }), to, false);
            } else {
              for (const p of marks) this.eventFx.add(() => this.view.landRound({ eye: from, to: p, victim: null, zone: 0, strength }), p, false);
              if (!ev.gone && (hit !== null || !mine)) this.eventFx.add(() => this.view.landRound({ eye: from, to, victim: hit, zone, strength }), to, false);
            }
            if (mine) this.hitFeedback([ev.hit], [zone], !!ev.ar);
          } else if (ev.e === "land") {
            const from = { x: ev.from[0], y: ev.from[1], z: ev.from[2] };
            if (ev.hit === this.slot) this.hurtFrom = { x: from.x, z: from.z, at: performance.now() };
            const to = { x: ev.to[0], y: ev.to[1], z: ev.to[2] };
            const land = { look: PROJECTILE_VISUALS[ev.v], from, to, victim: ev.hit, bounce: !!ev.b };
            this.eventFx.add(() => this.view.projectileLand(land), to, false);
          } else if (ev.e === "melee") {
            if (ev.s === this.slot && ev.hit !== null) this.hud.hit(ev.bl ? "shield" : void 0);
            if (ev.s !== this.slot) this.view.avatarAction(ev.s, ev.u === 2 ? "kick" : ev.u === 1 ? this.nextPunch(ev.s) : "melee");
            const at = ev.hit !== null ? this.view.chestOf(ev.hit) : null;
            const from = this.view.chestOf(ev.s) ?? (ev.s === this.slot ? this.view.cameraPosition() : null);
            if (at && from) {
              const d = { x: at.x - from.x, z: at.z - from.z };
              const len = Math.hypot(d.x, d.z) || 1;
              const dir = { x: d.x / len, y: 0.1, z: d.z / len };
              const bleeds = !ev.u && !ev.bl;
              const victim = ev.hit;
              this.eventFx.add(() => {
                if (bleeds) this.view.blood.hit(at, dir, 1.4, this.view.bloodKind(victim));
                this.view.hitFx(at, "melee");
              }, at, true);
              this.view.pushPlayer(ev.hit, { x: dir.x * 4, y: 1.5, z: dir.z * 4 });
              this.view.flinchPlayer(ev.hit, dir, ev.u === 1 ? 1 : 0, ev.u === 1 ? 1 : 1.8);
            }
          } else if (ev.e === "knock") {
            if (ev.s === this.slot) this.hud.hit();
          } else if (ev.e === "arc") {
            const glow = ev.m !== void 0 ? this.mounts?.mounts.get(ev.m)?.def.glow : void 0;
            const source = ev.m !== void 0 ? "mount" : ev.s < 0 ? "fence" : "default";
            const anchor = ev.m === void 0 && ev.s >= 0 ? this.view.muzzleAnchor({ local: ev.s === this.slot, slot: ev.s }) : null;
            const pts = ev.pts.map((p) => ({ x: p[0], y: p[1], z: p[2] }));
            const key = ev.m !== void 0 ? `m${ev.m}` : ev.s >= 0 ? `s${ev.s}` : void 0;
            this.eventFx.add(() => this.view.addArc(pts, glow, source, key, anchor), pts, true);
          } else if (ev.e === "explode") {
            this.hurtFrom = { x: ev.p[0], z: ev.p[2], at: performance.now() };
            const at = { x: ev.p[0], y: ev.p[1], z: ev.p[2] };
            const vehicle = ev.m !== void 0;
            const r = ev.r;
            const w = ev.w;
            this.eventFx.add(() => {
              if (vehicle) this.view.vehicleExplosion(at, r);
              else this.view.explosion(at, r, w);
              this.view.blast(at, r);
            }, at, false);
            const cam = this.view.cameraPosition();
            const reach = blastReach(ev.r, ev.m !== void 0);
            const near = 1 - Math.hypot(cam.x - at.x, cam.y - at.y, cam.z - at.z) / reach;
            if (near > 0) {
              this.view.shake(blastShake(near, ev.m !== void 0));
              rumble(blastRumble(near), this.input.padActive);
            }
          } else if (ev.e === "crash") {
            const at = { x: ev.p[0], y: ev.p[1], z: ev.p[2] };
            const n = ev.n;
            this.eventFx.add(() => this.view.impacts.sparkBurst(at, Math.round(6 + n * 18), 2 + n * 5), at, true);
            const cam = this.view.cameraPosition();
            const near = 1 - Math.hypot(cam.x - at.x, cam.y - at.y, cam.z - at.z) / CRASH_REACH;
            if (near > 0) {
              this.view.shake(crashShake(near, ev.n));
              rumble(blastRumble(near * ev.n * 0.6), this.input.padActive);
            }
          } else if (ev.e === "hold") {
            if (ev.s === this.slot) this.hud.pickup(`${HOLD_KINDS[ev.k] === "heal" ? "Healing" : "Resupply"} stopped: ${HOLD_CANCEL_TEXT[ev.x]}`);
            if (ev.s === this.slot) this.holdUse = null;
          } else if (ev.e === "resupply") {
            if (ev.s === this.slot) this.hud.pickup(ev.ok ? `Resupplied (${ev.left} left)` : ev.left > 0 ? "Nothing to resupply yet" : "Out of supplies");
            const at = ev.ok ? this.view.chestOf(ev.s) : null;
            if (at) this.eventFx.add(() => this.view.playGameplayFx("pickup.ammo", at, { size: this.view.farSize(at) }), at, true);
          } else if (ev.e === "pickup") {
            if (ev.s === this.slot) this.hud.pickup(getItem(ev.item)?.displayName ?? "Item");
            if (ev.s === this.slot && getItem(ev.item)?.effect.kind === "armor") this.tips?.trigger("armor", performance.now() / 1e3);
            const at = this.view.chestOf(ev.s);
            const kind = getItem(ev.item)?.effect.kind ?? "item";
            if (at) this.eventFx.add(() => this.view.playGameplayFx(`pickup.${kind}`, at, { size: this.view.farSize(at) }), at, true);
          } else if (ev.e === "kill") {
            this.hud.kill(ev.killer, ev.victim, ev.weapon, this.slot, !!ev.hs, !!ev.tk, ev.as);
            if (ev.as?.includes(this.slot) && ev.killer !== this.slot && !ev.tk && msg.phase === "playing") this.hud.assistNote();
            if (ev.victim === this.slot && ev.killer !== null && ev.killer !== this.slot && this.local && msg.phase === "playing") this.startKillCam(ev.killer, ev.weapon);
            if (ev.killer === this.slot && ev.victim !== this.slot && !ev.tk) {
              const t = performance.now();
              this.killTimes = [...this.killTimes.filter((k) => t - k < MULTI_KILL_MS), t];
              this.hud.killConfirm(this.killTimes.length);
            }
            const at = this.view.chestOf(ev.victim);
            const bled = this.view.bloodKind(ev.victim);
            const hs = !!ev.hs;
            if (at)
              this.eventFx.add(() => {
                this.view.blood.kill(at, bled);
                if (hs) this.view.blood.hit({ x: at.x, y: at.y + 0.55, z: at.z }, { x: 0, y: 0.6, z: 0 }, 2.2, bled);
              }, at, false);
            if (ev.hs && !ev.tk && ev.killer === this.slot) this.hud.headshot();
          } else if (ev.e === "round_end") {
            if (ev.outcome === "victory") this.chainOn(ev.next);
            if (!this.travel && !ev.next && !this.openVote()) void this.rotateOn();
            this.hud.nextMap = ev.up ? nextMapLine(ev.up.map, ev.up.mode) : "";
            this.winner = ev.team !== void 0 ? this.hud.teamById(ev.team)?.name ?? null : ev.winner === null ? null : this.hud.name(ev.winner);
            this.outcome = ev.outcome ?? null;
            const summary = this.careerTally?.finish(ev, this.rules?.mode ?? "core.deathmatch", this.hud.team(this.slot)?.id ?? null, performance.now(), this.map?.metadata.name ?? "");
            if (summary && !this.spectator) {
              const mine = this.scores.find((x) => x.s === this.slot);
              const waves = this.wavesSurvived();
              const points = (mine ? matchRankPoints(mine) : 0) + (waves ?? 0) * RANK_POINTS.wave;
              const p = this.opts.career?.record(points ? { ...summary, points } : summary, waves, this.matchFinds);
              if (p && this.progressScreen) this.progress = { p, at: performance.now() + PROGRESS_BOARD_MS };
            }
            this.vouchForFriends(ev);
          } else if (ev.e === "round_start") {
            this.careerTally?.reset(performance.now());
            this.outcome = null;
            this.hud.nextMap = "";
            if (this.voteHud?.open) this.voteMessage(null);
            this.eventFx.clear();
            this.view.clearCorpses();
            this.npcInfo.clear();
          } else if (ev.e === "say") {
            const mine = this.hud.team(this.slot)?.id;
            const text = QUICK_MESSAGES[ev.m - 1];
            if (text && (!ev.team || !mine || ev.team === mine)) this.chatLine(ev.s, text, !!ev.team && !!mine, true);
          } else if (ev.e === "squad") {
            this.squadEvent(ev);
          } else if (ev.e === "ping") {
            const mine = this.hud.team(this.slot)?.id;
            if (ev.team ? ev.team === mine : ev.s === this.slot) {
              this.pings = this.pings.filter((p) => p.from !== ev.s);
              const kind = ev.k ?? (ev.t !== void 0 ? "enemy" : void 0);
              this.pings.push({ id: this.nextPingId++, at: { x: ev.p[0], y: ev.p[1], z: ev.p[2] }, ...ev.t !== void 0 ? { target: ev.t } : {}, until: performance.now() + pingStyle(kind).ms, from: ev.s, ...kind ? { kind } : {}, ...ev.i ? { item: ev.i } : {} });
              if (ev.s !== this.slot) this.hud.say(ev.s, pingCallout(kind, ev.i));
            }
          } else if (ev.e === "recap") {
            if (ev.s === this.slot) this.showRecap(ev);
          } else if (ev.e === "streak") {
            const reward = STREAK_REWARDS[ev.r];
            if (reward) {
              const mine = this.hud.team(this.slot)?.id;
              const ally = ev.s === this.slot || !!mine && this.hud.team(ev.s)?.id === mine;
              if (ev.s === this.slot) this.hud.showMessage(`${reward.name}! ${reward.kills} kill streak`, 3);
              else this.hud.say(ev.s, `${reward.name} (${reward.kills} kill streak)${ally ? "" : " — enemy"}`);
            }
          } else if (ev.e === "heal") {
            if (ev.t === this.slot) this.hud.pickup(ev.s === this.slot ? `+${ev.n} health` : `${this.hud.name(ev.s)} healed you +${ev.n}`);
            else if (ev.s === this.slot) this.hud.pickup(`Healed ${this.hud.name(ev.t)} +${ev.n}`);
          } else if (ev.e === "msg") {
            if (ev.s === void 0 || ev.s === this.slot) this.hud.showMessage(ev.text, ev.secs);
          } else if (ev.e === "obj") {
            this.objectiveChanged.set(ev.i, performance.now());
          } else if (ev.e === "trap" && !ev.warn) {
            const e = this.map?.entities[ev.i];
            if (e?.kind === "trap") {
              const at = { x: e.position[0], y: e.position[1] + 0.3, z: e.position[2] };
              this.eventFx.add(() => this.view.playGameplayFx(`trap.${e.trap}`, at), at, true);
            }
          } else if (ev.e === "thit") {
            this.view.scenario.targetHit(ev.i, ev.z);
            if (ev.s === this.slot) this.hud.targetReadout(targetReadout(ev, this.local?.combat.healthScale ?? 1));
          } else if (ev.e === "broken") {
            const e = this.map?.entities[ev.i];
            if (e?.kind === "target") continue;
            const pane = this.view.scenario.glass.paneAt(ev.i) ?? (this.map ? glassAt(this.map, ev.i) : null);
            const wall = !pane && this.map ? wallSectionAt(this.map, ev.i) : null;
            if (pane) {
              const c = pane.box.center;
              this.eventFx.add(() => this.view.glassShards(pane.box, pane.tint ?? "#d4eef2"), c, false);
            } else if (wall && this.map) {
              const tile = this.map.classicStructure.tiles.find((t) => t.id === wall.boxes[0]?.sourceId);
              const style = resolveSurface(this.map, tile, "walls");
              const colour = style.tint ?? style.material.base;
              this.eventFx.add(() => this.view.wallBreak(wall, colour), wall.bounds.center, false);
            } else if (e?.kind === "destructible") {
              const spec = DESTRUCTIBLE_SPECS[e.model];
              const h = spec.half;
              const colors = { crate: "#8a5d33", barrel: "#9c2f22", glass: "#bfe6f5", boards: "#7a5430", gas: "#d8d8d0", generator: "#5a6066" };
              const at = this.scenario?.barrelAt(ev.i) ?? { x: e.position[0], y: e.position[1] + (spec.lift ?? 0) + h.y, z: e.position[2] };
              this.eventFx.add(() => this.view.debris(at, colors[e.model] ?? "#8d8c86", Math.max(h.x, h.y)), at, false);
            } else if (e?.kind === "prop") {
              const def = getProp(e.model);
              this.view.breakProp(ev.i);
              if (def) {
                const at = { x: e.position[0], y: e.position[1] + def.size[1] * e.scale / 2, z: e.position[2] };
                this.eventFx.add(() => this.view.debris(at, propBreakLook(e.model, def.breakable?.debris).debris, Math.max(0.3, Math.min(1.2, Math.max(...def.size) * e.scale / 2))), at, false);
              }
            }
          } else if (ev.e === "leader") {
            const team = this.hud.teamById(ev.team);
            if (ev.a === "lead" && ev.s === this.slot) this.hud.showMessage('You lead your team: B then 1 "Follow me!" or 7 "Hold here!" orders all its bots', 5);
            else if (ev.a === "lead") this.hud.say(ev.s, `leads ${team?.name ?? "the team"}`);
            else this.hud.say(ev.s, `${team?.name ?? "Team"} leader down!${ev.n ? ` (+${ev.n} to the other side)` : ""}`);
          } else if (ev.e === "takeover") {
            this.hud.takeover(ev.s, ev.to, ev.from, !!ev.bot);
          } else if (ev.e === "throw") {
            if (ev.s !== this.slot) this.view.avatarAction(ev.s, "throw");
          } else if (ev.e === "plant") {
            if (ev.s !== this.slot) this.view.avatarAction(ev.s, "interact");
          } else if (ev.e === "shield" && ev.k === 3) {
            const at = { x: ev.p[0], y: ev.p[1], z: ev.p[2] };
            const w = weaponByCode(ev.w);
            this.eventFx.add(() => this.view.shieldBreak(at, w), at, false);
            if (ev.s === this.slot) this.hud.showMessage("Your shield broke", 2);
          }
        }
        break;
      }
      case "host":
        if (msg.state || !this.hostPanel.controlling) {
          this.hostState = msg.state;
          this.hostPanel.setState(msg.state);
          $(this.hostPanel.controlling ? "pause-host-slot" : "pause-admin-slot").append(this.hostPanel.root);
          if (this.hostPanel.controlling) this.hostPanel.root.open = true;
          this.pauseMenu.setTabVisible("host", this.opts.transport instanceof LocalTransport || this.hostPanel.controlling);
        }
        if (msg.error) {
          this.hostPanel.setStatus(msg.error, true);
          this.hud.showMessage(msg.error, 3);
        } else if (msg.state) this.hostPanel.setStatus("");
        break;
      case "chat":
        this.chatHeard++;
        this.chatLine(msg.s, msg.x, msg.tm === 1);
        break;
      case "notice":
        this.hud.note(msg.text);
        this.hud.showMessage(msg.text, 4);
        break;
      case "vote":
        this.voteMessage(msg.v === null ? null : parseVoteState(msg.v));
        break;
      case "travel":
        this.travel = { map: msg.map };
        this.hud.showMessage(`Next map: ${msg.map}`, 3);
        this.exit("travel");
        break;
      case "stats":
        this.serverStats = msg;
        this.noteIfSlow(msg);
        break;
      case "pings":
        this.hud.setPings(msg.p);
        break;
      case "rules":
        if (this.rules && msg.rules.mode === this.rules.mode) {
          const before = this.map ? weaponSetInPlay(this.rules, this.map)?.id : void 0;
          this.rules = msg.rules;
          this.view.keepBodies = msg.rules.mode === "core.zombies" || msg.rules.mode === "core.horde";
          if (this.map && weaponSetInPlay(msg.rules, this.map)?.id !== before) {
            this.view.setWeaponSetLook(weaponSetInPlay(msg.rules, this.map)?.id);
            this.loadSetGuns();
          }
          if (this.map) this.applyWeather(msg.rules, this.map);
          if (this.map) this.applyDayCycle(msg.rules, this.map);
        }
        break;
    }
  }
  /** The player has been in play (had the mouse, or touch play on) this session: losing it since is a pause. */
  engaged = false;
  /** The page's own way to ask for the mouse (Resume's, a click's), for a key or a controller's button at "Click to fight". */
  takeMouse = null;
  /** "Click to fight": one small line over the view before the first time in play (no pause menu then). */
  fightHint = null;
  fightPad = [];
  showFightHint(on) {
    if (!on && !this.fightHint) return;
    if (!this.fightHint) {
      const el2 = document.createElement("div");
      el2.id = "fight-hint";
      el2.className = "fight-hint";
      el2.setAttribute("role", "status");
      $("hud").append(el2);
      this.fightHint = el2;
    }
    const pad = [...navigator.getGamepads?.() ?? []].some((g) => g?.connected && g.mapping === "standard");
    this.fightHint.textContent = this.touch ? "Tap to fight" : pad ? "Click or press A to fight" : "Click to fight";
    this.fightHint.hidden = !on;
  }
  /** At "Click to fight", a controller's A or Start takes the mouse, as the pause menu's Resume did. */
  pollFightPad() {
    if (!this.fightHint || this.fightHint.hidden) return;
    if (this.input.locked) return this.updatePause();
    const pad = [...navigator.getGamepads?.() ?? []].find((g) => g?.connected && g.mapping === "standard");
    if (!pad) return;
    const down = pad.buttons.map((b) => b.pressed);
    if (down[0] && !this.fightPad[0] || down[9] && !this.fightPad[9]) this.takeMouse?.();
    this.fightPad = down;
  }
  /** The loading screen is up (from the session's start until the match is loaded): no pause menu over it. */
  loadingUp = true;
  /** The board on the loading screen: since when (performance.now), 0 while it isn't. */
  stagedAt = 0;
  /** Esc was pressed while the pause menu waited (loading, the countdown): it shows from then on. */
  pauseAsked = false;
  boardUntil = 0;
  /** The match's goal and the Tab board join the loading screen (once). */
  stageLoading(rules) {
    if (this.stagedAt || !this.loadingUp) return;
    this.stagedAt = performance.now();
    this.hud.setLoadingCard({ goal: matchGoal(rules) });
    this.hud.stageLoading(true);
  }
  /** Loaded: the loading screen fades into the countdown, and the pause menu may show again. */
  endLoading() {
    this.loadingUp = false;
    this.boardUntil = performance.now() + 350;
    this.hud.endLoading();
    this.updatePause();
  }
  /**
   * Load what the match needs before saying we're ready: everyone's characters
   * (players and bots, from the roster), the weapon models we start with and
   * can pick up, mounted guns and vehicles, and the scene's textures and
   * shaders. The server holds the countdown until every player is ready (or
   * gives up waiting), so nobody starts while others still load.
   */
  async prepareMatch() {
    const map = this.map;
    const rules = this.rules;
    if (!map || !rules) return;
    for (let i = 0; i < 40 && this.looks.size === 0; i++) await new Promise((r) => setTimeout(r, 50));
    const jobs = [];
    const mine = this.looks.get(this.slot);
    for (const look2 of /* @__PURE__ */ new Set([...mine ? [mine] : [], ...this.looks.values(), ...this.rlUpcoming])) jobs.push(this.view.characters.preload({ look: look2 }));
    jobs.push(this.view.characters.preload({ npc: { color: "#888888", scale: 1, female: true } }));
    const zombies = rules.mode === "core.zombies" || map.entities.some((e) => e.kind === "encounter" && (e.roster?.zombie ?? 0) > 0);
    if (zombies) for (const look2 of ZOMBIE_LOOKS) jobs.push(this.view.characters.preload({ look: look2 }));
    for (const role of NPC_ROLES) {
      const look2 = NPC_ROLE_SPECS[role].look;
      if (look2 && map.entities.some((e) => e.kind === "encounter" && (e.roster?.[role] ?? 0) > 0)) jobs.push(this.view.characters.preload({ look: look2 }));
    }
    const models = /* @__PURE__ */ new Set();
    const set = weaponSetInPlay(rules, map);
    const spawnGuns = set ? setSpawnWeapons(set, rules) : rules.startingWeapons;
    for (const id of spawnGuns) models.add(getWeapon(id).view.model);
    for (const id of set ? setWeaponsInPlay(set, rules) ?? [] : []) models.add(getWeapon(id).view.model);
    const gun = (id) => {
      try {
        models.add(getWeapon(id).view.model);
      } catch {
      }
    };
    if (set) for (const look2 of /* @__PURE__ */ new Set([...this.looks.values(), ...this.rlUpcoming])) for (const id of thematicLoadout(look2) ?? []) gun(id);
    if (classesInPlay(rules)) for (const c of Object.values(CLASS_DEFS)) for (const id of c.weapons) gun(id);
    for (const id of spawnGuns) {
      const held = heldModel(getWeapon(id), this.view.heldTier);
      if (held) jobs.push(this.view.models.load(held).catch(() => void 0));
    }
    const thrown = /* @__PURE__ */ new Set();
    const look = set?.id;
    if (rules.startingGrenades > 0) {
      for (const kind of set && setThrowables(set) || ["frag"]) {
        const model = throwableModel(kind, look);
        if (model) thrown.add(model);
      }
    }
    for (const e of map.entities) {
      if (e.kind !== "pickup") continue;
      const item = getItem(e.item);
      if (item?.effect.kind !== "throwable") continue;
      for (const it of setPickupPool(set, e, !!rules.mixPickups) ?? [item]) {
        const model = it.effect.kind === "throwable" ? throwableModel(it.effect.throwable, look) : null;
        if (model) thrown.add(model);
      }
    }
    for (const m of thrown) models.add(m);
    for (const e of map.entities) {
      if (e.kind === "pickup") {
        if (isAmmoBoxPickup(e)) models.add(AMMO_BOX_MODEL);
        const fx = getItem(e.item)?.effect;
        const pool = setPickupPool(set, e, !!rules.mixPickups);
        if (fx?.kind === "weapon" && !pool) models.add(getWeapon(fx.weapon).view.model);
        for (const item of pool ?? []) if (item.effect.kind === "weapon") models.add(getWeapon(item.effect.weapon).view.model);
      }
      if (e.kind === "mount") {
        const def = getMountDef(e.model);
        if (def) models.add(def.model);
        if (def?.wheels) models.add(def.wheels.model);
      }
      if (e.kind === "airplane") models.add(airCraftDef(e.craft).model);
    }
    for (const m of models) jobs.push(this.view.models.load(m).catch(() => void 0));
    const looks = [.../* @__PURE__ */ new Set([...this.looks.values(), ...this.rlUpcoming, ...zombies ? ZOMBIE_LOOKS : []])].map((look2) => ({ look: look2 }));
    const allGuns = [...models].filter((m) => WEAPONS_BY_SLOT.some((w) => w.view.model === m) || thrown.has(m));
    const lean = !!this.opts.range && perfOn("rangelean");
    const firstGuns = new Set([...spawnGuns, ...this.opts.rangeHand ? [this.opts.rangeHand] : [], ...rules.classes ? CLASS_DEFS[this.opts.career?.favClass()]?.weapons ?? [] : []].flatMap((id) => {
      try {
        return [getWeapon(id).view.model];
      } catch {
        return [];
      }
    }));
    const guns = lean ? allGuns.filter((m) => firstGuns.has(m) || thrown.has(m)) : allGuns;
    const later = lean ? allGuns.filter((m) => !guns.includes(m)) : [];
    let started = false;
    let filesIn = () => {
    };
    const loaded = new Promise((r) => filesIn = r);
    const warm = this.view.prewarm(looks, guns, () => !started && !this.closed, () => filesIn());
    if (later.length)
      void warm.then(async () => {
        for (let i = 0; i < later.length && !this.closed; i += 4) await this.view.prewarm([], later.slice(i, i + 4), () => false, void 0, { gunsOnly: true });
      });
    jobs.push(Promise.race([warm, Promise.race([loaded, new Promise((r) => setTimeout(r, 2e4))]).then(() => new Promise((r) => setTimeout(r, 8e3)))]));
    let done2 = 0;
    const total = jobs.length + 2;
    const tick = () => {
      if (started) return;
      done2++;
      this.hud.setLoadingProgress(0.25 + 0.75 * done2 / total);
      if (done2 / total >= 0.5) this.stageLoading(rules);
    };
    window.setTimeout(() => started || this.closed || this.stageLoading(rules), LOADING_STAGE_AFTER_MS);
    const all = Promise.all([...jobs.map((j) => j.then(tick, tick)), this.view.scene.whenReadyAsync().then(tick, tick), this.view.city.ready.then(tick, tick)]);
    await Promise.race([all, new Promise((r) => setTimeout(r, 25e3))]);
    started = true;
    this.view.loadOrder.settle();
    if (this.closed) return;
    if (!this.opts.exitOnF5 && !testMode() && !(this.opts.range && perfOn("rangelean"))) {
      this.stageLoading(rules);
      const hold = this.stagedAt + LOADING_BOARD_HOLD_MS - performance.now();
      if (hold > 0) await new Promise((r) => setTimeout(r, hold));
      if (this.closed) return;
    }
    for (const look2 of this.rlLater ?? []) {
      if (this.rlLoaded.has(look2)) continue;
      this.rlLoaded.add(look2);
      void this.view.characters.preload({ look: look2 });
    }
    this.rlLater = null;
    this.endLoading();
    this.opts.transport.sendReady();
  }
  /**
   * The day cycle (game/dayCycleView.ts): the time from the match clock (the snapshots' tick: every player the same,
   * no extra traffic), night sight for a character that sees in the dark, and at dusk and dawn the ambience bed for the
   * hour (the woods' crickets after dark): the old bed fades out as the new one fades in.
   */
  /** Whether the HUD's night sight parts may be up (hidden again once the day cycle goes). */
  nightSightShown = false;
  updateDayCycle(now) {
    const dc = this.view.dayCycle;
    if (!dc || !this.map) {
      if (this.nightSightShown) this.hud.setNightSight(0, 0, false);
      this.nightSightShown = false;
      return;
    }
    const tick = this.interp.renderTick(now);
    if (!Number.isFinite(tick)) return;
    const look = this.looks.get(this.slot);
    dc.seesInDark = dc.testSeesInDark ?? (!this.spectator && seesInDark(look));
    dc.update(Math.max(0, tick) / TICK_RATE, now);
    if (dc.sightSwitched) this.opts.audio.play(NIGHT_CUE_SOUNDS[nightCueVoice(look)], dc.sightSwitched === "off" ? { gain: 0.7, rate: 0.92 } : {});
    this.hud.setNightSight(dc.nightSight, dc.sightCue.level, reduceFlashing());
    this.nightSightShown = true;
    const dark = cricketsAt(dc.sunHours);
    if (this.ambienceDark !== null && dark !== this.ambienceDark) {
      this.ambienceDark = dark;
      const bed = new AmbienceBed(this.opts.audio, { ...this.map, timeOfDay: dc.sunHours });
      if (bed.id !== this.ambience?.id) {
        this.ambience?.stop();
        this.ambience = bed;
      }
    }
  }
  /**
   * The match's day cycle changed on this map (the host's rules for a restart or the next round: no new welcome).
   * Before, only the welcome set the cycle up, so a cycle the host chose for the next match never moved the sun.
   */
  /** Browser tests and automated runs hold the default cycle still (map/dayCycle.ts matchDayCycle's pinDefault). */
  get pinDayCycle() {
    return testMode() !== null || typeof navigator !== "undefined" && navigator.webdriver === true;
  }
  applyDayCycle(rules, map) {
    const sky = resolveBackdrop(map).sky;
    const minutes = matchDayCycle(rules, map, sky, this.pinDayCycle);
    const start = cycleStartHours(map, sky);
    const dayStart = minutes > 0 && start !== null ? start : null;
    this.view.changeDayCycle(dayStart !== null ? { start: dayStart, minutes } : null);
    if (dayStart !== null && this.dayStart === null) this.ambienceDark = cricketsAt(dayStart);
    if (dayStart === null) this.ambienceDark = null;
    this.dayStart = dayStart;
  }
  /** The weapon set's guns (a host switched sets mid-match), loaded in the background. */
  /** The match's weather (the host's choice, else the map's), drawn and heard; set again only when it changed. */
  applyWeather(rules, map) {
    const w = matchWeather(rules, map);
    const key = JSON.stringify(w);
    if (key === this.weatherKey) return;
    this.weatherKey = key;
    this.view.setWeather(w);
  }
  loadSetGuns() {
    const map = this.map;
    const rules = this.rules;
    const set = map && rules ? weaponSetInPlay(rules, map) : null;
    for (const id of set && rules ? setWeaponsInPlay(set, rules) ?? [] : []) void this.view.models.load(getWeapon(id).view.model).catch(() => void 0);
  }
  /** Your favourite class's index in CLASS_IDS (the class screen marks it ★), or -1. */
  favClassIndex() {
    return CLASS_IDS.indexOf(this.opts.career?.favClass());
  }
  /** Everyone on one side against NPCs (co-op missions and Zombies). */
  get allied() {
    return this.rules?.mode === "core.coop" || this.rules?.mode === "core.zombies" || this.rules?.mode === "core.horde";
  }
  /**
   * Walking into a prize bubble (within PRIZE_REACH of its middle, alive, not spectating) finds it: kept with your career
   * at once, the bubble gone from your view, and its reward shown after the match (the post-match screen). Nothing else
   * shows during play.
   */
  touchPrizes() {
    const me = this.local;
    if (!me?.alive || this.spectator || this.phase !== "playing") return;
    const { x, y, z } = me.state.pos;
    for (const p of this.prizes) {
      if (Math.hypot(p.at[0] - x, p.at[1] - (y + 1), p.at[2] - z) > PRIZE_REACH) continue;
      this.prizes = this.prizes.filter((q) => q.key !== p.key);
      this.view.scenario.prizeFound(p.key);
      this.opts.audio.play("pickup.prize", { at: { x: p.at[0], y: p.at[1], z: p.at[2] } });
      if (this.opts.career?.find?.(p.key)) this.matchFinds.push(p.key);
      return;
    }
  }
  /** A wave mode's waves survived at the end (an overrun mid-wave doesn't count that wave), or undefined in other modes. */
  wavesSurvived() {
    const zb = this.lastWaves;
    if (!zb) return void 0;
    return Math.max(0, zb[2] > 0 ? zb[0] : zb[0] - 1);
  }
  /** Zombies: the wave and how many are left (or the countdown to the next wave) under the mode name. */
  zombieHud(zb) {
    if (!zb) return;
    const [wave, left, wait, best] = zb;
    const record = best > wave ? ` · best ${best}` : "";
    const name = this.rules?.mode === "core.horde" ? "Horde" : "Zombies";
    this.hud.setModeLabel(wave === 0 ? `${name} · first wave in ${wait}s` : wait > 0 ? `${name} · wave ${wave + 1} in ${wait}s${record}` : `${name} · wave ${wave} · ${left} left${record}`);
  }
  /** Classes: which classes are at the limit on your side (the server refuses them). */
  classesFull() {
    const limit = this.rules?.classLimit ?? 0;
    const mine = this.hud.team(this.slot)?.id;
    return CLASS_IDS.map((_, i) => {
      if (!limit || this.myClass?.[0] === i) return false;
      let n = 0;
      for (const [slot, cl] of this.classOf) if (slot !== this.slot && cl === i && (!mine || this.hud.team(slot)?.id === mine)) n++;
      return n >= limit;
    });
  }
  /** Your class and its ability (G), and a power disc you hold, for the HUD. */
  classStatusLines() {
    const out = [];
    const disc = this.myDisc;
    if (disc) out.push({ text: `${DISC_POWER_LABELS[DISC_POWERS[disc[0]] ?? "fast"].toUpperCase()} ×${disc[1]}`, color: "#5ff2ff" });
    const cl = this.myClass;
    if (!cl) return out;
    const def = CLASS_DEFS[CLASS_IDS[cl[0]] ?? "rocketeer"];
    const pct2 = cl[2];
    const active = cl[3] === 1;
    let ability = "";
    if (def.ability === "sentry") ability = this.mounts?.mounts.get(BUILT_MOUNT_BASE + this.slot)?.alive ? "SENTRY UP" : pct2 >= 100 ? `SENTRY READY (${hintKey("throw")})` : `SENTRY ${pct2}%`;
    else if (def.ability === "overcharge") ability = active ? "OVERCHARGED" : pct2 >= 100 ? `OVERCHARGE READY (${hintKey("throw")})` : `OVERCHARGE ${pct2}%`;
    else if (def.ability === "cloak") ability = active ? `CLOAKED ${pct2}%` : `CLOAK ${pct2}% (${hintKey("throw")})`;
    const next = cl[1] !== cl[0] ? ` → ${CLASS_DEFS[CLASS_IDS[cl[1]] ?? "rocketeer"].name.toUpperCase()} NEXT` : "";
    out.push({ text: `${def.name.toUpperCase()}${ability ? ` · ${ability}` : ""}${next}`, color: active ? "#ffd24a" : "#cfe8ff" });
    return out;
  }
  npcLook(id) {
    const info = this.npcInfo.get(id);
    if (!info || !this.map) return void 0;
    const faction = mapFactions(this.map)[info.faction];
    const role = NPC_ROLES[info.role] ?? "trooper";
    if (role === "zombie") return { color: "#76866a", scale: info.size, size: info.size, label: "Zombie", zombie: true, look: zombieLook(id) };
    const spec = NPC_ROLE_SPECS[role];
    return { color: faction?.color ?? "#d04a3a", scale: spec.scale * info.size, size: info.size, label: `${faction?.name ?? "Enemy"} ${spec.label}`, ...isCreature(role) ? { creature: role } : {}, ...spec.look ? { look: spec.look } : {} };
  }
  /** Objectives, timers, the Use prompt and the objective marker. */
  /** Touch's context buttons (touchControls.ts): Use in reach of something, Reload when it would load, Throw with a grenade. */
  touchContext(local) {
    const alive = local.alive && !this.outOfPlay;
    const def = this.seat ? void 0 : weaponByCode(local.held);
    const ammo = local.inventory.get(local.held);
    const second = local.paired ? local.offs.get(local.held) : void 0;
    const notFull = !!def && !!ammo && def.magazine > 0 && (ammo[0] < def.magazine || !!second && second.mag < def.magazine);
    const barrel = !!def && def.magazine === 0 && !!def.alt?.reload;
    const plant = alive && !!def?.deploy && local.inventory.size > 1;
    const reload = plant || alive && !!def && (local.reloadTicks > 0 || !!ammo && ammo[1] > 0 && (notFull || barrel));
    return { use: alive && (this.useHere || !!this.holdUse), reload, throw: alive && !this.seat && (local.throwable?.count ?? 0) > 0, plant };
  }
  updateScenarioHud(local, now) {
    const map = this.map;
    const sc = this.scenario;
    if (!map || !sc) return;
    const objectives = map.logic.objectives.flatMap((o, i) => {
      const state = OBJECTIVE_STATES[sc.objectives[i] ?? 0];
      if (state === "active") return [{ text: o.text, state: "active" }];
      if (state === "complete" || state === "failed") {
        const age = now - (this.objectiveChanged.get(i) ?? -Infinity);
        if (age < 5e3) return [{ text: o.text, state: age < 4e3 ? state : "gone" }];
      }
      return [];
    });
    this.hud.setObjectives(objectives);
    this.hud.setTimers(sc.timers.map((t) => {
      const left = sc.timerLeft(t, now);
      return `${map.logic.timers[t[0]]?.name ?? "Timer"} ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
    }));
    const myTeam = this.hud.team(this.slot)?.id ?? (this.rules?.mode === "core.coop" ? "players" : null);
    const target = local.alive ? pickUsable(map, local.eye, this.input.yaw, this.input.pitch, (i) => sc.usable(i, myTeam)) : null;
    const e = target === null ? void 0 : map.entities[target];
    const shield = local.alive && !this.seat ? this.covers?.mineInReach(this.slot, local.state.pos) ?? null : null;
    const box = local.alive && !this.seat ? this.ammoBoxes?.inReach(local.state.pos) ?? null : null;
    const supply = local.alive && !this.seat && !box ? this.mounts?.resupplyInReach(local.state.pos) ?? null : null;
    const enter = local.alive && !this.seat && !supply && !box ? this.mounts?.enterable(local.state.pos) : null;
    this.useHere = local.alive && (!!this.seat || local.state.zip !== void 0 || target !== null || !!shield || !!box || !!supply || !!enter || !this.seat && !enter && local.ziplines.length > 0 && !!grabZipline(local.ziplines, local.state.pos, this.input.yaw, local.team()));
    let full = null;
    if (local.alive && this.seat) {
      const m = this.mounts?.mounts.get(this.seat[0]);
      const drives = !!m && m.def.kind === "vehicle" && !m.def.airplane && VehicleCamera.drives(m.def, this.seat[1]);
      const hint = drives && this.tipped(m) ? { key: hintKey("vehicleUp"), text: "Flip back" } : drives ? { key: hintKey("vehicleCamera"), text: this.vehicleCam.viewFor(m.def) === "cockpit" ? "Chase camera" : "Cockpit view" } : void 0;
      this.hud.setPrompt(m?.def.airplane ? `Jump out (${hintKey("use")} or ${hintKey("vehicleUp")}), then ${hintKey("jump")} to open your parachute` : `Get out of the ${m?.def.displayName ?? "vehicle"}`, false, hint);
    } else if (local.alive && local.state.zip !== void 0) {
      const two = local.weapon && !oneHanded(local.weapon);
      const off = `${hintKey("jump")} or ${hintKey("use")}`;
      this.hud.setPrompt(two ? `Zipline: ${off} to let go (sidearm or blade to shoot)` : `Zipline: ${off} to let go`);
    } else if (local.alive && !this.seat && !enter && local.ziplines.length && grabZipline(local.ziplines, local.state.pos, this.input.yaw, local.team())) {
      this.hud.setPrompt("Grab the zipline");
    } else if (shield) {
      this.hud.setPrompt(`Take back your ${weaponByCode(shield.kind)?.displayName ?? "shield"}`);
    } else if (box) {
      this.hud.setPrompt(this.holdUse ? null : `Hold to resupply from the ammo box (${box.uses} left)`);
    } else if (supply) {
      this.hud.setPrompt(this.holdUse ? null : supply.supply > 0 ? `Hold to resupply from the ${supply.def.displayName} (${supply.supply} left)` : `The ${supply.def.displayName} is out of supplies`, supply.supply <= 0);
    } else if (enter) {
      const seat = enter.mount.def.seats[enter.seat];
      const verb = seat.role === "driver" ? enter.mount.def.kind === "vehicle" ? "Drive" : "Use" : seat.role === "gunner" ? "Man the gun on" : "Ride in";
      this.hud.setPrompt(`${verb} the ${enter.mount.def.displayName}`);
    } else if (local.alive && !this.seat && (full = this.mounts?.fullInReach(local.state.pos) ?? null)) {
      this.hud.setPrompt(`The ${full.def.displayName} is full`, true);
    } else if (local.alive && !local.state.grounded && !local.state.chute && local.state.velY < -3 && local.jetFuel === null && heightAboveGround(local.physics, local.state.pos, CHUTE.minHeight) === null) {
      this.hud.setPrompt(local.glider ? `Open your glider (${hintKey("jump")})` : `Open your parachute (${hintKey("jump")})`);
    } else if (local.state.chute) this.hud.setPrompt(local.state.chute === CHUTE_GLIDER ? `Gliding: ${hintKey("forward")} faster, ${hintKey("back")} slower, crouch to let go` : `Parachute: steer with ${moveKeys()}, crouch to cut away`);
    else if (e?.kind === "button") this.hud.setPrompt(sc.state(target)?.[0] === 0 ? "Not working" : e.label || "Press", sc.state(target)?.[0] === 0);
    else if (e?.kind === "door") {
      const [open, locked] = sc.state(target) ?? [0, 0];
      this.hud.setPrompt(locked ? "Locked" : open > 50 ? "Close" : "Open", locked === 1);
    } else this.hud.setPrompt(null);
    const marked = map.logic.objectives.find((o, i) => o.marker && OBJECTIVE_STATES[sc.objectives[i] ?? 0] === "active");
    const markerEntity = marked ? map.entities.find((m) => m.id === marked.marker) : void 0;
    if (markerEntity && local.alive) {
      const p = { x: markerEntity.position[0], y: markerEntity.position[1] + 1.6, z: markerEntity.position[2] };
      const screen2 = this.view.project(p);
      const eye = local.eye;
      this.hud.setMarker(screen2 && { ...screen2, dist: Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z) });
    } else this.hud.setMarker(null);
  }
  /**
   * You died to `killer`: the kill cam turns to them from by your body, for KILL_CAM_SECONDS or until you
   * respawn (a delay just past that stretches it to the respawn); with a long delay (or none: Elimination)
   * you then watch.
   */
  startKillCam(killer, weapon) {
    this.local;
    const now = performance.now();
    const hit = this.lastHitBy && this.lastHitBy.slot === killer && now - this.lastHitBy.at < 3e3 ? this.lastHitBy.from : null;
    const delay = (this.rules?.respawnDelayTicks ?? 0) / TICK_RATE;
    const seconds = Math.max(KILL_CAM_SECONDS, delay > 0 && delay <= KILL_CAM_SECONDS + 1 ? delay + 0.5 : 0);
    this.specCam.startKillCam({ killer, weapon, body: this.drawnPos, from: hit, yaw: this.input.yaw, pitch: this.input.pitch, seconds });
  }
  /**
   * The camera while out of play (dead, or spectating by choice): the kill cam, then following someone you
   * may watch (spectateRule) or the free camera. Returns the pose set, or null when there is nothing to
   * watch (the view stays where you fell).
   */
  spectatorCamera(now, local, fov, picks) {
    const cast = (o, d, len) => local.physics.raycastWorld(o, d, len);
    const poses = this.interp.sample(now);
    if (this.mounts) this.riderPlacement.place(poses, this.mounts.seatedRiders(), (i, o) => this.view.seatPoint(i, o), 0);
    const rule = this.spectateRule();
    const kc = this.spectator ? null : this.specCam.killCam();
    if (kc) {
      if (picks.step || picks.toggle) {
        this.specCam.endKillCam();
        picks = { step: 0, toggle: false };
      } else {
        const k = poses.find((p) => p.slot === kc.killer);
        const pose2 = this.specCam.killCamPose(now, k ? { x: k.x, y: k.y + 1.3, z: k.z } : null, cast);
        this.view.setCamera(pose2.pos, pose2.yaw, pose2.pitch, fov);
        const hp = this.hp.get(kc.killer);
        this.hud.setKillCam({ name: this.hud.name(kc.killer), color: kc.killer >= NPC_ID_BASE ? "#e74c3c" : this.hud.team(kc.killer)?.color ?? slotColor(kc.killer), weapon: kc.weapon, hp: k?.alive === false ? 0 : hp === void 0 ? null : Math.round(hp * PLAYER.maxHealth), team: kc.killer >= NPC_ID_BASE ? -1 : this.hud.teamIndex(kc.killer) });
        this.hud.setSpectating(null);
        return pose2;
      }
    }
    this.hud.setKillCam(null);
    const list = followable(poses, this.slot, rule, (s) => this.hud.team(s)?.id, NPC_ID_BASE);
    const hint = (free) => [free ? `${moveKeys()} fly · ${hintKey("freeUp")}/${hintKey("freeDown")} up and down · ${hintKey("freeFast")} faster` : list.length > 1 ? `Click or ${hintKey("specPrev")}/${hintKey("specNext")}: next player` : "", rule.freeCam ? `${hintKey("specCamera")}: ${free ? "follow players" : "free camera"}` : "", this.spectator ? `${hintKey("joinGame")}: join the game` : ""].filter(Boolean).join(" · ");
    if (picks.toggle && rule.freeCam) {
      const from = this.view.cameraPosition();
      if (!this.specCam.free) {
        this.input.yaw = this.view.camera.rotation.y;
        this.input.pitch = -this.view.camera.rotation.x;
      }
      this.specCam.setFree(!this.specCam.free, from);
    }
    if (!list.length && rule.freeCam && !this.specCam.free) this.specCam.setFree(true, this.view.cameraPosition());
    if (!rule.freeCam && this.specCam.free) this.specCam.setFree(false, this.view.cameraPosition());
    const at = this.specCam.freeAt;
    if (this.specCam.free && at) {
      const pose2 = { pos: at, yaw: this.input.yaw, pitch: this.input.pitch };
      this.view.setCamera(at, pose2.yaw, pose2.pitch, fov);
      this.hud.setSpectating("Free camera", hint(true));
      return pose2;
    }
    this.specCam.cycle(picks.step, list);
    const watch = this.specCam.target(list);
    if (!watch) {
      this.hud.setSpectating(rule.teamOnly ? "No teammates left to watch" : "Nobody to watch", this.spectator ? `${hintKey("joinGame")}: join the game` : "");
      return null;
    }
    const pose = this.specCam.followPose(watch, cast);
    this.view.setCamera(pose.pos, pose.yaw, pose.pitch, fov);
    this.hud.setSpectating(`Watching ${this.hud.name(watch.slot)}`, hint(false));
    return pose;
  }
  /** "STREAK 4 · Supply Pulse at 5", while streaks are on and you have one. */
  streakLabel() {
    if (!this.streak || this.rules?.killstreaks === false) return "";
    const next = STREAK_REWARDS.find((r) => r.kills > this.streak);
    return `STREAK ${this.streak}${next ? ` · ${next.name} at ${next.kills}` : ""}`;
  }
  /**
   * The hold ring (sim/holdUse.ts) and the low-health warning (lowHealth.ts) this frame: the ring's progress runs on
   * from the last snapshot by the clock; the warning eases with your health and points at the nearest health.
   */
  updateHoldAndWarning(local) {
    const now = performance.now();
    const h = local.alive ? this.holdUse : null;
    if (h) {
      const done2 = h.done + (now - h.at) / 1e3 * TICK_RATE;
      const label = HOLD_LABEL[h.kind];
      this.hud.setHold(label, Math.min(1, done2 / h.total));
    } else this.hud.setHold(null, 0);
    const calm = reduceFlashing();
    const w = this.lowHealth.update(now, local.health / PLAYER.maxHealth, local.alive && !this.spectator, calm);
    this.hud.setLowHealth(w.edge, w.pulse);
    this.view.setGradeSaturation(w.saturation);
    if (w.beat) this.sfx.heartbeat(w.level);
    this.healthHint(local, w.level > 0.01 && local.alive);
  }
  /**
   * Low on health: a marker on the nearest health pack that is there to take (on screen, or an arrow at the edge),
   * with its distance. Placed packs only (a random pickup shows what it holds: `pickupItems`).
   */
  healthHint(local, on) {
    if (!on || !this.map) {
      if (this.hintShown) this.hud.setHintMarkers([]);
      this.hintShown = false;
      return;
    }
    const eye = local.eye;
    let best = null;
    let bestD = Infinity;
    for (const e of this.map.entities) {
      if (e.kind !== "pickup" || this.taken.has(e.id)) continue;
      const item = getItem(this.pickupItems.get(e.id) ?? e.item);
      if (item?.effect.kind !== "health") continue;
      const d = Math.hypot(e.position[0] - eye.x, e.position[2] - eye.z);
      if (d < bestD) {
        bestD = d;
        best = { x: e.position[0], y: e.position[1] + 0.6, z: e.position[2] };
      }
    }
    this.hintShown = true;
    if (!best || bestD < 2) {
      this.hud.setHintMarkers([]);
      return;
    }
    const w = window.innerWidth;
    const hgt = window.innerHeight;
    const color = "#8fe3a6";
    const label = `Health ${Math.round(bestD)} m`;
    const screen2 = this.view.project(best);
    if (screen2 && screen2.x > 30 && screen2.x < w - 30 && screen2.y > 60 && screen2.y < hgt - 30) this.hud.setHintMarkers([{ id: "health", x: screen2.x, y: screen2.y, color, icon: "+", label }]);
    else {
      const bearing = Math.atan2(best.x - eye.x, best.z - eye.z) - this.input.yaw;
      const a = Math.atan2(Math.sin(bearing), Math.cos(bearing));
      this.hud.setHintMarkers([{ id: "health", x: w / 2 + Math.sin(a) * (w / 2 - 70), y: hgt / 2 - Math.cos(a) * (hgt / 2 - 70), color, icon: "+", label, edge: a }]);
    }
  }
  hintShown = false;
  /** Team pings as screen markers (or edge arrows), following a pinged enemy while they're seen. */
  updatePings(local, poses, now) {
    this.pings = this.pings.filter((p) => p.until > now);
    const eye = local.eye;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const list = [];
    for (const p of this.pings) {
      const pose = p.target !== void 0 ? poses.find((q) => q.slot === p.target && q.alive) : void 0;
      const at = pose ? { x: pose.x, y: pose.y + 2.2, z: pose.z } : { x: p.at.x, y: p.at.y + 0.6, z: p.at.z };
      const style = pingStyle(p.kind ?? (p.target !== void 0 ? "enemy" : void 0));
      const color = style.color;
      const what = p.kind === "item" && p.item ? itemName(p.item) : style.word;
      const label = `${what ? `${what} · ` : ""}${p.from === this.slot ? "" : `${this.hud.name(p.from)} · `}${Math.round(Math.hypot(at.x - eye.x, at.y - eye.y, at.z - eye.z))} m`;
      const screen2 = this.view.project(at);
      if (screen2 && screen2.x > 30 && screen2.x < w - 30 && screen2.y > 60 && screen2.y < h - 30) list.push({ id: `ping${p.id}`, x: screen2.x, y: screen2.y, color, icon: style.icon, label });
      else {
        const bearing = Math.atan2(at.x - eye.x, at.z - eye.z) - this.input.yaw;
        const a = Math.atan2(Math.sin(bearing), Math.cos(bearing));
        list.push({ id: `ping${p.id}`, x: w / 2 + Math.sin(a) * (w / 2 - 70), y: h / 2 - Math.cos(a) * (h / 2 - 70), color, icon: style.icon, label, edge: a });
      }
    }
    this.hud.setPingMarkers(list);
  }
  /** The turret you are gunning (its gun turns with your view), or null. */
  mannedTurret() {
    const m = this.seat ? this.mounts?.mounts.get(this.seat[0]) : void 0;
    return m?.def.kind === "turret" ? m.index : null;
  }
  /**
   * The weapon wheel, once a frame: open while the input holds it (alive, on foot), showing
   * what you carry; when it closes with a pick, switch to it (as a number key would).
   */
  updateWheel(local, building) {
    const input = this.input;
    input.canOpenWheel = local.alive && !this.seat && !building && local.inventory.size > 0;
    input.inVehicle = local.alive && !!this.seat;
    if (input.wheelOpen && input.wheelKind === "weapon" && !input.canOpenWheel) input.closeWheel(false);
    if (input.wheelOpen && input.wheelKind === "weapon") {
      const owned = local.ownedCodes();
      const groups = byCategory(owned);
      const picks = /* @__PURE__ */ new Map();
      for (const cat of WHEEL_CATEGORIES) {
        const p = this.categoryPicks.pick(cat, groups.get(cat));
        if (p !== null) picks.set(cat, p);
      }
      this.wheel.keyLabels = this.hud.categoryKeys = CATEGORY_ACTIONS.map((a) => hintKey(a));
      this.wheel.show(wheelEntries(owned, local.inventory, this.switchingFrom(local)), picks);
      this.wheel.aim(input.wheelAim.x, input.wheelAim.y);
    }
    const closed = input.takeWheelClose();
    if (closed === null && (input.wheelOpen && input.wheelKind === "weapon" || !this.wheel.shown)) return;
    const pick = this.wheel.hide();
    if (closed && pick && local.inventory.has(pick) && pick !== this.switchingFrom(local)) this.requestWeapon(pick);
  }
  /**
   * Fireteams' order wheel, once a frame: it may open while you lead a squad, alive and on foot; open, it shows the
   * six orders (your squad's current one ringed; Defend the objective dimmed where the mode has none); let go on one
   * and it goes to the match (fireteams.ts orderSay), which checks it.
   */
  updateOrderWheel(local) {
    const input = this.input;
    input.ordersOn = this.squadLed !== null && local.alive && !this.seat && !this.spectator;
    if (input.wheelOpen && input.wheelKind === "order" && !input.ordersOn) input.closeWheel(false);
    if (input.wheelOpen && input.wheelKind === "order") {
      const noObjective = this.rules?.mode === "core.tdm";
      const spacing = this.squadHud.current?.spacing ?? "normal";
      const spaceName = (k) => k === "spacing" ? spacingLabel(spacing) : ORDER_LABELS[k];
      const spaceHint = (k) => k === "spacing" ? nextSpacing(spacing) === "spread" ? "Further apart" : "Closer together" : ORDER_HINTS[k];
      this.orderWheel.show(ORDER_KINDS.map((k, i) => ({ code: i + 1, name: spaceName(k), ammo: spaceHint(k), empty: k === "defend" && noObjective, held: k === this.squadOrder, weaponId: "" })));
      this.orderWheel.aim(input.wheelAim.x, input.wheelAim.y);
    }
    const closed = input.takeOrderClose();
    if (closed === null && (input.wheelOpen && input.wheelKind === "order" || !this.orderWheel.shown)) return;
    const pick = this.orderWheel.hide();
    const kind = pick ? ORDER_KINDS[pick - 1] : void 0;
    if (closed && kind) input.queueSay(orderSay(kind));
  }
  /**
   * The quick-chat wheel, once a frame (the controller's d-pad up held, touch's Chat button): the quick messages on a
   * ring (on touch, a last slice to type a line); let go on one and it goes with the next input, as from the menu.
   */
  updateChatWheel(local) {
    const input = this.input;
    if (this.chatBox.open && this.chatLocked && !input.locked) this.chatBox.close();
    input.chatOn = this.rules?.emotes !== false && !!local && !this.chatBox.open;
    if (input.wheelOpen && input.wheelKind === "chat" && !input.chatOn) input.closeWheel(false);
    const typeHere = this.chatHost && input.touchEngaged;
    if (input.wheelOpen && input.wheelKind === "chat") {
      const entries = QUICK_MESSAGES.map((m, i) => ({ code: i + 1, name: m, ammo: i + 1 === SAY_FOLLOW || i + 1 === SAY_HOLD ? "Orders bots too" : "", empty: false, held: false, weaponId: "" }));
      if (typeHere) entries.push({ code: CHAT_WHEEL_TYPE, name: "Type…", ammo: "A line of text", empty: false, held: false, weaponId: "" });
      this.chatWheel.show(entries);
      this.chatWheel.aim(input.wheelAim.x, input.wheelAim.y);
    }
    const closed = input.takeChatClose();
    if (closed === null && (input.wheelOpen && input.wheelKind === "chat" || !this.chatWheel.shown)) return;
    const pick = this.chatWheel.hide();
    if (!closed || !pick) return;
    if (pick === CHAT_WHEEL_TYPE) this.openChat();
    else input.queueSay(pick);
  }
  /**
   * The ping wheel, once a frame (the ping key or the controller's d-pad up held, touch's Ping button): Mark (what you
   * aim at, as a tap does) and the callouts (shared PING_KINDS); with a controller, a last slice opens the quick-chat
   * wheel (d-pad up held opened that before). Let go on one and it goes with the next input, rate-limited by the host.
   */
  updatePingWheel(local) {
    const input = this.input;
    input.pingOn = !!local && local.alive && !this.seat && !this.spectator && this.rules?.emotes !== false;
    if (this.touch) this.touch.pingShown = !!this.hud.team(this.slot) || this.allied;
    if (input.wheelOpen && input.wheelKind === "ping" && !input.pingOn) input.closeWheel(false);
    const byPad = input.wheelOpener === "pad";
    if (input.wheelOpen && input.wheelKind === "ping") {
      const entries = [{ code: PING, name: "Mark", ammo: "What you aim at", empty: false, held: false, weaponId: "" }, ...PING_KINDS.map((k, i) => ({ code: PING_KIND_BASE + i, name: pingStyle(k).name, ammo: pingStyle(k).hint, empty: false, held: false, weaponId: "" }))];
      if (byPad && input.chatOn) entries.push({ code: CHAT_WHEEL_TYPE, name: "Quick chat…", ammo: "The quick messages", empty: false, held: false, weaponId: "" });
      this.pingWheel.show(entries);
      this.pingWheel.aim(input.wheelAim.x, input.wheelAim.y);
      this.pingWheelBy = input.wheelOpener;
    }
    const closed = input.takePingClose();
    if (closed === null && (input.wheelOpen && input.wheelKind === "ping" || !this.pingWheel.shown)) return;
    const pick = this.pingWheel.hide();
    if (!closed || !pick) return;
    if (pick === CHAT_WHEEL_TYPE) input.openWheelFrom(this.pingWheelBy, "chat");
    else input.queueSay(pick);
  }
  pingWheelBy = null;
  /** The death recap shown (deathRecap.ts, its own chunk), and a count so a late load doesn't show an old one. */
  recapShown = 0;
  recapModule = null;
  /** Your death recap (the `recap` event): who downed you, with what, and the damage you took by source. */
  showRecap(ev) {
    const n = ++this.recapShown;
    const color = (slot) => slot >= NPC_ID_BASE ? "#e74c3c" : this.hud.team(slot)?.color ?? slotColor(slot);
    const killer = ev.k >= 0 ? { name: this.hud.name(ev.k), color: color(ev.k), weapon: ev.w, weaponName: weaponLabel(ev.w), hp: ev.hp ?? null } : null;
    const view = {
      killer,
      cause: deathCause(ev.w),
      seconds: RECAP_SECONDS,
      sources: ev.d.map(([slot, w, damage, hits, heads]) => ({ name: slot < 0 ? deathCause(w) : slot === this.slot ? "You" : this.hud.name(slot), color: slot < 0 || slot === this.slot ? "#c8d0dc" : color(slot), weapon: w, weaponName: slot < 0 ? "" : weaponLabel(w), damage, hits, heads, killer: slot === ev.k && w === ev.w }))
    };
    window.__recap = view;
    const draw = (m) => {
      this.recapModule = m;
      if (n === this.recapShown && !this.closed) m.showDeathRecap($("hud"), view);
    };
    if (this.recapModule) draw(this.recapModule);
    else void __vitePreload(() => import("./deathRecap-DGzD7Gj5.js"), true ? __vite__mapDeps([65,3,4,5,6,7,66]) : void 0).then(draw, () => void 0);
  }
  hideRecap() {
    this.recapShown++;
    this.recapModule?.showDeathRecap($("hud"), null);
  }
  /** Open the chat box (`team`: on your team's channel), when the host relays chat and someone else is here. */
  openChat(team) {
    if (!this.chatHost || this.closed) return;
    const others = this.lastRoster?.some((p) => !p.bot && p.slot !== this.slot) ?? false;
    if (!others) return this.hud.showMessage("Nobody else is here to chat with", 2);
    this.input.msgMenu = false;
    this.chatBox.show(team);
  }
  /** A line in the chat log: text chat (`quick`: a quick message) from `from` (-1: the host's answer), unless muted. */
  chatLine(from, text, team, quick = false) {
    if (from >= 0 && from !== this.slot && this.mutes.has(this.hud.rosterOf(from)?.name)) return;
    this.chatBox.add({ from, name: from >= 0 ? this.hud.name(from) : "", color: from >= 0 ? this.hud.nameColor(from) : "", text, team, quick });
  }
  /** Fireteams' news (the 'squad' event): leading a squad, its orders (the HUD's line), the bots' answers, a refusal. */
  squadEvent(ev) {
    const mine = this.hud.team(this.slot)?.id;
    if (ev.team && mine && ev.team !== mine) return;
    const kind = ev.k !== void 0 ? ORDER_KINDS[ev.k] : void 0;
    if (ev.a === "lead") {
      if (ev.s === this.slot) {
        const first = this.squadLed === null;
        this.squadLed = ev.sq ?? null;
        this.squadOrder = "follow";
        if (first) this.hud.showMessage(`You lead a fireteam of ${ev.n ?? 0} · hold ${hintKey("quickMessage")} for orders`, 4);
      } else if (ev.from === this.slot) this.squadLed = this.squadOrder = null;
    } else if (ev.a === "order" && kind) {
      if (ev.s === this.slot && kind !== "spacing") {
        this.squadLed = ev.sq ?? this.squadLed;
        this.squadOrder = kind;
      }
      const said = kind === "spacing" ? spacingLabel(SQUAD_SPACINGS[ev.n ?? 0] === "spread" ? "normal" : "spread") : ORDER_LABELS[kind];
      if (!ev.auto && ev.s !== this.slot) this.hud.say(ev.s, `${said}!`);
    } else if (ev.a === "ack" && kind) this.hud.say(ev.s, kind === "spacing" ? SPACING_ACKS[SQUAD_SPACINGS[ev.n ?? 0] ?? "spread"] : ORDER_ACKS[kind]);
    else if (ev.a === "deny" && ev.s === this.slot) this.hud.showMessage(REFUSAL_TEXT[REFUSALS[ev.n ?? 0] ?? "notLeader"], 2.5);
  }
  /**
   * Fireteams' squad HUD (Part 2), once a snapshot: your squad from the snapshot's squads (`fs`), its order and spacing,
   * and each squadmate's portrait and health.
   */
  squadSnapshot(fs, players) {
    for (const p of players) this.alive.set(p.s, p.alive === 1);
    const mine = this.squadHud.read(fs, this.slot);
    if (mine && mine.leader === this.slot && mine.order !== "spacing") this.squadOrder = mine.order;
    this.squadHud.update(this.slot, (slot) => ({ slot, name: this.hud.name(slot), look: this.looks.get(slot), hp: this.hp.get(slot) ?? 1, alive: this.alive.get(slot) ?? true }));
  }
  /** Who is alive, by slot, as the last snapshot had them (the squad HUD's cards). */
  alive = /* @__PURE__ */ new Map();
  /** The weapon in hand, or the one asked for and still held (the base a key, the wheel or scrolling steps on from). */
  switchingFrom(local) {
    return this.weaponAsk.current(local.held, (c) => local.inventory.has(c));
  }
  requestWeapon(slot) {
    this.input.cancelThrow();
    const current2 = this.local ? this.switchingFrom(this.local) : 0;
    if (slot !== current2) this.lastWeapon = current2;
    this.weaponAsk.ask(slot);
  }
  /**
   * Driving a rigid vehicle (PrivateState.vp): predict it (vehiclePrediction.ts), from the snapshot that first
   * carries it until one doesn't (out of the seat, wrecked, or a host without rigid driving).
   */
  trackVehicle(vp) {
    const local = this.local;
    if (!local) return;
    const have = local.vehicle;
    if (have && (!vp || vp[0] !== have.mount)) {
      have.dispose();
      local.vehicle = null;
    }
    if (!vp || local.vehicle || !predictVehicles()) return;
    const m = this.mounts?.mounts.get(vp[0]);
    const setup = m ? rigidOf(m.def) : null;
    if (!m || !setup) return;
    local.vehicle = new VehiclePrediction(m.index, m.def, setup, local.physics, m.body, vp);
  }
  /** Your rigid vehicle is on its side or roof and still: jump flips it back (predicted state, else the snapshots'). */
  tipped(m) {
    const v = this.local?.vehicle;
    if (v && v.mount === m.index) return tippedOver(v.state);
    const t = rigidOf(m.def);
    if (!m.susp || !t) return false;
    return Math.cos(m.susp.p) * Math.cos(m.susp.r) < 0.45 && Math.hypot(m.vel.x, m.vel.y, m.vel.z) < 2.5 && m.susp.wheel.filter((w) => w > 0.01 - t.travel).length < 2;
  }
  /** Your predicted vehicle drawn where prediction has it (between its last two ticks), not where the snapshots do. */
  drawPredictedVehicle(dt) {
    const v = this.local?.vehicle;
    const m = v && this.mounts?.mounts.get(v.mount);
    if (!v || !m || !m.alive) return;
    v.fade(dt);
    const pose = v.pose(this.acc / TICK_DT);
    m.shown.pos = pose.pos;
    m.shown.yaw = pose.yaw;
    m.susp = { h: 0, p: pose.pitch, r: pose.roll, steer: pose.steer, wheel: pose.comp };
  }
  /** Advance prediction at a fixed 60 Hz and render one frame. */
  /** The tutorial (opts.tutorial) and the first-time tips (opts.tips): coachHud.ts draws both. */
  coach = null;
  tutorial = null;
  tips = null;
  /** Gathered over a frame's ticks for the tutorial: rounds fired, and those fired aiming. */
  coachShots = 0;
  coachAimed = 0;
  coachMoving = false;
  coachThrowables = -1;
  coachAlive = false;
  coachPickups = null;
  setUpCoach() {
    const tutorial = !!this.opts.tutorial;
    if (tutorial || this.opts.range) this.hud.showScorebar(false);
    if (tutorial) this.tutorial = new Tutorial();
    if (this.opts.tips !== false && !tutorial) this.tips = new TipBook();
    if (!this.tutorial && !this.tips) return;
    this.coach = new CoachHud($("hud"), isTouchDevice(), tutorial ? { onSkip: () => this.skipTutorial() } : null);
    if (this.tips) window.__tips = { current: () => this.tips?.current ?? null, trigger: (id) => this.tips?.trigger(id, performance.now() / 1e3) };
    if (!tutorial) return;
    const skip2 = document.createElement("button");
    skip2.id = "pause-skip-tutorial";
    skip2.textContent = "Skip tutorial";
    skip2.title = "Leave the tutorial and go back to the main menu (it won't be offered again; the main menu has it any time)";
    skip2.addEventListener("click", () => this.skipTutorial(), { signal: this.abort.signal });
    $("resume").after(skip2);
    window.__tutorial = { state: () => ({ index: this.tutorial?.index ?? -1, step: this.tutorial?.step?.id ?? null, progress: this.tutorial?.progress ?? 0, done: !!this.tutorial?.done }), goTo: (i) => this.tutorial?.goTo(i), skip: () => this.skipTutorial() };
  }
  /** Skip (the card, the pause menu): the tutorial counts as seen, and you go back to the main menu. */
  skipTutorial() {
    if (!this.tutorial) return;
    setTutorialState(this.tutorial.done ? "done" : "skipped");
    this.exit();
  }
  /** Each frame: the tutorial's step from what you did, the tips' situations, and their HUD. */
  coachFrame(local, now, dt, ride, driving) {
    if (!this.coach) return;
    const t = now / 1e3;
    const shots = this.coachShots;
    const aimed = this.coachAimed;
    const moving = this.coachMoving;
    this.coachShots = this.coachAimed = 0;
    this.coachMoving = false;
    const count = local.alive ? local.throwable?.count ?? 0 : -1;
    const thrown = this.coachThrowables > 0 && count >= 0 && count < this.coachThrowables && local.alive ? this.coachThrowables - count : 0;
    this.coachThrowables = count;
    const died = this.coachAlive && !local.alive && this.phase === "playing";
    this.coachAlive = local.alive;
    if (this.tutorial) {
      const at = driving && ride ? ride.shown.pos : local.state.pos;
      const advanced = this.tutorial.update({
        dt,
        alive: local.alive,
        x: at.x,
        z: at.z,
        yaw: this.input.yaw,
        pitch: this.input.pitch,
        moving,
        sprinting: !!local.state.sprint,
        stance: local.state.stance ?? 0,
        shots,
        aimedShots: aimed,
        reloading: local.reloadTicks > 0 || !!local.reload,
        held: local.held,
        thrown,
        driving
      });
      if (advanced && this.tutorial.done) setTutorialState("done");
      this.coach.tutorial(this.tutorial, advanced, t);
      if (this.tutorial.step?.id === "drive" && !this.seat && local.alive && this.mounts) {
        let best = null;
        let bestD = Infinity;
        for (const m of this.mounts.mounts.values()) {
          if (!m.alive || m.def.kind !== "vehicle") continue;
          const d = Math.hypot(m.shown.pos.x - local.state.pos.x, m.shown.pos.z - local.state.pos.z);
          if (d < bestD) [best, bestD] = [m.shown.pos, d];
        }
        if (best) {
          const p = { x: best.x, y: best.y + 2.2, z: best.z };
          const eye = local.eye;
          const w = innerWidth;
          const h = innerHeight;
          let screen2 = this.view.project(p);
          if (!screen2 || screen2.x < 40 || screen2.x > w - 40 || screen2.y < 40 || screen2.y > h - 40) {
            const right = (p.x - eye.x) * Math.cos(this.input.yaw) - (p.z - eye.z) * Math.sin(this.input.yaw);
            screen2 = { x: right >= 0 ? w * 0.78 : w * 0.22, y: h * 0.5 };
          }
          this.hud.setMarker({ ...screen2, dist: Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z) });
        }
      }
    }
    const tips = this.tips;
    if (!tips) return;
    if (tips.enabled && this.phase === "playing") {
      if (died) tips.trigger("death", t);
      if (local.alive && !this.seat) {
        const w = local.weapon;
        const ammo = local.inventory.get(local.held);
        if (w?.magazine && ammo && ammo[0] <= Math.max(1, Math.floor(w.magazine * 0.25)) && ammo[1] > 0 && local.reloadTicks === 0) tips.trigger("reload", t);
        const enter = this.mounts?.enterable(local.state.pos);
        if (enter && enter.mount.def.kind === "vehicle") tips.trigger("vehicle", t);
        if (local.health < PLAYER.maxHealth * 0.7) tips.trigger("dodge", t);
        this.coachPickups ??= (this.map?.entities ?? []).filter((e) => e.kind === "pickup").map((e) => ({ x: e.position[0], z: e.position[2] }));
        const fx = Math.sin(this.input.yaw);
        const fz = Math.cos(this.input.yaw);
        for (const p of this.coachPickups) {
          const dx = p.x - local.state.pos.x;
          const dz = p.z - local.state.pos.z;
          const d = Math.hypot(dx, dz);
          if (d > 1 && d < 8 && (dx * fx + dz * fz) / d > 0.7) {
            tips.trigger("pickup", t);
            break;
          }
        }
      }
    }
    this.coach.setTip(tips.update(t));
  }
  frame() {
    if (this.closed) return;
    const t0 = performance.now();
    this.drawFrame(t0);
    if (this.toll.frame(t0, performance.now(), currentFrameCap(), document.hidden) && !testMode()) this.hud.showMessage(TAB_SLOWING_TEXT, 10);
  }
  drawFrame(t0) {
    if (!$("pause").hidden) {
      this.pauseMenu.pollPad();
      this.drawPause();
    }
    this.pollFightPad();
    const now = performance.now();
    if (perfProbe.on) {
      perfProbe.beginFrame(t0);
      perfProbe.add(SYS.hud, t0);
    }
    this.opts.transport.flush?.();
    this.reconcileLocal();
    const dt = Math.min(0.25, (now - this.last) / 1e3);
    this.frameEwma += (Math.min(0.25, Math.max(0, (now - this.last) / 1e3)) - this.frameEwma) * 0.1;
    this.frameMs = now - this.last;
    governor.frame(now, this.frameMs, frameBudgetMs(currentFrameCap()));
    if (this.eventFx.waiting) {
      const tFx = perfProbe.on ? performance.now() : 0;
      this.eventFx.drain(this.view.cameraPosition(), governor.level, now);
      if (tFx) perfProbe.add(SYS.fx, tFx);
    }
    this.last = now;
    const local = this.local;
    const building = !!local && !!this.forts?.holding(local.held, local.weapon?.id);
    if (local && building) {
      const pick = this.input.takeSlotRequest();
      if (pick) this.forts.pick(pick - 1);
      const steps = this.input.takeWheel();
      if (steps) this.forts.cycle(steps);
    }
    if (local) {
      if (local.held && local.held !== this.notedHeld && local.inventory.has(local.held)) this.categoryPicks.note(this.notedHeld = local.held);
      const key = this.input.takeSlotRequest();
      if (key) {
        const next = categoryKeyPick(key, local.ownedCodes(), this.switchingFrom(local), this.categoryPicks);
        if (next) this.requestWeapon(next);
      }
      if (this.input.takeFireModeSwitch() && local.alive && !this.seat) {
        const mode = local.cycleFireMode();
        if (mode) this.sfx.fireModeClick();
      }
      this.updateWheel(local, building);
      this.updateOrderWheel(local);
      this.updateChatWheel(local);
      this.updatePingWheel(local);
      this.touch?.update(this.touch ? this.touchContext(local) : void 0);
      const wheel = this.input.takeWheel();
      if (wheel && this.scopedNow && local.weapon?.view.zoomFov) this.zoomLevel = stepZoom(this.zoomLevel, wheel, zoomSteps(local.weapon));
      else if (wheel) {
        const owned = categoryOrder(local.ownedCodes());
        const i = owned.indexOf(this.switchingFrom(local));
        const next = owned[((i + wheel) % owned.length + owned.length) % owned.length];
        if (next) this.requestWeapon(next);
      }
      if (this.spectator) local.alive = false;
      const out = this.spectator || !local.alive && this.phase === "playing";
      if (!out && this.outOfPlay) {
        this.specCam.reset();
        this.hud.setKillCam(null);
        this.hideRecap();
        this.hud.setSpectating(null);
      }
      this.outOfPlay = out;
      this.input.spectating = out;
      this.input.spectatingFree = out && this.specCam.free;
      this.hud.setWatching(out);
      this.touch?.setWatching(out ? { join: this.spectator } : null);
      const picks = out ? this.input.takeSpectate() : { step: 0, toggle: false, used: false };
      let watched = picks.used || picks.step !== 0 || picks.toggle;
      this.input.frame(dt);
      if (this.input.mouse.aimAssist && local.alive && !this.seat) this.aimAssist(local.eye, dt, now);
      this.acc += dt;
      let moving = false;
      const viewTick = Math.round(this.interp.renderTick(now));
      while (this.acc >= TICK_DT) {
        this.acc -= TICK_DT;
        const sample = this.input.sample();
        if (this.phase === "waiting" || this.phase === "countdown" || this.phase === "intermission") {
          sample.forward = 0;
          sample.right = 0;
          sample.buttons = 0;
        }
        if (building && sample.buttons & BUTTON_RELOAD) {
          this.forts.rotate();
          sample.buttons &= ~BUTTON_RELOAD;
        }
        if (out) {
          const up = this.input.spectateVertical();
          if (this.specCam.moveFree(TICK_DT, sample.forward, sample.right, up, this.input.yaw, this.input.pitch, this.input.freeFast, this.freeBounds)) watched = true;
          if (sample.forward || sample.right || sample.buttons || up) watched = true;
          sample.forward = 0;
          sample.right = 0;
          sample.buttons = 0;
        }
        if (this.seat && local.alive) {
          const ride2 = this.mounts?.mounts.get(this.seat[0]);
          if (ride2 && this.vehicleCam.steersByLook(ride2.def, this.seat[1])) sample.buttons |= BUTTON_STEER_LOOK;
        }
        if (this.thirdPerson && !this.seat && local.alive) sample.buttons |= BUTTON_THIRD_PERSON;
        if (local.alive && autoReloadOn()) sample.buttons |= BUTTON_AUTO_RELOAD;
        if (local.alive && !this.seat) sample.buttons = this.triggerLatch.apply(sample.buttons, local.raiseTicks > 0, !!local.state.sprint, local.weapon?.fireIntervalTicks ?? 0, local.paired);
        else this.triggerLatch.reset();
        moving ||= sample.forward !== 0 || sample.right !== 0;
        this.coachMoving ||= sample.forward !== 0 || sample.right !== 0;
        const before = { ...local.state.pos };
        const meleeNow = (sample.buttons & BUTTON_MELEE) !== 0;
        if (meleeNow && !this.meleeHeld && local.alive && !this.seat) this.localStrike(local.weapon, sample.forward, now);
        this.meleeHeld = meleeNow;
        const { input: cmd, shot: shot1, shot2, absorbed } = local.tick(sample, this.input.yaw, this.input.pitch, this.weaponAsk.want, viewTick);
        this.weaponAsk.sent(cmd.seq);
        if (local.portalTurn) {
          this.input.yaw += local.portalTurn;
          local.portalTurn = 0;
        }
        if (absorbed) {
          this.input.pitch += absorbed[0];
          this.input.yaw += absorbed[1];
        }
        if (this.forts) cmd.build = this.forts.code;
        if (out) {
          if (watched || cmd.yaw !== this.sentLook.yaw || cmd.pitch !== this.sentLook.pitch) cmd.sp = 1;
          watched = false;
        }
        this.sentLook = { yaw: cmd.yaw, pitch: cmd.pitch };
        this.outbox.push(cmd);
        this.sfx.localStep(local, before, local.speedTicks > 0 ? SPEED_BOOST : 1, !!this.seat);
        const ammo = local.inventory.get(local.held);
        if (local.alive && sample.buttons & BUTTON_FIRE && ammo && ammo[0] === 0 && ammo[1] === 0 && local.weapon?.magazine) this.sfx.dryFire(now);
        for (const shot of shot2 ? [shot1, shot2] : [shot1]) {
          if (!shot) continue;
          this.coachShots++;
          if (this.input.zooming) this.coachAimed++;
          const hand = shotGun(shot);
          this.sfx.localShot(shot.def, shot.alt, shotDelay(this.acc, this.frameEwma), gunPan(local.paired || !!shot.off, hand));
          if (!shot.alt && shot.def.kind === "hitscan" && shot.def.pellets === 1 && shot.ends[0]) {
            const e = local.eye;
            const d = { x: shot.ends[0].x - e.x, y: shot.ends[0].y - e.y, z: shot.ends[0].z - e.z };
            const len = Math.hypot(d.x, d.y, d.z);
            if (len > 0.01) this.spray.shot(shot.def.id, { x: d.x / len, y: d.y / len, z: d.z / len }, cmd.seq * 1e3 / TICK_RATE);
          }
          this.view.kick(shot.def, shot.alt, this.slot, { off: !!shot.off, tick: cmd.seq, paired: local.paired || !!shot.off, together: !!shot1 && !!shot2 });
          const muzzle = this.view.localMuzzle(!!shot.off);
          const strength = Math.min(2.5, Math.max(0.6, ((shot.alt ? shot.def.alt?.damage : void 0) ?? shot.def.damage) / 25));
          const rounds = shot.seq !== void 0 ? this.ownRounds.fired(shot.seq, shot.alt ? SHOT_TRIGGER.alt : shot.off ? SHOT_TRIGGER.off : SHOT_TRIGGER.primary, shot.ends, now) : [];
          shot.ends.forEach((end2, i) => this.view.shotVisual({ eye: local.eye, muzzle, to: end2, color: shot.def.view.tracer, victim: null, zone: 0, strength, def: shot.def, local: true, slot: this.slot, ...rounds[i] ? { round: rounds[i] } : {}, ...shot.off ? { off: true } : {}, ...shot.speed ? { speed: shot.speed, time: shot.times?.[i] ?? 0, tracer: shot.tracer !== false } : {} }));
          const visual = shot.alt ? shot.def.alt?.kick?.visual ?? 0 : shot.def.kind === "melee" ? 0 : gunplayOf(shot.def).kick?.visual ?? 0;
          const jolt = shotShake(visual);
          if (jolt > 0) this.view.shake(jolt);
          if (shot.def.kind !== "melee" || shot.alt) rumble(fireRumble(visual || 0.4, shot.def.fireIntervalTicks <= 8), this.input.padActive);
        }
      }
      if (netProbe.on) for (const i of this.outbox) netProbe.inputAt.set(i.seq, now);
      this.opts.transport.sendInputs(this.outbox.splice(0));
      this.sfx.localWeapon(local);
      if (!out) this.opts.audio.setListener(local.eye, this.input.yaw, this.input.pitch);
      this.mounts?.smooth(dt);
      this.drawPredictedVehicle(dt);
      if (this.mounts) this.view.updateMounts(this.mounts.mounts.values(), this.mannedTurret());
      const ride = local.alive && this.seat ? this.mounts?.mounts.get(this.seat[0]) : void 0;
      const seatDef = ride?.def.seats[this.seat?.[1] ?? 0];
      const gunSeat = ride && this.seat ? firingSeat(ride.def, this.seat[1], (i) => (ride.seats[i] ?? -1) >= 0 && ride.seats[i] !== this.slot) : null;
      const gunWeapon = gunSeat === null ? void 0 : ride.def.seats[gunSeat]?.weapon;
      const seatGun = gunWeapon ? CORE_WEAPONS[gunWeapon] : void 0;
      const handsBusy = !!seatDef && (seatDef.role === "driver" || !!seatDef.weapon || !!ride?.def.airplane);
      local.seatGun = seatGun ?? null;
      local.unarmed = seatDef?.role === "driver" && !seatGun || !!ride?.def.airplane;
      const weapon = local.alive && !handsBusy ? local.weapon : void 0;
      const ready = local.raiseTicks === 0 && local.reloadTicks === 0;
      const zoomed = !!weapon?.view.zoomFov && this.input.zooming && ready;
      const ads = !!weapon && !weapon.view.zoomFov && weapon.kind !== "melee" && this.input.zooming && ready;
      if (!zoomed) this.zoomLevel = 0;
      const wantFov = zoomed ? weapon.view.zoomFov * (zoomSteps(weapon)[this.zoomLevel] ?? 1) : ads ? DEFAULT_FOV * ADS_FOV : DEFAULT_FOV;
      this.fov = zoomed ? wantFov : this.fov + (wantFov - this.fov) * Math.min(1, dt * 14);
      this.adsAmount += ((ads ? 1 : 0) - this.adsAmount) * Math.min(1, dt * 14);
      const optic = ads && !this.thirdPerson ? eyepieceOf(weapon, opticFor(weapon)) : void 0;
      this.opticBlend = optic && this.adsAmount > 0.9 ? Math.min(1, this.opticBlend + dt / OPTIC_IN) : Math.max(0, this.opticBlend - dt / OPTIC_OUT);
      if (!optic && this.opticBlend > 0 && weapon !== this.opticWeapon) this.opticBlend = 0;
      if (optic) this.opticWeapon = weapon;
      const opticSpec = this.opticWeapon ? eyepieceOf(this.opticWeapon, opticFor(this.opticWeapon)) : void 0;
      const frame = opticSpec && this.opticBlend > 0 ? opticFrame(opticSpec, DEFAULT_FOV * ADS_FOV, DEFAULT_FOV, this.opticBlend) : null;
      if (frame) this.fov = frame.worldFov;
      this.view.setOptic(frame ? { squash: frame.squash, blend: this.opticBlend } : null);
      this.hud.setOptic(frame ? { lens: frame.lens, blend: this.opticBlend, reticle: opticFor(this.opticWeapon)?.kind.reticle ?? opticSpec.reticle ?? "duplex", marks: holdoverFor(this.opticWeapon, local.rules, Math.tan(frame.worldFov / 2) * frame.lens, 3.6) } : null);
      this.scopedNow = zoomed || this.opticBlend > 0.5;
      const fov = this.fov;
      this.input.sensitivityScale = zoomLookScale(fov, DEFAULT_FOV, DEFAULT_FOV * ADS_FOV, this.input.mouse.zoomSensitivity);
      this.input.padSensitivityScale = zoomLookScale(fov, DEFAULT_FOV, DEFAULT_FOV * ADS_FOV, this.input.mouse.padZoom);
      this.view.firstPersonEye = false;
      if (ride && seatDef) {
        const seatIndex = this.seat[1];
        const feet = mountToWorld(ride.shown.pos, ride.shown.yaw, seatDef.offset);
        const body = ride.body.handle;
        const cast = (from, dir, len) => {
          let start = 0;
          for (let i = 0; i < 4; i++) {
            const o = { x: from.x + dir.x * start, y: from.y + dir.y * start, z: from.z + dir.z * start };
            const hit = local.physics.raycastHit(o, dir, len - start);
            if (!hit) return null;
            if (hit.handle !== body) return start + hit.dist;
            const exit = rayBoxExit(o, dir, { x: ride.pos.x, y: ride.pos.y + ride.def.half[1], z: ride.pos.z }, ride.def.half, ride.yaw);
            start += Math.max(hit.dist, exit ?? 0) + 0.05;
            if (start >= len) return null;
          }
          return null;
        };
        const pose = this.vehicleCam.update(
          dt,
          {
            def: ride.def,
            index: ride.index,
            seat: seatIndex,
            pos: ride.shown.pos,
            yaw: ride.shown.yaw,
            vel: ride.vel,
            tilt: this.view.mountTilt(ride.index),
            cockpitEye: this.view.mountPoint(ride.index, cockpitEye(ride.def, seatIndex)) ?? mountToWorld(ride.shown.pos, ride.shown.yaw, cockpitEye(ride.def, seatIndex)),
            levelEye: mountToWorld(ride.shown.pos, ride.shown.yaw, cockpitEye(ride.def, seatIndex)),
            // A real seat: a seated head height over the cushion (the sim's crouching eye); otherwise standing, or
            // ducked down where you stand (crouch in a standing place that isn't the wheel: Match's rideCrouch).
            seatEye: seatDef.seated ? mountToWorld(ride.shown.pos, ride.shown.yaw, cockpitEye(ride.def, seatIndex)) : { x: feet.x, y: feet.y + (this.input.crouchOn && seatDef.role !== "driver" && !ride.def.airplane ? STANCES[1].eye : PLAYER.eyeHeight), z: feet.z }
          },
          this.input,
          cast,
          fov
        );
        this.rideView = pose.mode;
        this.view.setCockpit(pose.mode === "cockpit" ? ride.index : null);
        this.view.setCamera(pose.pos, pose.yaw, pose.pitch, pose.fov, pose.roll);
      } else {
        this.vehicleCam.reset();
        this.rideView = null;
        this.view.setCockpit(null);
        const eye = local.eye;
        const offset = eye.y - local.state.pos.y;
        this.eyeOffset = this.eyeOffset === null || !local.alive ? offset : this.eyeOffset + (offset - this.eyeOffset) * Math.min(1, dt * 12);
        const drawn = local.renderPos(this.acc / TICK_DT);
        const v = dt > 0 ? Math.hypot(drawn.x - this.drawnPos.x, drawn.z - this.drawnPos.z) / dt : 0;
        this.drawnSpeed += ((v > 20 ? 0 : v) - this.drawnSpeed) * Math.min(1, dt * 10);
        this.drawnPos = drawn;
        const lean = this.leanView(local, dt);
        const head = { x: drawn.x + Math.cos(this.input.yaw) * lean.side, y: drawn.y + this.eyeOffset, z: drawn.z - Math.sin(this.input.yaw) * lean.side };
        const watching = out ? this.spectatorCamera(now, local, fov, picks) : null;
        if (watching) {
          this.opts.audio.setListener(watching.pos, watching.yaw, watching.pitch);
        } else if (out) {
          this.opts.audio.setListener(local.eye, this.input.yaw, this.input.pitch);
          this.view.setCamera(head, this.input.yaw, this.input.pitch, fov);
        } else if (this.thirdPerson && local.alive) {
          const cam = thirdPersonCamera((o, d, max) => local.physics.raycastWorld(o, d, max), head, this.input.yaw, this.input.pitch);
          this.tpClose = cam.dist < 1.6;
          this.view.setCamera(cam.pos, this.input.yaw, this.input.pitch, fov);
        } else {
          const aimed = local.aimAngles(this.input.yaw, this.input.pitch);
          this.view.setCamera(head, aimed.yaw, aimed.pitch, fov, this.zipLean(local, dt, now) + lean.roll);
          this.view.firstPersonEye = true;
        }
      }
      const aimState = `${local.alive ? local.held : -1}:${this.seat ? 1 : 0}`;
      if (aimState !== this.aimState) {
        this.aimState = aimState;
        this.input.cancelAim();
      }
      this.view.setViewmodel(weapon);
      this.view.refreshOptics();
      if (local.inventory !== this.carriedInventory) {
        this.carriedInventory = local.inventory;
        const carried = [...local.inventory.keys()].sort((a, b) => a - b).join(",");
        if (carried !== this.carried) {
          this.carried = carried;
          this.view.trimViewmodels(new Set([...local.inventory.keys()].map((code) => weaponByCode(code)?.id).filter((id) => !!id)));
        }
      }
      const pairSpec = weapon && local.paired ? akimboOf(weapon) : null;
      const [turn1, turn2] = pairSpec ? local.pairReloading() : [true, false];
      const reloadFrac = weapon && local.reloadTicks > 0 && turn1 ? Math.min(1, local.reloadTicks / 10, ((local.reload?.total ?? weapon.reloadTicks) - local.reloadTicks) / 10) : 0;
      const pairView = weapon && pairSpec ? { raise: akimboRaise(weapon, pairSpec) / TICK_RATE, reload: turn2 ? reloadDipAmount(local.reloadTicks2, local.reload2?.total ?? weapon.reloadTicks) : 0 } : null;
      const thrownAway = !!weapon && inHand(weapon) && local.inventory.get(weaponCode(weapon))?.[0] === 0;
      const shield = local.alive && !this.seat ? sideShield(weapon ?? void 0, this.carriedDefs(local.inventory)) : null;
      this.view.updateViewmodel(dt, { moving, raise: local.state.roll ? 1 : weapon && weapon.raiseTicks ? Math.min(1, local.raiseTicks / weapon.raiseTicks) : 0, reload: reloadFrac, hidden: thrownAway || zoomed || this.thirdPerson && !ride || this.rideView === "chase", ads: this.adsAmount, speed: this.drawnSpeed, pair: pairView, braced: (local.state.stance ?? 0) > 0, shield: shield?.id ?? null, shieldUp: local.alive && !this.seat && local.shieldUp, shieldLeft: this.localShieldLeft });
      const worn = local.alive && !this.seat ? weapon?.offhand ? weapon : shield : null;
      this.hud.setShield(worn?.guard?.health ? worn.displayName : null, this.localShieldLeft ?? 100);
      this.hud.setPlantHint(plantHintFor(weapon, { alive: local.alive, seated: !!this.seat, carried: local.inventory.size }));
      this.hud.setScope(zoomed, zoomed ? holdoverFor(weapon, local.rules, Math.tan(fov / 2) * Math.min(1, innerWidth / Math.max(1, innerHeight))) : [], zoomed && opticFor(weapon)?.kind.reticle || "fine");
      this.hud.setAds(this.thirdPerson ? 0 : this.adsAmount * (1 - this.opticBlend), !!weapon && !opticFor(weapon));
      this.updateScopeSway(dt, this.scopedNow);
      this.updateEyeBox(dt, this.scopedNow && !this.thirdPerson, fov, local.alive ? local.aimAngles(this.input.yaw, this.input.pitch) : null);
      this.hud.setHealth(local.health, local.armor, local.alive);
      this.updateHoldAndWarning(local);
      const lost = this.lastHealth + this.lastArmor - local.health - local.armor;
      if (local.alive && lost > 0) {
        const from = this.hurtFrom && performance.now() - this.hurtFrom.at < 400 ? this.hurtFrom : null;
        const pos = local.state.pos;
        const dir = from && Math.hypot(from.x - pos.x, from.z - pos.z) > 0.5 ? Math.atan2(from.x - pos.x, from.z - pos.z) - this.input.yaw : null;
        this.hud.hurt(dir, lost);
      }
      this.lastHealth = local.health;
      this.lastArmor = local.armor;
      this.hud.setStamina(local.state.stamina ?? 1, !!local.state.winded, local.alive, this.seat ? 0 : local.state.stance ?? 0);
      this.hud.setGunnerReticle(seatGun && this.seat ? this.seat[2] : null);
      if (seatGun && this.seat) this.hud.setMountedGun(seatGun.displayName, this.seat[2], this.seat[3], gunSeat === null ? void 0 : ride?.def.seats[gunSeat]?.ammo?.max);
      else {
        const second = local.paired ? local.offs.get(local.held) : void 0;
        const [busy, busy2] = second ? local.pairReloading() : [local.reloadTicks > 0, false];
        this.hud.setWeapons(local.inventory, local.held, busy, local.alive, handsBusy, second ? { mag: second.mag, reloading: busy2 } : null);
      }
      const pairMode = local.pairMode();
      const modeShown = pairMode ? { label: pairMode === "pair" ? "Pair" : "One gun", mode: "semi", burst: pairMode === "pair" ? { count: 2 } : null } : local.fireMode();
      this.hud.setFireMode(local.alive && !handsBusy && !(seatGun && this.seat) ? modeShown : null, pairMode ? 2 : local.weapon ? fireModeCount(local.weapon) : 1);
      this.hud.setThrowable(local.throwable, local.alive);
      const aiming = this.input.throwAiming && local.alive && local.throwable && !handsBusy ? local.throwable.kind : null;
      if (aiming) {
        const spec = THROWABLE_DEFS[aiming].projectile;
        const path = predictThrow(spec, local.state.pos, this.input.yaw, this.input.pitch, 0.12, (o, d, len) => this.view.raycastLevel(o, d, len));
        this.view.throwArc.show(path, spec.mine?.triggerRadius ?? (spec.splashRadius || spec.zone?.radius || 0));
      } else this.view.throwArc.hide();
      this.view.setThrowHold(aiming && !this.thirdPerson ? aiming : null);
      this.input.pairTrigger = local.alive && !handsBusy && local.paired;
      this.input.altTrigger = this.input.pairTrigger || !!local.weapon?.alt && local.weapon.kind === "melee" || local.alive && !this.seat && !!raisableShield(local.weapon ?? void 0, this.carriedDefs(local.inventory));
      this.input.swapTriggers = !this.input.pairTrigger && !!local.weapon?.alt?.first && !local.seatGun;
      this.input.breathScope = !!local.weapon?.view.zoomFov || !!local.weapon?.view.optic;
      this.hud.setMessageMenu(this.input.msgMenu && this.rules?.emotes !== false, QUICK_MESSAGES);
      this.hud.setClassMenu(this.classesOn && this.input.classMenu, this.classesOn ? { current: this.myClass?.[0] ?? null, next: this.myClass?.[1] ?? null, full: this.classesFull(), fav: this.favClassIndex(), pick: (i) => this.input.chooseClass(i) } : null);
      this.hud.setStatusLines(this.classStatusLines());
      this.hud.setPowerups(local.speedTicks / TICK_RATE, local.damageTicks / TICK_RATE, local.jetFuel === null ? null : local.jetFuel / JET.max, this.uav, this.jam, this.streakLabel(), local.power);
      this.hud.setStatus(this.phase, this.timeLeft, local.alive || this.spectator, this.winner, this.outcome);
      this.rouletteHud?.frame(now);
      this.updateScenarioHud(local, now);
      this.coachFrame(local, now, dt, ride, !!ride && seatDef?.role === "driver" && ride.def.kind === "vehicle");
    }
    if (this.scenario) {
      this.view.scenario.apply(this.scenario.entities);
      if (this.scenario.barrelVersion) this.view.scenario.applyBarrels(this.scenario.barrelPoses(this.interp.renderTick(), this.barrelPoses));
      if (this.scenario.movers.defs.length && this.local) {
        const tick = this.local.predTick - 1 + this.acc / TICK_DT;
        this.view.scenario.applyMovers(this.scenario.movers, tick);
        this.view.applyMoverProps(this.scenario.movers, tick);
      }
      this.view.applyPropStates(this.scenario.entities);
    }
    this.view.updatePickups(this.taken, now, this.pickupItems);
    this.view.updateDrops(this.drops, now);
    const shells = this.interp.sampleProjectiles(now);
    this.view.updateProjectiles(shells, this.slot);
    this.view.updateZones(this.zones, now);
    if (!document.hidden) this.activeSound.update(this.zones, shells, this.view.cameraPosition(), performance.now());
    else this.activeSound.stop();
    this.updateDayCycle(now);
    this.listenerRoom.update(this.roomEar ?? this.view.cameraPosition(), performance.now());
    if (!document.hidden) this.ambience?.update(this.view.weather.current, this.view.weather.stats.shelter, this.listenerRoom.level, performance.now());
    if (this.mounts) {
      const manned = this.seat ? this.mounts.mounts.get(this.seat[0]) : void 0;
      this.hud.setVehicle(manned?.alive ? { name: manned.def.displayName, pct: manned.health, burning: manned.def.kind === "vehicle" && mountDamageState(manned.health / 100, manned.burning) === "burning" } : null);
      const cam = this.view.cameraPosition();
      const bars = [];
      for (const m of this.mounts.mounts.values()) {
        if (!m.alive || m.health >= 100 || m === manned) continue;
        const top = { x: m.shown.pos.x, y: m.shown.pos.y + m.def.half[1] * 2 + 0.6, z: m.shown.pos.z };
        if (Math.hypot(top.x - cam.x, top.y - cam.y, top.z - cam.z) > 50) continue;
        const at = this.view.project(top);
        if (at) bars.push({ id: m.index, x: at.x, y: at.y, pct: m.health });
      }
      this.hud.setVehicleBars(bars);
      if (!document.hidden) this.engineSound.update(this.mounts.mounts.values(), manned?.alive ? manned.index : null, cam, performance.now());
      else this.engineSound.stop();
      if (!document.hidden) this.weatherSound.update(this.view.weather.current, this.view.weather.stats.shelter, performance.now());
      if (!local) this.view.updateMounts(this.mounts.mounts.values(), this.mannedTurret());
    }
    this.hud.setStatusTint(statusColor(this.local?.alive ? this.localStatus : 0));
    this.hud.setFrost(!!this.local?.alive && !!this.local.iced, reduceFlashing());
    this.hud.tickHurt();
    this.hud.tickHeavy();
    const poses = this.interp.sample(now);
    if (this.mounts) this.riderPlacement.place(poses, this.mounts.seatedRiders(), (i, o) => this.view.seatPoint(i, o), dt);
    this.view.scenario.liquids.fx.track(poses, shells);
    this.modeHud?.frame(poses, local?.alive ? local.eye : null, this.input.yaw, now);
    this.forts?.frame(local?.alive ? local.eye : null, this.input.yaw, this.input.pitch, !!local?.alive && building, poses.filter((p) => p.slot !== this.slot), local?.alive ? local.state.pos : null);
    const mine = local?.alive && !this.seat ? poses.find((p) => p.slot === this.slot) : void 0;
    if (mine && local) Object.assign(mine, { x: this.drawnPos.x, y: this.drawnPos.y, z: this.drawnPos.z, yaw: this.input.yaw, pitch: this.input.pitch, stance: local.state.stance ?? 0, grounded: local.state.grounded, weapon: local.held, chute: local.state.chute ?? 0, sprinting: !!local.state.sprint, sliding: !!local.state.slide, dodge: local.state.dodge ? local.state.roll ? 2 : 1 : void 0, dodgeTicks: local.state.dodge, lean: local.state.lean ?? 0, zip: local.state.zip, zipSpeed: Math.abs(local.state.zv ?? 0), pair: local.paired, pairDip: this.ownPairDip(local), shield: local.alive && !this.seat ? sideShield(local.weapon ?? void 0, this.carriedDefs(local.inventory)) ?? void 0 : void 0, shieldUp: local.alive && !this.seat && local.shieldUp });
    const bodyDrawn = ownBodyDrawn({ alive: !!local?.alive, seated: !!this.seat, rideView: this.rideView, thirdPerson: this.thirdPerson, tpClose: this.tpClose });
    const self = bodyDrawn ? mine : void 0;
    const rider = bodyDrawn && this.seat ? poses.find((p) => p.slot === this.slot && p.alive) : void 0;
    if (rider) Object.assign(rider, { yaw: this.input.yaw, pitch: this.input.pitch });
    if (self && local) {
      const aim = thirdPersonAim((o, d, max) => local.physics.raycastWorld(o, d, max), local.eye, this.input.yaw, this.input.pitch);
      self.pitch = aim.pitch;
      self.aimYaw = angleDelta(this.input.yaw, aim.yaw);
      this.tpAim = { yaw: self.aimYaw, pitch: aim.pitch };
    }
    this.view.updateLocalCanopy(local?.alive && !self && !this.seat && local.state.chute ? this.drawnPos : null, this.input.yaw, local?.state.chute ?? 0);
    this.view.updateLocalTrolley(local?.alive && !self && !this.seat && local.state.zip !== void 0 ? this.drawnPos : null, local?.state.zip, local?.scale ?? 1);
    const hostages = this.modeHud?.hostagePoses() ?? [];
    const tAvatars = perfProbe.on ? performance.now() : 0;
    this.view.updateAvatars(
      hostages.length ? [...poses, ...hostages] : poses,
      self || rider ? -1 : this.slot,
      (id) => {
        if (id >= HOSTAGE_SLOT_BASE) return { npc: { color: "#cfc4a8", scale: 1, female: id % 2 === 1 } };
        const npc = this.npcLook(id);
        if (npc?.creature) return npc.size === 1 ? { creature: npc.creature } : { creature: npc.creature, size: npc.size };
        if (npc?.look) return npc.scale === 1 ? { look: npc.look } : { look: npc.look, size: npc.scale };
        if (npc) return { npc: { color: npc.color, scale: npc.scale, female: id % 2 === 1, ...npc.zombie ? { zombie: true } : {} } };
        const role = npcLookRole(this.looks.get(id));
        if (role && NPC_ROLE_SPECS[role].creature && isCreature(role)) return { creature: role, armed: true };
        const size = this.sizeOf(id);
        return size === 1 ? { look: this.looks.get(id) } : { look: this.looks.get(id), size };
      },
      this.phase === "intermission",
      (id) => {
        const mine2 = this.hud.team(this.slot);
        const theirs = id < NPC_ID_BASE ? this.hud.team(id) : void 0;
        if (this.squadHud.isMate(id, this.slot)) return SQUAD_COLOR;
        if (mine2 && theirs && mine2.id === theirs.id) return this.markers.ally === "team" ? mine2.color : this.markers.ally;
        if (mine2 && theirs) return this.markers.enemy;
        if (!mine2 && id < NPC_ID_BASE && this.hud.partyMate(id)) return this.hud.partyColor;
        return null;
      },
      this.mounts?.riders(),
      this.mounts?.sitters()
    );
    if (tAvatars) perfProbe.add(SYS.avatars, tAvatars);
    this.updateGlints(dt, poses);
    if (this.prizes.length) this.touchPrizes();
    this.sfx.remoteSteps(poses, this.riderPlacement.placed);
    this.sfx.tick(performance.now());
    this.captions.update(performance.now());
    if (this.fxWatch) {
      const me = this.local;
      this.fxWatch.update(me ? [...poses.filter((p) => p.slot !== this.slot), { slot: this.slot, x: me.state.pos.x, y: me.state.pos.y, z: me.state.pos.z, alive: me.alive, grounded: me.state.grounded, ...me.state.zip !== void 0 ? { zip: me.state.zip } : {} }] : poses);
    }
    const tHud = perfProbe.on ? performance.now() : 0;
    const progressUp = !!this.progress && this.phase === "intermission" && !this.input.scoreboardShown && performance.now() >= this.progress.at && (this.progress.seen || this.timeLeft <= PROGRESS_SECS);
    if (progressUp) this.progress.seen = true;
    if (progressUp) this.progressScreen.show(this.progress.p);
    else if (this.progressScreen?.open) this.progressScreen.hide();
    this.hud.renderScoreboard(!progressUp && (this.input.scoreboardShown || this.phase === "intermission" || this.stagedAt > 0 && (this.loadingUp || performance.now() < this.boardUntil)), this.scores, this.slot, this.phase === "intermission");
    this.hud.setTeamScore(this.scores, this.slot, this.rules?.scoreLimit ?? 0, this.allied);
    if (local) {
      const mine2 = this.hud.team(this.slot);
      const coop = this.allied;
      const shown = poses.filter((p) => p.slot !== this.slot && p.slot < NPC_ID_BASE && p.alive && (coop || mine2 && this.hud.team(p.slot)?.id === mine2.id));
      const visible = shown.map((p) => p.slot);
      const blips = shown.map((p) => ({ x: p.x, z: p.z, color: coop ? "#2ecc71" : mine2.color, ...coop ? {} : { sym: this.hud.teamIndex(p.slot) } }));
      if (this.squadHud.current) {
        const mates = new Map(poses.map((p) => [p.slot, p]));
        for (let i = blips.length - 1; i >= 0; i--) if (this.squadHud.isMate(visible[i], this.slot)) blips.splice(i, 1);
        blips.push(...this.squadHud.blips(this.slot, (slot) => mates.get(slot) ?? null));
      }
      blips.push(...this.modeHud?.minimapBlips() ?? []);
      for (const p of this.pings) blips.push({ x: p.at.x, z: p.at.z, color: pingStyle(p.kind ?? (p.target !== void 0 ? "enemy" : void 0)).color });
      if (this.uav > 0) {
        for (const p of poses) {
          if (p.slot === this.slot || !p.alive || blips.length > 64) continue;
          const ally = p.slot < NPC_ID_BASE && (coop || mine2 && this.hud.team(p.slot)?.id === mine2.id);
          if (!ally) blips.push({ x: p.x, z: p.z, color: "#ff3b3b", ...p.slot < NPC_ID_BASE && this.hud.teamIndex(p.slot) >= 0 ? { sym: this.hud.teamIndex(p.slot) } : {} });
        }
      }
      this.hud.minimap.update(local.eye.x, local.eye.z, this.input.yaw, this.jam > 0 ? [] : blips);
      if (this.bigMap && !this.bigMap.hidden) this.hud.minimap.drawWhole(this.bigMap, local.eye.x, local.eye.z, this.input.yaw, this.jam > 0 ? [] : blips);
      this.updatePings(local, poses, now);
      this.damageNumbers.update((p) => this.view.project(p), now);
      this.spray.update(local.gun, local.inputSeq * 1e3 / TICK_RATE);
    }
    this.frames++;
    if (now - this.fpsAt >= 1e3) {
      const secs = (now - this.fpsAt) / 1e3;
      this.fps = this.frames / secs;
      this.correctionsPerSec = ((local?.corrections ?? 0) - this.lastCorrections) / secs;
      this.lastCorrections = local?.corrections ?? 0;
      this.kibPerSec = (this.opts.transport.bytesIn - this.bytesInAt) / 1024 / secs;
      this.bytesInAt = this.opts.transport.bytesIn;
      this.frames = 0;
      this.fpsAt = now;
    }
    this.botDebug?.draw();
    this.hud.renderPerf(
      this.showStats,
      {
        ...this.showStats ? this.perf.lines() : {},
        ...this.showStats ? { tab: `outside our script ${this.toll.lastSecondMs.toFixed(1)} ms a frame (late frames)${this.toll.streak >= 5 ? `, over 8 ms for ${this.toll.streak} s: the tab is slowing, a reload helps` : ""}` } : {},
        renderer: this.opts.rendererKind,
        match: this.opts.transport.label,
        ...this.showStats ? {} : { fps: this.fps.toFixed(0), frame: `${this.frameMs.toFixed(1)} ms` },
        ping: `${this.opts.transport.rttMs.toFixed(0)} ms`,
        "down (client)": `${this.kibPerSec.toFixed(1)} KiB/s`,
        corrections: `${this.correctionsPerSec.toFixed(1)}/s (last ${((local?.lastCorrection ?? 0) * 100).toFixed(1)} cm)`,
        "unacked input": local?.pendingCount ?? 0,
        position: local ? `${local.state.pos.x.toFixed(1)}, ${local.state.pos.y.toFixed(1)}, ${local.state.pos.z.toFixed(1)}` : "-"
      },
      this.serverStats,
      this.botStates
    );
    this.perf.visible = this.showStats;
    if (tHud && perfProbe.on) perfProbe.add(SYS.hud, tHud);
    if (!this.map) return;
    if (!perfProbe.on) return this.view.render();
    this.view.countDraws();
    const r0 = performance.now();
    this.view.render();
    const end = performance.now();
    perfProbe.render = end - r0;
    perfProbe.endFrame(end);
    const counts = this.view.perfCounts();
    this.perf.noteFrame(counts);
    this.recorder?.noteFrame(counts);
  }
}
function npcAsPlayer(n) {
  return { s: n[0], p: [n[1], n[2], n[3]], vy: 0, g: 1, yaw: n[4], pitch: n[5], hp: n[6], ar: 0, alive: n[9], w: n[10], pu: 0 };
}
function phoneHost() {
  try {
    return matchMedia("(pointer: coarse)").matches && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  } catch {
    return false;
  }
}
const ORDER_HINTS = { follow: "On you", hold: "Where you stand", go: "Where you aim or ping", attack: "The enemy you aim at or ping", defend: "The mode's objective", regroup: "To you, now", spacing: "Further apart" };
class HostLeftScreen {
  root;
  title;
  text;
  actions;
  board;
  constructor(standings) {
    document.getElementById("host-left")?.remove();
    const root = this.root = document.createElement("div");
    root.id = "host-left";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    const card2 = document.createElement("div");
    card2.className = "panel hl-card";
    this.title = document.createElement("h2");
    this.title.className = "panel-title";
    this.title.id = "hl-title";
    this.text = document.createElement("p");
    this.text.id = "hl-text";
    this.text.setAttribute("role", "status");
    const box = document.createElement("div");
    box.id = "hl-board";
    box.className = "hl-board";
    this.board = new ScoreBoard(box, { maxWidth: 620, sizeSelf: false });
    if (standings) this.board.render(standings);
    box.hidden = !standings;
    this.actions = document.createElement("div");
    this.actions.className = "hl-actions";
    card2.append(this.title, this.text, box, this.actions);
    root.append(card2);
    document.body.append(root);
  }
  /** Something is under way (reconnecting, someone taking over): no buttons yet. */
  wait(title, text) {
    this.title.textContent = title;
    this.text.textContent = text;
    this.root.dataset.state = "wait";
    this.actions.replaceChildren();
  }
  /** It's over: say so, and offer what to do next. */
  ended(title, text, actions) {
    this.title.textContent = title;
    this.text.textContent = text;
    this.root.dataset.state = "ended";
    this.actions.replaceChildren(
      ...actions.map((a) => {
        const b = document.createElement("button");
        b.id = a.id;
        b.textContent = a.label;
        if (a.primary) b.className = "primary";
        b.addEventListener("click", () => a.run(), { once: true });
        return b;
      })
    );
    this.actions.querySelector("button.primary")?.focus({ preventScroll: true });
  }
  get shown() {
    return this.root.isConnected;
  }
  hide() {
    this.root.remove();
  }
}
function matchModelPaths(map, rules, quality = heldQuality(loadGraphicsQuality(), currentCap())) {
  const out = /* @__PURE__ */ new Set();
  const add2 = (id, held) => {
    try {
      const def = getWeapon(id);
      out.add(def.view.model);
      const sharp = held ? heldModel(def, quality) : null;
      if (sharp) out.add(sharp);
    } catch {
    }
  };
  for (const id of rules.startingWeapons) add2(id, true);
  for (const e of map.entities) {
    if (e.kind !== "pickup") continue;
    const fx = getItem(e.item)?.effect;
    if (fx?.kind === "weapon") add2(fx.weapon, false);
  }
  return [...out].filter((p) => !p.startsWith("procedural/"));
}
async function prefetchMatchModels(map, rules) {
  const paths = matchModelPaths(map, rules);
  let n = 0;
  const one = async (p) => {
    try {
      const r = await fetch(versioned(`${MODEL_BASE}${p}`), { priority: "low" });
      if (r.ok) {
        await r.arrayBuffer();
        n++;
      }
    } catch {
    }
  };
  for (let i = 0; i < paths.length; i += 3) await Promise.all(paths.slice(i, i + 3).map(one));
  return n;
}
export {
  GameSession,
  HostLeftScreen,
  LocalTransport,
  NetTransport,
  initPhysics,
  prefetchMatchModels,
  prewarmSimWorker
};
