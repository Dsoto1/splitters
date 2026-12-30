// hill.mts: how far up a steep side does a player get, walking, holding jump and pressing it again and again?
// packages/server/node_modules/.bin/tsx docs/verify/2026-12-30-slope-jump/hill.mts [today|jump|jump+mantle|jump+mantle+creep]
// One bare hill, straight side, flat top, one player running straight at it, 20 s. The counts and every rule but `today` need trial.patch
// (git apply docs/verify/2026-12-30-slope-jump/trial.patch; never on main).
import { use } from './firm.mts';
const S: any = await import('../../../packages/shared/src/index.ts'), M: any = await import('../../../packages/shared/src/match.ts'), V: any = await import('../../../packages/shared/src/sim/movement.ts'), { TRIAL }: any = await import('../../../packages/shared/src/sim/moves.ts');
await Promise.all([S.initPhysics(), M.initNavigation()]);
const rule = process.argv[2] ?? 'today'; use(TRIAL, rule);
const MODES: Record<string, (t: number, s: any) => number> = { walk: () => 0, hold: () => 1, land: (_t, s) => (s.grounded ? 1 : 0), 'tap 5/s': (t) => (t % 12 < 3 ? 1 : 0), 'tap 8/s': (t) => (t % 8 < 3 ? 1 : 0) };
for (const deg of [40, 48, 52, 56, 60, 65, 68, 72, 76, 81, 86]) {
  const tan = Math.tan((deg * Math.PI) / 180), top = 16;
  let doc: any = { ...S.newMapDocument('Hill', new Date('2026-12-30T12:00:00Z')), terrain: S.newTerrain(80, 2, [0, 0], 'ground.meadow', 80) };
  doc = S.applyCommand(doc, { kind: 'removeTiles', tiles: doc.classicStructure.tiles }); doc = S.applyCommand(doc, { kind: 'removeEntities', entities: doc.entities });
  const a: any = new S.MapActions(doc);
  // The side is one run of ground, foot at z = 0: 2 m cells, so the last cell ends at the top's own height.
  const cells = Math.max(1, Math.round(top / (2 * tan))), peak = cells * 2 * tan;
  for (let k = 1; k <= cells; k++) a.plateau({ from: [-30, 2 * k], to: [30, 38], y: 2 * k * tan, snap: false, blend: 0 });
  a.run('s', { kind: 'addEntities', entities: [0, 5].map((x, i) => ({ id: 'spawn_' + i, kind: 'spawn', position: [x, 0, -20], yaw: 0, faction: null })) });
  const map = S.loadMap(a.exportJson()).map; const out: string[] = [];
  for (const [name, press] of Object.entries(MODES)) for (const sprint of name === 'walk' || name === 'hold' ? [false, true] : [false]) {
    const m = new M.Match(map, { ...S.DEFAULT_DEATHMATCH_RULES, scoreLimit: 0 }, 2) as any; const h = m.addHuman('p'); m.step();
    let s: any = { pos: { x: 0.37, y: 0.02, z: -6 }, velY: 0, grounded: true }, best = 0, hops = 0, mantles = 0, onSlope = 0, topAt = 0;
    if (TRIAL) TRIAL.saw = (w: string) => { if (w === 'mantle') mantles++; else hops++; };
    for (let t = 1; t <= 1200; t++) {
      const was = s; s = V.stepMovement(m.physics, h.collider, s, { seq: t, forward: 1, right: 0, yaw: 0, pitch: 0, buttons: press(t, s) | (sprint ? S.BUTTON_SPRINT ?? 0 : 0) }, 1, undefined, 1, {});
      best = Math.max(best, s.pos.y); const mid = s.pos.y > 0.4 && s.pos.y < peak - 0.3;
      if (!was.grounded && s.grounded && mid) onSlope++;
      if (s.pos.y > peak - 0.05 && s.grounded && !topAt) topAt = t;
    }
    // Let go of everything: does a body stand where it is?
    for (let t = 0; t < 60; t++) s = V.stepMovement(m.physics, h.collider, s, { seq: 1000 + t, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 }, 1, undefined, 1, {});
    out.push(`${name}${sprint ? '+run' : ''} ${best.toFixed(1)}${topAt ? ' TOP ' + (topAt / 60).toFixed(1) + 's' : ''} (j${hops} m${mantles} land${onSlope})`); m.destroy();
  }
  console.log(`${rule} ${deg} deg, top ${peak.toFixed(1)} m:`, out.join(' | '));
}
process.exit(0);
