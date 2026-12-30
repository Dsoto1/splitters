// The Blast door's leaves are drawn as wide, as high and as thick as their bodies, and stand where those do (sim/scenarioDefs.ts
// doorMotion): what stops a shot is what is seen. (Its bands, chevrons and bolts stand out by 4 cm at most.)
import { expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { doorLeaves, newMapDocument, type MapEntity } from '@tiletrigger/shared';
import { ScenarioVisuals } from '../src/game/scenarioVisuals.ts';

type Door = Extract<MapEntity, { kind: 'door' }>;

it.each(['blast', 'sliding'] as const)('a %s door is drawn as thick as its body', (style) => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const e: Door = { id: 'door_1', kind: 'door', position: [3, 1, 5], yaw: 0, style, startOpen: false, locked: false, auto: false };
  const map = newMapDocument('door', new Date(0));
  map.entities.push(e);
  new ScenarioVisuals(scene).build(map.entities, map);
  const drawn = scene.meshes
    .filter((m) => /^sc_door_1_panel/.test(m.name))
    .map((m) => {
      m.computeWorldMatrix(true);
      const b = m.getBoundingInfo().boundingBox;
      return [b.centerWorld, b.extendSizeWorld].flatMap((v) => [v.x, v.y, v.z]);
    });
  const bodies = doorLeaves(e, 0).map((b) => [b.center, b.half].flatMap((v) => [v.x, v.y, v.z]));
  expect(drawn).toHaveLength(2);
  const round = (list: number[][]) => list.map((l) => l.map((v) => Math.round(v * 1000) / 1000)).sort((a, b) => a[0]! - b[0]!);
  expect(round(drawn)).toEqual(round(bodies));
  engine.dispose();
});
