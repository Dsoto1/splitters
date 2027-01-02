import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_FIRE, BUTTON_JUMP, DEFAULT_DEATHMATCH_RULES, PhysicsWorld, getWeapon, initPhysics, mapLiquids, weaponCode, type GameEvent, type MapDocument, type Vec3 } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { LocalPlayer } from '../src/game/prediction.ts';

// GPT's question after WATER-FIGHT: with the shooter held at a height by the test, a guest's round was drawn up to 3.1 m short of
// the host's. Here nobody is held: the page walks, falls, swims and hops by its own prediction, the match by the inputs it gets
// `lag` ticks later, and what it answers comes back as late.

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const block = (id: string, position: number[], size: number[]) => ({ id, kind: 'block', position, size, yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8 }) as unknown as MapDocument['entities'][number];
const apart = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Plays `ticks` ticks from the bank into the water, a shot every `every`; how far apart each round's two ends are. */
function play(gun: string, lag: number): { apart: number; wet: boolean }[] {
  const map = makeMap([], [[-10, 0, 0], [-15, 0, 15]]);
  map.entities.push(block('bank', [-10, -1, 0], [20, 1, 40]), block('bed', [30, -11, 0], [60, 1, 40]), block('wall', [45, -10, 0], [0.5, 30, 40]));
  map.entities.push({ id: 'pool', kind: 'water', position: [30, -10, 0], size: [60, 9.5, 40], liquid: 'water' } as unknown as MapDocument['entities'][number]);
  const match = new Match(map, { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 });
  const me = match.addHuman('me')!;
  for (let i = 0; i < 430; i++) match.step();
  const local = new LocalPlayer(new PhysicsWorld(match.geometry));
  local.liquids = mapLiquids(map.entities);
  const def = getWeapon(gun);
  const arm = () => void (me.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: 99 } as never), (me.current = weaponCode(def)), (me.raiseTicks = 0), (me.reloadTicks = 0));
  me.move = { pos: { x: -9, y: 0, z: 0 }, velY: 0, grounded: true } as never;
  arm();
  const tell = () => structuredClone({ p: match.playerSnapshots().find((p) => p.s === me.slot)!, ack: me.lastSeq, priv: match.privateState(me.slot), tick: match.tick });
  const first = tell();
  local.reconcile(first.p, first.ack, first.priv, first.tick);
  type Input = ReturnType<LocalPlayer['tick']>['input'];
  const up: Input[][] = Array.from({ length: lag }, () => []);
  const down: ReturnType<typeof tell>[] = [];
  const pages = new Map<number, Vec3[]>();
  const hosts = new Map<number, Vec3[]>();
  const wet = new Map<number, boolean>();
  const landed: GameEvent[] = [];
  for (let t = 0; t < 420; t++) {
    const fire = t > 20 && t < 330 && t % 50 < 2;
    const { input, shot } = local.tick({ forward: 1, right: 0, buttons: (fire ? BUTTON_FIRE : 0) | (t > 150 && t % 40 < 2 ? BUTTON_JUMP : 0) }, Math.PI / 2, t % 100 < 50 ? -0.35 : 0.1, 0, 0);
    if (shot?.ends.length) pages.set(input.seq, shot.ends), wet.set(input.seq, local.eye.x > 0);
    up.push([input]);
    for (const i of up.shift() ?? []) match.queueInputs(me.slot, [i]);
    for (const e of match.step() as GameEvent[]) {
      if (e.e === 'shot' && e.s === me.slot) {
        const q = (e as { q?: number }).q!;
        hosts.set(q, e.to.map(([x, y, z]) => ({ x, y, z })));
        if (e.fl) hosts.set(q, []);
      }
      if (e.e === 'impact') landed.push(e);
    }
    for (const e of landed.splice(0)) {
      const i = e as unknown as { q?: number; to: [number, number, number] };
      if (i.q !== undefined && !hosts.get(i.q)?.length) hosts.set(i.q, [{ x: i.to[0], y: i.to[1], z: i.to[2] }]);
    }
    if (t % 50 === 30) arm();
    if (t % 2 === 0) down.push(tell());
    if (down.length > lag / 2) {
      const s = down.shift()!;
      local.reconcile(s.p, s.ack, s.priv, s.tick);
    }
  }
  match.destroy();
  const out: { apart: number; wet: boolean }[] = [];
  for (const [seq, ends] of pages) {
    const host = hosts.get(seq);
    if (host?.length === ends.length) ends.forEach((p, i) => out.push({ apart: apart(p, host[i]!), wet: wet.get(seq)! }));
  }
  return out;
}

/**
 * (Not here: a gun without an accuracy model, the Gilded Pistol and second triggers. The match widens their cone for moving and the
 * page doesn't, on land as in water, so theirs part by a few degrees: docs/verify/2027-01-02-water-and-marks.)
 */
const GUNS = ['core.pistol', 'core.revolver', 'core.rifle', 'core.shotgun', 'core.net_scattergun'];

describe('your own rounds while you walk in, swim and hop, with lag', () => {
  for (const gun of GUNS)
    it(`${gun}: drawn to where the match stops them at 0, 50, 100 and 200 ms each way`, () => {
      for (const lag of [0, 3, 6, 12]) {
        const r = play(gun, lag);
        expect(r.filter((x) => x.wet).length).toBeGreaterThan(3);
        expect(r.filter((x) => !x.wet).length).toBeGreaterThan(0);
        expect(Math.max(...r.map((x) => x.apart))).toBeLessThan(0.01);
      }
    });
});
