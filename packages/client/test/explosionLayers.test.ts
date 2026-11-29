import { describe, expect, it } from 'vitest';
import soundManifest from '../../../content/sounds.json';
import layerFile from '../../../content/explosion-layers.json';
import { DEBRIS_FROM, ExplosionVoice, NEAR_GONE, NoRepeat, SPEED_OF_SOUND, blastSize, type LayerTable } from '../src/audio/explosionLayers.ts';
import { echoImpulse } from '../src/audio/audio.ts';

const table: LayerTable = { layers: { crack: ['c1', 'c2'], body: ['b1', 'b2', 'b3'], rumble: ['r1', 'r2'], debris: ['d1'] }, trim: { c1: -6 }, skip: { c2: 0.2 } };
/** A fixed sequence of "random" numbers, then repeating. */
const seq = (...xs: number[]) => {
  let i = 0;
  return () => xs[i++ % xs.length]!;
};
const layersOf = (v: readonly { layer: string }[]) => v.map((x) => x.layer).sort();
let clock = 0;
const blast = (voice: ExplosionVoice, o: { radius?: number; dist?: number; indoors?: boolean; vehicle?: boolean; override?: string | null }) => {
  clock += 1000;
  return voice.plan({ radius: o.radius ?? 3, dist: o.dist ?? 5, indoors: o.indoors ?? false, vehicle: o.vehicle, override: o.override ?? null, now: clock });
};

describe('layered explosions', () => {
  it('sizes blasts by radius: a grenade pop small, a rocket or airstrike bomb big, a vehicle biggest', () => {
    expect(blastSize(1)).toBe(0);
    expect(blastSize(2.4)).toBeLessThan(0.25);
    expect(blastSize(4.5)).toBeGreaterThan(0.5);
    expect(blastSize(9)).toBe(1);
    expect(blastSize(1, true)).toBe(1);
  });

  it('a near grenade is crack and body, no debris; the body higher-pitched than a big blast', () => {
    const v = new ExplosionVoice(table, seq(0.1));
    const small = blast(v, { radius: 2, dist: 5 }).map((x) => ({ ...x }));
    expect(layersOf(small)).toEqual(['body', 'crack', 'rumble']);
    const big = blast(v, { radius: 6.5, dist: 5 }).map((x) => ({ ...x }));
    expect(layersOf(big)).toEqual(['body', 'crack', 'debris', 'rumble']);
    const sb = small.find((x) => x.layer === 'body')!;
    const bb = big.find((x) => x.layer === 'body')!;
    expect(sb.rate).toBeGreaterThan(bb.rate);
    expect(bb.gain).toBeGreaterThan(sb.gain);
    // The crack is the small blast's: louder against its body than a big one's.
    const ratio = (l: typeof small) => l.find((x) => x.layer === 'crack')!.gain / l.find((x) => x.layer === 'body')!.gain;
    expect(ratio(small)).toBeGreaterThan(ratio(big));
    expect(blastSize(6.5)).toBeGreaterThanOrEqual(DEBRIS_FROM);
  });

  it('far off: no crack, the rumble delayed at the speed of sound, low-passed, and louder than near', () => {
    const v = new ExplosionVoice(table, seq(0.5));
    const near = blast(v, { radius: 4.5, dist: 5 }).map((x) => ({ ...x }));
    const far = blast(v, { radius: 4.5, dist: 200 }).map((x) => ({ ...x }));
    expect(far.some((x) => x.layer === 'crack')).toBe(false);
    expect(blast(v, { radius: 4.5, dist: NEAR_GONE + 1 }).some((x) => x.layer === 'crack')).toBe(false);
    const rn = near.find((x) => x.layer === 'rumble')!;
    const rf = far.find((x) => x.layer === 'rumble')!;
    expect(rf.delay).toBeCloseTo(200 / SPEED_OF_SOUND, 5);
    expect(rn.delay).toBeCloseTo(5 / SPEED_OF_SOUND, 5);
    expect(rf.lowpass).toBeLessThan(rn.lowpass);
    expect(rf.gain).toBeGreaterThan(rn.gain);
    // Near layers aren't delayed.
    expect(near.find((x) => x.layer === 'body')!.delay).toBe(0);
  });

  it('under a roof the crack and body ring in the room echo and the rumble is quieter; outdoors no echo', () => {
    const v = new ExplosionVoice(table, seq(0.5));
    const out = blast(v, { radius: 4.5 }).map((x) => ({ ...x }));
    const inside = blast(v, { radius: 4.5, indoors: true }).map((x) => ({ ...x }));
    expect(out.every((x) => x.echo === 0)).toBe(true);
    expect(inside.find((x) => x.layer === 'body')!.echo).toBeGreaterThan(0);
    expect(inside.find((x) => x.layer === 'crack')!.echo).toBeGreaterThan(0);
    expect(inside.find((x) => x.layer === 'rumble')!.echo).toBe(0);
    expect(inside.find((x) => x.layer === 'rumble')!.gain).toBeLessThan(out.find((x) => x.layer === 'rumble')!.gain);
  });

  it("a weapon's Explosion pick is the body, at its own level and pitch; the other layers stay", () => {
    const v = new ExplosionVoice(table, seq(0.5));
    const l = blast(v, { radius: 4.5, override: 'impact.metal' });
    const body = l.find((x) => x.layer === 'body')!;
    expect(body.id).toBe('impact.metal');
    expect(body.rate).toBe(1);
    expect(body.offset).toBe(0);
    expect(l.some((x) => x.layer === 'crack')).toBe(true);
    expect(l.some((x) => x.layer === 'rumble')).toBe(true);
  });

  it('a vehicle always drops debris', () => {
    const v = new ExplosionVoice(table, seq(0.5));
    expect(blast(v, { radius: 2, vehicle: true }).some((x) => x.layer === 'debris')).toBe(true);
  });

  it('trims and skips each take as the table says', () => {
    const v = new ExplosionVoice(table, seq(0));
    const a = blast(v, { radius: 2 }).find((x) => x.layer === 'crack')!;
    expect(a.id).toBe('c1');
    const b = blast(v, { radius: 2 }).find((x) => x.layer === 'crack')!;
    expect(b.id).toBe('c2');
    expect(b.offset).toBe(0.2);
  });

  it('never picks the same recording twice running', () => {
    for (const r of [seq(0), seq(0.99), seq(0.5, 0.5, 0.1, 0.9), Math.random]) {
      const p = new NoRepeat(['a', 'b', 'c'], r);
      let last = '';
      for (let i = 0; i < 200; i++) {
        const id = p.pick()!;
        expect(['a', 'b', 'c']).toContain(id);
        expect(id).not.toBe(last);
        last = id;
      }
    }
    expect(new NoRepeat(['only']).pick()).toBe('only');
    expect(new NoRepeat([]).pick()).toBeNull();
    // Over many picks every recording is heard.
    const p = new NoRepeat(['a', 'b', 'c', 'd']);
    const seen = new Set(Array.from({ length: 100 }, () => p.pick()));
    expect(seen.size).toBe(4);
  });

  it('a burst of blasts (an airstrike) keeps only the body past the third, sparing voices', () => {
    const v = new ExplosionVoice(table, seq(0.5));
    const counts = [0, 40, 80, 120].map((t) => v.plan({ radius: 4.5, dist: 10, indoors: false, override: null, now: 1e7 + t }).length);
    expect(counts.slice(0, 3).every((n) => n > 1)).toBe(true);
    expect(counts[3]).toBe(1);
    expect(v.plan({ radius: 4.5, dist: 10, indoors: false, override: null, now: 1e7 + 1000 }).length).toBeGreaterThan(1);
  });

  it('reuses its plan: no new objects per blast', () => {
    const v = new ExplosionVoice(table, seq(0.5));
    const a = blast(v, { radius: 6 });
    const first = [...a];
    const b = blast(v, { radius: 6 });
    expect(b).toBe(a);
    for (const x of b) expect(first).toContain(x);
  });

  it("the shipped table: every id is a sound in content/sounds.json, each in one layer, and each layer has recordings", () => {
    const sounds = soundManifest.sounds as Record<string, unknown>;
    const t = layerFile as LayerTable;
    const all = Object.values(t.layers).flat();
    expect(new Set(all).size).toBe(all.length);
    for (const id of all) expect(sounds[id], id).toBeDefined();
    for (const l of ['crack', 'body', 'rumble', 'debris'] as const) expect(t.layers[l]!.length, l).toBeGreaterThan(0);
    expect(t.layers.body).toContain('explosion');
    expect(new ExplosionVoice().ids.length).toBe(all.length - (t.layers.unused?.length ?? 0));
  });

  it('the room echo is finite, decays and is deterministic', () => {
    const [l, r] = echoImpulse(48000);
    const [l2] = echoImpulse(48000);
    expect(l).toEqual(l2);
    expect(l.every(Number.isFinite) && r.every(Number.isFinite)).toBe(true);
    const energy = (x: Float32Array, a: number, b: number) => x.slice(a, b).reduce((s, v) => s + v * v, 0);
    expect(energy(l, 0, 4800)).toBeGreaterThan(energy(l, l.length - 4800, l.length) * 50);
  });
});
