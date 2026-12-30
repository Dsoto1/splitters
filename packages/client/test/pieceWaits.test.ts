import { expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Scene } from '@babylonjs/core/scene';
import { attachPieces } from '../src/game/gunPieces.ts';
import { CHARM_SEATS, STOCK_SEATS } from '@tiletrigger/shared/gunPieceSeats';

const gunWithBoth = Object.keys(STOCK_SEATS).find((id) => id in CHARM_SEATS)!;

it("a gun's stock that comes in before its charm isn't drawn meanwhile: it stands on no gun yet, but at the map's middle", async () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const gun = new TransformNode('gun', scene);
  CreateBox('body', { size: 1 }, scene).parent = gun;
  const go: (() => void)[] = [];
  const load = async (path: string) => {
    await new Promise<void>((r) => go.push(r));
    const node = new TransformNode(path, scene);
    CreateBox(`piece_${path}`, { size: 0.1 }, scene).parent = node;
    return node;
  };
  const on = attachPieces(gun, gunWithBoth, true, { stock: 'lightstock', charm: 'dice' }, load);
  expect(go.length).toBe(2);
  go[0]!();
  await new Promise((r) => setTimeout(r, 5));
  const waiting = scene.meshes.filter((m) => m.name.startsWith('piece_'));
  expect(waiting.length).toBe(1);
  expect(waiting.filter((m) => m.isEnabled()).map((m) => m.name)).toEqual([]);
  go[1]!();
  await on;
  expect(scene.meshes.filter((m) => m.name.startsWith('piece_'))).toEqual([]);
  const pieces = scene.getMeshByName('gun_pieces')!;
  expect([pieces.isEnabled(), pieces.renderingGroupId]).toEqual([true, 1]);
  scene.dispose();
  engine.dispose();
});
