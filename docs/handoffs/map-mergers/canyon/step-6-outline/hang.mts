// hang.mts <map.json>, run with tsx from packages/server: a body falls against a hard closed area's side above open ground, holding forward with or without jump; when does the game call it standing?
import { readFileSync } from 'node:fs'; const R = process.cwd() + '/../'; const S: any = await import(R + 'shared/src/index.ts'), M: any = await import(R + 'shared/src/match.ts'), V: any = await import(R + 'shared/src/sim/movement.ts'), PM: any = await import(R + 'server/src/propMeshes.ts');
await Promise.all([S.initPhysics(), M.initNavigation()]); const base = S.loadMap(readFileSync(process.argv[2]!, 'utf8')).map;
// open ground, 20 m from everything drawn here: a 10 x 10 m area from 7 m up, in the middle of the base's yard, and the same from the ground up
for (const [name, closed] of [['area from 7 m', { from: 7, to: 60 }], ['area from -5 m', { from: -5, to: 60 }], ['no area', null]] as any) {
  const map = structuredClone(base); const cx = 100, cz = 25; map.entities = map.entities.filter((e: any) => e.kind === 'spawn' || e.kind === 'flag'); map.playArea = { outline: base.playArea.outline, ...(closed ? { closed: [{ points: [[cx, cz - 5], [cx + 10, cz - 5], [cx + 10, cz + 5], [cx, cz + 5]], ...closed }] } : {}) };
  const m = new M.Match(map, { ...S.DEFAULT_DEATHMATCH_RULES }, 1, { propMeshes: PM.readPropMesh }) as any; m.step(); const ph = m.physics;
  for (const how of ['falls', 'forward', 'forward + jump', 'along + jump']) {
    const body = ph.createPlayerCollider({ x: cx - 0.6, y: 9, z: cz }); let b: any = { pos: { x: cx - 0.6, y: 9, z: cz }, velY: 0, grounded: false }; let g = 0; const at: string[] = []; let low = 9; const env = { jump: 1, scale: 1, stamina: 1 };
    for (let i = 0; i < 180; i++) { const yaw = how === 'along + jump' ? Math.PI / 2 + 0.9 : Math.PI / 2; b = V.stepMovement(ph, body, b, { seq: i, forward: how === 'falls' ? 0 : 1, right: 0, yaw, pitch: 0, buttons: V.BUTTON_SPRINT | (how.includes('jump') ? (i % 14 > 3 ? V.BUTTON_JUMP : 0) : 0) }, 1, 1 / S.TICK_RATE, 1, env); low = Math.min(low, b.pos.y); if (b.grounded && b.pos.y > 3) { g++; if (at.length < 4) at.push(`${b.pos.x.toFixed(2)},${b.pos.y.toFixed(2)},${b.pos.z.toFixed(2)}`); } }
    console.log(name, '|', how, '| ticks standing above 3 m:', g, at.join(' '), '| end', b.pos.x.toFixed(2), b.pos.y.toFixed(2), b.pos.z.toFixed(2));
  }
}
process.exit(0);
