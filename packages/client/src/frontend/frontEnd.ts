import { dismissFirstLaunchNote, firstLaunchNote, setupLine } from '../firstLaunch.ts';
import { roomLightsOn, saveRoomLights } from '../game/roomLights.ts';
import { thematicLoadout } from '@tiletrigger/shared/characterLoadouts';
import { unlistedMapNotice } from './mapNotice.ts';
import {
  COMBAT_RULE_KEYS,
  type CombatRules,
  BREAKTHROUGH_POOL_MAX,
  breakthroughSectors,
  CHARACTER_BRANCHES,
  CHARACTER_GROUP_LABELS,
  CHARACTER_PROFILES,
  CORE_LOOKS,
  EXPERIMENTAL_SECTION,
  characterSections,
  characterTier,
  lookVariants,
  botCastLabel,
  botSetLabel,
  getWeaponSet,
  matchWeaponSet,
  mapWeaponSet,
  THROWABLE_DEFS,
  weaponSetList,
  WEATHER_PRESETS,
  mapDayCycle,
  isWeatherChoice,
  mapWeather,
  weatherLabel,
  type BotProfile,
  type BotSet,
  NPC_LOOKS,
  PLAYER_NPC_LOOKS,
  NPC_ROLE_SPECS,
  npcLookRole,
  lookBranch,
  lookGroup,
  validLookId,
  playerLookId,
  DEFAULT_LOOK,
  randomFirstLook,
  DEFAULT_RULES,
  MENU_MODES,
  playableModes,
  raceTrack,
  MODE_LABELS,
  isTeamMode,
  LOOK_BIOS,
  AKIMBO_READY,
  BIG_MATCH,
  PARTY_PRESETS,
  applyParty,
  capMessage,
  getVariant,
  isCoopMode,
  isTwoTeamMode,
  matchingPreset,
  normalizeSetup,
  partyMapMove,
  partyMode,
  partyOn,
  partyUnavailable,
  peopleAndBots,
  playerCap,
  presetPatch,
  rulesFromSetup,
  setVariant,
  DEFAULT_FIRETEAM_SIZE,
  fireteamMode,
  setupFamily,
  setupFit,
  mapPlayerCaps,
  capsLine,
  setupLimits,
  setupPlayers,
  setupSummary,
  setupTeams,
  setTeamSize,
  MAX_TEAMS,
  MAX_TEAM_SIZE,
  setupYourTeam,
  sizePresets,
  variantStates,
  withSetupLimits,
  limitsScale,
  scoreStep,
  SCORE_LIMIT_MAX,
  type MatchSetup,
  type TeamAssign,
  getLook,
  mapTeams,
  WEAPON_CATEGORIES,
  partInfo,
  type GameMode,
  type Career,
  vouchedLine,
  emptyVouched,
  type LobbyListing,
  needsNewerGame,
  MAP_FORMAT_VERSION,
  type MapDocument,
  type MatchDefaults,
  type MatchRules,
  mapInspiration,
  REGIONS,
  regionLabel,
  usernameProblem,
  type Region,
  STAT_SPECS,
  classStats,
  lookStats,
  type StatKey,
  CLASS_DEFS,
  CLASS_IDS,
  careerAccuracy,
  careerKd,
  careerWinRate,
  careerXp,
  levelOf,
  favouriteWeapon,
  EMBLEM_COLORS,
  EMBLEM_COLOR_NAMES,
  EMBLEM_IDS,
  EMBLEM_LABELS,
  emblemCode,
  readEmblem,
  earnedTitles,
  TITLES,
  categoryCounts,
  inMapCategory,
  isListedMap,
  inSetupKind,
  isSetupKind,
  type MapCategoryTab,
  type SetupKind,
} from '@tiletrigger/shared';
import { withStripArrows } from './stripArrows.ts';
import { drawCategoryTabs, drawKindTabs, KIND_LABEL } from './mapCategoriesUi.ts';
import { myCareer, myCareerDetail, myEmblem, myFavClass, myLock, myTitle, myUnlockProgress, setEmblem, setFavClass, setTitle, startFresh, syncCareer, unsentNote } from '../careerStats.ts';
import { lockBadge } from './lockBadge.ts';
import { emblemSvg } from '../game/emblemSvg.ts';
import { myOptics, setMyOptic } from '../opticPrefs.ts';
import { weaponName } from '../game/profileCard.ts';
import { loadWeaponTable, weaponTableNow, type WeaponTable } from '../weaponTableLoader.ts';
import { loadMousePrefs, saveMousePrefs } from '../game/mousePrefs.ts';
import { loadShoulderPrefs, saveShoulderPrefs } from '../game/shoulder.ts';
import { AIM_ASSIST_CHOICES, AIM_ASSIST_LABELS, aimAssistChoice } from '../game/aimAssist.ts';
import { isMenuKey, keyFor, keysFor } from '../game/keyBindings.ts';
import { loadRelay, saveRelay } from '../game/relay.ts';
import { loadSteerMode, saveSteerMode, type SteerMode } from '../game/steerMode.ts';
import { currentAccount, signIn, signInAvailable, signOut } from '../account.ts';
import { cachedProfile, checkUsername, loadProfile, myRegion, saveProfile, setRegion } from '../profile.ts';
import { installTooltips } from './tooltip.ts';
import { deviceMaxPlayers, isTouchDevice } from '../touchDevice.ts';
import { FIRST_PERSON_LABELS, FIRST_PERSON_MODES, FRAME_CAPS, GRAPHICS_QUALITIES, RENDER_SCALES, RENDER_SCALE_LABELS, currentFrameCap, loadFirstPersonMode, loadGraphicsQuality, loadRenderScale, saveFirstPersonMode, saveFrameCap, saveGraphicsQuality, saveRenderScale, type FirstPersonMode, type FrameCap, type GraphicsQuality, type RenderScale } from '../game/graphicsSettings.ts';
import { TWO_LAYOUTS, TWO_LAYOUT_LABELS, loadTwoLayout, phoneTouch, saveTwoLayout, type TwoLayout } from '../game/twoLayout.ts';
import { loadPerfOverlay, savePerfOverlay } from '../game/perfPrefs.ts';
import { REDUCE_FLASHING_EVENT, reduceFlashing, reduceFlashingSetting, saveReduceFlashing } from '../game/reduceFlashing.ts';
import { ranksOn, saveRanksOn } from '../game/ranksSetting.ts';
import { MIN_TOUCH_OPACITY, TOUCH_SIZES, TOUCH_SIZE_LABELS, saveTouchLayout, touchLayout, type TouchSize } from '../game/touchLayout.ts';
import { AIM_LABELS, AIM_MODES, CROUCH_LABELS, CROUCH_MODES, SHAKE_LABELS, SHAKE_LEVELS, combatPrefs, saveCombatPrefs, type AimMode, type CrouchMode, type ShakeLevel } from '../game/combatPrefs.ts';
import { vibrationSupported } from '../game/rumble.ts';
import { hitboxOverlayAllowed, loadHitboxOverlay, saveHitboxOverlay } from '../game/hitboxPrefs.ts';
import { fetchGames, hubSetting, saveHub } from '../game/hub.ts';
import { communityMapRow, communityPanel, reportButton } from './communityUi.ts';
import type { AudioSystem } from '../audio/audio.ts';
import { mapThumbs, pictureSource, thumbPair, type MapThumbs } from './mapThumbs.ts';
import { mapFilter } from './design/mapFilter.ts';
import { matchSetup, type MatchSetupView } from './design/matchSetup.ts';
import { DESIGN_KIT, lightTile, loadDesignFonts, mapTile, playerButton, type PlayerOptions } from './design/parts.ts';
import type { ModeBrowser } from './design/modeBrowser.ts';
import { panelStep, shownOf } from './design/padRows.ts';
import { Stage, stageWay } from './design/stage.ts';
import { sixTeamSizes, whereverYouLand, type CouchSideRow } from './design/setupTabs.ts';
import { startGate } from './design/startGate.ts';
import type { MapMeta } from '../mapIndex.ts';
import { couchLineup, couchSeats, couchSide, couchTeams, seatName, seatsAfterMenuMove, setCouchLineup, setCouchSeats, setCouchSide } from '../couchSeats.ts';
import { couchPage, type CouchPage } from './couchScreen.ts';
import { seatPad, splitScreenOffered, standardPads } from '../seatPad.ts';
import { GLYPHS, botTypePicker, choice, field, fitChip, fitList, fold as foldEl, glyph, inert, infoTip, limitsText, numbered, numberedRow, optionSwitch, powerupSwitches, ruleSwitch, settingRow, sizeChips, stepper, weatherSelect, dayCycleSelect, setEvenTeams, teamCount, teamEditor, teamPieces, weaponSetSelect, TODAYS_KIT, type ChoiceOption, type SetupKit, type TeamEditorOptions } from './setupControls.ts';
import { deleteSetup, lastSetup, listSetups, saveSetupAs, setLastSetup } from './savedSetups.ts';
import type { MenuScene } from './menuScene.ts';
import type { ArmoryPage } from './armory.ts';
import { weaponIcon } from './weaponIcons.ts';
import { autoReloadOn, damageNumbersOn, noticedCueOn, saveAutoReload, saveDamageNumbers, saveNoticedCue, saveSprayReadout, sprayReadoutOn } from '../game/combatReadoutPrefs.ts';
import { ALLY_MARKER_COLOURS, CROSSHAIR_COLOURS, CROSSHAIR_STYLES, HITMARKER_STYLES, markerSetting, saveMarkers, crosshairSetting, hitmarkerSetting, saveCrosshair, saveHitmarker, type HitmarkerStyle } from '../game/crosshair.ts';
import type { PortraitRenderer } from './portraits.ts';
import { SHIPPED_PORTRAITS } from './portraitIndex.ts';
import { bindFullscreenButton, browserTookEscape, fullscreenSupported, isFullscreen, releasePointer, toggleFullscreen } from '../fullscreen.ts';
import { PAD, glyphs, hintMode, lastPadIndex, menuPadOk, menuPadOwner, onPadPress, onPadScroll } from '../inputMode.ts';
import { nextInDirection, type Dir } from './padNav.ts';
import { BOT_SET_PRESETS, PLAYLISTS } from '../playlists.ts';
import { joinParty, lastJoin, parseInvite } from '../game/party.ts';
import { MODE_SHORT, lineIcon, modeIcon } from './modeIcons.ts';
import { QUICK_MODES, againSetup, countedPlay, followedSkill, loadQuickPrefs, matchSize, pickQuickMap, playedQuick, mapDefaultSetup, quickSetup, quickSize, quickSkill, quickSkillNote, saveQuickPrefs, sizeLine, steadyNext, type QuickMode, type QuickSize } from './quickPlay.ts';
import type { StoryScreenOptions } from './storyScreen.ts';
import { characterUnlocked, startingCharacters, unlockHint, unlockState, vacantCollectionPlaces, type UnlockKind } from '@tiletrigger/shared';
import { storyStageSetup } from '../campaign/storyMatch.ts';
import { CAMPAIGN, hostLockReason, myStoryProgress, resetStory, syncStoryProgress } from '../campaign/storyProgress.ts';
import { setTutorialState, tutorialState } from '../game/tutorial.ts';
import { loadTipState, resetTips, setTipsOn } from '../game/tips.ts';
import { loadKeyCard, setKeyCardMode, type KeyCardMode } from '../game/keyCard.ts';
import { testMode } from '../testMode.ts';
import { menuStatusKind } from '../loadingScreen.ts';
import './online.css';

/** The "Inspired by …" line for a homage map (nothing for our own designs). */
function inspired(key: string): HTMLElement[] {
  const from = mapInspiration(key);
  return from ? [el('em', { class: 'inspired', textContent: `Inspired by ${from}` })] : [];
}

/** A built-in map the Arcade offers. */
/** A map card's picture (on top) and plan (beside the name): built-in maps have an automatic picture, your own MapMaker maps don't. */
function cardThumbs(m: ArcadeMap): MapThumbs {
  const t = mapThumbs(m, isBuiltInEntry(m), { card: true });
  t.pic.classList.add('card-pic');
  t.plan.classList.add('card-plan');
  return t;
}

/**
 * A map card: the picture on top, then the name and the top-down plan. Every
 * card is the same size (the name and nothing else), so the grid stays
 * even; the map's blurb, modes and details live in the panel beside the list.
 * `note` is a short tag over the picture ("Playing now").
 */
function mapCard(m: ArcadeMap, on: boolean, note?: string, fav?: { on: boolean; toggle: () => boolean }): { card: HTMLButtonElement; draw: () => void } {
  const pic = cardThumbs(m);
  // One row of short mode tags; more than fit become "+N" (the card never grows).
  const shown = m.modes.slice(0, 3);
  const tags = el('span', { class: 'card-modes' }, ...shown.map((x) => el('i', { textContent: MODE_SHORT[x] })), ...(m.modes.length > shown.length ? [el('i', { class: 'more', textContent: `+${m.modes.length - shown.length}`, title: m.modes.slice(3).map((x) => MODE_LABEL[x]).join(', ') })] : []));
  const card = el('button', { class: `map-card${on ? ' on' : ''}`, title: m.metadata.name }, pic.pic, el('div', { class: 'meta' }, el('span', { class: 'meta-text' }, el('b', { textContent: m.metadata.name }), tags), pic.plan));
  if (note) card.append(el('span', { class: `card-note${note === 'Community map' ? ' community' : ''}`, textContent: note }));
  if (fav) {
    // A span, not a button: buttons can't hold buttons.
    const star = el('span', { class: `card-fav${fav.on ? ' on' : ''}`, role: 'button', tabIndex: 0, title: 'Favourite', textContent: fav.on ? '★' : '☆' });
    star.setAttribute('aria-pressed', String(fav.on));
    const flip = (e: Event) => {
      e.stopPropagation();
      e.preventDefault();
      const now = fav.toggle();
      star.classList.toggle('on', now);
      star.textContent = now ? '★' : '☆';
      star.setAttribute('aria-pressed', String(now));
    };
    star.addEventListener('click', flip);
    star.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && flip(e));
    card.append(star);
  }
  card.dataset.map = m.key;
  return { card, draw: pic.draw };
}

/** Maps the Featured sort puts first and badges (the home screen shows the first). */
const FEATURED_MAPS: readonly string[] = ['sandgate', 'canyon', 'st_johns'];

/** How the map list is shown (kept in this browser). */
interface MapBrowsePrefs {
  sort: 'featured' | 'name' | 'size' | 'favs';
  view: 'grid' | 'list';
  favs: string[];
  /** The Filter maps window's ticks: only maps that play one of these modes are listed (none ticked: every map). */
  modes: GameMode[];
  /** The maps played last, newest first (the Recent tab). */
  recent: string[];
  /** The map list's tab: Story, Arenas, Arcade, Battlegrounds or Custom (shared map/setupKinds.ts). */
  kind: SetupKind;
}
/** The map list's tabs (Match Setup redesign, part 1; the owner's mock-up of 2026-11-11). */
type MapTab = 'all' | 'mine' | 'featured' | 'recent' | 'favs' | 'picks';
/** The chips beside Collection (P2): one at a time, a second press back to every map; Community when the hub has picks. */
const MAP_TABS: readonly (readonly [Exclude<MapTab, 'all' | 'featured'>, string, string])[] = [
  ['mine', 'Mine', 'Your own maps, made in MapMaker'],
  ['favs', 'Favourites', 'The maps you starred'],
  ['recent', 'Recent', 'The maps you played last, newest first'],
  ['picks', 'Community', 'Community Picks: players’ maps that earned it by being played'],
];

/** The group main.ts gives the player's own maps. */
const OWN_GROUP = 'Your';
const RECENT_MAPS = 12;
/** '1' while Custom match's bot skill follows a new player's first matches (FrontEnd.followSkill). */
const SKILL_FOLLOWS_KEY = 'tiletrigger.botSkillFollows';
/** How long (ms) the pointer or the focus rests on a Character Select tile before its files are fetched. */
const PREFETCH_DWELL_MS = 120;
const BROWSE_KEY = 'tiletrigger.mapBrowse';
function loadBrowsePrefs(): MapBrowsePrefs {
  // Custom (every map) until a tab is picked: the list as it was before the tabs (an owner question).
  const d: MapBrowsePrefs = { sort: 'featured', view: 'grid', favs: [], modes: [], recent: [], kind: 'custom' };
  try {
    const p = JSON.parse(localStorage.getItem(BROWSE_KEY) ?? '{}') as Partial<MapBrowsePrefs>;
    return {
      sort: (['featured', 'name', 'size', 'favs'] as const).find((s) => s === p.sort) ?? d.sort,
      view: p.view === 'list' ? 'list' : 'grid',
      favs: Array.isArray(p.favs) ? p.favs.filter((x): x is string => typeof x === 'string').slice(0, 200) : [],
      modes: Array.isArray(p.modes) ? MENU_MODES.filter((g) => (p.modes as unknown[]).includes(g)) : [],
      recent: Array.isArray(p.recent) ? p.recent.filter((x): x is string => typeof x === 'string').slice(0, RECENT_MAPS) : [],
      kind: isSetupKind(p.kind) ? p.kind : d.kind,
    };
  } catch {
    return d;
  }
}
function saveBrowsePrefs(p: MapBrowsePrefs): void {
  try {
    localStorage.setItem(BROWSE_KEY, JSON.stringify(p));
  } catch {
    // This page only.
  }
}

/**
 * Match setup's tabs (the owner's mock-up of 2026-11-11): the numbered essentials, then what used to be the
 * sections under them (Bots, Advanced rules) and the saved setups with the party presets.
 */
export type SetupTab = 'match' | 'bots' | 'rules' | 'presets';
/** A setup's named rows and controls (FrontEnd.setupParts) and its foot (footParts), for a layout to put on the page. */
export type SetupParts = ReturnType<FrontEnd['setupParts']>;
/** A setting of the setup: what it is called, what it does, its control. */
export interface SetupRow {
  label: string;
  tip: string;
  control: HTMLElement;
}
export type FootParts = ReturnType<FrontEnd['footParts']>;
/** (Players: who shares this screen, docs/SPLIT_SCREEN.md; chosen before the match, so not in the pause menu's copy.) */
const SETUP_TABS: readonly (readonly [SetupTab, string, string])[] = [['match', 'Match setup', GLYPHS.gamepad], ['bots', 'Bots & AI', GLYPHS.bot], ['rules', 'Rules', GLYPHS.rules], ['presets', 'Presets', GLYPHS.layers]];
/** The pane each opens, by its id. */
const SETUP_PANES: Record<SetupTab, string> = { match: 'setup-match', bots: 'setup-bots', rules: 'setup-advanced', presets: 'setup-presets' };

/** The Match Setup tab's rows that stay one line until opened (one open at a time on small screens). */
const SETUP_ROWS = ['setup-variants-row'] as const;

/**
 * Small screens and phones open one of the setup's rows at a time (the stylesheet's narrow and short layouts start
 * at the same sizes); a desktop opens as many as you like.
 */
/** Split screen offered on this device: a TV or computer, or a phone or tablet with a controller (seatPad.ts splitScreenOffered). */
const splitScreenHere = (): boolean => splitScreenOffered(isTouchDevice(), standardPads().length);
const compactSetup = (): boolean => isTouchDevice() || (typeof matchMedia === 'function' && matchMedia('(max-width: 900px), (max-height: 600px)').matches);

/** Advanced rules' summary names the changes that matter most first ("9 changed · Low gravity · Tactical bots +7"). */
const RULE_RANK: Record<string, number> = { weapons: 0, set: 0, gravity: 1, style: 2, lethality: 3, ballistics: 4, combat: 4, randomchars: 5, classes: 6, ff: 7, fall: 8, stats: 9, sizes: 10 };

/** Draw each card's plan once it scrolls into view in `root` (a long list draws only what is seen). */
function lazyPlans(root: HTMLElement): (card: Element, draw: () => void) => void {
  if (typeof IntersectionObserver === 'undefined') return (_card, draw) => requestAnimationFrame(draw);
  const draws = new Map<Element, () => void>();
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      seen.unobserve(e.target);
      draws.get(e.target)?.();
      draws.delete(e.target);
    }
  }, { root });
  return (card, draw) => {
    draws.set(card, draw);
    seen.observe(card);
  };
}

/** The map list's group for Community Picks (main.ts): shown in their own tab, not under All maps. */
export const PICK_GROUP = 'Community Pick';
/**
 * Our own maps on the experimental tier (the map's `metadata.tier`, set in MapMaker; owner, 2026-11-11): listed under
 * this heading after the core maps, and never Quick Play's, a playlist's, a rotation's or the featured map (those
 * take maps with no group).
 */
export const EXPERIMENTAL_GROUP = 'Experimental';
/** One of our own maps (it has a built-in card picture), core or experimental. */
const isBuiltInEntry = (m: ArcadeMap): boolean => !m.group || m.group === EXPERIMENTAL_GROUP;

export interface ArcadeMap {
  key: string;
  /** What its card shows; the same as `map.metadata` once loaded. */
  metadata: MapMeta;
  /** The whole map, once loaded (built-in maps load on demand: mapIndex.ts). */
  map?: MapDocument;
  /** Load the whole map and keep it as `map`. */
  load(): Promise<MapDocument>;
  blurb: string;
  modes: GameMode[];
  bots: number;
  /** Its match defaults (v78, MapMaker's Map settings → Match defaults) from the index, before the map has loaded. */
  defaults?: MatchDefaults;
  /** The players it recommends for each mode (mapPlayerCaps), from the index, before the map has loaded. */
  recommended?: Partial<Record<GameMode, number>>;
  /** Shown under its own heading after the built-in maps (e.g. "Your"). */
  group?: string;
  /** A Community Pick's content hash (its Report button). */
  contentHash?: string;
}

/** Play → match setup's settings (saved as `cs.arcade`; older saves load too). */
export type ArcadeSetup = MatchSetup;

export interface FrontEndHooks {
  openEditor(): void;
  /** `host`: online from the start (Match setup's Host online, the Host tab's Host online without its restart): listed in the game browser when there's a hub, and a join code. */
  /** `botSet`: the host's own bots (Bots → Edit bots…). `spectate`: join it watching (Match setup → Spectate). */
  /** `story`: a Story stage (sector or convergence id, map key): a win completes it. */
  playLocal(map: MapDocument, rules: MatchRules, bots: number, skill: ArcadeSetup['skill'], host?: boolean, botSet?: BotSet | null, spectate?: boolean, story?: { owner: string; map: string }): void;
  playOnline(server: string, name: string): void;
  /** Play a scenario chain (maps/playlists): its maps in order, each once the one before is won. */
  playPlaylist(id: string, botFill: number, skill: ArcadeSetup['skill'], botSet?: BotSet | null): void;
  /** Join a friend's hosted game by its code. */
  joinCode(code: string, name: string): void;
  /** The tutorial on the Training Range (game/tutorial.ts). */
  playTutorial(): void;
  /** Armory → Test my loadout: the Training Range alone, offline, with your loadout (main.ts playRange). */
  playRange(): void;
  /** Quick Play → Practice range: the Practice range alone, offline, no bots (main.ts playRange); the Armory's Try it: with `weapon` in hand. */
  playPractice(weapon?: string): void;
  /** P5: what MapMaker can do with a map (ours: a copy of your own; yours: itself; else nothing), and opening it there. */
  mapEditKind?(key: string): 'copy' | 'edit' | null;
  editMap?(key: string): void;
  /** The 3D canvas into a place on the page (the character page's stage: design/stage.ts), and back over the window (null). */
  placeCanvas?(host: HTMLElement | null): void;
}

/** The main menu's groups (FrontEnd.navItems). */
type NavGroup = 'play' | 'make' | 'collect';

/** Options' cog, a small line icon (24 × 24, the text colour). Our own drawing. */
const COG = 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z M10.3 3h3.4l.5 2.4 1.7.9 2.3-.9 1.7 2.9-1.8 1.6v2.2l1.8 1.6-1.7 2.9-2.3-.9-1.7.9-.5 2.4h-3.4l-.5-2.4-1.7-.9-2.3.9-1.7-2.9 1.8-1.6v-2.2L3.9 8.3l1.7-2.9 2.3.9 1.7-.9Z';

type ScreenId = 'home' | 'story' | 'play' | 'characters' | 'online' | 'options' | 'profile' | 'armory' | 'couch';
/** Profile's career tabs (player profiles, Phase 3). */
type CareerTab = 'overview' | 'modes' | 'weapons' | 'history';

const MODE_LABEL = MODE_LABELS;
const BASE_RULES = DEFAULT_RULES;
/** The score limit row per mode: its label and stepper (step, min, max). */
const SCORE_ROW: Partial<Record<GameMode, { label: string; step: number; min: number; max: number }>> = {
  'core.tdm': { label: 'Team score', step: 5, min: 5, max: SCORE_LIMIT_MAX },
  'core.roulette': { label: 'Points', step: 5, min: 5, max: SCORE_LIMIT_MAX },
  'core.ctf': { label: 'Captures', step: 1, min: 1, max: 20 },
  'core.forts': { label: 'Captures', step: 1, min: 1, max: 20 },
  'core.koth': { label: 'Hill seconds', step: 10, min: 30, max: 600 },
  'core.elim': { label: 'Rounds to win', step: 1, min: 1, max: 15 },
  'core.bomb': { label: 'Rounds to win', step: 1, min: 1, max: 15 },
  'core.hostage': { label: 'Rounds to win', step: 1, min: 1, max: 15 },
  'core.breakthrough': { label: 'Reinforcements', step: 1, min: 1, max: 40 },
  'core.discs': { label: 'Knock-offs', step: 1, min: 3, max: 50 },
};
/** A short line on each mode, under its name in the mode picker. */
const MODE_LINES: Record<GameMode, string> = {
  'core.deathmatch': 'Everyone for themselves; most kills wins.',
  'core.roulette': 'A new character every life; jackpots and picks.',
  'core.tdm': 'Teams score a point per kill.',
  'core.ctf': 'Bring the enemy flag home to score.',
  'core.forts': 'Build a fort, then Capture the Flag.',
  'core.koth': 'Hold the moving hill to score.',
  'core.elim': 'Rounds, no respawns: last team standing.',
  'core.bomb': 'Plant the bomb or defuse it; rounds.',
  'core.hostage': 'Rescue the hostages or guard them; rounds.',
  'core.breakthrough': 'Attack through the sectors, or hold each line.',
  'core.coop': "Your squad against the map's mission.",
  'core.zombies': 'Hold out against endless zombie waves.',
  'core.horde': 'Hold out against waves of armed soldiers.',
  'core.discs': 'Knock rivals into the void with discs.',
};
/** One line on each mode, for its (i). */
const MODE_TIPS: Partial<Record<GameMode, string>> = {
  'core.deathmatch': 'Everyone for themselves. Most kills wins.',
  'core.roulette': "Free-for-all where everyone plays a new character every life, dealt from their own shuffled deck, with that character's stats and signature weapon. Jackpot rolls, a Giant Slayer bonus for a small character downing a large one, and a pick of three after 3 kills in one life. Its chips add rerolls, swap on kill, a variety bonus, Lunar or teams.",
  'core.tdm': 'Teams score a point per kill. First team to the score wins.',
  'core.ctf': "Grab the enemy flag from their base and bring it to yours while your own flag is home.",
  'core.forts': 'Fort Wars: a build phase with a force field between the teams (spend build points on walls, ramps and crates round your flag; LMB place, RMB pick up, R turn), then Capture the Flag over the forts. Explosives smash pieces.',
  'core.koth': 'Stand on the hill to score seconds for your team; the hill moves now and then.',
  'core.elim': 'Rounds with no respawns: wipe out the other teams to win the round.',
  'core.bomb': 'Attackers plant the bomb at site A or B (stand still, E); defenders stop them or defuse it. No respawns in a round.',
  'core.hostage': 'Rescuers lead hostages (E beside one) to the exit zone; guards hold them. No respawns in a round.',
  'core.breakthrough': "Asymmetric: the attackers push through the map's sectors in order (capture its zones, plant charges on its targets), with a limited pool of reinforcements and a clock that grows with every sector taken; the defenders respawn without end and hold each line in turn, falling back as it breaks.",
  'core.coop': 'Work through the mission with bot squadmates against the map\'s enemies.',
  'core.zombies': 'Hold out with your bot squad against endless waves of zombies. Each wave is bigger; the fallen come back when it is beaten.',
  'core.horde': 'You and your bot squad against waves of armed soldiers: troopers first, then gunners, snipers and heavies. Each wave is bigger and tougher; between waves everyone is back on their feet, healed and resupplied. It ends when nobody is left standing: the wave you reached and your kills.',
  'core.discs': 'Ricochet-style: everyone starts with three bouncing discs and picks them up again where they land, like ammo (any disc will do). A hit knocks you about without hurting; knock someone into the void to score. Power discs (fast, triple, splitting, freeze) lie about the arena.',
};

const FAMILY_LABEL = { ranger: 'Ranger', peasant: 'Peasant', athlete: 'Sportswear' } as const;

/**
 * A look's character stats as bars (Character Select, while the setup plays with Character stats): each stat across
 * its whole range (STAT_SPECS), the standard body's mark on it, above standard green and below amber.
 */
function statBars(look: string, sizes: boolean): HTMLElement {
  const st = lookStats(look, { sizes, stats: true });
  const std = classStats('standard');
  const fmt = (k: StatKey, v: number) => (k === 'health' ? String(Math.round(v)) : k === 'armor' ? `${Math.round(v * 100)}%` : `×${v.toFixed(2)}`);
  return el(
    'div',
    { class: 'char-stats', id: 'char-stats' },
    el('h4', { textContent: 'Stats' }),
    ...STAT_SPECS.map((sp) => {
      const v = st[sp.key];
      const at = (x: number) => `${Math.round(Math.max(0, Math.min(1, (x - sp.min) / (sp.max - sp.min))) * 100)}%`;
      const diff = v > std[sp.key] + 1e-9 ? 'up' : v < std[sp.key] - 1e-9 ? 'down' : 'same';
      const bar = el('span', { class: 'stat-bar' }, el('i', { class: `stat-fill ${diff}` }), el('b', { class: 'stat-mark' }));
      (bar.firstChild as HTMLElement).style.width = at(v);
      (bar.lastChild as HTMLElement).style.left = at(std[sp.key]);
      const row = el('div', { class: 'stat-row', title: sp.help }, el('span', { class: 'stat-label', textContent: sp.label }), bar, el('span', { class: 'stat-val', textContent: fmt(sp.key, v) }));
      row.dataset.stat = sp.key;
      return row;
    }),
  );
}

/** Character Select's favourites (kept in this browser). */
const CHAR_FAVS_KEY = 'tiletrigger.charFavs';
function loadCharFavs(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(CHAR_FAVS_KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 300) : [];
  } catch {
    return [];
  }
}
/** Keep or drop a favourite; whether it's kept now. */
function toggleCharFav(id: string): boolean {
  const favs = loadCharFavs();
  const now = !favs.includes(id);
  storage(CHAR_FAVS_KEY, JSON.stringify(now ? [...favs, id] : favs.filter((x) => x !== id)));
  return now;
}

function storage(key: string, value?: string): string | null {
  try {
    if (value !== undefined) localStorage.setItem(key, value);
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * Options → Controls' key list (controlsPage.ts) is its own chunk, out of the menu's first JS: fetched shortly after
 * the menu opens (warmControls), so it's there by the time anyone opens Controls; until then a placeholder stands in.
 */
let controlsMod: typeof import('./controlsPage.ts') | null = null;
const warmControls = () => import('./controlsPage.ts').then((m) => (controlsMod = m));
/**
 * Story's Operations Database (storyScreen.ts) is its own chunk too, out of the menu's first JS (made room for the
 * main menu's groups, 2026-12-03): fetched with the Controls list shortly after the menu opens; until then Story
 * shows its head and fills in place.
 */
let storyMod: typeof import('./storyScreen.ts') | null = null;
const warmStory = () => import('./storyScreen.ts').then((m) => (storyMod = m));
function storyPage(o: StoryScreenOptions): HTMLElement {
  if (storyMod) return storyMod.storyScreen(o);
  const page = el('div', { class: 'screen story' }, o.head, el('p', { class: 'hint', textContent: 'Loading…' }));
  void warmStory().then((m) => page.isConnected && page.replaceWith(m.storyScreen(o)), () => page.isConnected && page.lastElementChild?.replaceWith(el('p', { class: 'hint', textContent: 'This screen did not load: check your connection and try again.' })));
  return page;
}
function controlsList(): HTMLElement {
  if (controlsMod) return controlsMod.controlsPage();
  // (Filled in place, shown or not: Options builds every tab's rows at once and shows one.)
  const slot = document.createElement('div');
  slot.style.display = 'contents';
  void warmControls().then((m) => slot.replaceChildren(m.controlsPage()), () => undefined);
  return slot;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { class?: string } = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  const { class: cls, ...rest } = props;
  if (cls) e.className = cls;
  Object.assign(e, rest);
  e.append(...children);
  return e;
};
const kbd = (key: string, cls = '') => el('kbd', { class: cls, textContent: key });
/** A key hint that only says what a key does (no click: turning, arrows). */
const hint = (keys: HTMLElement[], label: string) => el('span', {}, ...keys, label);
/** A key hint you can click: it does what the key does. */
const hintButton = (id: string, keys: HTMLElement[], label: string, title: string, act: () => void) => {
  const b = el('button', { type: 'button', class: 'hint-btn', id, title }, ...keys, el('span', { textContent: label }));
  b.addEventListener('click', act);
  return b;
};

/**
 * html.calm follows Reduce flashing (the glow on the map picked and Start match is dimmer: style.css), wherever it is
 * changed (Options, the pause menu). One listener for the page, made at module level (M01b): a listener made inside a
 * screen's builder shares that builder's closure context (V8 keeps one per call for all its closures), so it held the
 * first Custom match screen's map list, and the whole screen with it, for the page's life.
 */
let calmWatched = false;
function syncCalm(): void {
  document.documentElement.classList.toggle('calm', reduceFlashing());
}
function watchCalm(): void {
  syncCalm();
  if (calmWatched) return;
  calmWatched = true;
  window.addEventListener(REDUCE_FLASHING_EVENT, syncCalm);
}

/**
 * The front end (main menu): Home, Arcade setup, Character select, Online and
 * Options screens over the live 3D menu scene, styled after the UI reference
 * board. Keyboard: arrows move, Enter selects, Esc goes back, Q / E switch tabs.
 */
export class FrontEnd {
  private screen: ScreenId = 'home';
  /** The main menu's highlighted item: Play to start with (one tap into a match: playNow). */
  private navIndex = 0;
  private readonly body = el('div', { class: 'screens' });
  private readonly status = el('p', { id: 'menu-status' });
  private readonly footerHints = el('div', { class: 'hintbar' });
  private readonly footer = el('footer', { class: 'menu-footer' });
  private menuSetup!: ArcadeSetup;
  /** The pause menu's Host tab draws Match Setup's tabs for the match being played (pauseSetup): its setup, map and panel. */
  private pause: { root: HTMLElement; setup: ArcadeSetup; entry: ArcadeMap; max: number; live: readonly string[]; onChange: (s: ArcadeSetup) => void } | null = null;
  private get setup(): ArcadeSetup {
    return this.pause?.setup ?? this.menuSetup;
  }
  private set setup(v: ArcadeSetup) {
    if (this.pause) this.pause.setup = v;
    else this.menuSetup = v;
  }
  name: string;
  /** Clan tag shown in front of your name ("[TAG] Name"), up to 5 letters or digits. */
  clan = '';

  /** Signed in with a username (Profile): it is your name, shown as a verified account (no clan tag). */
  verified = false;

  /** Your name as other players see it, with the clan tag (guests). */
  get displayName(): string {
    if (this.verified) return this.name;
    return this.clan ? `[${this.clan}] ${this.name}` : this.name;
  }

  /** Your profile arrived (or you have none): your username becomes your name. */
  private applyProfile(username: string | null): void {
    const was = `${this.verified}|${this.name}`;
    this.verified = !!username;
    if (username) this.name = username;
    // The Profile entry (top right of the main menu) shows the account's state.
    this.body.querySelector('.profile-entry')?.replaceWith(this.profileEntry());
    document.getElementById('screen-player')?.replaceWith(playerButton(this.player()));
    if (`${this.verified}|${this.name}` !== was && !this.root.hidden && ['home', 'online', 'options', 'profile'].includes(this.screen)) this.go(this.screen);
  }
  server: string;
  look: string;
  /** Character Select's section in view (its jump strip lights it; Q / E step on from it). */
  private charSection: string | null = null;
  /** While a jump scrolls the grid, the strip keeps the section asked for (not each one passed on the way). */
  private charJumping = false;
  private charGlide = 0;
  /** Where Character Select was opened from: Back and Choose return there. */
  private charFrom: ScreenId = 'home';
  /** The character shown on Character Select (clicked, not yet chosen): `look` changes only when it's confirmed. */
  private previewed: string | null = null;
  /** Character Select's search (this visit) and Favourites-only filter. */
  private charQuery = '';
  private charFavsOnly = false;
  /** A phone's Character Select: the details sheet is pulled up (style.css; docs/MOBILE_AUDIT.md, proposal 4). */
  private charSheet = false;
  /** The Armory while it's up (armory.ts, its own chunk: it takes its keys and buttons first). */
  private armory: ArmoryPage | null = null;
  /** Character Select's stage, a trial behind `?stage=` (design/stage.ts); null without it. */
  private stage: Stage | null = null;
  private keyHandler = (e: KeyboardEvent) => this.onKey(e);
  /** The footer's fullscreen hint label shown now, and whether the page listener for it is on. */
  private fsLabel: HTMLElement | null = null;
  private fsWatched = false;

  constructor(
    private readonly root: HTMLElement,
    private readonly maps: readonly ArcadeMap[],
    private readonly hooks: FrontEndHooks,
    private readonly scene: MenuScene,
    private readonly portraits: PortraitRenderer,
    private readonly audio: AudioSystem,
    params: URLSearchParams,
  ) {
    this.name = params.get('name') ?? storage('cs.name') ?? `Player${Math.floor(Math.random() * 900 + 100)}`;
    this.clan = storage('cs.clan') ?? '';
    installTooltips();
    this.server = params.get('server') ?? storage('cs.server') ?? `ws://${location.hostname || 'localhost'}:7777`;
    // A new player with no saved pick gets a random pickable character, kept like any pick (browser tests keep the fixed default).
    this.look = validLookId(playerLookId(params.get('look') ?? storage('cs.look') ?? (testMode() || navigator.webdriver ? DEFAULT_LOOK : randomFirstLook(Math.random()))));
    if (!params.get('look') && !storage('cs.look') && !testMode() && !navigator.webdriver) storage('cs.look', this.look);
    // A design from the Character Designer (removed 2026-11-25) plays the default (validLookId): keep that as the pick,
    // and drop the Designer's saved designs and their pictures, which nothing reads now.
    if (!params.get('look') && storage('cs.look')?.startsWith('c1-')) storage('cs.look', this.look);
    try {
      localStorage.removeItem('cs.customLooks');
      localStorage.removeItem('cs.portraits');
    } catch {
      // Storage unavailable: nothing was kept.
    }
    // The setup used last (this version's or an older one's), if its map is still here.
    let raw: unknown = null;
    try {
      raw = JSON.parse(storage('cs.arcade') ?? 'null');
    } catch {
      raw = null;
    }
    const savedMap = maps.find((m) => m.key === (raw as { map?: unknown } | null)?.map);
    const saved = savedMap ? normalizeSetup(raw, savedMap.modes) : null;
    const first = maps.find((m) => m.key === 'sandgate') ?? maps[0]!;
    // Its map retired or now a training map: the default map, and a line saying so as the menu shows.
    if (!saved) this.notice = unlistedMapNotice((raw as { map?: unknown } | null)?.map, first.metadata.name);
    // Score and time follow the match's size until the player sets them (scoreAuto, timeAuto).
    this.setup = saved ?? mapDefaultSetup(first.key, first.modes, first.bots, 'normal', undefined, first.map?.matchDefaults ?? first.defaults, deviceMaxPlayers());
    // The bots' skill of a setup nobody has saved yet (a new player's), or saved while it still followed: easy for the
    // first matches, then normal (followSkill), until the player picks a skill.
    this.skillFollows = raw === null || storage(SKILL_FOLLOWS_KEY) === '1';
    this.followSkill();
    // The bottom bar: the news and the privacy page (main menu only; Profile links it too), then the
    // screen's key hints in groups (hints()). Sign-in and your profile are the Profile entry, top right.
    // The news reads in full (front-end polish 2): one line in the bar, the whole of it on a click or tap (a card above
    // the bar; again, Esc or a click elsewhere closes it).
    const newsText = 'Welcome to the Tile Trigger playtest. New: Story mode, over 200 characters and seven new power-ups.';
    const news = el('button', { type: 'button', class: 'news', id: 'news', title: newsText }, el('b', { textContent: 'News' }), el('span', { class: 'news-text', textContent: newsText }));
    news.setAttribute('aria-expanded', 'false');
    let closeNews: (() => void) | null = null;
    news.addEventListener('click', (e) => {
      e.stopPropagation();
      if (closeNews) return closeNews();
      const card = el('div', { class: 'news-card panel', id: 'news-card', role: 'status' }, el('b', { textContent: 'News' }), el('p', { textContent: newsText }));
      this.footer.append(card);
      news.setAttribute('aria-expanded', 'true');
      const away = (ev: Event) => {
        if (ev instanceof KeyboardEvent ? ev.key !== 'Escape' : ev.target instanceof Node && (card.contains(ev.target) || news.contains(ev.target))) return;
        closeNews?.();
      };
      closeNews = () => {
        card.remove();
        news.setAttribute('aria-expanded', 'false');
        window.removeEventListener('pointerdown', away, true);
        window.removeEventListener('keydown', away, true);
        closeNews = null;
      };
      window.addEventListener('pointerdown', away, true);
      window.addEventListener('keydown', away, true);
    });
    this.footer.append(news, el('a', { class: 'footer-privacy', href: '/privacy/', target: '_blank', rel: 'noopener', textContent: 'Privacy', title: 'How the game uses your data (opens a new tab)' }), this.footerHints);
    this.status.addEventListener('click', () => this.setStatus(''));
    root.replaceChildren(this.body, this.status, this.footer);
    window.addEventListener('keydown', this.keyHandler);
    window.addEventListener('gamepadconnected', () => this.padsChanged());
    window.addEventListener('gamepaddisconnected', () => this.padsChanged());
    onPadPress((b, pad) => this.onPad(b, pad));
    onPadScroll((px, pad) => menuPadOk(pad, this.menuPadOwner()) && this.padScroll(px));
    this.go('home');
    (window as unknown as { __front: FrontEnd }).__front = this;
    void loadProfile().then((p) => {
      this.applyProfile(p?.username ?? null);
      // Signed in: a guest career here moves onto the account once, and matches the hub missed go now (careerStats.ts).
      if (p) void syncCareer().then(() => !this.root.hidden && this.screen === 'profile' && this.go('profile'));
    });
    // Render every character's portrait in the background while the menu is up, so Character Select opens ready.
    setTimeout(() => void this.warmPortraits(), 1500);
    setTimeout(() => void loadDesignFonts().catch(() => undefined).then(warmControls).then(warmStory).catch(() => undefined), 500);
  }

  /** Every built-in look with a portrait (tools/content/capture-portraits.mjs renders these for the site). */
  portraitLooks(): string[] {
    return [...CORE_LOOKS.map((l) => l.id), ...NPC_LOOKS.map((l) => l.id)];
  }

  /** Portraits for all the looks, one at a time, only while the menu is showing (never during a match). */
  private async warmPortraits(): Promise<void> {
    const ids = this.portraitLooks();
    for (const id of ids) {
      while (this.root.hidden) await new Promise((r) => setTimeout(r, 2000));
      await this.portraits.get(id).catch(() => undefined);
    }
  }

  setStatus(text: string): void {
    this.status.textContent = text;
    this.status.classList.toggle('note', menuStatusKind(text) === 'note');
  }

  /** The menu, on its main page; `story`: back from a Story match, on that sector's page with its next mission in focus. */
  show(status = '', story: string | null = null): void {
    this.pause = null;
    this.root.hidden = false;
    this.setStatus(status || this.notice || '');
    this.notice = null;
    this.previewed = null;
    this.scene.setLook(this.look);
    if (story) return this.openStory(story);
    this.go(this.screen === 'characters' || this.screen === 'armory' ? this.screen : 'home');
  }

  /**
   * Maps joined the list after the menu was built (your library opened, the hub's published maps or Community Picks
   * arrived): Match Setup, when it is the screen showing, draws again with them (its chips too: Mine, Community
   * Picks), keeping what had the focus. Any other screen builds from the list when it is opened.
   */
  mapsChanged(): void {
    if (this.root.hidden || this.screen !== 'play') return;
    // (A window open over it, the filter or the map's sheet: once that shuts, not from under it; once, however often they changed.)
    const open = this.body.querySelector<HTMLDialogElement>('dialog[open]');
    if (open) return void (open.onclose = () => this.mapsChanged());
    const focused = document.activeElement instanceof HTMLElement && this.body.contains(document.activeElement) ? document.activeElement.id : '';
    this.go('play');
    if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
  }

  /**
   * MapMaker's File → Play with friends… (MapMaker 2a): Match Setup on that map, set to Host online (the same panel
   * and Start as from the menu: the map's modes, bots, rules all as there). False when the map isn't in the list.
   */
  playWithFriends(key: string): boolean {
    if (!this.maps.some((m) => m.key === key)) return false;
    this.pickMap(key);
    this.hostOnline = true;
    this.saveSetup();
    this.setupScroll = 0;
    this.go('play');
    return true;
  }

  /** Make a look yours: kept in this browser and worn on the menu. */
  private useLook(look: string): void {
    this.look = validLookId(playerLookId(look));
    storage('cs.look', this.look);
    this.scene.setLook(this.look);
  }

  /** The weapon the Armory opens on next (back from a range: the one you held last there); taken by the page. */
  armoryShow: string | null = null;

  /** Back from Test my loadout: the Armory, Test my loadout focused (Enter or controller A goes again). */
  openLoadout(): void {
    if (this.screen !== 'armory') this.go('armory');
    this.body.querySelector<HTMLButtonElement>('#armory-test-loadout')?.focus({ preventScroll: true });
  }

  /** Profile's Loadout… (P3): the Armory opens in its Gunsmith, on the weapon it shows. Taken once. */
  private armoryGunsmith = false;
  private takeArmoryGunsmith(): boolean {
    const g = this.armoryGunsmith;
    this.armoryGunsmith = false;
    return g;
  }

  private takeArmoryShow(): string | undefined {
    const id = this.armoryShow ?? undefined;
    this.armoryShow = null;
    return id;
  }

  private go(screen: ScreenId): void {
    clearInterval(this.browserTimer);
    this.armory?.leave();
    this.armory = null;
    if (this.screen === 'characters' && screen !== 'characters') this.scene.resetSpin();
    // The character shown stays while you switch Character Select's tabs; leaving (or coming back) shows your own.
    if (this.screen !== 'characters' || screen !== 'characters') this.previewed = null;
    // Back (and Choose) on Character Select return to the screen that opened it.
    if (screen === 'characters' && this.screen !== 'characters') this.charFrom = this.screen;
    // Leaving Match Setup, its page goes with the screen (M01b: the pointers held the last one; the pause menu's setup
    // draws into its own root).
    if (screen !== 'play') {
      this.setupPanel = this.setupView = this.stepKind = null;
      this.starting.leave();
    }
    // Custom match: a new player's bot skill as their first matches stand now (followSkill).
    else if (!this.pause) this.followSkill();
    // Back on the main menu, one player on this screen again (the Split screen entry or the Players tab makes it two).
    // (Not when the couch screen opens the Play picker, which sits on the main menu: closing it does.)
    if (couchSeats() > 1 && !this.quickOpen && seatsAfterMenuMove(couchSeats(), this.screen, screen) === 1) setCouchSeats(1);
    if (screen !== 'characters') {
      this.charSheet = false;
      this.charQuery = '';
    }
    this.screen = screen;
    this.footer.dataset.screen = screen;
    this.scene.setLook(this.previewed ?? this.look);
    this.scene.setShot(screen === 'home' ? 'home' : 'side');
    this.stage?.leave();
    this.stage = null;
    this.scene.setLoadBar(null);
    clearTimeout(this.prefetchTimer);
    // The listeners the old screen put on the page (document, window) go with it (M01b).
    this.screenGone.abort();
    this.screenGone = new AbortController();
    this.modePage = null;
    this.body.replaceChildren(this.build(screen));
    this.footerHints.replaceChildren(...this.hints(screen));
    if (screen === 'home' && this.quickOpen) this.pickerFocus()?.focus({ preventScroll: true });
    else if (screen === 'home') (this.body.querySelector('.nav button.on') as HTMLButtonElement | null)?.focus({ preventScroll: true });
  }

  /**
   * The bottom bar's key hints, in three groups: getting about (Back, Q / E), the screen's actions (its
   * main one last, in cyan), then Fullscreen. Keyboard glyphs, or the controller's once one is used
   * (inputMode.ts); each hint that stands for an action is a button doing it.
   */
  private hints(screen: ScreenId): HTMLElement[] {
    // (Match Setup has a footer of its own: design/matchSetup.ts.)
    if (screen === 'play') return [];
    const back = () => hintButton('hint-back', glyphs('Esc', 'B', 'b'), 'Back', `Back to ${this.backTarget()} (Esc, controller B)`, () => this.back());
    // (The tab keys and Filter maps' key read the bindings: Options → Controls → Menus.)
    const prev = keyFor('menuPrev');
    const next = keyFor('menuNext');
    const cycle = (label: string) => hintButton('hint-cycle', [...glyphs(prev, 'LB'), ...glyphs(next, 'RB')], label, `Previous / next ${label.toLowerCase()} (${prev} / ${next}, controller LB / RB)`, () => this.cycle(1));
    const main = (label: string, title: string, act: () => void) => {
      const b = hintButton('hint-ok', glyphs('↵', 'A', 'a'), label, title, act);
      b.classList.add('main');
      return b;
    };
    let moves: HTMLElement[] = [back()];
    let acts: HTMLElement[] = [];
    switch (screen) {
      case 'home':
        moves = [hint(glyphs('↑↓', '✛'), 'Navigate'), hintButton('hint-cycle', [...glyphs(prev, 'LB'), ...glyphs(next, 'RB')], 'Next group', `Jump to the menu's next group: Play, Make, Collect: Play, Make, Collect (${prev} / ${next}, controller LB / RB)`, () => this.stepNavGroup(1))];
        acts = [
          hintButton('hint-profile', glyphs('P', 'Y', 'y'), 'Profile', 'Your profile: character, name and sign-in (P, controller Y)', () => this.go('profile')),
          hintButton('hint-options', glyphs('O', '☰'), 'Options', 'Options (O, controller Menu)', () => this.go('options')),
          main('Select', 'Open the highlighted item (Enter, controller A)', () => this.navItems[this.navIndex]!.act()),
        ];
        break;
      case 'couch':
        acts = [hintButton('hint-ok', glyphs('↵', '☰'), 'Continue', 'Pick the match for these players (Enter, controller Menu)', () => this.couchUp?.go())];
        break;
      case 'characters':
        moves.push(cycle('Section'));
        acts = [
          main('Choose', 'Choose the character shown (Enter, controller A)', () => this.select(this.previewed ?? this.look)),
        ];
        break;
      case 'armory':
        moves.push(cycle('Category'));
        acts = [main('Try it', 'Try the weapon shown in the Practice range (Enter, controller A on the one shown)', () => this.armory?.tryIt())];
        break;
      case 'profile':
        acts = [hintButton('hint-change', glyphs('C', 'Y', 'y'), 'Change character', 'Open Character Select (C, controller Y)', () => this.go('characters'))];
        break;
      case 'options':
        moves.push(cycle('Section'));
        break;
    }
    const group = (cls: string, items: HTMLElement[]) => el('div', { class: `hint-group ${cls}` }, ...items);
    const groups = [group('moves', moves), ...(acts.length ? [group('acts', acts)] : [])];
    if (fullscreenSupported()) {
      const fs = hintButton('hint-fullscreen', glyphs('F11'), isFullscreen() ? 'Exit fullscreen' : 'Fullscreen', 'Fullscreen on or off (F11)', () => void toggleFullscreen());
      // One page listener names the current button (one per screen shown kept every old footer alive until fullscreen changed).
      this.fsLabel = fs.lastElementChild as HTMLElement;
      if (!this.fsWatched) {
        this.fsWatched = true;
        document.addEventListener('fullscreenchange', () => {
          if (this.fsLabel?.isConnected) this.fsLabel.textContent = isFullscreen() ? 'Exit fullscreen' : 'Fullscreen';
        });
      }
      groups.push(group('util', [fs]));
    }
    return groups;
  }

  /** Where Back goes from this screen (for its tooltip): the main menu, or the screen that opened Character Select. */
  private backTarget(): string {
    const to = this.screen === 'characters' ? this.charFrom : 'home';
    const names: Record<ScreenId, string> = { home: 'the main menu', story: 'Story', profile: 'your profile', online: 'Online', options: 'Options', play: 'Custom match', characters: 'the main menu', armory: 'the main menu', couch: 'the main menu' };
    return names[to];
  }

  /** The screen's title with Back before it (top left: back where you came from, as Esc does). */
  private head(title: string, ...extra: HTMLElement[]): HTMLElement {
    const back = el('button', { type: 'button', class: 'back-btn', id: 'screen-back', title: `Back to ${this.backTarget()} (Esc)` }, el('span', { textContent: '◀' }), 'Back');
    back.firstElementChild!.setAttribute('aria-hidden', 'true');
    back.addEventListener('click', () => this.back());
    return el('div', { class: 'screen-head' }, back, el('h2', { innerHTML: title }), ...extra);
  }

  /** Back one level: every screen is one step from the main menu, and Character Select from where it was opened. */
  private back(): void {
    if (this.screen === 'characters') this.go(this.charFrom === 'characters' ? 'home' : this.charFrom);
    // Story: a sector's detail goes back to the database first.
    else if (this.screen === 'story' && this.storyOpen) {
      this.storyOpen = null;
      this.go('story');
    } else if (this.screen === 'couch' && this.couchFrom === 'play') this.go('play');
    else if (this.screen !== 'home') this.go('home');
  }

  /** Q / E (LB / RB): the next or previous mode, Character Select section or Options section. */
  private cycle(dir: 1 | -1): void {
    if (this.screen === 'play') {
      const m = this.currentMap();
      const i = m.modes.indexOf(this.setup.mode);
      this.setMode(m.modes[(i + (dir > 0 ? 1 : m.modes.length - 1)) % m.modes.length]!);
    } else if (this.screen === 'options') {
      const tabs = FrontEnd.OPTION_TABS;
      this.optionsTab = tabs[(tabs.indexOf(this.optionsTab) + (dir > 0 ? 1 : tabs.length - 1)) % tabs.length]!;
      this.go('options');
    } else if (this.screen === 'characters') {
      this.stepSection(dir);
    } else if (this.screen === 'home') {
      if (!this.quickOpen) this.stepNavGroup(dir);
    } else this.armory?.cycle(dir);
  }

  /**
   * A controller on Match Setup (owner, 2026-11-23: "unable to really navigate or select a map easily … i also cannot
   * start the match easily"). The d-pad and left stick move a focus ring over the map cards in two dimensions (held,
   * they repeat), up from the top row onto the list's bars, right off the grid into the settings and left off the
   * settings back to the grid; a focused stepper takes left and right itself. A selects (a card picks its map), B goes
   * back, Menu starts the match from anywhere, Y stars the focused card, X opens Filter maps, LB / RB step the
   * collections, LT / RT the settings' tabs, and the right stick scrolls (padScroll). Returns false for what the menus'
   * general handling does.
   */
  private padPlay(button: number): boolean {
    const f = document.activeElement as HTMLElement | null;
    const card = f?.closest<HTMLElement>('#map-cards .map-card') ?? null;
    switch (button) {
      case PAD.start:
        this.start();
        return true;
      case PAD.b:
        this.back();
        return true;
      case PAD.a:
        if (!f || f === document.body || !this.root.contains(f)) this.padFocus(this.padHome());
        else f.click();
        return true;
      case PAD.y:
        card?.querySelector<HTMLElement>('.card-fav')?.click();
        return true;
      case PAD.x:
        this.openMapFilter();
        return true;
      case PAD.lb:
      case PAD.rb: {
        // They step the collections (All, Story, Arenas, Arcade, Battlegrounds): the ring goes to the first card listed.
        this.stepKind?.(button === PAD.rb ? 1 : -1);
        const first = this.body.querySelector<HTMLElement>('#map-cards .map-card');
        if (first && (!f || card || f === document.body)) this.padFocus(first);
        return true;
      }
      case PAD.lt:
      case PAD.rt: {
        const order = SETUP_TABS.map(([t]) => t);
        const next = order[(order.indexOf(this.setupTab) + (button === PAD.rt ? 1 : order.length - 1)) % order.length]!;
        this.showSetupTab(next);
        this.padFocus(document.getElementById(`setup-tab-${next}`));
        return true;
      }
      case PAD.up:
      case PAD.down:
      case PAD.left:
      case PAD.right:
        this.padMove(button === PAD.up ? 'up' : button === PAD.down ? 'down' : button === PAD.left ? 'left' : 'right');
        return true;
    }
    return false;
  }

  /** Where the ring starts: the card of the map picked (in view), else the first card. */
  private padHome(): HTMLElement | null {
    return this.body.querySelector<HTMLElement>('#map-cards .map-card.on') ?? this.body.querySelector<HTMLElement>('#map-cards .map-card');
  }

  /** Focus `el` with the ring (only a controller's focus shows it) and bring it into view in its scrolling box. */
  private padFocus(el: HTMLElement | null): void {
    if (!el) return;
    for (const o of this.root.querySelectorAll('.pad-focus')) o.classList.remove('pad-focus');
    el.classList.add('pad-focus');
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  /** What a controller can reach in one of Match Setup's zones (shown, enabled, not in a closed part). */
  private padZone(zone: 'cards' | 'bars' | 'panel'): HTMLElement[] {
    const sel = zone === 'cards' ? '#map-cards .map-card' : zone === 'bars' ? ':is(.map-bar, .d-head, .d-titlerow, .d-map) :is(button, input)' : '.d-panel :is(button, input, select, summary)';
    return [...this.body.querySelectorAll<HTMLElement>(sel)].filter((e) => {
      if ((e as HTMLButtonElement).disabled || e.closest('[hidden]') || !e.getClientRects().length) return false;
      const ck = (e as HTMLElement & { checkVisibility?: (o: object) => boolean }).checkVisibility;
      return !ck || ck.call(e, { visibilityProperty: true });
    });
  }

  /** One step of the ring in `dir` (padPlay). */
  private padMove(dir: Dir): void {
    const f = document.activeElement as HTMLElement | null;
    const zoneOf = (e: HTMLElement | null): 'cards' | 'bars' | 'panel' | null =>
      !e ? null : e.closest('#map-cards .map-card') ? 'cards' : e.closest('.map-bar, .d-head, .d-titlerow, .d-map') ? 'bars' : e.closest('.d-panel') ? 'panel' : null;
    const zone = zoneOf(f);
    if (!zone || !f) return this.padFocus(this.padHome());
    const from = zone === 'cards' ? f.closest<HTMLElement>('.map-card')! : f;
    // A stepper takes left and right: one less or one more.
    const step = zone === 'panel' && (dir === 'left' || dir === 'right') ? f.closest<HTMLElement>('.stepper') : null;
    if (step) {
      const b = step.querySelectorAll<HTMLButtonElement>('button')[dir === 'left' ? 0 : 1];
      const id = f.id || step.querySelector('input')?.id;
      if (b && !b.disabled) b.click();
      // (The panel redraws: the ring stays on the stepper.)
      const again = id ? document.getElementById(id) : null;
      if (again) this.padFocus(again);
      return;
    }
    const pick = (list: HTMLElement[]) => {
      const i = nextInDirection(from.getBoundingClientRect(), list.map((e) => e.getBoundingClientRect()), dir);
      return i === null ? null : list[i]!;
    };
    // (The settings are walked row by row, a stepper as one, and the middle that scrolls to its end: design/padRows.ts.)
    const scrolls = this.body.querySelector('#match-setup .setup-body');
    let to = zone === 'panel' ? panelStep(from, this.padZone(zone), scrolls, dir) : pick(this.padZone(zone).filter((e) => e !== from));
    if (!to) {
      // Off a zone's edge: up from the cards onto the bars, down from the bars onto the cards in view, right off the
      // map list into the settings, left off the settings back to the grid.
      const cards = this.padZone('cards');
      const shown = (() => {
        const box = this.body.querySelector('#map-cards')?.getBoundingClientRect();
        return box ? cards.filter((c) => {
          const r = c.getBoundingClientRect();
          return r.bottom > box.top && r.top < box.bottom;
        }) : cards;
      })();
      if (zone === 'cards' && dir === 'up') to = pick(this.padZone('bars'));
      else if (zone === 'bars' && dir === 'down') to = pick(shown);
      else if (zone !== 'panel' && dir === 'right') {
        const panel = shownOf(this.padZone('panel'), scrolls);
        to = pick(panel) ?? panel[0] ?? null;
      } else if (zone === 'panel' && dir === 'up') to = pick(this.padZone('bars'));
      else if (zone === 'panel' && dir === 'left') {
        const on = this.body.querySelector<HTMLElement>('#map-cards .map-card.on');
        to = on && shown.includes(on) ? on : (pick(shown) ?? shown[0] ?? null);
      }
    }
    if (to) this.padFocus(to);
  }

  /** The right stick: scroll the settings when the ring is in them, else the map grid (or the page, where it scrolls as a whole). */
  private padScroll(px: number): void {
    if (this.root.hidden || this.screen !== 'play' || this.modePage?.scroll(px)) return;
    const inPanel = !!(document.activeElement as HTMLElement | null)?.closest('#match-setup');
    const box = this.body.querySelector<HTMLElement>(inPanel ? '#match-setup .setup-body' : '#map-cards');
    if (box) (box.scrollHeight > box.clientHeight + 1 ? box : (box.closest<HTMLElement>('.screen') ?? box)).scrollTop += px;
  }

  /**
   * Whose controller works the menus now (inputMode.ts menuPadOwner): anyone's with one player; on the couch screen,
   * and on the picker and Custom match once a guest is in the lineup, Player 1's alone (I02).
   */
  private menuPadOwner(): number | null | undefined {
    return menuPadOwner({ couchScreen: this.screen === 'couch', couchP1Pad: this.couchP1Pad, seats: couchSeats(), lineup: couchLineup() });
  }

  /** A controller in the menus (`pad`: its index): the d-pad moves, A presses, B goes back, LB / RB switch. */
  private onPad(button: number, pad: number): void {
    // Split screen: Player 1 picks the match. The couch screen's other controllers are its own (couchScreen.ts: their
    // cards, their Menu to go on once everyone is ready); on the picker and Custom match after it they do nothing here.
    if (!menuPadOk(pad, this.menuPadOwner()) || this.modePage?.pad(button)) return;
    // The couch screen: Player 1's Menu goes on.
    if (this.screen === 'couch' && !document.querySelector('dialog[open]') && button === PAD.start) return this.couchUp?.go();
    if (this.root.hidden || (!document.querySelector('dialog[open]') && this.armory?.pad(button))) return;
    // A window over the menu (the Bots window): B closes what's on top, A presses, the d-pad moves inside it.
    // Match Setup has its own (padPlay): a grid and a panel moved over in two dimensions.
    if (this.screen === 'play' && !document.getElementById('bm-pick-wrap') && !document.getElementById('bot-manager') && !document.querySelector('dialog[open]') && this.padPlay(button)) return;
    const dialog = document.querySelector<HTMLDialogElement>('dialog[open]');
    const top = dialog ?? document.getElementById('bm-pick-wrap') ?? document.getElementById('bot-manager') ?? document.getElementById('quick-play');
    const scope: HTMLElement = top ?? this.root;
    const move = (dir: 1 | -1) => {
      const items = [...scope.querySelectorAll<HTMLElement>('button, input, select, summary, [tabindex="0"]')].filter((e) => !(e as HTMLButtonElement).disabled && e.offsetParent !== null);
      if (!items.length) return;
      const at = items.indexOf(document.activeElement as HTMLElement);
      const next = items[at < 0 ? (dir > 0 ? 0 : items.length - 1) : (at + dir + items.length) % items.length]!;
      next.focus();
      next.scrollIntoView({ block: 'nearest' });
    };
    if (button === PAD.b) {
      if (dialog) return dialog.close();
      if (top) return top.querySelector<HTMLButtonElement>('[data-cancel]')?.click();
      return this.back();
    }
    if (button === PAD.a) {
      const f = document.activeElement as HTMLElement | null;
      if (f && f !== document.body && scope.contains(f)) return f.click();
      if (!top && this.screen === 'home') return this.navItems[this.navIndex]!.act();
      return;
    }
    if (button === PAD.up || button === PAD.down) {
      const dir = button === PAD.down ? 1 : -1;
      if (!top && this.screen === 'home') return this.setNav(this.navIndex + dir);
      if (!top && this.gridMove(0, dir)) return;
      return move(dir);
    }
    if (button === PAD.left || button === PAD.right) {
      const dir = button === PAD.right ? 1 : -1;
      if (!top && this.gridMove(dir, 0)) return;
      return move(dir);
    }
    if (top) return;
    if (button === PAD.lb || button === PAD.rb) return this.cycle(button === PAD.rb ? 1 : -1);
    if (this.screen === 'home' && button === PAD.y) return this.go('profile');
    if (this.screen === 'home' && button === PAD.start) return this.go('options');
    if (this.screen === 'profile' && button === PAD.y) return this.go('characters');
    if (this.screen === 'play' && button === PAD.start) return this.start();
  }

  private build(screen: ScreenId): HTMLElement {
    // Character Select (the loadout) and Profile (optics, favourite and career weapons) show weapons: they wait for the
    // weapon table, which the menu loads apart (weaponTableLoader.ts; started as the menu comes up, so rarely a wait).
    if ((screen === 'characters' || screen === 'profile') && !weaponTableNow()) {
      const page = el('div', { class: `screen ${screen}` }, el('p', { class: 'hint', textContent: 'Loading…' }));
      void loadWeaponTable().then(
        () => page.isConnected && this.screen === screen && page.replaceWith(this.build(screen)),
        () => page.isConnected && page.replaceChildren(el('p', { class: 'hint', textContent: 'This screen did not load: check your connection and try again.' })),
      );
      return page;
    }
    switch (screen) {
      case 'home':
        return this.home();
      case 'story':
        return this.story();
      case 'play':
        return this.arcade();
      case 'couch':
        return this.couch();
      case 'characters':
        return this.characters();
      case 'online':
        return this.online();
      case 'options':
        return this.options();
      case 'profile':
        return this.profile();
      case 'armory': {
        // Test my loadout (owner, 2026-11-24; on Profile until 2026-11-28): the Training Range alone with your class and optics; Back there comes here again.
        const test = el('button', { type: 'button', id: 'armory-test-loadout', title: 'Your class and sights in the range: no score, no clock, every gun on the racks; Esc twice (controller B) comes back here', }, 'Try my loadout', el('span', { class: 'armory-test-tail', textContent: ' in the range' }));
        test.addEventListener('click', () => (this.armory?.leave(), this.hooks.playRange()));
        const page = el('div', { class: 'screen characters armory' }, this.head('<span class="title-lead">Weapon </span><em>Armory</em>', test));
        void import('./armory.ts').then((m) => page.isConnected && (this.armory = m.mountArmory(page, { scene: this.scene, audio: this.audio, play: (w) => this.hooks.playPractice(w), lock: (w) => this.lockHint('weapon', w), show: this.takeArmoryShow(), gunsmith: this.takeArmoryGunsmith() })));
        return page;
      }
    }
  }

  // ---------------------------------------------------------------- home

  /**
   * The main menu in three groups (owner, 2026-12-01: "Play make collect", after the motto): **Play** (the ways to
   * play, each with a line saying what it is: Play, the quick picker with Again first; Story; Custom match, the old
   * Local; Online; the largest; docs/EXPERIENCE_REVIEW.md 7.2, P1), **Make** (MapMaker; Bots once a Bot Manager
   * page exists) and **Collect** (Characters, Armory). Options and Profile are icon buttons in the top corner
   * (profileEntry), so they never fall off a short window. Up / down walk every entry in this order, across the
   * groups; Q / E (LB / RB) jump to the next group's first entry.
   */
  private static readonly NAV_GROUPS: readonly (readonly [NavGroup, string])[] = [['play', 'Play'], ['make', 'Make'], ['collect', 'Collect']];
  private readonly navItems: { id: string; label: string; line?: string; act: () => void; group: NavGroup; shown?: () => boolean }[] = [
    // Play: the quick picker (Again, TDM, DM, CTF, Pick map and rules…); Quick Play merged into it (P1). Again's match is
    // preloaded while the menu sits idle (preloadPlay), so it starts at once.
    { id: 'nav-go', label: 'Play', line: 'A quick match against bots', act: () => (setCouchSeats(1), this.openQuickPlay()), group: 'play' },
    { id: 'nav-story', label: 'Story', line: 'The campaign, map by map', act: () => (setCouchSeats(1), this.openStory()), group: 'play' },
    // (Was Local; its screen's rework is P2.)
    { id: 'nav-play', label: 'Custom match', line: 'Your map, mode, bots and rules', act: () => (setCouchSeats(1), this.go('play')), group: 'play' },
    // Split screen (owner, 2026-12-12: its own entry, not hidden in Match setup's Players tab): Custom match with two
    // players on this screen, opened on who plays with what. (Two on a screen online goes in Online, with step 4.)
    // (Not on a phone or tablet without a controller: splitScreenHere.)
    { id: 'nav-split', label: 'Split screen', line: 'Two players on this screen', act: () => this.openSplit(), group: 'play', shown: splitScreenHere },
    { id: 'nav-online', label: 'Online', line: 'Join a game or play with friends', act: () => this.go('online'), group: 'play' },
    { id: 'nav-mapmaker', label: 'MapMaker', act: () => this.hooks.openEditor(), group: 'make' },
    { id: 'nav-characters', label: 'Characters', act: () => this.go('characters'), group: 'collect' },
    { id: 'nav-armory', label: 'Armory', act: () => this.go('armory'), group: 'collect' },
  ];

  /** Q / E (LB / RB) on the main menu: the highlight to the first entry of the next (or previous) group. */
  private stepNavGroup(dir: 1 | -1): void {
    const groups = FrontEnd.NAV_GROUPS.map(([g]) => g).filter((g) => this.navItems.some((n) => n.group === g));
    const at = groups.indexOf(this.navItems[this.navIndex]!.group);
    const to = groups[(at + dir + groups.length) % groups.length]!;
    this.setNav(this.navItems.findIndex((n) => n.group === to));
  }

  private home(): HTMLElement {
    const nav = el('nav', { class: 'nav', ariaLabel: 'Main menu' });
    const lists = new Map<NavGroup, HTMLElement>();
    for (const [g, title] of FrontEnd.NAV_GROUPS) {
      if (!this.navItems.some((n) => n.group === g)) continue;
      const list = el('div', { class: 'nav-items' });
      lists.set(g, list);
      const head = el('h2', { class: 'nav-head', id: `nav-head-${g}`, textContent: title });
      const box = el('section', { class: `nav-group nav-${g}` }, head, list);
      box.setAttribute('aria-labelledby', head.id);
      nav.append(box);
    }
    this.navItems.forEach((item, i) => {
      const b = el('button', { id: item.id }, el('span', { class: 'nav-label', textContent: item.label }));
      if (item.line) b.append(el('small', { class: 'nav-line', textContent: item.line }));
      b.classList.toggle('on', i === this.navIndex);
      b.hidden = !this.navShown(i);
      if (item.group !== 'play') b.classList.add('minor');
      b.addEventListener('mouseenter', () => this.setNav(i));
      b.addEventListener('click', item.act);
      lists.get(item.group)!.append(b);
    });
    const featured = this.maps.find((m) => m.key === FEATURED_MAPS[0]) ?? this.maps[0]!;
    const featuredPic = mapThumbs(featured, isBuiltInEntry(featured));
    featuredPic.pic.classList.add('featured-pic');
    featuredPic.plan.classList.add('card-plan');
    // The featured card (front-end polish 2): the blurb, the modes apart from it as tags (DM, TDM and CTF first), and a
    // visible Play (straight into a match against bots on it, like the picker's) beside Rules… (Custom match on it).
    const quick = QUICK_MODES.find((q) => featured.modes.includes(q));
    const modeOrder = [...featured.modes].sort((a, b) => (QUICK_MODES.includes(a as QuickMode) ? QUICK_MODES.indexOf(a as QuickMode) : 9) - (QUICK_MODES.includes(b as QuickMode) ? QUICK_MODES.indexOf(b as QuickMode) : 9));
    const shownModes = modeOrder.slice(0, 3);
    const modeTags = el('span', { class: 'card-modes featured-modes' }, ...shownModes.map((x) => el('i', { textContent: MODE_SHORT[x], title: MODE_LABEL[x] })), ...(modeOrder.length > shownModes.length ? [el('i', { class: 'more', textContent: `+${modeOrder.length - shownModes.length}`, title: modeOrder.slice(3).map((x) => MODE_LABEL[x]).join(', ') })] : []));
    const playFeatured = el('button', { type: 'button', class: 'primary featured-play', id: 'featured-play', textContent: 'Play', title: quick ? `${MODE_LABEL[quick]} on ${featured.metadata.name}, against bots` : `Custom match on ${featured.metadata.name}` });
    playFeatured.addEventListener('click', () => {
      if (quick) return void this.startQuick(quick, featured.key);
      this.pickMap(featured.key);
      this.go('play');
    });
    const rulesFeatured = el('button', { type: 'button', class: 'featured-rules', id: 'featured-rules', textContent: 'Rules…', title: `Custom match on ${featured.metadata.name}: choose the mode, bots and rules` });
    rulesFeatured.addEventListener('click', () => {
      this.pickMap(featured.key);
      this.go('play');
    });
    const card = el(
      'section',
      { class: 'featured panel', ariaLabel: `Featured map: ${featured.metadata.name}` },
      featuredPic.pic,
      el(
        'div',
        { class: 'meta' },
        el('div', { class: 'meta-text' }, el('div', { class: 'kicker', textContent: 'Featured map' }), el('h3', { textContent: featured.metadata.name }), el('p', { class: 'featured-blurb', textContent: featured.blurb }), modeTags),
        featuredPic.plan,
      ),
      el('div', { class: 'featured-acts' }, playFeatured, rulesFeatured, ...this.editMapButton(featured.key, 'featured-edit', 'Edit a copy')),
    );
    requestAnimationFrame(featuredPic.draw);
    const offer = this.firstRun();
    return el(
      'div',
      { class: `screen home${offer ? ' first-visit' : ''}${this.quickOpen ? ' picking' : ''}` },
      el('h1', { class: 'logo' }, el('span', { class: 'tile', textContent: 'Tile ' }), el('span', { class: 'trigger', textContent: 'Trigger' })),
      el('p', { class: 'logo-sub', textContent: 'Make. Play. Die. Repeat.' }),
      el('p', { class: 'logo-version', textContent: `v${__APP_VERSION__}` }),
      nav,
      this.profileEntry(),
      card,
      ...this.setupNote(offer),
      ...(this.quickOpen ? [this.quickPanel()] : []),
    );
  }

  // ---------------------------------------------------------------- Story: the Operations Database

  /** The sector (or discovered convergence) open in the database, or null: the list. */
  private storyOpen: string | null = null;

  /** Why this map can't be hosted yet (a Story map not won), or null; a player's own and community maps never are. */
  private hostLock(m: ArcadeMap): string | null {
    return m.group ? null : (hostLockReason(m.key, this.mapName) ?? this.unlockLock('map', m.key));
  }

  /** A map's name by its key (a prize bubble's hint names its map). */
  private readonly mapName = (k: string): string => this.maps.find((x) => x.key === k)?.metadata.name ?? k;

  /** What still locks this for you (net/unlocks.ts: only what you pick), as a line, or null. */
  private unlockLock(kind: UnlockKind, id: string): string | null {
    const u = myLock(kind, id);
    return u ? `${unlockHint(u, this.mapName, myUnlockProgress())} to unlock ${u.name}.` : null;
  }

  /** A locked thing's short hint for its card ("Reach level 5"), or null when it's open. */
  private lockHint(kind: UnlockKind, id: string): string | null {
    const u = myLock(kind, id);
    return u ? unlockHint(u, this.mapName, myUnlockProgress()) : null;
  }

  /** Story's list of sectors; `owner`: that sector's page, its next mission's button in focus (back from a match). */
  private openStory(owner: string | null = null): void {
    this.storyOpen = owner;
    this.go('story');
    const focus = () => {
      const id = owner && this.storyOpen === owner && this.screen === 'story' && !this.root.hidden ? storyMod?.missionFocus(CAMPAIGN, myStoryProgress(), owner) : null;
      if (id) this.body.querySelector<HTMLButtonElement>(`#${CSS.escape(id)}`)?.focus({ preventScroll: false });
    };
    // (Its page's code may still be on its way: storyPage draws it in a moment later.)
    if (owner) void warmStory().then(focus, () => undefined);
    // Signed in: the account's progress joins this device's, then the database redraws.
    void syncStoryProgress().then(() => {
      if (this.root.hidden || this.screen !== 'story') return;
      // (The button in focus keeps it.)
      const at = owner && this.body.contains(document.activeElement) ? document.activeElement!.id : '';
      this.go('story');
      const same = at ? document.getElementById(at) : null;
      if (same) same.focus({ preventScroll: true });
      else focus();
    });
  }

  private story(): HTMLElement {
    const entry = (k: string) => this.maps.find((m) => m.key === k);
    return storyPage({
      head: this.head('Operations <em>Database</em>'),
      data: CAMPAIGN,
      progress: myStoryProgress(),
      open: this.storyOpen,
      mapName: (k) => entry(k)?.metadata.name ?? k,
      mapPicture: (k) => {
        const e = entry(k);
        if (!e) return null;
        const t = mapThumbs(e, isBuiltInEntry(e));
        requestAnimationFrame(t.draw);
        return t.pic;
      },
      lookName: (id) => this.lookName(id),
      select: (id) => {
        this.storyOpen = id;
        this.go('story');
      },
      launch: (owner, map) => void this.launchStory(owner, map),
    });
  }

  /** A Story stage: a bot match on its map (Easy bots for a new player's first matches, then normal) (its mode and size from the campaign data, else Quick Play's), started like Match Setup's Start. */
  private async launchStory(owner: string, key: string): Promise<void> {
    const entry = this.maps.find((m) => m.key === key);
    if (!entry) return this.setStatus('That map is not here.');
    const sector = CAMPAIGN.sectors.find((x) => x.id === owner);
    const stage = sector?.maps.find((x) => x.map === key) ?? {};
    this.setStatus(`Story: ${entry.metadata.name}…`);
    let map: MapDocument;
    try {
      map = await entry.load();
    } catch {
      return this.setStatus(`${entry.metadata.name} failed to load`);
    }
    if (this.root.hidden) return;
    // The map's own mode and size (campaign/storyMatch.ts), scaled to this device.
    const setup = storyStageSetup(stage, sector?.expedition.crew ?? 10, map, entry.key, entry.modes, deviceMaxPlayers());
    const { rules, fill } = rulesFromSetup(setup, map, playerCap(setup.mode, map, deviceMaxPlayers()).max);
    // A new player's first matches are against Easy bots wherever they start (decision 17a, owner 2026-12-13), and a
    // Story stage counts as one of them (quickPlay.ts, `countedPlay`).
    const prefs = loadQuickPrefs();
    const skill = quickSkill(prefs);
    saveQuickPrefs(countedPlay(prefs));
    (window as unknown as { __story: unknown }).__story = { owner, map: entry.key, mode: setup.mode, fill, teams: rules.teamSizes ?? null, skill };
    this.hooks.playLocal(map, rules, fill, skill, false, null, false, { owner, map: entry.key });
  }

  // ---------------------------------------------------------------- new players: Quick Play, the tutorial's offer

  /** Quick Play's choice is open over the main menu. */
  private quickOpen = false;
  /** The first visit's tutorial offer shows on the main menu (until answered or the page is left). */
  private firstRunOn: boolean | null = null;
  /** Browser tests (?test=1, or any automated browser) see neither the first-visit offer nor tips, unless they ask (&newplayer=1). */
  private readonly newPlayerAsked = new URLSearchParams(location.search).get('newplayer') === '1';
  private automated(): boolean {
    return !this.newPlayerAsked && (!!testMode() || !!navigator.webdriver);
  }

  /**
   * The first visit's tutorial offer (P1): asked once, on the first-launch line (setupNote), as Tutorial · 2 min and
   * Not now. Offered once: it doesn't come back on the next visit, answered or not (Options → General keeps it).
   */
  private firstRun(): boolean {
    if (this.firstRunOn === null) {
      this.firstRunOn = tutorialState() === 'new' && !this.automated();
      if (this.firstRunOn) setTutorialState('offered');
    }
    return this.firstRunOn && !this.quickOpen;
  }

  /**
   * A first launch's line (firstLaunch.ts): what was set up for this device and Change in Options; on a first visit
   * also Tutorial · 2 min and Not now (the tutorial offered once, P1); ✕ closes it when there's no offer to answer.
   * Steady: no flash, no blink.
   */
  private setupNote(offer: boolean): HTMLElement[] {
    const s = firstLaunchNote();
    if (!s && !offer) return [];
    const gone = () => {
      dismissFirstLaunchNote();
      this.firstRunOn = false;
      document.getElementById('setup-note')?.remove();
      document.querySelector('.screen.home')?.classList.remove('first-visit');
    };
    const parts: (HTMLElement | string)[] = [el('span', { class: 'setup-note-text', textContent: s ? setupLine(s) : 'New here? A short tutorial on the Training Range: moving, shooting, grenades and a buggy.', title: s ? setupLine(s) : '' })];
    if (s) {
      const opts = el('button', { type: 'button', class: 'setup-note-opts', id: 'setup-note-options', textContent: 'Change in Options' });
      opts.addEventListener('click', () => {
        dismissFirstLaunchNote();
        this.go('options');
      });
      parts.push(opts);
    }
    if (offer) {
      const start = el('button', { type: 'button', class: 'primary', id: 'first-run-start', textContent: 'Tutorial · 2 min', title: 'A two-minute tutorial on the Training Range: moving, shooting, grenades and a buggy. Skip it any time; Options → General has it later' });
      const later = el('button', { type: 'button', id: 'first-run-dismiss', textContent: 'Not now', title: 'Options → General has the tutorial any time' });
      start.addEventListener('click', () => {
        this.firstRunOn = false;
        dismissFirstLaunchNote();
        this.hooks.playTutorial();
      });
      later.addEventListener('click', gone);
      parts.push(el('span', { class: 'first-run', id: 'first-run', role: 'group', ariaLabel: 'New here?' }, start, later));
    } else {
      const close = el('button', { type: 'button', class: 'setup-note-close', id: 'setup-note-close', textContent: '✕', title: 'Close' });
      close.setAttribute('aria-label', 'Close');
      close.addEventListener('click', gone);
      parts.push(close);
    }
    return [el('div', { class: `setup-note${offer ? ' with-offer' : ''}`, id: 'setup-note', role: 'region', ariaLabel: s ? 'Set up for this device' : 'New here?' }, ...parts)];
  }

  /** Whether the main menu's entry `i` shows (Split screen only where splitScreenHere). */
  private navShown(i: number): boolean {
    return this.navItems[i]?.shown?.() ?? true;
  }

  /**
   * A controller connected or gone (gamepadconnected / gamepaddisconnected): on a phone or tablet, split screen comes
   * and goes with it, on the main menu (its entry) and in Match setup (the Players tab). Gone, this screen is one
   * player again (a seat after the first plays with a controller).
   */
  private padsChanged(): void {
    if (!isTouchDevice()) return;
    const on = splitScreenHere();
    if (!on && couchSeats() > 1) setCouchSeats(1);
    if (this.screen === 'home') {
      this.navItems.forEach((item, i) => {
        const b = document.getElementById(item.id);
        if (b) b.hidden = !this.navShown(i);
      });
      if (!this.navShown(this.navIndex)) this.setNav(this.navIndex + 1);
    } else if (this.screen === 'play' && !this.pause && this.setupPanel?.isConnected) {
      this.refreshSetup();
    }
  }

  /**
   * The menu's Split screen: the couch screen (who plays, on what, as whom), then the Play picker. From Custom match
   * (`from` 'play': its Split screen or Change), back to Custom match instead, the setup as it was (T02).
   */
  private openSplit(from: 'menu' | 'play' = 'menu'): void {
    this.couchFrom = from;
    if (!splitScreenHere()) return void this.go('play');
    // Player 1's controller: the one they came in on (the menu's), else they are on the keyboard and mouse.
    // (Not a controller the screen's last match gave another player: they pressed on it last.)
    // (The pad pressed last: with two connected, the first in the browser's list may be another player's.)
    const pad = hintMode() === 'pad' ? (lastPadIndex() ?? seatPad()?.index ?? null) : null;
    this.couchP1Pad = pad !== null && couchLineup()?.some((s, i) => i > 0 && s.pad === pad) ? null : pad;
    this.go('couch');
  }

  /** Player 1's controller on the couch screen (openSplit), or null: the keyboard and mouse. */
  private couchP1Pad: number | null = null;
  /** Where the couch screen was opened from: the menu (Continue opens the Play picker) or Custom match (back to it). */
  private couchFrom: 'menu' | 'play' = 'menu';
  private couchUp: CouchPage | null = null;

  /**
   * The couch screen (docs/SPLIT_SCREEN.md section 3): four seat cards; Continue sets this screen's players and opens
   * the Play picker (any match there, or Pick map and rules…, plays with them).
   */
  private couch(): HTMLElement {
    const looks = this.roster()
      .map((c) => c.id)
      .filter((id) => !this.lockHint('character', id));
    const page = couchPage({
      name: this.displayName,
      look: this.look,
      looks,
      lookName: (id) => this.lookName(id),
      portrait: (id) => this.portraits.get(id),
      p1Pad: this.couchP1Pad,
      account: currentAccount()?.sub ?? null,
      // (Every class: none is locked.)
      classes: CLASS_IDS.map((id) => ({ id, name: CLASS_DEFS[id].name })),
      sections: this.charSections().map((x) => ({ id: x.id, label: x.label, looks: x.looks.map((l) => l.id) })),
      // Each guest's per-gun sights: the Armory's guns that take more than one (the optics table loads with them).
      guns: async () => {
        const [{ opticChoices }, { armorySections }] = await Promise.all([import('../game/optics.ts'), import('./armoryData.ts')]);
        return armorySections()
          .flatMap((x) => x.weapons)
          .map((w) => ({ id: w.id, name: w.displayName, choices: opticChoices(w) }))
          .filter((g) => g.choices.length > 1 && !this.lockHint('weapon', g.id));
      },
      p1Picks: () => myOptics(),
      go: (seats) => {
        setCouchSeats(seats.length);
        setCouchLineup(seats.length > 1 ? seats : null);
        if (this.couchFrom === 'play') this.go('play');
        else this.openQuickPlay();
      },
    });
    this.couchUp = page;
    return el('div', { class: 'screen couch-wrap' }, this.head('Split screen'), page.root);
  }

  /**
   * Match setup's line for split screen (it replaced the Players tab; owner, 2026-12-14): how many play on this
   * screen, and Change (the couch screen); with one player, a Split screen link. Either comes back here with the setup
   * as it was (T02). Nothing in the pause menu's copy, or where split screen isn't offered.
   */
  private couchLine(): HTMLElement[] {
    const n = couchSeats();
    if (this.pause || !splitScreenHere()) return [];
    if (n <= 1) {
      const split = el('button', { type: 'button', class: 'link couch-change', id: 'setup-split', textContent: 'Split screen' });
      split.addEventListener('click', () => this.openSplit('play'));
      return [el('p', { class: 'pane-sum couch-line', id: 'setup-split-line' }, el('span', { textContent: 'Just you on this screen · ' }), split)];
    }
    const change = el('button', { type: 'button', class: 'link couch-change', id: 'setup-couch-change', textContent: 'Change' });
    change.addEventListener('click', () => this.openSplit('play'));
    return [el('p', { class: 'pane-sum couch-line', id: 'setup-couch-line' }, el('span', { textContent: `${n} players on this screen · ` }), change)];
  }

  /**
   * Which side each other player of this screen starts on, to choose (COUCH-SIDES; the owner, 2026-12-10): the teams by
   * name, or with random sides, whose names nobody knows yet, with player 1 or against.
   */
  private couchSides(sizes: readonly number[], teams: readonly { name: string }[]): CouchSideRow[] {
    const n = couchSeats();
    const you = setupYourTeam(this.setup, sizes.length);
    // (Random: the same picture from any side, with the room the smallest has.)
    const room = you === null ? sizes.map(() => Math.min(...sizes)) : sizes;
    const first = you ?? 0;
    const at = couchTeams(n, room, first);
    const named = (t: number) => {
      if (you !== null) return teams[t]!.name;
      return t === 0 ? 'With Player 1' : teams.length === 2 ? 'Against Player 1' : `${t} ${t === 1 ? 'team' : 'teams'} on`;
    };
    return Array.from({ length: n - 1 }, (_, k) => k + 1).map((i) => ({
      seat: i,
      name: seatName(i),
      team: at[i]!,
      options: room.map((size, t) => ({ team: t, label: named(t), off: at.filter((x, j) => x === t && j !== i).length < size ? null : `${named(t)}: full (${size} ${size === 1 ? 'player' : 'players'} at most)` })),
      set: (t) => {
        // (Everyone's as it stands: where a side had no room, what is seen is what was chosen.)
        at.forEach((x, j) => j && setCouchSide(j, ((j === i ? t : x) - first + sizes.length) % sizes.length));
        this.refreshSetup();
      },
    }));
  }

  private openQuickPlay(): void {
    this.quickOpen = true;
    this.go('home');
  }

  private closeQuickPlay(): void {
    this.quickOpen = false;
    // Back from the Play picker the couch screen opened: one player on this screen again.
    if (couchSeats() > 1) setCouchSeats(1);
    this.go('home');
  }

  /**
   * The Play picker (P1; Quick Play merged in): **Again** (the mode and map played last) first, then Team Deathmatch,
   * Deathmatch and Capture the Flag (each naming the map it will play, steady from one visit to the next: quickPlay.ts
   * steadyNext), then **Pick map and rules…** (Custom match). The tutorial and the Practice range stay as small links.
   */
  private quickPanel(): HTMLElement {
    const lines: Record<QuickMode, string> = { 'core.tdm': 'Two teams, a point a kill', 'core.deathmatch': 'Everyone for themselves', 'core.ctf': 'Take their flag, guard yours' };
    const ids: Record<QuickMode, string> = { 'core.tdm': 'qp-tdm', 'core.deathmatch': 'qp-dm', 'core.ctf': 'qp-ctf' };
    const name = (k: string) => this.maps.find((m) => m.key === k)?.metadata.name ?? k;
    const modes = el('div', { class: 'qp-modes' });
    // Each choice says the size of the match it starts (T02): Again's as it was played, a mode's as Play sets it up.
    const size = (s: QuickSize | null) => (s ? [sizeLine(s)] : []);
    const again = this.againPick();
    if (again) {
      const b = el('button', { type: 'button', class: 'qp-mode qp-again', id: 'qp-again', title: `${MODE_LABEL[again.mode]} on ${name(again.key)} again, against bots` }, el('span', { class: 'qp-pick-icon', textContent: '↻' }), el('b', { textContent: 'Again' }), el('small', { textContent: [MODE_LABEL[again.mode], name(again.key), ...size(this.againSize(again.mode, again.key))].join(' · ') }));
      b.dataset.again = again.mode;
      b.dataset.map = again.key;
      b.addEventListener('click', () => void this.startQuick(again.mode, again.key, true));
      modes.append(b);
    }
    for (const mode of QUICK_MODES) {
      const key = this.nextFor(mode);
      const b = el('button', { type: 'button', class: 'qp-mode', id: ids[mode] }, modeIcon(mode), el('b', { textContent: MODE_LABEL[mode] }), el('small', { textContent: lines[mode] }), ...(key ? [el('small', { class: 'qp-map', textContent: `on ${name(key)}` }), ...size(this.quickSizeOf(mode, key)).map((t) => el('small', { class: 'qp-size', textContent: t }))] : []));
      b.dataset.mode = mode;
      if (key) b.dataset.map = key;
      b.disabled = !key;
      b.addEventListener('click', () => key && void this.startQuick(mode, key));
      modes.append(b);
    }
    // Pick map and rules…: Custom match (on a phone, the full-screen map picker; docs/MOBILE_AUDIT.md, proposal 2).
    const pick = el('button', { type: 'button', class: 'qp-mode qp-pick', id: 'qp-pick' }, el('span', { class: 'qp-pick-icon', textContent: '▦' }), el('b', { textContent: 'Pick map and rules…' }), el('small', { textContent: 'Custom match: any map, mode, bots and rules' }));
    pick.addEventListener('click', () => {
      this.quickOpen = false;
      this.go('play');
    });
    modes.append(pick);
    const close = el('button', { type: 'button', class: 'qp-close', title: 'Close (Esc)', textContent: '✕' });
    close.dataset.cancel = '';
    close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', () => this.closeQuickPlay());
    const tutorial = el('button', { type: 'button', class: 'qp-link', id: 'qp-tutorial', textContent: 'Tutorial · 2 min' });
    tutorial.addEventListener('click', () => this.hooks.playTutorial());
    // The Practice range (a training map: on no map list): every weapon on its racks, targets at marked distances, alone.
    const practice = el('button', { type: 'button', class: 'qp-link', id: 'qp-practice', title: 'Every weapon on the racks, targets at marked distances, the scopes, slide and peek: alone, no bots, no score', textContent: 'Practice range' });
    practice.addEventListener('click', () => this.hooks.playPractice());
    const panel = el(
      'div',
      { class: 'quick-play panel', id: 'quick-play', role: 'dialog', ariaLabel: 'Play' },
      el('div', { class: 'qp-head' }, el('h3', { textContent: 'Play' }), close),
      // (A new player's first matches: the line says they are against Easy bots, quickPlay.ts quickSkillNote.)
      el('p', { class: 'qp-sub', id: 'qp-sub', textContent: ['A match against bots, on a map picked for you.', quickSkillNote(loadQuickPrefs())].filter(Boolean).join(' ') }),
      modes,
      el('div', { class: 'qp-foot' }, tutorial, practice),
    );
    // Arrows move between the choices.
    panel.addEventListener('keydown', (e) => {
      if (!e.key.startsWith('Arrow')) return;
      const items = [...panel.querySelectorAll<HTMLButtonElement>('.qp-mode:not(:disabled), .qp-link')];
      const at = items.indexOf(document.activeElement as HTMLButtonElement);
      const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1;
      items[(at + step + items.length) % items.length]?.focus();
      e.preventDefault();
      e.stopPropagation();
    });
    return panel;
  }

  /** The size Play sets a mode up at on a map (quickPlay.ts quickSize): from the map once loaded, else from the index. */
  private quickSizeOf(mode: QuickMode, key: string): QuickSize | null {
    const m = this.maps.find((x) => x.key === key);
    const rec = m?.map ? mapPlayerCaps(m.map, mode).recommended : m?.recommended?.[mode];
    return rec ? quickSize(mode, rec, deviceMaxPlayers()) : null;
  }

  /** Again's size: the one it was played at (a Custom setup's own), else as Play sets it up. */
  private againSize(mode: QuickMode, key: string): QuickSize | null {
    const prefs = loadQuickPrefs();
    return (prefs.mode === mode && prefs.last === key ? prefs.size : undefined) ?? (againSetup(prefs, mode, key) ? null : this.quickSizeOf(mode, key));
  }

  /** The picker's first choice, focused as it opens: Again, else the mode played last, else Team Deathmatch. */
  private pickerFocus(): HTMLButtonElement | null {
    return this.body.querySelector<HTMLButtonElement>('#qp-again') ?? this.body.querySelector<HTMLButtonElement>(`#quick-play [data-mode="${loadQuickPrefs().mode ?? 'core.tdm'}"]:not(:disabled)`) ?? this.body.querySelector<HTMLButtonElement>('#quick-play .qp-mode:not(:disabled)');
  }

  /**
   * A match from the picker (or the featured card's Play): `mode` on `key`, the map's recommended players for the mode,
   * normal bots (easy ones for a new player's first matches: quickPlay.ts quickSkill); started like Custom match's
   * Start (offline). Again's match uses the preload when it's the one ready.
   */
  private async startQuick(mode: QuickMode, key: string, again = false): Promise<void> {
    const entry = this.maps.find((m) => m.key === key);
    if (!entry) return this.setStatus('That map is not here.');
    this.setStatus(`${MODE_LABEL[mode]} on ${entry.metadata.name}…`);
    // Again after a Custom match: that whole setup, its size and rules, not the map's defaults (T02).
    const custom = again ? againSetup(loadQuickPrefs(), mode, key) : null;
    const pre = this.playPick();
    const preloaded = pre && pre.mode === mode && pre.key === key ? await this.preloadPlay() : null;
    const ready = preloaded && preloaded.custom === !!custom ? preloaded : null;
    let map: MapDocument;
    let setup: MatchSetup;
    let rules: MatchRules;
    let fill: number;
    if (ready) ({ map, setup, rules, fill } = ready);
    else {
      try {
        map = await entry.load();
      } catch {
        return this.setStatus(`${entry.metadata.name} failed to load`);
      }
      setup = custom ?? quickSetup(mode, map, entry.key, deviceMaxPlayers());
      ({ rules, fill } = rulesFromSetup(setup, map, playerCap(mode, map, deviceMaxPlayers()).max));
    }
    if (this.root.hidden) return;
    // The bots' skill as this tap finds it (a preload may be older than the last match), before this match is counted;
    // a Custom setup's own skill stays.
    if (!custom) setup = { ...setup, skill: quickSkill(loadQuickPrefs()) };
    saveQuickPrefs(playedQuick(loadQuickPrefs(), mode, entry.key, { ...(custom ? { setup: custom } : {}), size: matchSize(rules, fill) }));
    this.quickOpen = false;
    // The next Play picks again, and loads then.
    this.nextPlay = null;
    this.playReady = null;
    (window as unknown as { __quickPlay: unknown }).__quickPlay = { map: entry.key, mode, fill, setup, teams: rules.teamSizes ?? null, one: !!ready, again, custom: !!custom };
    this.hooks.playLocal(map, rules, fill, setup.skill, false, null, false);
  }

  /** A mode's map from its list (quickPlay.ts pickQuickMap: official, fits this device, not `last`). */
  private quickMapFor(mode: QuickMode, last: string | null): string | null {
    const candidates = this.maps.filter((m) => !this.hostLock(m)).map((m) => ({ key: m.key, modes: m.modes, recommendedMax: m.metadata.recommendedPlayers.max, official: !m.group }));
    return pickQuickMap(mode, candidates, deviceMaxPlayers(), last, testMode() ? 0 : Math.random());
  }

  /** A mode's next map, picked once and kept until that mode is played (quickPlay.ts steadyNext). */
  private nextFor(mode: QuickMode): string | null {
    const prefs = loadQuickPrefs();
    const offered = (k: string) => {
      const m = this.maps.find((x) => x.key === k);
      return !!m && !m.group && m.modes.includes(mode) && !this.hostLock(m);
    };
    const r = steadyNext(prefs, mode, offered, () => this.quickMapFor(mode, prefs.last));
    if (r.prefs !== prefs) saveQuickPrefs(r.prefs);
    return r.key;
  }

  /** Again: the mode and map played last, while that map is here and still plays the mode. */
  private againPick(): { mode: QuickMode; key: string } | null {
    const prefs = loadQuickPrefs();
    if (!prefs.mode || !prefs.last) return null;
    const m = this.maps.find((x) => x.key === prefs.last);
    return m && m.modes.includes(prefs.mode) && !this.hostLock(m) ? { mode: prefs.mode, key: m.key } : null;
  }

  /** The match preloaded while the menu sits idle: Again's, else Team Deathmatch's next (picked once, so the preload and the tap agree). */
  private nextPlay: { mode: QuickMode; key: string } | null = null;
  private playPick(): { mode: QuickMode; key: string } | null {
    if (this.nextPlay && this.maps.some((m) => m.key === this.nextPlay!.key)) return this.nextPlay;
    const again = this.againPick();
    const key = again ? null : this.nextFor('core.tdm');
    this.nextPlay = again ?? (key ? { mode: 'core.tdm', key } : null);
    return this.nextPlay;
  }

  /** The next match's map, loaded, and its rules (one load, shared by the preload and the tap). */
  private playReady: Promise<{ map: MapDocument; setup: MatchSetup; rules: MatchRules; fill: number; mode: QuickMode; key: string; custom: boolean } | null> | null = null;

  /**
   * Play's preload (main.ts prefetchPlay, once the menu is idle): the picker's first match (Again's, else Team
   * Deathmatch's), loaded with the rules it will start with, for the match code to warm (its navmesh, its weapon
   * files). Null: nothing to play.
   */
  preloadPlay(): Promise<{ map: MapDocument; setup: MatchSetup; rules: MatchRules; fill: number; mode: QuickMode; key: string; custom: boolean } | null> {
    const pick = this.playPick();
    if (!pick) return Promise.resolve(null);
    if (this.playReady) return this.playReady;
    const entry = this.maps.find((m) => m.key === pick.key)!;
    this.playReady = entry.load().then(
      (map) => {
        // (Again's pick replays a Custom match's setup: startQuick's own choice.)
        const again = this.againPick();
        const custom = again && again.mode === pick.mode && again.key === entry.key ? againSetup(loadQuickPrefs(), pick.mode, entry.key) : null;
        const setup = custom ?? quickSetup(pick.mode, map, entry.key, deviceMaxPlayers(), quickSkill(loadQuickPrefs()));
        const { rules, fill } = rulesFromSetup(setup, map, playerCap(pick.mode, map, deviceMaxPlayers()).max);
        return { map, setup, rules, fill, mode: pick.mode, key: entry.key, custom: !!custom };
      },
      () => ((this.playReady = null), null),
    );
    return this.playReady;
  }

  private setNav(i: number): void {
    const n = this.navItems.length;
    // A hidden entry (Split screen on a phone without a controller) is passed over, in the direction moved.
    const step = i < this.navIndex ? -1 : 1;
    let k = ((i % n) + n) % n;
    for (let t = 0; t < n && !this.navShown(k); t++) k = (k + step + n) % n;
    this.navIndex = k;
    this.body.querySelectorAll('.nav button').forEach((b, j) => b.classList.toggle('on', j === this.navIndex));
    // (Quick Play's choice open over the menu keeps the keyboard.)
    if (!this.quickOpen) (this.body.querySelectorAll('.nav button')[this.navIndex] as HTMLButtonElement | undefined)?.focus({ preventScroll: true });
  }

  /** Your account's state in a word or two, for the Profile entry: Guest, ✓ Signed in, or Pick a username. */
  private accountState(): { text: string; cls: 'guest' | 'in' | 'pick' } {
    if (!currentAccount()) return { text: 'Guest', cls: 'guest' };
    return cachedProfile()?.username ? { text: '✓ Signed in', cls: 'in' } : { text: 'Pick a username', cls: 'pick' };
  }

  /**
   * The main menu's top corner (owner, 2026-11-30: Options and Profile as icon buttons, always in view on every window
   * size): Profile (your character's portrait, a dot for the account's state: Guest, signed in, or a username to
   * pick) and Options (a cog). Signed out, where sign-in is offered, Sign in sits beside them. Each button's
   * tooltip is its name for screen readers.
   */
  private profileEntry(): HTMLElement {
    const img = el('img', { alt: '' });
    void this.portraits.get(this.look).then((src) => (img.src = src), () => undefined);
    const state = this.accountState();
    // Your name and the account's state beside the portrait (front-end polish 2): Guest, Signed in or Pick a username.
    const who = el('span', { class: 'badge-who' }, el('b', { class: 'badge-name', textContent: this.displayName }), el('small', { class: `badge-state ${state.cls}`, textContent: state.text.replace(/^✓ /, '') }));
    const badge = el('button', { type: 'button', class: 'player-badge corner-btn panel with-name', id: 'profile-badge', title: `Profile: ${this.displayName} (${state.text}). P, controller Y` }, el('span', { class: 'badge-pic' }, img, el('i', { class: `acct-dot ${state.cls}` })), who);
    badge.setAttribute('aria-label', badge.title);
    badge.addEventListener('click', () => this.go('profile'));
    const options = el('button', { type: 'button', class: 'corner-btn panel', id: 'nav-options', title: 'Options. O, controller ☰' }, lineIcon(COG));
    options.setAttribute('aria-label', options.title);
    options.addEventListener('click', () => this.go('options'));
    const box = el('div', { class: 'profile-entry menu-corner' });
    if (!currentAccount() && signInAvailable()) {
      const signin = el('button', { type: 'button', class: 'cta', id: 'sign-in', textContent: 'Sign in' });
      signin.dataset.tip = 'Optional: a ToshiroPlay account (Google) gets you a username. Playing never needs one.';
      signin.addEventListener('click', () => void signIn());
      box.append(signin);
    }
    box.append(badge, options);
    return box;
  }

  lookName(id: string): string {
    const npc = NPC_LOOKS.find((l) => l.id === id);
    if (npc) return npc.name;
    return getLook(id).name;
  }

  // ---------------------------------------------------------------- match setup (Play)

  /** Scroll positions of the map list and the setup panel, kept across redraws. */
  private mapScroll = 0;
  private setupScroll = 0;
  /** Refreshes the game browser while the Online screen is open. */
  private browserTimer?: number;
  /** The game browser's map filter (kept for this page). */
  private gbMaps: 'all' | 'ours' | 'community' = 'all';
  /**
   * The match setup's rows and folds that are open (by id). Variants and Party presets start as one row each;
   * the Rules tab's folds start open on a desktop (small screens and phones: Rules only).
   */
  private readonly folds = new Set<string>(compactSetup() ? ['setup-rules'] : ['setup-mode', 'setup-rules', 'setup-arsenal']);
  /** The setup's tab that is open (kept while the page is: a match and back leaves it where it was). */
  private setupTab: SetupTab = 'match';
  /** The setup panel, redrawn on every change (the map list stays). */
  private setupPanel: HTMLElement | null = null;
  /** The page it stands on, while Match Setup is the screen (design/matchSetup.ts). */
  private setupView: MatchSetupView | null = null;
  /** The next or previous collection of maps (a controller's LB / RB), while Match Setup is the screen. */
  private stepKind: ((dir: 1 | -1) => void) | null = null;
  /** Change Mode, while it is open over Match Setup (design/modeBrowser.ts). */
  private modePage: ModeBrowser | null = null;
  /** What had the focus in the setup as the line about the next map took its place: it has it again once the map is in. */
  private focusWaits = '';
  /** Start match starts the match with you watching (a bot plays your place). Unticked again once one started. */
  private watching = false;
  /** Start match pressed while its map is still loading: the match starts once, when it is in, unless the player moved on. */
  private readonly starting = startGate<ArcadeMap>({
    start: (m) => void (this.screen === 'play' && this.currentMap() === m && this.start()),
    failed: (m) => this.setStatus(`${m.metadata.name} failed to load`),
  });
  /** Aborted as the screen shown is replaced (go): the signal for listeners a screen puts on document or window. */
  private screenGone = new AbortController();
  /** The saved setup loaded last (its name), to show whether the setup still matches it. */
  private setupName: string | null = lastSetup();
  /** The map list's mode tab and search (this visit) and its sort, view and favourites (kept). */
  /** The map list's tab: all maps, your own, the featured, the ones played last, your favourites, or the Community Picks (docs/COMMUNITY_MAPS.md). */
  private mapTab: MapTab = 'all';
  /** The category tab picked (null: All maps; shared map/categories.ts), kept while the page is. */
  private mapCat: MapCategoryTab | null = null;
  private mapQuery = '';
  private readonly browse = loadBrowsePrefs();
  /** Even teams: a bot added or taken away changes every team alike (shown on while the teams are the same size). */
  private evenTeams = true;
  /** Start match plays offline, or hosts the match online: listed in the game browser (with a hub) and a join code; friends who join take bots' places. */
  private hostOnline = false;
  /** Why the last change to the players stopped short (a limit), shown until the next change. */
  private stopped: string | null = null;
  /** A line for the menu's status as it next shows (the last setup's map was retired: unlistedMapNotice). */
  private notice: string | null = null;
  /** The fit check's details are showing. */
  private fitOpen = false;

  private currentMap(): ArcadeMap {
    if (this.pause) return this.pause.entry;
    return this.maps.find((m) => m.key === this.setup.map) ?? this.maps[0]!;
  }

  /** The maps Match Setup lists (grid, categories, counts, search, the map select): never a retired or training map. */
  private listedMaps(): ArcadeMap[] {
    return this.maps.filter((m) => isListedMap({ key: m.key, own: m.group === OWN_GROUP, community: m.group === PICK_GROUP }));
  }

  /** Load the map Play opens on (main.ts asks while the menu is idle), so the setup panel and Start don't wait for it. */
  preloadCurrentMap(): Promise<unknown> {
    return this.currentMap().load().catch(() => undefined);
  }

  /** The most players this device runs, and how its limit is named ("24 per team is this computer's limit"). */
  private device(): { max: number; name: string } {
    if (this.pause) return { max: this.pause.max, name: 'this match' };
    return { max: deviceMaxPlayers(), name: couchSeats() > 2 ? 'three or four on one screen' : isTouchDevice() ? 'this device' : 'this computer' };
  }

  private pickMap(key: string): void {
    const m = this.maps.find((x) => x.key === key);
    if (!m) return;
    // Another map: every setting back to that map's own (owner, 2026-12-14), the mode kept where it plays it; the same
    // map picked again keeps what was set.
    if (key !== this.setup.map) {
      // A map with match defaults (MapMaker's Match defaults, v78) starts from them: its mode (owner, 2026-12-15, 1a: over
      // the mode carried from the last map), names, colours, bots, score and time; its skill unless the player's first
      // matches make the bots easy (followSkill; owner, 2026-12-15, 3b).
      const defaults = m.map?.matchDefaults ?? m.defaults;
      this.setup = mapDefaultSetup(key, m.modes, m.bots, 'normal', this.setup.mode, defaults, this.device().max);
      this.evenTeams = !this.setup.teams || this.setup.teams.every((n) => n === this.setup.teams![0]);
      if (!this.pause) this.followSkill();
    }
    this.stopped = null;
  }

  /** Change the setup, remember it and redraw the panel. `stopped`: why the change stopped short of what was asked (a limit). */
  private change(f: (s: ArcadeSetup) => void, stopped: string | null = null): void {
    f(this.setup);
    // Score and time that follow the size: stored as what they'll play (the setup saves as it reads).
    const map = this.currentMap().map;
    if (map) this.setup = withSetupLimits(this.setup, map, playerCap(this.setup.mode, map, this.device().max).max);
    this.stopped = stopped;
    this.saveSetup();
    this.refreshSetup();
  }

  /** A party preset on another map (Fireteams on a map with room for squads): the map loaded, picked, then the preset. */
  private async partyOnMap(p: (typeof PARTY_PRESETS)[number], entry: ArcadeMap): Promise<void> {
    let map: MapDocument;
    try {
      map = await entry.load();
    } catch {
      return this.setStatus(`${entry.metadata.name} failed to load`);
    }
    if (this.screen !== 'play') return;
    this.pickMap(entry.key);
    const next = applyParty(p, this.setup, map, entry.modes, { deviceMax: this.device().max, pickPlayers: entry.bots + 1 });
    if (!next) return;
    if (next.teams) this.evenTeams = next.teams.every((n) => n === next.teams![0]);
    this.setup = next;
    this.saveSetup();
    this.setupScroll = 0;
    this.go('play');
  }

  /** A new setup in place of the old one (a variant, a party preset), remembered and drawn. */
  private replaceSetup(next: ArcadeSetup): void {
    this.setup = next;
    this.change(() => undefined);
  }

  /** A team layout or player count from a preset or a suggestion: Even teams follows whether its teams are matched. */
  private applyLayout(patch: Partial<ArcadeSetup>): void {
    if (patch.teams) this.evenTeams = patch.teams.every((n) => n === patch.teams![0]);
    this.change((x) => {
      Object.assign(x, patch);
      if (patch.teams && x.playerTeam !== undefined && x.playerTeam >= patch.teams.length) x.playerTeam = patch.teams.length - 1;
    });
  }

  /** F in Match Setup: the Filter maps window (when the map list is showing and no window is open already). */
  private openMapFilter(): void {
    const b = document.getElementById('map-filter');
    if (b && b.offsetParent !== null && !document.querySelector('dialog[open]')) b.click();
  }

  /** Another of the setup's tabs, from its top. */
  private showSetupTab(tab: SetupTab): void {
    if (tab === this.setupTab) return;
    this.setupTab = tab;
    this.refreshSetup();
    // (While the map loads there is no body in the page: the tab begins at its top once it is in.)
    this.setupScroll = 0;
    const body = (this.pause?.root ?? this.setupPanel)?.querySelector<HTMLElement>('.setup-body');
    if (body) body.scrollTop = 0;
  }

  /** Open or close one of the setup's rows (Variants, Party presets): small screens keep one open at a time, a desktop both if you like. */
  private toggleRow(id: (typeof SETUP_ROWS)[number]): void {
    const opening = !this.folds.has(id);
    if (opening && compactSetup()) for (const s of SETUP_ROWS) this.folds.delete(s);
    if (opening) this.folds.add(id);
    else this.folds.delete(id);
    this.refreshSetup();
    // Opened: scroll down so its settings show, as far as they fit, never past its head.
    const body = this.setupPanel?.querySelector<HTMLElement>('.setup-body');
    const sec = document.getElementById(id);
    if (!opening || !body || !sec) return;
    const b = body.getBoundingClientRect();
    const r = sec.getBoundingClientRect();
    if (r.bottom > b.bottom) body.scrollTop += Math.max(0, Math.min(r.bottom - b.bottom, r.top - b.top));
    this.setupScroll = body.scrollTop;
  }

  private refreshSetup(): void {
    const p = this.pause;
    if (p) {
      const focus = document.activeElement?.id;
      this.fillSetup(p.root);
      if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
      return p.onChange(this.setup);
    }
    if (!this.setupPanel?.isConnected) return void this.go('play');
    this.setupScroll = this.setupPanel.querySelector('.setup-body')?.scrollTop ?? this.setupScroll;
    // Keep the keyboard where it was (a stepper's +, a tab) across the redraw, and across a map that has to load first.
    const on = document.activeElement;
    const focus = (on === document.body ? this.focusWaits : on?.id) ?? '';
    this.focusWaits = this.currentMap().map ? '' : focus;
    this.fillSetup(this.setupPanel);
    if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
  }

  private setMode(m: GameMode): void {
    this.change((s) => {
      // Breakthrough's time is each sector's, not the match's: going to or from it, the time follows the suggestion too.
      if (m === 'core.breakthrough' || s.mode === 'core.breakthrough') s.timeAuto = true;
      s.mode = m;
      // A score set for another mode means nothing in this one: it follows the suggestion again (a time set by hand stays).
      s.scoreLimit = BASE_RULES[m].scoreLimit;
      s.scoreAuto = true;
    });
  }

  /**
   * Change Mode (design/modeBrowser.ts, fetched as the pointer or the focus comes to its button): a page over Match Setup with
   * every mode. One the map picked can't play takes the match to a map that can, as picking that map does: its own settings.
   */
  private changeMode(): void {
    this.starting.leave();
    const opened = ({ modeBrowser }: typeof import('./design/modeBrowser.ts')) => {
      const view = this.setupView;
      // (Moved on while it loaded: another screen, another window.)
      if (this.root.hidden || this.screen !== 'play' || !view || document.querySelector('dialog[open]')) return;
      const { cards } = view.list;
      // (One just shut goes now: the browser says so of it only with the next picture it draws, and that is none of the new one's.)
      view.root.querySelector('#mode-browser')?.remove();
      const own: ModeBrowser = modeBrowser({
        host: view.root,
        home: () => this.go('home'),
        player: this.player(),
        mode: this.setup.mode,
        map: this.currentMap(),
        // (The community's maps keep to their own list, here as in the map list's counts.)
        maps: this.listedMaps().filter((m) => m.group !== PICK_GROUP),
        open: (m) => !this.hostLock(m),
        lock: (m) => this.unlockLock('mode', m),
        about: (m) => MODE_TIPS[m] ?? MODE_LINES[m],
        take: (mode, map) => {
          if (map.key !== this.setup.map) {
            this.setup = { ...this.setup, mode };
            this.pickMap(map.key);
            lightTile(cards, [...cards.querySelectorAll<HTMLElement>('.map-card')].find((t) => t.dataset.map === map.key) ?? null, true);
          }
          // (A map may name another mode for its matches: the one chosen here goes.)
          if (this.setup.mode !== mode) return this.setMode(mode);
          this.saveSetup();
          this.refreshSetup();
        },
        closed: () => {
          if (this.modePage !== own) return;
          this.modePage = null;
          // (The browser gives the focus back to the button; not where a press never gave it any, nor while the next map loads.)
          if (document.activeElement !== document.body) return;
          const button = document.getElementById('change-mode');
          if (button) button.focus({ preventScroll: true });
          else this.focusWaits = 'change-mode';
        },
      });
      this.modePage = own;
    };
    import('./design/modeBrowser.ts').then(opened, () => this.setStatus('Change Mode did not load: check your connection and try again.'));
  }

  /** Who plays, for a screen's header (design/parts.ts): your picture, name and level. It opens Profile. */
  private player(): PlayerOptions {
    return { name: this.displayName, level: levelOf(careerXp(myCareer().career)).level, picture: this.portraits.get(this.look), open: () => this.go('profile') };
  }

  /**
   * Match Setup (design/matchSetup.ts lays it out as the owner's pictures do): the map picked and the maps to pick from,
   * the setup beside them. Here: which maps are listed (their collection, the lists, the filters, the search, the sort),
   * what a pick does, and the setup itself (fillSetup).
   */
  private arcade(): HTMLElement {
    // (The glow on the map picked is dimmer with Reduce flashing on where today's cards stand: style.css, html.calm.)
    watchCalm();
    const flipFavourite = (key: string) => {
      const on = !this.browse.favs.includes(key);
      this.browse.favs = on ? [...this.browse.favs, key] : this.browse.favs.filter((k) => k !== key);
      saveBrowsePrefs(this.browse);
      view.star(key, on);
    };
    const view = matchSetup({
      home: () => this.go('home'),
      back: { label: 'Home', tip: `Back to ${this.backTarget()} (Esc)`, go: () => this.back() },
      player: this.player(),
      character: { name: this.lookName(this.look), picture: this.portraits.get(this.look), open: () => this.go('characters') },
      tabs: SETUP_TABS.map(([id, label]) => ({ id, label, pane: SETUP_PANES[id] })),
      tab: () => this.setupTab,
      openTab: (t) => this.showSetupTab(t),
      redraw: () => this.refreshSetup(),
      gone: this.screenGone.signal,
      scroll: { at: () => this.setupScroll, to: (y) => (this.setupScroll = y) },
      folds: { open: (id) => this.folds.has(id), set: (id, open) => void (open ? this.folds.add(id) : this.folds.delete(id)) },
      query: this.mapQuery,
      favourite: { on: (key) => this.browse.favs.includes(key), flip: flipFavourite },
    });
    const { search, filter, count, cards, searchable } = view.list;
    // Picking a map redraws the setup only: the list stays where it was.
    cards.classList.toggle('list', this.browse.view === 'list');
    cards.addEventListener('scroll', () => (this.mapScroll = cards.scrollTop), { passive: true });
    requestAnimationFrame(() => (cards.scrollTop = this.mapScroll));

    // ---- which maps are listed: the search on the heading's line; everything else in the Filter window (a collection, one
    // of the player's lists, the game modes, the categories, the sort, grid or list)
    const used = MENU_MODES.filter((g) => this.listedMaps().some((m) => m.group !== PICK_GROUP && m.modes.includes(g)));
    // The Community list: when the hub has any Community Picks (players' maps that earned it by being played).
    const picks = this.maps.some((m) => m.group === PICK_GROUP);
    const mine = this.maps.some((m) => m.group === OWN_GROUP);
    if (this.mapTab === 'picks' && !picks) this.mapTab = 'all';
    // (Featured is a sort now, not a list.)
    if (this.mapTab === 'featured') this.mapTab = 'all';
    // (A mode no map here plays any more can't stay ticked.)
    this.browse.modes = this.browse.modes.filter((g) => used.includes(g));
    const playsTicked = (m: { modes: readonly GameMode[] }) => !this.browse.modes.length || this.browse.modes.some((g) => m.modes.includes(g));
    const catOf = (m: ArcadeMap) => ({ category: m.metadata.category, own: m.group === OWN_GROUP, community: m.group === PICK_GROUP });
    const kindOf = (m: ArcadeMap) => ({ modes: m.modes, maxPlayers: m.metadata.recommendedPlayers.max, own: m.group === OWN_GROUP, community: m.group === PICK_GROUP });
    const kindCount = (k: SetupKind) => (k === 'story' ? CAMPAIGN.sectors.length : this.listedMaps().filter((m) => inSetupKind(kindOf(m), k)).length);
    let catCounts: { counts: ReadonlyMap<string, number>; total: number } = { counts: new Map(), total: 0 };
    const redraw = (fromTop = true) => {
      if (fromTop) this.mapScroll = cards.scrollTop = 0;
      saveBrowsePrefs(this.browse);
      drawCards();
      filterWindow.refresh();
    };
    const pickKind = (k: SetupKind) => {
      if (k === this.browse.kind) return;
      this.browse.kind = k;
      // (Your own and the community's maps are in All only.)
      if (k !== 'custom' && (this.mapTab === 'mine' || this.mapTab === 'picks')) this.mapTab = 'all';
      redraw();
    };
    this.stepKind = (dir) => {
      const order = Object.keys(KIND_LABEL) as SetupKind[];
      pickKind(order[(order.indexOf(this.browse.kind) + dir + order.length) % order.length]!);
    };

    // The Filter window (design/mapFilter.ts): what there is to pick, and what a pick does.
    const filterWindow = mapFilter({
      host: () => view.root,
      collections: (bar) => drawKindTabs(bar, { kind: this.browse.kind, counts: kindCount, onPick: pickKind }),
      categories: (bar) => drawCategoryTabs(bar, { filter: this.mapCat, counts: catCounts.counts, total: catCounts.total, onPick: (f) => ((this.mapCat = f), redraw()) }),
      // Mine, Favourites and Recent: one at a time, a second press back to every map in the collection.
      lists: () => MAP_TABS.filter(([t]) => t !== 'picks' || picks).map(([t, label, tip]) => ({
        id: t,
        label,
        tip,
        on: t === this.mapTab,
        press: () => {
          this.mapTab = this.mapTab === t ? 'all' : t;
          // Your own maps and the community's are in All only: Mine and Community show them there.
          if (this.mapTab === 'mine' || this.mapTab === 'picks') this.browse.kind = 'custom';
          redraw();
        },
      })),
      modes: used.map((g) => ({ id: g, label: MODE_LABEL[g], maps: this.listedMaps().filter((m) => m.group !== PICK_GROUP && m.modes.includes(g)).length })),
      ticked: () => this.browse.modes,
      tick: (modes) => ((this.browse.modes = modes), redraw()),
      sort: { options: [['featured', 'Featured first'], ['name', 'A–Z'], ['size', 'Size'], ['favs', 'Favourites first']], now: () => this.browse.sort, pick: (v) => ((this.browse.sort = v), redraw(false)) },
      view: {
        options: [['grid', 'Grid'], ['list', 'List']],
        now: () => this.browse.view,
        pick: (v) => {
          this.browse.view = v;
          cards.classList.toggle('list', v === 'list');
          redraw(false);
        },
      },
      story: () => this.browse.kind === 'story',
      state: () => ({ maps: cards.querySelectorAll('.map-card').length, on: filters() }),
      clear: () => {
        this.browse.modes = [];
        this.browse.kind = 'custom';
        this.mapCat = null;
        this.mapTab = 'all';
        redraw();
      },
    });
    filter.addEventListener('click', () => filterWindow.open());
    search.addEventListener('input', () => {
      this.mapQuery = search.value;
      drawCards();
    });

    // ---- the maps listed: a tile each (design/parts.ts), picked with a press
    const filters = () => this.browse.modes.length + (this.mapCat ? 1 : 0) + (this.mapTab === 'all' ? 0 : 1) + (this.browse.kind === 'custom' ? 0 : 1);
    let storyRows: typeof import('./setupSectors.ts') | null = null;
    const drawCards = () => {
      const current = this.currentMap();
      const lazy = lazyPlans(cards);
      const q = this.mapQuery.trim().toLowerCase();
      const favs = new Set(this.browse.favs);
      const kind = this.browse.kind;
      const listed = this.listedMaps();
      const n = filters();
      filter.classList.toggle('on', n > 0);
      filter.setAttribute('aria-label', n ? `Filter maps: ${n} on` : 'Filter maps');
      filter.title = `Filter maps${n ? ` (${n} on)` : ''}: collections, your lists, game modes, categories and sort (${keyFor('menuFilter')})`;
      cards.classList.toggle('story', kind === 'story');
      // Picks a map: its tile lit, the setup redrawn for it.
      const pick = (m: ArcadeMap, tile: HTMLElement | null) => {
        this.starting.leave();
        this.pickMap(m.key);
        this.saveSetup();
        lightTile(cards, tile);
        // A list filtered to one mode already picked it: that one, when the map plays it.
        const only = tile && this.browse.modes.length === 1 ? this.browse.modes[0]! : null;
        if (only && m.modes.includes(only) && this.setup.mode !== only) this.setMode(only);
        this.refreshSetup();
      };
      const tileFor = (m: ArcadeMap, badge?: string): HTMLElement => {
        const lock = this.hostLock(m);
        const src = pictureSource(m, isBuiltInEntry(m), true);
        // (Its picture once the tile nears the view; a map without one shows its plan.)
        const thumbs = src ? null : mapThumbs(m, false);
        const picture = src ? el('img', { alt: '', loading: 'lazy', decoding: 'async', src }) : thumbs!.plan;
        if (thumbs) picture.classList.add('d-plan');
        const tile = mapTile({
          key: m.key,
          name: m.metadata.name,
          picture,
          on: m.key === current.key,
          badge,
          note: !m.group && FEATURED_MAPS.includes(m.key) ? 'Featured' : undefined,
          // A Story map not won, or one still to unlock (net/unlocks.ts): how it opens, on the tile itself.
          lock: lock ? { why: lock, how: (m.group ? null : this.lockHint('map', m.key)) ?? 'Win it in Story' } : null,
          favourite: { on: favs.has(m.key), flip: () => flipFavourite(m.key) },
          pick: (t) => pick(m, t),
        });
        // (Watched once it is in the list: the caller appends it.)
        if (thumbs) queueMicrotask(() => lazy(tile, thumbs.draw));
        return tile;
      };
      searchable(kind !== 'story');
      if (kind === 'story') {
        count.textContent = `${CAMPAIGN.sectors.length} sector${CAMPAIGN.sectors.length === 1 ? '' : 's'}`;
        // Its own chunk, the first time (the menu's first download stays under budget).
        const fill = (mod: typeof import('./setupSectors.ts')) =>
          this.browse.kind === 'story' &&
          mod.drawStoryRows(cards, {
            card: (key, note) => {
              const m = listed.find((x) => x.key === key && !x.group);
              return m ? tileFor(m, note?.startsWith('Locked') ? undefined : note) : null;
            },
            pickConvergence: (c) => {
              const first = listed.find((x) => x.key === c.maps[0] && !x.group);
              if (!first) return;
              pick(first, null);
              drawCards();
            },
            name: (key) => listed.find((x) => x.key === key)?.metadata.name ?? key,
          });
        if (storyRows) fill(storyRows);
        else {
          cards.replaceChildren(el('p', { class: 'd-note d-none', textContent: 'Loading the sectors…' }));
          void import('./setupSectors.ts').then((mod) => {
            storyRows = mod;
            if (cards.isConnected && this.browse.kind === 'story') drawCards();
          });
        }
        return;
      }
      const built = listed.filter((m) => inSetupKind(kindOf(m), kind)).map((m, i) => ({ m, i }));
      // (Mine, Favourites, Recent and the categories narrow any collection.)
      const tab = this.mapTab;
      const recent = this.browse.recent;
      const cat = this.mapCat;
      const inTab = (m: (typeof this.maps)[number]) =>
        tab === 'picks' ? m.group === PICK_GROUP : m.group !== PICK_GROUP && (tab === 'all' || (tab === 'mine' ? m.group === OWN_GROUP : tab === 'featured' ? !m.group && FEATURED_MAPS.includes(m.key) : tab === 'recent' ? recent.includes(m.key) : favs.has(m.key)));
      // The maps the tab, the mode filter and the search leave; Custom also takes the community maps (Community Picks) under
      // All maps, which leaves them to their own tab (so with picks on the hub, Custom counts them beyond All maps' total).
      const found = (m: ArcadeMap) => !q || m.metadata.name.toLowerCase().includes(q) || m.blurb.toLowerCase().includes(q) || m.modes.some((x) => MODE_LABEL[x].toLowerCase().includes(q));
      const base = built.filter(({ m }) => (inTab(m) || (tab === 'all' && m.group === PICK_GROUP)) && playsTicked(m) && found(m));
      const plain = base.filter(({ m }) => inTab(m));
      catCounts = { counts: categoryCounts(base.map(({ m }) => catOf(m))), total: plain.length };
      const shown = cat ? base.filter(({ m }) => inMapCategory(catOf(m), cat)) : plain;
      const rank = (key: string) => {
        const f = FEATURED_MAPS.indexOf(key);
        return f < 0 ? FEATURED_MAPS.length : f;
      };
      const by = this.browse.sort;
      // Your own maps stay under their heading after the built-in ones, whatever the sort.
      shown.sort((a, b) =>
        // Recent: newest first, whatever the sort.
        (tab === 'recent' ? recent.indexOf(a.m.key) - recent.indexOf(b.m.key) : 0) ||
        (a.m.group ?? '').localeCompare(b.m.group ?? '') ||
        (by === 'favs' ? Number(favs.has(b.m.key)) - Number(favs.has(a.m.key)) : 0) ||
        (by === 'featured' || by === 'favs' ? rank(a.m.key) - rank(b.m.key) : 0) ||
        (by === 'size' ? a.m.metadata.recommendedPlayers.max - b.m.metadata.recommendedPlayers.max : 0) ||
        (by === 'name' ? a.m.metadata.name.localeCompare(b.m.metadata.name) : a.i - b.i),
      );
      // How many are listed, of how many: every map here, but the community's (they have their own list).
      const all = tab === 'picks' ? listed.filter((m) => m.group === PICK_GROUP).length : listed.filter((m) => m.group !== PICK_GROUP).length;
      count.textContent = shown.length === all ? `${all} map${all === 1 ? '' : 's'}` : `${shown.length} of ${Math.max(all, shown.length)}`;
      cards.replaceChildren();
      let group: string | undefined;
      for (const { m } of shown) {
        if (m.group !== group) {
          group = m.group;
          if (group) cards.append(el('h4', { class: 'd-group map-group', textContent: group === PICK_GROUP ? 'Community Picks' : `${group} maps` }));
        }
        // Community maps say so on the tile (docs/COMMUNITY_MAPS.md; owner: a clear "Community map" label).
        cards.append(tileFor(m, m.group === PICK_GROUP ? 'Community map' : undefined));
      }
      const none = q
        ? `No maps match "${this.mapQuery.trim()}".`
        : cat === 'custom'
          ? 'No maps here yet: your own MapMaker maps and the community maps on the server show here.'
          : cat
            ? 'No maps here under this category.'
        : tab === 'picks'
          ? 'No Community Picks yet.'
          : tab === 'recent' && !recent.length
            ? 'No maps played yet: the ones you play show here, newest first.'
            : tab === 'mine' && !mine
              ? 'No maps of your own yet: the maps you save in MapMaker show here.'
            : tab === 'favs' && !favs.size
              ? 'No favourites yet: the star on a map card keeps it here.'
              : this.browse.modes.length
                ? 'No maps here play the game modes ticked in Filter maps.'
                : 'No maps here.';
      if (!shown.length) cards.append(el('p', { class: 'd-note d-none map-empty', textContent: none }));
    };
    drawCards();
    this.setupView = view;
    this.setupPanel = view.panel;
    this.fillSetup(view.panel);
    return view.root;
  }

  /**
   * The setup panel: Match Setup's, and the pause menu's Host tab's (pauseSetup). One logic: setupParts works out what
   * each row says and what its control does; a layout puts the parts on the page: the design's for Match Setup
   * (design/matchSetup.ts), today's for the pause menu (todaySetup).
   */
  private fillSetup(panel: HTMLElement): void {
    const current = this.currentMap();
    const map = current.map;
    const view = this.pause ? null : this.setupView;
    if (!map) {
      // A built-in map still loading (usually already in: the menu fetches the current one while idle).
      if (view) view.loading(current, isBuiltInEntry(current));
      else panel.replaceChildren(el('p', { class: 'setup-sub', textContent: `Loading ${current.metadata.name}…` }));
      void current.load().then(
        () => panel.isConnected && this.currentMap() === current && this.refreshSetup(),
        () => this.setStatus(`${current.metadata.name} failed to load`),
      );
      return;
    }
    if (!view) return this.todaySetup(panel, this.setupParts(current, map, TODAYS_KIT));
    const p = this.setupParts(current, map, DESIGN_KIT);
    view.draw(p, isBuiltInEntry(current), this.footParts(setupPlayers(this.setup, map, p.cap.max)), this.besides(p));
  }

  /**
   * The setup as it stands, in named parts: what it plays (who, how long, whether it fits), then every setting with its
   * name, its tip, its control (id and handler included), whether it was changed and why it can't be used here. `ui`
   * draws the steppers, choices and switches in the layout's own look. Nothing is laid out here, so no layout can say or
   * do something else than another.
   */
  private setupParts(current: ArcadeMap, map: MapDocument, ui: SetupKit) {
    const s = this.setup;
    const family = setupFamily(s.mode);
    const team = family === 'teams';
    const coop = family === 'squad';
    const forts = s.mode === 'core.forts';
    const breakthrough = s.mode === 'core.breakthrough';
    const dev = this.device();
    // What this setup plays here: at most what this device runs, and everyone at this screen, however few it was kept with.
    const cap = playerCap(s.mode, map, dev.max);
    const here = couchSeats();
    const full = { ...s, bots: Math.max(s.bots, here - 1) };
    const players = setupPlayers(full, map, cap.max);
    const sizes = team ? setupTeams(s, map, cap.max) : [];
    const pickPlayers = current.bots + 1;
    const fit = setupFit(full, map, { deviceMax: dev.max, device: dev.name, pickPlayers });
    // Score and time: the suggestion for this size, or the player's own.
    const lim = setupLimits(s, map, cap.max);

    // ---- what it plays, in a line (people apart from bots, how long, the caps), and what is known about its map
    const rec = map.metadata.recommendedPlayers;
    const spawnCount = map.entities.filter((e) => e.kind === 'spawn').length;
    const made = `Made for ${rec.min}–${rec.max} players; ${spawnCount} spawn points.`;
    // Breakthrough: up to each sector's time, for each round.
    const btLength = breakthrough ? Math.max(1, breakthroughSectors(map).length) * lim.minutes * (s.btSwap ? 2 : 1) : 0;
    const length = coop ? (s.mode === 'core.zombies' || s.mode === 'core.horde' ? 'Until the last wave' : 'Mission') : forts ? `~${Math.round((s.fortCycles ?? 1) * ((s.fortBuild ?? 2.5) + (s.fortCombat ?? 5)))} min` : breakthrough ? `up to ${btLength} min` : lim.minutes ? `~${lim.minutes} min` : 'No time limit';
    // The weapon set in play, when it isn't Standard (the map's default or the setup's own; none with fixed weapons).
    const factSet = s.spears || s.discs || s.mode === 'core.discs' ? null : getWeaponSet(matchWeaponSet({ weaponSet: s.weaponSet }, map));
    const facts = el(
      'div',
      { class: 'setup-facts', id: 'setup-summary' },
      el('span', { class: 'fact-players', title: `Made for ${rec.min}–${rec.max} players. Bots fill every place you don't.` }, setupSummary(full, map, here, cap.max)),
      el('span', { class: 'fact-time', title: coop ? 'Ends through the mission' : 'How long it runs' }, length),
      // The mode, in the header that stays while the setup scrolls: a phone only (style.css; docs/MOBILE_AUDIT.md,
      // proposal 11), where the mode tiles scroll out of sight.
      el('span', { class: 'fact-mode', id: 'setup-mode-fact', title: MODE_LABEL[s.mode] }, MODE_SHORT[s.mode]),
      // The mode's player caps on this map (MapMaker's, else from its size and spawn points).
      ...(coop ? [] : [((c) => el('span', { class: 'fact-caps', id: 'setup-caps', title: `${MODE_LABELS[s.mode]} on this map: ${c.recommended} players recommended, ${c.max} at most${c.auto ? ' (worked out from its size and spawn points)' : " (set in the map's properties)"}.` }, capsLine(c)))(mapPlayerCaps(map, s.mode))]),
      ...(factSet && factSet.id !== 'standard' ? [el('span', { class: 'fact-weapons', id: 'setup-weapons-fact', title: `${factSet.blurb} (${s.weaponSet === undefined ? "the map's default" : 'your choice'}; ${this.pause ? 'Advanced rules → Weapons' : 'Rules → Weapons, pickups & vehicles'})` }, `${factSet.name} weapons`)] : []),
    );

    // ---- the fit: its chip, and its details: everything when opened; a real problem shows in red either way
    const toggleFit = () => {
      this.fitOpen = !this.fitOpen;
      this.refreshSetup();
    };
    const fixLayout = (fix: { teams?: number[]; players?: number }) => this.applyLayout(fix.teams ? { teams: [...fix.teams] } : { bots: Math.max(0, (fix.players ?? 1) - 1) });
    const fitShown = this.fitOpen ? fit.items : fit.items.filter((i) => i.level === 'problem');
    // (A big match: how it is drawn is what most helps it run.)
    const graphics: SetupRow | null = players > BIG_MATCH
      ? {
          label: 'Graphics',
          tip: 'Low: no shadows or post effects, the fastest. Saved for every match (Options has the rest: render scale, frame cap).',
          control: ui.choice(GRAPHICS_QUALITIES.map((q): ChoiceOption<GraphicsQuality> => [q, q[0]!.toUpperCase() + q.slice(1)]), loadGraphicsQuality(), (v) => {
            saveGraphicsQuality(v);
            this.refreshSetup();
          }, 'arcade-graphics'),
        }
      : null;
    const fitBlock = this.pause && fitShown.length
      ? [el('div', { class: `fit-details ${fit.level}`, id: 'setup-fit-details' }, fitList(fitShown, fixLayout, 'setup-fit-list', graphics && this.fitOpen ? { performance: settingRow(graphics.label, graphics.tip, graphics.control) } : {}))]
      : [];

    // ---- the modes this map plays (owner, 2026-11-11: "don't show the map modes a map can't play": a map not built for
    // a mode needs no line saying so)
    const modes = current.modes.map((m) => {
      // A mode still to unlock (net/unlocks.ts): shown with its padlock and how to earn it; picking it says so.
      const lock = this.lockHint('mode', m);
      return {
        mode: m,
        on: m === s.mode,
        lock,
        tip: lock ? `${this.unlockLock('mode', m)} (Joining a match playing it works.)` : (MODE_TIPS[m] ?? MODE_LINES[m]),
        pick: () => (lock ? this.setStatus(this.unlockLock('mode', m)!) : m !== this.setup.mode && this.setMode(m)),
      };
    });
    // Variants: on/off, from SETUP_VARIANTS (a new variant is data there, not UI here).
    const variants = variantStates(s, map, current.modes).map((v) => ({ ...v, press: () => !v.disabled && this.replaceSetup(setVariant(this.setup, v.variant.id, !v.on)) }));

    // ---- what wins: the score and the time (following the match's size until set by hand: `custom`), then the mode's own
    // key settings (`own`); the rest of its settings are with the rules
    const scoreRow = SCORE_ROW[s.mode] ?? { label: 'Score limit', step: 5, min: 5, max: 500 };
    // Kills and points step by more as they grow (5, 10, 50, 100): a big match's 500 is a few presses away.
    const scoreBy = scoreRow.step === 5 ? scoreStep(lim.scoreLimit) : scoreRow.step;
    const win: { label: string; tip: string; control: HTMLElement; custom?: boolean; own?: boolean }[] = [];
    if (breakthrough) {
      // Breakthrough wins by sectors: the attackers' reinforcements, each sector's time, and a second round with the sides swapped.
      win.push(
        { label: 'Reinforcements', tip: "Respawns per attacker: the attackers' pool is this times their team, topped up by half as much for each sector taken; once it's spent, the fallen stay down. Defenders respawn without end. It follows the match's size until you change it.", control: ui.stepper({ value: lim.scoreLimit, min: 1, max: BREAKTHROUGH_POOL_MAX, id: 'arcade-score', label: 'reinforcements per attacker', onChange: (v) => this.change((x) => ((x.scoreLimit = v), (x.scoreAuto = false))) }), custom: !lim.auto.score },
        { label: 'Sector time', tip: "Minutes each sector puts on the clock (taking one adds the next one's). The defenders win when it runs out. It follows the match's size until you change it.", control: ui.stepper({ value: lim.minutes, min: 1, max: 15, id: 'arcade-minutes', fmt: (v) => `${v} min`, onChange: (v) => this.change((x) => ((x.minutes = v), (x.timeAuto = false))) }), custom: !lim.auto.time },
        { label: 'Second round', tip: 'A second round with the sides swapped: the team that took more sectors wins, then the one that took its last with more time left.', control: ui.choice([['off', 'One round'], ['on', 'Swap sides']], s.btSwap ? 'on' : 'off', (v) => this.change((x) => (x.btSwap = v === 'on' || undefined)), 'arcade-bt-swap'), own: true },
      );
    } else if (!coop) {
      win.push({ label: scoreRow.label, tip: "The match ends when someone reaches this. It follows the match's size (players and bots) until you change it.", control: ui.stepper({ value: lim.scoreLimit, min: scoreRow.min, max: scoreRow.max, step: scoreBy, id: 'arcade-score', label: scoreRow.label.toLowerCase(), onChange: (v) => this.change((x) => ((x.scoreLimit = v), (x.scoreAuto = false))) }), custom: !lim.auto.score });
      if (!forts) win.push({ label: 'Time limit', tip: "When time runs out the highest score wins. ∞: no limit. It follows the match's size until you change it.", control: ui.stepper({ value: lim.minutes, min: 0, max: 60, id: 'arcade-minutes', fmt: (v) => (v ? `${v} min` : '∞'), onChange: (v) => this.change((x) => ((x.minutes = v), (x.timeAuto = false))) }), custom: !lim.auto.time });
    }
    const flagReturn = () => ui.stepper({ value: s.flagReturn ?? 30, min: 5, max: 120, step: 5, id: 'arcade-flag-return', fmt: (v) => `${v} s`, onChange: (v) => this.change((x) => (x.flagReturn = v === 30 ? undefined : v)) });
    const FLAG_TIP = 'Seconds a dropped flag lies before it goes home on its own.';
    if (s.mode === 'core.ctf') win.push({ label: 'Flag return', tip: FLAG_TIP, control: flagReturn(), own: true });
    if (s.mode === 'core.koth') win.push({ label: 'Hill moves', tip: 'Seconds before the hill moves to the next spot.', control: ui.stepper({ value: s.hill ?? 60, min: 15, max: 300, step: 15, id: 'arcade-hill', fmt: (v) => `${v} s`, onChange: (v) => this.change((x) => (x.hill = v === 60 ? undefined : v)) }), own: true });
    // Fireteams (the variant): its squad size, the leader included.
    if (s.fireteams && fireteamMode(s.mode)) win.push({ label: 'Squad size', tip: 'Players in each fireteam, its leader included: you and your bots, and every bot-led squad filling the teams.', control: ui.choice([['4', '4'], ['5', '5'], ['6', '6']], String(s.squadSize ?? DEFAULT_FIRETEAM_SIZE), (v) => this.change((x) => (x.squadSize = Number(v) === DEFAULT_FIRETEAM_SIZE ? undefined : Number(v))), 'arcade-squad-size'), own: true });
    if (forts) {
      win.push(
        { label: 'Build phase', tip: 'Minutes to build before the barrier drops.', control: ui.stepper({ value: s.fortBuild ?? 2.5, min: 1, max: 6, step: 0.5, id: 'arcade-fort-build', fmt: (v) => `${v} min`, onChange: (v) => this.change((x) => (x.fortBuild = v)) }), own: true },
        { label: 'Combat phase', tip: 'Minutes of Capture the Flag after each build phase.', control: ui.stepper({ value: s.fortCombat ?? 5, min: 2, max: 20, id: 'arcade-fort-combat', fmt: (v) => `${v} min`, onChange: (v) => this.change((x) => (x.fortCombat = v)) }), own: true },
      );
    }
    const sizeText = team && sizes.length <= 4 ? sizes.join('v') : `${players} players`;
    const limitsLine = coop ? [] : this.limitsLine(s.mode, lim, { score: true, time: !forts }, sizeText);
    // Set by hand: the suggestion in short ("120 · 15 min"), and the way back to it.
    const byHand = !coop && (!lim.auto.score || (!forts && !lim.auto.time));
    const suggested = byHand ? { words: [`${lim.suggested.scoreLimit}`, ...(forts ? [] : [lim.suggested.minutes ? `${lim.suggested.minutes} min` : 'no time limit'])].join(' · '), size: sizeText, back: () => this.followSize() } : null;

    // How it ends, in words: "120 points", "15 min".
    const ends = coop ? [length] : limitsText(s.mode, lim, { score: true, time: !forts }).split(', ');

    // ---- sizes worked out for this map and device (any change makes it Custom), and the party bundles
    const presets = sizePresets(s.mode, map, { teams: team ? sizes.length : undefined, deviceMax: dev.max, device: dev.name, pickPlayers });
    const onPreset = matchingPreset(s, map, presets, cap.max);
    const unit = coop ? 'in the squad' : 'players';
    // Teams and free-for-all: one row of layout chips (1v1 … 32v32, FFA; the map's pick first when it's another
    // shape); odd layouts from the steppers. Squads keep their sizes worked out for the map.
    const sizeRow = family === 'squad' ? sizeChips(presets, onPreset, `${players} ${unit}`, (p) => this.applyLayout(presetPatch(p)), 'setup-sizes') : this.layoutChips(current, team ? presets.find((p) => p.id === 'pick')?.teams : undefined, team ? sizes : null, cap.max);
    // The most that play here: what this map takes in this mode (MapMaker's caps, else from its size and spawn points; a
    // squad's largest size), as far as this device runs it.
    const most = coop ? Math.max(...presets.map((p) => p.players ?? 1)) : Math.min(cap.max, mapPlayerCaps(map, s.mode).max);
    // The design's six in one press; the steppers have every other size.
    const sixSizes = coop
      ? presets.map((p) => ({ id: p.id as string, label: p.label, tip: `${p.value[0]!.toUpperCase()}${p.value.slice(1)}. ${p.tip}`, on: p === onPreset, off: null as string | null, pick: p.id === 'pick', press: () => p !== onPreset && this.applyLayout(presetPatch(p)) }))
      : this.sixSizes(current, map, team ? presets.find((p) => p.id === 'pick')?.teams : undefined, team ? sizes : null);
    // Party presets: one-click bundles of a mode and variants.
    const party = el('div', { class: 'party-chips', id: 'setup-party', role: 'group' }, ...PARTY_PRESETS.map((p) => {
      // A preset with maps of its own (Fireteams) moves to one when this map can't play it or doesn't suit it.
      const move = partyMapMove(p, map, current.modes, dev.max, this.maps.map((m) => ({ key: m.key, modes: m.modes, recommendedMax: m.metadata.recommendedPlayers.max, official: !m.group })));
      const moveTo = move ? this.maps.find((m) => m.key === move) : undefined;
      // (Mid-match the map stays: Change map first.)
      const offWhy = moveTo ? (this.pause ? `It plays on ${moveTo.metadata.name}: Change map first.` : null) : partyUnavailable(p, map, current.modes);
      const on = !offWhy && !moveTo && partyOn(p, s, map, current.modes);
      const mode = moveTo ? (p.mode.teams ?? p.mode.ffa ?? null) : partyMode(p, map, current.modes);
      const b = el('button', { type: 'button', class: `party-chip${on ? ' on' : ''}`, id: `setup-party-${p.id}` }, el('b', { textContent: p.label }), el('small', { textContent: p.line }));
      b.dataset.party = p.id;
      const squads = p.squadSize ? ' · squads to fit the teams' : '';
      b.dataset.tip = `${mode ? MODE_LABEL[mode] : ''}${p.variants.map((id) => ` · ${getVariant(id)?.label ?? id}`).join('')} · ${moveTo ? `on ${moveTo.metadata.name}` : "the map's own team layout"}${squads}${p.squadSize ? '. Invite links bring friends onto your side, each leading a squad.' : ''}`;
      if (moveTo) b.dataset.map = moveTo.key;
      b.setAttribute('aria-pressed', String(on));
      inert(b, offWhy);
      b.addEventListener('click', () => {
        if (offWhy) return;
        if (moveTo) return void this.partyOnMap(p, moveTo);
        const next = applyParty(p, this.setup, map, current.modes, { deviceMax: dev.max, pickPlayers });
        if (!next) return;
        if (next.teams) this.evenTeams = next.teams.every((n) => n === next.teams![0]);
        this.replaceSetup(next);
      });
      return b;
    }));
    party.setAttribute('aria-label', 'Party presets');

    // ---- who plays: the teams (how many, players on each, which one is yours) or how many bots
    const assign = s.assign ?? 'balanced';
    const sides = team ? mapTeams(map, sizes.length) : [];
    const you = team ? setupYourTeam(s, sizes.length) : null;
    // The team each player of this screen starts on (couchSeats.ts); with random sides nobody's is known.
    const seated = you === null ? [] : couchTeams(here, sizes, you);
    const others = sizes.map((_, i) => seated.filter((t, k) => k && t === i).length);
    const people = sizes.map((_, i) => (you === i ? 1 : 0) + others[i]!);
    const even = this.evenTeams && sizes.every((n) => n === sizes[0]);
    const nameOf = (i: number) => s.teamNames?.[i] || sides[i]!.name;
    const colorOf = (i: number) => s.teamColors?.[i] || sides[i]!.color;
    // The teams as the editor changes them: their number, sizes, names, colours, emblems, which one is yours (setupControls.ts).
    const editing: TeamEditorOptions = {
      id: 'arcade',
      state: { sizes, names: sizes.map((_, i) => nameOf(i)), colors: sizes.map((_, i) => colorOf(i)), emblems: sizes.map((_, i) => s.teamEmblems?.[i] ?? ''), you },
      countLocked: isTwoTeamMode(s.mode) ? `${MODE_LABEL[s.mode]} is always two teams.` : null,
      youLabel: 'You',
      ...(here > 1 ? { people: others } : {}),
      cap,
      device: dev.name,
      mode: s.mode,
      even: { on: even, onToggle: (on) => (this.evenTeams = on) },
      stopped: this.stopped,
      onChange: (next, stopped) => this.change((x) => {
        x.teams = next.sizes;
        // Only names and colours changed from the map's are kept.
        x.teamNames = next.names.map((n, i) => (n && n !== sides[i]?.name ? n : ''));
        x.teamColors = next.colors.map((c, i) => (c && c !== sides[i]?.color ? c : ''));
        if (!x.teamNames.some(Boolean)) delete x.teamNames;
        if (!x.teamColors.some(Boolean)) delete x.teamColors;
        // The owner's team identities (Random, or a name typed in full): their emblem and tag in the match.
        x.teamEmblems = (next.emblems ?? []).slice(0, next.sizes.length).map((e) => e ?? '');
        if (!x.teamEmblems.some(Boolean)) delete x.teamEmblems;
        if (next.you !== you && next.you !== null) {
          x.assign = 'fixed';
          x.playerTeam = next.you;
        }
      }, stopped),
    };
    const teams = team
      ? {
          /** How many: a stepper (its name's tip says why it is fixed in a two-team mode). */
          count: () => teamCount(editing),
          countTip: editing.countLocked ?? `How many teams play (2 to ${MAX_TEAMS}).`,
          /** Who is on which: its name, colour and size, and whether you start on it. */
          sides: sizes.map((size, i) => ({ name: nameOf(i), color: colorOf(i), size, you: you === i, others: others[i]! })),
          setEven: (on: boolean) => setEvenTeams(editing, on),
          // Per team: every team that many players (even teams), the cap saying whose limit it is.
          perTeam: ui.stepper({
            value: Math.max(...sizes),
            min: 1,
            max: MAX_TEAM_SIZE,
            id: 'arcade-per-team',
            label: 'players per team',
            onChange: (v) => {
              const r = setTeamSize(sizes, 0, v, { people, cap, even: true, device: dev.name });
              this.evenTeams = true;
              this.change((x) => {
                x.teams = r.sizes;
              }, r.stopped);
            },
          }),
          assign: {
            value: assign,
            options: [['balanced', 'Balanced'], ['random', 'Random'], ['fixed', 'Fixed']] as const,
            tip: 'Balanced: people spread evenly over the teams (they usually outplay bots), bots fill the rest; offline you start on the first team. Random: a random team with room. Fixed: the team you pick (the switch-sides button between two teams, or Join on a team).',
            set: (v: TeamAssign) => this.change((x) => {
              x.assign = v === 'balanced' ? undefined : v;
              if (v === 'fixed') x.playerTeam = x.playerTeam ?? 0;
            }),
          },
          even,
          /** The teams' cards: names, colours, emblems, who plays, each its own size with Even teams off (setupControls.ts). */
          editor: (compact: TeamEditorOptions['compact']) => teamEditor({ ...editing, compact }),
          /** The same in pieces, for a layout of its own (design/teams.ts). */
          pieces: () => teamPieces(editing),
        }
      : null;
    const word = coop ? 'squadmate' : 'bot';
    const bots = Math.max(0, players - here);
    const solo = team
      ? null
      : {
          label: coop ? 'Squadmates' : 'Bots',
          tip: coop ? 'Bot squadmates fighting alongside you.' : 'Bots to fill the match. You play too.',
          // + goes one past the limit, to say whose limit it is rather than greying out silently.
          control: ui.stepper({
            value: bots,
            min: 0,
            max: cap.max,
            id: 'arcade-bots',
            label: `${word}s`,
            // (The setup counts everyone but you: its bots and the others at this screen.)
            onChange: (v) => (v > cap.max - here ? this.change((x) => (x.bots = cap.max - 1), capMessage(cap, { device: dev.name })) : this.change((x) => (x.bots = v + here - 1))),
          }),
          total: coop ? `Squad of ${players}` : `Total: ${players} combatants`,
          line: `${peopleAndBots(here, bots, word)}${coop ? ' on your side' : ''}. Hosting online, friends who join take bots' places.`,
        };
    const playlist = s.mode === 'core.coop' && PLAYLISTS.length && !this.pause
      ? { tip: `Play a chain of co-op maps: win one and you go on to the next${PLAYLISTS.map((p) => `\n\n${p.name} (${p.maps.length} maps): ${p.description}`).join('')}`, control: ui.choice([['', 'Just this map'], ...PLAYLISTS.map((p): ChoiceOption<string> => [p.id, `${p.name} (${p.maps.length})`])], s.playlist ?? '', (v) => this.change((x) => (x.playlist = v || undefined))) }
      : null;

    // ---- rules: what each changes, for the Rules tab (its summary line, its chips) and Reset
    const timeRowOff = forts ? 'Fort Wars ends after its last combat phase.' : coop ? 'Co-op and Zombies end through the mission.' : null;
    const noTeams = team ? null : `No teams in ${MODE_LABEL[s.mode]}.`;
    const respawnDefault = Math.round(BASE_RULES[s.mode].respawnDelayTicks / 60);
    // Combat rules (GUNPLAY G5): their rows load with their own chunk (frontend/combatRows.ts) into their fold, out of the
    // menu's first download; the host's changes count as one chip here.
    const combatSet = COMBAT_RULE_KEYS.filter((k) => s[k] !== undefined).length;
    const combatChanged = combatSet ? [{ id: 'combat', value: `Combat rules (${combatSet})` }] : [];
    const combatBox = el('div', { id: 'setup-combat-rows' });
    const combatReady = import('./combatRows.ts').then((m) => combatBox.replaceChildren(...m.combatRows(s, map, (k, v) => this.change((x) => (v === undefined ? delete (x as CombatRules)[k] : ((x as CombatRules)[k] = v as never))))));
    const extras: { id: string; label: string; tip: string; changed: boolean; value: string; control: HTMLElement; disabled?: string | null }[] = [
      { id: 'ff', label: 'Friendly fire', tip: 'Team modes and co-op: whether your shots and blasts hurt teammates. A team kill earns nothing.', changed: !!s.friendlyFire, value: `Friendly fire ${s.friendlyFire === 'half' ? 'half' : 'full'}`, control: ui.choice([['off', 'Off'], ['half', 'Half'], ['on', 'Full']], s.friendlyFire ?? 'off', (v) => this.change((x) => (x.friendlyFire = v === 'off' ? undefined : (v as 'half' | 'on')))), disabled: team || coop ? null : `No teammates in ${MODE_LABEL[s.mode]}.` },
      { id: 'respawn', label: 'Respawn delay', tip: `Seconds before you are back in. Rounds modes (Elimination, Bomb, Hostage) and Zombies wait for the next round or wave instead. Default here: ${respawnDefault} s.`, changed: s.respawn !== undefined, value: `Respawn ${s.respawn} s`, control: ui.stepper({ value: s.respawn ?? respawnDefault, min: 0, max: 30, id: 'arcade-respawn', fmt: (v) => `${v} s`, onChange: (v) => this.change((x) => (x.respawn = v === respawnDefault ? undefined : v)) }) },
      { id: 'leaders', label: 'Team leaders', tip: 'Team modes: each team has a leader (you lead yours; bots lead the others), marked with a gold star. The leader\'s "Follow me!" and "Hold here!" (B, then 1 or 7) order every bot on the team, wherever they are. Leader hunt: in Team Deathmatch, downing the enemy leader scores 3 extra.', changed: !!s.leaders && team, value: s.leaders === 'vip' ? 'Leader hunt' : 'Team leaders', control: ui.choice([['off', 'Off'], ['on', 'On'], ['vip', 'Leader hunt', s.mode === 'core.tdm' ? null : 'Leader hunt is a Team Deathmatch variant.']], s.leaders ?? 'off', (v) => this.change((x) => (x.leaders = v === 'off' ? undefined : (v as 'on' | 'vip')))), disabled: noTeams },
      { id: 'squad', label: 'Spawn on teammates', tip: 'Team modes: respawn beside a teammate who is out of the fight, when one is free.', changed: s.squadSpawn === false && team, value: 'No squad spawns', control: ui.ruleSwitch('arcade-squad', 'Spawn on teammates', s.squadSpawn !== false, (on) => this.change((x) => (x.squadSpawn = on)), noTeams), disabled: noTeams },
      { id: 'streaks', label: 'Kill streaks', tip: 'Rewards for kills without dying: 3 UAV, 5 Supply Pulse (heal + ammo for nearby teammates), 7 Counter-UAV (jams enemy minimaps), 9 Airstrike.', changed: s.killstreaks === false, value: 'No kill streaks', control: ui.ruleSwitch('arcade-streaks', 'Kill streaks', s.killstreaks !== false, (on) => this.change((x) => (x.killstreaks = on))) },
      { id: 'sizes', label: 'Character sizes', tip: 'Matter: small characters are smaller, quicker targets with less health that fit through gaps others must crouch for; large ones are bigger, slower and tougher. All equal: everyone plays at standard size.', changed: s.sizes === false, value: 'Equal sizes', control: ui.choice([['on', 'Matter'], ['off', 'All equal']], s.sizes === false ? 'off' : 'on', (v) => this.change((x) => (x.sizes = v === 'on'))) },
      { id: 'stats', label: 'Character stats', tip: "On: each character plays with its own health, speed, size, damage, stamina, jump, melee and armor (Character Select shows them); one without its own plays its size. Off: nobody's own stats count.", changed: s.stats === false, value: 'No character stats', control: ui.ruleSwitch('arcade-stats', 'Character stats', s.stats !== false, (on) => this.change((x) => (x.stats = on ? undefined : false))) },
      // (Random characters is the Roulette bodies variant, in the Match Setup tab: the owner, 2026-11-12, found the
      // same switch here and there. Character stats, above, says whether those characters play their own stats.)
      // Weather (map/weather.ts; MapMaker overhaul Phase 5): the map's own, or the host's pick.
      { id: 'weather', label: 'Weather', tip: `Rain, snow, wind and fog, for everyone (fog: everyone sees less far). Map: what the map's maker chose (this map: ${weatherLabel(mapWeather(map))}).`, changed: s.weather !== undefined, value: isWeatherChoice(s.weather) ? WEATHER_PRESETS[s.weather].label : 'Map weather', control: weatherSelect(s.weather, weatherLabel(mapWeather(map)), (v) => this.change((x) => (x.weather = v)), 'arcade-weather', ui.choice) },
      // Day cycle (map/dayCycle.ts): the time of day moves while the match plays; the map's own, off, or a length.
      { id: 'daycycle', label: 'Day cycle', tip: `The time of day moves while the match plays: a whole day in this many minutes (24: an hour a minute), from the map's time of day. Maps cycle over 24 minutes unless their maker chose another length or Off. Map: what the map's maker chose (this map: ${mapDayCycle(map) ? `${mapDayCycle(map)} min` : 'off, fixed time'}). Off: the time stays fixed.`, changed: s.dayCycle !== undefined, value: (s.dayCycle ?? mapDayCycle(map)) ? `Day cycle ${s.dayCycle ?? mapDayCycle(map)} min` : 'Fixed time of day', control: dayCycleSelect(s.dayCycle, mapDayCycle(map), (v) => this.change((x) => (x.dayCycle = v)), 'arcade-daycycle', ui.choice) },
      { id: 'gravity', label: 'Gravity', tip: 'Map: whatever the map was built with (normal unless its maker changed it).', changed: s.gravity !== undefined, value: `${s.gravity === 0.4 ? 'Low' : s.gravity === 1.6 ? 'Heavy' : 'Normal'} gravity`, control: ui.choice([['map', 'Map'], ['0.4', 'Low'], ['1', 'Normal'], ['1.6', 'Heavy']], s.gravity === undefined ? 'map' : String(s.gravity), (v) => this.change((x) => (x.gravity = v === 'map' ? undefined : Number(v)))) },
      { id: 'fall', label: 'Fall damage', tip: "Drops past about 5 m hurt; about 16 m kills. Map: the map's own setting.", changed: s.fallDamage !== undefined, value: `Fall damage ${s.fallDamage ? 'on' : 'off'}`, control: ui.choice([['map', 'Map'], ['on', 'On'], ['off', 'Off']], s.fallDamage === undefined ? 'map' : s.fallDamage ? 'on' : 'off', (v) => this.change((x) => (x.fallDamage = v === 'map' ? undefined : v === 'on'))) },
      { id: 'lethality', label: 'Lethality', tip: 'How quickly fights end, for every weapon alike. Arcade: everyone soaks about 40% more (longer fights, tracking matters). Standard: the official balance. Tactical: everyone soaks about 30% less (very lethal).', changed: !!s.lethality, value: `${s.lethality === 'arcade' ? 'Arcade' : 'Tactical'} lethality`, control: ui.choice([['arcade', 'Arcade'], ['standard', 'Standard'], ['tactical', 'Tactical']], s.lethality ?? 'standard', (v) => this.change((x) => (x.lethality = v === 'standard' ? undefined : (v as 'arcade' | 'tactical')))) },
      { id: 'ballistics', label: 'Ballistics', tip: "How much bullets behave like projectiles. Arcade: faster bullets that barely drop and don't pass through cover. Standard: the official default (lead and drop matter at long range). Advanced: slower bullets that drop more: lead and hold over further.", changed: !!s.ballistics, value: `${s.ballistics === 'arcade' ? 'Arcade' : 'Advanced'} ballistics`, control: ui.choice([['arcade', 'Arcade'], ['standard', 'Standard'], ['advanced', 'Advanced']], s.ballistics ?? 'standard', (v) => this.change((x) => (x.ballistics = v === 'standard' ? undefined : (v as 'arcade' | 'advanced')))) },
      { id: 'emotes', label: 'Emotes & messages', tip: `Quick messages (${keyFor('quickMessage')}, then 1-9, 0, - or =; a controller's d-pad up, held; 1 "Follow me!" and 7 "Hold here!" also order your team's bots), the dance emote (${keyFor('dance')}). Pings (${keyFor('ping')}) always work.`, changed: s.emotes === false, value: 'No emotes', control: ui.ruleSwitch('arcade-emotes', 'Emotes & messages', s.emotes !== false, (on) => this.change((x) => (x.emotes = on))) },
      { id: 'aimassist', label: 'Aim assist', tip: "Who may use aim assist: a gentle pull onto enemies near the crosshair and, on a controller, a slower stick while on one. Everyone: each player's own setting (Options → Controls). Controllers only: nobody with a mouse or touch. Off: nobody.", changed: !!s.aimAssist, value: s.aimAssist === 'off' ? 'No aim assist' : 'Aim assist: controllers only', control: ui.choice([['everyone', 'Everyone'], ['controllers', 'Controllers only'], ['off', 'Off']], s.aimAssist ?? 'everyone', (v) => this.change((x) => (x.aimAssist = v === 'everyone' ? undefined : (v as 'controllers' | 'off'))), 'arcade-aim-assist') },
    ];
    const restricted = s.spears ? 'Spears only' : s.discs ? 'Discs only' : null;
    // The weapon set: the setup's, else the map's default (Disc Arena and spears or discs only play none).
    const fixedWeapons = restricted ? `${restricted}: everyone holds the same weapon, whatever the set.` : s.mode === 'core.discs' ? 'Disc Arena: everyone throws arena discs, whatever the set.' : null;
    const mapSet = mapWeaponSet(map);
    const playSet = getWeaponSet(matchWeaponSet({ weaponSet: s.weaponSet }, map));
    const setTip = `What everyone spawns with, what the weapon and grenade pickups hold (rolled within the set, a pickup of a kind it lacks holding the nearest kind it has) and what drops.\n\n${weaponSetList().map((w) => `${w.name}: ${w.blurb}`).join('\n\n')}\n\nMap default: what the map's maker chose (this map: ${getWeaponSet(mapSet).name}).`;
    const mixOff = restricted ? `${restricted}: no weapon pickups.` : playSet.weapons ? `${playSet.name} weapons: every weapon pickup already holds one of the set's, a new one each time it comes back.` : null;
    const dropsOff = restricted ? `${restricted}: no weapon drops.` : s.mode === 'core.discs' ? `Nothing drops in ${MODE_LABEL[s.mode]}.` : null;
    const arsenal: typeof extras = [
      { id: 'set', label: 'Weapon set', tip: setTip, changed: s.weaponSet !== undefined && !fixedWeapons, value: `${playSet.name} weapons`, control: weaponSetSelect(s.weaponSet, mapSet, (v) => this.change((x) => (x.weaponSet = v)), 'arcade-weapons', fixedWeapons, ui.choice), disabled: fixedWeapons },
      { id: 'weapons', label: 'Weapons & pickups', tip: 'Normal: the map\'s weapons, ammo and grenades lie about. Spears only: everyone holds one throwing spear (one hit kills; go and fetch it back). Discs only: everyone throws bouncing arena discs that knock players about without hurting (Disc Arena rules). No weapon, ammo or grenade pickups either way.', changed: !!s.spears || !!s.discs, value: s.discs ? 'Discs only' : 'Spears only', control: ui.choice([['normal', 'Normal'], ['spears', 'Spears only'], ['discs', 'Discs only']], s.spears ? 'spears' : s.discs ? 'discs' : 'normal', (v) => this.change((x) => ((x.spears = v === 'spears' || undefined), (x.discs = v === 'discs' || undefined)))) },
      { id: 'mix', label: 'Mix up weapon pickups', tip: "Every weapon pickup the map's maker didn't mark \"keep fixed\" holds a random weapon of the same kind as the one placed there (a pistol stays a pistol, a rifle a rifle), and a new one each time it comes back.", changed: !!s.mixPickups && !restricted && !playSet.weapons, value: 'Mixed-up pickups', control: ui.ruleSwitch('arcade-mix', 'Mix up weapon pickups', !!s.mixPickups, (on) => this.change((x) => (x.mixPickups = on || undefined)), mixOff), disabled: mixOff },
      { id: 'drops', label: 'Drop weapon on death', tip: "A fallen player's or bot's primary (the gun in hand, else their best one; never the starting pistol or knife) lies at the body for 30 s with the ammo it had left. Walk over it to take it, or its ammo if you have one. The rest of what they carried is recycled.", changed: s.dropWeapons === false && !restricted && s.mode !== 'core.discs', value: 'No weapon drops', control: ui.ruleSwitch('arcade-drops', 'Drop weapon on death', s.dropWeapons !== false, (on) => this.change((x) => (x.dropWeapons = on ? undefined : false)), dropsOff), disabled: dropsOff },
      // Akimbo (dual wielding; owner, 2026-11-30: the player-facing name): hidden until play reads the rule (shared AKIMBO_READY; step 2 of docs/GUNPLAY_SPEC.md "Akimbo / Dual Wield").
      ...(AKIMBO_READY ? [{ id: 'akimbo', label: 'Akimbo', tip: 'Pick up a second of the same small gun to hold one in each hand.', changed: s.akimbo === false && !restricted && s.mode !== 'core.discs', value: 'No akimbo', control: ui.ruleSwitch('arcade-akimbo', 'Akimbo', s.akimbo !== false, (on) => this.change((x) => (x.akimbo = on ? undefined : false))), disabled: restricted ? `${restricted}: one weapon each.` : s.mode === 'core.discs' ? `No guns in ${MODE_LABEL[s.mode]}.` : null }] : []),
      { id: 'classes', label: 'Classes', tip: `Everyone picks one of nine classes (${keysFor('classMenu')} in play; it opens when you join and when you are down): Runner, Rocketeer, Torch, Breacher, Bulwark, Mechanic (${keyFor('throw')}: sentry that heals and restocks), Medic (medi-beam, ${keyFor('throw')}: overcharge), Marksman and Shade (${keyFor('throw')}: cloak, backstabs). Limits cap how many on a team play the same class.`, changed: !!s.classes && !restricted, value: `Classes${s.classLimit ? ` (max ${s.classLimit})` : ''}`, control: ui.choice([['off', 'Off'], ['on', 'On'], ['1', 'Max 1'], ['2', 'Max 2']], !s.classes ? 'off' : s.classLimit ? String(s.classLimit) : 'on', (v) => this.change((x) => ((x.classes = v !== 'off' || undefined), (x.classLimit = v === '1' || v === '2' ? Number(v) : undefined)))), disabled: restricted ? `Classes don't mix with ${restricted.toLowerCase()}.` : null },
      // One switch per power-up (owner, 2026-11-24): lit is on; off, its pickups don't lie on the map.
      { id: 'powerups', label: 'Power-ups', tip: "Which power-ups lie on the map. Lit: on (the standard); off: its pickups aren't there.", changed: !!s.powerupsOff?.length, value: `${s.powerupsOff?.length ?? 0} power-up${s.powerupsOff?.length === 1 ? '' : 's'} off`, control: powerupSwitches(s.powerupsOff, (off) => this.change((x) => (x.powerupsOff = off.length ? off : undefined))) },
      { id: 'vehicles', label: 'Vehicle damage', tip: "Normal: vehicles smoke, catch fire and blow up. Tough: they take half damage. Off: they can't be destroyed (except by falling off the map). Turrets and sentries always take full damage.", changed: !!s.vehicleDamage, value: `${s.vehicleDamage === 'off' ? 'Indestructible' : 'Tough'} vehicles`, control: ui.choice([['normal', 'Normal'], ['tough', 'Tough'], ['off', 'Off']], s.vehicleDamage ?? 'normal', (v) => this.change((x) => (x.vehicleDamage = v === 'normal' ? undefined : (v as 'tough' | 'off')))), disabled: map.entities.some((e) => e.kind === 'mount') || (raceTrack(map)?.ambient ?? 0) > 0 ? null : 'This map has no vehicles.' },
    ];
    const botRules: typeof extras = [
      { id: 'cast', label: 'Bot types', tip: '', changed: s.botCast !== undefined, value: `${botCastLabel(s.botCast)} bots`, control: botTypePicker({ value: s.botCast, mapCast: map.botCast ?? [], id: 'arcade-cast', onChange: (v) => this.change((x) => (x.botCast = v)) }) },
      { id: 'names', label: 'Themed names', tip: '', changed: s.themedNames === false, value: 'General bot names', control: el('span') },
      { id: 'style', label: 'Bot style', tip: 'Mixed: every character plays its own way. Arena: strafe-jumping, item timing, always moving (Quake). Tactical: careful, cover, held angles (Counter-Strike).', changed: !!s.botStyle, value: `${s.botStyle === 'arena' ? 'Arena' : 'Tactical'} bots`, control: ui.choice([['mixed', 'Mixed'], ['arena', 'Arena'], ['tactical', 'Tactical']], s.botStyle ?? 'mixed', (v) => this.change((x) => (x.botStyle = v === 'mixed' ? undefined : (v as 'arena' | 'tactical'))), 'arcade-style') },
    ];
    const live = (xs: typeof extras) => xs.filter((x) => x.changed && !x.disabled);
    // What matters most first: "9 changed · Low gravity · Tactical bots +7".
    const changed = [...live(extras), ...combatChanged, ...live(arsenal), ...live(botRules)].sort((a, b) => (RULE_RANK[a.id] ?? 50) - (RULE_RANK[b.id] ?? 50));
    const reset = el('button', { type: 'button', class: 'link rule-reset', id: 'setup-reset', textContent: 'Reset', title: 'Back to the standard rules (every variant off)' });
    reset.addEventListener('click', () => this.change((x) => {
      for (const k of ['spears', 'discs', 'powerupsOff', 'mixPickups', 'dropWeapons', 'akimbo', 'weaponSet', 'weather', 'dayCycle', 'classes', 'classLimit', 'botStyle', 'botCast', 'themedNames', 'gravity', 'fallDamage', 'friendlyFire', 'killstreaks', 'squadSpawn', 'emotes', 'aimAssist', 'sizes', 'stats', 'randomChars', 'vehicleDamage', 'leaders', 'lethality', 'ballistics', 'respawn', 'headshots', 'ammo', 'reloads', 'wallPenetration', 'damageScale', 'healthScale'] as const) delete x[k];
    }));
    const modeRows: SetupRow[] = [];
    if (forts) {
      modeRows.push(
        { label: 'Cycles', tip: 'Build-then-fight rounds before the match ends. Pieces stand until they are broken; each build phase you can rebuild with the points they cost.', control: ui.stepper({ value: s.fortCycles ?? 1, min: 1, max: 5, id: 'arcade-fort-cycles', onChange: (v) => this.change((x) => (x.fortCycles = v)) }) },
        { label: 'Build points', tip: "Each team's budget: a block costs 2, a wall 4, a metal wall 8.", control: ui.stepper({ value: s.fortBudget ?? 420, min: 100, max: 800, step: 20, id: 'arcade-fort-budget', onChange: (v) => this.change((x) => (x.fortBudget = v)) }) },
        { label: 'Flag return', tip: FLAG_TIP, control: flagReturn() },
      );
    }

    // ---- bots: skill, style, characters, the options of theirs, your own bots
    const skillLabel = { easy: 'Easy', normal: 'Normal', hard: 'Hard' }[s.skill] ?? s.skill;
    const botsSummary = `${skillLabel} bots${s.botStyle ? ` · ${s.botStyle === 'arena' ? 'Arena' : 'Tactical'}` : ''}${s.botCast !== undefined ? ` · ${botCastLabel(s.botCast)}` : map.botCast?.length ? ` · ${botCastLabel(map.botCast)}` : ''}${s.themedNames === false ? ' · General names' : ''}${s.botSet ? ` · ${s.botSet.name} (${s.botSet.entries.length})` : ''}`;
    const perTeam = team
      ? [el('p', { class: 'setup-hint', textContent: `Bots per team: ${mapTeams(map, sizes.length).map((t, i) => `${s.teamNames?.[i] || t.name} ${Math.max(0, sizes[i]! - people[i]!)}`).join(' · ')}${s.assign === 'random' ? ` (${whereverYouLand(here).toLowerCase()})` : ''}. Each team's size is in Match setup, Teams & players.` })]
      : [];
    const botOptions = {
      ranks: { id: 'arcade-ranks', label: 'Ranks & badges', tip: "Every player and bot wears a rank: its title before the name and a badge in their group's style, in the kill feed, on the scoreboards and over heads. Just for show. The same switch as Options → Ranks & badges, for every match.", on: ranksOn(), set: (on: boolean) => void saveRanksOn(on) },
      names: { id: 'arcade-names', label: 'Themed names', tip: 'On: random bots are named to fit their character ("Coco Bean" the monkey, "Sgt. Dunmore" the soldier; the first of a character takes its own name). Off: general names ("Brassneck", "Mildred") for every random bot.', on: s.themedNames !== false, set: (on: boolean) => this.change((x) => (on ? delete x.themedNames : (x.themedNames = false))) },
    };

    return {
      current, map, s, team, coop, forts, players, here, sizes, cap, most, fit, length, ends, stopped: this.stopped,
      description: map.metadata.description || current.blurb, made, facts, toggleFit, fitBlock, fixFit: fixLayout, graphics,
      modes, variants, win, limitsLine, suggested, sizeRow, sixSizes, party,
      teams, solo, playlist,
      extras, arsenal, botRules, live, changed, reset, modeRows, timeRowOff, combat: { changed: combatSet, rows: combatBox, ready: combatReady },
      bots: {
        summary: botsSummary,
        skillLabel,
        skillTip: 'Easy bots aim slowly and miss often; hard ones react fast, use cover and lead their shots.',
        skill: ui.choice([['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']], s.skill, (v) => (this.pause || this.ownSkill(), this.change((x) => (x.skill = v as ArcadeSetup['skill']))), 'arcade-skill'),
        castTip: "Which characters random bots play: tick the types you want (every one: all). Map's own: what the map's maker chose (most maps: all). Your own bots (Your bots, below) keep their names and looks.",
        options: botOptions,
        own: this.botSetRow(map, sizes, players),
        perTeam,
      },
      saved: this.savedSetups(),
    };
  }

  /**
   * The pause menu's layout (the owner's mock-up of 2026-11-11), beside the fit indicator four tabs. Match setup:
   * numbered sections, 1 the game mode (a tile per mode the map plays), 2 what wins (score, time, the mode's own key
   * setting), 3 the teams or the player count with the size presets, then Variants as a row until opened. Bots & AI,
   * Rules and Presets hold the rest. Every setting is marked Now or At restart.
   */
  private todaySetup(panel: HTMLElement, p: SetupParts): void {
    const { current, s, team, coop, modes, variants, changed, extras, arsenal, botRules, live } = p;
    const fold = (id: string, title: string, badge: string | undefined, ...children: HTMLElement[]) =>
      foldEl({ id, title, badge, open: this.folds.has(id), onToggle: (open) => (open ? this.folds.add(id) : this.folds.delete(id)) }, ...children);

    const fitButton = () => fitChip(p.fit, this.fitOpen, p.toggleFit, 'setup-fit');

    // ---- the Match Setup tab's numbered sections: 1 the mode (a tile per mode the map has), 2 what wins, 3 who plays, then Variants a row
    const modeChips = el(
      'div',
      { class: 'mode-pick', id: 'arcade-modes' },
      ...modes.map(({ mode: m, on, lock, tip, pick }) => {
        // A large tile: the icon, the mode's short tag (TDM, DM, CTF, King) and, where it says more, its full name under it.
        const code = MODE_SHORT[m];
        // style.css fits the tag to its tile by its letter count (`--chars`) rather than cut it short; one over 6 letters
        // (Roulette, Zombies) is `long`, its tile a little tighter beside its icon.
        const tag = el('b', { textContent: code, ...(code.length > 6 ? { class: 'long' } : {}) });
        tag.style.setProperty('--chars', String(code.length));
        const full = code.toLowerCase() !== MODE_LABEL[m].toLowerCase();
        const b = el('button', { type: 'button', class: `mode-chip${on ? ' on' : ''}`, id: `arcade-mode-${m.replace('core.', '')}` }, modeIcon(m), tag, ...(full ? [el('small', { textContent: MODE_LABEL[m] })] : []));
        b.setAttribute('aria-label', MODE_LABEL[m]);
        b.dataset.mode = m;
        b.dataset.tip = tip;
        b.setAttribute('aria-pressed', String(on));
        if (lock) {
          b.classList.add('locked');
          b.append(lockBadge(lock));
        }
        b.addEventListener('click', pick);
        return b;
      }),
    );
    // Up to six tiles in a row (five as the mock-up draws them); more go in two even rows, a little shorter.
    const tiles = current.modes.length;
    modeChips.style.setProperty('--cols', String(tiles <= 6 ? Math.max(5, tiles) : Math.ceil(tiles / 2)));
    if (tiles > 6) modeChips.classList.add('rows2');
    // The mode in a line, on the title's line; what the score and time follow, beside them where there's room.
    const essentials = numbered({ n: 1, id: 'setup-essentials', title: 'Game mode', icon: GLYPHS.gamepad, extra: [el('p', { class: 'setup-hint mode-line', textContent: MODE_LINES[s.mode] })] }, modeChips);
    const win = coop ? [el('p', { class: 'setup-hint win-note', textContent: `${MODE_LABEL[s.mode]} ends through the mission, not a score or a clock.` })] : p.win.map((w) => field(w.label, w.tip, w.control, { custom: w.custom }));
    const settings = numbered({ n: 2, id: 'setup-settings', title: 'Match settings', icon: GLYPHS.gear }, el('div', { class: 'win-row' }, el('div', { class: 'field-grid', id: 'setup-win' }, ...win), ...p.limitsLine));
    const variantChips = variants.length
      ? [el('div', { class: 'variant-row', id: 'setup-variants', role: 'group' }, ...variants.map((v) => {
          const b = el('button', { type: 'button', class: `variant-chip${v.on ? ' on' : ''}`, id: `setup-variant-${v.variant.id}`, textContent: v.variant.label });
          b.dataset.variant = v.variant.id;
          b.dataset.tip = v.variant.tip;
          b.setAttribute('aria-pressed', String(v.on));
          inert(b, v.disabled ? `${v.variant.tip}\n\n${v.disabled}` : null);
          b.addEventListener('click', v.press);
          return b;
        }))]
      : [];
    variantChips[0]?.setAttribute('aria-label', 'Variants');
    const variantsOn = variants.filter((v) => v.on && !v.disabled).map((v) => v.variant.label);
    const variantRow = numberedRow(
      { n: 4, id: 'setup-variants-row', title: 'Variants', icon: GLYPHS.sliders, note: '(Optional)', summary: variantsOn.length ? `${variantsOn.join(' · ')} (${variantsOn.length})` : 'None', lit: variantsOn.length > 0, open: this.folds.has('setup-variants-row'), onToggle: () => this.toggleRow('setup-variants-row') },
      ...(variantChips.length ? variantChips : [el('p', { class: 'setup-hint', textContent: `No variants for ${MODE_LABEL[s.mode]}.` })]),
    );

    // ---- Players & teams: who plays (people apart from bots), the teams or the count
    const playerRows: HTMLElement[] = [];
    // How many teams: beside Per team over the chips (the team editor puts its stepper here).
    const teamCountSlot = el('span', { class: 'team-count-slot' });
    if (p.teams) {
      const { assign } = p.teams;
      // Your team: a short list on the total's line (it was a row of three tabs in the old Players & teams section).
      const assignPick = el('select', { id: 'arcade-assign' }, ...assign.options.map(([v, t]) => el('option', { value: v, textContent: t, selected: v === assign.value })));
      assignPick.setAttribute('aria-label', 'Your team');
      assignPick.addEventListener('change', () => assign.set(assignPick.value as TeamAssign));
      const yourTeam = el('span', { class: 'team-assign' }, el('span', { class: 'row-label' }, 'Your team', infoTip(assign.tip)), assignPick);
      // One size control (the chips and Per team): the cards show who plays; with Even teams off, each its own size too.
      playerRows.push(p.teams.editor({ extra: [yourTeam], countTo: teamCountSlot, sizeSteps: !p.teams.even }));
    } else if (p.solo) {
      playerRows.push(
        el('div', { class: 'solo-players' }, el('span', { class: 'row-label' }, p.solo.label, infoTip(p.solo.tip)), p.solo.control, el('b', { class: 'team-sum', id: 'arcade-players-sum', textContent: p.solo.total })),
        el('p', { class: 'setup-hint', id: 'arcade-bots-line', textContent: p.solo.line }),
        ...(this.stopped ? [el('p', { class: 'cap-note', id: 'arcade-bots-stopped', role: 'status', textContent: this.stopped })] : []),
      );
    }
    if (p.playlist) playerRows.push(settingRow('Playlist', p.playlist.tip, p.playlist.control));
    // Section 3: the size presets in a compact row (More layouts… on the title's line), then the teams or the count.
    // Teams: two steppers (how many teams, players on each) over the layout chips (owner, 2026-11-19).
    const stepRow = p.teams ? [el('div', { class: 'team-steppers', id: 'setup-team-steppers' }, teamCountSlot, el('span', { class: 'team-count per-team' }, el('span', { class: 'row-label', textContent: 'Per team' }), p.teams.perTeam))] : [];
    const teamsSec = numbered(
      { n: 3, id: 'setup-teams', title: team ? 'Teams & players' : coop ? 'Squad' : 'Players', icon: GLYPHS.people, extra: team ? [infoTip("Bots fill every place. Hosting online, friends who join take bots' places.")] : [] },
      ...stepRow,
      p.sizeRow,
      ...playerRows,
    );

    // ---- Rules: what is changed, then the settings in their folds
    const rowOf = (x: (typeof extras)[number]) => settingRow(x.label, x.tip, x.control, { disabled: x.disabled });
    const count = (xs: typeof extras) => {
      const n = live(xs).length;
      return n ? `${n} changed` : 'standard';
    };
    // Time limit can't apply here (Fort Wars, co-op): said where it would be.
    const rulesRows = [...(p.timeRowOff ? [settingRow('Time limit', null, el('span', { class: 'setup-hint', textContent: p.timeRowOff }), { disabled: p.timeRowOff })] : []), ...extras.map(rowOf)];
    const advSummary = changed.length ? `${changed.length} changed · ${changed.slice(0, 2).map((x) => x.value).join(' · ')}${changed.length > 2 ? ` +${changed.length - 2}` : ''}` : 'Standard';
    const advanced = [
      ...(changed.length ? [el('div', { class: 'rule-chips', id: 'setup-rule-chips' }, ...changed.map((x) => el('span', { textContent: x.value })), p.reset)] : []),
      ...(p.modeRows.length ? [fold('setup-mode', `${MODE_LABEL[s.mode]} settings`, 'mode settings', ...p.modeRows.map((r) => settingRow(r.label, r.tip, r.control)))] : []),
      fold('setup-rules', 'Rules', count(extras), ...rulesRows),
      fold('setup-combat', 'Combat rules', p.combat.changed ? `${p.combat.changed} changed` : 'map', p.combat.rows),
      fold('setup-arsenal', 'Weapons, pickups & vehicles', count(arsenal), ...arsenal.map(rowOf)),
    ];

    // ---- the four tabs: every pane is in the page, the open one showing (ids stay findable; a redraw keeps the keyboard's place)
    const botSwitch = (o: { id: string; label: string; tip: string; on: boolean; set(on: boolean): void }) => optionSwitch(o.id, o.label, o.tip, o.on, o.set);
    const panes: Record<SetupTab, HTMLElement[]> = {
      match: [...this.couchLine(), essentials, settings, teamsSec, variantRow],
      bots: [
        el('p', { class: 'pane-sum', id: 'setup-bots-sum', textContent: p.bots.summary }),
        settingRow('Bot skill', p.bots.skillTip, p.bots.skill),
        rowOf(botRules.find((x) => x.id === 'style')!),
        // Bot types, then the options as plain switches (owner, 2026-11-19: "isolate the selection of the bot types,
        // then give user options to add the rank idea…").
        el(
          'div',
          { class: 'bot-block', id: 'setup-bot-types' },
          el('h4', { class: 'pane-title' }, 'Bot types ', infoTip(p.bots.castTip)),
          botRules.find((x) => x.id === 'cast')!.control,
        ),
        el('div', { class: 'bot-block', id: 'setup-bot-options' }, el('h4', { class: 'pane-title', textContent: 'Bot options' }), el('div', { class: 'opt-switches' }, botSwitch(p.bots.options.ranks), botSwitch(p.bots.options.names))),
        settingRow(p.bots.own.label, p.bots.own.tip, el('div', { class: 'bot-set-line' }, p.bots.own.sum, p.bots.own.clear, p.bots.own.edit)),
        ...p.bots.perTeam,
      ],
      rules: [el('p', { class: 'pane-sum', id: 'setup-advanced-sum', textContent: advSummary }), ...advanced],
      // Party presets are in the Presets tab only (owner, 2026-11-12: beside Variants they read as the same thing twice).
      presets: [...this.savedList(p.saved), el('h4', { class: 'pane-title', textContent: 'Party presets' }), p.party],
    };
    const setupTabs = SETUP_TABS;
    const tabBar = el('div', { class: 'setup-tabs', id: 'setup-tabs', role: 'tablist' }, ...setupTabs.map(([t, label, icon]) => {
      // Rules: how many are changed from the standard ones, on its tab.
      const n = t === 'rules' ? changed.length : 0;
      const b = el('button', { type: 'button', class: `setup-tab${t === this.setupTab ? ' on' : ''}`, id: `setup-tab-${t}`, role: 'tab' }, glyph(icon), el('span', { textContent: label }), ...(n ? [el('i', { class: 'tab-n', textContent: String(n), title: `${n} changed from the standard rules` })] : []));
      b.dataset.tab = t;
      b.setAttribute('aria-selected', String(t === this.setupTab));
      b.setAttribute('aria-controls', SETUP_PANES[t]);
      b.addEventListener('click', () => this.showSetupTab(t));
      return b;
    }));
    tabBar.setAttribute('aria-label', 'Match setup');
    const body = el(
      'div',
      { class: 'setup-body' },
      ...p.fitBlock,
      ...setupTabs.map(([t]) => {
        const pane = el('div', { class: `setup-pane pane-${t}`, id: SETUP_PANES[t], role: 'tabpanel', hidden: t !== this.setupTab }, ...panes[t]);
        pane.setAttribute('aria-labelledby', `setup-tab-${t}`);
        return pane;
      }),
    );
    // The tabs and the fit, every setting marked Now or At restart (the match's map stays).
    const nowIds = this.pause!.live;
    for (const r of body.querySelectorAll<HTMLElement>('.row, .field, .opt-switch, .setup-num, .bot-block')) {
      const label = r.querySelector(':scope > .row-label, :scope > .field-label, :scope > .num-head h4, :scope > h4, :scope > span:last-child');
      if (!label || r.querySelector('.row, .field, .opt-switch')) continue;
      const now = nowIds.includes(r.id) || [...r.querySelectorAll('[id]')].some((x) => nowIds.includes(x.id));
      label.append(el('span', { class: `when-tag ${now ? 'live' : 'restart'}`, textContent: now ? 'Now' : '⟳ At restart', title: now ? 'Changes the match now (Apply now)' : 'Plays when the match starts over (Restart with these)' }));
    }
    panel.replaceChildren(el('div', { class: 'pause-setup-bar' }, tabBar, fitButton()), body);
  }

  /**
   * What stands in Match Setup besides its settings (design/setupTabs.ts, design/mapSheet.ts): the way to Change Mode; the line
   * about who shares this screen; and what the map's sheet says of the map itself.
   */
  private besides({ current, map, sizes, teams }: SetupParts): Parameters<MatchSetupView['draw']>[3] {
    return {
      modes: { near: () => void import('./design/modeBrowser.ts').then((m) => m.warmModes(), () => undefined), open: () => this.changeMode() },
      couch: this.couchLine(),
      sides: teams && !this.pause ? this.couchSides(sizes, teams.sides) : [],
      about: {
        inspired: inspired(current.key)[0]?.textContent ?? null,
        community: current.contentHash ? { by: current.metadata.author ?? null, report: reportButton(current.contentHash, map.metadata.name) } : null,
        edit: this.editMapButton(current.key, 'setup-edit-map', 'Edit a copy'),
      },
    };
  }

  /**
   * Under what wins: the score and time suggested for the match's size (`size`: "24v24", "12 players"), which they
   * follow until the player changes them; changed (Custom), a button puts them back on the suggestion. Nothing for
   * a mode that keeps its own (rounds, laps) while it does.
   */
  private limitsLine(mode: GameMode, lim: ReturnType<typeof setupLimits>, shown: { score: boolean; time: boolean }, size: string): HTMLElement[] {
    const custom = (shown.score && !lim.auto.score) || (shown.time && !lim.auto.time);
    if (!custom && !limitsScale(mode)) return [];
    const what = limitsText(mode, lim.suggested, shown);
    const line = el('p', { class: 'setup-hint limits-line', id: 'setup-limits' });
    if (!custom) line.textContent = `Suggested for ${size}: ${what}. They follow the size until you change them.`;
    else {
      const back = el('button', { type: 'button', class: 'link', id: 'setup-limits-reset', textContent: 'Back to suggested', title: "Score and time follow the match's size again" });
      back.addEventListener('click', () => this.followSize());
      line.append(el('span', { textContent: `Custom. Suggested for ${size}: ${what}.` }), back);
    }
    return [line];
  }

  /** Score and time follow the match's size again. */
  private followSize(): void {
    this.change((x) => ((x.scoreAuto = true), (x.timeAuto = true)));
  }

  /**
   * Why this setup can't be hosted for friends, or null. Three or four on one screen play here only
   * (docs/SPLIT_SCREEN.md, step 3): four views and hosting don't fit one computer.
   */
  private hostRefusal(playlist = this.setup.mode === 'core.coop' && !!this.setup.playlist): string | null {
    if (couchSeats() > 2) return 'Three or four on one screen play here only: hosting for friends takes two at most.';
    return playlist ? 'Playlists are played here only: pick "Just this map" to host.' : null;
  }

  /** Why this map or mode can't be hosted yet, or null: a Story map not won, one still to unlock (joining a match on it is fine). */
  private startRefusal(): string | null {
    return this.hostLock(this.currentMap()) ?? this.unlockLock('mode', this.setup.mode);
  }

  /**
   * The setup's foot, always in view (P2), in named parts: where the match runs, Offline (you and the bots, in this
   * browser) or Host online (the pause menu's Host tab means it: a join code and invite link for friends, who take bots'
   * places, and listed in the game browser when there's a community hub); whether you watch it (`watch`); why it can't
   * start here, if it can't (`refused`); and Start match, which does what both say, as Enter does. Saved setups are the
   * Presets tab's.
   */
  private footParts(players: number) {
    const playlist = this.setup.mode === 'core.coop' && !!this.setup.playlist;
    const hostWhy = this.hostRefusal(playlist);
    const online = this.hostOnline && !hostWhy;
    // With a community hub the match is listed publicly (the game browser); without one, friends join by code only.
    const listed = !!hubSetting();
    // Spectate: the same match with you watching (a bot plays your place); J joins the game.
    const nobody = players <= 1 ? 'Add bots first: there would be nobody to watch.' : playlist ? 'Playlists are played, not watched: pick "Just this map" to spectate.' : null;
    const watching = this.watching && !nobody;
    return {
      online,
      where: {
        off: hostWhy,
        tips: {
          offline: 'Just you and the bots, in this browser.',
          online: listed ? "Host the match from this browser: friends join with a code or invite link (Esc → Host shows them), taking bots' places; it's listed in the game browser too." : "Host the match from this browser: friends join with a code or invite link (Esc → Host shows them), taking bots' places.",
        },
        set: (on: boolean) => {
          this.hostOnline = on;
          this.refreshSetup();
        },
      },
      watch: {
        on: watching,
        off: nobody,
        tip: `Watch the match instead of playing it: you follow players or fly a free camera while ${online ? 'friends and bots play' : 'the bots go at it'} (a bot takes your place). ${isTouchDevice() ? 'Tap Join' : `Press ${keyFor('joinGame')}`} to join the game.`,
        set: (on: boolean) => {
          this.watching = on;
          this.refreshSetup();
        },
      },
      refused: this.startRefusal(),
      note: online ? (listed ? "Hosted for friends: listed in the game browser; they also join with the code (Esc → Host, in the match), taking bots' places." : "Hosted for friends: they join with the code (Esc → Host, in the match), taking bots' places.") : null,
      start: {
        tip: `${watching ? 'Start the match and watch it' : 'Start the match'}${online ? ` and host it for friends: they join with a code${listed ? ' or from the game browser' : ''}, taking bots' places` : watching ? ': the bots play, here' : ' here: you and the bots'} (Enter)`,
        press: () => this.start(),
      },
    };
  }

  /** Saved setups, in one place (P2): the Presets tab. Keeping this one by name, then each with its map and mode, to load or delete. */
  private savedSetups() {
    const saved = listSetups();
    const fallback = `${this.currentMap().metadata.name} ${MODE_LABEL[this.setup.mode]}`;
    const current = saved.find((x) => x.name === this.setupName);
    const same = !!current && JSON.stringify(current.setup) === JSON.stringify(this.setup);
    return {
      /** The one loaded last, and what a setup kept without a name is called. */
      name: this.setupName ?? '',
      fallback,
      /** Keep this setup by name; false (and a line saying why) when this browser keeps nothing. */
      keep: (typed: string): boolean => {
        const name = typed.trim() || fallback;
        if (!saveSetupAs(name, this.setup)) {
          this.setStatus("Couldn't save: this browser isn't keeping data for the game.");
          return false;
        }
        this.setupName = name;
        this.setStatus('');
        this.refreshSetup();
        return true;
      },
      items: saved.map((x) => {
        const m = this.maps.find((k) => k.key === (x.setup as { map?: unknown }).map);
        const mode = (x.setup as { mode?: GameMode }).mode;
        return {
          name: x.name,
          label: `${x.name}${x.name === this.setupName && !same ? ' (changed)' : ''}`,
          what: `${m ? m.metadata.name : 'A map that is not here any more'}${mode && MODE_LABEL[mode] ? ` · ${MODE_LABEL[mode]}` : ''}`,
          on: x.name === this.setupName,
          // (Mid-match the map stays: a setup for another map loads from Change map, or the menu.)
          off: this.pause && m?.key !== this.setup.map ? 'For another map: Change map first.' : null,
          load: () => this.loadSaved(x.name),
          remove: () => {
            deleteSetup(x.name);
            if (this.setupName === x.name) this.setupName = null;
            this.refreshSetup();
          },
        };
      }),
    };
  }

  /** The pause menu's Presets tab: a name and Save, then a row each (its map and mode; Load, Delete). */
  private savedList(saved: SetupParts['saved']): HTMLElement[] {
    const nameIn = el('input', { id: 'setup-save-name', placeholder: 'Name this setup', maxLength: 40, value: saved.name });
    nameIn.setAttribute('aria-label', 'Name this setup');
    const save = el('button', { type: 'button', id: 'setup-save', class: 'primary', textContent: 'Save' });
    save.addEventListener('click', () => saved.keep(nameIn.value));
    nameIn.addEventListener('keydown', (e) => e.key === 'Enter' && (e.preventDefault(), save.click()));
    const rows = saved.items.map((x) => {
      const load = el('button', { type: 'button', class: 'saved-load', textContent: 'Load', title: `Load "${x.name}"` });
      inert(load, x.off);
      load.addEventListener('click', () => !x.off && x.load());
      const del = el('button', { type: 'button', class: 'link saved-del', textContent: 'Delete', title: `Delete "${x.name}"` });
      del.setAttribute('aria-label', `Delete the saved setup ${x.name}`);
      del.addEventListener('click', x.remove);
      const row = el('div', { class: `saved-item${x.on ? ' on' : ''}` }, el('span', { class: 'saved-what' }, el('b', { textContent: x.label }), el('small', { textContent: x.what })), load, del);
      row.dataset.name = x.name;
      return row;
    });
    return [
      el('h4', { class: 'pane-title', textContent: 'Saved setups' }),
      el('div', { class: 'saved-row saved-new', id: 'setup-saved' }, nameIn, save),
      el('div', { class: 'saved-items', id: 'setup-saved-items' }, ...(rows.length ? rows : [el('p', { class: 'setup-hint', textContent: 'None yet. Save keeps this setup by name: its map, mode, teams and rules.' })])),
    ];
  }

  /** Your own bots (a bot set) in parts: what they are, Random (back to random ones), and Edit bots… (the Bots window). */
  private botSetRow(map: MapDocument, sizes: readonly number[], players: number) {
    const s = this.setup;
    const edit = el('button', { type: 'button', id: 'arcade-botset', textContent: s.botSet ? 'Edit bots…' : 'Name your bots…', title: 'Your own bots: names, looks, skill, style, team and squad' });
    // The Bots window loads on first open (botManager.ts; the menu's first download is on a budget).
    let opening = false;
    edit.addEventListener('click', async () => {
      if (document.getElementById('bot-manager') || opening) return;
      // (Over the pause menu the window needs the mouse: a lock held, or asked for and granted late, is let go.)
      if (this.pause) releasePointer();
      opening = true;
      // (In Match Setup with the design's look on it; over the pause menu it keeps its own.)
      const [{ botManager }] = await Promise.all([import('./botManager.ts'), this.pause ? null : import('./design/botsWindow.css')]).finally(() => (opening = false));
      if (document.getElementById('bot-manager')) return;
      const sides = sizes.length ? mapTeams(map, sizes.length) : [];
      const win = botManager({
        set: s.botSet ?? null,
        teams: sides.map((t, i) => ({ name: s.teamNames?.[i] || t.name, color: s.teamColors?.[i] || t.color })),
        presets: BOT_SET_PRESETS,
        applyLabel: 'Use these bots',
        note: `Bots join in this order${sizes.length ? ', each on its team (Auto: wherever needed)' : ''}. ${players} players in all, ${couchSeats() > 1 ? `the ${couchSeats()} at this screen` : 'you'} included.`,
        players: Math.max(0, players - couchSeats()),
        onApply: (set) => this.change((x) => (set ? (x.botSet = set) : delete x.botSet)),
        onClose: () => (document.getElementById('arcade-botset') as HTMLElement | null)?.focus(),
      });
      (this.pause ? (document.getElementById('pause') ?? document.body) : this.root).append(win);
    });
    const clear = el('button', { type: 'button', class: 'link', id: 'arcade-botset-clear', textContent: 'Random', title: 'Back to random bots', hidden: !s.botSet });
    clear.addEventListener('click', () => this.change((x) => delete x.botSet));
    return {
      label: 'Your bots',
      tip: 'Name your bots and pick their looks, skill, style, team and squad (bots in a squad stick together). Built-in sets too: Knights vs Space Crew, Zombie horde, Classic mix.',
      sum: el('span', { class: 'bot-set-sum', id: 'arcade-botset-sum', textContent: botSetLabel(s.botSet), title: botSetLabel(s.botSet) }),
      clear,
      edit,
    };
  }

  /**
   * The layout chips (owner, 2026-11-19, in place of the More layouts list): the map's pick when it's another shape,
   * 1v1, 2v2, 4v4, 8v8, 16v16, 32v32 (as far as this device and mode run) and FFA. A team layout moves a
   * free-for-all to Team Deathmatch (FFA moves teams to Deathmatch) when the map has it; a chip that can't work here
   * is greyed with the reason. `pick`: the map's own team layout (team modes); `sizes`: the teams now (null: FFA).
   */
  private layoutChips(current: ArcadeMap, pick: readonly number[] | undefined, sizes: readonly number[] | null, cap: number): HTMLElement {
    const s = this.setup;
    const teamModes = current.modes.filter((m) => isTeamMode(m));
    const ffaModes = current.modes.filter((m) => !isTeamMode(m) && !isCoopMode(m));
    const most = Math.max(cap, sizes ? 0 : deviceMaxPlayers());
    const now = sizes?.join(',') ?? 'ffa';
    const box = el('div', { class: 'size-chips layout-chips', id: 'setup-sizes', role: 'group' });
    box.setAttribute('aria-label', 'Team layouts');
    const chip = (id: string, label: string, value: string, tip: string, off: string | null, small?: string) => {
      const on = value === now;
      const b = el('button', { type: 'button', class: `size-chip${on ? ' on' : ''}` }, el('b', { textContent: label }), ...(small ? [el('small', { textContent: small })] : []));
      b.dataset.preset = id;
      b.dataset.tip = tip;
      b.setAttribute('aria-pressed', String(on));
      inert(b, off);
      b.addEventListener('click', () => {
        if (off || on) return;
        this.pickLayout(value, teamModes, ffaModes);
      });
      box.append(b);
      return b;
    };
    const teamOff = isTeamMode(s.mode) ? null : teamModes.length ? null : 'No team mode on this map.';
    const fixed = [1, 2, 4, 8, 16, 32].filter((n) => n * 2 <= most);
    const pickKey = pick?.join(',');
    const pickFixed = pick && pick.length === 2 && pick[0] === pick[1] && fixed.includes(pick[0]!);
    if (pick && !pickFixed) chip('pick', "Map's pick", pick.join(','), "The map's own team layout: what its maker set it up for.", teamOff, pick.join('v')).dataset.pick = '1';
    for (const n of fixed) {
      const b = chip(`${n}v${n}`, `${n}v${n}`, `${n},${n}`, `Two teams of ${n}: ${n * 2} players.`, teamOff);
      if (pickKey === `${n},${n}`) {
        b.dataset.pick = '1';
        b.classList.add('pick');
        b.dataset.tip = `Two teams of ${n}: the map's pick.`;
      }
    }
    const players = sizes ? sizes.reduce((a, b) => a + b, 0) : 0;
    chip('ffa', 'FFA', 'ffa', sizes ? `Free-for-all: everyone for themselves, ${Math.min(players, deviceMaxPlayers())} players.` : 'Free-for-all: everyone for themselves. How many: Bots, below.', isTeamMode(s.mode) && !ffaModes.length ? 'No free-for-all on this map.' : null);
    return box;
  }

  /**
   * Six team sizes in one press (Match Setup's design): the six largest of 1v1 to 32v32 that the map takes in this mode
   * and the device runs, with the map's own among them, marked; every other size is on the steppers. In a mode without
   * teams none is lit and a press goes to Team Deathmatch where the map has it (pickLayout). `own`: the map's own team
   * layout (team modes); `sizes`: the teams now (null: no teams).
   */
  private sixSizes(current: ArcadeMap, map: MapDocument, own: readonly number[] | undefined, sizes: readonly number[] | null) {
    const teamModes = current.modes.filter((m) => isTeamMode(m));
    const ffaModes = current.modes.filter((m) => !isTeamMode(m) && !isCoopMode(m));
    const mode = sizes ? this.setup.mode : teamModes.includes('core.tdm') ? 'core.tdm' : (teamModes[0] ?? 'core.tdm');
    const off = teamModes.length ? null : 'No team mode on this map.';
    return sixTeamSizes(Math.min(this.device().max, mapPlayerCaps(map, mode).max), own).map((teams) => {
      const label = teams.length <= 4 ? teams.join('v') : `${teams.length} teams`;
      const value = teams.join(',');
      const on = value === sizes?.join(',');
      const pick = value === own?.join(',');
      const even = teams.length === 2 && teams[0] === teams[1];
      return {
        id: even ? label : 'pick',
        label,
        tip: `${even ? `Two teams of ${teams[0]}` : teams.join('v')}: ${pick ? "the map's own size, what its maker set it up for" : `${teams[0]! * 2} players`}.`,
        on,
        off,
        pick,
        press: () => void (off || on || this.pickLayout(value, teamModes, ffaModes)),
      };
    });
  }

  /** A layout chip picked: `value` team sizes ("4,4") or "ffa"; the mode moves between teams and free-for-all where it must. */
  private pickLayout(value: string, teamModes: readonly GameMode[], ffaModes: readonly GameMode[]): void {
    if (value === 'ffa') {
      const players = isTeamMode(this.setup.mode) ? setupTeams(this.setup, this.currentMap().map!, deviceMaxPlayers()).reduce((a, b) => a + b, 0) : null;
      return this.change((x) => {
        if (!isTeamMode(x.mode)) return;
        x.mode = ffaModes.includes('core.deathmatch') ? 'core.deathmatch' : ffaModes[0]!;
        x.scoreLimit = BASE_RULES[x.mode].scoreLimit;
        x.scoreAuto = true;
        if (players) x.bots = Math.max(1, Math.min(deviceMaxPlayers(), players) - 1);
      });
    }
    const sizes = value.split(',').map(Number);
    this.evenTeams = sizes.every((n) => n === sizes[0]);
    this.change((x) => {
      if (!isTeamMode(x.mode)) {
        const pool = sizes.length > 2 ? teamModes.filter((m) => !isTwoTeamMode(m)) : teamModes;
        x.mode = pool.includes('core.tdm') ? 'core.tdm' : pool[0]!;
        x.scoreLimit = BASE_RULES[x.mode].scoreLimit;
        x.scoreAuto = true;
      }
      x.teams = sizes;
      if (x.playerTeam !== undefined && x.playerTeam >= sizes.length) x.playerTeam = sizes.length - 1;
    });
  }

  /** Load a saved setup by name (its map must still exist; a retired or training one's plays on the default map, with a line saying so). */
  private loadSaved(name: string): void {
    const found = listSetups().find((x) => x.name === name);
    const savedKey = (found?.setup as { map?: unknown } | undefined)?.map;
    const fallback = this.maps.find((m) => m.key === 'sandgate') ?? this.maps[0]!;
    const gone = found && !this.maps.some((m) => m.key === savedKey) ? unlistedMapNotice(savedKey, fallback.metadata.name) : null;
    const map = found && (gone ? fallback : this.maps.find((m) => m.key === savedKey));
    const setup = found && map ? normalizeSetup(gone ? { ...(found.setup as object), map: map.key } : found.setup, map.modes) : null;
    if (!setup) {
      this.setStatus(`"${name}" can't be loaded: its map isn't here any more.`);
      return void this.refreshSetup();
    }
    this.setup = setup;
    // (Its bot skill is the one saved with it: no longer following a new player's first matches.)
    if (!this.pause) this.ownSkill();
    this.setupName = name;
    this.stopped = null;
    // Even teams shows on again for a saved layout whose teams are matched.
    this.evenTeams = true;
    setLastSetup(name);
    this.saveSetup();
    this.setStatus(gone ?? '');
    this.setupScroll = 0;
    this.folds.delete('setup-saved');
    if (this.pause) return this.refreshSetup();
    this.go('play');
  }

  private saveSetup(): void {
    if (this.pause) return;
    storage('cs.arcade', JSON.stringify(this.setup));
    // (A new player's setup, saved before they picked a skill: it still follows, next visit too.)
    if (this.skillFollows) storage(SKILL_FOLLOWS_KEY, '1');
  }

  /**
   * Custom match's bot skill follows a new player's first matches (quickPlay.ts quickSkill: easy for three, then
   * normal; core-feel review, decision 11a) until they pick a skill themselves or load a saved setup. Without it the
   * easy start would be saved with the first change to the setup and stay for good.
   */
  private skillFollows = false;

  private followSkill(): void {
    if (!this.skillFollows) return;
    // A map's own bot skill (Match defaults) stands once the first matches are over; until then they're easy (owner,
    // 2026-12-15, decision 3b: a new player's easy bots win over the map's skill).
    const m = this.maps.find((x) => x.key === this.setup.map);
    const skill = followedSkill(quickSkill(loadQuickPrefs()), (m?.map?.matchDefaults ?? m?.defaults)?.skill);
    const changed = this.setup.skill !== skill;
    this.setup.skill = skill;
    // Past the first matches: normal (or the map's own), and the setup is the player's own from here on.
    if (skill !== 'easy') this.ownSkill();
    // (A setup already saved with the skill it had: saved again, so the next visit reads this one. Nothing saved yet
    // stays unsaved.)
    if (changed && storage('cs.arcade') !== null) this.saveSetup();
  }

  /** The player's own choice of bot skill from here on (they picked one, loaded a saved setup, or are past the first matches). */
  private ownSkill(): void {
    if (!this.skillFollows) return;
    this.skillFollows = false;
    storage(SKILL_FOLLOWS_KEY, '0');
  }

  /**
   * Start the match as the foot says: Offline, or Host online (listed in the game browser when there's a community
   * hub, and a join code for friends: the Host tab's Host online); with Spectate ticked you join it watching (a bot
   * plays your place; J joins the game). Once, however often it is pressed while the map is still on its way.
   */
  private start(): void {
    // (One has started: the menu is hidden, but until the next frame the button keeps the focus, and Enter held down presses it again.)
    if (this.root.hidden) return;
    const m = this.currentMap();
    // It can't be hosted here: the line over Start match says why (footParts), so that comes into view.
    const refused = this.startRefusal();
    if (refused) {
      const line = document.getElementById('arcade-refused');
      return line ? line.scrollIntoView({ block: 'nearest' }) : this.setStatus(refused);
    }
    if (!m.map) return this.starting.press(m);
    this.saveSetup();
    // The Recent tab: this map first.
    this.browse.recent = [m.key, ...this.browse.recent.filter((k) => k !== m.key)].slice(0, RECENT_MAPS);
    saveBrowsePrefs(this.browse);
    // What fits here: this device's limit (a setup saved on a bigger computer plays smaller on a phone).
    const { rules, fill } = rulesFromSetup(this.setup, m.map, playerCap(this.setup.mode, m.map, deviceMaxPlayers()).max);
    const playlist = this.setup.mode === 'core.coop' && !!this.setup.playlist && PLAYLISTS.some((p) => p.id === this.setup.playlist);
    const spectate = this.footParts(setupPlayers(this.setup, m.map, playerCap(this.setup.mode, m.map, this.device().max).max)).watch.on;
    this.watching = false;
    // On TDM, DM or CTF it becomes the Play picker's Again (that mode on this map, against bots); on any mode, a co-op
    // playlist too, it is one of a new player's first matches (quickPlay.ts quickPlays).
    // Again replays this whole setup, its size and rules (T02: it replayed the map's defaults, a 32v32 as 12v12).
    if (!spectate) saveQuickPrefs(QUICK_MODES.includes(this.setup.mode as QuickMode) ? playedQuick(loadQuickPrefs(), this.setup.mode as QuickMode, m.key, { setup: this.setup, size: matchSize(rules, fill) }) : countedPlay(loadQuickPrefs()));
    // A co-op playlist starts on its own first map; the chain carries on from there (played, offline).
    if (playlist) return this.hooks.playPlaylist(this.setup.playlist!, fill, this.setup.skill, this.setup.botSet ?? null);
    // Team modes: bots fill every team to its size and you take a place on one; otherwise the bot filler counts you too.
    this.hooks.playLocal(m.map, rules, fill, this.setup.skill, this.hostOnline && !this.hostRefusal(), this.setup.botSet ?? null, spectate);
  }

  // ---------------------------------------------------------------- host: the pause menu's Host tab

  /**
   * Match Setup's own tabs (Match setup, Bots & AI, Rules, Presets) for the match being played, in the pause menu's
   * Host tab (owner, 2026-11-19, "a"): `setup` the match as it plays, on its map (fixed: Change map moves it); every
   * change goes to `onChange`, and `live` names the controls that apply now (the rest say At restart). `set` draws
   * another setup; `close` ends it.
   */
  pauseSetup(o: { setup: MatchSetup; map: MapDocument; max: number; live: readonly string[]; onChange: (s: MatchSetup) => void }): { root: HTMLElement; set(s: MatchSetup): void; close(): void } {
    // A map the list doesn't offer (a retired one, by ?offline=): drawn from the match's own copy.
    const found = this.maps.find((m) => m.key === o.setup.map || m.metadata.id === o.setup.map) ?? { key: o.setup.map, metadata: o.map.metadata, load: () => Promise.resolve(o.map), blurb: '', modes: playableModes(o.map), bots: Math.max(0, o.setup.bots) };
    // The menu's own setup goes (the same ids): the menu draws it again when it's back.
    this.body.replaceChildren();
    const root = el('div', { class: 'setup pause-setup', id: 'pause-setup' });
    const p = { root, setup: { ...o.setup, map: found.key }, entry: Object.assign(Object.create(found) as ArcadeMap, { map: o.map }), max: o.max, live: o.live, onChange: o.onChange };
    const draw = () => {
      this.pause = p;
      this.fillSetup(root);
    };
    draw();
    return {
      root,
      set: (s) => {
        p.setup = { ...s, map: found.key };
        draw();
      },
      close: () => void (this.pause === p && (this.pause = null)),
    };
  }

  // ---------------------------------------------------------------- host: change map mid-match

  /**
   * The map picker for a host changing map mid-match (pause menu → Match →
   * Change map): the Arcade's map cards with their screenshots, for one mode
   * at a time (tabs: every mode the maps offer). `suiteOnly`: only maps of our
   * suite (servers and Host game); otherwise `own` maps join too (offline:
   * your MapMaker maps).
   */
  hostMapPicker(o: { mode: GameMode; current: string; suiteOnly: boolean; isSuite: (id: string) => boolean; own?: readonly ArcadeMap[]; title?: string; onPick: (m: ArcadeMap, mode: GameMode) => void; onClose: () => void }): HTMLElement {
    // (A Story map not won yet isn't offered: it can't be hosted.)
    const maps = [...this.maps.filter((m) => (!o.suiteOnly || (!m.group && o.isSuite(m.metadata.id))) && !this.hostLock(m)), ...(o.suiteOnly ? [] : (o.own ?? []))];
    const modes = MENU_MODES.filter((mode) => maps.some((m) => m.modes.includes(mode)));
    let mode: GameMode = modes.includes(o.mode) ? o.mode : (modes[0] ?? 'core.deathmatch');
    let picked: ArcadeMap | null = null;
    const cards = el('div', { class: 'map-cards' });
    const tabs = el('div', { class: 'tabs hm-modes' });
    const chosen = el('span', { class: 'hm-chosen' });
    const go = el('button', { class: 'primary', id: 'hm-go', textContent: o.title ?? 'Change map', disabled: true });
    const close = el('button', { class: 'hm-close', id: 'hm-close', textContent: 'Cancel' });
    close.addEventListener('click', () => o.onClose());
    // Back, top left (as on every screen and window): the same as Cancel.
    const back = el('button', { type: 'button', class: 'back-btn', id: 'hm-back', title: 'Back without changing the map (Esc)' }, el('span', { textContent: '◀' }), 'Back');
    back.firstElementChild!.setAttribute('aria-hidden', 'true');
    back.addEventListener('click', () => o.onClose());
    go.addEventListener('click', () => picked && o.onPick(picked, mode));
    const lazy = lazyPlans(cards);
    const draw = () => {
      tabs.replaceChildren(...modes.map((m) => {
        const b = el('button', { class: `tab${m === mode ? ' on' : ''}`, textContent: MODE_LABEL[m] });
        b.dataset.mode = m;
        b.addEventListener('click', () => {
          mode = m;
          if (picked && !picked.modes.includes(m)) picked = null;
          draw();
        });
        return b;
      }));
      cards.replaceChildren();
      let group: string | undefined;
      for (const m of maps.filter((x) => x.modes.includes(mode))) {
        if (m.group !== group) {
          group = m.group;
          if (group) cards.append(el('h4', { class: 'map-group', textContent: `${group} maps` }));
        }
        const here = m.metadata.id === o.current;
        const { card, draw: drawPlan } = mapCard(m, picked === m, here ? 'Playing now' : undefined);
        card.dataset.id = m.metadata.id;
        card.addEventListener('click', () => {
          picked = m;
          // Fetch it now, so Change map goes ahead the moment it's pressed.
          void m.load().catch(() => undefined);
          draw();
        });
        cards.append(card);
        lazy(card, drawPlan);
      }
      chosen.textContent = picked ? `${picked.metadata.name} · ${MODE_LABEL[mode]}` : 'Pick a map';
      go.disabled = !picked;
    };
    draw();
    return el('div', { class: 'host-maps', id: 'host-maps' }, el('div', { class: 'hm-head' }, back, el('h3', { textContent: o.title ?? 'Change map' }), tabs), cards, el('div', { class: 'hm-foot' }, chosen, close, go));
  }

  // ---------------------------------------------------------------- character select

  /** Everyone on Character Select: the built-in looks (roster order) and the NPC skins offered to players. */
  private roster(): { id: string; name: string; group: string; sortAs?: string }[] {
    return [
      // An experimental character sits under Experimental, not with its group (the same rule as an experimental map),
      // unless it is in a collection (the Chrono Crew), which lists its own whatever their tier (characterSectionOf).
      // A variant (the chimp's looks) is picked on its base's variant picker, not a tile of its own.
      // A MapMaker-only look (npcOnly) is no one's pick.
      ...CORE_LOOKS.filter((l) => !l.variantOf && !l.npcOnly).map((l) => ({ id: l.id, name: l.name, group: l.collection ?? (characterTier(l) === 'experimental' ? EXPERIMENTAL_SECTION : (lookGroup(l.id) ?? 'mine')), ...(l.sortAs ? { sortAs: l.sortAs } : {}) })),
      ...PLAYER_NPC_LOOKS.map((l) => ({ id: l.id, name: l.name, group: lookGroup(l.id) ?? 'mine' })),
    ];
  }

  /** Character Select's sections, in CHARACTER_GROUPS order: each group anyone is in (listed by name), then Experimental when anyone is. */
  private charSections(roster = this.roster()): { id: string; label: string; looks: { id: string; name: string }[] }[] {
    return characterSections(roster);
  }

  /**
   * Character Select: one grid that scrolls through every section (a compact header each: name and count),
   * with a jump strip above it that lights the section in view; a chip, or Q / E (LB / RB), scrolls to one.
   */
  private characters(): HTMLElement {
    const sections = this.charSections();
    const selected = this.previewed ?? this.look;
    // The tile a variant look stands under: its base's.
    const tileOf = (id: string) => lookVariants(CORE_LOOKS, id)[0]?.id ?? id;
    const mine = tileOf(this.look);

    // Q / E (LB / RB) at the ends of the strip: buttons too.
    const bumper = (dir: 1 | -1) => {
      // On a touch screen an arrow instead of the key caps (style.css).
      const b = el('button', { type: 'button', class: 'bumper-btn', title: `${dir > 0 ? 'Next' : 'Previous'} section (${dir > 0 ? 'E' : 'Q'})` }, ...glyphs(dir > 0 ? 'E' : 'Q', dir > 0 ? 'RB' : 'LB'), el('span', { class: 'bumper-arrow', textContent: dir > 0 ? '▶' : '◀' }));
      b.setAttribute('aria-label', `${dir > 0 ? 'Next' : 'Previous'} section`);
      b.addEventListener('click', () => this.cycle(dir));
      return b;
    };
    const chips = el('div', { class: 'char-jump-chips' });
    for (const s of sections) {
      const n = s.looks.length;
      // The count is in the section's header (and the chip's tooltip), so the strip fits on one line.
      const chip = el('button', { type: 'button', class: 'char-chip', title: `${s.label}: ${n} character${n === 1 ? '' : 's'}`, textContent: s.label });
      chip.dataset.section = s.id;
      chip.addEventListener('click', () => this.jumpToSection(s.id));
      chips.append(chip);
    }
    // Search by name, and Favourites only (the star on a portrait keeps one; docs/MOBILE_AUDIT.md, proposal 4).
    const search = el('input', { type: 'search', id: 'char-search', class: 'char-search', placeholder: 'Search…', value: this.charQuery, maxLength: 30, autocomplete: 'off' });
    search.setAttribute('aria-label', 'Search characters');
    const favsOnly = el('button', { type: 'button', id: 'char-favs-only', class: `char-favs-only${this.charFavsOnly ? ' on' : ''}`, title: 'Favourites only', textContent: '★' });
    favsOnly.setAttribute('aria-pressed', String(this.charFavsOnly));
    favsOnly.setAttribute('aria-label', 'Favourites only');
    const jump = el('nav', { class: 'char-jump' }, bumper(-1), withStripArrows(chips), bumper(1), el('div', { class: 'char-find' }, search, favsOnly));
    jump.setAttribute('aria-label', 'Character sections');

    const grid = el('div', { class: 'char-grid loading' });
    const favs = new Set(loadCharFavs());
    // The shipped pictures appear together once they're all decoded (not face by face); a portrait drawn live
    // here (a look new since the last capture) shimmers in its own tile until it's ready,
    // instead of holding back the whole grid.
    // Live ones start once the shipped ones are up: drawing one blocks the page (it reads the picture back from the
    // GPU), which held the whole grid back for seconds.
    const pending: Promise<void>[] = [];
    const live: (() => void)[] = [];
    const makeTile = (c: { id: string; name: string }): HTMLElement => {
      const img = el('img', { alt: c.name });
      const tile = el('button', { class: `char-tile${c.id === mine ? ' on' : ''}${c.id === tileOf(selected) ? ' previewing' : ''}`, title: c.name }, img, el('span', { textContent: c.name }));
      // Your current character wears a badge; the one shown (previewed) is outlined.
      if (c.id === mine) tile.append(el('em', { class: 'chosen-badge', textContent: 'Chosen' }));
      // A character still to unlock (net/unlocks.ts): a silhouette with a padlock and how to earn them.
      const lockedHint = c.id === mine ? null : this.lockHint('character', c.id);
      if (lockedHint) {
        tile.classList.add('locked');
        tile.title = `${c.name}: ${lockedHint}`;
        tile.append(lockBadge(lockedHint));
      }
      // A favourite's star (a span: buttons can't hold buttons), shown on hover, focus, a touch screen, or when kept.
      const fav = favs.has(c.id);
      const star = el('span', { class: `char-fav${fav ? ' on' : ''}`, role: 'button', tabIndex: -1, title: fav ? 'Favourite: tap to drop' : 'Keep as a favourite', textContent: fav ? '★' : '☆' });
      star.setAttribute('aria-pressed', String(fav));
      star.setAttribute('aria-label', `Favourite: ${c.name}`);
      const flip = (e: Event) => {
        e.stopPropagation();
        e.preventDefault();
        const now = toggleCharFav(c.id);
        if (now) favs.add(c.id);
        else favs.delete(c.id);
        for (const s of grid.querySelectorAll<HTMLElement>(`.char-tile[data-look="${CSS.escape(c.id)}"] .char-fav`)) {
          s.classList.toggle('on', now);
          s.textContent = now ? '★' : '☆';
          s.setAttribute('aria-pressed', String(now));
        }
        if (this.charFavsOnly) filter();
      };
      star.addEventListener('click', flip);
      star.addEventListener('pointerdown', (e) => e.stopPropagation());
      tile.append(star);
      const load = () =>
        this.portraits.get(c.id).then(
          async (src) => {
            img.src = src;
            await img.decode().catch(() => undefined);
          },
          () => undefined,
        );
      if (SHIPPED_PORTRAITS[c.id]) pending.push(load());
      else {
        tile.classList.add('loading');
        live.push(() => void load().then(() => tile.classList.remove('loading')));
      }
      tile.dataset.look = c.id;
      // A click (tap, Enter, controller A) shows them; nothing happens on hover, so the mouse is free to turn
      // them round. Enter / A again on the one shown, a double-click or the Choose button picks them.
      tile.addEventListener('click', (e) => (e.detail === 0 && this.previewed === c.id ? this.select(c.id) : this.preview(c.id)));
      tile.addEventListener('dblclick', () => this.select(c.id));
      // Resting on a tile (the pointer, or keyboard / controller focus) fetches that character's files, and its
      // row neighbours' after it: a pick then has them, or most of them, already.
      tile.addEventListener('pointerenter', () => this.prefetchSoon(tile));
      tile.addEventListener('focus', () => this.prefetchSoon(tile));
      tile.addEventListener('pointerleave', () => clearTimeout(this.prefetchTimer));
      return tile;
    };
    for (const s of sections) {
      const tiles = el('div', { class: 'char-sec-tiles' }, ...s.looks.map(makeTile));
      // A place kept for a character the story unlocks (the Chrono Crew's 14th): an Unknown tile until then.
      for (const _ of vacantCollectionPlaces(s.id, myStoryProgress().characters)) {
        const unknown = el('div', { class: 'char-unknown', title: 'Unknown: joins the crew when the story is complete' }, el('b', { textContent: '?' }), el('span', { textContent: 'Unknown' }));
        unknown.setAttribute('aria-label', 'Unknown crew member, locked');
        tiles.append(unknown);
      }
      const sec = el('section', { class: 'char-sec' }, el('h4', { class: 'char-sec-head' }, el('span', { textContent: s.label }), el('b', { textContent: String(s.looks.length) })), tiles);
      sec.dataset.section = s.id;
      sec.setAttribute('aria-label', s.label);
      grid.append(sec);
    }
    // The search and Favourites only: tiles that don't match hide, and so do sections (and their chips) left empty.
    const empty = el('p', { class: 'char-empty', hidden: true });
    grid.append(empty);
    const filter = () => {
      const q = this.charQuery.trim().toLowerCase();
      let shown = 0;
      for (const sec of grid.querySelectorAll<HTMLElement>('.char-sec')) {
        let n = 0;
        for (const t of sec.querySelectorAll<HTMLElement>('.char-tile[data-look]')) {
          const name = (t.title || '').toLowerCase();
          const ok = (!q || name.includes(q)) && (!this.charFavsOnly || favs.has(t.dataset.look!));
          t.hidden = !ok;
          if (ok) n++;
        }
        for (const u of sec.querySelectorAll<HTMLElement>('.char-unknown')) u.hidden = !!q || this.charFavsOnly;
        sec.hidden = n === 0 && (!!q || this.charFavsOnly);
        chips.querySelector<HTMLElement>(`.char-chip[data-section="${CSS.escape(sec.dataset.section!)}"]`)?.toggleAttribute('hidden', sec.hidden);
        shown += n;
      }
      empty.hidden = shown > 0;
      empty.textContent = this.charFavsOnly && !favs.size ? 'No favourites yet: the star on a portrait keeps one here.' : `No characters match${q ? ` "${this.charQuery.trim()}"` : ''}${this.charFavsOnly ? ' among your favourites' : ''}.`;
      onScroll();
    };
    search.addEventListener('input', () => {
      this.charQuery = search.value;
      grid.scrollTop = 0;
      filter();
    });
    favsOnly.addEventListener('click', () => {
      this.charFavsOnly = !this.charFavsOnly;
      favsOnly.classList.toggle('on', this.charFavsOnly);
      favsOnly.setAttribute('aria-pressed', String(this.charFavsOnly));
      grid.scrollTop = 0;
      filter();
    });
    void Promise.all(pending).then(() => {
      grid.classList.remove('loading');
      for (const start of live) start();
    });
    // Fade the bottom edge while there's more below; light the section in view.
    const onScroll = () => {
      grid.classList.toggle('more', grid.scrollTop + grid.clientHeight < grid.scrollHeight - 4);
      if (!this.charJumping) this.markSection(this.sectionInView(grid));
    };
    grid.addEventListener('scroll', onScroll, { passive: true });
    // Your own scrolling (wheel, trackpad, touch, the scroll bar) takes over from a jump under way.
    const takeOver = () => {
      cancelAnimationFrame(this.charGlide);
      this.charJumping = false;
    };
    for (const ev of ['wheel', 'touchstart', 'pointerdown'] as const) grid.addEventListener(ev, takeOver, { passive: true });
    new ResizeObserver(onScroll).observe(grid);
    if (this.charQuery || this.charFavsOnly) requestAnimationFrame(filter);
    // Open on your character (or the one shown): their section scrolled to, unless they're in the first view.
    this.charSection = null;
    requestAnimationFrame(() => {
      const t = grid.querySelector<HTMLElement>(`.char-tile[data-look="${CSS.escape(tileOf(selected))}"]`);
      if (t && t.offsetTop + t.offsetHeight > grid.clientHeight) grid.scrollTop = (t.closest<HTMLElement>('.char-sec')?.offsetTop ?? 0);
      this.markSection(this.sectionInView(grid));
    });

    const info = el('div', { class: `char-info panel${this.charSheet ? ' sheet-open' : ''}`, id: 'char-info' });
    this.fillInfo(info, selected);
    // The loading bar under the hero's feet while a pick loads (MenuScene places and fills it).
    const bar = el('div', { class: 'char-loadbar', id: 'char-loadbar' }, el('i'));
    bar.setAttribute('aria-hidden', 'true');
    this.scene.setLoadBar(bar);
    const page = el('div', { class: 'screen characters' }, this.head('Character <em>Select</em>'), jump, grid, info, this.spinZone(), bar);
    const way = stageWay();
    if (way) this.stage = new Stage(way, page, this.scene, (host) => this.hooks.placeCanvas?.(host), selected);
    return page;
  }

  private prefetchTimer = 0;

  /** After a short rest on a tile, prefetch its character (and, at low priority, the tiles either side of it). */
  private prefetchSoon(tile: HTMLElement): void {
    clearTimeout(this.prefetchTimer);
    this.prefetchTimer = window.setTimeout(() => {
      const id = tile.dataset.look;
      if (!id || !tile.isConnected) return;
      const near = [tile.previousElementSibling, tile.nextElementSibling].flatMap((t) => (t instanceof HTMLElement && t.dataset.look && !t.hidden ? [t.dataset.look] : []));
      this.scene.prefetch(id, near);
    }, PREFETCH_DWELL_MS);
  }

  /** The section at the top of the grid's view (the last one once the grid is scrolled to its end). */
  private sectionInView(grid: HTMLElement): string | null {
    const secs = [...grid.querySelectorAll<HTMLElement>('.char-sec:not([hidden])')];
    if (!secs.length) return null;
    if (grid.scrollTop > 0 && grid.scrollTop + grid.clientHeight >= grid.scrollHeight - 2) return secs[secs.length - 1]!.dataset.section!;
    let at = secs[0]!;
    for (const s of secs) if (s.offsetTop <= grid.scrollTop + 24) at = s;
    return at.dataset.section!;
  }

  /** Light a section's chip in the jump strip (and keep the chip in view on a narrow strip). */
  private markSection(id: string | null): void {
    if (!id || id === this.charSection) return;
    this.charSection = id;
    const strip = this.body.querySelector<HTMLElement>('.char-jump-chips');
    for (const c of strip?.querySelectorAll<HTMLElement>('.char-chip') ?? []) {
      const on = c.dataset.section === id;
      c.classList.toggle('on', on);
      c.setAttribute('aria-current', on ? 'true' : 'false');
      if (on && strip && strip.scrollWidth > strip.clientWidth) strip.scrollLeft = c.offsetLeft - (strip.clientWidth - c.offsetWidth) / 2;
    }
  }

  /** Scroll Character Select's grid to a section; `focus` (Q / E, LB / RB) also moves the focus to its first portrait. */
  private jumpToSection(id: string, focus = false): void {
    const grid = this.body.querySelector<HTMLElement>('.char-grid');
    const sec = grid?.querySelector<HTMLElement>(`.char-sec[data-section="${CSS.escape(id)}"]`);
    if (!grid || !sec) return;
    this.markSection(id);
    this.glideGrid(grid, Math.min(sec.offsetTop, grid.scrollHeight - grid.clientHeight));
    if (focus) sec.querySelector<HTMLElement>('.char-tile')?.focus({ preventScroll: true });
  }

  /**
   * Scroll the grid to `top` over a quarter of a second (at once with reduced motion). Our own easing,
   * not scrollTo's smooth: a second smooth scrollTo while one is starting (Q, Q) left the grid where it was.
   */
  private glideGrid(grid: HTMLElement, top: number): void {
    cancelAnimationFrame(this.charGlide);
    const from = grid.scrollTop;
    const d = top - from;
    if (Math.abs(d) < 1 || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      grid.scrollTop = top;
      this.charJumping = false;
      return;
    }
    this.charJumping = true;
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 260);
      grid.scrollTop = from + d * (1 - (1 - k) ** 3);
      if (k < 1) this.charGlide = requestAnimationFrame(step);
      else this.charJumping = false;
    };
    this.charGlide = requestAnimationFrame(step);
  }

  /** Q / E (LB / RB) on Character Select: the previous or next section (round from the last to the first). */
  private stepSection(dir: 1 | -1): void {
    const ids = [...this.body.querySelectorAll<HTMLElement>('.char-sec:not([hidden])')].map((s) => s.dataset.section!);
    if (!ids.length) return;
    const i = Math.max(0, ids.indexOf(this.charSection ?? ids[0]!));
    this.jumpToSection(ids[(i + dir + ids.length) % ids.length]!, true);
  }

  /**
   * Arrow keys / d-pad over Character Select's portraits: left and right go to the previous or next one
   * (on across the end of a row or section), up and down to the nearest one in the row above or below,
   * in this section or the next. False when the focus isn't on the grid (the caller moves it as usual).
   */
  private gridMove(dx: number, dy: number): boolean {
    if (this.screen !== 'characters') return false;
    const grid = this.body.querySelector<HTMLElement>('.char-grid');
    const f = document.activeElement as HTMLElement | null;
    if (!grid || (f && f !== document.body && !grid.contains(f))) return false;
    const tiles = [...grid.querySelectorAll<HTMLElement>('.char-tile')].filter((t) => !t.hidden && !t.closest('[hidden]'));
    const from = f && grid.contains(f) ? f : (grid.querySelector<HTMLElement>('.char-tile.previewing') ?? tiles[0]);
    if (!from) return false;
    let to: HTMLElement | undefined;
    if (!f || !grid.contains(f)) to = from;
    else if (dx) to = tiles[tiles.indexOf(from) + dx];
    else {
      const r = from.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const rows = tiles.map((t) => ({ t, r: t.getBoundingClientRect() })).filter(({ r: o }) => (dy > 0 ? o.top >= r.bottom - 2 : o.bottom <= r.top + 2));
      if (rows.length) {
        const rowTop = dy > 0 ? Math.min(...rows.map((o) => o.r.top)) : Math.max(...rows.map((o) => o.r.top));
        to = rows.filter((o) => Math.abs(o.r.top - rowTop) < 2).sort((a, b) => Math.abs(a.r.left + a.r.width / 2 - cx) - Math.abs(b.r.left + b.r.width / 2 - cx))[0]?.t;
      }
    }
    if (!to) return true;
    to.focus({ preventScroll: true });
    // Into view below the section's sticky header.
    const g = grid.getBoundingClientRect();
    const t = to.getBoundingClientRect();
    const head = (to.closest('.char-sec')?.querySelector<HTMLElement>('.char-sec-head')?.offsetHeight ?? 0) + 6;
    if (t.top < g.top + head) grid.scrollTop -= g.top + head - t.top;
    else if (t.bottom > g.bottom - 6) grid.scrollTop += t.bottom - g.bottom + 6;
    return true;
  }

  /** Over the hero, beside the grid: drag (mouse or touch) to turn them round and see the whole look; or the turn buttons. */
  private spinZone(): HTMLElement {
    const zone = el('div', { class: 'char-spin', title: 'Drag to turn' });
    let last: { x: number; t: number } | null = null;
    let speed = 0;
    zone.addEventListener('pointerdown', (e) => {
      zone.setPointerCapture(e.pointerId);
      last = { x: e.clientX, t: e.timeStamp };
      speed = 0;
      this.scene.spin(0);
    });
    zone.addEventListener('pointermove', (e) => {
      if (!last) return;
      // A drag across a quarter of the window is about half a turn.
      const turn = ((e.clientX - last.x) / Math.max(320, window.innerWidth)) * Math.PI * 2 * 1.2;
      const dt = Math.max(1, e.timeStamp - last.t) / 1000;
      speed = speed * 0.5 + (turn / dt) * 0.5;
      this.scene.spin(turn);
      last = { x: e.clientX, t: e.timeStamp };
    });
    const end = (e: PointerEvent) => {
      if (!last) return;
      // A flick keeps turning; a drag that stopped before letting go doesn't.
      this.scene.spin(0, e.timeStamp - last.t < 80 ? Math.max(-12, Math.min(12, speed)) : 0);
      last = null;
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
    const turn = (dir: number, label: string, text: string) => {
      const b = el('button', { class: 'spin-btn', title: label, textContent: text });
      b.setAttribute('aria-label', label);
      b.addEventListener('pointerdown', (e) => e.stopPropagation());
      b.addEventListener('click', () => this.scene.spin(0, dir * 5.2));
      return b;
    };
    // The turn keys (, and .) are shown here, by the buttons that do the same, rather than in the bottom bar.
    zone.append(el('div', { class: 'spin-bar' }, turn(-1, 'Turn left (,)', '⟲'), el('span', { class: 'spin-label' }, 'Drag to turn', el('kbd', { class: 'g-kbm', textContent: ', .' })), turn(1, 'Turn right (.)', '⟳')));
    return zone;
  }

  private fillInfo(info: HTMLElement, id: string): void {
    const l = getLook(id);
    const name = this.lookName(id);
    const img = el('img', { alt: '' });
    void this.portraits.get(id).then((src) => (img.src = src), () => undefined);
    const outfits = [...new Set(l.parts.map((p) => partInfo(p)?.outfit).filter((x): x is 'ranger' | 'peasant' | 'athlete' => !!x))].map((o) => FAMILY_LABEL[o]).join(' / ');
    // What you spawn with in the match setup's weapon set (the setup's own, else its map's default; Standard: the mode's).
    const kitSet = getWeaponSet(matchWeaponSet({ weaponSet: this.setup.weaponSet }, this.currentMap().map ?? null));
    // A set's grenades are dealt one a life (weaponSets.ts throwableFor): all of them named, or frags.
    const { getWeapon, setThrowables, withThematic } = weapons();
    const grenades = (setThrowables(kitSet) ?? ['frag' as const]).map((k) => THROWABLE_DEFS[k].displayName);
    const grenade = grenades.length > 1 ? `${grenades.join(' / ')}, one each life` : grenades[0]!;
    const loadout = el(
      'div',
      { class: 'loadout' },
      el('h4', { textContent: kitSet.id === 'standard' ? 'Loadout' : `Loadout · ${kitSet.name}` }),
      // The character's thematic loadout in place of the kit's weapons in its slots (shared sim/characterLoadouts.ts).
      ...withThematic(kitSet.spawn ?? DEFAULT_RULES[this.setup.mode]?.startingWeapons ?? DEFAULT_RULES['core.deathmatch'].startingWeapons, id).map((w) => {
        const icon = weaponIcon(w, 'wicon large');
        const own = thematicLoadout(id)?.includes(w);
        const span = el('span', { title: own ? `${getWeapon(w).displayName}: ${name}'s own (your class or Try it pick still wins)` : getWeapon(w).displayName }, ...(icon ? [icon] : []), getWeapon(w).displayName);
        if (own) span.dataset.thematic = w;
        return span;
      }),
      ...(kitSet.randomGun ? [el('span', { title: `A random main gun of the ${kitSet.name} set, a new one each life` }, '＋ A random gun each life')] : []),
      el('span', { title: `${grenade} (${keyFor('throw')})` }, `● ${grenades.length > 3 ? 'A grenade of the set each life' : grenade}`),
    );
    // Character stats (shown while the match setup plays with them): each against everyone's range.
    const stats = this.setup.stats === false ? null : statBars(id, this.setup.sizes !== false);
    const chosen = id === this.look;
    // A character still to unlock (net/unlocks.ts): shown, but the button says how to earn them.
    const locked = chosen ? null : this.lockHint('character', id);
    const choose = el('button', { id: 'char-choose', class: `primary${locked ? ' locked' : ''}`, disabled: chosen || !!locked, textContent: chosen ? 'Chosen' : locked ? `Locked: ${locked}` : `Choose ${name}`, title: chosen ? 'Your character now' : locked ? `${this.unlockLock('character', id)}` : `Play as ${name} (Enter, controller A)` });
    choose.addEventListener('click', () => this.select(id));
    const role = npcLookRole(id);
    if (role) {
      // An NPC skin: their look only; you keep a player's body, health and loadout.
      const group = lookGroup(id);
      const kind = group ? CHARACTER_GROUP_LABELS[group] : NPC_ROLE_SPECS[role].creature ? 'Creature' : 'Soldier';
      info.replaceChildren(this.sheetToggle(), img, el('div', { class: 'who' }, el('h3', { textContent: name }), el('p', { textContent: `Play as the ${name}. Looks only: same hitbox, health and loadout as everyone else.` }), el('div', { class: 'tags' }, el('span', { textContent: 'NPC' }), el('span', { textContent: kind }))), loadout, el('div', { class: 'char-actions' }, choose));
      return;
    }
    const bot = CHARACTER_PROFILES[id];
    const style = bot ? botStyleLine(bot) : '';
    // A character with variant looks (the chimp): its picker, each look shown on a click and chosen with Choose. Each
    // variant is its own unlock (shared campaign/unlocks.ts), off for now behind CHARACTER_LOCKS_ON, so all are open.
    const variants = lookVariants(CORE_LOOKS, id);
    const unlocks = variants.length ? unlockState(startingCharacters(CORE_LOOKS), myStoryProgress()) : null;
    const picker = variants.length
      ? el(
          'div',
          { class: 'char-variants', id: 'char-variants', role: 'group' },
          ...variants.map((v) => {
            const open = characterUnlocked(v.id, unlocks!);
            const b = el('button', { type: 'button', class: `char-variant${v.id === id ? ' on' : ''}${open ? '' : ' locked'}`, title: open ? `${v.variant}: ${v.name}` : `${v.variant}: locked (unlock it in Story or by playing)`, textContent: open ? v.variant! : `🔒 ${v.variant}` });
            b.dataset.look = v.id;
            b.setAttribute('aria-pressed', String(v.id === id));
            b.addEventListener('click', () => this.preview(v.id));
            return b;
          }),
        )
      : null;
    picker?.setAttribute('aria-label', 'Variants');
    info.replaceChildren(
      this.sheetToggle(),
      img,
      el('div', { class: 'who' }, el('h3', { textContent: name }), el('p', { textContent: LOOK_BIOS[id] ?? '' }), ...(style ? [el('p', { class: 'bot-style', textContent: style })] : []), el('div', { class: 'tags' }, ...(lookGroup(id) ? [el('span', { textContent: CHARACTER_GROUP_LABELS[lookGroup(id)!] })] : []), ...(lookBranch(id) ? [el('span', { textContent: CHARACTER_BRANCHES.find((b) => b.id === lookBranch(id))!.label })] : []), ...(l.whole ? [el('span', { textContent: 'Original' })] : [el('span', { textContent: l.body === 'male' ? 'Male' : 'Female' }), el('span', { textContent: outfits })]))),
      ...(picker ? [picker] : []),
      ...(stats ? [stats] : []),
      loadout,
      el('div', { class: 'char-actions' }, choose),
    );
  }

  /**
   * A phone's details sheet (style.css: Character Select on a phone): its handle pulls it up or lets it down. Down, the
   * sheet is a strip with the name and Choose; up, everything (stats, loadout).
   */
  private sheetToggle(): HTMLElement {
    const b = el('button', { type: 'button', class: 'char-sheet-toggle', id: 'char-sheet-toggle', title: this.charSheet ? 'Hide the details' : 'Show the details' }, el('span', { textContent: this.charSheet ? '▾' : '▴' }));
    b.setAttribute('aria-expanded', String(this.charSheet));
    b.setAttribute('aria-label', this.charSheet ? 'Hide the details' : 'Show the details');
    b.addEventListener('click', () => this.setCharSheet(!this.charSheet));
    return b;
  }

  private setCharSheet(open: boolean): void {
    this.charSheet = open;
    const info = this.body.querySelector<HTMLElement>('.char-info');
    if (!info) return;
    info.classList.toggle('sheet-open', open);
    info.querySelector('.char-sheet-toggle')?.replaceWith(this.sheetToggle());
  }

  private preview(id: string): void {
    this.previewed = id;
    // A phone: the details come up with the character shown (a tap on the one already up lets the sheet stay). Not over the stage, which shows them.
    if (!this.stage) {
      this.charSheet = true;
      this.body.querySelector('.char-info')?.classList.add('sheet-open');
    }
    this.scene.setLook(id);
    this.stage?.show(id);
    const tile = lookVariants(CORE_LOOKS, id)[0]?.id ?? id;
    for (const t of this.body.querySelectorAll<HTMLElement>('.char-tile[data-look]')) t.classList.toggle('previewing', t.dataset.look === tile);
    const info = this.body.querySelector('.char-info');
    if (info) this.fillInfo(info as HTMLElement, id);
  }

  /** Choose: they're yours, and you're back where Character Select was opened from (Profile shows them). */
  private select(id: string): void {
    // Character locks (shared campaign/unlocks.ts): off for now behind CHARACTER_LOCKS_ON, so this never refuses yet.
    if (!characterUnlocked(id, unlockState(startingCharacters(CORE_LOOKS), myStoryProgress()))) return this.setStatus(`${this.lookName(id)} is locked: unlock them in Story or by playing.`);
    if (id !== this.look && this.unlockLock('character', id)) return this.setStatus(this.unlockLock('character', id)!);
    this.useLook(id);
    this.go(this.charFrom === 'characters' ? 'home' : this.charFrom);
  }

  // ---------------------------------------------------------------- online & options

  private online(): HTMLElement {
    const name = el('input', { id: 'name', value: this.name, maxLength: 24, autocomplete: 'off', disabled: this.verified, title: this.verified ? 'Your username: change it in Profile' : '' });
    const server = el('input', { id: 'server', value: this.server, autocomplete: 'off' });
    const img = el('img', { alt: '' });
    void this.portraits.get(this.look).then((src) => (img.src = src), () => undefined);
    const change = el('button', { textContent: 'Change' });
    change.addEventListener('click', () => this.go('characters'));
    const join = el('button', { class: 'primary', id: 'join-online', type: 'submit', textContent: 'Join server' });
    // A server by its address (a dedicated server or one on your network): folded away, most players never need it.
    const form = el(
      'form',
      { class: 'form panel server-form' },
      el('label', {}, 'Name', name),
      el('label', {}, 'Server address', server),
      el('label', {}, 'Character', el('div', { class: 'current-look' }, img, el('b', { textContent: this.lookName(this.look) }), change)),
      join,
    );
    const byAddress = el('details', { class: 'panel server-fold', id: 'online-address' }, el('summary', { textContent: 'Join a server by its address' }), form);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!this.verified) {
        this.name = name.value.trim() || this.name;
        storage('cs.name', this.name);
      }
      this.server = server.value.trim();
      storage('cs.server', this.server);
      this.hooks.playOnline(this.server, this.displayName);
    });
    // A friend hosting from their own match (pause menu → Host game) gives you a six-letter code.
    // A code or a whole invite link (pasted): the link's party puts you on your friend's side.
    const code = el('input', { id: 'join-code', placeholder: 'ABC123 or invite link', maxLength: 600, autocomplete: 'off', title: 'The six-letter code, or the invite link your friend sent' });
    const joinCode = el('button', { class: 'primary', id: 'join-by-code', type: 'submit', textContent: 'Join' });
    const go = (c: string) => {
      if (!this.verified) {
        this.name = name.value.trim() || this.name;
        storage('cs.name', this.name);
      }
      this.hooks.joinCode(c, this.displayName);
    };
    // The friend's game you were last in (a few hours): back in with one press.
    const last = lastJoin();
    const again = last ? el('button', { type: 'button', class: 'link', id: 'join-again', textContent: `Rejoin your last friend's game (${last.code})` }) : null;
    again?.addEventListener('click', () => go(last!.code));
    const codeForm = el('form', { class: 'form panel' }, el('h4', { textContent: "Join a friend's game" }), el('label', {}, 'Code or invite link', code), joinCode, ...(again ? [again] : []), el('p', { class: 'hint', textContent: 'Your friend sends the code or invite link from their match (Esc → Host); the link puts you on their side.' }));
    codeForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const invite = parseInvite(code.value);
      if (!invite) return void (code.style.outline = '2px solid #e74c3c');
      joinParty(invite.party);
      go(invite.code);
    });
    // Hosting (P2): Host for friends… opens Custom match set to host (pick the map and rules, then Start); a dedicated
    // server (the optional Host Service, explained on /host) for an always-on game.
    const hostBtn = el('button', { type: 'button', class: 'primary', id: 'online-host', textContent: 'Host for friends…', title: 'Pick a map and rules in Custom match; Start hosts it: friends join with a code or invite link' });
    hostBtn.addEventListener('click', () => this.hostForFriends());
    const hosting = el('div', { class: 'form panel host-options' }, el('h4', { textContent: 'Host a game' }), el('p', { class: 'hint', textContent: "Pick the map and rules; friends join with the code, taking bots' places." }), el('div', { class: 'host-row' }, hostBtn, el('a', { href: '/host', id: 'host-dedicated', class: 'link', textContent: 'Dedicated server…' })));
    return el('div', { class: 'screen online' }, this.head('Online <em>Play</em>'), el('div', { class: 'online-grid' }, this.gameBrowser(), el('div', { class: 'online-side' }, hosting, codeForm, this.lanPanel(), byAddress)));
  }

  /**
   * P5, make and play in one loop: a map card's "Edit a copy in MapMaker" (your own map: "Edit in MapMaker"), or nothing
   * for a map MapMaker can't take (a community map). `short`: the label where room is tight (the title says it all).
   */
  private editMapButton(key: string, id: string, short?: string): HTMLElement[] {
    const kind = this.hooks.mapEditKind?.(key) ?? null;
    if (!kind || !this.hooks.editMap) return [];
    const name = this.maps.find((m) => m.key === key)?.metadata.name ?? key;
    const full = kind === 'edit' ? 'Edit in MapMaker' : 'Edit a copy in MapMaker';
    const b = el('button', { type: 'button', class: 'edit-map', id, textContent: short && kind === 'copy' ? short : full, title: kind === 'edit' ? `Open ${name} in MapMaker` : `Open a copy of ${name} in MapMaker to make your own` });
    b.addEventListener('click', () => this.hooks.editMap?.(key));
    return [b];
  }

  /** Online → Host for friends…: Custom match, set to host (Where it runs: Host for friends). */
  hostForFriends(): void {
    this.hostOnline = true;
    this.setupTab = 'match';
    this.go('play');
  }

  /** Online → LAN: dedicated servers on your network (see game/lan.ts for how, and the limits). */
  private lanPanel(): HTMLElement {
    const list = el('div', { class: 'gb-list lan-list', id: 'lan-list' });
    const status = el('span', { class: 'gb-status' });
    const scan = el('button', { class: 'tab', id: 'lan-scan', textContent: 'Scan' });
    const add = el('input', { id: 'lan-add', placeholder: '192.168.1.20 or host:port', autocomplete: 'off', title: 'Add a computer to look on' });
    const addBtn = el('button', { class: 'tab', textContent: 'Add' });
    const run = async () => {
      status.textContent = 'Looking…';
      const { scanLan } = await import('../game/lan.ts');
      const { games, blocked } = await scanLan();
      status.textContent = `${games.length} found`;
      list.replaceChildren(
        ...(games.length
          ? games.map((g) => {
              const join = el('button', { class: 'primary', textContent: 'Join' });
              join.addEventListener('click', () => this.hooks.playOnline(g.url, this.displayName));
              return el('div', { class: 'gb-row lan-row' }, el('div', { class: 'gb-name' }, el('b', { textContent: g.info.name }), el('small', { textContent: `${g.url.replace(/^ws:\/\//, '')} · ${MODE_LABEL[g.info.mode] ?? g.info.mode}` })), el('span', { class: 'gb-map', textContent: g.info.map }), el('span', { class: 'gb-players', textContent: `${g.info.players} + ${g.info.bots} bots` }), join);
            })
          : [el('p', { class: 'gb-empty', textContent: 'No games found on your network. A dedicated server on another computer shows here once it runs; if it doesn\'t, type that computer\'s address below and press Add.' })]),
        ...(blocked ? [el('p', { class: 'hint', textContent: 'Your browser lets this secure page look only on this computer: games on your other computers show through a community hub (Game browser).' })] : []),
      );
    };
    addBtn.addEventListener('click', () => {
      const v = add.value.trim();
      if (!v) return;
      void import('../game/lan.ts').then(({ saveLanHosts, savedLanHosts }) => {
        saveLanHosts([...savedLanHosts(), v]);
        add.value = '';
        void run();
      });
    });
    scan.addEventListener('click', () => void run());
    // Looking on this computer (localhost) makes browsers ask "access other apps and services on this
    // device?". Only do that by itself on a page served from this computer or the local network; on
    // the public site it waits for Scan, so the question only comes when you asked for it.
    if (/^(localhost|127\.|\[::1\]|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname)) void run();
    else status.textContent = 'Scan looks for games on this computer and your network (your browser asks first).';
    return el('div', { class: 'form panel lan-panel' }, el('div', { class: 'gb-top' }, el('h4', { textContent: 'On your network (LAN)' }), status, scan), list, el('div', { class: 'gb-hub' }, add, addBtn));
  }

  /** A listing's map: its picture and plan when it is one of the built-in maps, and its name. */
  private listingMap(g: LobbyListing): HTMLElement {
    const name = el('span', { class: 'gb-map-name', textContent: g.map });
    const known = g.mapId && !g.community ? this.maps.find((m) => !m.group && m.metadata.id === g.mapId) : undefined;
    if (!known) return el('span', { class: 'gb-map' }, name);
    const thumbs = mapThumbs(known, true);
    requestAnimationFrame(thumbs.draw);
    return el('span', { class: 'gb-map' }, thumbPair(thumbs, 'gb-thumbs'), name);
  }

  /** Public games players are hosting from their browsers (Host game → List in the game browser). */
  private gameBrowser(): HTMLElement {
    const list = el('div', { class: 'gb-list' });
    const status = el('span', { class: 'gb-status' });
    const refresh = el('button', { class: 'tab', textContent: 'Refresh' });
    // Which maps: all, the game's own, or community maps (made in MapMaker and hosted by players).
    const filter = el('select', { id: 'gb-filter', title: 'Which maps' }, ...([['all', 'All maps'], ['ours', 'Our maps'], ['community', 'Community maps']] as const).map(([v, t]) => el('option', { value: v, textContent: t, selected: v === this.gbMaps })));
    filter.addEventListener('change', () => {
      this.gbMaps = filter.value as typeof this.gbMaps;
      void load();
    });
    const hub = el('input', { value: hubSetting(), placeholder: 'hub.example.com', autocomplete: 'off', title: "A community hub's address: its game list shows here" });
    const saveHubBtn = el('button', { class: 'tab', textContent: 'Use' });
    saveHubBtn.addEventListener('click', () => (saveHub(hub.value), void load()));
    const row = (g: LobbyListing) => {
      // A game on a map format this build can't read (GPT audit MV01): shown, not hidden, so the player knows to reload.
      const newer = needsNewerGame(g.mf);
      const join = el('button', { class: 'primary', textContent: newer ? 'Update' : g.players >= g.max ? 'Full' : 'Join' });
      join.disabled = newer || g.players >= g.max;
      join.addEventListener('click', () => this.hooks.joinCode(g.code, this.displayName));
      const dedicated = g.hostType === 'dedicated';
      const hosted = el('span', { class: `gb-tag${dedicated ? ' dedicated' : ''}`, textContent: dedicated ? 'Dedicated host' : 'Player-hosted' });
      hosted.dataset.tip = dedicated
        ? "Runs on a player's always-on computer (Tile Trigger Host Service), not in a browser tab: it keeps going when people come and go. Community-run, not an official server: its owner decides what happens."
        : "Runs in the host's browser: it ends if they leave, and the host's game decides what happens (play with people you trust for anything serious).";
      const tags = [hosted];
      if (newer) {
        const update = el('span', { class: 'gb-tag update', textContent: 'Needs a newer game version' });
        update.dataset.tip = `This game runs a newer map format (v${g.mf}; yours reads up to v${MAP_FORMAT_VERSION}). Reload the page to update.`;
        tags.push(update);
      }
      if (g.community) {
        const community = el('span', { class: 'gb-tag community', textContent: 'Community map' });
        community.dataset.tip = "Made by a player in MapMaker, not one of the game's own maps (checked when it loads: it can't run code or bring outside files).";
        tags.push(community);
        if (g.pick) {
          const pick = el('span', { class: 'gb-tag pick', textContent: 'Community Pick' });
          pick.dataset.tip = 'Players made this a Community Pick by playing it (docs: Community maps).';
          tags.push(pick);
        }
      }
      if (g.region) {
        const near = g.region === myRegion();
        const where = el('span', { class: `gb-tag region${near ? ' near' : ''}`, textContent: regionLabel(g.region) });
        where.dataset.tip = near ? 'In your region: usually the smoothest games.' : 'Hosted in another region: expect more delay.';
        tags.push(where);
      }
      if (g.relay) {
        const relay = el('span', { class: 'gb-tag relay', textContent: 'Relay' });
        relay.dataset.tip = 'The host set up a relay, so players on strict networks can usually still connect.';
        tags.push(relay);
      }
      return el(
        'div',
        { class: 'gb-row' },
        el('div', { class: 'gb-name' }, el('b', { textContent: g.name }), el('small', { textContent: `hosted by ${g.host}` }), el('div', { class: 'gb-tags' }, ...tags)),
        g.community ? communityMapRow(g, this.listingMap(g)) : this.listingMap(g),
        el('span', { class: 'gb-mode', textContent: MODE_LABEL[g.mode] ?? g.mode }),
        el('span', { class: 'gb-players', textContent: `${g.players}/${g.max}` }),
        g.community && g.contentHash ? el('span', { class: 'gb-join' }, join, reportButton(g.contentHash, g.map)) : join,
      );
    };
    const load = async () => {
      if (!hubSetting()) {
        status.textContent = '';
        list.replaceChildren(el('p', { class: 'gb-empty', textContent: 'No games listed right now.' }));
        return;
      }
      status.textContent = 'Refreshing…';
      try {
        // Games in your region first (smoother), then the rest, each as the hub lists them.
        const mine = myRegion();
        const games = (await fetchGames()).filter((g) => this.gbMaps === 'all' || (this.gbMaps === 'community') === !!g.community).map((g, i) => ({ g, i })).sort((a, b) => Number(b.g.region === mine) - Number(a.g.region === mine) || a.i - b.i).map((x) => x.g);
        status.textContent = `${games.length} game${games.length === 1 ? '' : 's'} · updated ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
        list.replaceChildren(...(games.length ? [el('div', { class: 'gb-row gb-head' }, el('span', { textContent: 'Game' }), el('span', { textContent: 'Map' }), el('span', { textContent: 'Mode' }), el('span', { textContent: 'Players' }), el('span')), ...games.map(row)] : [el('p', { class: 'gb-empty', textContent: 'No games listed right now.' })]));
      } catch (e) {
        status.textContent = '';
        list.replaceChildren(el('p', { class: 'gb-empty', textContent: 'No games listed right now: the game list didn\'t answer. Try Refresh in a moment.' }));
        console.warn('game browser:', (e as Error).message);
      }
    };
    refresh.addEventListener('click', () => void load());
    void load();
    this.browserTimer = window.setInterval(() => void load(), 10_000);
    return el(
      'div',
      { class: 'panel game-browser' },
      el('div', { class: 'gb-top' }, el('h3', { class: 'panel-title', textContent: 'Game browser' }), status, filter, refresh),
      list,
      // Another community's list: folded away (most players never need it).
      el('details', { class: 'gb-hub-fold', id: 'gb-hub-fold' }, el('summary', { textContent: "Another community's game list…" }), el('div', { class: 'gb-hub' }, el('span', { textContent: 'Hub address' }), hub, saveHubBtn)),
    );
  }

  // ---------------------------------------------------------------- profile

  /**
   * The name card (P3): you as other players see you, with your character's portrait, your name (and clan tag), ✓ or
   * GUEST, and your title and character. `into` redraws an existing card in place.
   */
  private nameCard(into?: HTMLElement): HTMLElement {
    const card = into ?? el('div', { class: 'prof-namecard', id: 'profile-namecard' });
    const img = el('img', { alt: '' });
    void this.portraits.get(this.look).then((src) => (img.src = src), () => undefined);
    const tag = this.verified ? el('span', { class: 'acct verified', textContent: '✓' }) : el('span', { class: 'acct guest', textContent: 'Guest' });
    card.replaceChildren(img, el('div', { class: 'nc-text' }, el('div', { class: 'nc-name' }, el('b', { textContent: this.displayName }), tag), el('small', { textContent: this.lookName(this.look) })));
    return card;
  }

  /**
   * Your profile, one panel: your character (Change character opens Character Select and comes back
   * here), you as a player (signed in: your username, your name in every match as a verified account,
   * kept on the game server, and Sign out; signed out: your guest name and Sign in), your region and
   * the privacy page. Your Google name and email are never shown.
   */
  private profile(): HTMLElement {
    const who = currentAccount();
    const p = cachedProfile();
    const kicker = (text: string) => el('h4', { class: 'prof-kicker', textContent: text });

    // Your character.
    const img = el('img', { alt: '' });
    void this.portraits.get(this.look).then((src) => (img.src = src), () => undefined);
    const change = el('button', { type: 'button', class: 'primary', id: 'profile-change-character', title: 'Open Character Select (C, controller Y)', textContent: 'Change character' });
    change.addEventListener('click', () => this.go('characters'));
    const group = lookGroup(this.look);
    const kind = group ? CHARACTER_GROUP_LABELS[group] : '';
    const character = el('section', { class: 'prof-sec prof-char' }, img, el('div', { class: 'prof-char-text' }, kicker('Character'), el('h3', { textContent: this.lookName(this.look) }), ...(kind ? [el('span', { class: 'prof-tag', textContent: kind })] : []), change));

    // Region (the game browser lists games near you first).
    const regions = el('select', { id: 'profile-region' }, ...REGIONS.map((r) => el('option', { value: r.id, textContent: r.label, selected: r.id === myRegion() })));
    const regionNote = el('small', { class: 'hint', textContent: 'The game browser shows games in your region first.' });
    regions.addEventListener('change', () => {
      setRegion(regions.value as Region).then(
        () => (regionNote.textContent = 'Saved.'),
        (e: Error) => (regionNote.textContent = `Not saved: ${e.message}`),
      );
    });
    const region = el('section', { class: 'prof-sec' }, el('label', {}, 'Region', regions), regionNote);
    const privacyLink = el('a', { href: '/privacy/', target: '_blank', rel: 'noopener', id: 'privacy-link', textContent: 'Privacy' });
    const foot = el('div', { class: 'prof-foot hint' }, el('span', { textContent: 'Your Google name and email are never shown to anyone: players see your username.' }), privacyLink);
    const head = this.head('Your <em>Profile</em>');
    // Your favourite class (the loadout you play in matches with classes; docs/PLAYER_PROFILES_PLAN.md).
    const favNote = el('small', { class: 'hint', textContent: 'Picked for you when a match plays with classes; change it any time on the class screen.' });
    const favPick = el('select', { id: 'profile-fav-class' }, el('option', { value: '', textContent: 'None (choose each match)' }), ...CLASS_IDS.map((id) => el('option', { value: id, textContent: `${CLASS_DEFS[id].name} · ${CLASS_DEFS[id].role}`, selected: id === myFavClass() })));
    favPick.addEventListener('change', () => {
      setFavClass(favPick.value || null).then(
        () => (favNote.textContent = 'Saved.'),
        (e: Error) => (favNote.textContent = `Saved in this browser; not on your account: ${e.message}`),
      );
    });
    // Weapons (owner, 2026-11-28: Test weapons moved to the Armory as Test my loadout): every weapon, its sights, the range.
    const weapons = el('button', { type: 'button', id: 'profile-armory', title: 'Open the Armory: every weapon, its sights, and Try my loadout in the range', textContent: 'Weapons' });
    weapons.addEventListener('click', () => this.go('armory'));
    const testRow = el('div', { class: 'prof-test' }, weapons, el('small', { class: 'hint', textContent: 'Every weapon in the Armory: try one in the range, or your whole loadout.' }));
    const loadout = el('section', { class: 'prof-sec', id: 'profile-loadout' }, kicker('Favourite loadout'), el('label', {}, 'Class', favPick), favNote, testRow);
    // Sights and attachments live in the Armory (the player's menus P3, 2026-12-10): Loadout… opens its Gunsmith. A
    // section of its own: under the emblem on a wide screen, after the loadout everywhere else (style.css: `order`).
    const toSmith = el('button', { type: 'button', id: 'profile-loadout', title: 'The Armory\'s Gunsmith: the sights and attachments on each gun', textContent: 'Loadout…' });
    toSmith.addEventListener('click', () => ((this.armoryGunsmith = true), this.go('armory')));
    const optics = el('section', { class: 'prof-sec prof-optics-sec', id: 'profile-sights' }, el('h5', { class: 'prof-sub', textContent: 'Sights & attachments' }), el('div', { class: 'prof-test' }, toSmith, el('small', { class: 'hint', textContent: 'Picked per gun in the Armory, kept for your loadout: others see them on your gun.' })));
    const panel = (...secs: HTMLElement[]) => el('div', { class: 'screen profile' }, head, el('div', { class: 'profile-panel panel', id: 'profile-panel' }, el('div', { class: 'prof-col' }, character, ...secs, this.emblemSection(kicker), optics, region), el('div', { class: 'prof-col' }, this.careerSection(kicker, !!who), loadout), foot));

    if (!who) {
      // A guest: the name you play under (set in Options), and Sign in where it's offered.
      // A guest's name and clan tag are edited here (P3; Options links here), the name card showing them as players will.
      const card = this.nameCard();
      const { name: nameIn, clan } = this.nameInputs(() => void this.nameCard(card));
      const player = el('section', { class: 'prof-sec prof-player', id: 'profile-form' }, kicker('Player'), card, el('div', { class: 'prof-name-fields' }, el('label', {}, 'Name', nameIn), el('label', { class: 'prof-clan' }, 'Clan tag', clan)), el('p', { class: 'hint' }, 'Your name in matches, marked GUEST online; the tag (up to five letters) before it.'));
      if (signInAvailable()) {
        const signin = el('button', { type: 'button', class: 'cta', id: 'profile-sign-in', textContent: 'Sign in' });
        signin.addEventListener('click', () => void signIn());
        player.append(el('div', { class: 'prof-signin' }, el('p', { textContent: 'Sign in (a ToshiroPlay account, with Google) to pick a username: your name in every match, shown with a ✓ so nobody can pass for you. Playing never needs an account.' }), signin));
      }
      return panel(player);
    }
    const name = el('input', { id: 'profile-username', value: p?.username ?? '', maxLength: 16, placeholder: 'pick a username', autocomplete: 'off', spellcheck: false });
    const status = el('small', { class: 'hint', id: 'profile-name-status', textContent: p?.username ? '' : '3–16 letters, numbers, _ - or . — unique in Tile Trigger' });
    const save = el('button', { type: 'submit', class: 'primary', id: 'profile-save', textContent: p?.username ? 'Change username' : 'Take this username', disabled: true });
    let timer = 0;
    const check = () => {
      const v = name.value.trim();
      window.clearTimeout(timer);
      save.disabled = true;
      if (!v || v === p?.username) return void (status.textContent = '');
      const local = usernameProblem(v);
      if (local) return void (status.textContent = `Can't use that: ${local}`);
      status.textContent = 'Checking…';
      timer = window.setTimeout(() => {
        checkUsername(v).then(
          (r) => {
            if (name.value.trim() !== v) return;
            status.textContent = r.ok ? `${v} is free` : `Can't use that: ${r.problem}`;
            save.disabled = !r.ok;
          },
          (e: Error) => (status.textContent = `Couldn't check: ${e.message}`),
        );
      }, 400);
    };
    name.addEventListener('input', check);
    // Signed in: who you are (your username, never your Google name) with Sign out, then the username form.
    const out = el('button', { type: 'button', id: 'sign-out', textContent: 'Sign out' });
    out.addEventListener('click', () => signOut());
    const state = this.accountState();
    const account = el('div', { class: 'prof-name' }, el('b', { textContent: p?.username ?? 'Signed in' }), el('span', { class: `acct ${state.cls}`, textContent: state.text }), out);
    const form = el('form', { class: 'prof-sec prof-player', id: 'profile-form' }, kicker('Player'), this.nameCard(), account, el('label', {}, 'Username', name), status, save);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      save.disabled = true;
      status.textContent = 'Saving…';
      saveProfile({ username: name.value.trim() }).then(
        (saved) => {
          status.textContent = 'Saved: that is your name in every match now.';
          this.applyProfile(saved.username);
        },
        (err: Error) => {
          status.textContent = `Not saved: ${err.message}`;
          save.disabled = false;
        },
      );
    });
    // The account ID (Cognito `sub`) is what names the game's owner on the server (deploy --owner).
    const id = el('button', { type: 'button', class: 'link', id: 'account-id', textContent: 'Copy my account ID' });
    id.addEventListener('click', () => void navigator.clipboard?.writeText(who.sub).then(() => (id.textContent = 'Account ID copied'), () => (id.textContent = who.sub)));
    foot.append(id);
    // Your community maps on the hub (and the owner's summary): communityUi.ts.
    return hubSetting() ? panel(form, communityPanel(kicker)) : panel(form);
  }

  /**
   * Profile's emblem and title (docs/PLAYER_PROFILES_PLAN.md, Phase 2): an emblem (one of our shapes, in a colour)
   * beside your name on the scoreboard, in the kill feed and on your card; a title your career has earned on your card.
   * Kept in this browser, and on your account when signed in.
   */
  private emblemSection(kicker: (text: string) => HTMLElement): HTMLElement {
    const note = el('small', { class: 'hint', id: 'profile-emblem-note', textContent: 'Beside your name on the scoreboard, in the kill feed and on your card.' });
    const saved = (p: Promise<void>) =>
      p.then(
        () => (note.textContent = 'Saved.'),
        (e: Error) => (note.textContent = `Saved in this browser; not on your account: ${e.message}`),
      );
    const cur = readEmblem(myEmblem());
    let color = cur?.color ?? 6;
    const shapes = el('div', { class: 'prof-emblems', id: 'profile-emblems', ariaLabel: 'Emblem' });
    const draw = () => {
      const now = readEmblem(myEmblem());
      const none = el('button', { type: 'button', class: `prof-emblem none${now ? '' : ' on'}`, title: 'No emblem', textContent: '–' });
      none.dataset.emblem = '';
      none.addEventListener('click', () => (saved(setEmblem(null)), draw()));
      const buttons = EMBLEM_IDS.map((id) => {
        const b = el('button', { type: 'button', class: `prof-emblem${now?.id === id ? ' on' : ''}`, title: EMBLEM_LABELS[id] });
        b.dataset.emblem = id;
        b.innerHTML = emblemSvg(emblemCode({ id, color }));
        b.addEventListener('click', () => (saved(setEmblem(emblemCode({ id, color }))), draw()));
        return b;
      });
      shapes.replaceChildren(none, ...buttons);
      colors.replaceChildren(
        ...EMBLEM_COLORS.map((c, i) => {
          const b = el('button', { type: 'button', class: `prof-swatch${i === color ? ' on' : ''}`, title: EMBLEM_COLOR_NAMES[i] });
          b.style.background = c;
          b.dataset.color = String(i);
          b.addEventListener('click', () => {
            color = i;
            const e = readEmblem(myEmblem());
            if (e) saved(setEmblem(emblemCode({ id: e.id, color })));
            draw();
          });
          return b;
        }),
      );
    };
    const colors = el('div', { class: 'prof-swatches', id: 'profile-emblem-colors', ariaLabel: 'Emblem colour' });
    draw();
    // Titles: the ones your career has earned; the rest say how.
    const career = myCareer().career;
    const earned = new Set(earnedTitles(career));
    const titles = el(
      'select',
      { id: 'profile-title' },
      el('option', { value: '', textContent: earned.size ? 'None' : 'None yet: play a match to the end' }),
      ...TITLES.map((t) => el('option', { value: t.id, textContent: earned.has(t.id) ? t.name : `🔒 ${t.name}: ${t.how}`, disabled: !earned.has(t.id), selected: t.id === myTitle() })),
    );
    titles.addEventListener('change', () => void saved(setTitle(titles.value || null)));
    return el('section', { class: 'prof-sec prof-emblem-sec', id: 'profile-emblem' }, kicker('Emblem and title'), shapes, colors, el('label', {}, 'Title', titles), note);
  }

  /** Profile's career stats (careerStats.ts): matches, wins, kills, deaths, K/D, accuracy, headshots, best streak, time, favourite weapon. */
  private careerSection(kicker: (text: string) => HTMLElement, signedIn: boolean): HTMLElement {
    const { career: c, where, local } = myCareerDetail();
    const pct = (v: number | null) => (v === null ? '–' : `${Math.round(v)}%`);
    const hours = c.seconds >= 3600 ? `${(c.seconds / 3600).toFixed(1)} h` : `${Math.round(c.seconds / 60)} min`;
    const fav = favouriteWeapon(c);
    const tile = (id: string, label: string, value: string, ...extra: Node[]) => {
      const t = el('div', { class: 'prof-stat' }, el('b', { textContent: value }), el('small', { textContent: label }), ...extra);
      t.dataset.stat = id;
      return t;
    };
    const icon = fav ? weaponIcon(fav, 'wicon') : null;
    const grid = el(
      'div',
      { class: 'prof-stats', id: 'profile-career' },
      tile('matches', 'Matches', String(c.matches)),
      tile('wins', `Wins · ${pct(careerWinRate(c))}`, String(c.wins)),
      tile('kd', 'K / D', c.kills + c.deaths ? careerKd(c).toFixed(2) : '–'),
      tile('kills', c.assists ? `Kills · ${c.assists} assists` : 'Kills', String(c.kills)),
      tile('deaths', 'Deaths', String(c.deaths)),
      tile('accuracy', 'Accuracy', pct(careerAccuracy(c))),
      tile('headshots', 'Headshot kills', String(c.headshots)),
      tile('streak', 'Best streak', String(c.bestStreak)),
      tile('time', 'Played', hours),
    );
    // The favourite weapon, a tile of its own (P3), its icon over its name.
    const favRow = tile('favweapon', 'Favourite weapon', weaponName(fav), ...(icon ? [icon] : []));
    favRow.id = 'profile-fav-weapon';
    favRow.classList.add('prof-fav-weapon');
    grid.append(favRow);
    const note = el('small', {
      class: 'hint',
      textContent:
        (where === 'account'
          ? 'Kept on your ToshiroPlay account.'
          : signedIn
            ? 'Kept in this browser until your account can be reached.'
            : c.matches
              ? 'Kept in this browser. Sign in and it moves onto your account (once).'
              : 'Play a match to the end and it counts here. Kept in this browser; sign in to keep it on your account.') + unsentNote(),
    });
    // Phase 3: Overview (the totals), Modes, Weapons, History; tabs, the one picked remembered for this page.
    const overview = el('div', { class: 'prof-tab-body', id: 'profile-career-overview' }, grid);
    const bodies: Record<CareerTab, HTMLElement> = { overview, modes: this.careerModes(c), weapons: this.careerWeapons(c), history: this.careerHistory(c) };
    const labels: Record<CareerTab, string> = { overview: 'Overview', modes: 'Modes', weapons: 'Weapons', history: 'History' };
    const tabs = el('div', { class: 'prof-tabs', id: 'profile-career-tabs', role: 'tablist' });
    const pick = (t: CareerTab) => {
      this.careerTab = t;
      for (const [k, b] of Object.entries(bodies)) b.hidden = k !== t;
      for (const b of tabs.children) (b as HTMLElement).classList.toggle('on', (b as HTMLElement).dataset.tab === t);
    };
    for (const t of Object.keys(labels) as CareerTab[]) {
      const b = el('button', { type: 'button', textContent: labels[t] });
      b.dataset.tab = t;
      b.setAttribute('role', 'tab');
      b.addEventListener('click', () => pick(t));
      tabs.append(b);
    }
    pick(this.careerTab);
    // Phase 4: what other people's hosts counted for you (signed in; a hub from before it sends none).
    const vouched = signedIn ? vouchedLine(cachedProfile()?.vouched ?? emptyVouched()) : '';
    const vouchNote = vouched ? [el('small', { class: 'hint prof-vouched', id: 'profile-vouched', title: "Matches other players hosted, counted by their game rather than yours", textContent: vouched })] : [];
    const localNote = local ? [el('small', { class: 'hint', id: 'profile-career-local', textContent: 'Modes, weapons and history: from this browser until the game server keeps them.' })] : [];
    // Start fresh (owner, 2026-12-13): the career and prize finds back to nothing, every unlock but the starter kit locked again.
    const fresh = el('button', { type: 'button', class: 'prof-fresh', id: 'profile-start-fresh', textContent: 'Start fresh…', title: 'Reset your career and unlocks to a new player\'s' });
    const freshNote = el('small', { class: 'hint', id: 'profile-start-fresh-note' });
    fresh.addEventListener('click', () => {
      const ok = confirm(
        `Start fresh?\n\nYour career (${c.matches} matches, ${c.kills} kills, your level, challenges and milestones) and the prize bubbles you found go back to zero${signedIn ? ' on your account' : ' in this browser'}, and every character, weapon, map, mode and Style Pack you unlocked locks again, but for the starter kit. Your Story progress stays (Reset Story resets it on its own).\n\nThis can't be undone.`,
      );
      if (!ok) return;
      fresh.disabled = true;
      startFresh().then(
        () => this.go('profile'),
        (e: Error) => {
          fresh.disabled = false;
          freshNote.textContent = e.message;
        },
      );
    });
    // Reset Story (owner, 2026-12-13): apart from Start fresh; Story's stages, sectors and the characters they unlocked.
    const story = myStoryProgress();
    const storyReset = el('button', { type: 'button', class: 'prof-fresh', id: 'profile-reset-story', textContent: 'Reset Story…', title: 'Reset your Story stages and the unlocks that come from Story' });
    storyReset.addEventListener('click', () => {
      const ok = confirm(
        `Reset Story?\n\nYour Story stages (${story.maps.length} won, ${story.sectors.length} sectors repaired) go back to the start${signedIn ? ' on your account' : ' in this browser'}, and the unlocks that come from Story go with them: a character Story unlocked locks again unless you earned it another way. Your career, level and the rest of your unlocks stay.\n\nThis can't be undone.`,
      );
      if (!ok) return;
      storyReset.disabled = true;
      resetStory().then(
        () => this.go('profile'),
        (e: Error) => {
          storyReset.disabled = false;
          freshNote.textContent = e.message;
        },
      );
    });
    return el('section', { class: 'prof-sec prof-career' }, kicker('Career'), tabs, ...Object.values(bodies), note, ...vouchNote, ...localNote, el('div', { class: 'prof-fresh-row' }, fresh, storyReset, freshNote));
  }
  private careerTab: CareerTab = 'overview';

  /** Career by mode (Phase 3): matches, wins, K/D, accuracy, time; most played first. */
  private careerModes(c: Career): HTMLElement {
    const rows = Object.entries(c.modes).sort((a, b) => b[1].matches - a[1].matches || (a[0] < b[0] ? -1 : 1));
    const box = el('div', { class: 'prof-tab-body', id: 'profile-career-modes' });
    if (!rows.length) return (box.append(el('p', { class: 'hint', textContent: 'Each mode you play to the end shows here.' })), box);
    const pct = (v: number | null) => (v === null ? '–' : `${Math.round(v)}%`);
    const time = (s: number) => (s >= 3600 ? `${(s / 3600).toFixed(1)} h` : `${Math.round(s / 60)} min`);
    const table = el('table', { class: 'prof-table' }, el('thead', {}, el('tr', {}, ...['Mode', 'Matches', 'Wins', 'K/D', 'Accuracy', 'Played'].map((h) => el('th', { textContent: h })))));
    const body = el('tbody', {});
    for (const [id, l] of rows) {
      const tr = el('tr', {}, el('td', { textContent: MODE_LABELS[id as GameMode] ?? id }), el('td', { textContent: String(l.matches) }), el('td', { textContent: `${l.wins} · ${pct(careerWinRate(l))}` }), el('td', { textContent: careerKd(l).toFixed(2) }), el('td', { textContent: pct(careerAccuracy(l)) }), el('td', { textContent: time(l.seconds) }));
      tr.dataset.mode = id;
      body.append(tr);
    }
    table.append(body);
    box.append(table);
    return box;
  }

  /** Career by weapon (Phase 3): kills, and accuracy for guns; most kills first. */
  private careerWeapons(c: Career): HTMLElement {
    const ids = [...new Set([...Object.keys(c.weaponKills), ...Object.keys(c.weaponRounds)])].sort((a, b) => (c.weaponKills[b] ?? 0) - (c.weaponKills[a] ?? 0) || (c.weaponRounds[b]?.[0] ?? 0) - (c.weaponRounds[a]?.[0] ?? 0) || (a < b ? -1 : 1));
    const box = el('div', { class: 'prof-tab-body', id: 'profile-career-weapons' });
    if (!ids.length) return (box.append(el('p', { class: 'hint', textContent: 'Your kills and accuracy with each weapon show here.' })), box);
    const table = el('table', { class: 'prof-table' }, el('thead', {}, el('tr', {}, ...['Weapon', 'Kills', 'Accuracy', 'Rounds'].map((h) => el('th', { textContent: h })))));
    const body = el('tbody', {});
    for (const id of ids) {
      const r = c.weaponRounds[id];
      const icon = weaponIcon(id, 'wicon');
      const tr = el('tr', {}, el('td', {}, el('span', { class: 'prof-weapon' }, ...(icon ? [icon] : []), el('span', { textContent: weaponName(id) }))), el('td', { textContent: String(c.weaponKills[id] ?? 0) }), el('td', { textContent: r ? `${Math.round((r[1] / r[0]) * 100)}%` : '–' }), el('td', { textContent: r ? String(r[0]) : '–' }));
      tr.dataset.weapon = id;
      body.append(tr);
    }
    table.append(body);
    box.append(table);
    return box;
  }

  /** The last matches (Phase 3): result, map, mode, K/D, when. */
  private careerHistory(c: Career): HTMLElement {
    const box = el('div', { class: 'prof-tab-body', id: 'profile-career-history' });
    if (!c.history.length) return (box.append(el('p', { class: 'hint', textContent: 'Your last 20 matches show here.' })), box);
    const now = Date.now() / 1000;
    const ago = (at: number) => {
      const s = Math.max(0, now - at);
      return !at ? '' : s < 3600 ? `${Math.max(1, Math.round(s / 60))} min ago` : s < 86_400 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86_400)} d ago`;
    };
    const result = { win: 'Win', loss: 'Loss', draw: 'Draw', none: '–' } as const;
    const list = el('ol', { class: 'prof-history' });
    for (const h of c.history) {
      const li = el('li', { class: `ph-${h.result}` }, el('b', { class: 'ph-result', textContent: result[h.result] }), el('span', { class: 'ph-map', textContent: h.map || 'A map' }), el('span', { class: 'ph-mode', textContent: MODE_LABELS[h.mode as GameMode] ?? h.mode }), el('span', { class: 'ph-kd', textContent: `${h.kills} K · ${h.deaths} D` }), el('small', { class: 'ph-when', textContent: ago(h.at) }));
      list.append(li);
    }
    box.append(list);
    return box;
  }

  /**
   * Your name and clan tag as a guest (the player's menus P3, 2026-12-10: edited in Profile, Options links there):
   * the inputs, saved as you leave each; `changed` runs after a save (Profile redraws its name card).
   */
  private nameInputs(changed: () => void = () => undefined): { name: HTMLInputElement; clan: HTMLInputElement } {
    const name = el('input', { id: 'profile-name', value: this.name, maxLength: 24, disabled: this.verified, title: this.verified ? 'Your username: change it in Profile' : '' });
    const clan = el('input', { id: 'profile-clan', value: this.clan, maxLength: 5, placeholder: 'none' });
    clan.addEventListener('change', () => {
      const tag = clan.value.replace(/[^A-Za-z0-9]/g, '').slice(0, 5).toUpperCase();
      this.clan = tag;
      // Through the chat filter (loaded on use, off the menu's first download; hosts check again on join: sanitizeName): a filtered tag is dropped.
      void import('@tiletrigger/shared/chat').then(({ nameFiltered }) => {
        if (!nameFiltered(tag) || this.clan !== tag) return;
        this.clan = clan.value = '';
        storage('cs.clan', '');
        changed();
      });
      clan.value = this.clan;
      changed();
      storage('cs.clan', this.clan);
    });
    name.addEventListener('change', () => {
      if (this.verified) return;
      const typed = name.value.trim();
      this.name = typed || this.name;
      name.value = this.name;
      storage('cs.name', this.name);
      changed();
      // A name the chat filter masks becomes "Player" (the filter loaded on use; hosts check again on join).
      void import('@tiletrigger/shared/chat').then(({ nameFiltered }) => {
        if (!nameFiltered(typed) || this.name !== typed) return;
        this.name = name.value = 'Player';
        storage('cs.name', 'Player');
        changed();
      });
    });
    return { name, clan };
  }

  private options(): HTMLElement {
    // Your name and clan tag are edited in Profile (P3); Options shows them with a link there.
    const toProfile = el('button', { type: 'button', class: 'link', id: 'options-edit-name', textContent: 'Change in Profile' });
    toProfile.addEventListener('click', () => this.go('profile'));
    const name = el('span', { class: 'opt-name' }, el('b', { textContent: this.displayName }), ' ', toProfile);
    const volume = el('input', { type: 'range', min: '0', max: '100', step: '5', value: String(Math.round(this.audio.getVolume() * 100)) });
    volume.addEventListener('input', () => {
      this.audio.setVolume(Number(volume.value) / 100);
      storage('cs.volume', String(this.audio.getVolume()));
    });
    // The owner's music (main menu and MapMaker) and announcer, each on its own slider under Volume; 0 is off.
    const level = (get: () => number, set: (v: number) => void, key: string) => {
      const input = el('input', { type: 'range', min: '0', max: '100', step: '5', value: String(Math.round(get() * 100)) });
      const out = el('output');
      const show = () => (out.textContent = input.value === '0' ? 'Off' : `${input.value}%`);
      show();
      input.addEventListener('input', () => (set(Number(input.value) / 100), storage(key, String(get())), show()));
      return el('span', { class: 'opt-range' }, input, out);
    };
    const musicVol = level(() => this.audio.getMusicVolume(), (v) => this.audio.setMusicVolume(v), 'cs.music');
    const announcerVol = level(() => this.audio.getAnnouncerVolume(), (v) => this.audio.setAnnouncerVolume(v), 'cs.announcer');
    const graphics = el('select', {}, ...GRAPHICS_QUALITIES.map((q) => el('option', { value: q, textContent: { low: 'Low — fastest', medium: 'Medium — sun shadows', high: 'High — far shadows, ambient occlusion, bloom' }[q], selected: q === loadGraphicsQuality() })));
    // A choice that couldn't be stored (a private window, a full or blocked store) still applies for this visit; the
    // note says so (graphicsSettings.ts writeSetting; GPT audit DS04).
    const unsavedNote = el('p', { class: 'opt-note', id: 'options-unsaved', role: 'status', hidden: true, textContent: "Couldn't save this setting: it applies until you close the page." });
    const saved = (stored: boolean) => (unsavedNote.hidden = stored);
    graphics.addEventListener('change', () => saved(saveGraphicsQuality(graphics.value as GraphicsQuality)));
    const renderScale = el('select', {}, ...RENDER_SCALES.map((r) => el('option', { value: r, textContent: RENDER_SCALE_LABELS[r], selected: r === loadRenderScale() })));
    renderScale.addEventListener('change', () => saved(saveRenderScale(renderScale.value as RenderScale)));
    const twoLayout = el('select', {}, ...TWO_LAYOUTS.map((l) => el('option', { value: l, textContent: TWO_LAYOUT_LABELS[l], selected: l === loadTwoLayout() })));
    twoLayout.addEventListener('change', () => saved(saveTwoLayout(twoLayout.value as TwoLayout)));
    const frameCap = el('select', {}, ...FRAME_CAPS.map((c) => el('option', { value: String(c), textContent: c ? `${c} fps` : 'Unlimited (screen rate)', selected: c === currentFrameCap() })));
    frameCap.addEventListener('change', () => saved(saveFrameCap(Number(frameCap.value) as FrameCap)));
    const firstPerson = el('select', {}, ...FIRST_PERSON_MODES.map((m) => el('option', { value: m, textContent: FIRST_PERSON_LABELS[m], selected: m === loadFirstPersonMode() })));
    firstPerson.addEventListener('change', () => saveFirstPersonMode(firstPerson.value as FirstPersonMode));
    const perfOverlay = el('input', { type: 'checkbox', checked: loadPerfOverlay() });
    perfOverlay.addEventListener('change', () => savePerfOverlay(perfOverlay.checked));
    const hitboxes = el('input', { type: 'checkbox', checked: loadHitboxOverlay() });
    hitboxes.addEventListener('change', () => saveHitboxOverlay(hitboxes.checked));
    // Ranks & badges (game/ranksSetting.ts): off by default; the pause menu has it too.
    const ranksBox = el('input', { type: 'checkbox', checked: ranksOn() });
    ranksBox.id = 'opt-ranks';
    ranksBox.addEventListener('change', () => saveRanksOn(ranksBox.checked));
    // Reduce flashing (game/reduceFlashing.ts): on by default; the pause menu has it too.
    const calmFlashes = el('input', { type: 'checkbox', checked: reduceFlashingSetting() });
    calmFlashes.id = 'opt-reduce-flashing';
    calmFlashes.addEventListener('change', () => saveReduceFlashing(calmFlashes.checked));
    // Colour vision (game/colourVision.ts, its key written out here to keep that file out of the menu): read as a match
    // starts; signed in, the account's (the profile's `prefs`) and saved there too, like Sound captions (game/prefSync.ts).
    const cvNow = (currentAccount() && cachedProfile()?.prefs.colourVision) || storage('tiletrigger.colourVision');
    const colourVisionSel = el('select', { id: 'opt-colour-vision' }, ...['default', 'redgreen', 'tritan'].map((v, i) => el('option', { value: v, textContent: ['Default', 'Red-green (deuteranopia, protanopia)', 'Tritanopia (blue-yellow)'][i], selected: v === cvNow })));
    colourVisionSel.addEventListener('change', () => {
      storage('tiletrigger.colourVision', colourVisionSel.value);
      if (currentAccount()) void saveProfile({ prefs: { ...cachedProfile()?.prefs, colourVision: colourVisionSel.value } }).catch(() => undefined);
    });
    // Sound captions (game/captionPrefs.ts, its key and event written out here to keep that file out of the menu's
    // first load): off by default; signed in, the account's (the profile's `prefs`) and saved there too; a match
    // brings this browser in step with the account as it starts (game/prefSync.ts).
    const capKey = 'tiletrigger.captions';
    const capNow = (currentAccount() && cachedProfile()?.prefs.captions) || storage(capKey);
    const captions = el('select', { id: 'opt-captions' }, ...['off', 'on', 'dir'].map((m, i) => el('option', { value: m, textContent: ['Off', 'On', 'On, with direction'][i], selected: m === capNow })));
    captions.addEventListener('change', () => {
      storage(capKey, captions.value);
      window.dispatchEvent(new Event('tiletrigger:captions'));
      if (currentAccount()) void saveProfile({ prefs: { ...cachedProfile()?.prefs, captions: captions.value } }).catch(() => undefined);
    });
    // Combat accessibility (game/combatPrefs.ts): aim held or toggled, camera shake, controller vibration; the pause menu has them too.
    const combat = combatPrefs();
    const aimMode = el('select', {}, ...AIM_MODES.map((m) => el('option', { value: m, textContent: AIM_LABELS[m], selected: m === combat.aim })));
    aimMode.id = 'opt-aim-mode';
    // The same setting in Controls → Touch (a phone or tablet): the two stay in step.
    const touchAim = el('select', { id: 'opt-touch-aim' }, ...AIM_MODES.map((m) => el('option', { value: m, textContent: AIM_LABELS[m], selected: m === combat.aim })));
    aimMode.addEventListener('change', () => {
      saveCombatPrefs({ aim: aimMode.value as AimMode });
      touchAim.value = aimMode.value;
    });
    touchAim.addEventListener('change', () => {
      saveCombatPrefs({ aim: touchAim.value as AimMode });
      aimMode.value = touchAim.value;
    });
    // The touch controls' layout (game/touchLayout.ts; docs/MOBILE_AUDIT.md, proposal 3).
    const tl = touchLayout();
    const touchSize = el('select', { id: 'opt-touch-size' }, ...TOUCH_SIZES.map((z) => el('option', { value: z, textContent: TOUCH_SIZE_LABELS[z], selected: z === tl.size })));
    touchSize.addEventListener('change', () => saveTouchLayout({ size: touchSize.value as TouchSize }));
    const touchOpacity = el('input', { id: 'opt-touch-opacity', type: 'range', min: String(MIN_TOUCH_OPACITY), max: '1', step: '0.05', value: String(tl.opacity) });
    const touchOpacityVal = el('output', { textContent: `${Math.round(tl.opacity * 100)}%` });
    touchOpacity.addEventListener('input', () => (touchOpacityVal.textContent = `${Math.round(Number(touchOpacity.value) * 100)}%`));
    touchOpacity.addEventListener('change', () => saveTouchLayout({ opacity: Number(touchOpacity.value) }));
    const leftHanded = el('input', { id: 'opt-touch-left', type: 'checkbox', checked: tl.leftHanded });
    leftHanded.addEventListener('change', () => saveTouchLayout({ leftHanded: leftHanded.checked }));
    // The crouch key: a toggle (the default) or held (core-feel review M2).
    const crouchMode = el('select', { id: 'opt-crouch-mode' }, ...CROUCH_MODES.map((m) => el('option', { value: m, textContent: CROUCH_LABELS[m], selected: m === combat.crouch })));
    crouchMode.addEventListener('change', () => saveCombatPrefs({ crouch: crouchMode.value as CrouchMode }));
    const shake = el('select', {}, ...SHAKE_LEVELS.map((l) => el('option', { value: l, textContent: SHAKE_LABELS[l], selected: l === combat.shake })));
    shake.id = 'opt-camera-shake';
    shake.addEventListener('change', () => saveCombatPrefs({ shake: shake.value as ShakeLevel }));
    const vibration = el('input', { type: 'checkbox', checked: combat.vibration });
    vibration.id = 'opt-vibration';
    const vibStrength = el('input', { type: 'range', min: '0.1', max: '1', step: '0.1', value: String(combat.vibrationStrength), disabled: !combat.vibration });
    vibStrength.id = 'opt-vibration-strength';
    const vibVal = el('output', { textContent: `${Math.round(combat.vibrationStrength * 100)}%` });
    vibration.addEventListener('change', () => {
      saveCombatPrefs({ vibration: vibration.checked });
      vibStrength.disabled = !vibration.checked;
    });
    vibStrength.addEventListener('input', () => (vibVal.textContent = `${Math.round(Number(vibStrength.value) * 100)}%`));
    vibStrength.addEventListener('change', () => saveCombatPrefs({ vibrationStrength: Number(vibStrength.value) }));
    // Room lights (game/roomLights.ts): on by default; the pause menu has it too.
    const roomLights = el('input', { type: 'checkbox', checked: roomLightsOn() });
    roomLights.id = 'opt-room-lights';
    roomLights.addEventListener('change', () => saveRoomLights(roomLights.checked));
    const fullscreen = el('button', { type: 'button' });
    bindFullscreenButton(fullscreen);
    const tutorialBtn = el('button', { type: 'button', id: 'opt-tutorial', textContent: 'Start tutorial' });
    tutorialBtn.addEventListener('click', () => this.hooks.playTutorial());
    // First-time tips (game/tips.ts): on unless switched off; Show tips again forgets the ones seen.
    const autoReload = el('input', { type: 'checkbox', checked: autoReloadOn() });
    autoReload.id = 'opt-auto-reload';
    autoReload.addEventListener('change', () => saveAutoReload(autoReload.checked));
    const dmgNumbers = el('input', { type: 'checkbox', checked: damageNumbersOn() });
    dmgNumbers.id = 'opt-damage-numbers';
    dmgNumbers.addEventListener('change', () => saveDamageNumbers(dmgNumbers.checked));
    const noticedCue = el('input', { type: 'checkbox', checked: noticedCueOn() });
    noticedCue.id = 'opt-noticed-cue';
    noticedCue.addEventListener('change', () => saveNoticedCue(noticedCue.checked));
    const sprayOn = el('input', { type: 'checkbox', checked: sprayReadoutOn() });
    sprayOn.id = 'opt-spray-readout';
    sprayOn.addEventListener('change', () => saveSprayReadout(sprayOn.checked));
    const tipsOn = el('input', { type: 'checkbox', checked: !loadTipState().off });
    tipsOn.id = 'opt-tips';
    tipsOn.addEventListener('change', () => setTipsOn(tipsOn.checked));
    // The first match's key card (game/keyCard.ts, P4): First match (the default), Every match or Off.
    const keyCardPick = el('select', { id: 'opt-key-card' }, ...([['first', 'First match'], ['always', 'Every match'], ['off', 'Off']] as const).map(([v, t]) => el('option', { value: v, textContent: t, selected: v === loadKeyCard().mode })));
    keyCardPick.addEventListener('change', () => setKeyCardMode(keyCardPick.value as KeyCardMode));
    const tipsReset = el('button', { type: 'button', id: 'opt-tips-reset', textContent: 'Reset tips' });
    tipsReset.addEventListener('click', () => {
      resetTips();
      tipsOn.checked = true;
      tipsReset.textContent = 'Done: tips show again';
    });
    const mouse = loadMousePrefs();
    const sens = el('input', { type: 'range', min: '0.2', max: '4', step: '0.1', value: String(mouse.sensitivity) });
    const sensVal = el('output', { textContent: `${mouse.sensitivity.toFixed(1)}×` });
    const zoomSens = el('input', { type: 'range', min: '0.2', max: '3', step: '0.05', value: String(mouse.zoomSensitivity) });
    const zoomSensVal = el('output', { textContent: `${mouse.zoomSensitivity.toFixed(2)}×` });
    const padLook = el('input', { type: 'range', min: '0.2', max: '3', step: '0.05', value: String(mouse.padLook) });
    const padLookVal = el('output', { textContent: `${mouse.padLook.toFixed(2)}×` });
    const padZoom = el('input', { type: 'range', min: '0.2', max: '3', step: '0.05', value: String(mouse.padZoom) });
    const padZoomVal = el('output', { textContent: `${mouse.padZoom.toFixed(2)}×` });
    const padDead = el('input', { type: 'range', min: '0.05', max: '0.3', step: '0.01', value: String(mouse.padDeadzone) });
    const padDeadVal = el('output', { textContent: mouse.padDeadzone.toFixed(2) });
    const invert = el('input', { type: 'checkbox', checked: mouse.invertY });
    const assist = el('select', { id: 'opt-aim-assist' }, ...AIM_ASSIST_CHOICES.map((l) => el('option', { value: l, textContent: AIM_ASSIST_LABELS[l], selected: l === mouse.aimAssist })));
    const mouseChanged = () => {
      saveMousePrefs({ sensitivity: Number(sens.value) || 1, zoomSensitivity: Number(zoomSens.value) || 1, padLook: Number(padLook.value) || 1, padZoom: Number(padZoom.value) || 1, padDeadzone: Number(padDead.value) || 0.15, invertY: invert.checked, aimAssist: aimAssistChoice(assist.value) });
      sensVal.textContent = `${(Number(sens.value) || 1).toFixed(1)}×`;
      zoomSensVal.textContent = `${(Number(zoomSens.value) || 1).toFixed(2)}×`;
      padLookVal.textContent = `${(Number(padLook.value) || 1).toFixed(2)}×`;
      padZoomVal.textContent = `${(Number(padZoom.value) || 1).toFixed(2)}×`;
      padDeadVal.textContent = (Number(padDead.value) || 0.15).toFixed(2);
    };
    const steer = el('select', {}, el('option', { value: 'classic', textContent: 'Classic: A / D steer', selected: loadSteerMode() === 'classic' }), el('option', { value: 'look', textContent: 'Look to steer (Warthog style)', selected: loadSteerMode() === 'look' }));
    steer.addEventListener('change', () => saveSteerMode(steer.value as SteerMode));
    sens.addEventListener('input', mouseChanged);
    for (const r of [padLook, padZoom, padDead]) r.addEventListener('input', mouseChanged);
    zoomSens.addEventListener('input', mouseChanged);
    invert.addEventListener('change', mouseChanged);
    assist.addEventListener('change', mouseChanged);
    // The third-person camera's shoulder (game/shoulder.ts): the first player's; the pause menu has each player's own.
    const shoulder = loadShoulderPrefs();
    const tpSide = el('select', { id: 'opt-tp-shoulder' }, ...([['right', 'Right shoulder'], ['left', 'Left shoulder']] as const).map(([v, t]) => el('option', { value: v, textContent: t, selected: (v === 'left') === shoulder.left })));
    const tpSwap = el('select', { id: 'opt-tp-swap' }, ...([['slide', 'Slide'], ['cut', 'At once']] as const).map(([v, t]) => el('option', { value: v, textContent: t, selected: (v === 'slide') === shoulder.slide })));
    const tpKeep = el('input', { type: 'checkbox', checked: shoulder.keep });
    tpKeep.id = 'opt-tp-keep';
    for (const c of [tpSide, tpSwap, tpKeep]) c.addEventListener('change', () => saveShoulderPrefs({ left: tpSide.value === 'left', slide: tpSwap.value === 'slide', keep: tpKeep.checked }));
    // A TURN relay for Host game / Join by code when networks block direct connections.
    const relay = loadRelay();
    const relayUrl = el('input', { value: relay?.url ?? '', placeholder: 'turn:relay.example.com:3478', autocomplete: 'off' });
    const relayUser = el('input', { value: relay?.user ?? '', placeholder: 'username', autocomplete: 'off' });
    const relayPass = el('input', { type: 'password', value: relay?.pass ?? '', placeholder: 'password', autocomplete: 'off' });
    const relayChanged = () => saveRelay({ url: relayUrl.value, user: relayUser.value.trim(), pass: relayPass.value });
    for (const f of [relayUrl, relayUser, relayPass]) f.addEventListener('change', relayChanged);
    // A controller's buttons (fixed: game/input.ts pollPad). Every keyboard and mouse action is on the keys page below.
    const padRows: [string, string][] = [
      ['Move / look', 'Left stick / right stick'],
      ['Fire / aim', 'RT / LT'],
      ['Second trigger (while aiming): grenade, both barrels…', 'LT + D-pad down'],
      ['Fire mode (on foot)', 'Hold R3'],
      ['Jump / crouch (tap) / prone (hold)', 'A / B / hold B'],
      ['Reload · plant a shield as cover / next weapon', 'X / Y'],
      ['Previous / next weapon', 'D-pad left / right'],
      ['Lean (while aiming)', 'Hold LT + D-pad left / right'],
      ['Dodge-step · crouched: combat roll (while aiming)', 'Hold LT + B'],
      ['Weapon wheel (right stick points, let go to switch)', 'Hold Y'],
      ['Use / throw', 'RB / hold LB'],
      ['Sprint / ping', 'L3 / D-pad up'],
      ['Ping wheel, then quick messages · orders (leading a fireteam)', 'Hold D-pad up'],
      ['Pause menu (Menu again, or B, resumes)', 'Menu'],
      ['Scoreboard (while held)', 'View'],
      ['Whole map (a quick tap)', 'View'],
      ['Third person / vehicle camera', 'Tap R3'],
      ['Swap shoulder (third person, while aiming)', 'LT + L3'],
      ['Respawn / class screen (not while aiming)', 'D-pad down'],
    ];
    const bindingList = (rows: [string, string][]) => el('div', { class: 'controls' }, ...rows.map(([a, k]) => el('div', {}, el('span', { textContent: a }), kbd(k))));
    // Phones and tablets (game/touchControls.ts).
    const touchList = bindingList([
      ['Move (push past the rim to sprint)', touchLayout().leftHanded ? 'Right pad' : 'Left pad'],
      ['Jump · crouch', "Tap · hold the pad's middle"],
      ['Look', 'Drag anywhere off the buttons'],
      ['Fire (drag it to aim while firing)', 'Fire'],
      ['Aim down sights (hold or toggle: Aim above)', 'Aim'],
      ['Second trigger (drag it to aim; on guns that have one)', 'Grenade · Blast · Both…'],
      ['Fire mode (a gun with more than one)', 'Tap the ammo panel'],
      ['Quick melee · reload · use · throw (Reload, Use and Throw show when they can act)', 'Melee · Reload · Use · Throw'],
      ['Dodge-step · crouched or sprinting: combat roll', 'Dodge'],
      ['Weapon wheel', 'Weapons'],
      ['Pause', 'II (top left)'],
    ]);
    const controller = bindingList(padRows);
    const crosshairs = el('div', { class: 'crosshair-pick' });
    const colours = el('div', { class: 'crosshair-pick colours' });
    const renderPick = () => {
      const { style, colour } = crosshairSetting();
      crosshairs.replaceChildren(
        ...CROSSHAIR_STYLES.map((s) => {
          const mark = el('i', { class: 'xh' });
          mark.dataset.style = s;
          const b = el('button', { class: `xh-opt${s === style ? ' on' : ''}`, title: s }, mark);
          b.style.setProperty('--xh', colour);
          b.addEventListener('click', () => (saveCrosshair({ style: s, colour }), renderPick()));
          return b;
        }),
      );
      colours.replaceChildren(
        ...CROSSHAIR_COLOURS.map((c) => {
          const b = el('button', { class: `xh-col${c === colour ? ' on' : ''}`, title: c });
          b.style.background = c;
          b.addEventListener('click', () => (saveCrosshair({ style, colour: c }), renderPick()));
          return b;
        }),
      );
    };
    renderPick();
    const hitStyle = el('select', {}, ...HITMARKER_STYLES.map((h) => el('option', { value: h, textContent: { ticks: 'Ticks (Infinite Warfare style)', diamond: 'Diamond', off: 'Off' }[h], selected: h === hitmarkerSetting() })));
    hitStyle.addEventListener('change', () => saveHitmarker(hitStyle.value as HitmarkerStyle));
    const markers = markerSetting();
    const allySel = el('select', {}, ...ALLY_MARKER_COLOURS.map((c) => el('option', { value: c, textContent: { team: 'Team colour', '#3ad1ff': 'Cyan', '#2ecc71': 'Green', '#ffffff': 'White' }[c], selected: c === markers.ally })));
    const enemySel = el('select', {}, el('option', { value: '#ff3b3b', textContent: 'Red', selected: markers.enemy !== null }), el('option', { value: '', textContent: 'Off', selected: markers.enemy === null }));
    const saveMarks = () => saveMarkers({ ally: allySel.value, enemy: enemySel.value || null });
    allySel.addEventListener('change', saveMarks);
    enemySel.addEventListener('change', saveMarks);
    // One section at a time beside a list of sections; every setting a row: what it is (and what it does) on
    // the left, its control on the right. On a phone (style.css) the sections are chips over one column, and
    // the description hides behind an (i) beside the name (docs/MOBILE_AUDIT.md, proposal 7).
    const row = (label: string, control: HTMLElement, help?: string) => {
      const info = help ? infoTip(help) : null;
      info?.classList.add('opt-info');
      return el('div', { class: 'opt-row' }, el('div', { class: 'opt-label' }, el('span', { textContent: label }, ...(info ? [info] : [])), ...(help ? [el('small', { textContent: help })] : [])), el('div', { class: 'opt-control' }, control));
    };
    const toggle = (input: HTMLInputElement) => el('label', { class: 'switch' }, input, el('span', { class: 'switch-track' }));
    const volumeVal = el('output', { textContent: `${volume.value}%` });
    volume.addEventListener('input', () => (volumeVal.textContent = `${volume.value}%`));
    const crosshairPreview = el('div', { class: 'opt-stack' }, crosshairs, colours);
    const sections: [string, string, HTMLElement[]][] = [
      ['general', 'General', [
        row('Tutorial', tutorialBtn, 'Two minutes on the Training Range: moving, shooting, grenades and a buggy. Skip it any time.'),
        row('Player name', name, this.verified ? 'Your username: change it in Profile.' : 'What other players see, with your clan tag: change them in Profile.'),
        row('Volume', el('span', { class: 'opt-range' }, volume, volumeVal)),
        row('Music', musicVol, 'On the main menu, Match Setup and in MapMaker; never in a match. Under Volume.'),
        row('Announcer', announcerVol, 'The voice calling the match: the start, objectives, your multi-kills and streaks. Under Volume. Also in the pause menu.'),
      ]],
      ['display', 'Display', [
        row('Fullscreen', fullscreen, 'F11 or Alt+Enter also switch it.'),
        row('Graphics', graphics, 'Applies from your next match. Medium suits most computers; drop to Low if the game stutters, try High on a strong graphics card.'),
        row('Room lights', toggle(roomLights), 'On by default: lamps light the rooms around them. Off, they still glow but the sun and sky light everything: try it if dark squares show on lit walls (and tell us). On a phone at Low graphics lamps only glow, and rooms are lit a little brighter instead. Also in the pause menu (Settings).'),
        row('Render scale', renderScale, 'Pixels drawn per screen point. Native on a Retina screen is four times the work; Auto is barely softer and much cooler and quieter on laptops.'),
        unsavedNote,
        row(
          'Two players',
          twoLayout,
          phoneTouch(isTouchDevice(), innerWidth, innerHeight)
            ? 'How two players share this screen. Automatic: side by side. With top and bottom the touch buttons cover part of the lower view.'
            : 'How two players share this screen. Automatic: top and bottom, or side by side on a very wide screen (more than twice as wide as it is high).',
        ),
        row('Frame cap', frameCap, 'Most frames drawn a second. 60 is smooth and keeps laptops cool.'),
        row('First person', firstPerson, 'Full body: look down and see your character, legs and feet. Arms only: just your arms on the gun. The gun handles the same either way.'),
        row('Performance overlay', toggle(perfOverlay), 'Frame time and what each frame costs, top left in a match (F3). If the game runs slowly, Pause → Settings → Copy performance report gives a report to send.'),
        // A dev and test setting: only on a dev server, a test build or a page served from this machine.
        ...(hitboxOverlayAllowed() ? [row('Show hitboxes', toggle(hitboxes), 'Developer: draws every body\'s hit shapes (head red, torso yellow, arms green, legs blue) in your next match. Also ?hitboxes=1.')] : []),
      ]],
      ['controls', 'Controls', [
        row('Mouse sensitivity', el('span', { class: 'opt-range' }, sens, sensVal)),
        row('Stick look', el('span', { class: 'opt-range' }, padLook, padLookVal), "The controller's right stick, apart from the mouse slider. 1.00× is the standard turn speed."),
        row('Stick aim', el('span', { class: 'opt-range' }, padZoom, padZoomVal), 'The right stick while aiming down the sights or through a scope; as Zoom sensitivity is for the mouse.'),
        row('Stick dead zone', el('span', { class: 'opt-range' }, padDead, padDeadVal), 'How far a stick must move before it counts. Raise it if the view drifts on its own.'),
        row('Zoom sensitivity', el('span', { class: 'opt-range' }, zoomSens, zoomSensVal), 'Look speed when aiming down the sights or through a scope. At 1.00× the view moves on screen just as it does in hip fire; lower is steadier, higher is quicker.'),
        row('Invert look', toggle(invert), 'Mouse up looks down.'),
        row('Vehicle steering', steer, 'Look to steer: cars, buggies and hovercraft turn toward where you look (A / D still steer too), and the view stays where you point it. Classic: A and D steer and the view turns with the vehicle. Applies from your next match.'),
        row('Third-person camera', tpSide, 'The shoulder it looks over. The gun stays in the same hand.'),
        row('Shoulder swap', tpSwap, 'How the camera changes sides when you swap in a match (J, or L3 while aiming): across in a sixth of a second, or at once.'),
        row('Remember a swap', toggle(tpKeep), 'On: your next match starts on the side you swapped to. Off: every match starts on the side chosen above.'),
        row('Auto-reload', toggle(autoReload), 'On by default: an empty magazine reloads by itself once the gun is ready, without a trigger pull. Sprinting or a quick melee still break a reload.'),
        row('Aim assist', assist, isTouchDevice() ? 'Gently pulls your sights onto enemies near the crosshair: a help with touch controls. Auto is Off on a touch screen; Low is gentler, High stronger. A host may allow it on controllers only, or not at all.' : `How strongly your sights are pulled onto enemies near the crosshair, and, on a controller, how much the stick slows while you are on one. Auto: Standard while you play with a controller, Off with a mouse. Low is gentler, High stronger. A host may allow it on controllers only, or not at all. Helps on a touchpad too: look with the arrow keys, fire with ${keysFor('fire')} and aim with ${keysFor('aim')}. Controllers work too (click into the game first).`),
        ...(isTouchDevice()
          ? [
              el('h3', { class: 'opt-sub', textContent: 'Touch' }),
              row('Button size', touchSize, 'The movement pad and the buttons. Large is kept a little smaller on short screens, so the buttons stay clear of the kill feed.'),
              row('Button opacity', el('span', { class: 'opt-range' }, touchOpacity, touchOpacityVal), 'How solid the pad and buttons are drawn: lower to see more of the game behind them. A pressed button always shows in full.'),
              row('Left-handed', toggle(leftHanded), 'The pad on the right and the buttons on the left; drag on the left half to look.'),
              row('Aim', touchAim, 'Hold: aim while the Aim button is held. Toggle (the default on a phone): tap to aim, tap again to stop; changing weapons, getting in a vehicle or dying lets go. The same setting as Accessibility → Aim.'),
              touchList,
            ]
          : []),
        el('h3', { class: 'opt-sub', textContent: 'Keyboard and mouse' }),
        controlsList(),
        el('h3', { class: 'opt-sub', textContent: 'Controller' }),
        controller,
      ]],
      ['hud', 'HUD', [
        row('Crosshair', crosshairPreview, 'Its shape, then its colour.'),
        row('Hit marker', hitStyle, 'What flashes on the crosshair when you hit someone.'),
        row('Teammate marker', allySel),
        row('Enemy marker', enemySel, 'Off: only teammates are marked.'),
        row('Ranks & badges', toggle(ranksBox), 'Off by default: plain names and the arrows over heads. On: every player and bot wears a rank, its title before their name and a badge in their group\'s style (Army ranks, the Agency ring, a skull, a star, a gear, a crown, a paw, a chevron), in the kill feed, on the scoreboards and over heads. Ranks rise quietly with points and kills and carry from match to match; yours is kept with your career. Just for show. Also in the pause menu.'),
        row('Damage numbers', toggle(dmgNumbers), 'What each of your hits did, floating up from the target for a moment: gold for a head hit, cyan where armour took part, bolder for the kill. On the Training Range\'s boards it shows what that round would do to a body there.'),
        row('Noticed cue', toggle(noticedCue), 'A small eye at the edge of the screen toward a bot that is starting to notice you, opening as it does; gone once it has seen you (a fight) or lost you. Calm: it never blinks.'),
        row('Spray pattern', toggle(sprayOn), 'A small panel plots where your last burst went, round by round, against a ring the width of a body at 25 m, and how long your aim took to settle. Handy on the Training Range\'s recoil wall.'),
        row('First-time tips', toggle(tipsOn), 'A short hint the first time something happens in a match: low ammo, a vehicle in reach, a pickup, armour, spawn protection, your first death. Each shows once.'),
        row('Show tips again', tipsReset, 'Every tip shows once more.'),
        row('Key card', keyCardPick, 'The keys that matter first (move, shoot, aim, reload, dodge, pause), on a calm card at the side for the first 8 seconds of play. First match: once, in your first match. Every match: at the start of each. Off: never. The whole list is in Options → Controls, and in a match in Pause → Settings → Keys.'),
      ]],
      ['accessibility', 'Accessibility', [
        row('Reduce flashing', toggle(calmFlashes), 'On by default. Lightning glows steadily instead of crackling, blasts and muzzle flashes near you are dimmer and fade in, blinking lights pulse gently at most once a second, and taking damage tints the screen edge a dull red that eases in. For players sensitive to flashing light (photosensitive epilepsy). Also in the pause menu (Settings).'),
        row('Colour vision', colourVisionSel, 'Team colours that stay apart for colour-blind players, from the next match. Teams always wear a symbol too (▲ ●).'),
        row('Sound captions', captions, 'Gunfire, grenades, footsteps… shown on screen, for play with the sound off.'),
        row('Aim', aimMode, `Hold: aim down the sights or through a scope while the aim button is held (${keysFor('aim')}, or LT). Toggle: press it once to aim and again to stop; sprinting, changing weapons, getting in a vehicle or dying lets go, and a reload keeps it (the sights come back up). With a scope or optic in hand Shift holds your breath instead of letting go. Works the same with every scope and the Battle Rifle\'s optic. On a phone Toggle is the default (Controls → Touch has it too). Also in the pause menu.`),
        row('Crouch', crouchMode, `Toggle: press ${keysFor('crouch')} once to crouch and again to stand. Hold: stay down while it is held and stand when you let go. Jumping or sprinting gets you up either way, and a slide from a sprint still starts with it. A controller's B and the touch Crouch button stay toggles.`),
        row('Camera shake', shake, 'How much the view shakes on its own: the jolt of a heavy shot, the kick when you are hit, blasts and crashes near you, and the view\'s gentle roll as you lean or ride a zipline. Reduced keeps about a third, Off none. Your weapon\'s recoil still climbs (it is where your rounds go). Reduce flashing keeps its own calmer limits on top. Also in the pause menu.'),
        ...(vibrationSupported()
          ? [
              row('Controller vibration', toggle(vibration), 'A controller rumbles when you fire, take a hit or a blast goes off near you. Also in the pause menu.'),
              row('Vibration strength', el('span', { class: 'opt-range' }, vibStrength, vibVal)),
            ]
          : []),
      ]],
      ['online', 'Online', [
        el('p', { class: 'opt-note', textContent: "If a friend finds your game but can't connect, your networks block direct connections. A TURN relay passes the game through a server instead: make a free account (e.g. metered.ca → TURN server), paste its address and login here, and invite your friend again. The invite link carries these settings." }),
        row('Relay address', relayUrl),
        row('Username', relayUser),
        row('Password', relayPass),
      ]],
    ];
    if (!sections.some(([id]) => id === this.optionsTab)) this.optionsTab = 'general';
    const nav = el('nav', { class: 'opt-nav' });
    const body = el('div', { class: 'opt-body' });
    const show = (id: string) => {
      this.optionsTab = id;
      const [, title, rows] = sections.find(([s]) => s === id)!;
      for (const b of nav.querySelectorAll('button')) b.classList.toggle('on', b.dataset.tab === id);
      body.replaceChildren(el('h3', { class: 'opt-title', textContent: title }), ...rows);
      body.scrollTop = 0;
    };
    for (const [id, label] of sections) {
      const b = el('button', { type: 'button', textContent: label });
      b.dataset.tab = id;
      b.addEventListener('click', () => show(id));
      nav.append(b);
    }
    show(this.optionsTab);
    return el(
      'div',
      { class: 'screen options' },
      this.head('Game <em>Options</em>'),
      el('div', { class: 'opt-layout panel' }, withStripArrows(nav), body),
    );
  }

  /** The section of Options last open (Q / E step through them). */
  private optionsTab = 'general';
  private static readonly OPTION_TABS = ['general', 'display', 'controls', 'hud', 'accessibility', 'online'];

  // ---------------------------------------------------------------- keyboard

  private onKey(e: KeyboardEvent): void {
    if (this.root.hidden || (e.target instanceof HTMLInputElement && e.key !== 'Escape')) return;
    // A window open over the menu (Filter maps) takes the keys: Escape closes it, not the screen under it.
    if (document.querySelector('dialog[open]') || this.armory?.key(e)) return;
    if (e.key === 'Escape') {
      // One level per press, and never a press the browser used (leaving fullscreen, a held Esc repeating).
      if (browserTookEscape(e)) return;
      e.preventDefault();
      // Typing in a box (search, name): the first Esc only leaves the box.
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'TEXTAREA' || (t instanceof HTMLInputElement && !['checkbox', 'radio', 'range', 'button'].includes(t.type)))) return t.blur();
      // Match setup's saved setups menu, open: Esc closes it (one level per press).
      if (this.screen === 'home' && this.quickOpen) return this.closeQuickPlay();
      const menu = this.screen === 'play' ? this.root.querySelector<HTMLDetailsElement>('#setup-saved[open], #arcade-where-menu[open]') : null;
      if (menu) {
        menu.open = false;
        return menu.querySelector('summary')?.focus();
      }
      this.back();
    } else if (this.screen === 'couch' && e.key === 'Enter') {
      // The hint's Enter: Continue (I04), as Player 1's Menu. A focused control presses itself (the browser's own
      // Enter on a button: once, not here as well); a name being typed returned above; a held Enter doesn't repeat
      // into the picker this opens.
      const t = e.target as HTMLElement | null;
      if (e.repeat || (t && t !== document.body && t.closest('button, select, textarea, summary, a[href], [contenteditable="true"], [role="button"]'))) return;
      e.preventDefault();
      this.couchUp?.go();
    } else if (this.screen === 'home' && this.quickOpen) {
      // Quick Play's choice is open: its own buttons take the keys.
    } else if (this.screen === 'home' && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      this.setNav(this.navIndex + (e.key === 'ArrowDown' ? 1 : -1));
    } else if (this.screen === 'home' && e.key === 'Enter' && !(e.target instanceof HTMLButtonElement && !e.target.closest('.nav'))) {
      // (Enter on another button, the Profile entry or the featured map, presses that one.)
      e.preventDefault();
      this.navItems[this.navIndex]!.act();
    } else if (this.screen === 'home' && e.key === 'p') {
      this.go('profile');
    } else if (this.screen === 'home' && e.key === 'o' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      this.go('options');
    } else if (this.screen === 'home' && (isMenuKey('menuPrev', e.code) || isMenuKey('menuNext', e.code)) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // Q / E: the next group's first entry (Play, Make, Collect).
      this.stepNavGroup(isMenuKey('menuNext', e.code) ? 1 : -1);
    } else if (this.screen === 'profile' && e.key === 'c' && !(e.target instanceof HTMLSelectElement)) {
      this.go('characters');
    } else if (this.screen === 'characters' && e.key.startsWith('Arrow') && this.gridMove(e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0)) {
      e.preventDefault();
    } else if (this.screen === 'play' && e.key === 'Enter' && !(e.target instanceof HTMLButtonElement || e.target instanceof HTMLSelectElement || (e.target as HTMLElement | null)?.tagName === 'SUMMARY')) {
      e.preventDefault();
      // (Held down, Enter starts once: never the one that opened this screen.)
      if (!e.repeat) this.start();
    } else if (this.screen === 'play' && isMenuKey('menuFilter', e.code) && !e.ctrlKey && !e.metaKey && !e.altKey && !(e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement)) {
      // F: the Filter maps window (never while typing: a text box's keys returned above; nor with a window open).
      e.preventDefault();
      this.openMapFilter();
    } else if ((this.screen === 'play' || this.screen === 'options' || this.screen === 'characters') && (isMenuKey('menuPrev', e.code) || isMenuKey('menuNext', e.code)) && !(this.screen !== 'characters' && e.target instanceof HTMLSelectElement) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // The menus' tab keys (Q / E by default; Options → Controls → Menus).
      this.cycle(isMenuKey('menuNext', e.code) ? 1 : -1);
    } else if (this.screen === 'characters' && (e.key === ',' || e.key === '.')) {
      this.scene.spin(0, e.key === '.' ? 5.2 : -5.2);
    } else if (this.screen === 'characters' && e.key === 'Enter' && this.previewed && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      this.select(this.previewed);
    }
  }
}

/** The weapon table, on the screens that wait for it (FrontEnd.build: Character Select, Profile). */
function weapons(): WeaponTable {
  const t = weaponTableNow();
  if (!t) throw new Error('the weapon table has not loaded');
  return t;
}

/** A small colour chip. */
function swatch(color: string): HTMLElement {
  const s = document.createElement('span');
  s.className = 'swatch';
  s.style.background = color;
  return s;
}

/** How a character plays as a bot, in a line: its style, two strongest traits and favourite weapon. */
function botStyleLine(p: BotProfile): string {
  const style = p.tags.includes('ARENA') ? 'Arena' : p.tags.includes('TACTICAL') ? 'Tactical' : p.tags.includes('BERSERKER') ? 'Berserker' : p.tags.includes('SNIPER') ? 'Sniper' : 'Balanced';
  const traits: [keyof BotProfile, string][] = [['aggression', 'aggressive'], ['accuracy', 'accurate'], ['selfPreservation', 'cautious'], ['tacticalAwareness', 'tactical'], ['itemGreed', 'item hunter'], ['exploration', 'explorer'], ['pursuitPersistence', 'relentless'], ['teamLoyalty', 'team player'], ['objectivePriority', 'objective-minded'], ['rangePreference', 'long range']];
  const top = traits.map(([k, label]) => [p[k] as number, label] as const).filter(([v]) => v >= 70).sort((a, b) => b[0] - a[0]).slice(0, 2).map(([, l]) => l);
  const fav = p.weaponPreferences[0] ? weapons().getWeapon(p.weaponPreferences[0]).displayName : null;
  return `As a bot: ${style}${top.length ? ` · ${top.join(', ')}` : ''}${fav ? ` · favours the ${fav}` : ''}`;
}
