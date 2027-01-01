// PICKUPS-AS-PLACED: a map's pickups were drawn as the map places them until the host said what they hold. Where the
// map's weapon set deals something else there, guns nobody in the match can get were fetched, unpacked and put on the
// graphics card while it loaded: 4 to 10 MB on 13 maps.
import { readFileSync, readdirSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import '@babylonjs/core/Meshes/instancedMesh';
import { DEFAULT_TDM_RULES, getItem, getWeapon, matchWeaponSet, setPickupPool, setSpawnWeapons, throwableModel, weaponSetInPlay, type MapDocument, type MatchRules, type PickupEntity } from '@tiletrigger/shared';
import { GameView } from '../src/game/view.ts';
import { dealtPickups, matchModelPaths } from '../src/game/matchPreload.ts';

const DIR = new URL('../../../maps/', import.meta.url);
const maps = readdirSync(DIR)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(new URL(f, DIR), 'utf8')) as MapDocument);
const map = (id: string) => maps.find((m) => m.metadata.id === id)!;
const pickups = (m: MapDocument) => m.entities.filter((e): e is PickupEntity => e.kind === 'pickup');

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

/** The model an item is drawn with (guns and grenades; the rest is the same in every match). */
function modelOf(id: string, set: ReturnType<typeof matchWeaponSet>): string | null {
  const fx = getItem(id)?.effect;
  const path = fx?.kind === 'weapon' ? getWeapon(fx.weapon).view.model : fx?.kind === 'throwable' ? throwableModel(fx.throwable, set) : null;
  return path && isGun(path) ? path : null;
}
const isGun = (path: string) => /^(guns|weapons)\//.test(path);

/** Every gun's and grenade's model this map's pickups can show in a match. */
function canHold(m: MapDocument, rules: MatchRules): Set<string> {
  const set = weaponSetInPlay(rules, m);
  return new Set(pickups(m).flatMap((e) => (setPickupPool(set, e, !!rules.mixPickups) ?? [getItem(e.item)!]).map((i) => modelOf(i.id, matchWeaponSet(rules, m))).filter((p): p is string => !!p)));
}

/** The view's pickups of a map as a match begins, and the models asked for so far. */
function view(m: MapDocument, rules: MatchRules) {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const asked: string[] = [];
  // (Every file comes: no copy here is a stand-in, so nobody waits for the right one.)
  const models = { instantiateWhole: async (path: string, name: string) => (asked.push(path), new TransformNode(name, scene)), whenRight: () => undefined };
  const v = Object.create(GameView.prototype) as {
    pickupsDealt: ReadonlySet<string>;
    addPickup(e: PickupEntity, item?: string): void;
    updatePickups(taken: ReadonlySet<string>, now: number, items?: ReadonlyMap<string, string> | null): void;
    pickupItem(id: string): string | undefined;
  };
  Object.defineProperties(v, {
    scene: { value: scene },
    models: { value: models },
    camera: { value: { globalPosition: new Vector3(0, 0, 0) } },
    seats: { value: [{ camera: { globalPosition: new Vector3(0, 0, 0) } }] },
    pickups: { value: new Map() },
    lasting: { value: { drawn: () => false, want: () => undefined } },
    setLook: { value: matchWeaponSet(rules, m) },
    pickupBatch: { value: null },
  });
  v.pickupsDealt = dealtPickups(m, rules);
  for (const e of pickups(m)) v.addPickup(e);
  return { v, asked: () => asked.filter(isGun), scene };
}

const RULES: [string, MatchRules][] = [
  ['the map\'s own weapon set', DEFAULT_TDM_RULES],
  ['the host mixes the pickups up', { ...DEFAULT_TDM_RULES, mixPickups: true }],
  ['the host plays another set', { ...DEFAULT_TDM_RULES, weaponSet: 'scifi' }],
];

describe('what a map\'s pickups fetch while a match loads', () => {
  it.each(RULES)('%s: on every map only what one of them can hold', async (_name, rules) => {
    for (const m of maps) {
      const can = canHold(m, rules);
      const { v, asked } = view(m, rules);
      // The frames before the host's first word, and that word: every pickup the match deals holds something of its pool.
      v.updatePickups(new Set(), 0, null);
      const placed = new Set(asked());
      const set = weaponSetInPlay(rules, m);
      const word = new Map(pickups(m).flatMap((e, i): [string, string][] => {
        const pool = setPickupPool(set, e, !!rules.mixPickups);
        const got = pool?.[i % pool.length]!.id;
        return got && got !== e.item ? [[e.id, got]] : [];
      }));
      v.updatePickups(new Set(), 16, word);
      expect(asked().filter((p) => !can.has(p) && p !== 'guns/medkit.glb'), m.metadata.id).toEqual([]);
      // Each shows what it holds, one the match leaves alone from the start on.
      for (const e of pickups(m)) {
        expect(v.pickupItem(e.id), m.metadata.id).toBe(word.get(e.id) ?? e.item);
        const own = modelOf(e.item, matchWeaponSet(rules, m));
        if (own && !setPickupPool(set, e, !!rules.mixPickups)) expect(placed.has(own), `${m.metadata.id} ${e.id}`).toBe(true);
      }
    }
  });

  it('one the match deals is nothing until the host\'s word, also where it turns out to hold what the map placed', () => {
    const m = map('market_town');
    const dealt = [...dealtPickups(m, DEFAULT_TDM_RULES)];
    expect(dealt.length).toBeGreaterThan(8);
    const { v, asked, scene } = view(m, DEFAULT_TDM_RULES);
    for (const now of [0, 16, 32]) v.updatePickups(new Set(), now, null);
    expect(dealt.map((id) => v.pickupItem(id))).toEqual(dealt.map(() => ''));
    expect(asked()).not.toContain('guns/ak47_modular.glb');
    expect(dealt.every((id) => scene.getTransformNodeByName(`pickup_${id}`)!.getChildMeshes().length === 0)).toBe(true);
    // (The host names only those that hold another thing than the map placed.)
    v.updatePickups(new Set(), 48, new Map());
    const e = pickups(m).find((p) => p.id === dealt[0])!;
    expect(v.pickupItem(e.id)).toBe(e.item);
    expect(scene.getTransformNodeByName(`pickup_${e.id}`)!.position.x).toBeCloseTo(e.position[0], 5);
  });

  it('the Rewind Mine: its model asked for where the map places one, and at the host\'s word where the match deals one', () => {
    const MINE = 'guns/rewind_mine.glb';
    const swap = (m: MapDocument, id: string): MapDocument => ({ ...m, entities: m.entities.map((e) => (e.kind === 'pickup' && e.id === id ? { ...e, item: 'core.rewind_mines' } : e)) });
    const plain = map('citadel');
    const placed = swap(plain, pickups(plain).find((e) => getItem(e.item)?.effect.kind === 'throwable')!.id);
    expect(view(plain, DEFAULT_TDM_RULES).asked()).not.toContain(MINE);
    expect(view(placed, DEFAULT_TDM_RULES).asked()).toContain(MINE);
    // Dealt: nothing of it before the word, whatever the map placed there; then it, drawn as itself.
    const town = map('market_town');
    const id = [...dealtPickups(town, DEFAULT_TDM_RULES)][0]!;
    const { v, asked } = view(town, DEFAULT_TDM_RULES);
    v.updatePickups(new Set(), 0, null);
    expect(asked()).not.toContain(MINE);
    v.updatePickups(new Set(), 16, new Map([[id, 'core.rewind_mines']]));
    expect(v.pickupItem(id)).toBe('core.rewind_mines');
    expect(asked()).toContain(MINE);
  });

  it('a map without a set of its own: every pickup at once, as before', () => {
    const m = map('citadel');
    expect(dealtPickups(m, DEFAULT_TDM_RULES).size).toBe(0);
    const { v } = view(m, DEFAULT_TDM_RULES);
    for (const e of pickups(m)) expect(v.pickupItem(e.id)).toBe(e.item);
  });
});

describe('what the menu fetches ahead for Play', () => {
  it.each(RULES)('%s: on every map the guns it starts with, and no pickup the match deals', (_name, rules) => {
    for (const m of maps) {
      const set = weaponSetInPlay(rules, m);
      const start = (set ? setSpawnWeapons(set, rules) : rules.startingWeapons).map((id) => getWeapon(id).view.model).filter((p) => !p.startsWith('procedural/'));
      const got = matchModelPaths(m, rules, 'low');
      for (const p of start) expect(got, m.metadata.id).toContain(p);
      const can = canHold(m, rules);
      expect(got.filter((p) => !can.has(p) && !start.includes(p)), m.metadata.id).toEqual([]);
    }
  });
});
