// Descriptions compared without writing them down (game/sameFields.ts; a crowd's looks, every picture).
import { describe, expect, it } from 'vitest';
import { sameFields } from '../src/game/sameFields.ts';

describe('two descriptions', () => {
  const all: object[] = [
    { look: 'core.dale' },
    { look: 'core.dale', size: 1.2 },
    { look: 'core.dale', size: undefined },
    { look: undefined },
    { look: 'core.larry' },
    { creature: 'imp', armed: true },
    { creature: 'imp' },
    { npc: { color: '#fff', scale: 1, female: true } },
    { npc: { color: '#fff', scale: 1, female: false } },
    { npc: { color: '#fff', scale: 1, female: true, zombie: true } },
    { npc: undefined },
    {},
  ];
  it('are the same exactly when their JSON is', () => {
    for (const p of all) for (const q of all) expect(sameFields(p, structuredClone(q)), `${JSON.stringify(p)} and ${JSON.stringify(q)}`).toBe(JSON.stringify(p) === JSON.stringify(q));
  });
});
