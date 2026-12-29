// A new version for an official map's place (map/slot.ts): the copy that goes out under the official map's ID, and the
// check of what would break or change there. The maps here are made in the test: none of the checks lean on what an
// official map looks like today, and every official map against itself has nothing to say.
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  BUDGET_ROWS,
  DEFAULT_TEAMS,
  MAP_FORMAT_VERSION,
  builtInRecord,
  builtInSetPieces,
  choosePublished,
  intoSlot,
  loadMap,
  mapContentHash,
  parsePlaylist,
  parseRotationPreset,
  publishedRelease,
  readCampaign,
  serializeMap,
  slotAsks,
  slotCheck,
  slotRelease,
  stampMapRelease,
  type CampaignData,
  type MapDocument,
  type MapEntity,
  type SlotAsk,
} from '../src/index.ts';
import { makeMap } from './helpers.ts';

const MAPS = new URL('../../../maps/', import.meta.url);
const json = (path: string) => JSON.parse(readFileSync(new URL(path, MAPS), 'utf8')) as unknown;
const dir = (path: string) => readdirSync(new URL(path, MAPS)).filter((f) => f.endsWith('.json'));
const [A, B] = DEFAULT_TEAMS.map((t) => t.id) as [string, string];
const PRIVATE = 'map_q7wz2k9xh4';

/** An official map: an open yard, five starts apart on each side, two flags, two hills. Revision 8 of its line. */
function official(): MapDocument {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = 0; x < 6; x++) for (let y = 0; y < 3; y++) tiles.push({ id: `yard_${x}${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 });
  const starts = [[0, 0], [0, 8], [0, 16], [8, 0], [8, 16]] as const;
  const m = makeMap(tiles, []);
  m.entities = [
    ...starts.map(([x, z], i) => ({ id: `start_a${i}`, kind: 'spawn' as const, position: [x, 0, z] as [number, number, number], yaw: 0, faction: A })),
    ...starts.map(([x, z], i) => ({ id: `start_b${i}`, kind: 'spawn' as const, position: [40 - x, 0, z] as [number, number, number], yaw: 0, faction: B })),
    { id: 'flag_a', kind: 'flag', position: [4, 0, 8], yaw: 0, team: A },
    { id: 'flag_b', kind: 'flag', position: [36, 0, 8], yaw: 0, team: B },
    { id: 'hill_1', kind: 'hill', position: [20, 0, 4], radius: 3 },
    { id: 'hill_2', kind: 'hill', position: [20, 0, 14], radius: 3 },
    { id: 'health', kind: 'pickup', position: [20, 0, 9], item: 'core.health_small', respawnSeconds: null },
  ] as MapEntity[];
  m.teamSetup = { sizes: [5, 5] } as MapDocument['teamSetup'];
  Object.assign(m.metadata, { id: 'old_yard', name: 'Old Yard', author: 'Tile Trigger', description: 'A yard.', category: 'historic', supportedModes: ['core.tdm', 'core.deathmatch'], recommendedPlayers: { min: 2, max: 10 }, playerCaps: { 'core.tdm': { recommended: 10, max: 30 } } });
  m.metadata.release = { mapId: 'm_aaaaaaaaaaaaaaaa', versionId: 'v_aaaaaaaaaaaaaaaa', revision: 8, contentHash: mapContentHash(m), schemaVersion: MAP_FORMAT_VERSION, releasedAt: '2026-11-30T13:26:38.000Z' };
  // As it is read from its file (the schema's defaults filled in).
  const r = loadMap(serializeMap(m), undefined, { forEditing: true });
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}
/** The owner's own newer version: a map of theirs, with its own ID, origin and version line, and one hill moved. */
function mine(change?: (m: MapDocument) => void): MapDocument {
  const m = structuredClone(official());
  Object.assign(m.metadata, { id: PRIVATE, parentId: 'old_yard', release: undefined });
  (m.entities.find((e) => e.id === 'hill_1')!.position as number[])[0] = 21;
  change?.(m);
  return stampMapRelease(m);
}
/** Our campaign, rotations and playlists, as the game reads them. */
const OURS = {
  campaign: readCampaign(json('../content/campaign.json')),
  rotations: dir('rotations/').map((f) => parseRotationPreset(json(`rotations/${f}`))!),
  playlists: dir('playlists/').map((f) => parsePlaylist(json(`playlists/${f}`))!),
};

describe('the copy that goes into a slot', () => {
  const slot = { id: 'old_yard', release: { mapId: 'm_aaaaaaaaaaaaaaaa', revision: 8 } };

  it("carries the slot's ID and version line and nothing private; the owner's own map stays as it is", () => {
    const own = mine();
    const before = serializeMap(own);
    const sent = intoSlot(own, slot);
    expect(sent.metadata).toMatchObject({ id: 'old_yard', parentId: null, release: { mapId: 'm_aaaaaaaaaaaaaaaa', revision: 9, contentHash: mapContentHash(sent), schemaVersion: MAP_FORMAT_VERSION } });
    const text = serializeMap(sent);
    expect(text).not.toContain(PRIVATE);
    expect(text).not.toContain(own.metadata.release!.mapId);
    // It loads, and everything but who it is, is the owner's map.
    expect(loadMap(text, undefined, { forEditing: true }).ok).toBe(true);
    const { id: _i, parentId: _p, release: _r, ...rest } = sent.metadata;
    const { id: _i2, parentId: _p2, release: _r2, ...theirs } = own.metadata;
    expect({ ...sent, metadata: rest }).toEqual({ ...own, metadata: theirs });
    expect(serializeMap(own)).toBe(before);
  });

  it('is the version everyone picks: over the built-in map, over an earlier one, and the built-in one again once the repository has it', () => {
    const builtIn = builtInRecord(official());
    const at = Date.parse('2026-12-25T10:00:00Z');
    const hub = (m: MapDocument, when = at) => ({ hash: mapContentHash(m), at: when, release: publishedRelease(m)! });
    const first = intoSlot(mine(), { id: 'old_yard', release: slotRelease(builtIn, undefined) });
    expect(first.metadata.release!.revision).toBe(9);
    // (Even by a clock that is wrong: the revision decides.)
    expect(choosePublished(builtIn, hub(first, 0)).use).toBe('published');
    const second = intoSlot(mine((m) => void (m.metadata.description = 'A yard, again.')), { id: 'old_yard', release: slotRelease(builtIn, publishedRelease(first)) });
    expect(second.metadata.release!.revision).toBe(10);
    expect(choosePublished(builtInRecord(first), hub(second, 0)).use).toBe('published');
    // The daily workflow brought it into maps/: the same content, nothing to fetch; the next one follows it.
    expect(choosePublished(builtInRecord(second), hub(second))).toMatchObject({ use: 'built-in', same: true });
    expect(slotRelease(builtInRecord(second), publishedRelease(first))).toEqual({ mapId: 'm_aaaaaaaaaaaaaaaa', revision: 10 });
  });

  it('follows every version since the built-in one, undone ones too, by what the hub has kept of the slot', () => {
    const builtIn = builtInRecord(official());
    const day = (n: number, hash: string) => ({ at: Date.parse(builtIn.release!.releasedAt) + n * 86_400_000, hash });
    const [before, itself, nine, ten] = [day(-9, 'sha256:0'), day(0, builtIn.release!.contentHash), day(1, 'sha256:9'), day(2, 'sha256:10')];
    const published = (revision: number) => ({ mapId: 'm_aaaaaaaaaaaaaaaa', versionId: 'v_bbbbbbbbbbbbbbbb', revision, current: true });
    const follows = (kept: { at: number; hash: string }[], now?: number) => slotRelease(builtIn, now === undefined ? undefined : published(now), kept)!.revision;
    expect(follows([before, itself])).toBe(8);
    expect(follows([before, itself, nine, ten], 10)).toBe(10);
    // Both undone; by the clock where the built-in one was never published itself.
    expect(follows([before, itself, nine, ten])).toBe(10);
    expect(follows([before, nine, ten])).toBe(10);
    // An earlier one put back in the place of the last: the next is after them all.
    expect(follows([before, itself, nine, ten, nine], 9)).toBeGreaterThanOrEqual(10);
    expect(follows([before, itself, nine, ten, itself], 8)).toBeGreaterThanOrEqual(10);
  });

  it("follows the slot's own line when the hub's copy is of another (published by typing the slot's ID into a private map)", () => {
    const typed = stampMapRelease({ ...mine(), metadata: { ...mine().metadata, id: 'old_yard' } });
    expect(typed.metadata.release!.mapId).not.toBe('m_aaaaaaaaaaaaaaaa');
    expect(slotRelease(builtInRecord(official()), publishedRelease(typed))).toEqual({ mapId: 'm_aaaaaaaaaaaaaaaa', revision: 8 });
    // An official map that was added by publishing is built in nowhere: its line is the hub's.
    expect(slotRelease(undefined, publishedRelease(typed))).toEqual({ mapId: typed.metadata.release!.mapId, revision: typed.metadata.release!.revision });
    expect(slotRelease(undefined, undefined)).toBeUndefined();
  });
});

describe('what plays a slot', () => {
  it("finds Story's mission with its size, and the rotations and playlists that name the map", () => {
    const campaign = {
      sectors: [{ id: 's', name: 'North', maps: [{ map: 'old_yard', unlock: 'x', mode: 'core.tdm', picked: 10, allies: 4, enemies: 14 }, { map: 'other', unlock: 'y' }], expedition: { crew: 9, allies: [] } }, { id: 't', name: 'South', maps: [{ map: 'old_yard', unlock: 'z', mode: 'core.deathmatch', enemies: 9 }, { map: 'old_yard', unlock: 'w' }], expedition: { crew: 8, allies: [] } }],
      convergences: [{ id: 'c', name: 'Middle', maps: ['old_yard'], sectors: ['s', 't'], rewards: [] }],
    } as unknown as CampaignData;
    const rotations = [parseRotationPreset({ format: 'tiletrigger.rotation', id: 'r1', name: 'Flags', maps: [{ map: 'old_yard', mode: 'core.ctf' }, { map: 'other', mode: 'core.tdm' }] })!];
    const playlists = [parsePlaylist({ format: 'tiletrigger.playlist', id: 'p1', name: 'Night', maps: [{ map: 'old_yard' }] })!];
    expect(slotAsks(official(), { campaign, rotations, playlists })).toEqual([
      { by: 'Story (North)', mode: 'core.tdm', sides: [14, 14] },
      { by: 'Story (South)', mode: 'core.deathmatch', sides: [10] },
      { by: 'Story (South)', mode: 'core.tdm' },
      { by: 'Story (Middle)', mode: 'core.tdm' },
      { by: 'The rotation Flags', mode: 'core.ctf' },
      { by: 'The playlist Night', mode: 'core.tdm' },
    ]);
    expect(slotAsks(mine(), { campaign, rotations, playlists })).toEqual([]);
  });
});

describe('the slot check', () => {
  it.each(dir('.'))('%s against itself has nothing to say', { timeout: 60_000 }, (file) => {
    const text = readFileSync(new URL(file, MAPS), 'utf8');
    const load = () => {
      const r = loadMap(text, undefined, { forEditing: true });
      if (!r.ok) throw new Error(JSON.stringify(r.issues));
      return r.map;
    };
    const map = load();
    // The same map as the owner would have it: under an ID and a version line of its own.
    const copy = load();
    const { release: _r, ...metadata } = copy.metadata;
    const own = stampMapRelease({ ...copy, metadata: { ...metadata, id: PRIVATE, parentId: map.metadata.id } });
    expect(slotCheck(map, own, { asks: slotAsks(map, OURS), formats: { official: MAP_FORMAT_VERSION, map: MAP_FORMAT_VERSION } })).toEqual([]);
  });

  const ASKS: SlotAsk[] = [
    { by: 'Story (North)', mode: 'core.tdm', sides: [14, 14] },
    { by: 'The rotation Hills', mode: 'core.koth' },
  ];
  const check = (m: MapDocument, formats = { official: 57, map: 57 }) => slotCheck(official(), m, { asks: ASKS, formats }).map((i) => [i.severity, i.code, i.message] as const);
  const find = (m: MapDocument, id: string) => m.entities.find((e) => e.id === id)!;
  const drop = (m: MapDocument, ...ids: string[]) => void (m.entities = m.entities.filter((e) => !ids.includes(e.id)));

  it('says nothing of a version that only moves things about', () => {
    expect(check(mine())).toEqual([]);
  });

  // One fault each: one line each, and nothing else.
  const faults: [what: string, change: (m: MapDocument) => void, severity: string, code: string, says: RegExp][] = [
    ['a validation error', (m) => void m.entities.push({ ...find(m, 'health') }), 'error', 'id.duplicate', /health/],
    ['a validation warning', (m) => void (m.botCast = ['nobody.here'] as never), 'warning', 'bots.cast_unknown', /nobody\.here/],
    ['stairs too low to walk standing (which no map of ours may have)', (m) => {
      m.classicStructure.tiles.find((t) => t.id === 'yard_21')!.tile = 'core.stairs_open';
      m.entities.push({ id: 'slab', kind: 'block', position: [16, 4.5, 8], size: [2, 0.3, 4], yaw: 0, material: 'core.concrete', behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: null, health: 100 } as unknown as MapEntity);
    }, 'error', 'stairs.headroom', /too low to walk standing/],
    ['a mode lost with its pieces', (m) => drop(m, 'hill_1', 'hill_2'), 'error', 'slot.mode_lost', /King of the Hill.*pieces.*The rotation Hills plays it here/],
    ['a mode off its list', (m) => void (m.metadata.supportedModes = ['core.tdm']), 'error', 'slot.mode_lost', /Deathmatch.*not among its modes/],
    ['a mode more', (m) => void m.entities.push({ id: 'site', kind: 'bombsite', position: [30, 0, 8], radius: 3, label: 'A' } as unknown as MapEntity), 'suggestion', 'slot.mode_new', /Bomb/],
    ['another main mode', (m) => void (m.metadata.supportedModes = ['core.deathmatch', 'core.tdm']), 'suggestion', 'slot.main_mode', /Deathmatch.*Team Deathmatch/],
    ['fewer hills', (m) => drop(m, 'hill_2'), 'warning', 'slot.objectives', /2 hills become 1/],
    ['another team layout', (m) => void (m.teamSetup = { ...m.teamSetup!, sizes: [6, 4] }), 'suggestion', 'slot.teams', /5 v 5 becomes 6 v 4/],
    ['other match defaults', (m) => void (m.matchDefaults = { byMode: {} } as unknown as MapDocument['matchDefaults']), 'suggestion', 'slot.defaults', /Custom match/],
    ['the Experimental tier', (m) => void (m.metadata.tier = 'experimental'), 'error', 'slot.tier', /leave the vote for the next map and be listed under Experimental\. Set it to Core: Map card/],
    ['the test map mark', (m) => void (m.metadata.testOnly = true), 'error', 'slot.test', /no list/],
    ['another category', (m) => void (m.metadata.category = 'weird'), 'suggestion', 'slot.category', /Weird instead of Historic/],
    ['another name', (m) => void (m.metadata.name = 'New Yard'), 'suggestion', 'slot.name', /"New Yard" \("Old Yard" now/],
    ['another description', (m) => void (m.metadata.description = 'Another.'), 'suggestion', 'slot.description', /changes/],
    ['no description', (m) => void (m.metadata.description = ' '), 'warning', 'slot.description', /no description/],
    ['another author', (m) => void (m.metadata.author = 'Someone'), 'warning', 'slot.author', /"Someone".*"Tile Trigger"/],
    ["its makers' notes", (m) => void (m.editorNotes = [{ id: 'note_1', position: [0, 0, 0], text: 'Not for everyone.' }]), 'warning', 'slot.notes', /1 note for its makers.*anyone can read/],
    ['a picture of its own', (m) => void (m.metadata.thumbnail = `data:image/jpeg;base64,${'A'.repeat(4096)}`), 'warning', 'slot.thumbnail', /4 KB/],
    ['its own ID in a rule', (m) => void m.logic.rules.push({ id: 'go_on', name: 'Go on', enabled: true, once: true, when: { event: 'match_start', target: null }, if: [], do: [{ type: 'next_map', target: null, value: 0, text: PRIVATE, state: '' }] } as never), 'error', 'slot.private_id', new RegExp(PRIVATE)],
    ['a set piece of its own', (m) => void (m.setPieceDefs = [{ ...builtInSetPieces().pieces.get('setpiece.bandstand')!, id: 'local.stand' }]), 'warning', 'slot.own_pieces', /1 set piece of its own/],
    ['a look of its own', (m) => void (m.lookDefs = [{ id: 'my_rust', displayName: 'Rust', roles: { roof: { material: 'core.concrete', tint: null } } }] as never), 'warning', 'slot.own_looks', /1 look of its own/],
    ['a retired prop', (m) => void m.entities.push(...[12, 14].map((x) => ({ id: `drum_${x}`, kind: 'prop', model: 'prop.barrel', position: [x, 0, 9], yaw: 0, scale: 1 }) as unknown as MapEntity)), 'warning', 'slot.retired_props', /prop\.barrel \(2\)/],
    ['a retired tile', (m) => void m.classicStructure.tiles.push({ id: 'gantry', tile: 'military.gantry', x: 6, y: 1, z: 0, rotation: 0 }), 'warning', 'slot.retired_tiles', /military\.gantry/],
    ['a retired vehicle', (m) => void m.entities.push({ id: 'mount_kart', kind: 'mount', model: 'kart', position: [20, 0, 9], yaw: 0, faction: null, respawnSeconds: null } as unknown as MapEntity), 'warning', 'mount.retired', /Go-Kart/],
    ['a plain mannequin', (m) => void m.entities.push({ id: 'squad', kind: 'encounter', position: [20, 0, 9], yaw: 0, faction: 'syndicate', roster: { trooper: 2, gunner: 0, heavy: 0, imp: 3, goblin: 1 }, activeCap: 4, reinforcements: 0, perPlayer: 0, respawnSeconds: 4, radius: 3, order: 'hold', orderTarget: null, startActive: true, difficulty: 'normal' } as unknown as MapEntity), 'warning', 'slot.retired_mannequins', /Training Yard.*: Trooper \(2\)$/],
  ];
  it.each(faults)('%s: one line', (_what, change, severity, code, says) => {
    expect(check(mine(change))).toEqual([[severity, code, expect.stringMatching(says)]]);
  });

  it("Story's sides without starts enough: how many the match would make up, and a side with none of its own", () => {
    // 14 a side want 5 starts apart (one for every three); two a stride from each other count as one.
    const bunched = check(mine((m) => void ((find(m, 'start_a1').position as number[])[2] = 2)));
    expect(bunched).toEqual([['warning', 'slot.starts_few', expect.stringMatching(/Story \(North\) plays 14 v 14 here: Embers needs 1 more start point for its 14/)]]);
    const none = check(mine((m) => { for (const e of m.entities) if (e.kind === 'spawn' && e.faction === B) e.faction = null; }));
    expect(none).toContainEqual(['error', 'slot.starts_none', expect.stringMatching(/14 v 14 here: Tide has no start points of its own/)]);
  });

  it("fewer players than Story brings, and the numbers that change", () => {
    const small = check(mine((m) => void (m.metadata.playerCaps = { 'core.tdm': { recommended: 10, max: 12 } } as never)));
    expect(small.map(([s, c]) => `${s} ${c}`)).toEqual(['suggestion slot.caps', 'warning slot.small']);
    expect(small[1]![2]).toMatch(/14 v 14 here: this map is good for 12 at most \(Team Deathmatch\)/);
    expect(check(mine((m) => void (m.metadata.recommendedPlayers = { min: 4, max: 10 })))).toEqual([['suggestion', 'slot.players', 'Players: 2 to 10 becomes 4 to 10']]);
  });

  it('the tier: neither message promises what the tier does not change (Quick Play has fixed lists, a rotation names its maps, Story keeps its card and its lock)', () => {
    const experimental = mine((m) => void (m.metadata.tier = 'experimental'));
    const was = official();
    was.metadata.tier = 'experimental';
    const tier = (from: MapDocument, to: MapDocument) => slotCheck(from, to, { asks: ASKS }).filter((i) => i.code === 'slot.tier');
    const [down, up] = [tier(official(), experimental), tier(was, mine())];
    expect([down.map((i) => i.severity), up.map((i) => i.severity)]).toEqual([['error'], ['suggestion']]);
    expect(up[0]!.message).toBe('It is marked Core: the slot joins the vote for the next map and is listed with the core maps');
    for (const i of [...down, ...up]) expect(i.message).not.toMatch(/Quick Play|rotation|Story|lock/);
  });

  it('over a budget: what CI asks of a core map', () => {
    const lights = BUDGET_ROWS.find((r) => r.id === 'lights')!.max;
    const lit = check(mine((m) => { for (let i = 0; i <= lights; i++) m.entities.push({ id: `lamp_${i}`, kind: 'light', position: [i % 40, 3, Math.floor(i / 40)], color: '#ffffff', intensity: 1, range: 8 } as unknown as MapEntity); }));
    expect(lit).toContainEqual(['error', 'slot.gate_budgets', expect.stringMatching(/Within its budgets.*Lights/)]);
  });

  it('the format: a newer one than this build reads is an error; a step up says who waits for it', () => {
    expect(check(mine(), { official: 57, map: MAP_FORMAT_VERSION + 1 })).toEqual([['error', 'slot.format', expect.stringContaining(`reads up to ${MAP_FORMAT_VERSION}`)]]);
    expect(check(mine(), { official: 57, map: 79 })).toEqual([['suggestion', 'slot.format', expect.stringMatching(/57 becomes 79/)]]);
  });

  it('tells only what is new: the official map with the same fault already', () => {
    const fault = (m: MapDocument) => void m.entities.push({ id: 'drum_1', kind: 'prop', model: 'prop.barrel', position: [12, 0, 9], yaw: 0, scale: 1 } as unknown as MapEntity);
    const old = structuredClone(official());
    fault(old);
    expect(slotCheck(old, mine(fault), { asks: ASKS })).toEqual([]);
    // One more of it is.
    const two = mine((m) => (fault(m), void m.entities.push({ id: 'drum_2', kind: 'prop', model: 'prop.barrel', position: [14, 0, 9], yaw: 0, scale: 1 } as unknown as MapEntity)));
    expect(slotCheck(old, two, { asks: ASKS }).map((i) => i.code)).toEqual(['slot.retired_props']);
  });
});
