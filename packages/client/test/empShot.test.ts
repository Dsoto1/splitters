/** The EMP Pulse Disruptor on its owner's page (step 3): it fires on the tick the match fires, with the charge the match uses, and never one the match doesn't. */
import { beforeAll, expect, it } from 'vitest';
import { BUTTON_FIRE, CORE_WEAPONS, DEFAULT_DEATHMATCH_RULES, PhysicsWorld, chargedEmp, initPhysics, weaponCode, type PlayerInput } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { LocalPlayer } from '../src/game/prediction.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const def = CORE_WEAPONS['core.emp']!;

function play(ticks: number, down: (t: number) => boolean, lag: number) {
  const match = new Match(makeMap([{ id: 'p', tile: 'core.platform', x: 0, y: 0, z: 0, rotation: 0 as const }], [[0, 0, 0]]), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 });
  const me = match.addHuman('me')!;
  match.step();
  me.weapons.set(weaponCode(def), { def, mag: 3, reserve: 0, alt: 0 });
  me.current = weaponCode(def);
  me.raiseTicks = 0;
  match.step();
  const local = new LocalPlayer(new PhysicsWorld(match.geometry));
  const word = () => ({ snap: structuredClone(match.playerSnapshots()[0]!), seq: me.lastSeq, own: structuredClone(match.privateState(me.slot)) });
  const words = [word()];
  const take = () => {
    const k = words.shift()!;
    local.reconcile(k.snap, k.seq, k.own);
  };
  take();
  const yours: [number, number][] = [];
  const theirs: [number, number][] = [];
  const known = new Set<number>();
  for (let t = 0; t < ticks; t++) {
    const { input, shot } = local.tick({ forward: 0, right: 0, buttons: down(t) ? BUTTON_FIRE : 0 }, 0, 0.6, 0, 0);
    if (shot) yours.push([t, chargedEmp(def, (shot.charge ?? 0) * def.charge!.maxTicks).emp!.radius]);
    match.queueInputs(me.slot, [input as PlayerInput]);
    match.step();
    for (const p of (match as unknown as { projectiles: { id: number; spec: { emp?: { radius: number } } }[] }).projectiles)
      if (!known.has(p.id)) {
        known.add(p.id);
        theirs.push([t, p.spec.emp!.radius]);
      }
    words.push(word());
    if (words.length > lag) take();
  }
  match.destroy();
  return { yours, theirs };
}

for (const lag of [0, 6, 12])
  it(`taps, half and full charges, held on too long, and more than it has: the same shots, the same reach (the word ${lag} ticks late)`, () => {
    // Each press by its length, then let go for 44 ticks; the last ones find it empty, or one charge back.
    const holds = [1, 18, 36, 80, 10, 36, 5, 400, 1, 36, 20, 300, 7];
    const down: boolean[] = [];
    for (const h of holds) down.push(...Array(h).fill(true), ...Array(44).fill(false));
    const r = play(down.length, (t) => down[t]!, lag);
    expect(r.theirs.length).toBeGreaterThan(4);
    expect(r.yours.map((y) => y[0])).toEqual(r.theirs.map((y) => y[0]));
    r.yours.forEach((y, i) => expect(y[1], `shot ${i}`).toBeCloseTo(r.theirs[i]![1], 5));
    expect(new Set(r.theirs.map((y) => y[1])).size).toBeGreaterThan(2);
  });
