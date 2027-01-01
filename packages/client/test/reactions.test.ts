import { describe, expect, it } from 'vitest';
import { CORE_LOOKS, type Vec3 } from '@tiletrigger/shared';
import { SOUNDS, type PlayOptions } from '../src/audio/audio.ts';
import { DOWNS, EFFORT_GAP, HARD_LANDING, HURTS, HURT_GAP, HURT_REACH, JUMPS, Reactions, WINDOW, reactionIds, reactionKind } from '../src/audio/reactions.ts';
import table from '../../../content/character-reactions.json';

const at = (x: number): Vec3 => ({ x, y: 0, z: 0 });
const make = (look: (slot: number) => string | undefined = () => 'core.abe') => {
  const said: { id: string; o: PlayOptions }[] = [];
  const r = new Reactions({ play: (id, o) => void said.push({ id, o }), distance: (p) => Math.abs(p.x) }, look);
  return { said, r };
};

describe('characters\' wordless reactions (docs/AUDIO.md)', () => {
  it('only plays clips the library ships, each a short one', () => {
    for (const id of reactionIds()) expect(SOUNDS[id], id).toBeDefined();
    for (const [kind, moments] of Object.entries(table.kinds))
      for (const c of Object.values(moments).flat() as { id: string; s: number }[]) expect(c.s, `${kind} ${c.id}`).toBeLessThanOrEqual(1);
    // No clip with words, no child's cry.
    const wordy = /Cover Me|Don't Give|Tango|Activate|Authorised|Humans Are|Incoming|Child|Laugh|gibberish/;
    for (const id of reactionIds()) expect((SOUNDS[id] as { label?: string }).label ?? '', id).not.toMatch(wordy);
  });

  it('gives every character a kind, by name, theme or body', () => {
    for (const l of CORE_LOOKS) expect(table.kinds).toHaveProperty(reactionKind(l.id));
    for (const id of Object.keys(table.byLook)) expect(CORE_LOOKS.some((l) => l.id === id), id).toBe(true);
    expect(reactionKind('core.abe')).toBe('man');
    expect(reactionKind('core.cleopatra')).toBe('woman');
    expect(reactionKind('core.t350')).toBe('robot');
    expect(reactionKind('core.shiba')).toBe('dog');
    expect(reactionKind('core.sumopig')).toBe('pig');
    expect(reactionKind(undefined)).toBe('man');
  });

  it('says a hit at the end of the message, and only the cry when it killed', () => {
    const { said, r } = make();
    r.hurt(3, at(5), null, 1000);
    expect(said).toHaveLength(0);
    r.down(3, at(5), null, 1000);
    r.settle(1000);
    expect(said).toHaveLength(1);
    expect(table.kinds.man.down.map((c) => c.id)).toContain(said[0]!.id);
  });

  it('lets one person cry out once in a while, not at every hit', () => {
    const { said, r } = make();
    for (let t = 0; t < HURT_GAP; t += 100) {
      r.hurt(3, at(5), null, t);
      r.settle(t);
    }
    expect(said).toHaveLength(1);
    r.hurt(3, at(5), null, HURT_GAP);
    r.settle(HURT_GAP);
    expect(said).toHaveLength(2);
  });

  it('keeps a crowd to a few voices, and the far ones silent', () => {
    const { said, r } = make();
    for (let s = 0; s < 64; s++) r.hurt(s, at(5), null, 0);
    r.settle(0);
    expect(said).toHaveLength(HURTS);
    for (let s = 0; s < 64; s++) r.down(s, at(5), null, 10);
    expect(said).toHaveLength(HURTS + DOWNS);
    r.hurt(99, at(HURT_REACH + 1), null, WINDOW * 2);
    r.settle(WINDOW * 2);
    expect(said).toHaveLength(HURTS + DOWNS);
  });

  it('always lets your own be heard, centred and under the world\'s', () => {
    const { said, r } = make();
    for (let s = 0; s < 8; s++) r.down(s, at(5), null, 0);
    said.length = 0;
    r.down(20, undefined, true, 1);
    expect(said).toHaveLength(1);
    expect(said[0]!.o.at).toBeUndefined();
  });

  it('lets your own hurt be heard over the most a crowd may start, and counts it for the others', () => {
    const { said, r } = make();
    for (let s = 0; s < 8; s++) r.hurt(s, at(5), null, 0);
    r.hurt(20, undefined, true, 0);
    r.settle(0);
    expect(said).toHaveLength(HURTS + 1);
    said.length = 0;
    // First in the message, it takes one of the places.
    r.hurt(20, undefined, true, 9000);
    for (let s = 30; s < 38; s++) r.hurt(s, at(5), null, 9000);
    r.settle(9000);
    expect(said).toHaveLength(HURTS);
  });

  it('makes an effort of a heavy landing or a long run of jumps, seldom', () => {
    const { said, r } = make();
    r.landed(0, HARD_LANDING - 1, true, 0);
    expect(said).toHaveLength(0);
    r.landed(0, HARD_LANDING, true, 0);
    r.landed(0, HARD_LANDING, true, 500);
    expect(said).toHaveLength(1);
    for (let i = 1; i < JUMPS; i++) r.jumped(0, true, EFFORT_GAP + i);
    expect(said).toHaveLength(1);
    r.jumped(0, true, EFFORT_GAP + JUMPS);
    expect(said).toHaveLength(2);
  });

  it('says nothing for a character with no voice', () => {
    const { said, r } = make(() => 'core.brickman');
    r.down(1, at(2), null, 0);
    r.landed(0, 20, true, 0);
    expect(said).toHaveLength(0);
  });
});
