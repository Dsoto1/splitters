import { beforeAll, describe, expect, it } from 'vitest';
import {
  DAY_CYCLE_STEP_SECONDS,
  DAY_SHADOW_STEP_SECONDS,
  sunDegreesPerSecond,
  DEFAULT_DAY_CYCLE,
  DEFAULT_RULES,
  ambienceFor,
  applyCommand,
  cleanDayCycle,
  cricketsAt,
  cycleHours,
  cycleStartHours,
  cycleStep,
  darkAt,
  easeLevel,
  initPhysics,
  invertCommand,
  lightsOnAt,
  loadMap,
  mapDayCycle,
  matchDayCycle,
  parseClientMessage,
  rulesFromSetup,
  seesInDark,
  setDayCycleCommand,
  stepHours,
  sunAt,
  underCover,
  withPending,
  type MapDocument,
} from '../src/index.ts';
import { BotFiller, HostControl, Match, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const yard = (): MapDocument => {
  const tiles = [];
  for (let x = 0; x < 6; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 4], [40, 0, 4], [10, 0, 10], [30, 0, 10]]);
};

describe('the day cycle clock', () => {
  it('runs a whole day in the length: 24 min is one game hour a real minute, from the start time', () => {
    expect(DEFAULT_DAY_CYCLE).toBe(24);
    expect(cycleHours(6, 24, 0)).toBe(6);
    expect(cycleHours(6, 24, 60)).toBeCloseTo(7, 9);
    expect(cycleHours(6, 24, 24 * 60)).toBeCloseTo(6, 9);
    // Past midnight it wraps.
    expect(cycleHours(23, 24, 120)).toBeCloseTo(1, 9);
    expect(cycleHours(12, 12, 30)).toBeCloseTo(13, 9);
    // Off: the time stays put.
    expect(cycleHours(9, 0, 999)).toBe(9);
  });

  it('steps every DAY_CYCLE_STEP_SECONDS: the sun holds a step until the next (5 game minutes at 24 min)', () => {
    expect(DAY_CYCLE_STEP_SECONDS).toBe(5);
    expect(cycleStep(0)).toBe(0);
    expect(cycleStep(4.99)).toBe(0);
    expect(cycleStep(5)).toBe(1);
    expect(cycleStep(-3)).toBe(0);
    expect(stepHours(12, 24, 1) - 12).toBeCloseTo(5 / 60, 9);
    // Every player reads the same step from the same tick: a whole match's steps, counted at 30 ticks a second.
    let changes = 0;
    let last = -1;
    for (let tick = 0; tick < 30 * 60; tick++) {
      const s = cycleStep(tick / 30);
      if (s !== last) changes++;
      last = s;
    }
    expect(changes).toBe(12); // a minute: 12 steps (the first included)
  });

  it('Medium and High: the light every frame, the shadows each DAY_SHADOW_STEP_SECONDS (a quarter degree at 24 min)', () => {
    expect(DAY_SHADOW_STEP_SECONDS).toBe(1);
    expect(cycleStep(4.99, DAY_SHADOW_STEP_SECONDS)).toBe(4);
    expect(cycleStep(5, DAY_SHADOW_STEP_SECONDS)).toBe(5);
    expect(sunDegreesPerSecond(24)).toBeCloseTo(0.25, 9);
    expect(sunDegreesPerSecond(12)).toBeCloseTo(0.5, 9);
    expect(sunDegreesPerSecond(0)).toBe(0);
    // The light is the clock's every frame: a 60th of a second of a 24 min day moves it a 3600th of a game hour.
    expect(cycleHours(12, 24, 1 / 60) - 12).toBeCloseTo(1 / 3600, 9);
  });

  it('a step moves the light little: under 6% of its strength at 24 min (and each step glides in the view)', () => {
    let worst = 0;
    for (let s = 0; s < (24 * 60) / DAY_CYCLE_STEP_SECONDS; s++) {
      const a = sunAt(stepHours(0, 24, s), 'clear').sky.light;
      const b = sunAt(stepHours(0, 24, s + 1), 'clear').sky.light;
      const la = a.hemi + a.sun * 2;
      const lb = b.hemi + b.sun * 2;
      worst = Math.max(worst, Math.abs(lb - la) / Math.max(la, lb));
    }
    expect(worst).toBeLessThan(0.06);
  });

  it('starts at the map time, else the hour its sky looks like; a starfield has none', () => {
    expect(cycleStartHours({ timeOfDay: 18.75 }, 'clear')).toBe(18.75);
    expect(cycleStartHours({}, 'clear')).toBe(12);
    expect(cycleStartHours({}, 'night')).toBe(0);
    expect(cycleStartHours({}, 'sunset')).toBe(17.75);
    expect(cycleStartHours({ timeOfDay: 9 }, 'space')).toBeNull();
  });
});

describe('dusk and dawn', () => {
  it('lights come on as the sky turns to dusk (18:22) and go off at dawn (06:00), as a fixed time chose them', () => {
    expect(lightsOnAt(12)).toBe(false);
    expect(lightsOnAt(18.3)).toBe(false);
    expect(lightsOnAt(18.4)).toBe(true);
    expect(lightsOnAt(22)).toBe(true);
    expect(lightsOnAt(3)).toBe(true);
    expect(lightsOnAt(5.95)).toBe(true);
    expect(lightsOnAt(6.05)).toBe(false);
    // Exactly once each way in a day of steps.
    let flips = 0;
    let was = lightsOnAt(stepHours(0, 24, 0));
    for (let s = 1; s <= 288; s++) {
      const on = lightsOnAt(stepHours(0, 24, s));
      if (on !== was) flips++;
      was = on;
    }
    expect(flips).toBe(2);
  });

  it('the crickets play as a fixed time plays them (map/ambience.ts): after 20:30, before 05:30', () => {
    const campus = { ambience: 'campus' as const, backdrop: { sky: 'clear' } };
    for (const h of [0, 4, 5.4, 5.6, 12, 20.4, 20.6, 23]) {
      expect(cricketsAt(h)).toBe(ambienceFor({ ...campus, timeOfDay: h }) === 'night');
    }
  });

  it('the dark comes gradually (night sight follows it): 0 by day, 1 by night', () => {
    expect(darkAt(12)).toBe(0);
    expect(darkAt(23)).toBe(1);
    expect(darkAt(19.5)).toBeGreaterThan(0.2);
    expect(darkAt(19.5)).toBeLessThan(0.8);
  });

  it('eases a switch at a fixed rate, never a jump', () => {
    let k = 0;
    const seen: number[] = [];
    for (let f = 0; f < 400; f++) {
      k = easeLevel(k, 1, 1 / 60, 1 / 6);
      seen.push(k);
    }
    expect(seen[59]).toBeCloseTo(1 / 6, 6);
    expect(seen[399]).toBe(1);
    for (let i = 1; i < seen.length; i++) expect(seen[i]! - seen[i - 1]!).toBeLessThanOrEqual(1 / 360 + 1e-12);
    expect(easeLevel(1, 0, 10, 1 / 6)).toBe(0);
  });
});

describe('the setting', () => {
  it("the map's (MapMaker: one undo step; no key is the 24 min default, Off stored as 0), the host's over it, off under a starfield", () => {
    const map = yard();
    // Every map cycles over 24 min unless its maker says otherwise (owner, 2026-12-01).
    expect('dayCycle' in map).toBe(false);
    expect(mapDayCycle(map)).toBe(DEFAULT_DAY_CYCLE);
    expect(matchDayCycle({}, map)).toBe(24);
    expect(matchDayCycle(undefined, map, 'day')).toBe(24);
    const on = applyCommand(map, setDayCycleCommand(map, 48));
    expect(on.dayCycle).toBe(48);
    expect(mapDayCycle(on)).toBe(48);
    // Off is stored, so the time stays fixed whatever the default.
    const off = applyCommand(on, setDayCycleCommand(on, 0));
    expect(off.dayCycle).toBe(0);
    expect(mapDayCycle(off)).toBe(0);
    expect(matchDayCycle({}, off)).toBe(0);
    expect(matchDayCycle({ dayCycle: 24 }, off)).toBe(24);
    // null: back to the default, no key.
    const back = applyCommand(off, setDayCycleCommand(off, null));
    expect('dayCycle' in back).toBe(false);
    expect(applyCommand(on, invertCommand(setDayCycleCommand(map, 48))).dayCycle).toBeUndefined();
    expect(applyCommand(off, invertCommand(setDayCycleCommand(on, 0))).dayCycle).toBe(48);
    // The schema keeps a length and Off (no format bump: an older build drops the key and plays the time fixed).
    for (const doc of [on, off]) {
      const loaded = loadMap(JSON.parse(JSON.stringify(doc)));
      expect(loaded.ok && loaded.map.dayCycle).toBe(doc.dayCycle);
    }
    expect(loadMap(JSON.parse(JSON.stringify({ ...map, dayCycle: 1 }))).ok).toBe(false);
    expect(matchDayCycle({}, on)).toBe(48);
    expect(matchDayCycle({ dayCycle: 0 }, on)).toBe(0);
    expect(matchDayCycle({ dayCycle: 0 }, map)).toBe(0);
    expect(matchDayCycle({ dayCycle: 12 }, map)).toBe(12);
    expect(matchDayCycle({ dayCycle: 48 }, map, 'space')).toBe(0);
    expect(matchDayCycle({}, map, 'space')).toBe(0);
    expect(cleanDayCycle(1)).toBeNull();
    expect(cleanDayCycle(500)).toBeNull();
    expect(cleanDayCycle(12.4)).toBe(12);
    expect(rulesFromSetup({ mode: 'core.deathmatch', dayCycle: 12 } as never, map).rules.dayCycle).toBe(12);
    expect(rulesFromSetup({ mode: 'core.deathmatch', dayCycle: 0 } as never, map).rules.dayCycle).toBe(0);
    expect(rulesFromSetup({ mode: 'core.deathmatch', dayCycle: 1 } as never, map).rules.dayCycle).toBeUndefined();
  });

  it('the Host tab: a day cycle waits for the next match, null is the map own, 0 off', () => {
    const match = new Match({ ...yard(), dayCycle: 24 }, { ...DEFAULT_RULES['core.deathmatch'] }, 3);
    const bots = new BotFiller(match);
    bots.join('Host', undefined, 4);
    const control = new HostControl(match, bots, 4);
    expect(control.state().rules?.dayCycle).toBeNull();
    expect(control.state().mapDayCycle).toBe(24);
    expect(parseClientMessage(JSON.stringify({ t: 'host', cmd: { c: 'rules', rules: { dayCycle: 12 } } }))).toEqual({ t: 'host', cmd: { c: 'rules', rules: { dayCycle: 12 } } });
    expect(parseClientMessage(JSON.stringify({ t: 'host', cmd: { c: 'rules', rules: { dayCycle: 0 } } }))).toEqual({ t: 'host', cmd: { c: 'rules', rules: { dayCycle: 0 } } });
    expect(parseClientMessage(JSON.stringify({ t: 'host', cmd: { c: 'rules', rules: { dayCycle: 9999 } } }))).toBeNull();
    const r = control.apply({ c: 'rules', rules: { dayCycle: 0 } });
    expect(r.notice).toContain('next match');
    expect(match.rules.dayCycle).toBeUndefined();
    expect(withPending(match.rules, control.state().pending).dayCycle).toBe(0);
    control.apply({ c: 'restart' });
    expect(match.rules.dayCycle).toBe(0);
    expect(matchDayCycle(match.rules, match.map)).toBe(0);
    control.apply({ c: 'rules', rules: { dayCycle: null } });
    control.apply({ c: 'restart' });
    expect(match.rules.dayCycle).toBeUndefined();
    expect(matchDayCycle(match.rules, match.map)).toBe(24);
  });
});

describe('pinned for tests', () => {
  it('browser tests and automated runs pin only the default: a length the map or the host names still cycles', () => {
    const map = yard();
    expect(matchDayCycle({}, map, 'day', true)).toBe(0);
    expect(matchDayCycle(undefined, map, undefined, true)).toBe(0);
    expect(matchDayCycle({}, { ...map, dayCycle: 24 }, 'day', true)).toBe(24);
    expect(matchDayCycle({}, { ...map, dayCycle: 96 }, 'day', true)).toBe(96);
    expect(matchDayCycle({}, { ...map, dayCycle: 0 }, 'day', true)).toBe(0);
    expect(matchDayCycle({ dayCycle: 24 }, map, 'day', true)).toBe(24);
    expect(matchDayCycle({ dayCycle: 0 }, map, 'day', true)).toBe(0);
  });
});

describe('every map in maps/', () => {
  it('loads with the day cycle as its maker left it: no key is the 24 min default (none under a starfield)', async () => {
    const { readdirSync, readFileSync } = await import('node:fs');
    const dir = new URL('../../../maps/', import.meta.url);
    const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
    expect(files.length).toBeGreaterThan(10);
    for (const f of files) {
      const raw = JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
      if (!raw || typeof raw !== 'object' || !('classicStructure' in raw || 'entities' in raw)) continue;
      const cycle = (raw as { dayCycle?: unknown }).dayCycle;
      expect(cycle === undefined || cycle === 0 || cleanDayCycle(cycle) === cycle, f).toBe(true);
      expect(mapDayCycle(raw as MapDocument), f).toBe(cycle === undefined ? DEFAULT_DAY_CYCLE : (cycle as number));
    }
  });
});

describe('sees in the dark', () => {
  it('Vex Scrapjaw (set in the Character Manager), robots, aliens and cats by type; people not', () => {
    expect(seesInDark('core.apexscrapper')).toBe(true);
    expect(seesInDark('core.crushinator')).toBe(true); // a robot, by its name theme
    expect(seesInDark('core.ranger')).toBe(false); // a knight
    expect(seesInDark('npc:trooper')).toBe(false);
    expect(seesInDark(undefined)).toBe(false);
  });
});

describe('outdoor lamps', () => {
  it('a light with a roof or floor over it is indoors; one in the open is an outdoor lamp', () => {
    const map = yard();
    const covered = underCover(map, [{ min: [0, 3, 0], max: [10, 3.2, 10], kind: 'solid' } as never]);
    expect(covered([5, 2.5, 5])).toBe(true);
    expect(covered([30, 2.5, 5])).toBe(false);
  });
});
