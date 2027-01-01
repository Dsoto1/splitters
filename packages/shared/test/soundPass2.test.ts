import { readFileSync, readdirSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  AMBIENCE_IDS,
  CORE_WEAPONS,
  MAP_FORMAT_VERSION,
  THROWABLE_DEFS,
  ZONE_KINDS,
  activeSoundOf,
  activeSoundUse,
  ambienceFor,
  applyCommand,
  initPhysics,
  invertCommand,
  migrateMapDocument,
  weaponByCode,
  zoneActiveSound,
  zoneMakerCode,
  type GameEvent,
  type MapDocument,
} from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { BOUNCE_SOUND_SPEED } from '../src/sim/match.ts';
import { SnapshotBinaryDecoder, SnapshotBinaryEncoder } from '../src/net/snapshotBinary.ts';
import { DEFAULT_RULES } from '../src/index.ts';
import { makeMap } from './helpers.ts';
import { OWNER_SLOTS } from './ownerSlots.ts';

/**
 * Sound pass 2 (docs/AUDIO.md "Active sounds", "Grenade bounces", "Ambience beds"): a zone carries its maker in the
 * snapshot so the client plays the maker's active sound; a bouncing grenade sends `bounce`; a map names its ambience
 * bed (format v57) or plays its theme's.
 */
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

function yard(): MapDocument {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 });
  return makeMap(tiles, [[4, 0, 4]]);
}

interface Internals {
  spawnProjectile(owner: number, spec: (typeof THROWABLE_DEFS)['frag']['projectile'], weapon: string, pos: { x: number; y: number; z: number }, vel: { x: number; y: number; z: number }): void;
}

function ready() {
  const match = new Match(yard(), { ...DEFAULT_RULES['core.tdm'], teamSizes: [1, 1], scoreLimit: 0 }, 3);
  const me = match.addHuman('me')!;
  for (let i = 0; i < 5; i++) match.step();
  return { match, me };
}

describe('active sounds', () => {
  it("a zone's maker survives the trip as a code: weapons by their code, throwables below zero, anything else 0", () => {
    expect(weaponByCode(zoneMakerCode('core.flare_gun'))?.id).toBe('core.flare_gun');
    expect(zoneMakerCode('core.vortex')).toBeLessThan(0);
    expect(zoneMakerCode('core.trap_fire')).toBe(0);
    expect(zoneMakerCode('')).toBe(0);
  });

  it("each zone kind's default; a maker's own pick for the kind it leaves; none silences it", () => {
    expect(zoneActiveSound('fire', 0)).toBe('loop.fire');
    expect(zoneActiveSound('toxic', 0)).toBe('loop.gas');
    expect(zoneActiveSound('singularity', 0)).toBe('loop.pull');
    // The Vortex Grenade's field: its own pick (the owner's vacuum, 2026-11-29, as a loop).
    expect(zoneActiveSound('singularity', zoneMakerCode('core.vortex'))).toBe('fire.vortex.d.loop');
    expect(zoneActiveSound('oil', zoneMakerCode('core.oil_slicker'))).toBeNull();
    // The Flare Gun's fire burns as a flare: its own pick, the fuse (the owner's, 2026-11-29; content/weapons/flare_gun.json).
    expect(CORE_WEAPONS['core.flare_gun']!.view.activeSound).toBe('loop.flare.b');
    expect(zoneActiveSound('fire', zoneMakerCode('core.flare_gun'))).toBe('loop.flare.b');
    // Oil the Oil Slicker laid, set alight, is a fire: the fire's own loop, not the oil's pick.
    expect(zoneActiveSound('fire', zoneMakerCode('core.oil_slicker'))).toBe('loop.fire');
    expect(activeSoundOf('none', { zone: 'fire' })).toBeNull();
    expect(activeSoundOf(undefined, null)).toBeNull();
    expect(activeSoundUse(THROWABLE_DEFS.airstrike.projectile)).toBe('lying');
    expect(activeSoundOf(undefined, 'lying')).toBe('loop.flare');
    expect(activeSoundUse(THROWABLE_DEFS.frag.projectile)).toBeNull();
  });

  it("a gas grenade's cloud is in the snapshot with its maker, and the binary snapshot carries it", () => {
    const { match, me } = ready();
    (match as unknown as Internals).spawnProjectile(me.slot, THROWABLE_DEFS.toxic.projectile, 'core.toxic', { x: me.move.pos.x + 5, y: me.move.pos.y + 2, z: me.move.pos.z + 5 }, { x: 0, y: -10, z: 0 });
    let zn: number[][] | undefined;
    const ev: GameEvent[] = [];
    for (let i = 0; i < 240 && !zn; i++) {
      ev.push(...match.step());
      zn = match.snapshot([]).zn as number[][] | undefined;
    }
    expect(zn).toBeDefined();
    const z = zn![0]!;
    expect(ZONE_KINDS[z[0]!]).toBe('toxic');
    expect(z[6]).toBe(zoneMakerCode('core.toxic'));
    expect(zoneActiveSound('toxic', z[6])).toBe('loop.gas');
    const body = match.snapshot([]);
    const buf = new SnapshotBinaryEncoder().encode({ t: 'snapshot', ack: 0, ...body });
    expect(buf).not.toBeNull();
    expect(new SnapshotBinaryDecoder().decode(buf!)?.zn?.[0]?.[6]).toBe(z[6]);
  });
});

describe('grenade bounces', () => {
  it('a frag thrown down onto the floor knocks (`bounce`, with its speed), a slow roll does not', () => {
    const { match, me } = ready();
    (match as unknown as Internals).spawnProjectile(me.slot, THROWABLE_DEFS.frag.projectile, 'core.frag', { x: me.move.pos.x + 5, y: me.move.pos.y + 2, z: me.move.pos.z + 5 }, { x: 0, y: -12, z: 0 });
    const ev: GameEvent[] = [];
    for (let i = 0; i < 100; i++) ev.push(...match.step());
    const bounces = ev.filter((e): e is Extract<GameEvent, { e: 'bounce' }> => e.e === 'bounce');
    expect(bounces.length).toBeGreaterThanOrEqual(1);
    expect(bounces[0]!.w).toBe('core.frag');
    expect(bounces[0]!.n).toBeGreaterThan(5);
    for (const b of bounces) expect(b.n).toBeGreaterThanOrEqual(BOUNCE_SOUND_SPEED);
    // A handful, not one a tick while it settles.
    expect(bounces.length).toBeLessThan(8);
  });
});

describe('ambience beds', () => {
  const doc = (theme: string, extra: Partial<MapDocument> = {}) => ({ classicStructure: { theme }, backdrop: { sky: 'clear', scenery: 'hills' }, ...extra }) as unknown as MapDocument;
  it('by theme, crickets after dark outdoors, surf by the sea, a hum in space; the map may name one or none', () => {
    expect(ambienceFor(doc('core.city'))).toBe('city');
    expect(ambienceFor(doc('core.forest'))).toBe('nature');
    expect(ambienceFor(doc('core.forest', { backdrop: { sky: 'night', scenery: 'forest' } } as never))).toBe('night');
    expect(ambienceFor(doc('core.forest', { timeOfDay: 23 }))).toBe('night');
    expect(ambienceFor(doc('core.city', { backdrop: { sky: 'night', scenery: 'city' } } as never))).toBe('city');
    expect(ambienceFor(doc('core.garden', { backdrop: { sky: 'clear', scenery: 'ocean' } } as never))).toBe('coast');
    expect(ambienceFor(doc('core.factory'))).toBe('industrial');
    expect(ambienceFor(doc('core.prototype'))).toBeNull();
    expect(ambienceFor(doc('core.prototype', { backdrop: { sky: 'space', scenery: 'none' } } as never))).toBe('station');
    expect(ambienceFor(doc('core.city', { ambience: 'cave' }))).toBe('cave');
    expect(ambienceFor(doc('core.city', { ambience: 'none' }))).toBeNull();
  });

  it('by the sea the industrial themes play surf too; a dry theme among trees plays the woods (fix batch 2026-12-01)', () => {
    expect(ambienceFor(doc('core.military', { backdrop: { sky: 'sunset', scenery: 'ocean' } } as never))).toBe('coast');
    expect(ambienceFor(doc('core.bunker', { backdrop: { sky: 'night', scenery: 'ocean' } } as never))).toBe('coast');
    expect(ambienceFor(doc('core.ruins', { backdrop: { sky: 'misty', scenery: 'forest' } } as never))).toBe('nature');
    expect(ambienceFor(doc('core.ruins', { backdrop: { sky: 'clear', scenery: 'peaks' } } as never))).toBe('desert');
    expect(ambienceFor(doc('core.station', { backdrop: { sky: 'night', scenery: 'ocean' } } as never))).toBe('station');
  });

  it("every map's bed is the one approved in docs/AUDIO.md \"Every map's bed\" (Sunstone Crag: desert, not the cave's drips)", () => {
    const beds: Record<string, string> = { apex_ring: 'city', atomic_court: 'desert', backwoods: 'nature', blackout: 'city', breakyard: 'none', bunker_cross: 'desert', canyon: 'desert', capitol_mall: 'city', cedar_lane: 'city', cinder_foundry: 'industrial', citadel: 'nature', coldwater_gulch: 'desert', concrete_annex: 'industrial', creature_lab: 'station', crossroads: 'city', dead_reel: 'city', diamond_park: 'city', dockside_depot: 'industrial', dustwater: 'desert', eagle_spires: 'cold', env_showcase: 'none', erosion: 'jungle', express_lobby: 'city', fernwood_moon: 'nature', flatpack_depot: 'industrial', fort_meadow: 'nature', frost_basin: 'cold', gallows_yard: 'night', glacier_line: 'cold', glasswork_office: 'city', grand_marquee: 'city', grid_rings: 'station', halcyon_station: 'station', hollowmere_manor: 'nature', iron_coast: 'coast', iron_compound: 'industrial', iron_maw: 'industrial', iron_tide: 'coast', ironhold_prison: 'coast', ironworks: 'industrial', jade_sanctum: 'nature', m3_vault: 'industrial', m4_outpost: 'industrial', maple_court: 'nature', market_town: 'nature', mercy_ward: 'station', neon_galleria: 'city', neon_spire: 'city', norman_shores: 'nature', obsidian_orb: 'station', pantry_raid: 'none', pharaohs_reach: 'desert', phase0_arena: 'none', practice_range: 'none', primeval_park: 'jungle', pump_tower: 'industrial', qasr_medina: 'desert', rail_stockyard: 'industrial', ravenscroft_hall: 'nature', razor_edge: 'industrial', reactor: 'industrial', riot_junction: 'city', runway_nine: 'city', saltmarsh_harbor: 'coast', sandfall_colosseum: 'desert', sandgate: 'desert', sandsweep: 'desert', serene_city: 'city', serpent_gorge: 'jungle', shingle_point: 'coast', silo_complex: 'industrial', sky_islands: 'nature', skyward: 'station', st_johns: 'campus', sunken_kingdom: 'desert', sunstone_crag: 'desert', sushi_belt_sumo: 'city', test_breakthrough: 'none', test_coverage: 'none', the_spillway: 'industrial', training_range: 'none', twin_spires: 'station', underdrain: 'city', undergate_transit: 'station', verdant_ziggurat: 'jungle', void_yard: 'station', whiteout_station: 'cold' };
    const dir = new URL('../../../maps/', import.meta.url);
    const got: Record<string, string> = {};
    for (const f of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
      const raw = JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as { metadata?: unknown };
      if (!raw.metadata) continue;
      got[f.replace(/\.json$/, '')] = ambienceFor(raw as never) ?? 'none';
    }
    // (Of a map the owner is replacing, the bed is the owner's pick: one there is.)
    for (const id of OWNER_SLOTS) {
      expect([...AMBIENCE_IDS, 'none'], id).toContain(got[id]);
      delete got[id];
    }
    expect(got).toEqual(beds);
  });

  it("a map's own outdoor choice (the campus quad, the woods) turns to crickets after dark too; indoor ones stay", () => {
    expect(ambienceFor(doc('core.castle', { ambience: 'campus' }))).toBe('campus');
    expect(ambienceFor(doc('core.castle', { ambience: 'campus', timeOfDay: 22 }))).toBe('night');
    expect(ambienceFor(doc('core.castle', { ambience: 'nature', backdrop: { sky: 'night', scenery: 'forest' } } as never))).toBe('night');
    expect(ambienceFor(doc('core.castle', { ambience: 'cave', timeOfDay: 22 }))).toBe('cave');
    expect(ambienceFor(doc('core.castle', { ambience: 'city', timeOfDay: 22 }))).toBe('city');
  });

  const soundManifest = JSON.parse(readFileSync(new URL('../../../content/sounds.json', import.meta.url), 'utf8')) as {
    sounds: Record<string, { variants: { length: number; loop?: number; stereo?: boolean }[] }>;
  };
  it('every bed has its sound: a seamless stereo loop of 12 s or more', () => {
    for (const id of AMBIENCE_IDS) {
      const s = soundManifest.sounds[`ambience.${id}`];
      expect(s, id).toBeDefined();
      for (const v of s?.variants ?? []) {
        expect(v.loop, id).toBeGreaterThan(0);
        expect(v.stereo, id).toBe(true);
        expect(v.length, id).toBeGreaterThanOrEqual(12);
      }
    }
  });

  it('format v57: older maps migrate as they are; the MapMaker command sets, clears and undoes it', () => {
    expect(MAP_FORMAT_VERSION).toBeGreaterThanOrEqual(57);
    const map = yard();
    const { doc: migrated } = migrateMapDocument({ ...map, formatVersion: 56 });
    expect(migrated.formatVersion).toBe(MAP_FORMAT_VERSION);
    expect('ambience' in migrated).toBe(false);
    const cmd = { kind: 'setAmbience' as const, before: null, after: 'jungle' as const };
    const set = applyCommand(map, cmd);
    expect(set.ambience).toBe('jungle');
    const back = applyCommand(set, invertCommand(cmd));
    expect('ambience' in back).toBe(false);
  });
});

describe('Grenade Launcher report (owner, 2026-11-29: "Recorded")', () => {
  it('fires the recorded fire.launcher, not the synth', () => {
    const def = CORE_WEAPONS['core.launcher']!;
    expect(def.view.sound ?? `fire.${def.id.replace(/^core\./, '')}`).toBe('fire.launcher');
  });
});
