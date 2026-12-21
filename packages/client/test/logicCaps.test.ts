import { describe, expect, it, vi } from 'vitest';
import type { ScenarioLogic } from '@tiletrigger/shared';
import { editor, logic, useLogicEditorBrowser } from './logicEditor.ts';

/**
 * Audit E01 (docs/perf/2026-12-15-gpt-audit-review.md): the Logic panel's adds and Duplicate could push a map past the
 * save format's own limits, and the saved map then failed to open. Each adder stops at the format's limit and says why.
 */
vi.mock('../src/mapIndex.ts', () => ({ MAP_INDEX: [], loadBuiltInMap: async () => null, isBuiltInMap: () => false }));
vi.mock('../src/publishedMaps.ts', () => ({ publishedMaps: async () => new Map(), builtInNewerThanPublished: async () => false }));

useLogicEditorBrowser();

describe('Logic panel caps (E01)', () => {
  const cases: [string, string, (l: ScenarioLogic) => number, number][] = [
    ['+ Rule', 'rules', (l) => l.rules.length, 256],
    ['+ Variable', 'variables', (l) => l.variables.length, 64],
    ['+ Timer', 'timers', (l) => l.timers.length, 32],
    ['+ Objective', 'objectives', (l) => l.objectives.length, 32],
  ];
  for (const [label, what, count, cap] of cases) {
    it(`${label} stops at the format's ${cap} ${what}, says why, and the save opens again unchanged`, async () => {
      const e = await editor();
      for (let i = 0; i < cap + 3; i++) e.button(label).click();
      expect(count(logic(e.history))).toBe(cap);
      const b = e.button(label);
      expect(b.disabled).toBe(true);
      expect(b.title).toMatch(new RegExp(`${cap} ${what}`));
      // The reason is in the panel, not only in a tooltip.
      expect(e.root.textContent).toMatch(new RegExp(`at most ${cap} ${what}`));
      const { saved, opened } = await e.saveAndReopen();
      expect(saved).toBe(true);
      expect('map' in opened && opened.map.logic).toEqual(logic(e.history));
    });
  }

  it('+ IF and + DO stop at 16 conditions and 32 actions on a rule', async () => {
    const e = await editor();
    e.button('+ Rule').click();
    for (let i = 0; i < 20; i++) e.button('+ IF').click();
    for (let i = 0; i < 40; i++) e.button('+ DO').click();
    const rule = logic(e.history).rules[0]!;
    expect(rule.if).toHaveLength(16);
    expect(rule.do).toHaveLength(32);
    expect(e.button('+ IF').disabled && e.button('+ DO').disabled).toBe(true);
    expect(e.button('+ DO').title).toMatch(/32 actions/);
    const { opened } = await e.saveAndReopen();
    expect('map' in opened && opened.map.logic).toEqual(logic(e.history));
  });

  it('+ Faction stops at the format\'s 16 factions', async () => {
    const e = await editor();
    for (let i = 0; i < 20; i++) e.button('+ Faction').click();
    expect(e.history.doc.factions).toHaveLength(16);
    expect(e.button('+ Faction').disabled).toBe(true);
    const { opened } = await e.saveAndReopen();
    expect('map' in opened && opened.map.factions).toEqual(e.history.doc.factions);
  });

  it('Duplicate keeps a full-length name within 80 characters, and stops at 256 rules', async () => {
    const e = await editor();
    e.button('+ Rule').click();
    const name = 'N'.repeat(80);
    e.history.execute('Rename rule', { kind: 'setLogic', before: logic(e.history), after: { ...logic(e.history), rules: [{ ...logic(e.history).rules[0]!, name }] } });
    e.panel.render();
    e.button('⧉').click();
    const copy = logic(e.history).rules[1]!;
    expect(copy.name.length).toBeLessThanOrEqual(80);
    expect(copy.name).toMatch(/ copy$/);
    let { opened } = await e.saveAndReopen();
    expect('map' in opened && opened.map.logic).toEqual(logic(e.history));
    while (logic(e.history).rules.length < 256) e.button('+ Rule').click();
    e.button('⧉').click();
    expect(logic(e.history).rules).toHaveLength(256);
    expect(e.button('⧉').disabled).toBe(true);
    ({ opened } = await e.saveAndReopen());
    expect('map' in opened).toBe(true);
  });

  it('Quick add lists a template that would not fit as unavailable, and adds nothing', async () => {
    const e = await editor();
    while (logic(e.history).timers.length < 32) e.button('+ Timer').click();
    const quick = e.root.all().find((x) => x.tagName === 'select' && x.options.some((o) => o.textContent.startsWith('Countdown')))!;
    const countdown = quick.options.find((o) => o.textContent.startsWith('Countdown'))!;
    expect(countdown.disabled).toBe(true);
    expect(countdown.textContent).toMatch(/32 timers/);
    const before = logic(e.history);
    quick.value = countdown.value;
    quick.dispatch('change');
    expect(logic(e.history)).toBe(before);
  });
});
