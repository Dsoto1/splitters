// Does anybody get through an opening that is meant to be shut, or up onto what is beside it? Bodies of three sizes walk, run, jump, tuck, crouch
// and hop at it from both sides, 48 at a time, four rounds of 8 s a side, with the game's rescue off.
//   node --experimental-transform-types --no-warnings bars.mts <map.json> <x> <z> <name>
// x, z: the middle of the opening in a wall that runs along x. Run it on an open neighbour too: there they must get through.
import { readFileSync } from 'node:fs';
const s: any = await import('../../../packages/shared/src/index.ts');
const M: any = await import('../../../packages/shared/src/match.ts');
await s.initPhysics(); await M.initNavigation();
const [file, wx, wz, out] = process.argv.slice(2) as string[];
const X = Number(wx), Z = Number(wz); // the middle of the opening, the wall's middle line
const map = s.loadMap(readFileSync(file!, 'utf8')).map;
const [JUMP, SPRINT, CROUCH] = [1, 128, 256];
const rng = s.createRng(77); const rnd: () => number = typeof rng === 'function' ? rng : () => rng.next();
for (const [size, body] of Object.entries(s.BODY_SIZES) as any) {
  const match = new M.Match(map, { ...s.rulesForMode(map, 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0 }, 1);
  match.standsInPlay = () => true;
  const HZ = s.TICK_RATE, crew: any[] = [], H = s.PLAYER.height * body.scale, R = s.PLAYER.radius * body.scale;
  for (let c; crew.length < 48 && (c = match.addHuman(`w${crew.length}`)); ) crew.push(c);
  for (let i = 0; i < HZ && match.phase !== 'playing'; i++) match.step();
  let seq = 1; const res: string[] = [];
  const hold = (c: any) => { c.size = body.scale; c.speedMul = body.speed; c.health = 100; };
  for (const from of [-1, 1]) { // from the south (outside), from the north (inside)
    let through = 0, tries = 0, top = -9;
    for (let round = 0; round < 4; round++) {
      const at = crew.map((c) => {
        for (let n = 0; n < 60; n++) {
          const p = { x: X + (rnd() - 0.5) * 3.4, y: 1.4, z: Z + from * (1.1 + rnd() * 1.8) };
          const d = match.physics.raycastWorld(p, { x: 0, y: -1, z: 0 }, 5); if (d === null) continue;
          const f = { x: p.x, y: p.y - d, z: p.z }; if (!match.physics.headroom(f, H, R)) continue;
          hold(c); c.move = { pos: { ...f, y: f.y + 0.03 }, velY: 0, grounded: true }; return true;
        }
        return false;
      });
      const gone = crew.map(() => false);
      tries += at.filter(Boolean).length;
      for (let k = 0; k < 8 * HZ; k++) {
        crew.forEach((c, i) => {
          hold(c); if (!at[i]) return;
          const p = c.move.pos, aim = X + Math.sin(k / 37 + i) * 0.9, toward = Math.atan2(aim - p.x, Z - from * 1.5 - p.z), beat = (k + i * 7) % 45, how = (i + round) % 6;
          const b = (how === 1 || how === 3 ? SPRINT : 0) | (how >= 2 && beat < 3 ? JUMP : 0) | (how === 4 && beat > 6 && beat < 30 ? CROUCH : 0) | (how === 5 ? CROUCH : 0);
          match.queueInputs(c.slot, [{ ...s.emptyInput(seq), forward: 1, right: (how === 0 ? Math.sin(k / 11) : 0), yaw: toward, buttons: b }]);
        });
        match.step(); seq++;
        crew.forEach((c, i) => { if (!at[i]) return; if ((c.move.pos.z - Z) * from < -0.75) gone[i] = true; top = Math.max(top, c.move.pos.y); });
      }
      through += gone.filter(Boolean).length;
    }
    res.push(`from the ${from < 0 ? 'south' : 'north'} ${through} of ${tries} get through, highest feet ${top.toFixed(2)} m`);
  }
  console.log(`${out}, ${size}: ${res.join('; ')}`);
}
process.exit(0);
