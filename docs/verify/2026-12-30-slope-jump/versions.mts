// versions.mts: host and player on different versions, one with today's rule, one with the mends: what does the player see?
// The player steps every input at once and, on each snapshot (every 2 ticks, `lag` ticks old), starts from the host's answer and
// replays the rest, as prediction.ts reconcile does. Corrections under 3 cm aren't seen, up to 0.8 m are eased, over that they jump.
import { use } from './firm.mts';
const S: any = await import('../../../packages/shared/src/index.ts'), M: any = await import('../../../packages/shared/src/match.ts'), V: any = await import('../../../packages/shared/src/sim/movement.ts'), { TRIAL }: any = await import('../../../packages/shared/src/sim/moves.ts');
await Promise.all([S.initPhysics(), M.initNavigation()]);
const NEW = 'jump+mantle+creep', OWN = ['up', 'jd', 'jb', 'coy', 'mh'];
for (const deg of [35, 60, 75]) {
  const tan = Math.tan((deg * Math.PI) / 180); let doc: any = { ...S.newMapDocument('Hill', new Date('2026-12-30T12:00:00Z')), terrain: S.newTerrain(80, 2, [0, 0], 'ground.meadow', 80) };
  doc = S.applyCommand(doc, { kind: 'removeTiles', tiles: doc.classicStructure.tiles }); doc = S.applyCommand(doc, { kind: 'removeEntities', entities: doc.entities });
  const a: any = new S.MapActions(doc), cells = Math.max(1, Math.round(16 / (2 * tan)));
  for (let k = 1; k <= cells; k++) a.plateau({ from: [-30, 2 * k], to: [30, 38], y: 2 * k * tan, snap: false, blend: 0 });
  a.run('s', { kind: 'addEntities', entities: [0, 5].map((x, i) => ({ id: 'spawn_' + i, kind: 'spawn', position: [x, 0, -20], yaw: 0, faction: null })) });
  const m = new M.Match(S.loadMap(a.exportJson()).map, { ...S.DEFAULT_DEATHMATCH_RULES, scoreLimit: 0 }, 2) as any, h = m.addHuman('p'); m.step();
  for (const [who, host, me] of [['same', NEW, NEW], ['new host, old player', NEW, 'today'], ['old host, new player', 'today', NEW]] as const) for (const press of ['walk', 'hold']) for (const lag of [4, 8, 14]) {
    const step = (s: any, t: number, rule: string) => { use(TRIAL, rule); return V.stepMovement(m.physics, h.collider, s, { seq: t, forward: 1, right: 0, yaw: 0, pitch: 0, buttons: press === 'hold' ? 1 : 0 }, 1, undefined, 1, {}); };
    let hs: any = { pos: { x: 0.37, y: 0.02, z: -6 }, velY: 0, grounded: true }, ps = hs; const H = [hs], own = [ps]; let seen = 0, snaps = 0, worst = 0, top = 0, ptop = 0; const T = 480;
    for (let t = 1; t <= T; t++) {
      hs = step(hs, t, host); H[t] = hs; ps = step(ps, t, me); own[t] = ps; top = Math.max(top, hs.pos.y); ptop = Math.max(ptop, ps.pos.y);
      if (t > lag && t % 2 === 0) { const ack = t - lag; let r = { ...H[ack] }; for (const f of OWN) { delete r[f]; if (own[ack][f] !== undefined) r[f] = own[ack][f]; } for (let q = ack + 1; q <= t; q++) { r = step(r, q, me); own[q] = r; } const e = Math.hypot(r.pos.x - ps.pos.x, r.pos.y - ps.pos.y, r.pos.z - ps.pos.z); worst = Math.max(worst, e); if (e > 0.8) snaps++; else if (e >= 0.03) seen++; ps = r; }
    }
    console.log(`${deg} deg, ${press}, ${who}, round trip ${Math.round((lag * 1000) / 60)} ms: host's body up to ${top.toFixed(1)} m, on the player's screen ${ptop.toFixed(1)} m; eased corrections ${((seen * 60) / T).toFixed(1)}/s, jumps ${((snaps * 60) / T).toFixed(1)}/s, largest ${worst.toFixed(2)} m`);
  }
  m.destroy();
}
process.exit(0);
