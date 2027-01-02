// Which browser flows and unit-test packages a change needs: the one place that maps
// paths to e2e flows (CI's plan job, `pnpm e2e:changed`, `pnpm test:changed`).
// Safe default: a path no rule names, or one in the shared simulation / infrastructure,
// runs everything. Docs alone run nothing. Tested in tools/ci/test/select.test.mjs.
import { readFileSync } from 'node:fs';

/**
 * The browser map tour (every map in a match, then opened in MapMaker) is long: it runs in this many parts ('maps',
 * 'maps2', … 'maps14', about 6 maps and 6 minutes each), and only on full runs (nightly, v* tags, Run workflow:
 * select's `tour`). Check branches and main pushes rely on the headless check of every map (packages/shared/test/
 * allMaps*.test.ts) and the coverage map's flow; a change to a few maps tours just those (E2E_MAPS).
 */
export const MAP_PARTS = 14;
export const MAP_FLOWS = Array.from({ length: MAP_PARTS }, (_, i) => (i ? `maps${i + 1}` : 'maps'));
/**
 * The character checks, in parts: viewer and palms; drawn hands; grips in a match; support hands; far bodies in a crowd
 * (characters5: split from characters3 on 2026-11-30, the two together 16-22 min on CI, too long for a retry).
 */
export const CHARACTER_FLOWS = ['characters', 'characters2', 'characters3', 'characters4', 'characters5'];
/** The flicker check with two players on the page (split screen: two views, the whole screen measured). */
export const SPLIT_FLASHING_FLOWS = ['flashingSplit', 'flashingSplit2', 'flashingSplit3', 'flashingSplit4', 'flashingSplit5', 'flashingSplit6', 'flashingSplit7'];
/** The flicker check (docs/LOOK.md, "The flicker check"), in flows of its moments (e2e/run.mjs FLASHING_PARTS). */
// Colour vision, a setting's match each (e2e/run.mjs COLOURVISION_PARTS; CI03).
export const COLOURVISION_FLOWS = ['colourvision', 'colourvision2', 'colourvision3'];
export const FLASHING_FLOWS = ['flashing', 'flashing2', 'flashing3', 'flashing4', 'flashing5', 'flashing6', 'flashing7', 'flashing8', 'flashing9', 'flashing10', 'flashing11', 'flashing12', 'flashing13', 'flashing14', ...SPLIT_FLASHING_FLOWS];
/** A change to at most this many maps tours just those maps (E2E_MAPS) on a check branch; more run their tour parts. */
export const MAX_NAMED_MAPS = 6;
/** The map with one of everything (maps/test_coverage.json; testOnly: no map list or rotation offers it). */
export const COVERAGE_MAP = 'test_coverage';

/** MapMaker's checks, split by area (they were one `editorux` flow, too long for a retry on CI). */
export const EDITOR_UX_FLOWS = ['editorux', 'editorpanels', 'editorpieces', 'editortools', 'editorground', 'editorenv', 'editorbuild', 'editorstructure', 'editorfree', 'editorlevels', 'editorposts', 'editorarea', 'editorshell', 'editoradapt', 'editorwalls', 'editorfights', 'editordress'];

/** A phone's touch play; its HUD in a match and the left-handed layout; its menus and a map's lamps (one `mobile` flow until 2026-12-25: 570 s on CI). */
export const MOBILE_FLOWS = ['mobile', 'mobilehud', 'mobilemenus'];

/** Driving the buggy, in and out and what breaks it; the turrets, the truck and the tank; a bot beside you at speed (one `vehicles` flow until 2026-12-26: 726 s on CI). */
export const VEHICLE_FLOWS = ['vehicles', 'vehiclekinds', 'passengers'];

/** Every flow in e2e/run.mjs (run.mjs refuses to start if they differ). */
export const FLOWS = [
  'editor', ...EDITOR_UX_FLOWS, 'mapmakerRecovery', 'offline', ...MOBILE_FLOWS, 'iphone', 'ipad', 'highshading', 'vault', 'outpost', 'sandgate', 'citadel', 'canyon', 'scenery', 'setpieces', 'physicsfx', 'blastview', 'beams', 'tracers', 'tracers2', 'tracers3', 'ownholes', 'warmvariants', 'warmvariants2',
  'teams', 'teamsetup', ...COLOURVISION_FLOWS, 'weaponsets', 'ctf', 'forts', 'breakthrough', 'roulette', 'arsenal', ...VEHICLE_FLOWS, 'traffic', 'zombies', 'classes', 'coverage', ...MAP_FLOWS,
  'firstperson', ...CHARACTER_FLOWS, 'online', 'hostgame', 'hostcontrols', 'hostfriend', 'party', 'lobby', 'community', 'handoff', 'dedicatedhost', 'hostpage', 'webgpu', 'visual', 'environment', ...FLASHING_FLOWS, 'newplayer', 'story', 'fireteams', 'slidepeek', 'dodgeroll', 'weaponmanager', 'charactermanager', 'profiles', 'padsetup', 'splitscreen', 'splitscreen2', 'splitscreen3', 'splitscreen4', 'splitscreen5', 'splitscreen6', 'spliteyes', 'splitdrive', 'splitscreen7', 'splitscreen8', 'splitlamps', 'splitpose', 'splitposereverse', 'splitposeshadow', 'splitwater', 'splitbeds', 'splitbedsapart', 'splitsun', 'splitscreen9', 'splitscreen10', 'splitscreen11', 'splitfour', 'couchmid', 'couchheld', 'couchheldmore', 'couchhuds', 'couchhudsmore', 'air', 'splitscreen12', 'testrange', 'progression', 'intermissionvote', 'unlocks', 'pingrecap', 'firstlaunch', 'practicerange', 'armory', 'armorypage', 'crashreport', 'captions', 'chat', 'chathost', 'horde', 'oneplay', 'setupscreens', 'sceneretention',
];

/** The runner, and the flow lists its `flows` table spreads by name (tools/ci/runFlows.mjs reads the table). */
export const RUN_FILE = 'e2e/run.mjs';
export const FLOW_LISTS = { MAP_FLOWS, CHARACTER_FLOWS, FLASHING_FLOWS, EDITOR_UX_FLOWS, COLOURVISION_FLOWS };

/** Maps that have a flow of their own, so the tour leaves them out. */
export const COVERED_MAPS = new Set(['phase0_arena', 'm3_vault', 'm4_outpost', 'sandgate', 'citadel', 'canyon', COVERAGE_MAP, 'test_breakthrough']);

/** The tour's maps (sorted ids, covered ones left out) split into MAP_PARTS parts: part `i` gets every MAP_PARTS-th. */
export function mapPartOf(id, ids) {
  const tour = [...ids].filter((m) => !COVERED_MAPS.has(m)).sort();
  const i = tour.indexOf(id);
  return i < 0 ? -1 : i % MAP_PARTS;
}

/** Maps a flow opens by name (besides the tour), so a change to one runs those flows. */
const MAP_USERS = {
  m3_vault: ['vault'],
  m4_outpost: ['outpost'],
  sandgate: ['sandgate', 'lobby', 'zombies', 'fireteams', 'splitscreen4'],
  citadel: ['citadel', 'testrange'],
  canyon: ['canyon', 'scenery', 'physicsfx', 'arsenal', 'vehicles', 'passengers'],
  iron_tide: ['vehiclekinds'],
  skyward: ['scenery'],
  sky_islands: ['setpieces'],
  practice_range: ['practicerange'],
  training_range: ['physicsfx', 'beams', 'tracers', 'tracers2', 'tracers3', 'ownholes', 'warmvariants', 'newplayer', 'testrange'],
  breakyard: ['physicsfx'],
  bunker_cross: ['ctf'],
  fort_meadow: ['forts', 'splitscreen2'],
  twin_spires: ['classes', 'ctf'],
  grid_rings: ['classes'],
  apex_ring: ['traffic'],
  // Story's first sector: its flow plays the first mission and reads all three on the menu.
  jungle_steps: ['story'],
  vinefall_sanctum: ['story'],
  step_temple: ['story'],
  atomic_court: ['hostcontrols', 'hostfriend'],
  void_yard: ['hostcontrols', 'hostfriend', 'slidepeek', 'dodgeroll'],
  [COVERAGE_MAP]: ['coverage'],
  test_breakthrough: ['breakthrough'],
  grand_marquee: [...COLOURVISION_FLOWS],
  env_showcase: ['environment'],
  st_johns: ['ipad', 'warmvariants2'],
  cedar_lane: ['splitscreen6', 'spliteyes', 'splitdrive'],
  iron_compound: ['splitscreen5', 'splitscreen7', 'splitscreen8', 'splitscreen9', 'splitscreen10'],
};

/**
 * Drawing code that only some maps show: a change to it tours those maps (E2E_MAPS) besides its rule's flows, none of
 * which plays them. The coast as a border side is Iron Coast's (tools/ci/test/select.test.mjs holds the list to the maps).
 */
export const MAPS_OF_CODE = [[/^packages\/client\/src\/borderCoast\.ts$/, ['iron_coast']]];

/**
 * Docs and notes: nothing reads them to build or test the game. Also what CI ignores when it asks whether a
 * commit's code equals a commit that already went green (tools/ci/greenTree.mjs). Keep this list strict.
 */
export const DOC_PATTERNS = [/^docs\//, /^[^/]*\.md$/, /^packages\/[^/]+\/[^/]*\.md$/, /^LICENSE/];

/**
 * Paths whose change gets the bot scorecard's quick check (`pnpm bot-report --check`, CI's bots job; docs/BOTS.md,
 * "Scorecard"): the bots, navigation, the simulation and its modes, and the scorecard itself (its tool, limits and
 * measures). The full scorecard runs nightly.
 */
export const BOT_PATHS = [/^packages\/shared\/src\/(bots|nav|sim)\//, /^packages\/server\/src\/tools\/(bot-report|botMeasures|navPictures)\.ts$/, /^packages\/server\/src\/tools\/bot-limits\.json$/];

/** The maps the quick check plays (bot-limits.json `check`): a change to one of them gets the check too. */
export const BOT_CHECK_MAPS = new Set(JSON.parse(readFileSync(new URL('../packages/server/src/tools/bot-limits.json', import.meta.url), 'utf8')).check.matches.map(([id]) => id));

/** Whether a repo-relative path is docs only (DOC_PATTERNS). */
export const isDocPath = (p) => DOC_PATTERNS.some((re) => re.test(p.replace(/^\.\//, '')));

/** A character's manifest (and the manifests' lock). */
const CHARACTER_MANIFEST = /^content\/(characters\/|characters\.lock\.json$)/;
/** A character's built files: its models (packages/client/public/characters/) and its portrait. */
const CHARACTER_BUILT = /^packages\/client\/public\/(characters|portraits)\//;
/** What a character's built files (and the provenance and Meshy lock lines that come with them) run. */
const CHARACTER_BUILT_FLOWS = [...CHARACTER_FLOWS, 'offline'];
const CHARACTER_UNITS = ['client', 'content', 'shared'];
/**
 * The two files every content change of any kind writes to: the provenance list and the Meshy lock. By themselves
 * they run everything (the `content/` rule: nothing says what kind of content the lines are for). In a change that
 * also touches a character (manifest, model or portrait) they count as part of that character and add the character
 * flows only. That cannot hide another kind of content: whatever else the same change touches is still planned by
 * its own rule, and any other content's built files (public/models, props, sounds…, the generated tables in
 * packages/shared) run everything by theirs.
 */
const CONTENT_LEDGERS = /^content\/(provenance|meshy\.lock)\.json$/;
/** Whether a path is a character's own file (CHARACTER_MANIFEST, CHARACTER_BUILT). */
export const isCharacterPath = (p) => CHARACTER_MANIFEST.test(p) || CHARACTER_BUILT.test(p);
/**
 * The painted characters (tools/content/character-art.mjs): their crops, the pictures made from them, the two tables
 * of those, the tool itself and the licences the paintings came with (assets-src/astra-…). The Characters page and
 * Home show them, so a new painting runs the flows that go through its portraits and the menu's baseline; the
 * provenance list, which such a change always writes to as well, counts as part of it (as with a character above).
 */
const CHARACTER_ART = /^content\/character-art(\.lock)?\.json$|^packages\/client\/(public\/art\/characters\/|src\/frontend\/design\/(home|character)Art\.generated\.ts$)|^tools\/content\/character-art\.mjs$|^assets-src\/astra-[^/]+\//;
/** The flows that go through the Characters page (`characters` stands one figure on it, for their legs alone), and the menu's baseline: its main page stands on a painting. */
const CHARACTER_ART_FLOWS = ['offline', 'mobile', 'mobilemenus', 'unlocks', 'firstperson', 'visual'];

const FULL = Symbol('full');
const NONE = Symbol('none');
const UNIT_ALL = 'all';

/**
 * Rules, first match wins: [pattern, flows (or FULL / NONE), unit packages ('all' or a list)].
 * Anything no rule matches is FULL.
 */
const RULES = [
  // Docs and notes: nothing to run.
  ...DOC_PATTERNS.map((re) => [re, NONE, []]),
  [/^\.gitignore$|^\.editorconfig$/, NONE, []],
  // The Lightsail box's scripts: no flow or unit test runs them (the check job lints them; infra/test/ by hand).
  [/^(infra|deploy)\//, NONE, []],

  // Unit tests alone: their package's tests, no browser.
  [/^packages\/client\/test\//, NONE, ['client']],
  [/^packages\/server\/test\//, NONE, ['server']],
  [/^packages\/shared\/test\//, NONE, ['shared']],
  // CI's own tests and the perf tool (the perf job reads PERF changes itself).
  [/^tools\/ci\/test\//, NONE, ['tools']],
  [/^tools\/content\/test\/character-art\.test\.mjs$/, NONE, ['content']],
  [/^tools\/content\/test\/impact-marks\.test\.mjs$/, NONE, ['content']],
  // The landing tools (trains, their merges, the lock): run by hand, nothing builds or plays with them.
  [/^tools\/ci\/(train|docMerge|e2eMerge|landingLock)\.mjs$/, NONE, ['tools']],
  [/^tools\/perf\//, NONE, []],
  // The read-only asset inventory (docs/map-briefs/urban/ASSET_AUDIT.md): it reads the registries and writes a document.
  [/^tools\/content\/asset-inventory\.mjs$/, NONE, []],
  [/^tools\/content\/sonniss-audio\.mjs$/, ['offline'], ['content']],
  // Screenshot baselines.
  [/^e2e\/baselines\//, ['visual'], []],
  [/^e2e\/timings\.json$/, NONE, []],
  [/^e2e\/smokeHides\.mjs$/, ['highshading'], []],

  // Shared simulation, infrastructure, the runner and CI: everything.
  [/^packages\/shared\//, FULL, UNIT_ALL],
  [/^(package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml|tsconfig\.base\.json|vitest\.config\.ts)$/, FULL, UNIT_ALL],
  [/^\.github\//, FULL, UNIT_ALL],
  [/^e2e\//, FULL, ['tools']],
  // The Weapon Manager's change set and its repo tool (unit-tested; the flow checks a copied set with it).
  [/^tools\/content\/(apply-weapon-edits|weapon-edits-format|json-keep-format)\.(mjs|d\.mts)$/, ['weaponmanager'], ['content', 'client']],
  // The Character Manager's change set and its repo tool (unit-tested; the flow checks a copied set with it).
  [/^tools\/content\/(apply-character-edits|character-edits-format|portrait-framing)\.(mjs|d\.mts)$/, ['charactermanager'], ['content', 'client']],
  // The paintings of the characters, their tool too (`pnpm content:check`, always run, holds the pictures to their lock).
  [CHARACTER_ART, CHARACTER_ART_FLOWS, ['client', 'content']],
  [/^tools\/(ci|content)\//, FULL, UNIT_ALL],
  // The story campaign's data (docs/CAMPAIGN.md): the Story screen and its flow; the shared test checks its references.
  [/^content\/campaign\.json$/, ['story', 'offline'], ['client', 'shared']],
  // Content manifests (content/*.json, tools/content builds from them; `pnpm content:check`, which the check job
  // always runs, holds them to the built files). What the runtime reads is the build output (public/models,
  // packages/shared/src/content/*.generated.ts: those run everything), so a manifest alone runs the flows that
  // look at that kind of content, and the unit tests that read it. Any other content/ path: everything.
  // (A character change also runs `offline`: its Character Select lists every character by section.)
  [/^content\/(characters\/|characters\.lock\.json$)/, [...CHARACTER_FLOWS, 'offline', 'firstperson', 'visual'], ['client', 'content', 'shared']],
  [/^content\/(clip-sets\/|clip-sets\.lock\.json$)/, [...CHARACTER_FLOWS, 'visual'], ['client', 'content', 'shared']],
  [/^content\/gear(\.lock)?\.json$/, [...CHARACTER_FLOWS, 'firstperson', 'visual'], ['shared']],
  // Props: one file per content pack (content/props/<pack>.json); the palette test reads them too.
  [/^content\/(props\/|props(\.lock)?\.json$)/, ['editor', 'scenery', 'setpieces', 'visual'], ['client', 'shared']],
  // Guns: the arsenal, the grips on them (characters), mounted guns and what carries them (vehicles).
  [/^content\/guns(\.lock)?\.json$/, ['arsenal', ...CHARACTER_FLOWS, ...VEHICLE_FLOWS], ['shared']],
  // The sight fit's corrections and exclusions (tools/content/sight-fit.mjs): where each gun sits aimed.
  [/^content\/sight-fit\.json$/, ['arsenal', 'offline', 'weaponsets'], ['client', 'content']],
  // Optics by gun (tools/content/optics.mjs): the housings on the guns and their reticles (characters3 aims with them; steady: the flicker check).
  [/^content\/optics\.json$/, ['arsenal', 'offline', 'weaponsets', 'characters3', ...FLASHING_FLOWS], ['client', 'content']],
  // Effects: the flows that play them, and the flicker check (Reduce flashing: no new effect may flash).
  [/^content\/vfx(\.lock)?\.json$/, ['physicsfx', 'beams', 'tracers', 'tracers2', 'tracers3', 'arsenal', ...FLASHING_FLOWS], ['client']],
  // The marks rounds and blasts leave by surface (tools/content/impact-marks.mjs): the pictures, the table, who takes which.
  [/^content\/impact-marks(\.lock)?\.json$|^packages\/client\/public\/marks\/|^tools\/content\/impact-marks\.mjs$/, ['physicsfx', 'ownholes', 'warmvariants', 'warmvariants2', ...FLASHING_FLOWS], ['client', 'content']],
  [/^content\/skies(\.lock)?\.json$/, [...MAP_FLOWS, 'scenery', 'setpieces', 'canyon', 'visual'], ['shared']],
  [/^content\/city(\.lock)?\.json$/, [...MAP_FLOWS, 'vault', 'outpost', 'sandgate', 'citadel', 'canyon', 'scenery', 'setpieces'], ['client', 'shared']],
  [/^content\/sounds\.json$/, ['offline'], ['client']],
  // The procedural environment's species (tools/content/environment.mjs builds them): the lab, WebGPU, the baseline.
  [/^content\/environment(\/|\.json$|\.lock\.json$)/, ['environment', 'webgpu', 'visual'], ['client', 'content', 'shared']],
  // The owner's music and announcer (tools/content/owner-audio.mjs encodes them): the offline flow loads the lines
  // and plays the menu's music.
  [/^content\/owner-audio(\.lock)?\.json$/, ['offline'], ['client', 'content']],
  // The Sonniss recordings (tools/content/sonniss-audio.mjs cuts and encodes them; their licence note): the offline flow loads every sound.
  [/^content\/(sonniss\.lock\.json|licenses\/sonniss-gdc\.txt)$/, ['offline'], ['client', 'content']],
  [/^(content|assets-src)\//, FULL, UNIT_ALL],
  // A character's built files: its models (body, first-person arms) and its portrait.
  [CHARACTER_BUILT, CHARACTER_BUILT_FLOWS, CHARACTER_UNITS],
  [/^packages\/client\/public\/(music|voice)\//, ['offline'], ['client']],
  // The Armory's pictures of its weapons.
  [/^packages\/client\/public\/weapon-pictures\//, ['armory', 'armorypage', 'unlocks'], ['client']],
  // The maps' pictures, taken again by one command a map (tools/content/capture-map-shots.mjs; `pnpm content:check`, always
  // run, wants every one): the cards and the setup panel's (offline, setupscreens), a win's card, Story's behind its missions.
  [/^packages\/client\/public\/maps\/(cards|shots|story)\//, ['offline', 'story', 'setupscreens', 'unlocks'], ['client', 'content']],
  [/^packages\/client\/(public|index\.html|vite\.config\.ts|package\.json|tsconfig\.json)/, FULL, ['client']],
  [/^packages\/client\/src\/(main|engine|assetUrl|renamedStorage|style)\./, FULL, ['client']],
  [/^packages\/client\/src\/game\/(session|hud|localTransport|matchHost|simWorker|input|keyBindings|prediction|interpolation|snapshotMerge|characterAnimator|freshWorld|atmosphere|framePacer|cameraPose|transport)\.ts$/, FULL, ['client']],
  [/^packages\/client\/src\/(content|materials)\//, FULL, ['client']],

  // The match renderer: every flow that plays a match (all but the MapMaker UI, the host page and the WebGPU
  // menu check, which never load it: main.ts imports the session on demand).
  // (Controller vibration: the option's row in `offline`, a further player's own controller in `splitscreen10`.)
  [/^packages\/client\/src\/game\/rumble\.ts$/, ['offline', 'splitscreen10'], ['client']],
  // (A second player's own rounds, drawn as they fire and settled by the same rule: `splitscreen10`; ownShot.ts is the
  // one rule for every player on the screen.)
  [/^packages\/client\/src\/game\/(ownRounds|ownShot)\.ts$/, ['ownholes', 'physicsfx', 'tracers', 'splitscreen10'], ['client']],
  // (The motions of a swing, punch, kick, throw and plant on the body of whoever did it.)
  [/^packages\/client\/src\/game\/eventClip\.ts$/, ['splitscreen10'], ['client']],
  [/^packages\/client\/src\/game\/view\.ts$/, FLOWS.filter((f) => ![...EDITOR_UX_FLOWS, 'hostpage', 'webgpu'].includes(f)), ['client']],

  // The rest of the client, by area.
  // Phones and tablets (on-screen controls, touch detection) and the weapon wheel.
  // (Fireteams' order wheel is the weapon wheel's ring, and has an Orders button on a phone.)
  [/^packages\/client\/src\/(touchDevice|game\/(touchControls|touchLayout|weaponWheel|wheelCategories|weaponRequest))\.ts$/, [...MOBILE_FLOWS, 'iphone', 'offline', 'fireteams'], ['client']],
  // Phones, round 3 (docs/MOBILE_AUDIT.md): no zoom, the Add to Home Screen line, the tab's live match and its rejoin.
  [/^packages\/client\/src\/(phone|liveMatch)\.ts$/, ['iphone', ...MOBILE_FLOWS, 'online'], ['client']],
  // The device's memory cap and the model loads' retries (QUEUE Bugs "St. Jasper's on an iPad").
  [/^packages\/client\/src\/(game\/deviceBudget|content\/retryLoad)\.ts$/, ['ipad', 'highshading', ...MOBILE_FLOWS, 'iphone', 'offline'], ['client']],
  // Phones' lamps (the tile mask, Room lights, the indoor fill on Low) and the kill feed's lines (docs/MOBILE_AUDIT.md).
  // Glowing surfaces' lamps (glowLights.ts, glowLightPlan.ts; docs/LOOK.md "Light from glowing surfaces"): in the map's light container beside its lamps.
  [/^packages\/client\/src\/game\/(glowLights|glowLightPlan)\.ts$/, [...MOBILE_FLOWS, 'offline', 'editorenv', ...FLASHING_FLOWS], ['client']],
  [/^packages\/client\/src\/game\/(clusteredLights|roomLights|indoorFill|feedLimit)\.ts$/, [...MOBILE_FLOWS, 'offline', ...FLASHING_FLOWS, 'setpieces', 'splitlamps'], ['client']],
  // (Every flow that opens Map settings: the coverage map's flow checks its Test map box there.)
  [/^packages\/client\/src\/editor\//, ['editor', ...EDITOR_UX_FLOWS, 'mapmakerRecovery', 'scenery', 'canyon', 'traffic', 'weaponsets', 'coverage', 'visual'], ['client']],
  [/^packages\/client\/src\/tools\/characterViewer/, [...CHARACTER_FLOWS], ['client']],
  [/^packages\/client\/src\/tools\/(characterManager(Data)?|characterPortraitTab)\.ts$/, ['charactermanager'], ['client']],
  // Your own body and arms in first person, and where hands are drawn on guns (the grip checks).
  [/^packages\/client\/src\/game\/(firstPersonBody|firstPersonArms|handProbe)\.ts$/, [...CHARACTER_FLOWS, 'offline', 'arsenal', 'firstperson', 'visual'], ['client']],
  // The procedural environment (renderer behind ?env=1, materials, the lab).
  [/^packages\/client\/src\/(environment\/|tools\/envLab\.ts$)/, ['environment', 'webgpu', 'scenery', 'visual'], ['client']],
  // The grip page and its audit (the grip checks drive it).
  [/^packages\/client\/src\/tools\/(gripSheet|gripAudit|gripInside)\.ts$/, [...CHARACTER_FLOWS], ['client']],
  // The weapon tuning page and the owner's Weapon Manager on it (?mode=weapons).
  [/^packages\/client\/src\/tools\/weapon(Tuning|TuningData|Compare|Manager|ManagerData)\.ts$/, ['weaponmanager'], ['client']],
  [/^packages\/client\/src\/tools\//, NONE, ['client']],
  // New players: the tutorial, first-time tips and their HUD (Quick Play is frontend/).
  [/^packages\/client\/src\/game\/(tutorial|tips|coachHud)\.ts$|^packages\/client\/src\/game\/coach\.css$/, ['newplayer', 'offline', ...MOBILE_FLOWS], ['client']],
  // The first match's key card (P4, 2026-12-10).
  [/^packages\/client\/src\/game\/keyCard\.(ts|css)$/, ['newplayer'], ['client']],
  [/^packages\/client\/src\/(inputMode\.ts$|frontend\/padNav\.ts$)/, ['padsetup', 'offline', ...MOBILE_FLOWS, 'newplayer', 'visual', ...CHARACTER_FLOWS], ['client']],
  [/^packages\/client\/src\/campaign\//, ['story', 'offline'], ['client']],
  // The portrait renderer and the owner's framings (the Character Manager's Portrait tab draws with it; Character Select shows it).
  [/^packages\/client\/src\/frontend\/(portraits|portraitFraming\.generated)\.ts$/, ['charactermanager', ...CHARACTER_FLOWS, 'offline', 'visual'], ['client']],
  // The Armory and its Gunsmith, whose picks the pause menu draws too (characters3, sceneretention, splitscreen), with the locks (unlocks) and the range's picker of weapons.
  [/^packages\/client\/src\/frontend\/(armoryData|gunsmithData|gunsmithPanel|weaponModels|weaponPictures|weaponPictureIndex|design\/(armoryPage|weaponCard|weaponStage))\.(ts|css)$/, ['armory', 'armorypage', 'unlocks', 'testrange', 'practicerange', ...CHARACTER_FLOWS, 'offline', 'sceneretention', 'splitscreen', 'iphone'], ['client']],
  // What the browser kept about maps whose place another took, renamed as the page loads (favourites, recent, setups, Play again).
  [/^packages\/client\/src\/frontend\/keptMaps\.ts$/, ['offline', 'teamsetup', 'padsetup', 'newplayer', 'oneplay', 'visual'], ['client']],
  [/^packages\/client\/src\/frontend\//, ['story', 'padsetup', 'newplayer', 'fireteams', 'offline', ...MOBILE_FLOWS, 'teams', 'teamsetup', 'weaponsets', 'breakthrough', 'roulette', 'lobby', 'community', 'hostgame', 'hostcontrols', 'hostfriend', 'party', 'dedicatedhost', 'firstperson', ...CHARACTER_FLOWS, 'editor', 'webgpu', 'visual', 'testrange', 'practicerange', 'armory', 'armorypage', 'captions', 'firstlaunch', 'horde', 'oneplay', 'setupscreens'], ['client']],
  [/^packages\/client\/src\/hostPage\.ts$/, ['hostpage'], ['client']],
  // Crash and error reports (docs/CRASH_REPORTS.md): the panel, and the owner's list on Profile.
  [/^packages\/client\/src\/(crashReport|crashPanel|crashReportsUi)\.ts$/, ['crashreport'], ['client']],
  // Route boundaries (docs/LOADING.md, "When a screen doesn't load"): Reload/Retry and Back, and only the latest screen change.
  [/^packages\/client\/src\/routeGuard\.ts$/, ['crashreport', 'editor', 'offline'], ['client']],
  // Sound captions (Options → Accessibility): the setting and the captions in a match.
  [/^packages\/client\/src\/game\/(soundCaptions|captionPrefs|prefSync)\.ts$/, ['captions', 'offline', 'splitscreen8'], ['client']],
  // Chat (MULTIPLAYER_PROTOCOL.md section 29): the chat box, mute and quick chat, online and in Host game.
  [/^packages\/client\/src\/game\/(chatBox|chatMute)\.ts$/, ['chat', 'chathost'], ['client']],
  [/^packages\/client\/src\/game\/deathRecap\.(ts|css)$/, ['pingrecap', 'sceneretention'], ['client']],
  [/^packages\/client\/src\/game\/lazyChunks\.ts$/, ['sceneretention', 'pingrecap', 'practicerange', 'armory'], ['client']],
  [/^packages\/client\/src\/game\/matchPreload\.ts$/, ['oneplay'], ['client']],
  [/^packages\/client\/src\/(seatPad\.ts$|couchSeats\.ts$|frontend\/couchScreen\.ts$|game\/(seatPlayer|seat|couch|twoLayout|viewsProbe|viewSeats)\.ts$)/, ['splitscreen', 'splitscreen2', 'splitscreen3', 'splitscreen4', 'splitscreen5', 'splitscreen6', 'spliteyes', 'splitdrive', 'splitscreen7', 'splitscreen8', 'splitlamps', 'splitpose', 'splitposereverse', 'splitposeshadow', 'splitscreen9', 'splitscreen10', 'splitscreen11', 'splitfour', 'couchmid', 'couchheld', 'couchheldmore', 'couchhuds', 'couchhudsmore', 'splitscreen12', ...SPLIT_FLASHING_FLOWS, 'padsetup', 'offline', ...MOBILE_FLOWS], ['client']],
  // (A second player sits down in a running match, or leaves it.)
  [/^packages\/client\/src\/game\/(couchJoin|heldPicture)\.ts$/, ['couchmid', 'couchheld', 'couchheldmore', 'flashingSplit6'], ['client']],
  // (The strip where the views meet, and three players' shared quarter.)
  [/^packages\/client\/src\/game\/(fourStrip|sharedMap|streakLabel)\.ts$/, ['couchhuds', 'couchhudsmore', 'splitscreen2', 'splitscreen4', 'splitscreen11', 'splitfour', 'couchmid', 'splitscreen12'], ['client']],
  [/^packages\/client\/src\/firstLaunch\.ts$/, ['firstlaunch'], ['client']],
  [/^packages\/client\/src\/game\/rangePicker\.(ts|css)$/, ['armory', 'testrange', 'practicerange'], ['client']],
  // (`splitscreen8`: a shared screen's ears, audio/ears.ts: a sound is heard by the nearest local player.)
  [/^packages\/client\/src\/audio\//, ['offline', 'captions', 'splitscreen8', 'splitbeds', 'splitbedsapart'], ['client']],
  // Layered explosions: which recordings each layer plays (tools/content/explosion-layers.mjs measures and sorts them).
  [/^content\/explosion-layers\.json$/, ['offline'], ['client']],
  [/^tools\/content\/explosion-layers\.mjs$/, [], ['content']],
  [/^packages\/client\/src\/game\/(hostPanel|hostSetup|pauseMenu)\.(ts|css)$/, ['offline', 'splitscreen', 'splitscreen2', 'splitscreen3', 'splitscreen4', 'weaponsets', 'hostgame', 'hostcontrols', 'hostfriend', 'party', 'lobby', 'dedicatedhost'], ['client']],
  // (rejoinPolicy.ts: what a page does when its link ends: back in, on to the host's next map, or the menu and why.)
  [/^packages\/client\/src\/game\/(peerLink|hostGoneAsk|hostSilence|relay|hub|lan|netTransport|joinCode|party|mapVoteHud|rejoinPolicy)\.ts$/, ['online', 'iphone', 'hostgame', 'hostcontrols', 'hostfriend', 'party', 'lobby', 'community', 'handoff', 'dedicatedhost'], ['client']],
  // Community maps (docs/COMMUNITY_MAPS.md): your map library (MapMaker's Open…, Match setup's Your maps), the hub's
  // picks and reports, the host's end-of-match report.
  [/^packages\/client\/src\/localMaps\.ts$/, ['community', 'editor', 'lobby', 'mapmakerRecovery'], ['client']],
  // MapMaker's note of the map being made (a reload comes back to it; its editing session is editor/editorSession.ts).
  [/^packages\/client\/src\/editorResume\.ts$/, ['editor', 'mapmakerRecovery'], ['client']],
  [/^packages\/client\/src\/(communityMaps|game\/communityPlays)\.ts$/, ['community', 'lobby'], ['client']],
  [/^packages\/client\/src\/game\/hostLeft\.ts$/, ['hostgame', 'handoff'], ['client']],
  [/^packages\/client\/src\/game\/spectatorCam\.ts$/, ['offline', 'teams', 'hostgame'], ['client']],
  // (A seat in a turret or vehicle, for every player on the screen: the first player's in the vehicle flows, a second's at
  // the wheel in `splitscreen6` (stepped) and `splitdrive` (in real time) and on a mounted gun in `splitscreen7`. ownBody.ts also poses a local player's own
  // character: third person on foot in `arsenal` and `tracers`, a second player's in `splitscreen9`, and the
  // full-body first person in `firstperson`.)
  [/^packages\/client\/src\/game\/(mountVisuals|mountState|vehicleCamera|vehiclePrediction|riderPlacement|ownBody|rideSeat)\.ts$/, [...VEHICLE_FLOWS, 'traffic', 'splitscreen6', 'spliteyes', 'splitdrive', 'splitscreen7', 'splitscreen9', 'arsenal', 'tracers', 'firstperson'], ['client']],
  [/^packages\/client\/src\/roadMeshes\.ts$/, ['traffic'], ['client']],
  // Drawn paths (roads, trails), shared with MapMaker's path tool.
  [/^packages\/client\/src\/pathMeshes\.ts$/, ['traffic', 'editorux'], ['client']],
  // What both draw with: how a ribbon lies on the ground, and where a floor over a walk cuts it (the coverage map has five such walks).
  [/^packages\/client\/src\/(ribbonTriangles|underFloors)\.ts$/, ['traffic', 'coverage', 'editorux'], ['client']],
  [/^packages\/client\/src\/game\/fortsClient\.ts$/, ['forts'], ['client']],
  // Fireteams' squad HUD (the order line, its CTF role, the squadmates' cards).
  [/^packages\/client\/src\/game\/squadHud\.ts$/, ['fireteams', 'ctf'], ['client']],
  [/^packages\/client\/src\/game\/sayWheels\.ts$/, ['fireteams', 'pingrecap', 'chat', 'splitscreen3', 'splitscreen4'], ['client']],
  // The Use prompt, one rule for every player on the screen (the first player's: a zipline in `editor`, the ammo box in
  // `classes`, vehicles, touch's Use button in `iphone`; a second player's: `splitscreen5`).
  [/^packages\/client\/src\/game\/usePrompt\.ts$/, ['editor', 'classes', 'vehicles', 'iphone', 'splitscreen5'], ['client']],
  [/^packages\/client\/src\/game\/rouletteHud\.ts$/, ['roulette', ...FLASHING_FLOWS], ['client']],
  [/^packages\/client\/src\/game\/(flagVisuals|modeHud|markerLayout|claws)\.ts$/, ['ctf', 'forts', 'breakthrough', 'zombies', 'teams', 'teamsetup', 'classes', ...FLASHING_FLOWS], ['client']],
  [/^packages\/client\/src\/game\/(rankBook|rankGlow|ranksSetting|insigniaSvg|insigniaMesh)\.ts$/, ['teams', 'teamsetup', ...FLASHING_FLOWS], ['client']],
  // Colour vision (Options → Accessibility): safe team colours and the team symbols beside them.
  [/^packages\/client\/src\/game\/(colourVision|teamColours|teamSymbols|colourSim)\.ts$/, [...COLOURVISION_FLOWS, 'teams', 'teamsetup', 'offline'], ['client']],
  [/^packages\/client\/src\/game\/scoreBoard\.ts$/, [...COLOURVISION_FLOWS, 'teams', 'teamsetup', 'ctf', 'zombies', 'classes', 'hostcontrols', 'hostfriend', 'party', 'profiles'], ['client']],
  // Player profiles (docs/PLAYER_PROFILES_PLAN.md): cards, emblems, your career on Profile.
  [/^packages\/client\/src\/(careerStats|profile|game\/(playerCard|profileCard|emblemSvg|careerTally|progressScreen)|frontend\/lockBadge)\.ts$/, ['profiles', 'fireteams', 'progression', 'unlocks'], ['client']],
  [/^packages\/client\/src\/game\/(glassVisuals|waterVisuals|ragdoll|ragdollBudget|ragdollJoints|bloodVisuals|splatDecals|splatPlace|splatShapes|splatSurfaces|impactVisuals|bulletMarks|impactMarks\.generated|blockHoles|propHoles|reflections|skyEffects|sideCopies|wetGround)\.ts$/, ['physicsfx', 'setpieces', 'testrange', 'ownholes', ...FLASHING_FLOWS, 'warmvariants', 'warmvariants2', 'splitwater'], ['client']],
  // What was still loading as the graphics context went (the check is arsenal's; a plain start must stay as it was).
  [/^packages\/client\/src\/loadingAtLoss\.ts$/, ['arsenal', 'offline', 'coverage', 'canyon', 'warmvariants', 'sceneretention', 'webgpu', 'editorshell'], ['client']],
  // Walls that break, and the merged shadow casters they and the props stand in.
  [/^packages\/client\/src\/game\/(breakWallVisuals|shadowProxy)\.ts$/, ['physicsfx', 'blastview', 'ownholes', 'coverage', 'setpieces', 'scenery', 'canyon', 'highshading', 'splitposeshadow', 'splitscreen', 'visual'], ['client']],
  // Where the first-person gun sits aiming down its sights (the sight fit).
  [/^packages\/client\/src\/game\/sightPose\.ts$/, ['arsenal', 'offline', 'weaponsets', 'physicsfx', 'beams', 'tracers', 'tracers2', 'tracers3', 'visual'], ['client']],
  // The optics on the guns: their housings and glass, the reticles (steady: the flicker check).
  [/^packages\/client\/src\/(game\/optics|game\/opticHousing|opticPrefs)\.ts$/, ['arsenal', 'offline', 'weaponsets', 'characters3', 'physicsfx', 'beams', 'tracers', 'tracers2', 'tracers3', 'visual', ...FLASHING_FLOWS], ['client']],
  [/^packages\/client\/src\/game\/(arsenalVisuals|spentShots|fireFx|patchFire|fireSpread|flashLights|flashLightPlan|muzzleVisuals|muzzleAnchor|muzzlePoint|crosshair|throwArc|coverState|foamWall|foamPucks|rewindMine|empFx|swarmFx|swarmHeld)\.ts$/, ['arsenal', 'physicsfx', 'beams', 'tracers', 'tracers2', 'tracers3', ...FLASHING_FLOWS, 'warmvariants', 'warmvariants2'], ['client']],
  // Reduce flashing (the setting, steady lightning, the hurt vignette): its check, and where else they show.
  // Weather (map format v34): MapMaker's preview and TEST (editorenv), its moments in the flicker check.
  [/^packages\/client\/src\/(weatherVisuals|game\/weatherAudio)\.ts$/, ['editorenv', ...FLASHING_FLOWS], ['client']],
  // The day cycle (game/dayCycleView.ts): MapMaker's Day cycle and its checks in play (editorenv), and the flicker check's dusk.
  [/^packages\/client\/src\/game\/nightSightCue\.ts$/, ['editorenv', 'flashing5'], ['client']],
  // The noticed cue (docs/BOTS.md "Noticing"): its moment in the flicker check (flashing6's `noticed`).
  [/^packages\/client\/src\/game\/noticedCue\.ts$/, ['flashing6'], ['client']],
  [/^packages\/client\/src\/game\/dayCycleView\.ts$/, ['editorenv', 'hostcontrols', ...FLASHING_FLOWS], ['client']],
  // Eye adaptation and the grade per sky (game/eyeAdaptation.ts, skyGradeView.ts): the flicker check's `eyeout`, the
  // pictures the grade tints (visual), MapMaker's sky.
  [/^packages\/client\/src\/(game\/eyeAdaptation|skyGradeView)\.ts$/, ['editorenv', 'visual', ...FLASHING_FLOWS], ['client']],
  // Hold to use (the ring) and the low-health warning: its check in `arsenal` (holdUseChecks), and its moment in the flicker check.
  [/^packages\/client\/src\/game\/lowHealth\.ts$/, ['arsenal', ...FLASHING_FLOWS], ['client']],
  // Your air under water: its row on the HUD, the dark edge at the end of it, the muffled sound (docs/AUDIO.md, "Under water").
  [/^packages\/client\/src\/game\/dive\.ts$/, ['air', ...FLASHING_FLOWS], ['client']],
  // What smoke does to High's corner shading (SMOKE-SEE-THROUGH): the check is highshading's.
  [/^packages\/client\/src\/game\/shadingVeil\.ts$/, ['highshading', 'blastview', 'arsenal', ...FLASHING_FLOWS], ['client']],
  // A blast seen from inside (its pieces' near fade, the haze): blastview, and the flicker check's `inside`.
  [/^packages\/client\/src\/game\/(godotVfx|blastHaze|blastMarks|chemBurst|farChunks)\.ts$/, ['blastview', 'physicsfx', 'beams', 'arsenal', ...FLASHING_FLOWS], ['client']],
  // Heat haze over fires, blasts and exhausts (game/heatHaze.ts, one screen pass while heat is in view): blasts in a room
  // (blastview), fires (physicsfx), driven vehicles (vehicles), WebGPU's page, and the flicker check's fires and blasts.
  // Moving clouds and their shadows on every lit material (game/cloudLayer.ts, cloudShadows.ts): the scenery flow's ground
  // without uniform buffers (a Mac's Chrome), the flicker check's clouds moment.
  [/^packages\/client\/src\/game\/(cloudLayer|cloudShadows)\.ts$/, ['scenery', 'offline', 'visual', ...FLASHING_FLOWS], ['client']],
  [/^packages\/client\/src\/game\/(heatHaze|quietPass)\.ts$/, ['blastview', 'physicsfx', 'vehicles', 'webgpu', ...FLASHING_FLOWS], ['client']],
  [/^packages\/client\/src\/game\/(reduceFlashing|steadyArcs|hurtVignette)\.ts$/, ['offline', 'physicsfx', 'beams', 'tracers', 'tracers2', 'tracers3', 'arsenal', 'visual', ...FLASHING_FLOWS], ['client']],
  // Pickups' floor glows (Binbun's Loot VFX): the flicker check records them; the flows that walk over pickups.
  // Power-ups' looks (the HUD line, the glow and shimmer on bodies, MapMaker's palette icons): the flicker check's
  // `powerups` moment, the coverage map's pickups, MapMaker's palette.
  // See-through bodies and all they hold: Classes' cloak and the Phantom power-up (whose moments the flicker check records).
  [/^packages\/client\/src\/game\/seeThrough\.ts$/, ['offline', 'coverage', 'classes', ...FLASHING_FLOWS], ['client']],
  [/^packages\/client\/src\/game\/(powerupGlow|powerupLook|powerupAura)\.ts$/, ['offline', 'coverage', 'editor', ...FLASHING_FLOWS], ['client']],
  [/^packages\/client\/src\/game\/lootGlow\.ts$/, ['offline', 'physicsfx', 'visual', ...FLASHING_FLOWS], ['client']],
  // Portals' swirls and jump pads' lifts (Binbun's Portal and Magic Area VFX): the flicker check records them; the
  // flows that walk through portals and over pads (the coverage map has both), and the pictures.
  // Status auras (Binbun's Stylized Status FX on burning, poisoned, slowed and chilled characters).
  [/^packages\/client\/src\/game\/statusFx\.ts$/, ['arsenal', 'physicsfx', 'beams', 'tracers', 'tracers2', 'tracers3', ...FLASHING_FLOWS], ['client']],
  [/^packages\/client\/src\/game\/(fixtureFx|areaFx)\.ts$/, ['offline', 'coverage', 'visual', ...FLASHING_FLOWS], ['client']],
  // The match recording (Pause → Settings → Record performance): no flow records; a match loads it.
  [/^packages\/client\/src\/game\/(perfRecorder|gpuTimes|passCompare|compareRun)\.ts$/, ['offline'], ['client']],
  // Placed props drawn in batches and merged squares, their levels of detail and the fades between them (the flicker
  // check's day scene walks up to a row of shop shelves and away: flashing5's `shelves` and `shelffade`).
  [/^packages\/client\/src\/game\/(propBatches|propFade|propLod|propMerge|kitOne)\.ts$/, [...MAP_FLOWS, 'scenery', 'setpieces', 'coverage', 'visual', ...FLASHING_FLOWS], ['client']],
  [/^packages\/client\/src\/game\/(scenarioVisuals|scenarioState|pickupVisuals|propVisuals|canopyVisuals|cityVisuals|creatureAnimator|gait|torsoSurface|minimap|planGround|perfProbe)\.ts$/, [...MAP_FLOWS, 'vault', 'outpost', 'sandgate', 'citadel', 'canyon', 'scenery', 'setpieces', 'zombies', ...CHARACTER_FLOWS, ...FLASHING_FLOWS, 'warmvariants', 'warmvariants2'], ['client']],
  // A loose barrel giving way to who pushes it, for each player on the screen.
  [/^packages\/client\/src\/game\/barrelGive\.ts$/, ['offline', 'coverage', 'outpost', 'physicsfx', 'splitscreen6'], ['client']],
  // (The match's sounds: as the row above, and a second player's own sounds on a shared screen in `splitscreen8`.)
  [/^packages\/client\/src\/game\/sessionAudio\.ts$/, [...MAP_FLOWS, 'vault', 'outpost', 'sandgate', 'citadel', 'canyon', 'scenery', 'setpieces', 'zombies', ...CHARACTER_FLOWS, ...FLASHING_FLOWS, 'splitscreen8'], ['client']],
  // The borders past the map's edge: as the row below, and MapMaker's choice per side in `editorenv` (it draws the coast
  // and the sea; `canyon` a fence and cliffs). The coast side is one map's alone, toured with it (MAPS_OF_CODE).
  [/^packages\/client\/src\/(borderVisuals|borderCoast)\.ts$/, [...MAP_FLOWS, 'vault', 'outpost', 'sandgate', 'citadel', 'canyon', 'scenery', 'setpieces', 'editorenv', 'visual', ...FLASHING_FLOWS], ['client']],
  [/^packages\/client\/src\/(backdrop|bakedShade|bakedShadeWorker|foliage|groundGrass|lightSquares|levelDrawing|looks|mapMeshes|playlists|surfaceLook)\.ts$/, [...MAP_FLOWS, 'vault', 'outpost', 'sandgate', 'citadel', 'canyon', 'scenery', 'setpieces', 'visual', ...FLASHING_FLOWS], ['client']],
  // What a match's shaders hold on to is let go as it ends (effectScrub.ts): the flows that count ended matches in memory
  // (sceneretention, setupscreens, editortools), and those that play or draw on in the same page after one: MapMaker after
  // a Test, the ranges, the next map of a hosted game.
  [/^packages\/client\/src\/effectScrub\.ts$/, ['sceneretention', 'setupscreens', 'editortools', 'editor', 'editorfree', 'practicerange', 'testrange', 'armory', 'hostcontrols', 'hostfriend', 'party'], ['client']],

  // The server (dedicated server, hub, lobby).
  [/^packages\/server\/src\/tools\//, NONE, ['server']],
  [/^packages\/server\/src\/reports\.ts$/, ['crashreport'], ['server']],
  [/^packages\/server\//, ['online', 'hostgame', 'hostcontrols', 'hostfriend', 'party', 'lobby', 'community', 'handoff', 'dedicatedhost', 'hostpage'], ['server', 'host']],
  // The Host Service (dedicated host); its packaging tool runs in CI's host-release job.
  [/^packages\/host\/tools\//, NONE, []],
  [/^packages\/host\//, ['dedicatedhost', 'hostpage'], ['host']],
];

/** What MapMaker's edit and Test times hang on: the editor, the map's boxes and drawing, Test's start, and the tool itself. */
const MAPMAKER_PERF_PATHS = /^packages\/client\/src\/(editor\/|levelDrawing\.ts|mapMeshes\.ts|backdrop\.ts|foliage\.ts|main\.ts)|^packages\/shared\/src\/(editor|map)\/|^tools\/perf\/(mapmaker-times|runnerSpeed)\.mjs$/;

/**
 * What a set of changed paths (repo-relative) needs.
 * Returns { full, flows (sorted, every flow when full), bots (the bot scorecard's quick check), maps (E2E_MAPS: the maps the 'maps' flow tours, [] for its
 * whole part), unit ('all' or a sorted list of packages), docsOnly, perf, reasons }.
 * `mapIds`: the map files there are (ids, without .json), to find a changed map's tour part.
 * `tour`: a full run (nightly, v* tags, Run workflow) that takes the browser map tour; otherwise the tour's parts are
 * left out: the flows a rule maps to the tour get the coverage map's flow instead, and a change to a few maps tours
 * just those maps (`maps`, at most MAX_NAMED_MAPS; more run the parts that hold them).
 * `runFlows`: the flows a change to e2e/run.mjs touches (tools/ci/runFlows.mjs compares the file before and after;
 * tools/ci/select.mjs passes it). Without it, as before, a change to the runner runs everything.
 */
export function selectForPaths(paths, mapIds = [], { tour = false, runFlows = null } = {}) {
  const changedMaps = [];
  const flows = new Set();
  const unit = new Set();
  let full = false;
  let unitAll = false;
  let perf = false;
  let mapmaker = false;
  let bots = false;
  const reasons = [];
  /** Tour a map of its own (once): its file changed, or drawing code only it shows. */
  const tourMap = (id) => {
    if (!COVERED_MAPS.has(id) && !changedMaps.includes(id)) changedMaps.push(id);
  };
  // The provenance list and the Meshy lock ride with a character change (CONTENT_LEDGERS).
  const characterChange = paths.some((raw) => isCharacterPath(raw.replace(/^\.\//, '')));
  const artChange = paths.some((raw) => CHARACTER_ART.test(raw.replace(/^\.\//, '')));
  for (const raw of paths) {
    const p = raw.replace(/^\.\//, '');
    if (!p) continue;
    if (BOT_PATHS.some((re) => re.test(p)) || BOT_CHECK_MAPS.has(/^maps\/([^/]+)\.json$/.exec(p)?.[1] ?? '')) bots = true;
    // MapMaker's edit and Test times on St. Jasper's (`pnpm perf:mapmaker`: 100 ms an edit, Test ready in 5 s).
    if (MAPMAKER_PERF_PATHS.test(p)) mapmaker = true;
    // Render-side changes get the draw-call budget check.
    if (/^packages\/client\/src\/(game\/(view|ragdoll|ragdollBudget|ragdollJoints|characterAnimator|propVisuals|propBatches|propFade|propLod|propMerge|kitOne|scenarioVisuals|cityVisuals|canopyVisuals)\.ts|levelDrawing\.ts|mapMeshes\.ts|foliage\.ts|backdrop\.ts|content\/|materials\/)|^packages\/shared\/src\/(content|map)\/|^tools\/perf\/|^content\//.test(p)) perf = true;
    const map = /^maps\/([^/]+)\.json$/.exec(p);
    if (map) {
      const id = map[1];
      if (id === 'phase0_arena') {
        full = true;
        reasons.push(`${p}: the default map of most flows`);
      } else {
        tourMap(id);
        for (const f of MAP_USERS[id] ?? []) flows.add(f);
      }
      unitAll = true;
      continue;
    }
    // Built-in map rotations (data): the host controls that offer them, and the tests that check them.
    if (/^maps\/rotations\/[^/]+\.json$/.test(p)) {
      flows.add('hostcontrols');
      flows.add('dedicatedhost');
      for (const u of ['shared', 'server', 'host']) unit.add(u);
      continue;
    }
    // Built-in bot sets (data): the Bots window (match setup, pause menu), the dedicated host, and their tests.
    if (/^maps\/botsets\/[^/]+\.json$/.test(p)) {
      for (const f of ['offline', 'teams', 'hostcontrols', 'dedicatedhost']) flows.add(f);
      for (const u of ['shared', 'server', 'host']) unit.add(u);
      continue;
    }
    if (/^maps\//.test(p)) {
      full = true;
      unitAll = true;
      reasons.push(`${p}: not a map file the tour knows`);
      continue;
    }
    // The runner: the flows whose own code changed (and the tests of CI's tools), when the caller could tell.
    if (p === RUN_FILE && Array.isArray(runFlows)) {
      for (const f of runFlows) flows.add(f);
      unit.add('tools');
      continue;
    }
    if (characterChange && CONTENT_LEDGERS.test(p)) {
      for (const f of CHARACTER_BUILT_FLOWS) flows.add(f);
      for (const u of CHARACTER_UNITS) unit.add(u);
      continue;
    }
    // (A painting's own files bring its flows.)
    if (artChange && CONTENT_LEDGERS.test(p)) continue;
    for (const [re, ids] of MAPS_OF_CODE) if (re.test(p)) ids.forEach(tourMap);
    const rule = RULES.find(([re]) => re.test(p));
    if (!rule) {
      full = true;
      unitAll = true;
      reasons.push(`${p}: no rule (safe default: everything)`);
      continue;
    }
    const [, what, units] = rule;
    if (what === FULL) {
      full = true;
      reasons.push(`${p}: shared code or infrastructure`);
    } else if (what !== NONE) for (const f of what) flows.add(f);
    if (units === UNIT_ALL) unitAll = true;
    else for (const u of units) unit.add(u);
  }
  const docsOnly = !full && flows.size === 0 && unit.size === 0 && !unitAll && !perf && !mapmaker && !changedMaps.length;
  if (full) for (const f of FLOWS) flows.add(f);
  let maps = [];
  if (!tour) {
    // No browser tour: what asked for it (a rule, or the full suite) gets the coverage map's flow instead.
    if (MAP_FLOWS.filter((f) => flows.delete(f)).length) flows.add('coverage');
    if (changedMaps.length && changedMaps.length <= MAX_NAMED_MAPS) {
      flows.add('maps');
      maps = [...changedMaps].sort();
    } else for (const id of changedMaps) flows.add(MAP_FLOWS[Math.max(0, mapPartOf(id, mapIds.length ? mapIds : changedMaps))]);
  } else if (!full) for (const id of changedMaps) flows.add(MAP_FLOWS[Math.max(0, mapPartOf(id, mapIds.length ? mapIds : changedMaps))]);
  return {
    full,
    flows: FLOWS.filter((f) => flows.has(f)),
    maps,
    unit: unitAll || full ? UNIT_ALL : [...unit].sort(),
    docsOnly,
    perf: perf || full,
    // MapMaker's times (pnpm perf:mapmaker): a change to the editor, the map's boxes or how they are drawn.
    mapmaker: mapmaker || full,
    // The bot scorecard's quick check: a change to the bots, navigation, the simulation or its modes (or everything).
    bots: bots || full,
    reasons,
  };
}

/** vitest path filters for a selection's unit packages ('all' → none: every test). */
export function unitTestPaths(unit) {
  if (unit === UNIT_ALL) return [];
  return unit.map((u) => (u === 'tools' ? 'tools/ci/test' : u === 'content' ? 'tools/content/test' : `packages/${u}/test`));
}

/**
 * Unit-test jobs, side by side: the suite (~6 min on one runner) in vitest shards, and the headless check of every map
 * (packages/shared/test/allMaps*.test.ts, ~6 min of CPU) in jobs of its own. [{ name, args }]: vitest's arguments.
 */
export function unitJobs(unit) {
  if (unit !== 'all' && !unit.length) return [];
  const paths = unit === 'all' ? [] : unitTestPaths(unit);
  const maps = unit === 'all' || unit.includes('shared');
  const n = unit === 'all' ? 3 : unit.length > 1 || maps ? 2 : 1;
  const rest = Array.from({ length: n }, (_, i) => ({ name: `${i + 1}/${n}`, args: [...paths, `--shard=${i + 1}/${n}`, ...(maps ? ['--exclude=**/allMaps*.test.ts'] : [])].join(' ') }));
  const mapJobs = maps ? [1, 2].map((i) => ({ name: `maps ${i}/2`, args: `packages/shared/test/allMaps --shard=${i}/2` })) : [];
  return [...rest, ...mapJobs];
}
