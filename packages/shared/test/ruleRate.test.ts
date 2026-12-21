import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { PhysicsWorld, RESOURCE_BUDGETS, Scenario, buildMapGeometry, initPhysics, loadMap, validateMap, type LogicRule, type MapDocument } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { act, cond, twoRooms } from './kit20.ts';

/**
 * The per-rule rate limit (RESOURCE_BUDGETS.ruleFiringsPerSecond) counts firings: an event a rule hears while its IF
 * is false is not one. Before 2026-12-20 every such event was counted, so a rule could be "over the limit" without
 * ever having fired and miss the one event its IF was true for (GPT audit, E02).
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
afterEach(() => vi.restoreAllMocks());

const LIMIT = RESOURCE_BUDGETS.ruleFiringsPerSecond;
const RATE_TEXT = (name: string) => `rule "${name}" fired over ${LIMIT} times in a second: the extra firings are skipped`;
const PER_TICK_TEXT = `map logic fired over ${RESOURCE_BUDGETS.ruleFiringsPerTick} rules in one tick: later events wait for the next tick`;

const rule = (id: string, r: Partial<LogicRule> & Pick<LogicRule, 'when' | 'do'>): LogicRule => ({ id, name: '', enabled: true, once: false, if: [], ...r });
const variable = (id: string) => ({ id, name: id.slice(4), initial: 0 });
const add = (target: string, times = 1) => Array.from({ length: times }, () => act('add_var', { target, value: 1 }));
const atLeast = (target: string, value: number) => cond('variable', { target, op: '>=', value });

function loaded(map: MapDocument): MapDocument {
  const r = loadMap(map);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}

/** A scenario on its own: the test moves the clock and reads the host's budget warnings. */
function bare(map: MapDocument) {
  const doc = loaded(map);
  const warnings: string[] = [];
  const clock = { tick: 0 };
  const scenario = new Scenario(doc, new PhysicsWorld(buildMapGeometry(doc)), {
    get tick() {
      return clock.tick;
    },
    players: () => [],
    actors: () => [],
    hurt: () => {},
    blast: () => {},
    endRound: () => {},
    encounter: () => {},
    encounterAlive: () => 0,
    setPickupEnabled: () => {},
    emit: () => {},
    budgetWarning: (text) => warnings.push(text),
  });
  scenario.reset();
  return { scenario, warnings, clock };
}

/** A real match on the map, stepped `ticks` times; the map-budget warnings it logged. */
function played(map: MapDocument, ticks = 3) {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const match = new Match(loaded(map), undefined, 3);
  match.addHuman('me');
  for (let i = 0; i < ticks; i++) match.step();
  const warnings = warn.mock.calls.map((c) => String(c[0])).filter((t) => t.startsWith('[map budget]'));
  return { match, warnings };
}

/** GPT's fixture: at match start one rule adds 1 to a variable N times; a once-only rule completes when it reaches N. */
function counting(n: number, once = true): MapDocument {
  return twoRooms([], {
    variables: [variable('var_n'), variable('var_done')],
    rules: [
      rule('rule_start', { when: { event: 'match_start', target: null }, do: add('var_n', n) }),
      rule('rule_done', { name: 'done', once, when: { event: 'variable_changed', target: 'var_n' }, if: [atLeast('var_n', n)], do: add('var_done') }),
    ],
  });
}

/** Two start rules change a variable 40 times in the first tick; `rule_busy` hears every change. */
function busy(conditions: LogicRule['if'], once = false): MapDocument {
  return twoRooms([], {
    variables: [variable('var_n'), variable('var_fired')],
    rules: [
      rule('rule_start_a', { when: { event: 'match_start', target: null }, do: add('var_n', 20) }),
      rule('rule_start_b', { when: { event: 'match_start', target: null }, do: add('var_n', 20) }),
      rule('rule_busy', { name: 'busy', once, when: { event: 'variable_changed', target: 'var_n' }, if: conditions, do: add('var_fired') }),
    ],
  });
}

describe('a rule whose IF is false does not use up its firings (E02)', () => {
  for (const n of [30, 31, 32]) {
    it(`Scenario: ${n} changes before the one that counts: the once-only rule completes once, no warning`, () => {
      const s = bare(counting(n));
      s.scenario.step();
      expect(s.scenario.variable('var_n')).toBe(n);
      expect(s.scenario.variable('var_done')).toBe(1);
      expect(s.warnings).toEqual([]);
    });

    it(`Match: ${n} changes before the one that counts: the once-only rule completes once, no warning`, () => {
      const m = played(counting(n));
      expect(m.match.scenario.variable('var_n')).toBe(n);
      expect(m.match.scenario.variable('var_done')).toBe(1);
      expect(m.warnings).toEqual([]);
    });
  }

  it('Scenario: 100 events with the IF false, then the IF true: the full allowance is still there, and no more', () => {
    const s = bare(
      twoRooms([], {
        variables: [variable('var_gate'), variable('var_fired')],
        rules: [
          rule('rule_open', { when: { event: 'npc_killed', target: null }, do: [act('set_var', { target: 'var_gate', value: 1 })] }),
          rule('rule_gated', { name: 'gated', when: { event: 'player_killed', target: null }, if: [atLeast('var_gate', 1)], do: add('var_fired') }),
        ],
      }),
    );
    for (let i = 0; i < 100; i++) s.scenario.fire('player_killed', null, null);
    expect(s.scenario.variable('var_fired')).toBe(0);
    expect(s.warnings).toEqual([]);
    s.scenario.fire('npc_killed', null, null);
    for (let i = 0; i < LIMIT; i++) s.scenario.fire('player_killed', null, null);
    expect(s.scenario.variable('var_fired')).toBe(LIMIT);
    expect(s.warnings).toEqual([]);
    s.scenario.fire('player_killed', null, null);
    expect(s.scenario.variable('var_fired')).toBe(LIMIT);
    expect(s.warnings).toEqual([RATE_TEXT('gated')]);
  });
});

describe('an overactive rule is held to the limit as before', () => {
  for (const [label, conditions] of [
    ['no IF', []],
    ['an IF that is always true', [atLeast('var_n', 1)]],
  ] as const) {
    it(`Scenario, ${label}: 40 events in a tick fire it ${LIMIT} times, with one warning`, () => {
      const s = bare(busy([...conditions]));
      s.scenario.step();
      expect(s.scenario.variable('var_n')).toBe(40);
      expect(s.scenario.variable('var_fired')).toBe(LIMIT);
      expect(s.warnings).toEqual([RATE_TEXT('busy')]);
    });

    it(`Match, ${label}: 40 events in a tick fire it ${LIMIT} times, with one warning`, () => {
      const m = played(busy([...conditions]));
      expect(m.match.scenario.variable('var_fired')).toBe(LIMIT);
      expect(m.warnings).toHaveLength(1);
      expect(m.warnings[0]).toContain(RATE_TEXT('busy'));
    });

    it(`Scenario, ${label}: an event every tick fires it ${LIMIT} times a second, second after second`, () => {
      const s = bare(
        twoRooms([], {
          variables: [variable('var_n'), variable('var_fired')],
          rules: [rule('rule_busy', { name: 'busy', when: { event: 'player_killed', target: null }, if: conditions.length ? [atLeast('var_n', 0)] : [], do: add('var_fired') })],
        }),
      );
      const fired: number[] = [];
      for (let t = 0; t < 180; t++) {
        s.clock.tick = t;
        s.scenario.fire('player_killed', null, null);
        if (t % 60 === 59) fired.push(s.scenario.variable('var_fired')!);
      }
      expect(fired).toEqual([LIMIT, 2 * LIMIT, 3 * LIMIT]);
      expect(s.warnings).toEqual([RATE_TEXT('busy')]);
    });
  }

  it('the limit is each rule’s own, and a new round starts it again', () => {
    const s = bare(busy([atLeast('var_n', 1)]));
    s.scenario.step();
    expect(s.scenario.variable('var_fired')).toBe(LIMIT);
    s.scenario.reset();
    s.scenario.step();
    expect(s.scenario.variable('var_fired')).toBe(LIMIT);
    expect(s.warnings).toEqual([RATE_TEXT('busy')]);
  });
});

describe('once, the per-tick budget and the validator are as before', () => {
  it('a once-only rule fires once though its IF stays true for 40 events, and again next round', () => {
    const s = bare(busy([atLeast('var_n', 1)], true));
    s.scenario.step();
    expect(s.scenario.variable('var_fired')).toBe(1);
    expect(s.warnings).toEqual([]);
    s.scenario.reset();
    s.scenario.step();
    expect(s.scenario.variable('var_fired')).toBe(1);
  });

  it('a once-only rule is not spent by events its IF is false for: it fires on the first true one, once', () => {
    const s = bare(
      twoRooms([], {
        variables: [variable('var_gate'), variable('var_fired')],
        rules: [
          rule('rule_open', { when: { event: 'npc_killed', target: null }, do: [act('set_var', { target: 'var_gate', value: 1 })] }),
          rule('rule_gated', { name: 'gated', once: true, when: { event: 'player_killed', target: null }, if: [atLeast('var_gate', 1)], do: add('var_fired') }),
        ],
      }),
    );
    for (let i = 0; i < 50; i++) s.scenario.fire('player_killed', null, null);
    expect(s.scenario.variable('var_fired')).toBe(0);
    s.scenario.fire('npc_killed', null, null);
    for (let i = 0; i < 3; i++) s.scenario.fire('player_killed', null, null);
    expect(s.scenario.variable('var_fired')).toBe(1);
    expect(s.warnings).toEqual([]);
  });

  it('over 256 firings in a tick: the rest wait for the next tick, nothing is lost, one warning', () => {
    const listeners = Array.from({ length: 10 }, (_, i) =>
      rule(`rule_l${i}`, { when: { event: 'variable_changed', target: 'var_n' }, if: i % 2 ? [atLeast('var_n', 1)] : [], do: add(`var_c${i}`) }),
    );
    const map = twoRooms([], {
      variables: [variable('var_n'), ...listeners.map((_, i) => variable(`var_c${i}`))],
      rules: [rule('rule_start', { when: { event: 'match_start', target: null }, do: add('var_n', 30) }), ...listeners],
    });
    const s = bare(map);
    const total = () => listeners.reduce((sum, _, i) => sum + s.scenario.variable(`var_c${i}`)!, 0);
    s.scenario.step();
    expect(total()).toBe(RESOURCE_BUDGETS.ruleFiringsPerTick - 1);
    s.clock.tick = 1;
    s.scenario.step();
    expect(total()).toBe(300);
    expect(s.warnings).toEqual([PER_TICK_TEXT]);

    const m = played(map, 4);
    expect(listeners.map((_, i) => m.match.scenario.variable(`var_c${i}`))).toEqual(listeners.map(() => 30));
    expect(m.warnings).toHaveLength(1);
    expect(m.warnings[0]).toContain(PER_TICK_TEXT);
  });

  it('the validator says the same of the fixtures: no logic errors or warnings', () => {
    for (const map of [counting(30), counting(31), counting(32), busy([atLeast('var_n', 1)])]) {
      const logic = validateMap(loaded(map)).filter((i) => i.code.startsWith('logic.') && i.severity !== 'suggestion');
      expect(logic).toEqual([]);
    }
  });
});
