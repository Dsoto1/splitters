import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, type ServerMessage } from '@tiletrigger/shared';
import { makeMap } from '../../shared/test/helpers.ts';
import { LocalTransport } from '../src/game/localTransport.ts';
import { START_SLOW_MS, slowStartBack, slowStartLine, startStageLine, type StartStage } from '../src/game/startProgress.ts';

// A local match's start, told to the page as it goes (GPT audit WK03): the loading screen's detail line says what the
// start is doing, a one-tap Play warm-up ("Preparing the map") apart from the match's own start.

beforeAll(() => {
  const g = globalThis as Record<string, unknown>;
  g.window ??= globalThis;
  g.document ??= { hidden: false };
});

const yard = () => {
  const tiles = [];
  for (let x = 0; x < 8; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 4], [50, 0, 4], [10, 0, 10], [40, 0, 10]]);
};

const until = async (cond: () => boolean, ms = 20000) => {
  const end = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > end) throw new Error('timed out');
    await new Promise((r) => setTimeout(r, 20));
  }
};

const open: LocalTransport[] = [];
afterEach(() => open.splice(0).forEach((t) => t.close()));

describe('start stages', () => {
  it('the match says each stage of its start, in order, before its welcome, and nothing after', async () => {
    const t = new LocalTransport(yard(), { name: 'Host', botFill: 2, difficulty: 'normal', rules: { ...DEFAULT_RULES['core.tdm'], teamSizes: [1, 1] } });
    open.push(t);
    const seen: string[] = [];
    t.onStage = (s) => seen.push(s);
    t.start(
      (m: ServerMessage) => m.t === 'welcome' && seen.push('welcome'),
      () => undefined,
    );
    await until(() => seen.includes('welcome'));
    await new Promise((r) => setTimeout(r, 200));
    expect(seen).toEqual(['physics', 'navmesh', 'made', 'welcome']);
  });

  it('each stage has its line, the warm-up apart from the start', () => {
    const lines = (['warmup', 'warmed', 'physics', 'navmesh', 'made'] as StartStage[]).map(startStageLine);
    expect(lines[0]).toBe('Preparing the map');
    for (const l of lines.slice(1)) expect(l).toMatch(/^Starting the match/);
    expect(new Set(lines).size).toBe(lines.length);
  });
});

describe('a start that takes long', () => {
  it('nothing until 15 s without a welcome, then a steady count of whole seconds (no automatic end)', () => {
    expect(START_SLOW_MS).toBeGreaterThanOrEqual(15_000);
    expect(START_SLOW_MS).toBeLessThanOrEqual(20_000);
    expect(slowStartLine(0)).toBeNull();
    expect(slowStartLine(START_SLOW_MS - 1)).toBeNull();
    expect(slowStartLine(START_SLOW_MS)).toBe(`Still starting… (${START_SLOW_MS / 1000} s)`);
    expect(slowStartLine(START_SLOW_MS + 999)).toBe(slowStartLine(START_SLOW_MS));
    expect(slowStartLine(36_400)).toBe('Still starting… (36 s)');
    expect(slowStartLine(10 * 60_000)).toBe('Still starting… (600 s)');
  });

  it("the way back names where it goes: the menu, or the session's own way back (MapMaker, the Armory)", () => {
    expect(slowStartBack('Leave match')).toBe('Back to menu');
    expect(slowStartBack('Leave tutorial')).toBe('Back to menu');
    expect(slowStartBack('Back to MapMaker')).toBe('Back to MapMaker');
    expect(slowStartBack('Back to the Armory')).toBe('Back to the Armory');
  });
});

describe("leaving a slow start is the player's choice", () => {
  it('the menu says "Start cancelled" as a note, not an error; anything else stays an error', async () => {
    const { START_CANCELLED, menuStatusKind } = await import('../src/loadingScreen.ts');
    expect(START_CANCELLED).toBe('Start cancelled');
    expect(menuStatusKind(START_CANCELLED)).toBe('note');
    expect(menuStatusKind('local match failed: the match stopped running')).toBe('error');
    expect(menuStatusKind('')).toBe('error');
  });
});
