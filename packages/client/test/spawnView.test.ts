import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SPAWN_GATE_CAP_MS, SpawnGate, nearSpawn, spawnGateLine, teamSpawns } from '../src/game/spawnView.ts';

const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

/** A structure whose model comes in (or fails) when told. */
function structure(x: number, z: number) {
  let done!: () => void;
  let fail!: () => void;
  const ready = new Promise<void>((r, j) => ((done = r), (fail = () => j(new Error('decode')))));
  return { position: [x, 0, z] as const, ready, done, fail };
}

describe('spawnView: which spawns are yours', () => {
  const entities = [
    { kind: 'spawn', position: [0, 0, 0], faction: 'red' },
    { kind: 'spawn', position: [100, 0, 0], faction: 'blue' },
    { kind: 'spawn', position: [50, 0, 50], faction: null },
    { kind: 'prop', position: [1, 0, 1] },
  ];

  it("a team's own spawns only, when it has some", () => {
    expect(teamSpawns(entities, 'red')).toEqual([[0, 0, 0]]);
  });

  it('free-for-all, or a team with none of its own: the shared ones, else every spawn', () => {
    expect(teamSpawns(entities, null)).toEqual([[50, 0, 50]]);
    expect(teamSpawns(entities, 'green')).toEqual([[50, 0, 50]]);
    expect(teamSpawns(entities.filter((e) => e.faction !== null), null)).toHaveLength(2);
    expect(teamSpawns([{ kind: 'prop' }], 'red')).toEqual([]);
  });

  it('near a spawn along the ground (height not counted)', () => {
    const spawns = [[0, 0, 0]];
    expect(nearSpawn([60, 40, 60], spawns, 90)).toBe(true);
    expect(nearSpawn([70, 0, 70], spawns, 90)).toBe(false);
  });
});

describe('SpawnGate: the start waits for the structures round your spawn', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }));
  afterEach(() => vi.useRealTimers());

  it('counts only those near your spawns, and tells each one in', async () => {
    const near = [structure(5, 5), structure(-20, 30)];
    const far = structure(400, 0);
    const seen: string[] = [];
    const gate = SpawnGate.of([...near, far], [[0, 0, 0]], (d, t) => seen.push(spawnGateLine(d, t)));
    expect(gate.state()).toEqual({ done: 0, total: 2 });
    near[1]!.done();
    await flush();
    expect(seen).toEqual(['Buildings round your spawn 1 / 2']);
    near[0]!.done();
    await flush();
    expect(gate.state()).toEqual({ done: 2, total: 2 });
    expect(seen.at(-1)).toBe('');
    await expect(gate.wait(1000, 0, () => 0)).resolves.toBe(true);
  });

  it('a structure that fails never holds the start', async () => {
    const s = structure(0, 0);
    const gate = SpawnGate.of([s], [[0, 0, 0]]);
    s.fail();
    await expect(gate.wait(SPAWN_GATE_CAP_MS, 0, () => 0)).resolves.toBe(true);
  });

  it('a slow one is let go at the cap, counted from the load\'s start', async () => {
    const s = structure(0, 0);
    const gate = SpawnGate.of([s], [[0, 0, 0]]);
    let out: boolean | null = null;
    // 30 s of the 40 s cap gone already: 10 s left.
    void gate.wait(40_000, 0, () => 30_000).then((v) => (out = v));
    await vi.advanceTimersByTimeAsync(9_000);
    expect(out).toBeNull();
    await vi.advanceTimersByTimeAsync(1_100);
    expect(out).toBe(false);
  });

  it('nothing to wait for: no spawns, or none near', async () => {
    expect(SpawnGate.of([structure(0, 0)], []).total).toBe(0);
    await expect(SpawnGate.of([], [[0, 0, 0]]).wait(1000, 0, () => 0)).resolves.toBe(true);
    expect(spawnGateLine(0, 0)).toBe('');
  });
});
