/** King of the Hill: each time the last bot of the side holding the hill walks off it, was it one of its side's keepers (koth.ts hillKeepers), and where were they? held.mts <seed> <map> <seconds> <bots> [there]: with `there` whoever stands on the hill counts first when keepers are picked (a trial of the cause, in this script only) */
import { readFileSync } from 'node:fs';
const root = new URL('../../../', import.meta.url).pathname;
const { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, loadMap, normalizeSetup, playableModes, rulesFromSetup }: any = await import(`${root}packages/shared/src/index.ts`);
const { Match, initNavigation }: any = await import(`${root}packages/shared/src/match.ts`);
const { readPropMesh }: any = await import(`${root}packages/server/src/propMeshes.ts`);
await Promise.all([initPhysics(), initNavigation()]);
const [seed, id, secs, bots] = [Number(process.argv[2]), process.argv[3]!, Number(process.argv[4]), Number(process.argv[5])];
const { map } = loadMap(readFileSync(`${root}maps/${id}.json`, 'utf8'));
const { rules, fill } = rulesFromSetup(normalizeSetup({ map: id, mode: 'core.koth', bots, scoreAuto: true, timeAuto: true }, playableModes(map)), map);
const m: any = new Match(map, { ...rules, scoreLimit: 0, timeLimitSeconds: 0 }, seed, { propMeshes: readPropMesh });
const dealer = new ProfileDealer(seed); for (let i = 0; i < fill; i++) m.addBot(`bot${i}`, dealer.deal(m.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
const K = m.modeLogic ?? (Object.values(m).find((x: any) => x && x.hills && 'holder' in x) as any), f = (n: number) => +n.toFixed(1);
const isOn = (h: any, p: any) => Math.hypot(h.pos.x - p.x, h.pos.z - p.z) <= h.radius && p.y > h.pos.y - 1 && p.y < h.pos.y + 3.5;
const far = (h: any, p: any) => Math.hypot(h.pos.x - p.x, h.pos.y - p.y, h.pos.z - p.z);
if (process.argv[6] === 'there') {
  const old = K.hillKeepers;
  K.hillKeepers = function () {
    old.call(this);
    const all = this.host.combatants, on = (c: any) => (isOn(this.hill, c.move.pos) ? 0 : 1);
    if (this.thereAt === this.host.tick) return this.keepers;
    this.thereAt = this.host.tick;
    for (const t of this.host.teams) {
      const side = all.call(this.host).filter((c: any) => c.faction === t.id && c.alive && c.kind === 'bot'), k = side.filter((c: any) => this.keepers.has(c.slot)).length;
      for (const c of side) this.keepers.delete(c.slot);
      side.sort((a: any, b: any) => on(a) - on(b) || a.slot - b.slot).slice(0, k).forEach((c: any) => this.keepers.add(c.slot));
    }
    return this.keepers;
  };
}
// Of the seconds a side holds it with one bot on it: with a keeper on it, and without. How long it stays held from then on, by which.
const sec = { one: 0, contested: 0, empty: 0 }; let kills = 0;
const alone = { keeper: 0, other: 0 }, off: any[] = []; let was: any = null, wasOn: any[] = [], act = -1, lastKeep: any = new Set();
for (let t = 0; t < secs * TICK_RATE; t++) {
  for (const e of m.step()) if (e.e === 'kill' && e.killer != null && e.killer !== e.victim) kills++;
  const h = K.hill, now = K.holder, C = m.combatants(), here = C.filter((c: any) => c.alive && isOn(h, c.move.pos)), keep = new Set(K.hillKeepers());
  sec[now === 'contested' ? 'contested' : now ? 'one' : 'empty'] += 1 / TICK_RATE;
  if (now && now !== 'contested' && here.length === 1) alone[keep.has(here[0].slot) ? 'keeper' : 'other'] += 1 / TICK_RATE;
  if (K.active === act && was && was !== 'contested' && now === null) {
    const g = wasOn[0];
    if (g?.alive && (g.move.grounded || g.move.climb)) {
      const side = C.filter((c: any) => c.alive && c.faction === g.faction && c !== g);
      const near = (l: any[]) => (l.length ? f(Math.min(...l.map((c: any) => far(h, c.move.pos)))) : null);
      off.push({ at: f(t / TICK_RATE), slot: g.slot, state: g.bot.state, keeper: lastKeep.has(g.slot), keepers: side.filter((c: any) => lastKeep.has(c.slot)).length, nearKeeper: near(side.filter((c: any) => lastKeep.has(c.slot))), nearMate: near(side), target: g.bot.target != null, hp: f(g.health) });
    }
  }
  if (K.active !== act) act = K.active;
  was = now; wasOn = here; lastKeep = keep;
}
console.log(JSON.stringify({ seed, id, there: process.argv[6] === 'there', kills, one: f(sec.one), contested: f(sec.contested), empty: f(sec.empty), points: [...m.teamScores().values()].reduce((a: number, b: number) => a + b, 0), alone: { keeper: f(alone.keeper), other: f(alone.other) }, off }));
process.exit(0);
