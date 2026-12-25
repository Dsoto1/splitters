/**
 * PROTOTYPE, by hand (proto/inverter-cues): whether one can jump over a Gravity Inverter, for its three triggers. A fighter
 * runs past the device's middle at so many metres to the side and jumps so many metres before it; every take-off is tried
 * (each 20 cm). Prints, for a run and a sprint, how far to the side one must keep to get over.
 *
 *   packages/server/node_modules/.bin/tsx tools/proto/inverter-jump.ts
 */
import { BUTTON_JUMP, BUTTON_SPRINT, BUTTON_THROW, DEFAULT_DEATHMATCH_RULES, THROWABLE_DEFS, initPhysics, setInverterTrial, type PlayerInput } from '../../packages/shared/src/index.ts';
import { Match, initNavigation, type Combatant } from '../../packages/shared/src/match.ts';
import { makeMap } from '../../packages/shared/test/helpers.ts';
async function main() {
  await Promise.all([initPhysics(), initNavigation()]);
  const tiles: Parameters<typeof makeMap>[0] = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 4], [20, 0, 4]]);
  const match = new Match(map, { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 });
  const a = match.addHuman('a')!, t = match.addHuman('t')!;
  (match as any).phaseEndTick = Infinity; // (Thousands of passes in one match: its clock stands.)
  let seq = 0;
  const hold = (c: Combatant, i: Partial<PlayerInput>) => match.queueInputs(c.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: Math.PI / 2, pitch: -0.4, buttons: 0, ...i }]);
  const plant = () => {
    (match as unknown as { projectiles: any[] }).projectiles.length = 0;
    a.move = { pos: { x: 0, y: 0, z: 4 }, velY: 0, grounded: true };
    t.move = { pos: { x: 30, y: 0, z: 12 }, velY: 0, grounded: true };
    a.throwable = { kind: 'inverter', count: 1 }; a.throwCooldown = 0; delete (a as any).float; delete (t as any).float;
    for (let i = 0; i < 2; i++) { hold(a, { buttons: BUTTON_THROW }); match.step(); }
    for (let i = 0; i < 100; i++) { hold(a, {}); match.step(); }
    const mine = (match as unknown as { projectiles: any[] }).projectiles[0]; if (!mine?.stuck) throw new Error('not planted');
    a.move = { pos: { x: -3, y: 0, z: -3 }, velY: 0, grounded: true };
    return { ...mine, pos: { ...mine.pos } };
  };
  /** Past the device at `off` to the side, jumping `before` metres before its middle (null: not at all): whether it lifts them, and their fastest. */
  const pass = (mine: any, off: number, before: number | null, sprint: boolean) => {
    (match as unknown as { projectiles: any[] }).projectiles.splice(0, Infinity, { ...mine, pos: { ...mine.pos }, ticksLeft: 5000, armAt: 0 });
    delete (t as any).float;
    t.move = { pos: { x: mine.pos.x + 11, y: 0, z: mine.pos.z + off }, velY: 0, grounded: true };
    if ((match as any).phase !== 'playing' || !t.alive) throw new Error(`the match is ${(match as any).phase}, the fighter ${t.alive ? 'alive' : 'dead'}`);
    let fast = 0, was = t.move.pos.x, top = 0;
    for (let i = 0; i < 240; i++) {
      const x = mine.pos.x - t.move.pos.x;
      if (t.move.pos.y < -0.5) throw new Error('fell off the yard');
      hold(t, { forward: 1, yaw: -Math.PI / 2, pitch: 0, buttons: (sprint ? BUTTON_SPRINT : 0) | (before !== null && x >= -before && x < -before + 0.6 ? BUTTON_JUMP : 0) }); hold(a, {});
      if (match.step().some((e: any) => e.e === 'float' && !e.pop)) return { lifted: true, fast, top };
      fast = Math.max(fast, (was - t.move.pos.x) * 60); was = t.move.pos.x; top = Math.max(top, t.move.pos.y);
      if (x > 4) return { lifted: false, fast, top };
    }
    return { lifted: null, fast, top };
  };
  for (const trigger of ['today', 'circle', 'square']) {
    setInverterTrial(`cue,${trigger}`);
    const r = THROWABLE_DEFS.inverter.projectile.mine!.triggerRadius, mine = plant();
    // The control: on foot past it 5 cm outside its edge nothing happens, 5 cm inside it lifts.
    if (pass(mine, r + 0.05, null, false).lifted !== false || pass(mine, r - 0.05, null, false).lifted !== true) throw new Error('the control fails');
    for (const sprint of [false, true]) {
      let first: number | null = null, info = { fast: 0, top: 0 }, takeoff = 0;
      for (let off = 0; off <= r + 0.0001 && first === null; off += 0.05) for (let b = 0; b <= r + 2.5; b += 0.2) {
        const p = pass(mine, off, b, sprint); info = { fast: Math.max(info.fast, p.fast), top: Math.max(info.top, p.top) };
        if (p.lifted === false) { first = off; takeoff = b; break; }
      }
      console.log(`JUMP ${trigger} ${sprint ? 'sprint' : 'run'}: over it from ${first === null ? 'nowhere' : `${first.toFixed(2)} m beside the middle (jumping ${takeoff.toFixed(1)} m before it)`}; edge ${r} m; fastest ${info.fast.toFixed(1)} m/s, highest ${info.top.toFixed(2)} m`);
    }
  }
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
