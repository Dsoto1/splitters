// Change-based selection (e2e/flowMap.mjs) and shard balancing (e2e/shards.mjs).
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHARACTER_FLOWS, COLOURVISION_FLOWS, COVERAGE_MAP, COVERED_MAPS, FLASHING_FLOWS, FLOWS, MAPS_OF_CODE, MAP_FLOWS, MAP_PARTS, MAX_NAMED_MAPS, mapPartOf, selectForPaths, unitJobs, unitTestPaths, VEHICLE_FLOWS } from '../../../e2e/flowMap.mjs';
import { assignShards, durationOf, loadTimings, planShards, shardCount, withNamedMaps, MAX_SHARDS, PER_MAP_S, TARGET_SHARD_S, UNKNOWN_FLOW_S } from '../../../e2e/shards.mjs';
import { mergeTimings } from '../timings.mjs';

const mapIds = readdirSync(new URL('../../../maps/', import.meta.url)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
const sel = (...paths) => selectForPaths(paths, mapIds);
const tourSel = (...paths) => selectForPaths(paths, mapIds, { tour: true });
/** Everything but the browser map tour (check branches and main pushes). */
const NO_TOUR = FLOWS.filter((f) => !MAP_FLOWS.includes(f));

describe('change-based selection', () => {
  it('docs alone run nothing', () => {
    const s = sel('docs/PERF_96.md', 'README.md', 'CHANGELOG.md', 'CLAUDE.md');
    expect(s).toMatchObject({ full: false, flows: [], unit: [], docsOnly: true, perf: false, mapmaker: false });
  });

  it('the box\'s deploy scripts run no flows', () => {
    expect(sel('infra/tiletrigger-update.sh', 'infra/toshiro-trigger-multiplayer.yaml', 'deploy/aws-lightsail-setup.sh')).toMatchObject({ full: false, flows: [], unit: [] });
  });

  it('walls that break, the merged shadow casters and what was loading as the graphics went run the flows that show them, not all', () => {
    for (const f of ['game/breakWallVisuals', 'game/shadowProxy']) {
      const s = sel(`packages/client/src/${f}.ts`);
      expect(s).toMatchObject({ full: false, unit: ['client'] });
      expect(s.flows).toEqual(expect.arrayContaining(['physicsfx', 'blastview', 'coverage']));
    }
    const s = sel('packages/client/src/loadingAtLoss.ts');
    expect(s).toMatchObject({ full: false, unit: ['client'] });
    expect(s.flows).toContain('arsenal');
  });

  it('anything unmapped runs everything', () => {
    const s = sel('docs/UI.md', 'somewhere/new/file.txt');
    expect(s.full).toBe(true);
    expect(s.flows).toEqual(NO_TOUR);
    expect(s.flows).toContain('coverage');
    expect(s.unit).toBe('all');
    expect(s.reasons.join()).toMatch(/no rule/);
    // Nightly, v* tags and Run workflow: the tour too.
    expect(tourSel('somewhere/new/file.txt').flows).toEqual(FLOWS);
  });

  it.each([
    'packages/shared/src/sim/match.ts',
    'packages/shared/src/bots/brain.ts',
    '.github/workflows/ci.yml',
    'e2e/run.mjs',
    'e2e/flowMap.mjs',
    'package.json',
    'pnpm-lock.yaml',
    'packages/client/src/main.ts',
    'packages/client/src/game/session.ts',
    'packages/client/src/game/matchHost.ts',
    'content/models.json',
    'content/packs.json',
    'content/intake/queue.json',
    'assets-src/x.png',
    'tools/content/build.mjs',
    'maps/phase0_arena.json',
  ])('shared code or infrastructure (%s) runs everything', (p) => {
    const s = sel(p);
    expect(s.full).toBe(true);
    expect(s.flows).toEqual(NO_TOUR);
    expect(s.maps).toEqual([]);
    expect(s.unit).toBe('all');
    expect(s.perf).toBe(true);
  });

  it('the bots, navigation, the sim and its modes, the scorecard itself and the maps its check plays get the bot scorecard check; nothing else does', () => {
    for (const p of ['packages/shared/src/bots/brain.ts', 'packages/shared/src/nav/audit.ts', 'packages/shared/src/sim/match.ts', 'packages/shared/src/sim/modes/ctfBots.ts', 'packages/server/src/tools/bot-report.ts', 'packages/server/src/tools/bot-limits.json', 'package.json', 'maps/diamond_park.json', 'maps/shingle_point.json']) expect(sel(p).bots, p).toBe(true);
    for (const p of ['docs/BOTS.md', 'packages/client/src/game/view.ts', 'packages/client/src/editor/palette.ts', 'packages/server/src/tools/bench.ts', 'content/props.json', 'maps/canyon.json']) expect(sel(p).bots, p).toBe(false);
  });

  it('the match renderer runs every flow that plays a match, and the client unit tests', () => {
    const s = sel('packages/client/src/game/view.ts');
    expect(s.full).toBe(false);
    expect(s.flows).toEqual(NO_TOUR.filter((f) => !['editorux', 'editorpanels', 'editorpieces', 'editortools', 'editorground', 'editorenv', 'editorbuild', 'editorstructure', 'editorfree', 'editorlevels', 'editorposts', 'editorarea', 'editorshell', 'editoradapt', 'editorwalls', 'editorfights', 'editordress', 'hostpage', 'webgpu'].includes(f)));
    expect(s.unit).toEqual(['client']);
    expect(s.perf).toBe(true);
  });

  it.each([
    ['content/characters/soldier.json', ['offline', 'firstperson', ...CHARACTER_FLOWS, 'visual'], ['client', 'content', 'shared']],
    ['content/characters.lock.json', ['offline', 'firstperson', ...CHARACTER_FLOWS, 'visual'], ['client', 'content', 'shared']],
    ['content/clip-sets/rifle.json', [...CHARACTER_FLOWS, 'visual'], ['client', 'content', 'shared']],
    ['content/props.json', ['editor', 'scenery', 'setpieces', 'visual'], ['client', 'shared']],
    ['content/props/kenney-survival-kit.json', ['editor', 'scenery', 'setpieces', 'visual'], ['client', 'shared']],
    ['content/props.lock.json', ['editor', 'scenery', 'setpieces', 'visual'], ['client', 'shared']],
    ['content/guns.json', ['arsenal', ...VEHICLE_FLOWS, ...CHARACTER_FLOWS], ['shared']],
    ['content/vfx.json', ['physicsfx', 'beams', 'tracers', 'tracers2', 'tracers3', 'arsenal', 'flashing', 'flashing2', 'flashing3', 'flashing4', 'flashing5', 'flashing6', 'flashing7', 'flashing8', 'flashing9', 'flashing10', 'flashing11', 'flashing12', 'flashing13', 'flashing14', 'flashingSplit', 'flashingSplit2', 'flashingSplit3', 'flashingSplit4', 'flashingSplit5', 'flashingSplit6', 'flashingSplit7'], ['client']],
    ['content/gear.json', ['firstperson', ...CHARACTER_FLOWS, 'visual'], ['shared']],
    ['content/sounds.json', ['offline'], ['client']],
  ])('a content manifest (%s) runs the flows that look at it', (p, flows, unit) => {
    const s = sel(p);
    expect(s).toMatchObject({ full: false, flows, unit, perf: true, docsOnly: false });
  });

  describe('a character change runs the character flows and offline, not everything', () => {
    const manifest = 'content/characters/meshy_octobuddy.json';
    const built = ['packages/client/public/characters/meshy_octobuddy.glb', 'packages/client/public/characters/meshy_octobuddy_fparms.glb', 'packages/client/public/portraits/core.octobuddy.webp'];
    const ledgers = ['content/provenance.json', 'content/meshy.lock.json'];
    it('a model or a portrait alone: the character flows and offline', () => {
      for (const p of built) expect(sel(p), p).toMatchObject({ full: false, flows: ['offline', ...CHARACTER_FLOWS], unit: ['client', 'content', 'shared'] });
    });
    it('manifest, models, portrait, provenance and the Meshy lock together: no full suite', () => {
      const s = selectForPaths([manifest, ...built, ...ledgers], mapIds);
      expect(s).toMatchObject({ full: false, flows: ['offline', 'firstperson', ...CHARACTER_FLOWS, 'visual'], unit: ['client', 'content', 'shared'], reasons: [] });
      // Without the manifest (a rebuilt model): the proposal's flows exactly.
      expect(selectForPaths([...built, ...ledgers], mapIds)).toMatchObject({ full: false, flows: ['offline', ...CHARACTER_FLOWS] });
    });
    it('provenance or the Meshy lock without a character file still run everything', () => {
      for (const p of ledgers) expect(sel(p), p).toMatchObject({ full: true, unit: 'all' });
      expect(selectForPaths(ledgers, mapIds).full).toBe(true);
      // Next to a narrowly mapped change that is no character: still everything.
      expect(selectForPaths(['content/props/kenney-survival-kit.json', 'content/provenance.json'], mapIds).full).toBe(true);
      expect(selectForPaths(['content/sounds.json', 'content/provenance.json'], mapIds).full).toBe(true);
    });
    it('a character change that also touches shared code or another kind of built content still runs everything', () => {
      for (const other of ['packages/shared/src/content/characters.generated.ts', 'packages/shared/src/sim/match.ts', 'packages/client/public/models/vehicles/sky_cruiser.glb', 'packages/client/public/sounds/shot.ogg', 'content/vehicles/gunship.json']) {
        const s = selectForPaths([manifest, ...built, ...ledgers, other], mapIds);
        expect(s.full, other).toBe(true);
        expect(s.unit, other).toBe('all');
      }
    });
    it('with another narrowly mapped change, both sets of flows run', () => {
      const s = selectForPaths([manifest, ...ledgers, 'content/guns.json'], mapIds);
      expect(s.full).toBe(false);
      expect(s.flows).toEqual(expect.arrayContaining(['arsenal', 'vehicles', 'offline', ...CHARACTER_FLOWS]));
    });
    it('a painting of the characters runs the flows that go through their portraits and the menu\'s baseline, with the provenance list it comes with', () => {
      const flows = ['offline', 'mobile', 'mobilemenus', 'unlocks', 'firstperson', 'visual'];
      const art = ['content/character-art.json', 'content/character-art.lock.json', 'packages/client/public/art/characters/core.flamingo.webp', 'packages/client/public/art/characters/core.flamingo.tile.webp', 'packages/client/src/frontend/design/homeArt.generated.ts', 'packages/client/src/frontend/design/characterArt.generated.ts', 'tools/content/character-art.mjs', 'assets-src/astra-paintings/License.txt'];
      for (const p of art) expect(sel(p), p).toMatchObject({ full: false, flows: FLOWS.filter((f) => flows.includes(f)), unit: ['client', 'content'] });
      const whole = selectForPaths([...art, 'content/provenance.json', 'docs/ASSET_SOURCES.md'], mapIds);
      expect(whole).toMatchObject({ full: false, flows: FLOWS.filter((f) => flows.includes(f)), unit: ['client', 'content'], reasons: [] });
      // The list hides nothing else that changed, and other pictures there aren't theirs.
      expect(selectForPaths([...art, 'content/provenance.json', 'packages/client/public/props/crate.glb'], mapIds).full).toBe(true);
      expect(sel('packages/client/public/art/title.webp').full).toBe(true);
      expect(sel('assets-src/lamps/lamp.blend').full).toBe(true);
      expect(sel('tools/content/build.mjs').full).toBe(true);
      // Their own test alone: no flow.
      expect(sel('tools/content/test/character-art.test.mjs')).toMatchObject({ full: false, flows: [], unit: ['content'] });
    });
    it('a map\'s pictures run the flows that show them; with its map, the flows that open it too', () => {
      const flows = ['offline', 'story', 'setupscreens', 'unlocks'];
      const pictures = ['cards/step_temple.webp', 'shots/step_temple.jpg', 'story/step_temple.webp'].map((f) => `packages/client/public/maps/${f}`);
      for (const p of pictures) expect(sel(p), p).toMatchObject({ full: false, flows: FLOWS.filter((f) => flows.includes(f)), unit: ['client', 'content'] });
      const whole = selectForPaths([...pictures, 'maps/step_temple.json'], mapIds);
      expect(whole.full).toBe(false);
      expect(whole.flows).toEqual(expect.arrayContaining([...sel('maps/step_temple.json').flows, ...flows]));
    });
    it('other files under the client\'s public folder keep running everything', () => {
      for (const p of ['packages/client/public/models/guns/rifle.glb', 'packages/client/public/props/crate.glb', 'packages/client/public/auth-config.js']) expect(sel(p).full, p).toBe(true);
    });
  });

  it('skies and city run the coverage map and the map flows (the tour itself nightly), not the online ones', () => {
    for (const p of ['content/skies.json', 'content/city.json']) {
      const s = sel(p);
      expect(s.full).toBe(false);
      expect(s.flows).toEqual(expect.arrayContaining(['coverage', 'scenery', 'setpieces', 'canyon']));
      expect(s.flows.some((f) => MAP_FLOWS.includes(f))).toBe(false);
      expect(s.flows).not.toContain('online');
      expect(tourSel(p).flows).toEqual(expect.arrayContaining(MAP_FLOWS));
      expect(tourSel(p).flows).not.toContain('coverage');
    }
    expect(unitTestPaths(['content'])).toEqual(['tools/content/test']);
  });

  it('effects run the flicker check (Reduce flashing) with the flows that show them', () => {
    for (const p of ['packages/client/src/game/arsenalVisuals.ts', 'packages/client/src/game/impactVisuals.ts', 'packages/client/src/game/scenarioVisuals.ts', 'packages/client/src/borderVisuals.ts', 'packages/client/src/game/flagVisuals.ts', 'content/vfx.json']) {
      const s = sel(p);
      expect(s.full, p).toBe(false);
      expect(s.flows, p).toContain('flashing');
    }
    const own = sel('packages/client/src/game/reduceFlashing.ts', 'packages/client/src/game/steadyArcs.ts', 'packages/client/src/game/hurtVignette.ts');
    expect(own).toMatchObject({ full: false, flows: ['offline', 'physicsfx', 'beams', 'tracers', 'tracers2', 'tracers3', 'arsenal', 'visual', 'flashing', 'flashing2', 'flashing3', 'flashing4', 'flashing5', 'flashing6', 'flashing7', 'flashing8', 'flashing9', 'flashing10', 'flashing11', 'flashing12', 'flashing13', 'flashing14', 'flashingSplit', 'flashingSplit2', 'flashingSplit3', 'flashingSplit4', 'flashingSplit5', 'flashingSplit6', 'flashingSplit7'], unit: ['client'] });
  });

  it('what roads and walks are drawn with runs the flows that show them, not everything', () => {
    for (const p of ['packages/client/src/ribbonTriangles.ts', 'packages/client/src/underFloors.ts']) {
      expect(sel(p), p).toMatchObject({ full: false, unit: ['client'] });
      expect([...sel(p).flows].sort(), p).toEqual(['coverage', 'editorux', 'traffic']);
    }
  });

  it('MapMaker code runs the editor flows and client unit tests only', () => {
    const s = sel('packages/client/src/editor/palette.ts');
    expect(s.full).toBe(false);
    expect(s.flows).toEqual(expect.arrayContaining(['editor', 'editorux', 'editorpanels', 'editorpieces', 'editortools', 'editorground', 'editorenv', 'editorbuild', 'scenery', 'coverage', 'visual']));
    expect(s.flows).not.toContain('online');
    expect(s.flows.some((f) => MAP_FLOWS.includes(f))).toBe(false);
    expect(s.unit).toEqual(['client']);
    expect(unitTestPaths(s.unit)).toEqual(['packages/client/test']);
  });

  it('server code runs the online flows and server unit tests', () => {
    const s = sel('packages/server/src/lobby.ts');
    expect(s.flows).toEqual(['online', 'hostgame', 'hostcontrols', 'hostfriend', 'party', 'lobby', 'community', 'handoff', 'dedicatedhost', 'hostpage']);
    expect(s.unit).toEqual(['host', 'server']);
  });

  it('unit tests alone run their package, no browser', () => {
    expect(sel('packages/client/test/palette.test.ts')).toMatchObject({ full: false, flows: [], unit: ['client'] });
    expect(sel('packages/shared/test/botai.test.ts')).toMatchObject({ full: false, flows: [], unit: ['shared'] });
    expect(sel('tools/ci/test/select.test.mjs')).toMatchObject({ flows: [], unit: ['tools'] });
    expect(sel('tools/ci/train.mjs')).toMatchObject({ flows: [], unit: ['tools'] });
    expect(sel('tools/ci/e2eMerge.mjs')).toMatchObject({ flows: [], unit: ['tools'] });
    expect(unitTestPaths(['shared', 'tools'])).toEqual(['packages/shared/test', 'tools/ci/test']);
  });

  it('a map tours just that map (E2E_MAPS) and runs the flows that open it', () => {
    const s = sel('maps/apex_ring.json');
    expect(s.full).toBe(false);
    expect(s.flows).toEqual(['traffic', 'maps']);
    expect(s.maps).toEqual(['apex_ring']);
    expect(s.unit).toBe('all');
    // (Story's flow plays its first mission and reads its first sector on the menu: a map that loses its place there shows in that flow only.)
    for (const id of ['jungle_steps', 'vinefall_sanctum', 'step_temple']) expect(sel(`maps/${id}.json`)).toMatchObject({ full: false, flows: ['maps', 'story'], maps: [id] });
    const own = sel('maps/m3_vault.json');
    expect(own.flows).toEqual(['vault']);
    expect(own.maps).toEqual([]);
    expect(sel(`maps/${COVERAGE_MAP}.json`)).toMatchObject({ flows: ['coverage'], maps: [] });
    // A few maps: just those; more than MAX_NAMED_MAPS: the tour parts that hold them.
    const tour = mapIds.filter((id) => !COVERED_MAPS.has(id)).sort();
    const few = sel(...tour.slice(0, MAX_NAMED_MAPS).map((id) => `maps/${id}.json`));
    expect(few.flows.filter((f) => MAP_FLOWS.includes(f))).toEqual(['maps']);
    expect(few.maps).toEqual(tour.slice(0, MAX_NAMED_MAPS));
    const many = sel(...tour.slice(0, MAX_NAMED_MAPS + 1).map((id) => `maps/${id}.json`));
    expect(many.maps).toEqual([]);
    expect(many.flows.filter((f) => MAP_FLOWS.includes(f))).toEqual(MAP_FLOWS.slice(0, MAX_NAMED_MAPS + 1));
    // With shared code too: everything but the tour, and the changed map toured.
    const both = sel('maps/apex_ring.json', 'packages/shared/src/sim/match.ts');
    expect(both.flows).toEqual(FLOWS.filter((f) => NO_TOUR.includes(f) || f === 'maps'));
    expect(both.maps).toEqual(['apex_ring']);
    // Nightly: the map's tour part, no names.
    expect(tourSel('maps/apex_ring.json')).toMatchObject({ flows: ['traffic', MAP_FLOWS[mapPartOf('apex_ring', mapIds)]], maps: [] });
  });

  it('the default map of most flows runs everything, still without the tour', () => {
    expect(sel('maps/phase0_arena.json')).toMatchObject({ full: true, flows: NO_TOUR, maps: [] });
  });

  it('built-in bot sets run the Bots window flows and the tests that check them', () => {
    expect(sel('maps/botsets/zombie_horde.json')).toMatchObject({ full: false, flows: ['offline', 'teams', 'hostcontrols', 'dedicatedhost'], unit: ['host', 'server', 'shared'] });
  });


  it('baselines run the screenshot flow; render code gets the perf check', () => {
    expect(sel('e2e/baselines/menu.png')).toMatchObject({ full: false, flows: ['visual'] });
    expect(sel('packages/client/src/foliage.ts').perf).toBe(true);
    expect(sel('packages/client/src/editor/palette.ts').perf).toBe(false);
  });

  it('the editor, the map\'s boxes and their drawing get MapMaker\'s times check (pnpm perf:mapmaker); docs and the game alone do not', () => {
    for (const p of ['packages/client/src/editor/editorView.ts', 'packages/shared/src/editor/building.ts', 'packages/shared/src/map/geometry.ts', 'packages/client/src/mapMeshes.ts', 'tools/perf/mapmaker-times.mjs', 'tools/perf/runnerSpeed.mjs']) expect(sel(p).mapmaker, p).toBe(true);
    for (const p of ['docs/MAPMAKER_BUILD_TOOL.md', 'packages/client/src/game/view.ts', 'packages/client/src/game/perfRecorder.ts']) expect(sel(p).mapmaker, p).toBe(false);
    expect(sel('package.json').mapmaker).toBe(true);
    expect(sel('packages/client/src/editor/palette.ts')).toMatchObject({ perf: false, mapmaker: true, docsOnly: false });
  });

  describe('three small files that ran everything until they had a rule (FLOWMAP-GAPS)', () => {
    it('what a page does when its link ends (rejoinPolicy.ts) runs the join flows, as the links themselves do', () => {
      const s = sel('packages/client/src/game/rejoinPolicy.ts');
      expect(s).toMatchObject({ full: false, unit: ['client'], maps: [] });
      expect(s.flows).toEqual(sel('packages/client/src/game/peerLink.ts').flows);
      expect(s.flows).toEqual(expect.arrayContaining(['online', 'iphone', 'hostgame', 'hostcontrols', 'party', 'handoff', 'dedicatedhost']));
    });

    it('the borders run the flows that show a map\'s surroundings and MapMaker\'s choice of them; the coast tours the map that has one', () => {
      const s = sel('packages/client/src/borderCoast.ts');
      expect(s).toMatchObject({ full: false, unit: ['client'], maps: ['iron_coast'] });
      expect(s.flows).toEqual(expect.arrayContaining(['editorenv', 'canyon', 'scenery', 'coverage', 'visual', 'maps', ...FLASHING_FLOWS]));
      const borders = sel('packages/client/src/borderVisuals.ts');
      expect(borders).toMatchObject({ full: false, maps: [] });
      expect(s.flows.filter((f) => f !== 'maps')).toEqual(borders.flows);
      // Their neighbours show the same but for MapMaker's choice.
      expect(borders.flows.filter((f) => f !== 'editorenv')).toEqual(sel('packages/client/src/backdrop.ts').flows);
      // Once, however many ways the map is named; nightly it is in its tour part anyway.
      expect(sel('packages/client/src/borderCoast.ts', 'maps/iron_coast.json').maps).toEqual(['iron_coast']);
      expect(tourSel('packages/client/src/borderCoast.ts')).toMatchObject({ maps: [], flows: expect.arrayContaining(MAP_FLOWS) });
    });

    it('the maps toured for a piece of drawing code are the ones that show it', () => {
      const coasts = mapIds.filter((id) => Object.values(JSON.parse(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8')).backdrop?.borderSides ?? {}).includes('coast'));
      const coast = MAPS_OF_CODE.find(([re]) => re.test('packages/client/src/borderCoast.ts'));
      expect(coast?.[1]).toEqual(coasts);
      for (const [, ids] of MAPS_OF_CODE) for (const id of ids) expect(COVERED_MAPS.has(id), id).toBe(false);
    });

    it('letting go of an ended match (effectScrub.ts) runs the flows that count ended matches, and those that play on after one', () => {
      const s = sel('packages/client/src/effectScrub.ts');
      expect(s).toMatchObject({ full: false, unit: ['client'], maps: [] });
      expect(s.flows).toEqual(expect.arrayContaining(['sceneretention', 'setupscreens', 'editortools', 'editor', 'practicerange', 'hostcontrols', 'hostfriend', 'party']));
      expect(s.flows.length).toBe(11);
    });
  });

  it('combines rules: the union of flows, units widened to all by a full change', () => {
    const s = sel('packages/server/src/lobby.ts', 'packages/client/src/tools/characterViewer.ts');
    expect(s.flows).toEqual([...CHARACTER_FLOWS, 'online', 'hostgame', 'hostcontrols', 'hostfriend', 'party', 'lobby', 'community', 'handoff', 'dedicatedhost', 'hostpage']);
    expect(s.unit).toEqual(['client', 'host', 'server']);
    expect(sel('packages/server/src/lobby.ts', 'packages/shared/src/protocol.ts').unit).toBe('all');
  });

  it("the flicker check plays every moment once: moving moments between flows (CI03) can't drop or repeat one", () => {
    // Every scene's full list of moments, pinned: a moment added to the flicker check is added here too (docs/LOOK.md,
    // "The flicker check"). Each is in exactly one flow of FLASHING_PARTS for its scene.
    const ALL = {
      night: ['alarm', 'arc', 'areas', 'barrels', 'binbunfx', 'blast', 'blood', 'bolts', 'chemburst', 'cookoff', 'emp', 'farblast', 'fence', 'fight', 'fireball', 'firefall', 'fixtures', 'foam', 'glint', 'goostream', 'jackpot', 'loot', 'lumen', 'mountseen', 'muzzle', 'nailseen', 'oilfire', 'pair', 'pairtp', 'portal09', 'rain', 'rankup', 'shotlight', 'snow', 'status', 'stormown', 'stormvolt', 'swarm'],
      day: ['clouds', 'cloudsun', 'dusk', 'eyeout', 'frozen', 'hitkick', 'inside', 'lootlight', 'lowhealth', 'powerups', 'rewind', 'scope', 'shelffade', 'shelves', 'tunnel'],
      dayNoUbo: ['clouds', 'cloudsun', 'inverter', 'noticed', 'repulsion'],
      dayHigh: ['water'],
      fall: ['waterfall'],
      splitNight: ['arc', 'blast', 'empsplit', 'fight', 'mountsplit', 'muzzle', 'nailsplit', 'rewindsplit', 'swarm'],
      splitDay: ['lowhealth', 'turns'],
      quadNight: ['blast', 'muzzle'],
      couch: ['couchjoin', 'couchjoin2', 'couchleave'],
      cover: ['loadfade', 'pausefade'],
      marks: ['hitmarks', 'hitsplit'],
    };
    const runner = readFileSync(new URL('../../../e2e/run.mjs', import.meta.url), 'utf8');
    const at = runner.indexOf('const FLASHING_PARTS = {');
    expect(at).toBeGreaterThan(0);
    const parts = new Function(`return ${runner.slice(at + 'const FLASHING_PARTS = '.length, runner.indexOf('\n};', at) + 2)}`)();
    expect(Object.keys(parts).sort()).toEqual([...FLASHING_FLOWS].sort());
    const played = {};
    for (const p of Object.values(parts)) for (const [scene, names] of Object.entries(p)) (played[scene] ??= []).push(...names);
    for (const scene of Object.keys(played)) expect(scene in ALL, scene).toBe(true);
    for (const [scene, names] of Object.entries(ALL)) expect([...(played[scene] ?? [])].sort(), scene).toEqual(names);
  });

  it('colour vision checks every setting once: its flows (CI03) split the settings without dropping or repeating one', () => {
    const runner = readFileSync(new URL('../../../e2e/run.mjs', import.meta.url), 'utf8');
    const at = runner.indexOf('const COLOURVISION_PARTS = {');
    expect(at).toBeGreaterThan(0);
    const parts = new Function(`return ${runner.slice(at + 'const COLOURVISION_PARTS = '.length, runner.indexOf('\n};', at) + 2)}`)();
    expect(Object.keys(parts)).toEqual(COLOURVISION_FLOWS);
    // The settings Options → Accessibility offers (packages/client/src/game/colourVision.ts), each in exactly one flow.
    expect(Object.values(parts).flat().sort()).toEqual(['default', 'redgreen', 'tritan']);
    // The menu's own check (Default at first, the choice saves) goes with the first flow.
    expect(parts.colourvision).toContain('default');
    expect(runner).toMatch(/COLOURVISION_FLOWS\.map\(\(name\) => \[name, colourvisionFlow\(name\)\]\)/);
  });

  it('every flow named by a rule exists, and run.mjs lists exactly FLOWS', () => {
    const src = readFileSync(new URL('../../../e2e/flowMap.mjs', import.meta.url), 'utf8');
    const named = [...src.matchAll(/'([a-z0-9]+)'/g)].map((m) => m[1]);
    const runner = readFileSync(new URL('../../../e2e/run.mjs', import.meta.url), 'utf8');
    for (const f of FLOWS.filter((f) => !MAP_FLOWS.includes(f) && !CHARACTER_FLOWS.includes(f) && !FLASHING_FLOWS.includes(f) && !COLOURVISION_FLOWS.includes(f))) expect(runner).toMatch(new RegExp(`\\b${f}: \\w+Flow\\b`));
    // (The flicker check's flows: one entry each in FLASHING_PARTS, their moments by scene.)
    expect(runner).toMatch(/FLASHING_FLOWS\.map\(\(name\) => \[name, flashingFlow\(name\)\]\)/);
    for (const f of FLASHING_FLOWS) expect(runner).toMatch(new RegExp(`\\n  ${f}: \\{ (night|day|dayNoUbo|dayHigh|fall|splitNight|splitDay|quadNight|couch|cover): \\[`));
    expect(runner).toMatch(/CHARACTER_FLOWS\.map\(\(name, part\) => \[name, \(b\) => charactersFlow\(b, part\)\]\)/);
    expect(new Set(FLOWS).size).toBe(FLOWS.length);
    expect(named.filter((n) => FLOWS.includes(n)).length).toBeGreaterThan(20);
  });
});

describe('map tour parts', () => {
  it('splits the tour into MAP_PARTS parts of near-equal size, covering every map once', () => {
    const tour = mapIds.filter((id) => !COVERED_MAPS.has(id));
    const sizes = Array(MAP_PARTS).fill(0);
    for (const id of tour) sizes[mapPartOf(id, mapIds)]++;
    expect(sizes.reduce((a, b) => a + b, 0)).toBe(tour.length);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
    expect(mapPartOf('canyon', mapIds)).toBe(-1);
  });
});

describe('shards', () => {
  const timings = loadTimings();

  it('has a measured time for every flow', () => {
    for (const f of FLOWS) expect(timings.flows[f], f).toBeGreaterThan(0);
  });

  it('assigns every flow to exactly one shard, balanced within the longest flow', () => {
    const shards = assignShards(FLOWS, timings, MAX_SHARDS, FLOWS);
    expect(shards).toHaveLength(MAX_SHARDS);
    expect(shards.flatMap((s) => s.flows).sort()).toEqual([...FLOWS].sort());
    const secs = shards.map((s) => s.seconds);
    const longest = Math.max(...FLOWS.map((f) => durationOf(timings, f)));
    expect(Math.max(...secs) - Math.min(...secs)).toBeLessThanOrEqual(longest);
    // Within a shard, the runner's own order.
    for (const s of shards) expect(s.flows).toEqual(FLOWS.filter((f) => s.flows.includes(f)));
  });

  it('is stable and uses fewer shards for a few short flows', () => {
    expect(assignShards(FLOWS, timings, 8, FLOWS)).toEqual(assignShards([...FLOWS].reverse(), timings, 8, FLOWS));
    expect(shardCount(['vault'], timings)).toBe(1);
    expect(planShards(['vault'], timings)).toHaveLength(1);
    expect(durationOf({ flows: {} }, 'new')).toBe(UNKNOWN_FLOW_S);
  });

  it('greedy LPT: the longest flows go to separate shards', () => {
    const t = { startup: 0, flows: { a: 10, b: 9, c: 2, d: 2, e: 2, f: 2 } };
    const shards = assignShards(['a', 'b', 'c', 'd', 'e', 'f'], t, 2);
    expect(shards.map((s) => s.seconds).sort()).toEqual([13, 14]);
    expect(shards.find((s) => s.flows.includes('a')).flows).not.toContain('b');
  });

  it('plans the fewest shards that finish within the target, or within the longest flow', () => {
    const t = { startup: 0, flows: { a: 200, b: 200, c: 100, d: 100, e: 50, f: 50 } };
    // 700 s of work at 300 s a shard: 3 shards (200+100, 200+100, 50+50) fit.
    const three = planShards(['a', 'b', 'c', 'd', 'e', 'f'], t, { target: 300 });
    expect(three).toHaveLength(3);
    expect(Math.max(...three.map((s) => s.seconds))).toBeLessThanOrEqual(300);
    // A flow longer than the target: no more shards than needed to finish with it.
    const long = { startup: 0, flows: { big: 500, x: 100, y: 100, z: 100 } };
    const plan = planShards(['big', 'x', 'y', 'z'], long, { target: 300 });
    expect(plan.find((s) => s.flows.includes('big')).flows).toEqual(['big']);
    expect(Math.max(...plan.map((s) => s.seconds))).toBe(500);
    expect(plan).toHaveLength(2);
    // Never more than max, never more than there are flows.
    expect(planShards(['a', 'b'], t, { target: 1 })).toHaveLength(2);
    expect(planShards(Object.keys(t.flows), t, { target: 1, max: 4 })).toHaveLength(4);
    expect(planShards([], t)).toEqual([]);
  });

  it('packs the full check-branch run into at most 16 shards of about 5 minutes, the tour into 16 too', () => {
    const shards = planShards(NO_TOUR, timings, { order: FLOWS });
    expect(shards.length).toBeLessThanOrEqual(MAX_SHARDS);
    expect(shards.flatMap((s) => s.flows).sort()).toEqual([...NO_TOUR].sort());
    const longest = Math.max(...NO_TOUR.map((f) => durationOf(timings, f))) + timings.startup;
    // When the whole run is more than 16 shards of the goal (physicsfx's true time, 2026-11-20), no packing beats the
    // mean shard: that is the floor then.
    const mean = (NO_TOUR.reduce((t, f) => t + durationOf(timings, f), 0) + MAX_SHARDS * timings.startup) / MAX_SHARDS;
    // Longest-first packing lands within a few per cent of the goal when all 16 runners are near it (the seed timings
    // are: editorux split in four, 2026-11-09, moved the packing 6 s over with the same total).
    expect(Math.max(...shards.map((s) => s.seconds))).toBeLessThanOrEqual(Math.max(TARGET_SHARD_S, longest, mean) * 1.05);
    const nightly = planShards(FLOWS, timings, { order: FLOWS });
    expect(nightly).toHaveLength(MAX_SHARDS);
    expect(nightly.flatMap((s) => s.flows).sort()).toEqual([...FLOWS].sort());
  });

  it('times a tour of named maps by perMap', () => {
    expect(withNamedMaps(timings, []).flows.maps).toBe(timings.flows.maps);
    expect(withNamedMaps({ flows: {} }, ['a', 'b']).flows.maps).toBe(PER_MAP_S * 2 + 20);
    expect(withNamedMaps({ perMap: 40, flows: {} }, ['a']).flows.maps).toBe(60);
  });

  it('has no flow over about 6 minutes on a check branch (long ones are split)', () => {
    for (const f of NO_TOUR) expect(durationOf(timings, f), f).toBeLessThanOrEqual(400);
  });
});

describe('unit-test jobs', () => {
  it('splits everything into vitest shards and two jobs for the headless map check', () => {
    const all = unitJobs('all');
    expect(all.map((j) => j.name)).toEqual(['1/3', '2/3', '3/3', 'maps 1/2', 'maps 2/2']);
    expect(all[0].args).toBe('--shard=1/3 --exclude=**/allMaps*.test.ts');
    expect(all[3].args).toBe('packages/shared/test/allMaps --shard=1/2');
  });

  it('runs one job for one package, and none for none', () => {
    expect(unitJobs(['client'])).toEqual([{ name: '1/1', args: 'packages/client/test --shard=1/1' }]);
    expect(unitJobs(['shared']).map((j) => j.name)).toEqual(['1/2', '2/2', 'maps 1/2', 'maps 2/2']);
    expect(unitJobs([])).toEqual([]);
  });
});

describe('timing refresh', () => {
  it('moves each measured flow halfway to its measurement, and keeps the rest', () => {
    const { table, lines } = mergeTimings({ startup: 40, perMap: 60, flows: { a: 100, b: 50 } }, [{ flows: { a: 200, c: 30 } }, { flows: {}, perMap: 40 }], '2026-11-04');
    expect(table.flows).toEqual({ a: 150, b: 50, c: 30 });
    expect(table.perMap).toBe(50);
    expect(table.startup).toBe(40);
    expect(table.source).toMatch(/2026-11-04/);
    expect(lines).toHaveLength(3);
  });

  it('ignores junk', () => {
    const { table, lines } = mergeTimings({ flows: { a: 100 } }, [{ flows: { a: -1, b: 'x' } }, {}]);
    expect(table.flows).toEqual({ a: 100 });
    expect(lines).toEqual([]);
  });
});
