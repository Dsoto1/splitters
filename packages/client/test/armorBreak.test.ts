/**
 * Your round broke someone's armour (owner, 2026-12-11; GUNPLAY_SPEC §21): the shooter hears and sees it. The match's
 * events say whose armour broke (`hurt`, `a: 'armor'`) and which of your rounds landed on armour (`ar`), not who broke
 * it: ArmorBreakWatch pairs them within a message; SessionAudio plays the sound and shows the marker; a kill pulses
 * the crosshair from CSS alone.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { BUTTON_FIRE, DEFAULT_DEATHMATCH_RULES, MAX_ARMOR, PLAYER, getWeapon, initPhysics, lookAngles, weaponCode, type GameEvent } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { ArmorBreakWatch } from '../src/game/armorBreak.ts';
import { ARMOR_BREAK_MS, showArmorBreak } from '../src/game/crosshair.ts';
import { SessionAudio } from '../src/game/sessionAudio.ts';
import type { AudioSystem } from '../src/audio/audio.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const ME = 0;
const shot = (s: number, hit: (number | null)[], ar: boolean): GameEvent => ({ e: 'shot', s, w: 'core.rifle', from: [0, 1.6, 0], to: hit.map(() => [5, 1.2, 0] as [number, number, number]), hit, ...(ar ? { ar: 1 as const } : {}) });
const impact = (s: number, hit: number | null, ar: boolean): GameEvent => ({ e: 'impact', s, w: 'core.rifle', from: [0, 1.6, 0], to: [5, 1.2, 0], hit, ...(ar ? { ar: 1 as const } : {}) });
const broke = (s: number): GameEvent => ({ e: 'hurt', a: 'armor', s, p: [5, 1.2, 0] });

describe('ArmorBreakWatch: which break was your round\'s', () => {
  it('a break and your hit on armour on the same player in one message, in either order', () => {
    const a = new ArmorBreakWatch();
    expect(a.event(broke(3), ME, 100)).toBe(false);
    expect(a.event(shot(ME, [3], true), ME, 100)).toBe(true);
    const b = new ArmorBreakWatch();
    expect(b.event(impact(ME, 3, true), ME, 100)).toBe(false);
    expect(b.event(broke(3), ME, 100)).toBe(true);
  });

  it('once a break: a shotgun\'s pellets, or a second round in the same message, don\'t tell it twice', () => {
    const a = new ArmorBreakWatch();
    a.event(broke(3), ME, 100);
    expect(a.event(shot(ME, [3, 3, null, 3], true), ME, 100)).toBe(true);
    expect(a.event(impact(ME, 3, true), ME, 100)).toBe(false);
    expect(a.event(broke(3), ME, 100)).toBe(false);
  });

  it('not yours: someone else\'s round, another player\'s armour, a later message, a round that met no armour, your own armour', () => {
    const a = new ArmorBreakWatch();
    a.event(broke(3), ME, 100);
    expect(a.event(shot(7, [3], true), ME, 100)).toBe(false);
    expect(a.event(shot(ME, [4], true), ME, 100)).toBe(false);
    expect(a.event(shot(ME, [3], false), ME, 100)).toBe(false);
    expect(a.event(shot(ME, [null], true), ME, 100)).toBe(false);
    // The next message: the break is no longer news.
    expect(a.event(shot(ME, [3], true), ME, 117)).toBe(false);
    // Your own armour breaking is not your hit.
    const b = new ArmorBreakWatch();
    b.event(broke(ME), ME, 200);
    expect(b.event(shot(ME, [ME], true), ME, 200)).toBe(false);
    // A heavy hit's `hurt` is not a break.
    const c = new ArmorBreakWatch();
    c.event({ e: 'hurt', a: 'big', s: 3, k: ME, n: 60, p: [5, 1.2, 0] }, ME, 300);
    expect(c.event(shot(ME, [3], true), ME, 300)).toBe(false);
  });

  it('two breaks in one message are told one each', () => {
    const a = new ArmorBreakWatch();
    a.event(broke(3), ME, 100);
    a.event(broke(4), ME, 100);
    expect(a.event(shot(ME, [3], true), ME, 100)).toBe(true);
    expect(a.event(impact(ME, 4, true), ME, 100)).toBe(true);
  });

  it('in the match: shooting a player\'s armour away tells the shooter once, on the round that broke it, and nobody else', () => {
    const tiles = [];
    for (let x = -1; x <= 3; x++) for (let y = -1; y <= 1; y++) tiles.push({ id: `p_${x}_${y}`, tile: 'core.platform', x, y, z: 0, rotation: 0 as const });
    const match = new Match(makeMap(tiles, [[0, 0, 0]]), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 });
    const a = match.addHuman('a')!;
    const b = match.addHuman('b')!;
    match.step();
    a.move = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true };
    b.move = { pos: { x: 8, y: 0, z: 0 }, velY: 0, grounded: true };
    a.shieldUntil = b.shieldUntil = 0;
    b.armor = MAX_ARMOR / 2;
    const def = getWeapon('core.rifle');
    a.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: 0 });
    a.current = weaponCode(def);
    a.raiseTicks = 0;
    const aim = lookAngles({ x: 0, y: PLAYER.eyeHeight, z: 0 }, { x: 8, y: 1.2, z: 0 });
    const mine = new ArmorBreakWatch();
    const theirs = new ArmorBreakWatch();
    let seq = Math.max(a.lastSeq, b.lastSeq);
    const told: number[] = [];
    let toldThem = 0;
    let armourGoneAt = -1;
    for (let t = 0; t < 240 && b.alive; t++) {
      seq++;
      const g = a.gun;
      match.queueInputs(a.slot, [{ seq, forward: 0, right: 0, ...aim, buttons: BUTTON_FIRE, rc: [Math.max(0, g.rp), g.ry] }]);
      match.queueInputs(b.slot, [{ seq, forward: 0, right: 0, yaw: -Math.PI / 2, pitch: 0, buttons: 0 }]);
      b.move = { ...b.move, pos: { x: 8, y: 0, z: 0 } };
      for (const ev of match.step() as GameEvent[]) {
        if (mine.event(ev, a.slot, t)) told.push(t);
        if (theirs.event(ev, b.slot, t)) toldThem++;
      }
      if (armourGoneAt < 0 && b.armor === 0) armourGoneAt = t;
    }
    match.destroy();
    expect(armourGoneAt).toBeGreaterThanOrEqual(0);
    expect(told).toEqual([armourGoneAt]);
    expect(toldThem).toBe(0);
  });
});

describe('the shooter\'s armour-break sound and marker (SessionAudio)', () => {
  function rig() {
    const played: { id: string; rate?: number; gain?: number; at?: unknown }[] = [];
    const audio = { play: (id: string, o: { rate?: number; gain?: number; at?: unknown } = {}) => void played.push({ id, ...o }), speak: () => {}, duration: () => null } as unknown as AudioSystem;
    const sfx = new SessionAudio(audio, () => ME);
    const marker = vi.fn();
    sfx.onArmorBreak = marker;
    return { sfx, played, marker };
  }
  const ids = (p: { id: string }[]) => p.map((x) => x.id);

  it('plays its own sound (two in-house sounds already shipped, not placed in the world) and shows the marker, once', () => {
    const { sfx, played, marker } = rig();
    sfx.event(broke(3), () => [], 0, 100);
    expect(marker).not.toHaveBeenCalled();
    sfx.event(shot(ME, [3], true), () => [], 0, 100);
    // (Told when the message is read to its end: hitCues.ts.)
    sfx.settle(0);
    expect(marker).toHaveBeenCalledTimes(1);
    const low = played.find((p) => p.id === 'ui.hit.armor' && p.rate !== undefined && p.rate < 1);
    expect(low, 'the armour clank, pitched down').toBeDefined();
    expect(low!.at).toBeUndefined();
    expect(played.find((p) => p.id === 'glass.crack')?.at).toBeUndefined();
    // The hit's own armour clank still plays with it.
    expect(played.filter((p) => p.id === 'ui.hit.armor')).toHaveLength(2);
  });

  it('an ordinary hit on armour, and someone else\'s break, sound as before', () => {
    const { sfx, played, marker } = rig();
    sfx.event(shot(ME, [3], true), () => [], 0, 100);
    sfx.event(broke(4), () => [], 0, 100);
    sfx.event(shot(7, [4], true), () => [], 0, 100);
    sfx.settle(0);
    expect(marker).not.toHaveBeenCalled();
    expect(ids(played)).not.toContain('glass.crack');
    expect(played.filter((p) => p.id === 'ui.hit.armor')).toEqual([{ id: 'ui.hit.armor', run: 0 }]);
  });

  it('both sounds are in the manifest, synthesised in-house (no file, nothing new to record in provenance)', () => {
    const manifest = JSON.parse(readFileSync(fileURLToPath(new URL('../../../content/sounds.json', import.meta.url)), 'utf8')) as { sounds: Record<string, { synth?: string; variants: unknown; lazy?: boolean }> };
    for (const id of ['ui.hit.armor', 'glass.crack']) {
      expect(manifest.sounds[id]?.synth, id).toBeTruthy();
      expect(typeof manifest.sounds[id]!.variants, id).toBe('number');
      expect(manifest.sounds[id]!.lazy, id).toBeFalsy();
    }
  });
});

describe('the marker and the kill pulse on the crosshair', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('showArmorBreak makes its own element beside the hit marker, restarts it on a second break and takes it down after its animation', () => {
    vi.useFakeTimers();
    const classes = new Set<string>();
    const el = { id: '', offsetWidth: 0, setAttribute: () => {}, classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c) } };
    const placed: unknown[] = [];
    let made = 0;
    const byId: Record<string, unknown> = { hitmarker: { after: (e: typeof el) => (placed.push(e), (byId['armor-break'] = e)) } };
    vi.stubGlobal('document', { getElementById: (id: string) => byId[id] ?? null, createElement: () => (made++, el) });
    showArmorBreak();
    expect(made).toBe(1);
    expect(el.id).toBe('armor-break');
    expect(placed).toEqual([el]);
    expect(classes.has('on')).toBe(true);
    vi.advanceTimersByTime(ARMOR_BREAK_MS - 20);
    showArmorBreak();
    expect(made).toBe(1);
    vi.advanceTimersByTime(ARMOR_BREAK_MS - 20);
    expect(classes.has('on')).toBe(true);
    vi.advanceTimersByTime(40);
    expect(classes.has('on')).toBe(false);
  });

  it('showArmorBreak does nothing without a page or a HUD', () => {
    expect(() => showArmorBreak()).not.toThrow();
    vi.stubGlobal('document', { getElementById: () => null, createElement: () => { throw new Error('no HUD: nothing to make'); } });
    expect(() => showArmorBreak()).not.toThrow();
  });

  it('style.css: small, on the crosshair only, and calmer with Reduce flashing on', () => {
    const css = readFileSync(fileURLToPath(new URL('../src/style.css', import.meta.url)), 'utf8');
    const frames = (name: string) => css.match(new RegExp(`@keyframes ${name} \\{(.*)\\}\\n`))?.[1] ?? '';
    const scales = (s: string) => [...s.matchAll(/scale\(([\d.]+)\)/g)].map((m) => Number(m[1]));
    // The kill pulse: the crosshair alone (never the gunner's reticle), from the kill marker's own class.
    expect(css).toContain("#hud:has(> #hitmarker.kill:not([data-style='off'])) > #crosshair:not(.gunner) { animation: xh-kill 0.32s ease-out; }");
    expect(css).toContain("html.calm #hud:has(> #hitmarker.kill:not([data-style='off'])) > #crosshair:not(.gunner) { animation: xh-kill-calm 0.5s ease-in-out; }");
    expect(Math.max(...scales(frames('xh-kill')))).toBeLessThanOrEqual(1.5);
    expect(frames('xh-kill')).toMatch(/brightness\(1\.\d+\)/);
    // Calm: a smaller, slower swell, no brightening, nothing that blinks.
    expect(Math.max(...scales(frames('xh-kill-calm')))).toBeLessThanOrEqual(1.15);
    expect(frames('xh-kill-calm')).not.toMatch(/brightness|opacity|filter/);
    // The armour-break marker: 34 px, its animation as long as the script keeps it up; calm: it doesn't move.
    expect(css).toMatch(/#armor-break \{[^}]*width: 34px; height: 34px;/);
    expect(css).toContain(`#armor-break.on { animation: armor-break ${ARMOR_BREAK_MS / 1000}s ease-out; }`);
    expect(css).toContain(`html.calm #armor-break.on { animation: armor-break-calm ${ARMOR_BREAK_MS / 1000}s ease-in-out; }`);
    expect(new Set(scales(frames('armor-break-calm'))).size).toBe(1);
    expect(frames('armor-break-calm')).not.toMatch(/rotate/);
    expect(css).toContain("#hitmarker[data-style='off'] + #armor-break { display: none; }");
  });
});
