import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DOOR_STYLES, newMapDocument, type MapEntity } from '@tiletrigger/shared';
import { ScenarioVisuals } from '../src/game/scenarioVisuals.ts';

/**
 * A door, a button, a target and a breakable block are told their state in every picture. Standing still, nothing of them
 * is set again: no part's place is worked out anew, no lamp's colours are made anew (game/atRest.ts; docs/perf/2026-12-28-parts-at-rest).
 */
const engines: NullEngine[] = [];
afterEach(() => {
  vi.restoreAllMocks();
  for (const e of engines.splice(0)) e.dispose();
});

const at = (x: number) => ({ position: [x, 0, 0] as [number, number, number], yaw: 0, team: null });
const thing = (id: string, e: object): MapEntity => ({ id, ...e }) as unknown as MapEntity;
const THINGS: MapEntity[] = [
  ...[undefined, ...DOOR_STYLES].map((style, k) => thing(`door_${style ?? 'plain'}`, { ...at(k * 6), kind: 'door', ...(style ? { style } : {}), startOpen: false, locked: false, auto: true })),
  // (And of room size, one of each way of moving.)
  ...(['oak', 'painted', 'blast', 'portcullis'] as const).map((style, k) => thing(`door_room_${style}`, { ...at(-24 - k * 6), kind: 'door', style, size: 'room', startOpen: false, locked: false, auto: true })),
  thing('button', { ...at(-6), kind: 'button', label: 'Press', once: false, cooldownSeconds: 1, startEnabled: true }),
  thing('target', { ...at(-12), kind: 'target', style: 'silhouette', resetSeconds: 2 }),
  thing('block', { ...at(-18), kind: 'block', size: [2, 2, 1], material: 'core.crate_wood', tint: null, behaviour: 'breakable', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 4, health: 100 }),
];

function world() {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  let clock = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  const map = newMapDocument('rest', new Date(0));
  const first = map.entities.length;
  map.entities.push(...THINGS);
  const sv = new ScenarioVisuals(scene);
  sv.build(map.entities, map);
  const moved = new Set<string>();
  const nodes = [...scene.meshes, ...scene.transformNodes] as TransformNode[];
  for (const n of nodes) n.onAfterWorldMatrixUpdateObservable.add(() => moved.add(n.name));
  /** `pictures` pictures with everything told `state`: the parts whose place was worked out in the last of them. */
  const run = (state: readonly [number, number], pictures: number) => {
    const states = new Map(THINGS.map((_, i) => [first + i, state] as const));
    for (let k = 0; k < pictures; k++) {
      clock += 1000 / 60;
      scene.incrementRenderId();
      moved.clear();
      sv.apply(states);
      for (const n of nodes) if (!n.isDisposed()) n.computeWorldMatrix();
    }
    return [...moved];
  };
  const lamps = () => scene.materials.filter((m): m is StandardMaterial => m instanceof StandardMaterial).map((m) => [m.diffuseColor, m.emissiveColor]);
  return { run, lamps, scene };
}

describe('parts at rest', () => {
  it('shut, open and shut again: they move on the way, and rest at both ends', () => {
    const { run, lamps } = world();
    run([0, 0], 200);
    const shut = run([0, 0], 1);
    // (A target told 0 lies down; every thing here rests by now.)
    expect(shut).toEqual([]);
    const colours = lamps();
    run([0, 0], 5);
    lamps().forEach((c, i) => c.forEach((x, k) => expect(x).toBe(colours[i]![k])));
    // On the way every kind of door moves its own parts.
    const opening = run([100, 0], 3);
    for (const style of ['plain', ...DOOR_STYLES, 'room_oak', 'room_painted', 'room_blast', 'room_portcullis']) expect(opening.some((n) => n.includes(`door_${style}`)), style).toBe(true);
    run([100, 0], 600);
    expect(run([100, 0], 1)).toEqual([]);
    expect(run([0, 0], 3).length).toBeGreaterThan(10);
  });

  it('a lamp and a button still change with their state', () => {
    const { run, scene } = world();
    run([100, 0], 5);
    const before = scene.materials.filter((m): m is StandardMaterial => m instanceof StandardMaterial).map((m) => m.diffuseColor.toHexString()).join();
    run([100, 1], 2);
    const after = scene.materials.filter((m): m is StandardMaterial => m instanceof StandardMaterial).map((m) => m.diffuseColor.toHexString()).join();
    expect(after).not.toBe(before);
  });
});
