// The map a match sends (a joining player's welcome: loadMap's `played`) is taken as its host plays it. The host may run
// an older build: it plays pieces this one has replaced since, and the ground it keeps under floors is its own. Swapped,
// or worked out again on this page, its player would be stopped by other boxes and stand on other ground than the host's.
import { describe, expect, it } from 'vitest';
import {
  KIT_ALIASES,
  NATURE_PLAYED_AS,
  RETIRED_MOUNTS,
  TILE_ALIASES,
  ambientCarEntities,
  buildMapGeometry,
  loadMap,
  newTerrain,
  propAlias,
  type MapDocument,
  type MapEntity,
} from '../src/index.ts';
import { makeMap } from './helpers.ts';

const sent = (doc: MapDocument, played = true) => {
  const r = loadMap(JSON.parse(JSON.stringify(doc)), undefined, played ? { played: true } : {});
  if (!r.ok) throw new Error(JSON.stringify(r.issues.slice(0, 3)));
  return r.map;
};
const at = (i: number): [number, number, number] => [12 + (i % 12) * 8, 0, 12 + Math.floor(i / 12) * 8];
const prop = (model: string, position: [number, number, number]): MapEntity => ({ kind: 'prop', id: `p_${model.replaceAll('.', '_')}`, name: '', position, yaw: 0.5, scale: 1.2, solid: true, tint: null, model });

/** A map as a host plays it that has replaced none of what this build has: every retired prop, plant, tile and vehicle on it. */
function olderHosts(): MapDocument {
  const models = [...KIT_ALIASES.map((a) => a.from), ...NATURE_PLAYED_AS];
  const map = makeMap([...TILE_ALIASES.keys()].map((tile, i) => ({ id: `tile_${i}`, tile, x: -4 - 2 * i, y: 0, z: 0, rotation: 0 as const })), [[4, 0, 4]]);
  const mounts = Object.keys(RETIRED_MOUNTS).map((model, i) => ({ kind: 'mount', id: `m_${model}`, position: [-20, 0, 12 + i * 8], yaw: 0, model }) as unknown as MapEntity);
  return { ...map, entities: [...map.entities, ...models.map((m, i) => prop(m, at(i))), ...mounts] };
}

describe("a match's map, as a joining player's page reads it", () => {
  it('keeps the pieces its host plays, where this build plays their replacements', () => {
    const host = olderHosts();
    const page = sent(host);
    const props = (m: MapDocument) => m.entities.filter((e) => e.kind === 'prop');
    expect(props(host).length).toBe(KIT_ALIASES.length + NATURE_PLAYED_AS.size);
    expect(props(page)).toEqual(props(host));
    expect(page.classicStructure.tiles).toEqual(host.classicStructure.tiles);
    // What stops a player and a round is the host's too.
    const pieces = (m: MapDocument) => buildMapGeometry({ ...m, entities: props(m) });
    expect(pieces(page)).toEqual(pieces(host));
  });

  it('swaps only a vehicle this build has none of any more', () => {
    const mounts = sent(olderHosts()).entities.filter((e) => e.kind === 'mount');
    expect(mounts.map((e) => [e.id, e.model])).toEqual(Object.entries(RETIRED_MOUNTS).map(([from, to]) => [`m_${from}`, to]));
  });

  it("a track's cars the same way: only a retired vehicle is swapped, in the map and in the cars that stand beside it", () => {
    const square = [[-24, -24], [24, -24], [24, 24], [-24, 24]] as const;
    const track = (ambientVehicle: string) => ({ id: 'race_track', points: square.map(([x, z]) => [x, 0, z]), closed: true, uses: ['road', 'race'], width: 12, style: 'asphalt', lay: false, race: { curbs: true, ambient: 2, ambientVehicle, pit: null }, curve: 'smooth' });
    const base = { ...makeMap([], [[0, 0, 0]]), terrain: newTerrain(64, 2) };
    for (const model of ['kart', 'buggy', 'hover_bike', 'speeder', 'troop_buggy']) {
      const page = sent({ ...base, paths: [track(model)] } as unknown as MapDocument);
      const played = (RETIRED_MOUNTS as Record<string, string>)[model] ?? model;
      expect([model, page.paths![0]!.race!.ambientVehicle]).toEqual([model, played]);
      expect([model, ambientCarEntities(page).map((c) => c.entity.model)]).toEqual([model, [played, played]]);
    }
  });

  it("keeps its host's ground under a floor, and what stands on it", () => {
    const t = newTerrain(64, 2);
    // Ground a hand over a floor's top and in it: this build keeps it under the floor, that host's didn't.
    const made = makeMap([], [[-20, 1, -20]]);
    const floor = { kind: 'block', id: 'floor', position: [0, 0, 0], size: [12, 0.3, 12], yaw: 0, material: null, tint: null, behaviour: 'solid' } as unknown as MapEntity;
    const host: MapDocument = { ...made, terrain: { ...t, heights: t.heights.map(() => Math.round((0.4 - t.baseY) * 100)) }, entities: [...made.entities, floor, prop('kit.crate.wood', [9, 0.4, 0])] };
    const page = sent(host);
    expect(page.terrain).toEqual(host.terrain);
    const places = (m: MapDocument) => m.entities.map((e) => [e.id, e.position]);
    expect(places(page)).toEqual(places(host));
    // (A map's file: worked out by the build that plays it.)
    expect(sent(host, false).terrain!.heights).not.toEqual(host.terrain!.heights);
  });

  it("control: a map's file plays the replacements, as before", () => {
    const file = sent(olderHosts(), false);
    expect(file.entities.filter((e) => e.kind === 'prop' && (propAlias(e.model) || NATURE_PLAYED_AS.has(e.model)))).toEqual([]);
    expect(file.classicStructure.tiles.filter((t) => TILE_ALIASES.has(t.tile))).toEqual([]);
  });
});
