import './renamedStorage.ts';
import { countWorkers, noteMemory } from './memoryReadout.ts';
import { editorResumeOnReload, forgetEditorMap, type EditorResume } from './editorResume.ts';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import '@fontsource/chakra-petch/500.css';
import '@fontsource/chakra-petch/600.css';
import '@fontsource/chakra-petch/700.css';
import '@fontsource/chakra-petch/700-italic.css';
import '@fontsource/barlow/400.css';
import '@fontsource/barlow/500.css';
import '@fontsource/barlow/600.css';
import { HANDOFF_FOLLOW_SECONDS, HANDOFF_JOIN_SECONDS, MapRotation, mapNow, agedCheckpoint, gameIsGone, keepJoining, mayTakeOver, rejoinDroppedHost, type DropRejoin, type JoinTry, isUnlistedMap, isGameMode, isMenuMode, offeredMode, MODE_LABELS, mapCanRun, matchProgress, newUnlocks, nextGoals, playableModes, playlistNext, rulesForMap, rulesForMode, newId, setIdRandom, type BotSet, type CarryOver, type GameMode, type MapDocument, type MatchCheckpoint, type MatchRules, type MatchSummary, type Playlist, type CommunityPick, TURNED_SECONDS } from '@tiletrigger/shared';
import { AudioSystem } from './audio/audio.ts';
import type { MusicPlayer, MusicScene } from './audio/music.ts';
import { createEngine, type RendererKind } from './engine.ts';
import { runFirstLaunch } from './firstLaunch.ts';
import { perfOn } from './game/perfSwitches.ts';
import { currentFrameCap, loadRenderScale } from './game/graphicsSettings.ts';
import { watchDisplayScale } from './game/displayScale.ts';
import type { EditorApp, TestRequest } from './editor/editorApp.ts';
import { FramePacer } from './game/framePacer.ts';
import { EXPERIMENTAL_GROUP, FrontEnd, PICK_GROUP, ownEntry, type ArcadeMap, type Scenery } from './frontend/frontEnd.ts';
import type { MenuScene } from './frontend/menuScene.ts';
import { ownMapEntry } from './frontend/ownMaps.ts';
import { moveKeptMaps } from './frontend/keptMaps.ts';
import { suggestedBots } from './frontend/quickPlay.ts';
import { ModelThumbnails } from './frontend/modelThumbs.ts';
import { setWeaponIconSource } from './frontend/weaponIcons.ts';
import type { PortraitRenderer } from './frontend/portraits.ts';
import type { GameSession, OnFootView, SessionEnd, SessionOptions, Travel } from './game/session.ts';
import { dropListing } from './game/hub.ts';
import { MAP_INDEX, builtInMapJson, loadBuiltInMap, type MapIndexEntry } from './mapIndex.ts';
import { loadMapContent } from './mapContentLoader.ts';
import { loadWeaponTable } from './weaponTableLoader.ts';
import { publishedMaps, type PublishedEntry } from './publishedMaps.ts';
import { communityPicks, pickMapText, rememberMapFile } from './communityMaps.ts';
import { PLAYLISTS, addToSuite, inSuite } from './playlists.ts';
import { installFullscreenKeys } from './fullscreen.ts';
import { crashContext, installCrashReports, reportBreak, watchGlContext } from './crashReport.ts';
import { installInputMode } from './inputMode.ts';
import { isTouchDevice, markTouchDevice } from './touchDevice.ts';
import { forgetLiveMatch, liveMatchOnLoad, rememberLiveMatch, type LiveMatch } from './liveMatch.ts';
import { CALLBACK_PATH, handleAuthCallback } from './account.ts';
import { addFind, startMatch, myCareer, myEmblem, myFavClass, myFinds, myRankPoints, myTitle, myUnlockProgress, recordMatch, unlocksActive } from './careerStats.ts';
import { keepRecentUnlocks } from './recentUnlocks.ts';
import { recordStoryWin } from './campaign/storyProgress.ts';
import { loadSignaling, type HostLink, type Transport } from './game/transport.ts';
import type { Handoff } from './game/peerLink.ts';
import { seededRng, testMode } from './testMode.ts';
import { watchCalm } from './game/reduceFlashing.ts';
import { hideLoadingScreen, showLoadingScreen } from './loadingScreen.ts';
import { bootStarted, bootStep, finishBoot, preloadImage } from './boot.ts';
import { guardRoute, isCurrentRoute } from './routeGuard.ts';
import { HOME_ART } from './frontend/design/homeArt.generated.ts';
import { SHIPPED_PORTRAITS } from './frontend/portraitIndex.ts';
import { shippedCardPicture, shippedPicture } from './frontend/mapThumbs.ts';
import { joinParty, myParty, rememberJoin } from './game/party.ts';
import { FOLLOW_TRAVEL_MS, RECONNECT_FOR_MS, afterLinkEnds, leaveMessage } from './game/rejoinPolicy.ts';

// The memory readout counts our workers (made, less terminated) from the first one on.
countWorkers();
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const params = new URLSearchParams(location.search);
// Browser tests' deterministic mode (?test=1): offline only, see testMode.ts.
const TEST = testMode();
// Phones and tablets: html.touch (bigger tap targets; the match shows on-screen controls).
markTouchDevice();
// html.calm: the style sheet's calm rules, from the first screen on (Reduce flashing).
watchCalm();
// …and, just after the menu's first JS, no page zoom and the iPhone's Add to Home Screen line (phone.ts).
if (isTouchDevice()) void import('./phone.ts').then((m) => m.installPhone());
// Browser tests drive the page at once: no start-up loading screen in test mode.
if (TEST) finishBoot();
if (TEST) {
  // Seeded per page load in this browser profile: the same steps give the same ids in a fresh profile (a test's
  // own context), and a reload doesn't hand out ids already saved in the library before it.
  let loads = 1;
  try {
    loads = Number(localStorage.getItem('tiletrigger.test.loads') ?? 0) + 1;
    localStorage.setItem('tiletrigger.test.loads', String(loads));
  } catch {
    // No storage: nothing saved to collide with either.
  }
  setIdRandom(seededRng(Math.imul(TEST.seed, 1000003) + loads));
}
(window as unknown as { __testMode: typeof TEST }).__testMode = TEST;
function storage(key: string, value?: string): string | null {
  try {
    if (value !== undefined) localStorage.setItem(key, value);
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * The host's "Vote on the next map" (pause menu → Host → Rotation): on unless turned off, remembered here. Browser tests
 * (?test=1) play on as they always did (a match that ends replays its map) unless they ask for the vote (&vote=1).
 */
const mapVoteOn = (): boolean => {
  const asked = params.get('vote');
  if (asked === '1' || asked === '0') return asked === '1';
  const saved = storage('cs.mapVote');
  return TEST ? saved === '1' : saved !== '0';
};
const saveMapVote = (on: boolean): void => void storage('cs.mapVote', on ? '1' : '0');

type Mode = 'menu' | 'editor' | 'game';

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** `p`, or nothing after `ms`: waits that must never hold the app back for long. */
const capped = (p: Promise<unknown>, ms: number): Promise<unknown> => Promise.race([p.catch(() => undefined), wait(ms)]);

/** How long Home waits for the files of the 3D scene behind it and of what draws portraits, which other pages show. */
const SCENERY_MS = 8000;

/**
 * The UI fonts, fetched alongside the engine so the first menu draws in them
 * rather than in a fallback that then swaps and shifts every line (capped:
 * a slow font never holds the menu back for long).
 */
function loadFonts(): Promise<unknown> {
  const faces = ['italic 700 16px "Chakra Petch"', '700 16px "Chakra Petch"', '600 16px "Chakra Petch"', '500 16px "Chakra Petch"', '400 16px Barlow', '500 16px Barlow', '600 16px Barlow'];
  return capped(Promise.all(faces.map((f) => document.fonts?.load(f))), 1500);
}

/**
 * Hide the 3D view until its scene can draw everything it has (shaders
 * compiled, textures in, the menu's hero standing there), then fade it in:
 * no half-built frames, grey before the sky or pop-in on a first visit. The
 * page behind is the menu's own colour. Callers cap `ready`, so this never adds a wait of its own.
 */
let revealing = 0;
function revealWhenReady(ready: Promise<unknown>): void {
  const token = ++revealing;
  const view = $('view');
  view.classList.add('veiled');
  void ready.catch(() => undefined).then(() => {
    if (token !== revealing) return;
    // One more frame drawn with everything in, then fade.
    requestAnimationFrame(() => requestAnimationFrame(() => token === revealing && view.classList.remove('veiled')));
  });
}

/** The quick-start names (?offline=) of the original maps, and their files in maps/. */
const OFFLINE_MAPS = { arena: 'phase0_arena', vault: 'm3_vault', outpost: 'm4_outpost', sandgate: 'sandgate', citadel: 'citadel', canyon: 'canyon' } as const;
type OfflineMap = keyof typeof OFFLINE_MAPS;
const isOfflineMap = (key: string): key is OfflineMap => Object.hasOwn(OFFLINE_MAPS, key);

/** The match code (matchCode.ts: session, transports, physics), loaded once; a failed load is tried again next time. */
type MatchCode = typeof import('./game/matchCode.ts');
let matchCode: Promise<MatchCode> | undefined;
function loadMatchCode(): Promise<MatchCode> {
  matchCode ??= import('./game/matchCode.ts')
    .then(async (m) => {
      // Physics is needed by every session for client prediction, online or local; the weapon table by the HUD's
      // icons and the profile card (weaponTableLoader.ts: the same modules the match code imports, so no new download).
      await Promise.all([m.initPhysics(), loadWeaponTable()]);
      return m;
    })
    .catch((e: unknown) => {
      matchCode = undefined;
      throw e;
    });
  return matchCode;
}

/** An Arcade entry whose map is already loaded (your MapMaker maps). */
function loadedEntry(key: string, map: MapDocument, rest: Omit<ArcadeMap, 'key' | 'metadata' | 'map' | 'load'>): ArcadeMap {
  return { key, metadata: map.metadata, map, load: () => Promise.resolve(map), ...rest };
}

/** An Arcade entry for a built-in map: the card from the index, the map itself loaded the first time it's needed (and kept). */
function builtInEntry(key: string, e: MapIndexEntry, rest: Omit<ArcadeMap, 'key' | 'metadata' | 'map' | 'load'>): ArcadeMap {
  let loading: Promise<MapDocument> | undefined;
  const entry: ArcadeMap = {
    key,
    metadata: e.metadata,
    ...(e.defaults ? { defaults: e.defaults } : {}),
    ...(e.rec ? { recommended: { 'core.tdm': e.rec[0] || undefined, 'core.deathmatch': e.rec[1] || undefined, 'core.ctf': e.rec[2] || undefined } } : {}),
    load: () =>
      (loading ??= loadBuiltInMap(e.key).then(
        (doc) => {
          if (!doc) throw new Error(`map ${e.key} failed to load`);
          entry.map = doc;
          return doc;
        },
        (err: unknown) => {
          loading = undefined;
          throw err;
        },
      )),
    ...rest,
  };
  return entry;
}

const byName = (a: ArcadeMap, b: ArcadeMap) => a.metadata.name.localeCompare(b.metadata.name);
const blurbOf = (description: string) => description.split(/(?<=\.)\s/)[0] ?? '';

/** The built-in maps the Arcade offers, with the modes each supports (from the index: no map file is loaded for this). */
function arcadeMaps(): ArcadeMap[] {
  const indexed = new Map(MAP_INDEX.map((e) => [e.key, e]));
  const entry = (key: OfflineMap, blurb: string, modes: GameMode[], bots: number): ArcadeMap[] => {
    const e = indexed.get(OFFLINE_MAPS[key]);
    // Modes the map gains from its objectives (flag bases, hills) join the built-in list.
    return e ? [builtInEntry(key, e, { blurb, modes: [...modes, ...e.modes.filter((m) => !modes.includes(m))], bots })] : [];
  };
  return [
    ...entry('canyon', 'Outdoor canyon: two bases, boulder fields, hills and a ridge ledge.', ['core.tdm', 'core.deathmatch'], 9),
    ...entry('sandgate', 'Desert town: long street, mid doors, tunnels.', ['core.tdm', 'core.deathmatch'], 9),
    // Every other map in maps/ (the homage maps and any added later) joins the list from its own metadata;
    // arena, vault, outpost and citadel are retired (RETIRED_MAPS) and stay reachable only by ?offline= for tests;
    // the Training Range (TRAINING_MAPS) is Armory → Test my loadout's (playRange) and the tutorial's, never a map to pick.
    ...MAP_INDEX.filter((e) => !isOfflineMap(e.key) && !isUnlistedMap(e.key))
      .map((e) => builtInEntry(e.key, e, { blurb: blurbOf(e.metadata.description), modes: e.modes, bots: suggestedBots(e.metadata.recommendedPlayers), ...(e.metadata.tier === 'experimental' ? { group: EXPERIMENTAL_GROUP } : {}) }))
      .sort(byName),
  ];
}

/**
 * Maps the owner published (publishedMaps.ts) into the list: our maps, the Experimental ones too, take the
 * published version's details (the map itself loads published already), and a
 * published map with a new ID joins as one of ours.
 */
function applyPublished(maps: ArcadeMap[], published: ReadonlyMap<string, PublishedEntry>): void {
  for (const p of published.values()) {
    const meta = { id: p.id, name: p.name, description: p.description, author: p.author, recommendedPlayers: p.recommendedPlayers };
    const modes = p.modes.filter(isMenuMode);
    const known = ownEntry(maps, p.id);
    if (known) {
      known.metadata = { ...known.metadata, ...meta };
      known.blurb = blurbOf(p.description) || known.blurb;
      if (modes.length) known.modes = modes;
    } else if (modes.length && !isUnlistedMap(p.id)) {
      addToSuite(p.id);
      maps.push(builtInEntry(p.id, { key: p.id, metadata: meta, modes }, { blurb: blurbOf(p.description), modes, bots: suggestedBots(p.recommendedPlayers) }));
    }
  }
  // The featured maps first (arcadeMaps' own entries), then ours by name (names may have changed), groups last.
  const lead = maps.findIndex((m) => !isOfflineMap(m.key));
  const rest = maps.splice(lead < 0 ? maps.length : lead).sort((a, b) => (a.group ? 1 : 0) - (b.group ? 1 : 0) || (a.group || b.group ? 0 : byName(a, b)));
  maps.push(...rest);
}

/**
 * This browser's map library (localMaps.ts), loaded and opened as the menu starts it: a dynamic import, so the library
 * (with MapMaker's drafts, versions and checked saves) stays out of the menu's first JS (docs/LOADING.md). Until it is
 * in, no maps of yours are listed, as before the library was open.
 */
let localMaps: typeof import('./localMaps.ts') | null = null;
let localMapsOpening: Promise<typeof import('./localMaps.ts')> | null = null;
function openLocalMaps(): Promise<typeof import('./localMaps.ts')> {
  return (localMapsOpening ??= import('./localMaps.ts').then(async (m) => {
    localMaps = m;
    await m.initLocalMaps();
    return m;
  }).catch((err: unknown) => {
    // The chunk didn't arrive (offline, a deploy in between): asked again next time.
    localMapsOpening = null;
    throw err;
  }));
}

/**
 * Your MapMaker maps (this browser's library: localMaps.ts, IndexedDB), under "Your maps" in Match setup and an offline
 * host's Change map (frontend/ownMaps.ts). Each card comes from the library's list; the map itself loads when it's picked.
 * Hosted online, one is listed in the game browser as a Community map (docs/COMMUNITY_MAPS.md).
 */
function ownMaps(): ArcadeMap[] {
  return (localMaps?.listLocalMaps() ?? []).map((e) =>
    ownMapEntry(e, async () => {
      const [text, { loadMap }] = await Promise.all([openLocalMaps().then((m) => m.readLocalMap(e.id)), loadMapContent()]);
      const r = text ? loadMap(text) : null;
      if (!r?.ok) throw new Error(`your map "${e.name}" failed to load`);
      rememberMapFile(r.map, text!);
      return r.map;
    }),
  );
}

/** A Community Pick as a map card: its file comes from the hub when it is picked (and is checked as it loads). */
function pickEntry(p: CommunityPick): ArcadeMap {
  const entry: ArcadeMap = {
    key: `pick:${p.contentHash.slice(7, 23)}`,
    metadata: { id: p.mapId, name: p.name, description: p.description, author: p.creator, recommendedPlayers: p.recommendedPlayers },
    load: async () => {
      const [text, { loadMap }] = await Promise.all([pickMapText(p.contentHash), loadMapContent()]);
      const r = loadMap(text);
      if (!r.ok) throw new Error(`the Community Pick "${p.name}" failed to load`);
      rememberMapFile(r.map, text);
      entry.map = r.map;
      return r.map;
    },
    blurb: `${blurbOf(p.description) || 'A Community Pick'}${p.creator ? ` By ${p.creator}.` : ''}`,
    modes: p.modes.filter(isMenuMode),
    bots: suggestedBots(p.recommendedPlayers),
    group: PICK_GROUP,
    contentHash: p.contentHash,
  };
  return entry;
}

/** Run `f` when the page is idle (soon after, at the latest). */
function whenIdle(f: () => void, timeout = 3000): void {
  if (typeof requestIdleCallback === 'function') requestIdleCallback(() => f(), { timeout });
  else setTimeout(f, 200);
}

// One audio system for the whole app. Browsers only start audio after a user
// gesture, so the first click or key press unlocks it.
const audio = new AudioSystem();
audio.setVolume(Number(storage('cs.volume') ?? 0.8));
const volumeInput = $<HTMLInputElement>('volume');
volumeInput.value = String(Math.round(audio.getVolume() * 100));
volumeInput.addEventListener('input', () => {
  audio.setVolume(Number(volumeInput.value) / 100);
  storage('cs.volume', String(audio.getVolume()));
});
for (const type of ['pointerdown', 'keydown'] as const) window.addEventListener(type, () => audio.unlock(), { capture: true });
installFullscreenKeys();
installInputMode();
installCrashReports();
(window as unknown as { __audio: AudioSystem }).__audio = audio;
// The owner's music and announcer have their own volumes (Options); music plays on the menu and in MapMaker only
// (audio/music.ts). Browser tests leave it off (nothing to fetch), unless a test asks with ?music=1.
audio.setMusicVolume(Number(storage('cs.music') ?? 0.5));
audio.setAnnouncerVolume(Number(storage('cs.announcer') ?? 1));
const announcerInput = $<HTMLInputElement>('announcer-volume');
announcerInput.value = String(Math.round(audio.getAnnouncerVolume() * 100));
announcerInput.addEventListener('input', () => {
  audio.setAnnouncerVolume(Number(announcerInput.value) / 100);
  storage('cs.announcer', String(audio.getAnnouncerVolume()));
});
// The music's code loads after the first click or key (audio unlocked), never in the menu's first JS.
let music: MusicPlayer | null = null;
let musicScene: MusicScene | null = null;
if (params.get('music') === '1' || (params.get('music') !== '0' && !navigator.webdriver)) {
  audio.onUnlock(
    () =>
      void import('./audio/music.ts').then(({ MusicPlayer }) => {
        music = new MusicPlayer(audio);
        (window as unknown as { __music: MusicPlayer }).__music = music;
        music.setScene(musicScene);
      }),
  );
}
const MUSIC_SCENES: Record<Mode, MusicScene | null> = { menu: 'menu', editor: 'mapmaker', game: null };

/**
 * "Leave this game?" before a reload or a closed tab, on the window while a match is on (startSession). It knows nothing
 * of the match: one made for each match stayed on the window after it, and held the match with its view and scene in
 * memory until the page was closed.
 */
const askToLeave = (e: BeforeUnloadEvent): void => {
  e.preventDefault();
  e.returnValue = '';
};

/** Top-level shell: one Babylon engine shared by the main menu, MapMaker and game sessions. */
class App {
  private engine!: AbstractEngine;
  private kind!: RendererKind;
  private canvas!: HTMLCanvasElement;
  private modeNow: Mode = 'menu';
  /** Where the app is; the music follows (the menu's, MapMaker's, none in a match). */
  private get mode(): Mode {
    return this.modeNow;
  }
  private set mode(m: Mode) {
    this.modeNow = m;
    // (The menu goes: the canvas out of it first.)
    if (m !== 'menu') this.placeCanvas(null);
    // Crash reports (crashReport.ts) say where the break happened; the session adds the map and mode.
    crashContext.screen = m;
    musicScene = MUSIC_SCENES[m];
    music?.setScene(musicScene);
  }
  private editor?: EditorApp;
  private session?: GameSession;
  private menuScene?: MenuScene;
  private portraits?: PortraitRenderer;
  front?: FrontEnd;
  /** The menu's map list (MapMaker's Play with friends… adds a map saved since it was made). */
  private arcade?: ArcadeMap[];
  private ready?: Promise<void>;
  private last = performance.now();
  private readonly pacer = new FramePacer();

  init(): Promise<void> {
    this.ready ??= (async () => {
      // A first launch (nothing saved): graphics and render scale for this device, before the engine reads them.
      runFirstLaunch({ automated: !!TEST || !!navigator.webdriver, asked: params.get('firstlaunch') === '1' });
      const maps = arcadeMaps();
      this.arcade = maps;
      // Browser tests (?test=1&testmap=<id>): a test map (metadata.testOnly, which no list offers) joins the Arcade,
      // so a test can set a match up on it in Match Setup.
      const testMap = testMode() ? params.get('testmap') : null;
      const testDoc = testMap ? await loadBuiltInMap(testMap).catch(() => null) : null;
      if (testMap && testDoc && !maps.some((m) => m.key === testMap)) maps.push(loadedEntry(testMap, testDoc, { blurb: blurbOf(testDoc.metadata.description), modes: playableModes(testDoc), bots: suggestedBots(testDoc.metadata.recommendedPlayers) }));
      // The owner's published maps update the list as soon as the hub answers (the menu draws from it when opened).
      // (Each of the three below can end after Match Setup has drawn its list, e.g. Play pressed while the library is
      // still moving into IndexedDB: the list is then drawn again, or the maps stayed out until the screen was left.)
      const listed = (): void => this.front?.mapsChanged();
      void publishedMaps().then((p) => p.size && (applyPublished(maps, p), listed()));
      // Your own maps (this browser's library) join under "Your maps" once it's open.
      void openLocalMaps().then(() => ownMaps().length && (maps.push(...ownMaps()), listed()));
      // The hub's Community Picks: their own tab in the map list (docs/COMMUNITY_MAPS.md).
      void communityPicks().then((p) => p.length && (maps.push(...p.map(pickEntry)), listed()));
      // The home screen's featured map draws its plan: fetch that one map alongside the engine.
      const featured = maps.find((m) => m.key === 'sandgate') ?? maps[0];
      // The menu scene and the portraits (the characters and their animation code, docs/LOADING.md "The budget") are
      // fetched alongside the engine, not in the menu's first JS.
      // Home needs neither: files that neither come nor fail (a connection gone quiet) hold it back for SCENERY_MS, no longer for ever; the pages that show them wait for them then.
      const files = Promise.all([import('./frontend/menuScene.ts'), import('./frontend/portraits.ts')]);
      const [created, came] = await Promise.all([createEngine($<HTMLCanvasElement>('view')), Promise.race([files, wait(SCENERY_MS)]), loadFonts(), featured && capped(featured.load(), 5000)]);
      this.engine = created.engine;
      // The render scale, owned in one place (displayScale.ts, GPT audit DS01): the setting on this screen's pixel
      // ratio under a split match's cap, applied again on every resize, pixel-ratio change and new setting.
      // (In the stage of Characters, a third of a phone's window, Performance draws as finely as Auto: that is no more pixels than the window's 75%, and the figure isn't coarse before its painting.)
      this.displayScale = watchDisplayScale(this.engine, { scale: () => (loadRenderScale() === 'performance' && this.canvas && this.canvas.parentElement !== document.body ? 'auto' : loadRenderScale()) });
      this.kind = created.kind;
      this.canvas = created.canvas;
      watchGlContext(created.canvas);
      if (created.note) console.info(created.note);
      const make = ([{ MenuScene }, { PortraitRenderer }]: Awaited<typeof files>): Scenery => ({ scene: (this.menuScene = new MenuScene(this.engine)), portraits: (this.portraits = new PortraitRenderer(this.engine)) });
      const live = came ? make(came) : null;
      const scenery = live ? Promise.resolve(live) : files.then(make);
      if (!live) void scenery.then(({ scene }) => this.mode === 'menu' && revealWhenReady(capped(scene.ready(), 2500)), () => undefined);
      setWeaponIconSource(new ModelThumbnails(this.engine));
      // What this browser kept about maps whose place another took names the new ones, before the menu reads it.
      moveKeptMaps();
      this.front = new FrontEnd($('menu'), maps, {
        openEditor: () => void this.openEditor(),
        playLocal: (map, rules, bots, skill, host, botSet, spectate, story) => {
          this.botSet = botSet ?? null;
          // A Story match (frontend Story screen): its win completes that map (campaign/storyProgress.ts).
          this.storyRun = story ?? null;
          this.playLocal(map, rules, bots, skill, undefined, undefined, host, spectate ? { spectate } : {});
        },
        playOnline: (server, name) => ((this.storyRun = null), void this.playOnline(server, name)),
        playPlaylist: (id, botFill, skill, botSet) => {
          this.storyRun = null;
          this.botSet = botSet ?? null;
          this.playPlaylist(id, botFill, skill);
        },
        joinCode: (code, name) => ((this.storyRun = null), void this.joinCode(code, name)),
        playTutorial: () => ((this.storyRun = null), void this.playTutorial()),
        playRange: () => ((this.storyRun = null), void this.playRange()),
        playPractice: (weapon) => ((this.storyRun = null), void this.playRange('practice_range', weapon)),
        mapEditKind: (key) => this.mapEditKind(key),
        editMap: (key) => void this.editMap(key),
        placeCanvas: (host) => this.placeCanvas(host),
      }, live, scenery, audio, params);
      this.engine.runRenderLoop(() => this.frame());
    })().catch((e: unknown) => {
      // (Retry on the route's panel tries again: routeGuard.ts.)
      this.ready = undefined;
      throw e;
    });
    return this.ready;
  }

  /**
   * The canvas's one move (frontend/design/stage.ts): into the stage of the menu's Characters, and back over the whole window (null).
   * Its new size empties it, so the menu is drawn on it at once, not at the next frame. Asked again for the same place: only its size is taken anew.
   */
  private placeCanvas(host: HTMLElement | null): void {
    if (!this.canvas || (!host && this.canvas.parentElement === document.body)) return;
    if (host && this.canvas.parentElement !== host) host.append(this.canvas);
    else if (!host) document.body.insertBefore(this.canvas, $('hud'));
    this.displayScale?.apply();
    if (this.mode !== 'menu') return;
    this.engine.beginFrame();
    this.menuScene?.frame(0);
    this.engine.endFrame();
  }

  /** The render scale's owner (displayScale.ts): the pixels drawn per CSS pixel, kept through resizes and pixel-ratio changes. */
  displayScale: ReturnType<typeof watchDisplayScale> | null = null;

  private frame(): void {
    const now = performance.now();
    // Frame cap: skip this display refresh if the next frame isn't due yet (ProMotion screens refresh at 120 Hz).
    if (!this.pacer.tick(now, currentFrameCap())) return;
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    // A frame that throws mustn't end the loop (Babylon queues the next frame only after this returns): the screen
    // stayed black (an iPad on High, 2026-12-02). Each kind of error is shown and offered as a report once.
    try {
      if (this.mode === 'menu') this.menuScene?.frame(dt);
      else if (this.mode === 'game') this.session?.frame();
      else if (this.mode === 'editor') this.editor?.frame(dt);
    } catch (e) {
      const key = String((e as Error)?.message ?? e);
      if (this.frameErrors.has(key)) return;
      this.frameErrors.add(key);
      console.error(e);
      reportBreak('error', e);
    }
  }
  private readonly frameErrors = new Set<string>();

  /** The menu (a route: routeGuard.ts; the menu has nowhere to go Back to, so its panel offers Retry only). */
  /** `story`: back from a Story match, the menu opens on that sector's page. */
  showMenu(status = '', story: string | null = null): Promise<void> {
    return guardRoute((token) => this.showMenuNow(token, status, story), null);
  }

  private async showMenuNow(token: number, status: string, story: string | null = null): Promise<void> {
    // The post-match card's Edit a copy in MapMaker: MapMaker in place of the menu.
    const after = this.afterMatch;
    this.afterMatch = null;
    if (after) return after();
    // Only the first visit has anything to wait for: coming back, the menu scene is already loaded.
    if (!this.ready) {
      const shown = this.init().then(() => this.menuScene && capped(this.menuScene.ready(), 2500));
      revealWhenReady(shown);
      // The start-up loading screen stays until Home, your character and the pictures it shows first are in. (Home
      // stands on a painting: the scene with your character goes on loading behind it, for the pages that show it.)
      const steps = [
        bootStep('the game', this.init()),
        bootStep('fonts', document.fonts ? document.fonts.ready.then(() => undefined) : Promise.resolve()),
        bootStep('the menu', this.init().then(() => capped(preloadImage(this.front!.homeArt().src), 8000))),
        bootStep('your character', this.init().then(() => this.portraits && capped(this.portraits.get(this.front!.look).then(preloadImage), 8000))),
        // Home's match one press away shows its full picture; Match Setup's first cards their small ones.
        bootStep('maps', capped(Promise.all([preloadImage(shippedPicture('sandgate')), ...MAP_INDEX.filter((e) => !isUnlistedMap(e.key)).slice(0, 12).map((e) => preloadImage(shippedCardPicture(e.key)))]), 6000)),
      ];
      void Promise.allSettled(steps).then(() => requestAnimationFrame(() => finishBoot()));
      // Once the menu is up and the page idle, fetch what Play needs (the match code and the map it opens on).
      void shown.then(() => whenIdle(() => this.prefetchPlay(), 2000));
    }
    await this.init();
    if (!isCurrentRoute(token)) return;
    this.mode = 'menu';
    // Out of MapMaker, and its map let go: a reload from here is the menu's.
    this.editor?.leave();
    forgetEditorMap();
    this.front!.show(status, story);
  }

  /**
   * MapMaker's File → Play with friends… (MapMaker 2a): out to the menu's Match Setup on that saved map, set to Host
   * online. The map joins "Your maps" first if it was saved since the menu listed them.
   */
  private async playWithFriends(id: string): Promise<void> {
    await this.showMenu();
    const key = `own:${id}`;
    const maps = this.arcade;
    if (maps && !maps.some((m) => m.key === key)) maps.push(...ownMaps().filter((m) => m.key === key));
    if (!this.front?.playWithFriends(key)) this.front?.setStatus("Couldn't find your map in the list: open it from Local → My maps");
  }

  /** The match's loading screen over everything, with the map's card (loadingScreen.ts; session.ts stages the rest). */
  private showMatchLoading(map: Parameters<typeof rulesForMap>[0], mode: string): void {
    const id = map.metadata.id;
    const picture = map.metadata.thumbnail ?? (inSuite(id) ? shippedPicture(id) : null);
    showLoadingScreen({ name: map.metadata.name, mode: (isGameMode(mode) ? MODE_LABELS[mode] : null) ?? '', picture }, 0.05);
    $('menu').hidden = true;
  }

  /**
   * Polite prefetch (idle, after the menu is shown): the match code and the map Match setup opens on, so Start doesn't
   * wait; and One-tap Play's next match (docs/LOADING.md, "One-tap Play"): its map loaded, a match worker started with
   * its navmesh built, and the weapon files it starts with and its pickups hold. `?perfoff=playpreload`: none of that
   * (the map and the match code only, as before).
   */
  private prefetchPlay(): void {
    void this.front?.preloadCurrentMap();
    const code = loadMatchCode();
    const play = !perfOn('playpreload') || !this.front ? code : Promise.all([code, this.front.preloadPlay()]).then(([m, next]) => {
      if (!next || this.mode !== 'menu') return;
      m.prewarmSimWorker({ map: next.map, rules: next.rules });
      return m.prefetchMatchModels(next.map, next.rules).then((models) => {
        // Browser tests: what the preload did (e2e oneplay).
        if (TEST) (window as unknown as { __playPreload: unknown }).__playPreload = { map: next.key, mode: next.mode, models };
      });
    });
    void play.catch(() => undefined).then(() => this.prefetchPortraits());
  }

  /**
   * The portraits Characters shows into the browser's cache (everyone's but the painted ones', whose tile there is a
   * square of their painting): after what Play needs, and three at a time, so one that a page asks for itself comes
   * before the rest. The menu gone, or one of them not coming, ends it: a page asks for what it shows whether it was
   * fetched here or not.
   */
  private async prefetchPortraits(): Promise<void> {
    const files = Object.entries(SHIPPED_PORTRAITS).flatMap(([look, file]) => (HOME_ART[look] ? [] : [file]));
    const some = async () => {
      for (let f = files.shift(); f && this.mode === 'menu'; f = files.shift()) {
        const r = await fetch(`${import.meta.env.BASE_URL}portraits/${f}`, { priority: 'low' } as RequestInit);
        await r.arrayBuffer();
      }
    };
    await Promise.all([some(), some(), some()]).catch(() => (files.length = 0));
  }

  /**
   * Run `f` with the match code, loading it first if the prefetch hasn't yet (the loading screen stays up meanwhile).
   * A route (routeGuard.ts): only the latest request runs (a second Start while the first is still loading replaces
   * it); a failed load offers Retry and Back, a slow one Back (the loading screen comes down, back to the menu or MapMaker).
   */
  private withMatch(f: (m: MatchCode) => void): Promise<void> {
    return guardRoute(
      async (token) => {
        const m = await loadMatchCode();
        // (Outside the route: an error starting the match is a crash to report, not a file that didn't load.)
        if (isCurrentRoute(token)) queueMicrotask(() => f(m));
      },
      () => {
        hideLoadingScreen();
        if (this.mode === 'editor') this.editor?.show();
        else return this.showMenu();
      },
    );
  }

  /**
   * After a match: where to go in place of the menu (the post-match card's Edit a copy in MapMaker), run once by
   * showMenu as the match's own exit comes through.
   */
  private afterMatch: (() => void) | null = null;

  /**
   * What MapMaker can do with a map (P5, "Edit a copy in MapMaker" on map cards and after a match): one of our maps
   * opens as a copy of your own ('copy'), one of yours as itself ('edit'); anything else (a community map, a map of
   * a server's) neither. `id`: a built-in map's key, or `own:<id>` / a library id for yours.
   */
  mapEditKind(id: string): 'copy' | 'edit' | null {
    const own = id.startsWith('own:') ? id.slice(4) : id;
    if (localMaps?.listLocalMaps().some((e) => e.id === own)) return 'edit';
    return MAP_INDEX.some((e) => e.key === id) && !isUnlistedMap(id) ? 'copy' : null;
  }

  /** MapMaker on a map: ours as a new copy of your own (named "<name> Remix", as MapMaker's own templates are), yours as itself. */
  async editMap(id: string): Promise<void> {
    const kind = this.mapEditKind(id);
    if (!kind) return;
    await this.openEditor(null, async (ed) => {
      if (kind === 'edit') {
        const own = id.startsWith('own:') ? id.slice(4) : id;
        // As Open… opens it (its saved copy is the base its Save is checked against: docs/MAPMAKER_SAVE_RECOVERY.md).
        const name = (await openLocalMaps()).listLocalMaps().find((e) => e.id === own)?.name ?? own;
        return ed.saving.openSaved(own, name, `Editing your map "${name}"`);
      }
      const m = await loadBuiltInMap(id, { forEditing: true }).catch(() => null);
      if (!m) return false;
      const name = `${m.metadata.name} Remix`;
      ed.saving.replaceDocument({ ...m, metadata: { ...m.metadata, id: newId('map'), name, parentId: m.metadata.id } });
      ed.toast(`A copy of ${m.metadata.name} to make your own: Save keeps it as "${name}"`);
      return true;
    });
  }

  /** MapMaker; `resume` after a reload of the tab while it was open: the map that was being made (editorResume.ts); `open`: put a map in it (editMap), a blank map if that fails. */
  openEditor(resume?: EditorResume | null, open?: (ed: EditorApp) => Promise<boolean>): Promise<void> {
    // A route (routeGuard.ts): Retry tries again with the same map (a draft being resumed stays in Open… either way).
    return guardRoute((token) => this.openEditorNow(token, resume, open), () => this.showMenu());
  }

  private async openEditorNow(token: number, resume?: EditorResume | null, open?: (ed: EditorApp) => Promise<boolean>): Promise<void> {
    const [{ EditorApp }, { unparkEditor }] = await Promise.all([import('./editor/editorApp.ts'), import('./editor/editorDom.ts'), this.init(), openLocalMaps(), loadWeaponTable()]);
    if (!isCurrentRoute(token)) return;
    finishBoot();
    const first = !this.editor;
    // Set aside for a match (startSession): back in the document before anything is done with it.
    unparkEditor();
    this.editor ??= new EditorApp({
      engine: this.engine,
      canvas: this.canvas,
      startTest: (req) => this.startTest(req),
      goHome: () => this.showMenu(),
      playWithFriends: (id) => void this.playWithFriends(id),
      hear: { audio, hush: (on) => music?.setScene(on ? null : musicScene) },
    });
    $('menu').hidden = true;
    this.mode = 'editor';
    // A blank starter map (the user opens what they want from Open…), or after a reload the map that was being made.
    if (resume) void this.editor.resume(resume);
    else if (open) {
      const ed = this.editor;
      // (Unsaved work from before stays in Open… as a draft, as startFresh keeps it.)
      if (ed.saving.autosaveTimer !== undefined) ed.saving.flushDraft();
      if (!(await open(ed).catch(() => false))) ed.startFresh();
    } else this.editor.startFresh();
    this.editor.show();
    // The first time, its sky, ground and shaders are still on their way: fade the view in when they are.
    if (first) revealWhenReady(capped(this.editor.view.scene.whenReadyAsync(), 2000));
    // TEST starts a match in a worker: have one load the simulation while the map is being made.
    void loadMatchCode().then((m) => m.prewarmSimWorker(), () => undefined);
    // Automation hook for browser tests.
    (window as unknown as { __editor: EditorApp }).__editor = this.editor;
  }

  private startTest(req: TestRequest): void {
    const t0 = performance.now();
    this.showMatchLoading(req.map, req.map.metadata.supportedModes[0] ?? 'core.deathmatch');
    void this.withMatch((m) => this.startTestWith(m, req, t0));
  }

  private startTestWith(m: MatchCode, req: TestRequest, t0: number): void {
    noteMemory('test start');
    this.editor!.hide(true);
    this.startSession(m, new m.LocalTransport(req.map, { name: this.front!.name || 'Tester', look: this.front!.look, botFill: req.botFill, difficulty: req.difficulty, ...(req.rules ? { rules: req.rules } : {}), ...(req.startAt ? { startAt: req.startAt } : {}), ...(req.nav ? { nav: req.nav } : {}), ...(TEST ? { test: TEST } : {}) }), {
      exitLabel: 'Back to MapMaker',
      exitOnF5: true,
      ...(req.startAt ? { startLook: { yaw: req.startAt.yaw, pitch: req.startAt.pitch } } : {}),
      onReady: () => {
        const ms = performance.now() - t0;
        (window as unknown as { __testStartMs: number }).__testStartMs = ms;
        console.info(`TEST ready in ${ms.toFixed(0)} ms`);
      },
      onExit: (reason) => {
        this.mode = 'editor';
        this.editor!.show();
        noteMemory('back to MapMaker');
        m.prewarmSimWorker();
        if (reason) this.editor!.toast(`Test ended: ${reason}`, true);
      },
    });
  }

  /**
   * Host handoff: the host left and named this browser its successor. The match goes on here from its
   * checkpoint (the clock moved on by the checkpoint's age), on the join code we opened when asked to
   * stand by, where the others are reconnecting; the listing moves to it too.
   */
  private takeOver(end: SessionEnd, standby: HostLink, cp: MatchCheckpoint, age: number, old?: { id: string; secret: string }): void {
    // Our listing (under the old one's name) goes up once the match runs. The old host takes its own down as it
    // leaves, and gave us its secret with its goodbye in case that request didn't get out of its closing tab;
    // a crashed host's is hidden once it misses a check-in (the checkpoint never carries a listing's secret).
    if (old) dropListing(old.id, old.secret);
    this.chain = null;
    this.playLocal(end.map, cp.rules, cp.fill, cp.skill, undefined, { peer: standby, ...(cp.listing ? { listing: cp.listing.name } : {}) }, false, { restore: agedCheckpoint(cp, age), greeting: 'The host left: you host the match now', onFoot: end.onFoot });
  }

  /** Quick start from a URL (?offline=sandgate, &gamemode=core.ctf): the map's own mode (or the one asked for) and a default bot count; `extra` adds rules (Classes). */
  playOffline(which: string = 'arena', mode: string | null = null, extra: Partial<MatchRules> = {}, bots = 0): Promise<void> {
    return guardRoute((token) => this.playOfflineNow(token, which, mode, extra, bots), () => this.showMenu());
  }

  private async playOfflineNow(token: number, which: string, mode: string | null, extra: Partial<MatchRules>, bots: number): Promise<void> {
    // Straight into a match: fetch its code alongside the engine.
    void loadMatchCode().catch(() => undefined);
    await this.init();
    const file = isOfflineMap(which) ? OFFLINE_MAPS[which] : which;
    const [json, { loadMap }] = await Promise.all([builtInMapJson(file), loadMapContent()]);
    if (!isCurrentRoute(token)) return;
    if (!json) return void this.showMenu(`No map called ${which}`);
    const arena = loadMap(json);
    if (!arena.ok) return void this.showMenu('Built-in map failed to load');
    // Co-op: two bot teammates; team deathmatch: 5 v 5; deathmatch maps: a lobby of opponents.
    // A mode put away until it's reworked (HIDDEN_MODES: Horde) plays as the one in its place from an old link; tests (?test=1) still reach it.
    const wanted = mode && isGameMode(mode) ? (TEST ? mode : offeredMode(mode)) : null;
    const asked = wanted && mapCanRun(arena.map, wanted) ? wanted : null;
    // Zombies: you and three bots (the horde is the crowd).
    const botFill = asked === 'core.zombies' || asked === 'core.horde' ? 4 : (({ outpost: 3, vault: 6, sandgate: 10, arena: 4, citadel: 10, canyon: 10 } as Record<string, number>)[which] ?? Math.max(4, Math.min(12, arena.map.metadata.recommendedPlayers.max)));
    const rules = { ...(asked ? rulesForMode(arena.map, asked) : rulesForMap(arena.map)), ...extra };
    // &bots=96 (load tests): that many players in all, split evenly over two teams.
    if (bots > 0 && rules.teamSizes?.length === 2) rules.teamSizes = [Math.ceil(bots / 2), Math.floor(bots / 2)];
    this.playLocal(arena.map, rules, bots > 0 ? bots : botFill, 'normal');
  }

  /**
   * The tutorial (main menu → Tutorial; offered once on a first visit): the Training Range alone, Deathmatch with no
   * bots and no time or score limit, the step card over it (game/tutorial.ts). Leaving or Skip goes back to the menu.
   */
  playTutorial(): Promise<void> {
    return guardRoute((token) => this.playTutorialNow(token), () => this.showMenu());
  }

  private async playTutorialNow(token: number): Promise<void> {
    void loadMatchCode().catch(() => undefined);
    await this.init();
    const map = await loadBuiltInMap('training_range').catch(() => null);
    if (!isCurrentRoute(token)) return;
    if (!map) return void this.showMenu("The Training Range didn't load");
    const rules: MatchRules = { ...rulesForMode(map, 'core.deathmatch'), timeLimitSeconds: 0, scoreLimit: 0 };
    void this.withMatch((m) =>
      this.startSession(m, new m.LocalTransport(map, { name: this.front!.displayName || 'Player', verified: this.front!.verified, look: this.front!.look, botFill: 1, difficulty: 'normal', rules, ...(TEST ? { test: TEST } : {}) }), {
        exitLabel: 'Leave tutorial',
        exitOnF5: false,
        tutorial: true,
        onExit: (reason) => void this.showMenu(reason ?? ''),
      }),
    );
  }

  /**
   * Armory → Test my loadout (owner, 2026-11-24: "its just training and testing"; on Profile until 2026-11-28): the Training Range
   * alone, offline, no mode to speak of (Deathmatch underneath, no bots, no time or score limit, no scorebar), your
   * favourite class's loadout when you have one (Classes on, so the class screen can swap it), every other gun on the
   * range's racks, your optic picks. The pause menu's Back (Esc again, controller B) and its exit go back to the
   * loadout. Nothing is recorded in your career.
   * Quick Play → Practice range (owner, 2026-11-19: "a quiet map to try every weapon"): the same on the Practice range
   * (`practice_range`, a training map), from and back to the menu; from the Armory (`hand`: its weapon in hand, each life), back to the Armory.
   */
  playRange(id: 'training_range' | 'practice_range' = 'training_range', hand?: string): Promise<void> {
    return guardRoute((token) => this.playRangeNow(token, id, hand), () => this.showMenu());
  }

  private async playRangeNow(token: number, id: 'training_range' | 'practice_range', hand?: string): Promise<void> {
    void loadMatchCode().catch(() => undefined);
    await this.init();
    const practice = id === 'practice_range';
    const name = practice ? 'The Practice range' : 'The Training Range';
    const map = await loadBuiltInMap(id).catch(() => null);
    if (!isCurrentRoute(token)) return;
    if (!map) return void this.showMenu(`${name} didn't load`);
    const rules: MatchRules = { ...rulesForMode(map, 'core.deathmatch'), timeLimitSeconds: 0, scoreLimit: 0, ...(myFavClass() ? { classes: true } : {}) };
    // From the Armory (Test my loadout, or Try it in the range with `hand`): back to the Armory, on the weapon you held last.
    const armory = !practice || !!hand;
    let held: string | null = null;
    const back = (reason?: string) => {
      if (armory && held) this.front!.armoryShow = held;
      void this.showMenu(reason ?? '').then(() => (practice ? undefined : this.front!.openLoadout()));
    };
    this.showMatchLoading(map, 'core.deathmatch');
    void this.withMatch((m) =>
      // (Alone and offline: a lean match, `?perfoff=rangelean` as any match: docs/PERF_96.md, "The lean range".)
      this.startSession(m, new m.LocalTransport(map, { name: this.front!.displayName || 'Player', verified: this.front!.verified, look: this.front!.look, botFill: 1, difficulty: 'normal', rules, range: true, ...(perfOn('rangelean') ? { lean: true } : {}), ...(hand ? { hand } : {}), ...(TEST ? { test: TEST } : {}) }), {
        exitLabel: armory ? 'Back to the Armory' : 'Leave the range',
        exitOnF5: false,
        range: true,
        ...(armory ? {} : { rangeBack: 'Menu' }),
        rangeHeld: (id) => (held = id),
        ...(hand ? { rangeHand: hand } : {}),
        onExit: (reason) => back(reason),
      }),
    );
  }

  /**
   * The host's map rotation (offline, Host game; pause menu → Match): it outlives each match, so it goes on
   * from map to map, and starts empty again when the player goes back to the menu.
   */
  private rotation = new MapRotation();
  private readonly rotationOpts = (): NonNullable<SessionOptions['rotation']> => ({
    list: this.rotation,
    load: (id) => (inSuite(id) ? loadBuiltInMap(id) : Promise.resolve(null)),
    // Our suite's maps (as the menu lists them) and the modes each plays.
    info: (id) => {
      const e = inSuite(id) && !isUnlistedMap(id) ? MAP_INDEX.find((m) => m.key === id) : undefined;
      return e ? { name: e.metadata.name, modes: e.modes } : null;
    },
    // The next-map vote's ballot: our suite's maps that play the mode, with the most players each takes in it.
    pool: (mode) =>
      MAP_INDEX.flatMap((e) => {
        const i = e.modes.indexOf(mode);
        // (Experimental maps are never on the ballot: a host can still put one in the rotation by hand.)
        return i >= 0 && inSuite(e.key) && !isUnlistedMap(e.key) && e.metadata.tier !== 'experimental' ? [{ map: e.key, mode, name: e.metadata.name, max: e.caps?.[i] ?? e.metadata.recommendedPlayers.max }] : [];
      }),
    vote: { get: () => mapVoteOn(), set: (on) => saveMapVote(on) },
  });

  /**
   * The host's own bots (Play → Match setup → Bots; the pause menu's Bots… changes it mid-match): it goes on
   * from map to map with the match, and the setup's set again when a new match starts from the menu.
   */
  private botSet: BotSet | null = null;
  /** The Story stage being played (sector or convergence id and map), or null: any other match. */
  private storyRun: { owner: string; map: string } | null = null;
  /** Browser tests (?test=1): the match's result as its end would report it (the `story` flow wins a Story map with it). */
  private readonly storyHook = TEST ? ((window as unknown as { __storyResult: (r: MatchSummary['result']) => void }).__storyResult = (r) => this.storyResult({ result: r } as MatchSummary)) : null;

  /** A match's result: a win in a Story match completes its map (once; campaign/storyProgress.ts). */
  private storyResult(summary: MatchSummary): void {
    const run = this.storyRun;
    if (!run || summary.result !== 'win') return;
    const events = recordStoryWin(run.owner, run.map);
    if (events.completed.length) console.info(`[story] ${events.completed.join(', ')} won; unlocked ${events.unlocked.join(', ') || 'nothing new'}; repaired ${events.repaired.join(', ') || 'none'}; discovered ${events.discovered.join(', ') || 'none'}`);
  }

  /** The scenario chain being played (Arcade → co-op → Playlist): which playlist, how far in, and its settings. */
  private chain: { playlist: Playlist; index: number; botFill: number; difficulty: 'easy' | 'normal' | 'hard' } | null = null;

  /** `hosting`: Host game carried over a map change (the same join code; friends rejoin it). */
  /**
   * `autoHost`: online from the start (Match setup's Host online; Host this map, after a host left): a join code for
   * friends, and listed in the game browser when there's a hub (the Host tab's Host online, without its restart).
   */
  /** `extra`: a match handed on from a host that left (its checkpoint), a line to greet with, or `spectate`: you join it watching (Match setup → Spectate). */
  playLocal(map: Parameters<typeof rulesForMap>[0], rules: MatchRules, botFill: number, difficulty: 'easy' | 'normal' | 'hard', carry?: CarryOver, hosting?: Travel['hosting'], autoHost = false, extra: { restore?: MatchCheckpoint; greeting?: string; spectate?: boolean; onFoot?: OnFootView } = {}): void {
    // The loading screen from the click (no grey frame while the match code and the map come in): the map's card.
    this.showMatchLoading(map, rules.mode);
    void this.withMatch((m) => this.playLocalWith(m, map, rules, botFill, difficulty, carry, hosting, autoHost, extra));
  }

  private playLocalWith(m: MatchCode, map: Parameters<typeof rulesForMap>[0], rules: MatchRules, botFill: number, difficulty: 'easy' | 'normal' | 'hard', carry: CarryOver | undefined, hosting: Travel['hosting'], autoHost: boolean, extra: { restore?: MatchCheckpoint; greeting?: string; spectate?: boolean; onFoot?: OnFootView }): void {
    // Played in this tab: a reload ends it, and the menu then says it can't be rejoined (liveMatch.ts).
    rememberLiveMatch({ kind: 'local' });
    this.startSession(m, new m.LocalTransport(map, { name: this.front!.displayName || 'Player', verified: this.front!.verified, look: this.front!.look, botFill, difficulty, botSet: this.botSet, rules: this.storyRun ? { ...rules, missionEnds: true } : rules, party: myParty(), rankPoints: myRankPoints(), ...((em, tt) => ({ ...(em ? { emblem: em } : {}), ...(tt ? { title: tt } : {}) }))(myEmblem(), myTitle()), ...(carry ? { carry } : {}), ...(extra.restore ? { restore: extra.restore } : {}), ...(extra.spectate ? { spectate: true } : {}), ...(TEST ? { test: TEST } : {}) }), {
      exitLabel: 'Leave match',
      exitOnF5: false,
      hostable: true,
      chain: !!this.chain,
      hosting,
      autoHost,
      rotation: this.rotationOpts(),
      story: !!this.storyRun,
      ...(extra.greeting ? { greeting: extra.greeting } : {}),
      ...(extra.onFoot ? { onFoot: extra.onFoot } : {}),
      onExit: (reason, travel) => {
        forgetLiveMatch();
        // The host changed map (or the rotation moved on): the same rules, players and bot skill there (Host game friends follow).
        // Another map (the host's Change map, a rotation): no longer the Story stage. Play again is: lost, then won there, it is won.
        if (reason === 'travel' && !travel?.again) this.storyRun = null;
        if (reason === 'travel' && travel?.host) {
          if (travel.host.botSet !== undefined) this.botSet = travel.host.botSet;
          return this.playLocal(travel.host.map, travel.host.rules, travel.host.fill, travel.host.skill, undefined, travel.hosting);
        }
        if (reason === 'travel' && travel) return void this.travelLocal(travel, rules, botFill, difficulty);
        travel?.hosting?.peer.close();
        this.chain = null;
        this.rotation = new MapRotation();
        this.botSet = null;
        void this.showMenu(reason ?? '', this.storyRun?.owner ?? null);
      },
    });
  }

  /** The host's Change map (pause menu → Match): the Arcade's map cards; offline, your MapMaker maps too. */
  private mapPicker = (_code: MatchCode): NonNullable<SessionOptions['mapPicker']> => (o) =>
    this.front!.hostMapPicker({
      ...o,
      isSuite: inSuite,
      // Your own maps are in the list already ("Your maps"; ownMaps).
      own: [],
      // A built-in map loads when its card is picked; usually it's in by the time Change map is pressed.
      onPick: (m, mode) => (m.map ? o.onPick(m.map, mode) : void m.load().then((doc) => o.onPick(doc, mode), (e: unknown) => console.warn('map failed to load', e))),
    });

  /** Start a playlist (maps/playlists): its first map; each win moves on to the next. */
  playPlaylist(id: string, botFill: number, difficulty: 'easy' | 'normal' | 'hard'): void {
    const playlist = PLAYLISTS.find((p) => p.id === id);
    if (!playlist) return void this.showMenu(`No playlist called ${id}`);
    this.chain = { playlist, index: -1, botFill, difficulty };
    void this.travelLocal({}, null, botFill, difficulty);
  }

  /**
   * A local chain moves on: the "Next map" a map named, else the playlist's
   * next. Only maps of our suite load; anything else ends the chain.
   */
  private async travelLocal(travel: Travel, rules: MatchRules | null, botFill: number, difficulty: 'easy' | 'normal' | 'hard'): Promise<void> {
    const chain = this.chain;
    const at = chain ? (chain.index < 0 ? 0 : playlistNext(chain.playlist, chain.index)) : null;
    // (A "Next map" that names a map whose place another took goes to that one.)
    const id = travel.id ? mapNow(travel.id) : chain && at !== null ? chain.playlist.maps[at]!.map : null;
    if (!id) {
      this.chain = null;
      travel.hosting?.peer.close();
      return void this.showMenu(chain ? `${chain.playlist.name} complete!` : '');
    }
    const json = inSuite(id) ? await builtInMapJson(id).catch(() => undefined) : undefined;
    const content = json ? await loadMapContent().catch(() => null) : null;
    const loaded = json && content ? content.loadMap(json) : null;
    if (!loaded?.ok) {
      this.chain = null;
      travel.hosting?.peer.close();
      return void this.showMenu(`The next map (${id}) isn't one of ours`);
    }
    const entry = chain && at !== null && chain.playlist.maps[at]!.map === id ? chain.playlist.maps[at]! : null;
    if (chain) chain.index = entry ? at! : chain.index;
    const want = entry?.mode ?? (mapCanRun(loaded.map, 'core.coop') ? 'core.coop' : rules?.mode);
    const next = want && mapCanRun(loaded.map, want) ? rulesForMode(loaded.map, want) : rulesForMap(loaded.map);
    const keep = chain?.playlist.carry ?? { score: true, loadout: true };
    const c = travel.carry;
    const carry = c ? { ...(keep.score ? { kills: c.kills, deaths: c.deaths } : {}), ...(keep.loadout ? { weapons: c.weapons } : {}) } : undefined;
    this.playLocal(loaded.map, next, chain?.botFill ?? botFill, chain?.difficulty ?? difficulty, carry, travel.hosting);
  }

  /**
   * Join a friend's hosted game (Host game) by its code. `o`, after their host left: a try with a deadline
   * (`within` ms to be let in, else `onFail`), `onReady` once in, and a line to greet with.
   */
  async joinCode(code: string, name: string, o: { within?: number; onFail?: (reason?: string, how?: 'lost' | 'rejected') => void; onReady?: () => void; greeting?: string; onFoot?: OnFootView } = {}): Promise<void> {
    void loadMatchCode().catch(() => undefined);
    await this.init();
    if (!this.rejoin && !o.onFail) this.front!.setStatus('Connecting…');
    const signaling = await loadSignaling();
    const again = () => void this.joinCode(code, name);
    void this.withMatch((m) => {
      const transport = signaling.join(code, name, this.front!.look);
      let ready = false;
      // A try with a deadline: not let in by then, it has failed (let in, the match may take its time to load).
      // Linked but not let in yet (a successor still starting the match it took over): it gets longer, up to LINKED_WAIT_MS.
      const t = transport as { welcomed?: boolean; linked?: boolean };
      const t0 = Date.now();
      let deadline: number | undefined;
      let due = t0 + (o.within ?? 0);
      const check = () => {
        if (ready || t.welcomed) return;
        // Late (this page stalled: a slow machine loading): that time wasn't the host's to answer in. Look again shortly.
        const late = Date.now() - due > 2000;
        if (late || (t.linked && Date.now() - t0 < LINKED_WAIT_MS)) {
          due = Date.now() + 1000;
          return void (deadline = window.setTimeout(check, 1000));
        }
        session.exit(`no answer within ${Math.round((Date.now() - t0) / 1000)} s`);
      };
      if (o.within) deadline = window.setTimeout(check, o.within);
      const session = this.startSession(m, transport, {
        exitLabel: 'Leave match',
        exitOnF5: false,
        ...(o.greeting ? { greeting: o.greeting } : {}),
        ...(o.onFoot ? { onFoot: o.onFoot } : {}),
        joinCode: code,
        onReady: () => {
          ready = true;
          window.clearTimeout(deadline);
          // Online → Join a friend's game offers it again for a while (back after closing the tab, say).
          rememberJoin(code, '');
          // A reload of this tab comes straight back in (liveMatch.ts).
          rememberLiveMatch({ kind: 'code', code, name, party: myParty() });
          this.reconnected();
          o.onReady?.();
        },
        onExit: (reason, travel, how, end) => {
          window.clearTimeout(deadline);
          if (!ready && o.onFail) return o.onFail(reason, how);
          // The host changed map: rejoin the same code in a moment, until their next match lets us in.
          if (reason === 'travel' && travel) return void this.followTravel(again);
          // A player's browser hosted it and it's gone (it left, or the link dropped): the host-left screen.
          const peer = transport as { hostGone?: 'left' | 'dropped' | null; dedicated?: boolean; takeHandoff?: () => Handoff };
          // What the host told us about who takes over (and, if it's us, our standby code and its checkpoint).
          const handoff = peer.hostGone ? (peer.takeHandoff?.() ?? null) : null;
          if (peer.hostGone && end && !peer.dedicated) return void this.afterHost(m, code, name, peer.hostGone, end, handoff);
          handoff?.standby?.close();
          this.afterOnline(reason, how, again, end?.onFoot);
        },
      });
    });
  }

  /**
   * The browser hosting our match went. Dropped: a few seconds of "Reconnecting to host…" first (a blip,
   * a reload). Then the host-left screen: the last standings, and Host this map or Back to menu.
   */
  private async afterHost(m: MatchCode, code: string, name: string, gone: 'left' | 'dropped', end: SessionEnd, handoff: Handoff | null): Promise<void> {
    this.stopRejoin();
    // (Back in, or with the successor, the join remembers the match again.)
    forgetLiveMatch();
    const screen = new m.HostLeftScreen(end.board);
    const standby = handoff?.standby ?? null;
    let rejoin: DropRejoin | null = null;
    if (gone === 'dropped') {
      screen.wait('Reconnecting to host…', 'The connection to the host dropped. Trying to get back in.');
      // Try again until let back in, or the time is up, or the broker says the game is gone (its tab closed).
      // The successor, told the game is gone, makes sure before carrying the match on (rejoinDroppedHost).
      rejoin = await rejoinDroppedHost((left) => this.tryJoin(code, name, { within: Math.max(3000, left), onFoot: end.onFoot }), { until: Date.now() + RECONNECT_HOST_MS, confirm: !!standby, ...(handoff?.gone ? { seen: handoff.gone } : {}) });
      if (rejoin.ok) {
        screen.hide();
        return void standby?.close();
      }
    }
    // Host handoff: the successor the host named carries the match on; everyone else follows it there.
    const next = handoff?.successor;
    if (next && standby && standby.code === next.code) {
      // We're the successor: host the match from the latest checkpoint, if it's fresh and for this map, and only if the
      // host said goodbye or is proven gone (HC03: a refused or failed rejoin leaves a live host running it).
      const cp = handoff.checkpoint;
      const age = cp ? (performance.now() - cp.at) / 1000 : Infinity;
      if (cp && mayTakeOver({ gone, rejoin, checkpointAge: age, sameMap: cp.cp.map === end.map.metadata.id })) {
        screen.hide();
        return this.takeOver(end, standby, cp.cp, age, handoff.listing);
      }
    }
    standby?.close();
    // Turned away by our own host (full, banned, a map format we can't read): it is still running the match, so
    // no one takes over (HC03) and there is no successor to follow.
    if (next && next.code !== standby?.code && !rejoin?.rejected) {
      screen.wait('The host left', `${next.name} is taking over…`);
      // The successor is starting the match at this very moment (busy for a while on a slow machine): one try
      // isn't enough, so keep at it while our place is held there, until let in, refused or it's gone.
      const followed = await keepJoining(
        async (left, n) => {
          if (n > 1) screen.wait('The host left', `${next.name} is taking over… (try ${n})`);
          const tried = await this.tryJoin(next.code, name, { within: Math.min(left, HANDOFF_JOIN_SECONDS * 1000), greeting: `The host left: ${next.name} took over`, onFoot: end.onFoot });
          if (!tried.ok) console.warn(`couldn't follow ${next.name} to ${next.code} (try ${n}): ${tried.reason ?? 'no reason'}`);
          return tried;
        },
        { until: Date.now() + HANDOFF_FOLLOW_SECONDS * 1000 },
      );
      if (followed.ok) return screen.hide();
    }
    void this.showMenu('');
    const why =
      gone === 'left'
        ? 'The host left the game, so this match is over.'
        : rejoin?.rejected
          ? `The host didn't let you back in (${rejoin.reason ?? 'no reason given'}).`
          : rejoin && !gameIsGone(rejoin.reason)
            ? "Couldn't get back to the host's game, so this match is over for you."
            : "The host's game is gone, so this match is over.";
    screen.ended(gone === 'left' || !rejoin?.rejected ? 'The host left' : "Couldn't rejoin", why, [
      { id: 'hl-menu', label: 'Back to menu', run: () => screen.hide() },
      {
        id: 'hl-host',
        label: 'Host this map',
        primary: true,
        run: () => {
          screen.hide();
          this.chain = null;
          // The same map, mode and rules, about as many players; hosted and listed so the others can find it.
          this.playLocal(end.map, end.rules, end.fill, 'normal', undefined, undefined, true);
        },
      },
    ]);
  }

  /** One try at a friend's game (after its host left): `within` ms to be let in. */
  private tryJoin(code: string, name: string, o: { within: number; greeting?: string; onFoot?: OnFootView }): Promise<JoinTry> {
    return new Promise<JoinTry>((resolve) =>
      void this.joinCode(code, name, {
        ...o,
        // Refused (banned, full): no use trying again, unless the host said to ("Too many people are joining right now: try again").
        onFail: (reason, how) => resolve({ ok: false, ...(reason ? { reason } : {}), ...(how === 'rejected' && !/try again/i.test(reason ?? '') ? { rejected: true } : {}) }),
        onReady: () => resolve({ ok: true }),
      }),
    );
  }

  async playOnline(url: string, name: string): Promise<void> {
    void loadMatchCode().catch(() => undefined);
    await this.init();
    if (!this.rejoin) this.front!.setStatus('Connecting…');
    const again = () => void this.playOnline(url, name);
    void this.withMatch((m) => this.startSession(m, new m.NetTransport(url, name, this.front!.look), {
      exitLabel: 'Leave match',
      exitOnF5: false,
      onReady: () => {
        // A reload of this tab comes straight back in (liveMatch.ts).
        rememberLiveMatch({ kind: 'server', url, name });
        this.reconnected();
      },
      onExit: (reason, travel, how, end) => {
        // The server moved on to the next map of a chain: join it again in a moment, until it lets us in.
        if (reason === 'travel' && travel) return void this.followTravel(again);
        this.afterOnline(reason, how, again, end?.onFoot);
      },
    }));
  }

  /**
   * Reconnecting after a lost connection (a phone that slept, a network blip):
   * the server keeps our place for a minute (AWAY.holdSeconds) and gives it back
   * to this browser, so we try again until then: at once when the network
   * comes back or the page is shown again, else every few seconds.
   */
  private rejoin?: { until: number; tries: number; again: () => void; reason: string; timer?: number; tried?: number; following?: boolean; reload?: boolean; /** The view they had in the match being got back into. */ onFoot?: OnFootView | undefined; unwatch?: () => void };

  /**
   * The page was reloaded (or the site opened again in this tab) during an online match whose place is still held
   * (liveMatch.ts): straight back in, with "Rejoining your match…" and Cancel; if the place or the match is gone, the
   * menu says so (afterOnline).
   */
  async rejoinAfterReload(live: Extract<LiveMatch, { kind: 'server' | 'code' }>): Promise<void> {
    await this.init();
    if (live.kind === 'code') joinParty(live.party);
    const name = live.name || this.front!.displayName || 'Player';
    const again = live.kind === 'server' ? () => void this.playOnline(live.url, name) : () => void this.joinCode(live.code, name);
    this.rejoin = { until: live.seen + RECONNECT_FOR_MS, tries: 1, again, reason: 'the page was reloaded', reload: true };
    reconnectBanner('Rejoining your match…', () => {
      this.stopRejoin();
      forgetLiveMatch();
      void this.showMenu('');
    });
    again();
  }

  /**
   * The host or server moved on to the next map: join it again in a moment, and keep trying until its next match lets
   * us in (a slow machine takes a while to load it; one try that came too early used to leave the friend on the menu
   * while the party played on without them).
   */
  private followTravel(again: () => void): void {
    this.stopRejoin();
    this.rejoin = { until: Date.now() + FOLLOW_TRAVEL_MS, tries: 0, again, reason: 'the host changed map', following: true };
    window.setTimeout(again, 1200);
  }

  /** An online match ended: try to get back in after a lost connection; otherwise the menu says why. */
  private afterOnline(reason: string | undefined, how: 'lost' | 'rejected' | undefined, again: () => void, onFoot?: OnFootView): void {
    const r = this.rejoin;
    // A refusal, or leaving on purpose, ends it; a lost link (or a failed try while reconnecting or following the host
    // to its next map) tries again. The game is gone (the host closed it): nothing to get back into (rejoinPolicy.ts).
    if (afterLinkEnds({ reason, how, rejoining: !!r, following: !!r?.following }) === 'menu') {
      this.stopRejoin();
      forgetLiveMatch();
      // Another tab took the place, the host filled up while getting back in, a ban: the menu says which (rejoinPolicy.ts).
      const why = leaveMessage(reason, !!r);
      if (why) return void this.showMenu(why);
      // After a reload: the match is gone (or turned us away), so the menu says that plainly.
      if (r?.reload) return void this.showMenu(`Couldn't rejoin your match: ${reason ?? 'it has ended'}`);
      return void this.showMenu(reason ? `Disconnected: ${reason}` : '');
    }
    const now = Date.now();
    const state = r ?? (this.rejoin = { until: now + RECONNECT_FOR_MS, tries: 0, again, reason: reason!, onFoot });
    const giveUp = () => {
      this.stopRejoin();
      forgetLiveMatch();
      void this.showMenu(state.reload ? "Couldn't rejoin your match: your place there has gone" : `Disconnected: ${state.reason} (couldn't get back in)`);
    };
    if (now > state.until) return giveUp();
    state.tries++;
    void this.showMenu('');
    reconnectBanner(state.reload ? `Rejoining your match… (try ${state.tries})` : state.following ? `Following the host to the next map… (try ${state.tries})` : `Connection lost: reconnecting… (try ${state.tries})`, () => {
      this.stopRejoin();
      forgetLiveMatch();
      this.front?.setStatus('');
    });
    const attempt = state.tries;
    const go = () => {
      // One try per attempt (the timer and the page coming back may both call), and none once it's over.
      if (this.rejoin !== state || state.tried === attempt) return;
      // Asleep or hidden: the try waits for the page to be seen again.
      if (document.hidden) return;
      // The deadline holds when the try fires, not only when it was planned (GPT audit N08): a page that slept past
      // it stops here rather than trying again long after its place has gone.
      if (Date.now() > state.until) return giveUp();
      state.tried = attempt;
      window.clearTimeout(state.timer);
      state.unwatch?.();
      state.again();
    };
    state.timer = window.setTimeout(go, Math.min(5000, 1000 * state.tries));
    // One pair of wake listeners at a time, released with the timer (GPT audit N08: they used to pile up per try).
    state.unwatch?.();
    state.unwatch = onceBack(go);
  }

  private reconnected(): void {
    if (!this.rejoin) return;
    this.stopRejoin();
  }

  private stopRejoin(): void {
    if (this.rejoin) window.clearTimeout(this.rejoin.timer);
    this.rejoin?.unwatch?.();
    this.rejoin = undefined;
    reconnectBanner(null);
  }

  private startSession(m: MatchCode, transport: Transport, o: { exitLabel: string; exitOnF5: boolean; hostable?: boolean; chain?: boolean; hosting?: Travel['hosting']; autoHost?: boolean; greeting?: string; rotation?: SessionOptions['rotation']; story?: boolean; tutorial?: boolean; range?: boolean; rangeBack?: string; rangeHeld?: (weapon: string | null) => void; rangeHand?: string; joinCode?: string; startLook?: SessionOptions['startLook']; onFoot?: OnFootView | undefined; onExit: (reason?: string, travel?: Travel, how?: 'lost' | 'rejected', end?: SessionEnd) => void; onReady?: () => void }): GameSession {
    // A match has its own loading screen (players, map and weapons).
    finishBoot();
    $('menu').hidden = true;
    // MapMaker's page, once it has been open, is out of the document for any match (editorDom.ts parkEditor), not for Test alone.
    this.editor?.hide(true);
    this.mode = 'game';
    // The match is the account's that is signed in now, whoever is when it ends (careerStats.ts matchOwner: SV05).
    const owner = startMatch();
    const session: GameSession = new m.GameSession({
      engine: this.engine,
      rendererKind: this.kind,
      canvas: this.canvas,
      transport,
      audio,
      exitLabel: o.exitLabel,
      exitOnF5: o.exitOnF5,
      hostable: !!o.hostable,
      chain: !!o.chain,
      showStats: params.has('stats'),
      onReady: o.onReady,
      portrait: this.portraits?.get(this.front!.look),
      portraitOf: this.portraits ? (look: string) => this.portraits!.get(look) : undefined,
      hosting: o.hosting,
      autoHost: !!o.autoHost,
      ...(o.greeting ? { greeting: o.greeting } : {}),
      mapPicker: this.mapPicker(m),
      // The post-match card's Edit a copy in MapMaker (P5): MapMaker on that map once the match has gone.
      editMap: { kind: (id) => this.mapEditKind(id), open: (id) => void (this.afterMatch = () => void this.editMap(id)) },
      setupPanel: (p) => this.front!.pauseSetup(p),
      ...(o.rotation ? { rotation: o.rotation } : {}),
      ...(o.story ? { story: true } : {}),
      ...(o.joinCode ? { joinCode: o.joinCode } : {}),
      ...(o.startLook ? { startLook: o.startLook } : {}),
      ...((onFoot) => (onFoot ? { onFoot } : {}))(o.onFoot ?? this.rejoin?.onFoot),
      // The vote's cards: a suite map's own picture, else the shipped one.
      mapPicture: (id) => {
        const e = MAP_INDEX.find((x) => x.key === id);
        return e ? (e.metadata.thumbnail ?? shippedPicture(e.metadata.id)) : null;
      },
      ...(o.tutorial ? { tutorial: true } : {}),
      ...(o.range ? { range: true, ...(o.rangeBack ? { rangeBack: o.rangeBack } : {}), ...(o.rangeHeld ? { rangeHeld: o.rangeHeld } : {}), ...(o.rangeHand ? { rangeHand: o.rangeHand } : {}) } : {}),
      // Your career and profile card (careerStats.ts): every match but MapMaker TEST and the tutorial (Test my loadout
      // only reads your favourite class: nothing it plays is recorded).
      ...(o.exitOnF5 || o.tutorial
        ? {}
        : {
            career: {
              record: o.range
                ? () => undefined
                : (m: MatchSummary, waves?: number, found: string[] = []) => {
                    // Your XP and level after the match (shared net/progression.ts): worked out from the career, before and with it;
                    // what it unlocked (net/unlocks.ts): earned with it (its level, challenges, prize bubbles found) and not before.
                    const before = { career: myCareer().career, finds: myFinds().filter((f) => !found.includes(f)), story: myUnlockProgress().story ?? [] };
                    recordMatch(m, owner);
                    this.storyResult(m);
                    // (And the nearest goals: the next level's rewards and the XP to it, the challenges nearest done: the screen's "Next".)
                    if (!unlocksActive()) return matchProgress(before.career, m, waves, []);
                    const now = myUnlockProgress();
                    const got = newUnlocks(before, now);
                    keepRecentUnlocks(got, owner);
                    return { ...matchProgress(before.career, m, waves, got), next: nextGoals(now) };
                  },
              finds: myFinds,
              find: (key: string) => addFind(key, owner),
              favClass: myFavClass,
              points: myRankPoints,
              card: () => {
                const f = this.front!;
                const { career, where } = myCareer();
                return { name: f.displayName, verified: f.verified, character: f.lookName(f.look), favClass: myFavClass(), career, where, emblem: myEmblem(), title: myTitle() };
              },
            },
          }),
      // First-time tips: off in browser tests (?test=1, automated browsers) unless asked for (&tips=1, &newplayer=1).
      tips: !o.range && ((!TEST && !navigator.webdriver) || params.get('tips') === '1' || params.get('newplayer') === '1'),
      // The first match's key card (P4): off in browser tests unless asked for (&keycard=1, &newplayer=1).
      keyCard: !o.range && !o.tutorial && ((!TEST && !navigator.webdriver) || params.get('keycard') === '1' || params.get('newplayer') === '1'),
      onExit: (reason, travel, how, end) => {
        if (this.session === session) {
          this.session = undefined;
          window.removeEventListener('beforeunload', askToLeave);
        }
        o.onExit(reason, travel, how, end);
      },
    });
    this.session = session;
    // Not in MapMaker's Test, which F5 leaves. Browser tests navigate away mid-match all the time: there only with
    // &leaveprompt=1.
    if (!o.exitOnF5 && (!navigator.webdriver || params.has('leaveprompt'))) window.addEventListener('beforeunload', askToLeave);
    return session;
  }
}

/**
 * A friend's browser host dropped: how long we try to get back into its game before saying it's gone. A host
 * whose tab closed or crashed is gone from the broker at once (we stop then); one whose machine lost its network
 * stays registered until the broker gives up on it (about a minute). Only then does a successor take over:
 * sooner, a successor that had only lost its own link would start a second copy of a match still running.
 */
const RECONNECT_HOST_MS = 60_000;
/** A try with a deadline whose link opened (the host is there, still starting its match) may wait this long to be let in. */
const LINKED_WAIT_MS = 60_000;

/** The "Reconnecting…" strip over the menu, with Cancel; null hides it. */
function reconnectBanner(text: string | null, cancel?: () => void): void {
  let el = document.getElementById('reconnect');
  if (!text) return void el?.remove();
  if (!el) {
    el = document.createElement('div');
    el.id = 'reconnect';
    el.setAttribute('role', 'status');
    document.body.append(el);
  }
  const b = document.createElement('button');
  b.textContent = 'Cancel';
  b.addEventListener('click', () => cancel?.());
  const t = document.createElement('span');
  t.textContent = text;
  el.replaceChildren(t, b);
}

/** Run `f` once, the next time the page is shown again or the network comes back; the returned function lets go of it unrun. */
function onceBack(f: () => void): () => void {
  const off = () => {
    document.removeEventListener('visibilitychange', run);
    window.removeEventListener('online', run);
  };
  const run = () => {
    if (document.hidden) return;
    off();
    f();
  };
  document.addEventListener('visibilitychange', run);
  window.addEventListener('online', run);
  return off;
}

const app = new App();
// The weapon table (weaponTableLoader.ts) is not in the menu's first JS, but the menu's hero holds a gun as the menu
// comes up (and every match, tool and MapMaker reads it): its download starts now, alongside the engine's.
if (!/^\/host\/?$/.test(location.pathname)) void loadWeaponTable().catch(() => undefined);
// The start-up loading screen is the game's: the /host page and the team tools show straight away.
if (/^\/host\/?$/.test(location.pathname) || params.get('mode') === 'assets' || params.get('mode') === 'characters' || params.get('mode') === 'weapons' || params.get('mode') === 'sights') finishBoot();
// trigger.toshiroplay.com/host: hosting, in the browser or with the optional Host Service (hostPage.ts).
if (/^\/host\/?$/.test(location.pathname))
  void import('./hostPage.ts').then((m) =>
    m.openHostPage(
      MAP_INDEX.filter((e) => inSuite(e.key) && !isUnlistedMap(e.key))
        .map((e) => ({ id: e.key, name: e.metadata.name, modes: e.modes }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    ),
  );
// Back from the sign-in page (account.ts): finish signing in, then the menu.
else if (location.pathname === CALLBACK_PATH) void handleAuthCallback().then((message) => app.showMenu(message ?? ''));
else if (params.get('mode') === 'assets') {
  // Team tool: inspect imported models (orientation, scale, colour, licence).
  void (async () => {
    $('menu').hidden = true;
    const { createEngine } = await import('./engine.ts');
    const { openAssetViewer } = await import('./tools/assetViewer.ts');
    const { engine, canvas } = await createEngine($<HTMLCanvasElement>('view'));
    window.addEventListener('resize', () => engine.resize());
    await openAssetViewer(engine, canvas);
  })();
} else if (params.get('mode') === 'characters') {
  // Team tool: inspect character looks, rig and animations.
  void (async () => {
    $('menu').hidden = true;
    const { createEngine } = await import('./engine.ts');
    const { engine, canvas } = await createEngine($<HTMLCanvasElement>('view'));
    window.addEventListener('resize', () => engine.resize());
    // `&view=manage`: the owner's Character Manager (loaded only here, never in the menu's bundle).
    if (params.get('view') === 'manage') await (await import('./tools/characterManager.ts')).openCharacterManager(engine, canvas);
    else await (await import('./tools/characterViewer.ts')).openCharacterViewer(engine, canvas);
  })();
} else if (params.get('mode') === 'lineup') {
  // Team tool: props beside a small, a standard and a large character and a ruler, for tools/content/prop-lineup.mjs.
  void (async () => {
    $('menu').hidden = true;
    const { createEngine } = await import('./engine.ts');
    const { openPropLineup } = await import('./tools/propLineup.ts');
    const { engine } = await createEngine($<HTMLCanvasElement>('view'));
    await openPropLineup(engine);
  })();
} else if (params.get('mode') === 'weapons') {
  // Team tool: weapons side by side (recoil path, spread cones, damage and time to kill over distance, holdover).
  $('menu').hidden = true;
  void import('./tools/weaponTuning.ts').then((m) => m.openWeaponTuning());
} else if (params.get('mode') === 'grips') {
  // Team tool: one character holding one weapon at a time, for tools/content/grip-sheet.mjs.
  void (async () => {
    $('menu').hidden = true;
    const { createEngine } = await import('./engine.ts');
    const { openGripSheet } = await import('./tools/gripSheet.ts');
    const { engine } = await createEngine($<HTMLCanvasElement>('view'));
    await openGripSheet(engine);
  })();
} else if (params.get('mode') === 'sights') {
  // Team tool: every weapon aiming down its sights from the eye, with the audit of the sight fit (docs/GUNPLAY_SPEC.md §15).
  void (async () => {
    $('menu').hidden = true;
    const { createEngine } = await import('./engine.ts');
    const { openSightSheet } = await import('./tools/sightSheet.ts');
    const { engine } = await createEngine($<HTMLCanvasElement>('view'));
    await openSightSheet(engine);
  })();
} else if (params.has('envlab')) {
  // Team tool: the environment species at eye height, with level of detail, wireframe, collider, wind and tier toggles.
  void (async () => {
    $('menu').hidden = true;
    finishBoot();
    const { createEngine } = await import('./engine.ts');
    const { openEnvLab } = await import('./tools/envLab.ts');
    const { engine, canvas, kind } = await createEngine($<HTMLCanvasElement>('view'));
    await openEnvLab(engine, canvas, kind);
  })();
} else if (params.get('mode') === 'editor') void app.openEditor(editorResumeOnReload());
else if (params.has('tutorial')) void app.playTutorial();
else if (params.has('range')) void app.playRange(params.get('range') === 'practice' ? 'practice_range' : 'training_range');
else if (params.has('offline')) {
  const which = params.get('offline');
  // &classes=1 (or a number: the per-team class limit) plays with Classes; &weapons=chaos a weapon set (standard,
  // military…: sim/weaponSets.ts) over the map's default.
  const classes = params.get('classes');
  const weapons = params.get('weapons');
  // &daycycle=24 a day cycle (minutes a day; 0 off) over the map's own (map/dayCycle.ts).
  const daycycle = params.get('daycycle');
  // &enemies=soldiers or mixed: who comes in the waves (sim/holdout.ts); &fall=turn (&time= seconds): no waves, the
  // fallen turn (sim/modes/turned.ts). Only for tests until they are offered.
  const enemies = TEST ? params.get('enemies') : null;
  void app.playOffline(which || 'arena', params.get('gamemode'), { ...(classes ? { classes: true, ...(Number(classes) > 1 ? { classLimit: Number(classes) } : {}) } : {}), ...(weapons ? { weaponSet: weapons } : {}), ...(daycycle !== null && Number.isFinite(Number(daycycle)) ? { dayCycle: Number(daycycle) } : {}), ...(enemies === 'soldiers' || enemies === 'mixed' ? { enemies } : {}), ...(TEST && params.get('fall') === 'turn' ? { fall: 'turn' as const, timeLimitSeconds: Number(params.get('time')) || TURNED_SECONDS } : {}) }, Math.max(0, Math.min(96, Number(params.get('bots')) || 0)));
} else if (params.has('join')) {
  // An invite link: the friend's game, on their side (the link's party).
  joinParty(params.get('party'));
  void guardRoute(() => app.init().then(() => app.joinCode(params.get('join') ?? '', app.front!.displayName || 'Player')), () => app.showMenu());
}
else if (params.has('autojoin')) void guardRoute(() => app.init().then(() => app.playOnline(app.front!.server, app.front!.name)), () => app.showMenu());
else {
  // A reload of the tab while MapMaker (or its Test) was open goes back to MapMaker on that map, not to the menu.
  const resume = editorResumeOnReload();
  // …and one during an online match goes straight back into it, while the place is held (liveMatch.ts).
  const live = resume ? null : liveMatchOnLoad();
  if (resume) void app.openEditor(resume);
  else if (live?.what === 'rejoin' && live.match.kind !== 'local') void app.rejoinAfterReload(live.match);
  else if (live?.what === 'gone') void app.showMenu("Your last match's place has gone (it's kept about a minute)");
  else if (live?.what === 'local') void app.showMenu("That match ran in this tab, so the reload ended it: solo and hosted matches can't be rejoined");
  else void app.showMenu();
}
// Everything above ran: the game started (index.html's start-up watchdog stands down).
bootStarted();
