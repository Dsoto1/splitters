// CQ01-RECOIL-PROJ evidence (lane B weapons; measurement only). For every hand weapon that launches a projectile, on
// either trigger: discharges the match makes, the `shot` events it sends, and what a client could count without a new
// message: projectile ids it sees for the first time in a snapshot (one every 2 ticks) that name their shooter, first
// counted one a projectile, then one a snapshot. Two aims: up into open air, and down at the floor (a round that lands
// at once). Run from packages/shared of a checkout: npx tsx cues.ts <that packages/shared> [out.json]
import { writeFileSync } from 'node:fs';
const root = process.argv[2]!;
const S = await import(`${root}/src/index.ts`), M = await import(`${root}/src/match.ts`), H = await import(`${root}/test/helpers.ts`);
const { getWeapon, weaponCode } = await import(`${root}/src/sim/weapons.ts`);
await Promise.all([S.initPhysics(), M.initNavigation()]);
const tiles: unknown[] = [];
for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 });
const map = H.makeMap(tiles, [[4, 0, 4]]);
const FIRE = 2, ALT = 32, rows: any[] = [];
let calls: { tick: number; alt: boolean }[] = [], now = 0;
const fireNow = M.Match.prototype.fireNow;
M.Match.prototype.fireNow = function (s: any, def: any, v: number) { if (def.kind === 'projectile') calls.push({ tick: now, alt: !!def.alt }); return fireNow.call(this, s, def, v); };
function run(id: string, alt: boolean, pitch: number, hold: boolean) {
  const m = new M.Match(map, { ...S.DEFAULT_RULES['core.tdm'], teamSizes: [1, 1], scoreLimit: 0 }, 3);
  const me = m.addHuman('me')!, def = getWeapon(id); let seq = 0;
  for (let i = 0; i < 5; i++) m.step();
  const w = { def, mag: def.magazine, reserve: def.reserveMax, alt: def.alt?.max ?? 0 };
  me.weapons.set(weaponCode(def), w); me.current = weaponCode(def); me.raiseTicks = 0;
  calls = []; const seen = new Set<number>(); let evs: any[] = [], shots = 0, perId = 0, perSnap = 0, unnamed = 0, late = 0;
  const every = Math.max(def.fireIntervalTicks, def.alt?.fireIntervalTicks ?? 0);
  for (let t = 0; t < 600; t++) {
    now = t; me.health = me.maxHealth; w.mag = Math.max(w.mag, Math.min(def.magazine, 2)); w.reserve = def.reserveMax; if (def.alt) w.alt = def.alt.max ?? 0;
    const down = hold || t % (every + 14) < 2;
    m.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: 0, pitch, buttons: t < 540 && down ? (alt ? ALT : FIRE) : 0 }]);
    evs.push(...m.step());
    if (m.tick % 2) continue;
    const s = m.snapshot(evs); shots += evs.filter((e) => e.e === 'shot' && e.s === me.slot).length; evs = [];
    let fresh = 0;
    for (const p of s.pr ?? []) if (!seen.has(p[0])) { seen.add(p[0]); if (p[5] === me.slot) fresh++; else unnamed++; }
    perId += fresh; if (fresh) perSnap++;
  }
  return { discharges: calls.length, shots, perId, perSnap, unnamed };
}
for (const def of Object.values(S.CORE_WEAPONS) as any[]) for (const alt of [false, true]) {
  const trig = alt ? def.alt : def; if (!trig || (alt ? !def.alt.projectile : def.kind !== 'projectile') || /mount_|tank_|speeder/.test(def.id)) continue;
  for (const [aim, pitch] of [['open air', 0.6], ['at the floor', -1.5]] as const) {
    let r = run(def.id, alt, pitch, true); if (r.discharges < 4) r = run(def.id, alt, pitch, false); rows.push({ id: def.id, trigger: alt ? 'second' : 'main', pellets: trig.pellets ?? 1, every: trig.fireIntervalTicks, aim, ...r });
  }
}
for (const r of rows) console.log([r.id, r.trigger, `x${r.pellets}`, r.aim, 'discharges', r.discharges, 'shot events', r.shots, 'one a projectile', r.perId, 'one a snapshot', r.perSnap, r.unnamed ? `(no shooter named: ${r.unnamed})` : '', r.perSnap === r.discharges ? '' : '<<'].join(' '));
if (process.argv[3]) writeFileSync(process.argv[3], JSON.stringify(rows));
