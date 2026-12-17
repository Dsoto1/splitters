import { describe, expect, it } from 'vitest';
import { getWeapon } from '@tiletrigger/shared';
import { WindAudio, WIND_STOP_FADE, type WindPlayer } from '../src/game/windAudio.ts';

/** A fake audio system: what was played, and each loop's last settings and how it stopped. */
function fake() {
  const plays: { id: string; at?: unknown; rate?: number }[] = [];
  const loops: { id: string; rate: number; at?: unknown; stopped: boolean; fade?: number }[] = [];
  const audio: WindPlayer = {
    play: (id, o) => void plays.push({ id, at: o?.at, rate: o?.rate }),
    loop: (id, o) => {
      const l = { id, rate: o?.rate ?? 1, at: o?.at, stopped: false, fade: undefined as number | undefined };
      loops.push(l);
      return { id, get stopped() { return l.stopped; }, set: (s) => { if (s.rate !== undefined) l.rate = s.rate; if (s.at) l.at = s.at; }, stop: (f) => { l.stopped = true; l.fade = f; } };
    },
  };
  return { audio, plays, loops };
}

describe('wind-up and charge sounds (windAudio.ts)', () => {
  const lumen = getWeapon('core.lumen');
  const repulsion = getWeapon('core.repulsion');

  it('the content gives the Hyper Lumen a charge loop and the Repulsion Cannon a wind-up one-shot', () => {
    expect(lumen.view.wind?.loop).toBe(true);
    expect(lumen.view.wind?.rate?.[1]).toBeGreaterThan(lumen.view.wind!.rate![0]);
    expect(repulsion.view.wind?.sound).toBe('fire.repulsion.windup');
    expect(repulsion.view.wind?.loop).toBeFalsy();
  });

  it('a charge: one loop, pitched up with the charge, moved with the holder, cut short when it fires', () => {
    const { audio, plays, loops } = fake();
    const w = new WindAudio(audio);
    const [lo, hi] = lumen.view.wind!.rate!;
    w.update([{ key: 's3', def: lumen, f: 0.1, at: { x: 1, y: 1, z: 1 } }]);
    w.update([{ key: 's3', def: lumen, f: 0.5, at: { x: 2, y: 1, z: 1 } }]);
    w.update([{ key: 's3', def: lumen, f: 1, at: { x: 3, y: 1, z: 1 } }]);
    expect(loops).toHaveLength(1);
    expect(plays).toHaveLength(0);
    expect(loops[0]!.rate).toBeCloseTo(hi, 5);
    expect(loops[0]!.at).toEqual({ x: 3, y: 1, z: 1 });
    expect(lo).toBeLessThan(hi);
    // Released (the shot): gone from the list, the loop fades out quickly.
    w.update([]);
    expect(loops[0]!.stopped).toBe(true);
    expect(loops[0]!.fade).toBe(WIND_STOP_FADE);
    // A second charge starts a fresh loop.
    w.update([{ key: 's3', def: lumen, f: 0.2 }]);
    expect(loops).toHaveLength(2);
  });

  it('a wind-up: one wail as it starts, none while it holds, another when it starts over after a blast', () => {
    const { audio, plays, loops } = fake();
    const w = new WindAudio(audio);
    for (const f of [0.2, 0.6, 1, 1, 1]) w.update([{ key: 'me-1', def: repulsion, f }]);
    expect(plays.map((p) => p.id)).toEqual(['fire.repulsion.windup']);
    // Held through the blast: the wind-up fell back and climbs again, seen as a smaller value.
    for (const f of [0.1, 0.5, 1]) w.update([{ key: 'me-1', def: repulsion, f }]);
    expect(plays).toHaveLength(2);
    // Let go, then again: a third.
    w.update([]);
    w.update([{ key: 'me-1', def: repulsion, f: 0.3 }]);
    expect(plays).toHaveLength(3);
    expect(loops).toHaveLength(0);
  });

  it('guns without a wind sound, and switching guns mid-charge', () => {
    const { audio, plays, loops } = fake();
    const w = new WindAudio(audio);
    w.update([{ key: 's1', def: getWeapon('core.railgun'), f: 0.5 }]);
    expect(plays.length + loops.length).toBe(0);
    w.update([{ key: 's1', def: lumen, f: 0.5 }]);
    w.update([{ key: 's1', def: repulsion, f: 0.2 }]);
    expect(loops[0]!.stopped).toBe(true);
    expect(plays.map((p) => p.id)).toEqual(['fire.repulsion.windup']);
  });
});
