import { describe, expect, it } from 'vitest';
import { startGate } from '../src/frontend/design/startGate.ts';

/** A map on its way: `in()` when it arrives, `lost()` when it doesn't. */
function onItsWay(name: string) {
  let done!: { in: () => void; lost: () => void };
  const loading = new Promise<void>((ok, no) => (done = { in: ok, lost: () => no(new Error('offline')) }));
  return { name, loads: 0, load() { this.loads++; return loading; }, ...done };
}
const settle = () => new Promise((r) => setTimeout(r));
function gate() {
  const said: string[] = [];
  const g = startGate<ReturnType<typeof onItsWay>>({ start: (m) => said.push(`start ${m.name}`), failed: (m) => said.push(`failed ${m.name}`) });
  return { g, said };
}

describe('Start match while its map is still loading (frontend/design/startGate.ts)', () => {
  it('starts once the map is in, once, however often it is pressed', async () => {
    const { g, said } = gate();
    const map = onItsWay('Sandgate');
    g.press(map);
    g.press(map);
    g.press(map);
    await settle();
    expect(said).toEqual([]);
    map.in();
    await settle();
    expect(said).toEqual(['start Sandgate']);
    expect(map.loads).toBe(1);
  });

  it('starts nothing once the screen was left, coming back included', async () => {
    const { g, said } = gate();
    const map = onItsWay('Sandgate');
    g.press(map);
    g.leave();
    map.in();
    await settle();
    expect(said).toEqual([]);
  });

  it('starts the last one pressed only: another map picked and started meanwhile, or the first one again', async () => {
    const { g, said } = gate();
    const [a, b] = [onItsWay('Sandgate'), onItsWay('Iron Coast')];
    g.press(a);
    g.leave();
    g.press(b);
    a.in();
    await settle();
    expect(said).toEqual([]);
    b.in();
    await settle();
    expect(said).toEqual(['start Iron Coast']);
    // Sandgate → Iron Coast → Sandgate, started at the end: the first press is long answered, the last one counts once.
    g.press(a);
    await settle();
    expect(said).toEqual(['start Iron Coast', 'start Sandgate']);
  });

  it('says so when the map does not arrive, and takes a new press after that', async () => {
    const { g, said } = gate();
    const map = onItsWay('Sandgate');
    g.press(map);
    map.lost();
    await settle();
    expect(said).toEqual(['failed Sandgate']);
    g.press(map);
    await settle();
    expect(said).toEqual(['failed Sandgate', 'failed Sandgate']);
    // Left before it failed: nobody is told about a map they no longer wait for.
    g.press(map);
    g.leave();
    await settle();
    expect(said).toHaveLength(2);
  });
});
