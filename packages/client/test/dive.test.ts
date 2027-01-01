import { describe, expect, it } from 'vitest';
import { BREATH_SECONDS, TICK_RATE, stepBreath } from '@tiletrigger/shared';
import { AudioSystem, UNDER_WATER_HZ } from '../src/audio/audio.ts';
import type { Ear } from '../src/audio/ears.ts';
import { DIVE, Dive } from '../src/game/dive.ts';
import { captionRule, CAPTION_RULES } from '../src/game/soundCaptions.ts';

/** A dive played at 60 frames a second: `under(t)` says where the head is at `t` seconds; what was heard and seen comes back. */
function play(seconds: number, under: (t: number) => boolean, me: { alive?: (t: number) => boolean; told?: boolean } = {}) {
  const dive = new Dive();
  const heard: { t: number; id: string; gain: number }[] = [];
  const seen: { t: number; shown: boolean; left: number; edge: number; muffled: boolean }[] = [];
  let used = 0;
  for (let i = 0; i < seconds * TICK_RATE; i++) {
    const t = i / TICK_RATE;
    used = stepBreath(used, under(t));
    for (const c of dive.step(1 / TICK_RATE, { alive: me.alive?.(t) ?? true, under: under(t), used: me.told === false ? null : used })) heard.push({ t, ...c });
    seen.push({ t, shown: dive.shown, left: dive.left, edge: dive.edge, muffled: dive.muffled });
  }
  const at = (t: number) => seen[Math.min(seen.length - 1, Math.round(t * TICK_RATE))]!;
  const of = (id: string) => heard.filter((h) => h.id === id);
  return { heard, seen, at, of };
}

describe('a dive', () => {
  it('the air shows only while the head is under, and a moment after it is out', () => {
    const d = play(12, (t) => t >= 1 && t < 6);
    expect(d.at(0.5).shown).toBe(false);
    expect(d.at(1.1).shown).toBe(true);
    expect(d.at(5.9).left).toBeCloseTo(BREATH_SECONDS - 4.9, 1);
    expect(d.at(6.3).shown).toBe(true);
    expect(d.at(6.3).left).toBeGreaterThan(d.at(5.9).left);
    expect(d.at(7).shown).toBe(false);
  });

  it('bubbles come closer together and the throat strains more often as the air runs out', () => {
    const d = play(15, () => true);
    const gaps = (id: string) => d.of(id).slice(1).map((h, i) => h.t - d.of(id)[i]!.t);
    for (const id of ['dive.bubbles', 'dive.strain']) {
      const g = gaps(id);
      expect(g.length, id).toBeGreaterThan(3);
      for (let i = 1; i < g.length; i++) expect(g[i]!, id).toBeLessThanOrEqual(g[i - 1]! + 0.02);
      expect(g.at(-1)!, id).toBeLessThan(g[0]! * 0.6);
      // Never a rattle.
      expect(g.at(-1)!, id).toBeGreaterThan(0.7);
      const loud = d.of(id).map((h) => h.gain);
      expect(loud, id).toEqual([...loud].sort((a, b) => a - b));
    }
    expect(d.of('dive.strain')[0]!.t).toBeCloseTo(DIVE.strain, 0);
    expect(d.of('dive.gasp')).toEqual([]);
  });

  it('a dark edge comes in slowly as it runs low and goes once up: no jump, no blinking', () => {
    const d = play(20, (t) => t < 14.5);
    expect(d.at(BREATH_SECONDS - DIVE.low - 0.2).edge).toBe(0);
    expect(d.at(14.4).edge).toBeGreaterThan(0.4);
    expect(Math.max(...d.seen.map((s) => s.edge))).toBeLessThanOrEqual(DIVE.edge);
    let turns = 0;
    for (let i = 2; i < d.seen.length; i++) {
      const [a, b, c] = [d.seen[i - 2]!.edge, d.seen[i - 1]!.edge, d.seen[i]!.edge];
      expect(Math.abs(c - b)).toBeLessThanOrEqual(1 / TICK_RATE + 1e-6);
      if ((b - a) * (c - b) < 0) turns++;
    }
    expect(turns).toBeLessThanOrEqual(1);
    expect(d.at(16).edge).toBe(0);
  });

  it('up after a long dive: a gasp, then breaths that calm down; after a short one a breath; after a dip nothing', () => {
    const long = play(18, (t) => t < 11);
    expect(long.of('dive.gasp').length).toBe(1);
    expect(long.of('dive.gasp')[0]!.t).toBeCloseTo(11 + DIVE.out, 1);
    const after = long.of('dive.breath');
    expect(after.length).toBe(DIVE.calm.length);
    expect(after.every((h, i) => !i || h.gain < after[i - 1]!.gain)).toBe(true);
    const short = play(9, (t) => t < 5);
    expect(short.heard.filter((h) => h.t > 5).map((h) => h.id)).toEqual(['dive.breath']);
    const dip = play(5, (t) => t < 2);
    expect(dip.heard.filter((h) => h.t > 2)).toEqual([]);
  });

  it('hops out of the water and waves over the eyes: no gasp each time, and down again cuts the calm breaths', () => {
    // Out for a tenth of a second every second.
    const d = play(12, (t) => t % 1 < 0.9);
    expect(d.of('dive.gasp').length + d.of('dive.breath').length).toBe(0);
    expect(d.seen.slice(5).every((s) => s.muffled && s.shown)).toBe(true);
    const again = play(16, (t) => t < 10 || t > 11);
    expect(again.of('dive.gasp').length).toBe(1);
    expect(again.of('dive.breath')).toEqual([]);
  });

  it('dead or watching: nothing shown or heard, and a new life starts with full lungs', () => {
    const d = play(14, () => true, { alive: (t) => t < 9 });
    expect(d.heard.every((h) => h.t < 9)).toBe(true);
    expect(d.at(9.1)).toMatchObject({ shown: false, muffled: false });
    expect(d.at(11).edge).toBe(0);
  });

  it("a host that doesn't tell your air: muffled ears, no meter and no breaths", () => {
    const d = play(6, (t) => t < 4, { told: false });
    expect(d.heard).toEqual([]);
    expect(d.seen.some((s) => s.shown || s.edge)).toBe(false);
    expect(d.at(2).muffled).toBe(true);
    expect(d.at(5).muffled).toBe(false);
  });

  it('captions say what matters: running out, and the gasp; not every bubble', () => {
    const says = (id: string) => CAPTION_RULES[captionRule(id)]?.text;
    expect(says('dive.strain')).toBe('Running out of air');
    expect(says('dive.gasp')).toBe('Gasp for air');
    expect(says('dive.bubbles')).toBeNull();
    expect(says('dive.breath')).toBeNull();
  });
});

/** Web Audio with its wires: where each source's sound goes through on its way to the speakers. */
function wired() {
  interface N { to: N[]; type?: string; frequency: { value: number }; [k: string]: unknown }
  const param = (v = 0) => ({ value: v, setValueAtTime(x: number) { this.value = x; }, setTargetAtTime(x: number) { this.value = x; }, linearRampToValueAtTime() {}, cancelScheduledValues() {} });
  const sources: N[] = [];
  const node = (): N => {
    const n: N = { to: [], gain: param(1), frequency: param(0), playbackRate: param(1), pan: param(0), Q: param(1), start() {}, stop() {}, connect(o: N) { n.to.push(o); return o; }, disconnect() { n.to.length = 0; } };
    return n;
  };
  (globalThis as { PannerNode?: unknown }).PannerNode = function PannerNode(_c: unknown, o: Record<string, number>) {
    return Object.assign(node(), { positionX: param(o.positionX), positionY: param(o.positionY), positionZ: param(o.positionZ) });
  };
  const sys = new AudioSystem();
  const master = node();
  const raw = sys as unknown as { ctx: unknown; master: unknown; buffers: Map<string, unknown[]> };
  raw.ctx = { state: 'running', currentTime: 0, sampleRate: 48000, listener: { setPosition() {}, setOrientation() {} }, createBufferSource: () => (sources.push(node()), sources.at(-1)), createGain: node, createBiquadFilter: node, createStereoPanner: node };
  raw.master = master;
  for (const id of ['footstep', 'explosion', 'vehicle.engine.car', 'ui.hit', 'dive.bubbles', 'announce.fight']) raw.buffers.set(id, [{ duration: 1 }]);
  /** The lowest low-pass on the way of the last sound to the speakers (Infinity: none), and whether it gets there. */
  const last = () => {
    let n = sources.at(-1)!;
    let hz = Infinity;
    while (n !== master) {
      if (n.type === 'lowpass') hz = Math.min(hz, n.frequency.value);
      if (!n.to[0]) return null;
      n = n.to[0];
    }
    return hz;
  };
  return { sys, last };
}
const ear = (x: number, under = false): Ear => ({ pos: { x, y: 1, z: 0 }, yaw: 0, pitch: 0, under });

describe('ears under water', () => {
  it("the world is muffled, and clear again once up; the interface's sounds and your own breath stay clear", () => {
    const { sys, last } = wired();
    sys.setListener({ x: 0, y: 1, z: 0 }, 0, 0);
    sys.play('explosion', { at: { x: 6, y: 0, z: 0 } });
    const dry = last()!;
    expect(dry).toBeGreaterThan(8000);
    sys.setUnder(true);
    sys.play('explosion', { at: { x: 6, y: 0, z: 0 } });
    expect(last()).toBe(UNDER_WATER_HZ);
    // Your own gun and steps are in the water with you.
    sys.play('footstep', {});
    expect(last()).toBe(UNDER_WATER_HZ);
    for (const id of ['ui.hit', 'dive.bubbles', 'announce.fight'] as const) {
      sys.play(id, {});
      expect(last(), id).toBeGreaterThan(8000);
    }
    sys.setUnder(false);
    sys.play('explosion', { at: { x: 6, y: 0, z: 0 } });
    expect(last()).toBe(dry);
  });

  it('a shared screen: only the one who dives hears it muffled', () => {
    const { sys, last } = wired();
    sys.setListener({ x: 0, y: 1, z: 0 }, 0, 0);
    sys.setEars([ear(100, true)]);
    sys.play('explosion', { at: { x: 3, y: 0, z: 0 } });
    expect(last()).toBeGreaterThan(8000);
    sys.play('explosion', { at: { x: 97, y: 0, z: 0 } });
    expect(last()).toBe(UNDER_WATER_HZ);
    // Their own sounds, played in the middle, are theirs too.
    sys.play('footstep', { heardAt: { x: 100, y: 1, z: 0 }, by: 3 });
    expect(last()).toBe(UNDER_WATER_HZ);
    sys.setEars([ear(100)]);
    sys.play('explosion', { at: { x: 97, y: 0, z: 0 } });
    expect(last()).toBeGreaterThan(8000);
  });

  it('a loop goes with the ears that hear it: an engine heard from under water, then from the shore', () => {
    const { sys, last } = wired();
    sys.setListener({ x: 0, y: 1, z: 0 }, 0, 0);
    sys.setEars([ear(100, true)]);
    const l = sys.loop('vehicle.engine.car', { at: { x: 90, y: 0, z: 0 } })!;
    expect(last()).toBe(UNDER_WATER_HZ);
    l.set({ at: { x: 5, y: 0, z: 0 } });
    expect(last()).toBeGreaterThan(8000);
    l.set({ at: { x: 95, y: 0, z: 0 } });
    expect(last()).toBe(UNDER_WATER_HZ);
  });
});
