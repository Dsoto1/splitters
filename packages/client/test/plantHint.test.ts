import { describe, expect, it } from 'vitest';
import { getWeapon } from '@tiletrigger/shared';

const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) } });

const { plantHintFor, plantHintText } = await import('../src/game/plantHint.ts');
const kb = await import('../src/game/keyBindings.ts');

describe('the plant hint (owner, 2026-12-06)', () => {
  const shield = getWeapon('core.riot_shield');
  it('shows while a shield that plants is in hand, ready with another weapon to hold', () => {
    expect(plantHintFor(shield, { alive: true, seated: false, carried: 2 })).toEqual({ ready: true });
    expect(plantHintFor(shield, { alive: true, seated: false, carried: 1 })).toEqual({ ready: false });
    expect(plantHintText({ ready: false }).text).toMatch(/another weapon/);
  });
  it('is gone for other weapons, shields that do not plant, dead or seated', () => {
    for (const id of ['core.pistol', 'core.zulu_shield', 'core.gladiator_shield', 'core.knife']) expect(plantHintFor(getWeapon(id), { alive: true, seated: false, carried: 2 })).toBeNull();
    expect(plantHintFor(shield, { alive: false, seated: false, carried: 2 })).toBeNull();
    expect(plantHintFor(shield, { alive: true, seated: true, carried: 2 })).toBeNull();
    expect(plantHintFor(null, { alive: true, seated: false, carried: 2 })).toBeNull();
  });
  it('names the Reload key as bound, and Options → Controls says Reload plants a shield', () => {
    kb._resetBindingsCache();
    expect(kb.hintKey('reload')).toBe('R');
    kb.setBindings(kb.setKey(kb.bindings(), 'reload', 0, 'KeyP'), true);
    expect(kb.hintKey('reload')).toBe('P');
    expect(kb.bindAction('reload')!.label).toMatch(/plant a shield/i);
    expect(kb.PAD_HINTS.reload).toBe('X');
  });
});
