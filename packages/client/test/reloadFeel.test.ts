/**
 * RELOAD-FEEL (owner, 2026-12-29), the client's side: touch's Reload shows when a reload would do something (the
 * weapon as it is fitted, either hand), and the finish sound plays when a reload finishes, never when it is broken off
 * or a waiting gun gives up its turn. The match's own rules: shared/test/reloadStages.test.ts, akimbo.test.ts.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CORE_WEAPONS, BUTTON_ALT, BUTTON_FIRE, BUTTON_MELEE, BUTTON_RELOAD, BUTTON_SPRINT, BUTTON_USE, DEFAULT_DEATHMATCH_RULES, PhysicsWorld, getWeapon, initPhysics, setAkimboReady, weaponCode } from '@tiletrigger/shared';
import { Match, initNavigation, type Combatant } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import type { AudioSystem } from '../src/audio/audio.ts';
import { LocalPlayer } from '../src/game/prediction.ts';
import { GameSession } from '../src/game/session.ts';
import { reloadShown } from '../src/game/reloadShown.ts';
import { reloadVoice } from '../src/game/reloadSounds.ts';
import { SessionAudio } from '../src/game/sessionAudio.ts';

beforeAll(async () => {
  await Promise.all([initPhysics(), initNavigation()]);
  setAkimboReady(true);
});
afterAll(() => setAkimboReady());

const RIFLE = 'core.rifle';
const PISTOL = 'core.pistol';
const FINISH = ['reload.end.b', 'foley.25'];

/** Host, prediction and the player's own sounds, frame by frame. */
function play(id: string, o: { mags: [number, number?]; reserve: number }) {
  const match = new Match(makeMap([{ id: 'room', tile: 'core.room_large', x: 0, y: 0, z: 0, rotation: 0 }], [[0, 0, 0]]), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 });
  const me = match.addHuman('me')!;
  match.step();
  const def = getWeapon(id);
  const w = { def, mag: o.mags[0], reserve: o.reserve, alt: 0 };
  me.weapons.set(weaponCode(def), w);
  me.current = weaponCode(def);
  me.raiseTicks = 0;
  if (o.mags[1] !== undefined) {
    (match as unknown as { makePair(c: Combatant, w: unknown, mag: number): void }).makePair(me, w, o.mags[1]);
    me.fireCooldown2 = 0;
  }
  match.step();
  const local = new LocalPlayer(new PhysicsWorld(match.geometry));
  const snap = () => match.playerSnapshots().find((p) => p.s === me.slot)!;
  local.reconcile(snap(), me.lastSeq, match.privateState(me.slot));
  (local as unknown as { fireCooldown2: number }).fireCooldown2 = 0;
  const heard: string[] = [];
  /** The ticks they came on. */
  const at: number[] = [];
  let t = 0;
  const audio = new SessionAudio({ play: (s: string) => (heard.push(s), at.push(t), undefined) } as unknown as AudioSystem, () => me.slot);
  audio.localWeapon(local);
  heard.length = at.length = 0;
  const step = (n: number, buttons = 0, weapon = 0, forward = 0): void => {
    for (let i = 0; i < n; i++) {
      const { input } = local.tick({ forward, right: 0, buttons }, 0, 0, weapon, 0);
      match.queueInputs(me.slot, [input]);
      match.step();
      local.reconcile(snap(), me.lastSeq, match.privateState(me.slot));
      audio.localWeapon(local);
      t++;
    }
  };
  /** The finish sounds: a rifle's or pistol's after an empty reload and after a tactical one, and the plain one. */
  const ends = () => heard.filter((s) => s === 'reload.end.b' || s === 'foley.25').length;
  const starts = () => heard.filter((s) => s === (def.view.reloadSound ?? 'reload.start')).length;
  return { match, me, w, local, step, ends, starts, heard, at };
}

describe("touch's Reload button", () => {
  /** What the session tells the touch controls about Reload, with `gun` in hand. */
  const shown = (id: string, o: { mag: number; reserve: number; ext?: boolean; unchambered?: boolean; off?: number; others?: boolean }) => {
    const local = new LocalPlayer(new PhysicsWorld([]));
    const code = weaponCode(getWeapon(id));
    local.alive = true;
    local.held = code;
    local.inventory.set(code, [o.mag, o.reserve, 0, 0]);
    if (o.others) local.inventory.set(weaponCode(getWeapon(PISTOL)), [12, 60, 0, 0]);
    if (o.ext) local.picks = () => ({ [`${id}-mg`]: 'extmag' });
    if (o.unchambered) (local as unknown as { unchambered: Set<number> }).unchambered.add(code);
    if (o.off !== undefined) local.offs.set(code, { mag: o.off, unchambered: false, away: false });
    const session = Object.create(GameSession.prototype, { hud: { value: { emp: { out: false } } } }) as { touchContext(l: LocalPlayer): { reload: boolean; plant?: boolean } };
    return { ...session.touchContext(local), magazine: local.weapon!.magazine };
  };

  it('30 of 45 with an extended magazine and spare ammunition: shown', () => {
    expect(shown(RIFLE, { mag: 30, reserve: 60, ext: true })).toMatchObject({ magazine: 45, reload: true });
    expect(shown(RIFLE, { mag: 45, reserve: 60, ext: true }).reload).toBe(false);
  });
  it('only the chambering left and nothing in reserve: shown', () => {
    expect(shown(RIFLE, { mag: 30, reserve: 0, unchambered: true }).reload).toBe(true);
    expect(shown(RIFLE, { mag: 12, reserve: 0 }).reload).toBe(false);
  });
  it('either gun of a pair', () => {
    expect(shown(PISTOL, { mag: getWeapon(PISTOL).magazine, reserve: 60, off: 2 }).reload).toBe(true);
    expect(shown(PISTOL, { mag: getWeapon(PISTOL).magazine, reserve: 60, off: getWeapon(PISTOL).magazine }).reload).toBe(false);
  });
  it('a shield reads Plant with another weapon to hold', () => {
    expect(shown('core.riot_shield', { mag: 0, reserve: 0, others: true })).toMatchObject({ reload: true, plant: true });
    expect(shown('core.riot_shield', { mag: 0, reserve: 0 })).toMatchObject({ reload: false, plant: false });
  });
});

describe('the finish sound', () => {
  it('plays once when a reload finishes', () => {
    const s = play(RIFLE, { mags: [10], reserve: 60 });
    s.step(1, BUTTON_RELOAD);
    s.step(90);
    expect([s.w.mag, s.ends()]).toEqual([30, 1]);
  });
  for (const [name, act] of [
    ['a sprint', (s: ReturnType<typeof play>) => s.step(1, BUTTON_SPRINT, 0, 1)],
    ['use', (s: ReturnType<typeof play>) => s.step(1, BUTTON_USE)],
    ['a melee', (s: ReturnType<typeof play>) => s.step(1, BUTTON_MELEE)],
    ['a shot', (s: ReturnType<typeof play>) => s.step(1, BUTTON_FIRE)],
  ] as const) it(`not when ${name} breaks it off`, () => {
    const s = play(RIFLE, { mags: [10], reserve: 60 });
    s.step(1, BUTTON_RELOAD);
    s.step(10);
    act(s);
    s.step(5);
    expect([s.local.reloadTicks, s.ends()]).toEqual([0, 0]);
  });

  it('a pair: the emptier gun first; the waiting one fired gives up its turn, and only the reload that finishes is heard', () => {
    // The second gun is the emptier: it goes first, the first gun waits and fires.
    const s = play(PISTOL, { mags: [5, 2], reserve: 60 });
    s.step(1, BUTTON_RELOAD);
    s.step(5);
    expect(s.local.pairReloading()).toEqual([false, true]);
    s.step(1, BUTTON_FIRE);
    s.step(3);
    expect([s.local.reload, s.w.mag, s.ends()]).toEqual([null, 4, 0]);
    s.step(300);
    expect([s.local.offs.get(s.local.held)!.mag, s.w.mag, s.ends()]).toEqual([getWeapon(PISTOL).magazine, 4, 1]);
  });
  it('a pair the other way round: the first gun reloads, the second waits and fires', () => {
    const s = play(PISTOL, { mags: [2, 5], reserve: 60 });
    s.step(1, BUTTON_RELOAD);
    s.step(5);
    expect(s.local.pairReloading()).toEqual([true, false]);
    s.step(1, BUTTON_ALT);
    s.step(3);
    expect([s.local.reload2, s.local.offs.get(s.local.held)!.mag, s.ends()]).toEqual([null, 4, 0]);
  });
  it('the start sound comes with each gun\'s own turn, not while it waits', () => {
    const s = play(PISTOL, { mags: [5, 2], reserve: 60 });
    s.step(1, BUTTON_RELOAD);
    s.step(5);
    expect(s.starts()).toBe(1);
    s.step(400);
    expect([s.starts(), s.ends()]).toEqual([2, 2]);
  });

  it("a further player on the shared screen: the same, their own", () => {
    const s = play(RIFLE, { mags: [10], reserve: 60 });
    const heard: string[] = [];
    const audio = new SessionAudio({ play: (id: string) => void heard.push(id) } as unknown as AudioSystem, () => 9);
    const seat = audio.seat(() => s.me.slot, () => ({ x: 0, y: 1.6, z: 0 }));
    seat.weapon(s.local);
    heard.length = 0;
    const step = (n: number, b = 0, forward = 0) => {
      for (let i = 0; i < n; i++) {
        s.step(1, b, 0, forward);
        seat.weapon(s.local);
      }
    };
    step(1, BUTTON_RELOAD);
    step(10);
    step(1, BUTTON_SPRINT, 1);
    step(5);
    expect(heard.filter((h) => FINISH.includes(h))).toEqual([]);
    step(40);
    step(1, BUTTON_RELOAD);
    step(110);
    expect([heard.filter((h) => FINISH.includes(h)).length, s.w.mag]).toEqual([1, 30]);
  });

  it("somebody else's reload is as today: nothing of it is sent to the others, so nothing of it is heard", () => {
    const s = play(RIFLE, { mags: [10], reserve: 60 });
    const pub = () => {
      const { ...p } = s.match.playerSnapshots().find((q) => q.s === s.me.slot)!;
      return JSON.stringify(p);
    };
    s.step(2);
    const before = pub();
    s.step(1, BUTTON_RELOAD);
    s.step(5);
    expect([s.me.reloadTicks > 0, pub()]).toEqual([true, before]);
  });
});

describe('a sound for each stage, when it happens', () => {
  const run = (id: string, mags: [number, number?], reserve = 60) => {
    const s = play(id, { mags, reserve });
    s.step(1, BUTTON_RELOAD);
    s.step(300);
    return s.heard.map((h, i) => [h, s.at[i]! - s.at[0]!]);
  };
  it('a tactical reload: the old magazine, the new one the moment it is in, and only the hands settling at the end', () => {
    expect(run(RIFLE, [10])).toEqual([['reload.ak', 0], ['reload.end', 59], ['foley.25', 84]]);
  });
  it('an empty one: the bolt in the chambering, the cocked gun at its end; a pistol its slide', () => {
    expect(run(RIFLE, [0])).toEqual([['reload.ak', 0], ['reload.end', 76], ['reload.bolt', 85], ['reload.end.b', 108]]);
    expect(run(PISTOL, [0]).map((x) => x[0])).toEqual(['reload.start', 'reload.end', 'reload.tt33', 'reload.end.b']);
  });
  it('taken up again with only the chambering left: the bolt and the finish, no magazine', () => {
    const s = play(RIFLE, { mags: [0], reserve: 30 });
    s.step(1, BUTTON_RELOAD);
    s.step(80);
    s.step(1, BUTTON_SPRINT, 0, 1);
    s.step(40);
    s.heard.length = 0;
    s.step(1, BUTTON_RELOAD);
    s.step(60);
    expect(s.heard).toEqual(['reload.bolt', 'reload.end.b']);
  });
  it('a shotgun: a shell for each, one finish', () => {
    expect(run('core.shotgun', [2]).map((x) => x[0])).toEqual(['fire.shotgun.pump', 'reload.shell', 'reload.shell', 'reload.shell', 'reload.shell', 'reload.end']);
  });
  it('a weapon without stages of its own, and those with neither magazine nor bolt: as before, a start and a finish', () => {
    expect(run('core.launcher', [1], 8).map((x) => x[0])).toEqual(['reload.start', 'reload.end']);
    expect(run('core.nova6', [0]).map((x) => x[0])).toEqual(['reload.start', 'reload.end']);
    const by = (v: string) => Object.values(CORE_WEAPONS).filter((d) => d.reloadTicks > 0 && d.magazine > 0 && !d.heat && reloadVoice(d) === v).map((d) => d.id.slice(5)).sort();
    expect({ magazine: by('magazine'), shells: by('shells') }).toMatchSnapshot();
  });
});

describe('what the ammo panel shows of it', () => {
  it('an empty reload fills the bar to its notch, then the chambering; broken off there it stands, orange, until it is done', () => {
    const s = play(RIFLE, { mags: [0], reserve: 30 });
    expect(reloadShown(s.local)).toBeNull();
    s.step(1, BUTTON_RELOAD);
    const mark = 76 / 108;
    expect(reloadShown(s.local)).toMatchObject({ main: true, off: false, mark, fill: 0 });
    s.step(54);
    expect(reloadShown(s.local)!.fill).toBeCloseTo(0.5);
    s.step(26);
    expect(reloadShown(s.local)!.fill).toBeCloseTo(80 / 108);
    s.step(1, BUTTON_SPRINT, 0, 1);
    s.step(60);
    expect([s.w.mag, s.local.reloadTicks, { ...reloadShown(s.local)! }]).toEqual([30, 0, { main: true, off: false, mark, fill: mark }]);
    s.step(1, BUTTON_RELOAD);
    s.step(16);
    expect(reloadShown(s.local)!.fill).toBeCloseTo(mark + (1 - mark) / 2);
    s.step(20);
    expect(reloadShown(s.local)).toBeNull();
  });
  it('a tactical reload has no notch; of a pair only the gun in hand is orange', () => {
    const s = play(RIFLE, { mags: [10], reserve: 30 });
    s.step(1, BUTTON_RELOAD);
    s.step(42);
    expect(reloadShown(s.local)).toMatchObject({ main: true, mark: 1, fill: 0.5 });
    const p = play(PISTOL, { mags: [5, 2], reserve: 60 });
    p.step(1, BUTTON_RELOAD);
    p.step(5);
    expect(reloadShown(p.local)).toMatchObject({ main: false, off: true, mark: 1 });
  });
});

describe('with the host some way off, a reload runs as it does beside it', () => {
  /** What is heard and shown, the host's word `lag` ticks late each way, and a snapshot every third tick. */
  const far = (id: string, mags: number[], lag: number, o: { carriesPair?: boolean; at?: Record<number, { buttons?: number; weapon?: number; forward?: number }> } = {}) => {
    const match = new Match(makeMap([{ id: 'room', tile: 'core.room_large', x: 0, y: 0, z: 0, rotation: 0 }], [[0, 0, 0]]), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 });
    const me = match.addHuman('me')!;
    match.step();
    const def = getWeapon(id);
    const w = { def, mag: mags[0]!, reserve: 60, alt: 0 };
    me.weapons.set(weaponCode(def), w);
    me.current = weaponCode(def);
    me.raiseTicks = 0;
    const pair = (match as unknown as { makePair(c: Combatant, w: unknown, mag: number): void }).makePair.bind(match);
    if (mags[1] !== undefined) pair(me, w, mags[1]);
    if (o.carriesPair) pair(me, me.weapons.get(weaponCode(getWeapon(PISTOL))), 5);
    me.fireCooldown2 = 0;
    match.step();
    const local = new LocalPlayer(new PhysicsWorld(match.geometry));
    const snap = () => structuredClone({ p: match.playerSnapshots().find((p) => p.s === me.slot)!, ack: me.lastSeq, me: match.privateState(me.slot) });
    const first = snap();
    local.reconcile(first.p, first.ack, first.me);
    (local as unknown as { fireCooldown2: number }).fireCooldown2 = 0;
    const heard: string[] = [];
    const seen: string[] = [];
    let t = 0;
    const audio = new SessionAudio({ play: (s: string) => void heard.push(`${t} ${s}`) } as unknown as AudioSystem, () => me.slot);
    audio.localWeapon(local);
    heard.length = 0;
    const up: [number, Parameters<Match['queueInputs']>[1][number]][] = [];
    const down: [number, ReturnType<typeof snap>][] = [];
    for (; t < 260; t++) {
      const a = o.at?.[t];
      up.push([t + lag, local.tick({ forward: a?.forward ?? 0, right: 0, buttons: t === 30 ? BUTTON_RELOAD : (a?.buttons ?? 0) }, 0, 0, a?.weapon ?? 0, 0).input]);
      while (up.length && up[0]![0] <= t) match.queueInputs(me.slot, [up.shift()![1]]);
      match.step();
      if (t % 3 === 0) down.push([t + lag, snap()]);
      while (down.length && down[0]![0] <= t) {
        const s = down.shift()![1];
        local.reconcile(s.p, s.ack, s.me);
      }
      audio.localWeapon(local);
      const s = reloadShown(local);
      const [mag, reserve] = local.inventory.get(local.held)!;
      seen.push(`${local.held} ${local.offs.get(local.held)?.mag ?? '-'}|${mag}/${reserve} ${s ? `${s.off ? 'off' : 'main'} ${s.fill.toFixed(3)}` : '-'}`);
    }
    return { heard: heard.filter((s) => !s.includes('fire.pistol')), seen };
  };
  const pistol = weaponCode(getWeapon(PISTOL));
  for (const [name, id, mags, o] of [
    ['a rifle', RIFLE, [0], {}],
    ['a rifle, a pair on the back', RIFLE, [0], { carriesPair: true }],
    ['a shotgun, a pair on the back', 'core.shotgun', [3], { carriesPair: true }],
    ['a pair', PISTOL, [5, 2], {}],
    ['a pair from empty', PISTOL, [0, 0], {}],
    ['a pair, its second gun fired out of its reload', PISTOL, [5, 4], { at: { 40: { buttons: BUTTON_ALT } } }],
    ['a pair, broken off by a sprint', PISTOL, [5, 2], { at: { 60: { buttons: BUTTON_SPRINT, forward: 1 } } }],
    ['a rifle, swapped for a pair', RIFLE, [0], { carriesPair: true, at: { 60: { weapon: pistol } } }],
  ] as const) it(name, () => {
    const near = far(id, [...mags], 0, o);
    for (const lag of [3, 7]) {
      const away = far(id, [...mags], lag, o);
      expect(away.heard, `heard, ${lag} ticks away`).toEqual(near.heard);
      expect(away.seen, `shown, ${lag} ticks away`).toEqual(near.seen);
    }
  });
});
