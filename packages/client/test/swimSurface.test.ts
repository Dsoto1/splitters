/**
 * People's swimming (the owner, 2027-01-02; movement.ts, MoveEnv.floats): still near the surface, crouch dives, a hop a
 * press, and a held jump rises from deep water exactly as it did. Bots swim as they always did.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_CROUCH, BUTTON_JUMP, BUTTON_SPRINT, DEFAULT_DEATHMATCH_RULES, PhysicsWorld, environmentShapes, initPhysics, mapLiquids, mapTerrainMesh, type MapDocument, type PlayerInput, type PlayerSnapshot, type PrivateState } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { LocalPlayer } from '../src/game/prediction.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const TOP = -0.5;
const block = (id: string, position: number[], size: number[]) => ({ id, kind: 'block', position, size, yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8 }) as never;

/** A sea 9.5 m deep from x = 0 on, with a quay half a metre over it before that. */
function sea(): MapDocument {
  const map = makeMap([], [[-10, 0, 0], [-15, 0, 5]]);
  map.entities.push(block('bank', [-10, -12, 0], [20, 12, 40]), block('bed', [30, TOP - 10.5, 0], [60, 1, 40]));
  map.entities.push({ id: 'sea', kind: 'water', position: [30, TOP - 9.5, 0], size: [60, 9.5, 40], liquid: 'water' } as never);
  return map as MapDocument;
}

type Keys = { buttons?: number; forward?: number; yaw?: number };

/** A swimmer's way from `pos`; `bot`: with what a bot's step is given (MoveEnv without `floats`). */
function swim(pos: [number, number, number], size: number, seconds: number, keys: (t: number) => Keys, bot = false) {
  const match = new Match(sea(), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 } as never, 1);
  if (bot) Object.defineProperty((match as unknown as { moveEnv: object }).moveEnv, 'floats', { get: () => undefined, set: () => undefined });
  const me = match.addHuman('me')!;
  for (let i = 0; i < 5; i++) match.step();
  me.size = size;
  me.move = { pos: { x: pos[0], y: pos[1], z: pos[2] }, velY: 0, grounded: false };
  const way: { x: number; y: number; v: number; grounded: boolean; stance: number }[] = [];
  for (let t = 0; t < seconds * 60; t++) {
    const k = keys(t);
    match.queueInputs(me.slot, [{ seq: me.lastSeq + 1, forward: k.forward ?? 0, right: 0, yaw: k.yaw ?? Math.PI / 2, pitch: 0, buttons: k.buttons ?? 0 }]);
    match.step();
    way.push({ x: me.move.pos.x, y: me.move.pos.y, v: me.move.velY, grounded: me.move.grounded, stance: me.move.stance ?? 0 });
  }
  match.destroy();
  return way;
}

describe('swimming', () => {
  for (const size of [0.8, 1, 1.25]) {
    it(`size ${size}: a held jump rises from 7 m down as a bot's does, tick for tick, until the chest is near the surface`, () => {
      const from: [number, number, number] = [20, TOP - 7 - 1.6 * size, 0];
      const up = () => ({ buttons: BUTTON_JUMP });
      const [now, before] = [swim(from, size, 6, up), swim(from, size, 6, up, true)];
      const near = now.findIndex((p) => TOP - (p.y + 1) < 0.35);
      expect(near).toBeGreaterThan(120);
      expect(now.slice(0, near)).toEqual(before.slice(0, near));
      // There it lies still; a bot's bobs.
      const last = now.slice(-60).map((p) => p.y);
      expect(Math.max(...last) - Math.min(...last)).toBeLessThan(0.01);
    });
  }

  it('let go deep down it sinks as it did; near the surface it comes up and lies there', () => {
    const deep: [number, number, number] = [20, TOP - 4, 0];
    expect(swim(deep, 1, 3, () => ({}))).toEqual(swim(deep, 1, 3, () => ({}), true));
    const end = swim([20, TOP - 1.9, 0], 1, 3, () => ({})).at(-1)!;
    expect(Math.abs(TOP - (end.y + 1))).toBeLessThan(0.12);
  });

  it('each press hops once, and held it does not hop again in open water', () => {
    const tops = (keys: (t: number) => Keys) => {
      const y = swim([20, TOP - 1.1, 0], 1, 6, keys).map((p) => p.y);
      return y.filter((v, i) => i > 0 && i < y.length - 1 && v > y[i - 1]! + 1e-4 && v >= y[i + 1]! && v > TOP - 0.8).length;
    };
    expect(tops((t) => ({ buttons: t >= 60 ? BUTTON_JUMP : 0 }))).toBe(1);
    expect(tops((t) => ({ buttons: t >= 60 && t % 120 < 20 ? BUTTON_JUMP : 0 }))).toBe(2);
  });

  it('jump held is no faster than let go in open water, swimming or sprinting (owner, 2027-01-02)', () => {
    for (const sprint of [0, BUTTON_SPRINT]) {
      // (From a second after setting off, past the one hop: metres a second over the next four.)
      const [free, held] = [0, BUTTON_JUMP].map((jump) => {
        const way = swim([3, TOP - 1.08, 0], 1, 5, () => ({ forward: 1, buttons: sprint | jump }));
        return (way.at(-1)!.x - way[59]!.x) / 4;
      });
      expect(free).toBeCloseTo(sprint ? 5.46 : 3.66, 1);
      expect(held).toBeCloseTo(free!, 2);
    }
  });

  it('nor does pressing jump again and again gain any (owner, 2027-01-02: hopping was faster than swimming)', () => {
    for (const sprint of [0, BUTTON_SPRINT]) {
      const pace = (jump: (t: number) => boolean) => {
        const way = swim([3, TOP - 1.08, 0], 1, 6, (t) => ({ forward: 1, buttons: sprint | (jump(t) ? BUTTON_JUMP : 0) }));
        return (way.at(-1)!.x - way[59]!.x) / 5;
      };
      const free = pace(() => false);
      for (const every of [36, 18, 6]) expect(Math.abs(pace((t) => t % every < every / 2) / free - 1)).toBeLessThan(0.02);
    }
  });

  it('a hop at a quay close ahead goes at a jump\'s pace, one out in open water at the swim\'s', () => {
    // (Lying still first, then half a second forward with jump pressed: its fastest tick, m/s.)
    const pace = (x: number) => {
      const way = swim([x, TOP - 1.08, 0], 1, 1, (t) => (t < 30 ? {} : { forward: 1, yaw: -Math.PI / 2, buttons: BUTTON_JUMP }));
      return Math.max(...way.slice(1).map((w, i) => (way[i]!.x - w.x) * 60));
    };
    expect(pace(2)).toBeGreaterThan(4.5);
    expect(pace(12)).toBeLessThan(3.75);
  });

  it('a dive goes straight down from the surface, stretched out, and ends crouched on the bed', () => {
    const way = swim([20, TOP - 1.08, 0], 1, 8, (t) => ({ buttons: t >= 30 ? BUTTON_CROUCH : 0 })).slice(30);
    // (Crouching tucks the legs up, as a jump over a sill wants it: at the surface that threw the feet up 0.6 m, out of the water.)
    for (let i = 1; i < 120; i++) {
      expect(way[i]!.y).toBeLessThan(way[i - 1]!.y);
      expect(way[i]!.stance).toBe(0);
    }
    expect(way.at(-1)).toMatchObject({ grounded: true, stance: 1 });
  });

  it('crouch held, a fast fall in or a throw up out of the water keeps the drag it had', () => {
    const match = new Match(sea(), DEFAULT_DEATHMATCH_RULES, 1);
    const me = match.addHuman('me')!;
    for (let i = 0; i < 5; i++) match.step();
    for (const velY of [-14, 14]) {
      me.move = { pos: { x: 20, y: TOP - 4, z: 0 }, velY, grounded: false };
      match.queueInputs(me.slot, [{ seq: me.lastSeq + 1, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: BUTTON_CROUCH }]);
      match.step();
      expect(Math.abs(me.move.velY)).toBeGreaterThan(11);
      expect(Math.abs(me.move.velY)).toBeLessThan(13);
    }
    match.destroy();
  });

  it('jump held at a quay gets everybody out of the water, and no hop follows ashore', () => {
    for (const size of [0.8, 1, 1.25]) {
      const way = swim([2, TOP - 1, 0], size, 3, () => ({ buttons: BUTTON_JUMP, forward: 1, yaw: -Math.PI / 2 }));
      const ashore = way.findIndex((p) => p.grounded && p.y > -0.05);
      expect(ashore, `size ${size}`).toBeGreaterThan(0);
      expect(ashore / 60, `size ${size}`).toBeLessThan(1.6);
      expect(Math.max(...way.slice(ashore).map((p) => p.y)), `size ${size}`).toBeLessThan(0.1);
    }
  });

  for (const latency of [6, 12]) {
    it(`the page swims as its host does: floating, diving, hopping and climbing out, ${Math.round((latency * 2000) / 60)} ms there and back`, () => {
      const map = sea();
      const match = new Match(map, DEFAULT_DEATHMATCH_RULES, 1);
      const me = match.addHuman('me')!;
      const local = new LocalPlayer(new PhysicsWorld(match.geometry, mapTerrainMesh(map), environmentShapes(map)));
      local.liquids = mapLiquids(map.entities);
      const snap = (): PlayerSnapshot => match.playerSnapshots().find((p) => p.s === me.slot)!;
      match.step();
      me.move = { ...me.move, pos: { x: 14, y: TOP - 1, z: 0 }, velY: 0, grounded: false };
      match.step();
      local.reconcile(snap(), 0, match.privateState(me.slot));
      const toServer: { at: number; input: PlayerInput }[] = [];
      const toClient: { at: number; snap: PlayerSnapshot; ack: number; priv: PrivateState | undefined }[] = [];
      const page = new Map<number, number[]>();
      const host = new Map<number, number[]>();
      const at = (p: { x: number; y: number; z: number }) => [p.x, p.y, p.z];
      const keys = (t: number) => (t < 90 ? 0 : t < 200 ? BUTTON_CROUCH : t < 380 ? BUTTON_JUMP : t < 500 ? (t % 40 < 8 ? BUTTON_JUMP : BUTTON_SPRINT) : BUTTON_JUMP);
      let out = false;
      for (let t = 0; t < 900; t++) {
        const { input } = local.tick({ forward: t > 380 ? 1 : 0, right: 0, buttons: keys(t) }, -Math.PI / 2, 0, 0, 0);
        page.set(input.seq, at(local.state.pos));
        toServer.push({ at: t + latency, input });
        while (toServer.length && toServer[0]!.at <= t) match.queueInputs(me.slot, [toServer.shift()!.input]);
        match.step();
        host.set(me.lastSeq, at(me.move.pos));
        out ||= me.move.grounded && me.move.pos.y > -0.05;
        if (t % 2 === 0) toClient.push({ at: t + latency, snap: snap(), ack: me.lastSeq, priv: match.privateState(me.slot) });
        while (toClient.length && toClient[0]!.at <= t) {
          const s = toClient.shift()!;
          local.reconcile(s.snap, s.ack, s.priv);
        }
      }
      expect(out).toBe(true);
      const both = [...host].filter(([seq]) => seq > 2 * latency + 4 && page.has(seq));
      expect(both.length).toBeGreaterThan(700);
      const off = both.filter(([seq, p]) => Math.hypot(...p.map((v, i) => v - page.get(seq)![i]!)) > 0.01);
      expect(off.slice(0, 3)).toEqual([]);
      match.destroy();
    });
  }
});
