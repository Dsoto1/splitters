// CQ01-PROJ-SHOT evidence (lane B weapons; measurement only): each projectile gun fired once by a player 20 m from a bot
// of the other side; what the match's own listeners do today, and with one `shot` event a discharge pushed in here.
const root = process.argv[2]!;
const S = await import(`${root}/src/index.ts`), M = await import(`${root}/src/match.ts`), H = await import(`${root}/test/helpers.ts`);
const { getWeapon, weaponCode } = await import(`${root}/src/sim/weapons.ts`), N = await import(`${root}/src/bots/notice.ts`);
await Promise.all([S.initPhysics(), M.initNavigation()]);
const tiles: unknown[] = []; for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 });
const map = H.makeMap(tiles, [[4, 0, 4]]);
let extra = false; const fireNow = M.Match.prototype.fireNow;
M.Match.prototype.fireNow = function (s: any, def: any, v: number) { const r = fireNow.call(this, s, def, v); if (extra && def.kind === 'projectile' && !def.alt) { const e = this.eyeOf(s); this.pendingEvents.push({ e: 'shot', s: s.slot, w: def.id, from: [e.x, e.y, e.z], to: [], hit: [], q: s.lastSeq }); } return r; };
function run(id: string, on: boolean) {
  extra = on; const m: any = new M.Match(map, { ...S.DEFAULT_RULES['core.tdm'], teamSizes: [1, 1], scoreLimit: 0 }, 3); const me: any = m.addHuman('me'), def = getWeapon(id); let seq = 0, ev = 0, heard = 0, range = 0, bytes = 0, reveal = false, tally = 0, fired = 0;
  for (let i = 0; i < 5; i++) m.step();
  me.weapons.set(weaponCode(def), { def, mag: Math.max(2, def.magazine), reserve: def.reserveMax, alt: def.alt?.max ?? 0 }); me.current = weaponCode(def); me.raiseTicks = 0;
  const before = m.nextProjectileId;
  for (let t = 0; t < 240; t++) { me.health = me.maxHealth; m.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: 0, pitch: 0.6, buttons: t % 80 < 60 ? 2 : 0 }]); const evs = m.step();
    for (const e of evs) if (e.e === 'shot' && e.s === me.slot) { ev++; bytes = Math.max(bytes, JSON.stringify(e).length); }
    for (const n of m.noises) if (n.shot && n.by === me.slot && n.tick === m.tick) { heard++; range = n.range; }
    if (m.lastShot.get(me.slot) !== undefined) reveal = true; }
  tally = (m.awards.tally.get(me.slot)?.shots) ?? 0;
  return { projectiles: m.nextProjectileId - before, ev, heard, range: +range.toFixed(0), reveal, tally, bytes };
}
for (const def of Object.values(S.CORE_WEAPONS) as any[]) { if (def.kind !== 'projectile' || /mount_|tank_|speeder/.test(def.id)) continue;
  const a = run(def.id, false), b = run(def.id, true); console.log(JSON.stringify({ id: def.id.slice(5), cat: def.category, every: def.fireIntervalTicks, visual: def.projectile.visual, beam: !!def.view.beam, loop: def.view.activeSound ?? null, effect: def.view.muzzle ?? null, alt: !!def.alt, today: a, withEvent: b })); }
