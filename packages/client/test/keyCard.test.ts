import { describe, expect, it } from 'vitest';
import { KEY_CARD_SECONDS, KeyCardTimer, keyCardDue, keyCardRows, loadKeyCard, saveKeyCard } from '../src/game/keyCard.ts';

/** A Storage stand-in for the saved state. */
const store = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};

describe('the first match key card (P4)', () => {
  it('is due in the first match only by default, every match or never as Options says', () => {
    expect(keyCardDue({ mode: 'first', seen: false })).toBe(true);
    expect(keyCardDue({ mode: 'first', seen: true })).toBe(false);
    expect(keyCardDue({ mode: 'always', seen: true })).toBe(true);
    expect(keyCardDue({ mode: 'off', seen: false })).toBe(false);
  });

  it('loads first match, not seen, from nothing or nonsense, and keeps what was saved', () => {
    expect(loadKeyCard(store())).toEqual({ mode: 'first', seen: false });
    expect(loadKeyCard(store({ 'tiletrigger.keyCard': '{nope' }))).toEqual({ mode: 'first', seen: false });
    expect(loadKeyCard(store({ 'tiletrigger.keyCard': '{"mode":"loud","seen":1}' }))).toEqual({ mode: 'first', seen: false });
    const s = store();
    saveKeyCard({ mode: 'always', seen: true }, s);
    expect(loadKeyCard(s)).toEqual({ mode: 'always', seen: true });
  });

  it('counts only seconds in play, marks it seen on the first, and is done after 8', () => {
    let seen = 0;
    const t = new KeyCardTimer(() => seen++);
    expect(KEY_CARD_SECONDS).toBe(8);
    // Before the fight (paused, dead, "Click to fight"): nothing counts, nothing is seen.
    for (let i = 0; i < 600; i++) t.update(1 / 60, false);
    expect(t.played).toBe(0);
    expect(seen).toBe(0);
    for (let i = 0; i < 60 * 7; i++) expect(t.update(1 / 60, true)).toBe(true);
    expect(seen).toBe(1);
    expect(t.done).toBe(false);
    // A long hitch counts a quarter second at most.
    t.update(5, true);
    expect(t.played).toBeCloseTo(7.25, 5);
    for (let i = 0; i < 60; i++) t.update(1 / 60, true);
    expect(t.done).toBe(true);
    expect(t.update(1 / 60, true)).toBe(false);
    expect(seen).toBe(1);
  });

  it('names move, shoot, aim, reload, dodge and pause, from the bindings or the touch buttons', () => {
    const keys: Record<string, string> = { forward: 'W', left: 'A', back: 'S', right: 'D', fire: 'LMB', aim: 'RMB', reload: 'R', dodge: 'Alt' };
    const kb = keyCardRows(false, (a) => keys[a] ?? '?');
    expect(kb.map(([w]) => w)).toEqual(['Move', 'Shoot', 'Aim', 'Reload', 'Dodge', 'Pause']);
    expect(kb[0]?.[1]).toEqual(['W', 'A', 'S', 'D']);
    expect(kb[5]?.[1]).toEqual(['Esc']);
    const pad = keyCardRows(false, (a) => ({ fire: 'RT', aim: 'LT', reload: 'X', dodge: 'B', pause: 'Menu' })[a] ?? '?', true);
    expect(pad[0]?.[1]).toEqual(['Left stick']);
    expect(pad[5]?.[1]).toEqual(['Menu']);
    const touch = keyCardRows(true).map(([w]) => w);
    for (const w of ['Move', 'Shoot', 'Aim', 'Reload', 'Dodge', 'Pause']) expect(touch).toContain(w);
  });
});
