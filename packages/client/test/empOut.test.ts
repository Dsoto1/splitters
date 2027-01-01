/**
 * The EMP, step 2: what it takes from a player's own display (empOut.ts). Cases named as in
 * docs/weapons/2026-12-22-group2-choices.md (E). No weapon fires one yet; the page is told as a snapshot would.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WEAPONS_BY_SLOT, weaponCode } from '@tiletrigger/shared';
import { EmpOut, mapBlips } from '../src/game/empOut.ts';
import { Hud } from '../src/game/hud.ts';
import { Minimap, type MinimapBlip } from '../src/game/minimap.ts';
import { SeatPlayer } from '../src/game/seatPlayer.ts';
import { PingBoard } from '../src/game/pings.ts';
import { uavEnemyBlips } from '../src/game/uavBlips.ts';
import { wheelEntries } from '../src/game/weaponWheel.ts';

/** A stand-in element: its classes, its children and its text are all an EmpOut touches. */
interface El {
  className: string; textContent: string; innerHTML: string; style: Record<string, string>; kids: El[]; on: Set<string>;
  classList: { contains(c: string): boolean; toggle(c: string, v: boolean): unknown; add(...c: string[]): void; remove(...c: string[]): void };
  append(...k: El[]): void;
  setAttribute(): void;
}
function el(): El {
  const on = new Set<string>();
  const kids: El[] = [];
  return {
    className: '', textContent: '', innerHTML: '', style: {} as Record<string, string>, kids, on,
    classList: { contains: (c: string) => on.has(c), toggle: (c: string, v: boolean) => (v ? on.add(c) : on.delete(c)), add: (...c: string[]) => c.forEach((x) => on.add(x)), remove: (...c: string[]) => c.forEach((x) => on.delete(x)) },
    append: (...k) => void kids.push(...k),
    setAttribute: () => undefined,
  };
}
function display() {
  vi.stubGlobal('document', { createElement: () => el() });
  const [root, box, gone] = [el(), el(), vi.fn()];
  const emp = new EmpOut(root as unknown as HTMLElement, () => box as unknown as HTMLElement, gone);
  /** The tag as it reads, all its parts, or null before there is one. */
  const tag = () => (box.kids.length ? box.kids[0]! : null);
  const words = (k: El | null): string => (k ? `${k.textContent}${k.kids.map(words).join(' ')}` : '');
  return { root, box, gone, emp, tag, words: () => words(tag()) };
}

describe('the display goes and comes back', () => {
  it('E1: told by a snapshot, gone at the next frame, with JAMMED and its countdown in that same frame', () => {
    const d = display();
    d.emp.told(undefined, 99, 0);
    d.emp.frame(0);
    expect(d.root.on.has('emp')).toBe(false);
    d.emp.told(280, 100, 1000);
    expect(d.emp.out).toBe(true);
    // One call draws all of it: nothing of the display goes before the tag stands.
    d.emp.frame(1000);
    expect(d.root.on.has('emp')).toBe(true);
    expect(d.words()).toContain('JAMMED');
    expect(d.words()).toContain('3');
    expect(d.gone).toHaveBeenCalledTimes(1);
    d.emp.frame(2100);
    expect(d.words()).toContain('2');
    expect(d.box.kids).toHaveLength(1);
  });

  it('E6: whole again with the first snapshot of the end, not a tick before; the clock alone never brings it back', () => {
    const d = display();
    d.emp.told(280, 100, 0);
    for (const t of [278, 279]) {
      d.emp.told(280, t, 0);
      d.emp.frame(0);
      expect(d.root.on.has('emp')).toBe(true);
    }
    // No snapshot for a while: the countdown stands at its end, the display stays gone.
    d.emp.frame(9000);
    expect(d.root.on.has('emp')).toBe(true);
    expect(d.emp.left(9000)).toBe(0);
    d.emp.told(280, 280, 9000);
    expect(d.emp.out).toBe(false);
    d.emp.frame(9000);
    expect(d.root.on.has('emp')).toBe(false);
  });

  it('E4: hit again half-way: 3 s from then, not one frame of it back in between', () => {
    const d = display();
    for (let t = 100; t < 340; t += 3) {
      d.emp.told(t < 160 ? 280 : 340, t, (t * 1000) / 60);
      d.emp.frame((t * 1000) / 60);
      expect(d.root.on.has('emp')).toBe(true);
    }
    expect(d.gone).toHaveBeenCalledTimes(1);
    d.emp.told(undefined, 340, 0);
    d.emp.frame(0);
    expect(d.root.on.has('emp')).toBe(false);
  });

  it('E8, E9, E10: the life, the round or the match over: no word of it any more, and it is whole at once', () => {
    const d = display();
    d.emp.told(280, 100, 0);
    d.emp.frame(0);
    // A new host's ticks start low: its silence counts all the same.
    d.emp.told(undefined, 3, 10);
    d.emp.frame(10);
    expect(d.emp.out).toBe(false);
    expect(d.root.on.has('emp')).toBe(false);
  });

  it('the countdown runs smoothly between snapshots and starts full again after a second hit', () => {
    const d = display();
    d.emp.told(280, 100, 0);
    expect(d.emp.left(0)).toBeCloseTo(3);
    expect(d.emp.left(500)).toBeCloseTo(2.5);
    d.emp.told(280, 130, 500);
    expect(d.emp.left(500)).toBeCloseTo(2.5);
    d.emp.told(340, 160, 1000);
    expect(d.emp.left(1000)).toBeCloseTo(3);
    // (Full, not more than full, when the first word of the hit before came late.)
    const late = display();
    late.emp.told(280, 160, 0);
    late.emp.told(400, 220, 1000);
    late.emp.frame(1000);
    expect(late.box.kids[0]!.kids[3]!.kids[0]!.style.width).toBe('100%');
  });
});

describe('hit markers', () => {
  type Mark = ReturnType<typeof el> & { dataset: Record<string, string>; offsetWidth: number };
  const hud = (out: boolean) => {
    const [mark, kill, part] = [0, 1, 2].map(() => ({ ...el(), dataset: {} as Record<string, string>, offsetWidth: 0 })) as [Mark, Mark, Mark];
    vi.stubGlobal('window', { setTimeout: () => 1 });
    vi.stubGlobal('clearTimeout', () => undefined);
    const h = Object.create(Hud.prototype, { hitmarker: { value: mark }, killmarker: { value: kill }, breakmarker: { value: part }, emp: { value: { out } } }) as Hud;
    return { h, mark, kill, part };
  };
  it('E1, E19: no hit marker and no kill mark while it is gone; both as always otherwise', () => {
    for (const out of [true, false]) {
      const { h, mark, kill, part } = hud(out);
      h.hit('head');
      expect(mark.on.has('on')).toBe(!out);
      h.killConfirm(2);
      expect(kill.on.has('on')).toBe(!out);
      h.armorBreak();
      expect(part.on.has('on')).toBe(!out);
    }
  });
});

describe('the maps', () => {
  function canvas() {
    const calls: string[] = [];
    const g = new Proxy({} as Record<string, unknown>, {
      get: (t, k) => (k === 'canvas' ? null : k in t ? t[k as string] : (...a: unknown[]) => void calls.push(`${String(k)}(${a.filter((x) => typeof x !== 'object').join()})`)),
      set: (t, k, v) => ((t[k as string] = v), calls.push(`${String(k)}=${String(v)}`), true),
    });
    const c = { width: 180, height: 180, hidden: false, getContext: () => g } as unknown as HTMLCanvasElement;
    return { c, take: () => calls.splice(0) };
  }
  function map() {
    const { c, take } = canvas();
    const m = new Minimap(c);
    (m as unknown as { plan: unknown }).plan = { width: 1000, height: 1000 };
    return { m, take };
  }
  // (A sign is drawn once on a canvas of its own and put down as a picture: signStamps.ts.)
  let sheet = '';
  beforeEach(() => vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({ scale: () => undefined, measureText: () => ({ width: 6, actualBoundingBoxAscent: 7 }), fillText: (t: string) => void (sheet = t) }) }) }));
  const mate: MinimapBlip = { x: 5, z: 5, color: '#3fa9ff', live: true };
  const hill: MinimapBlip = { x: 9, z: 9, color: '#fff', label: '▲' };

  it('E1, E6: the corner goes to its empty frame at once, though nobody moved, and comes back at once', () => {
    const { m, take } = map();
    m.update(0, 0, 0, [mate, hill]);
    expect(take().some((c) => c.startsWith('drawImage'))).toBe(true);
    m.out = true;
    m.update(0, 0, 0, [mate, hill]);
    const gone = take();
    expect(gone.some((c) => c.startsWith('clearRect'))).toBe(true);
    // Neither the plan, nor a dot, nor an objective, nor yourself.
    expect(gone.some((c) => c.startsWith('drawImage') || c.includes('#3fa9ff') || c.includes('#00d1ff') || c.startsWith('fillText'))).toBe(false);
    // Drawn once, however you move.
    m.update(4, 0, 1, [hill]);
    expect(take()).toEqual([]);
    m.out = false;
    m.update(4, 0, 1, [hill]);
    expect(take().some((c) => c.startsWith('drawImage'))).toBe(true);
  });

  it('E7: a corner map the player had put away stays away', () => {
    const { m, take } = map();
    m.show(false);
    take();
    m.out = true;
    m.update(0, 0, 0, [mate]);
    m.out = false;
    m.update(0, 0, 0, [mate]);
    expect(m.shown).toBe(false);
    expect(take()).toEqual([]);
  });

  it('E18, E18a to E18c: the big map keeps its plan and what stands still; live marks and your arrow go and return in one draw, however often it is opened', () => {
    const { m } = map();
    const big = canvas();
    const draw = (out: boolean) => {
      m.drawWhole(big.c, 0, 0, 0, mapBlips([mate, hill], out), !out);
      return big.take();
    };
    const you = (c: string[]) => c.some((x) => x.includes('#00d1ff'));
    const them = (c: string[]) => c.some((x) => x.includes('#3fa9ff'));
    const plan = (c: string[]) => c.filter((x) => x.startsWith('drawImage')).length === 2 && sheet === '▲';
    let c = draw(false);
    expect([you(c), them(c), plan(c)]).toEqual([true, true, true]);
    c = draw(true);
    expect([you(c), them(c), plan(c)]).toEqual([false, false, true]);
    // Shut and opened again half-way: still what it was, so nothing at all is drawn.
    expect(draw(true)).toEqual([]);
    c = draw(false);
    expect([you(c), them(c), plan(c)]).toEqual([true, true, true]);
    // Alone on the map, with no dot to change: your arrow alone makes it a new drawing.
    m.drawWhole(big.c, 0, 0, 0, [], true);
    big.take();
    m.drawWhole(big.c, 0, 0, 0, [], false);
    expect(you(big.take())).toBe(false);
    m.drawWhole(big.c, 0, 0, 0, [], true);
    expect(you(big.take())).toBe(true);
  });

  it('E2, E18d: everybody else keeps every mark', () => {
    expect(mapBlips([mate, hill], false)).toEqual([mate, hill]);
    expect(mapBlips([mate, hill], true)).toEqual([hill]);
  });

  it('E18e: the enemies a UAV shows and a ping on an enemy are live, a ping on a place stands still', () => {
    expect(uavEnemyBlips(0, [{ slot: 0, x: 0, z: 0, alive: true }, { slot: 1, x: 5, z: 5, alive: true }], () => false, () => 1).every((b) => b.live)).toBe(true);
    const board = new PingBoard();
    (board as unknown as { pings: unknown[] }).pings.push({ id: 1, from: 1, at: { x: 1, y: 0, z: 1 }, until: 9e9, target: 4 }, { id: 2, from: 1, at: { x: 2, y: 0, z: 2 }, until: 9e9 });
    expect(board.blips().map((b) => !!b.live)).toEqual([true, false]);
  });

  it('E18e, E18f, and the other places that write a live mark say so (their classes need a whole match)', () => {
    const src = (f: string) => readFileSync(fileURLToPath(new URL(`../src/game/${f}`, import.meta.url)), 'utf8');
    expect(src('modeHud.ts')).toMatch(/flagsAway\.push\(\{[^}]*live: state === FLAG_CARRIED/);
    expect(src('squadHud.ts')).toMatch(/color: SQUAD_COLOR, ring: true, live: true/);
    expect(src('session.ts')).toMatch(/const blips: MinimapBlip\[\] = shown\.map\(\(p\) => \(\{[^;]*live: true/);
  });
});

it('E1: the weapon wheel tells neither rounds nor which gun is empty', () => {
  const [a, b] = Object.values(WEAPONS_BY_SLOT).filter((w) => w.magazine > 0 && !w.heat).map(weaponCode) as [number, number];
  const inv = new Map<number, readonly [number, number, number, number]>([[a, [7, 21, 0, 0]], [b, [0, 0, 0, 0]]]);
  const shown = wheelEntries([a, b], inv, a);
  expect(shown.map((e) => [e.ammo, e.empty])).toEqual([['7 / 21', false], ['0 / 0', true]]);
  const gone = wheelEntries([a, b], inv, a, true);
  expect(gone.map((e) => [e.ammo, e.empty])).toEqual([['', false], ['', false]]);
  expect(gone.map((e) => [e.code, e.name, e.held])).toEqual(shown.map((e) => [e.code, e.name, e.held]));
});

describe('every player on the screen has their own', () => {
  const src = (f: string) => readFileSync(fileURLToPath(new URL(`../src/${f}`, import.meta.url)), 'utf8');

  it('whoever sits down in a place, or gives it back, starts whole: no snapshot would say so to an empty one', () => {
    for (const slot of [4, -1]) {
      const d = display();
      d.emp.told(280, 100, 0);
      const hud = { emp: d.emp, setTeams() {}, setModeLabel() {}, setMapName() {}, show() {} };
      const quiet = { clear() {}, reset() {}, hide() {} };
      const seat = Object.create(SeatPlayer.prototype) as Record<string, unknown>;
      const own = { seat: { slot: 2, hud, local: null }, host: { makeLocal: () => null, nameNpcs() {} }, states: new Map(), bodies: new Map() };
      for (const [k, value] of Object.entries(own)) Object.defineProperty(seat, k, { value });
      for (const k of ['weaponAsk', 'damageNumbers', 'pings', 'vehicleCam', 'wheel', 'orderWheel', 'chatWheel', 'pingWheel']) Object.defineProperty(seat, k, { value: quiet });
      (seat as unknown as SeatPlayer).seated(slot, [] as never, '', '');
      expect(d.emp.out).toBe(false);
    }
  });

  it('E1: one call a frame takes the tag, the corner map and what the maps show, first in the frame', () => {
    const d = display();
    const minimap = { out: false, update: vi.fn() };
    const hud = Object.create(Hud.prototype, { emp: { value: d.emp }, minimap: { value: minimap } }) as Hud;
    d.emp.told(280, 100, 0);
    hud.empFrame(0);
    expect([d.root.on.has('emp'), minimap.out, minimap.update.mock.calls.length]).toEqual([true, true, 1]);
    d.emp.told(undefined, 280, 3000);
    hud.empFrame(3000);
    expect([d.root.on.has('emp'), minimap.out]).toEqual([false, false]);
    expect(src('game/session.ts')).toMatch(/private drawFrame\(t0: number\): void \{\n\s*this\.hud\.empFrame\(t0\);/);
    expect(src('game/seatPlayer.ts')).toMatch(/hud\.empFrame\(now\);\n\s*this\.sounds\.jammed\(hud\.emp\.out, !!local\?\.alive\);\n\s*if \(!local \|\| this\.slot < 0\) return;/);
  });

  it('E11, E17: the first player and the further ones by the same rule, the shared map without the arrow of the one it hit', () => {
    const [session, seat] = [src('game/session.ts'), src('game/seatPlayer.ts')];
    expect(session).toMatch(/hud\.emp\.told\(msg\.me\?\.eu, msg\.tick,/);
    expect(seat).toMatch(/hud\.emp\.told\(s\.me\?\.eu, tick,/);
    // (Before a watcher's place is passed over: a bot that plays for them isn't their display.)
    expect(seat.indexOf('hud.emp.told(s.me?.eu')).toBeLessThan(seat.indexOf('if (this.spectator || !s.me) return;'));
    for (const text of [session, seat]) {
      expect(text).toMatch(/mapBlips\((this|host)\.minimapBlips\(/);
      expect(text).toMatch(/minimap\.drawWhole\([^;]*!(this\.)?hud\.emp\.out\);/);
      expect(text).toMatch(/foamCharges\((this\.)?hud\.emp\.out \? null/);
      expect(text).toMatch(/wheelEntries\([^;]*hud\.emp\.out\)/);
    }
    expect(session).toMatch(/if \(local\.alive && !this\.hud\.emp\.out\) arrows\.push/);
    expect(session).toMatch(/if \(l\?\.alive && !o\.seat\.hud\.emp\.out\) arrows\.push/);
  });

  it('E18g: the tag shows with nothing in your hands too, and nothing of it blinks or fades', () => {
    const css = src('style.css');
    for (const rule of css.match(/[^\n]*#ammo:has\(#weapon-name:empty\)[^\n]*/g)!) expect(rule).toContain(':not(.emp)');
    const own = css.match(/^[^\n]*(\.emp-|\.emp )[^\n]*$/gm)!;
    expect(own.length).toBeGreaterThan(5);
    for (const rule of own) expect(rule).not.toMatch(/animation|transition|opacity/);
  });
});
