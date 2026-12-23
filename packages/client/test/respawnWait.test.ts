import { describe, expect, it } from 'vitest';
import { RespawnWait } from '../src/game/respawnWait.ts';
import { Hud } from '../src/game/hud.ts';

/** The respawn key does nothing for five seconds after an enemy's hit: the player who presses it reads how long is left. */
describe('the respawn key under fire', () => {
  it('says nothing for being hit, counts down after a press, and goes when the key works again', () => {
    const w = new RespawnWait();
    expect(w.text(false, 5, true, 0)).toBeNull();
    expect(w.text(true, 4, true, 1000)).toBe('Under fire: respawn in 4 s');
    expect(w.text(false, 3, true, 2000)).toBe('Under fire: respawn in 3 s');
    // Hit again: it starts over, still counting.
    expect(w.text(false, 5, true, 2100)).toBe('Under fire: respawn in 5 s');
    expect(w.text(false, 0, true, 7100)).toBeNull();
    // The next hit's wait is silent until the next press.
    expect(w.text(false, 5, true, 9000)).toBeNull();
  });

  it('is gone on death, and a press with nothing in the way says nothing', () => {
    const w = new RespawnWait();
    w.text(true, 4, true, 0);
    expect(w.text(false, 4, false, 100)).toBeNull();
    expect(w.text(false, 4, true, 200)).toBeNull();
    expect(w.text(true, 0, true, 1000)).toBeNull();
  });

  it("a press just before the host's word of the hit still gets its answer", () => {
    const w = new RespawnWait();
    expect(w.text(true, 0, true, 0)).toBeNull();
    expect(w.text(false, 5, true, 120)).toBe('Under fire: respawn in 5 s');
    const late = new RespawnWait();
    late.text(true, 0, true, 0);
    expect(late.text(false, 5, true, 2000)).toBeNull();
  });

  it('shares the message line and gives way: any other message keeps it', () => {
    const classes = new Set<string>();
    const message = { textContent: '', classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c), contains: (c: string) => classes.has(c) } };
    (globalThis as { window?: unknown }).window ??= globalThis;
    const hud = Object.assign(Object.create(Hud.prototype) as object, { message, countText: null }) as unknown as Hud;
    hud.setCountMessage('Under fire: respawn in 4 s');
    hud.setCountMessage('Under fire: respawn in 3 s');
    expect([message.textContent, classes.has('on')]).toEqual(['Under fire: respawn in 3 s', true]);
    hud.showMessage('The hill has moved!', 2);
    hud.setCountMessage('Under fire: respawn in 2 s');
    hud.setCountMessage(null);
    expect([message.textContent, classes.has('on')]).toEqual(['The hill has moved!', true]);
    // News already on the line stays (a flag taken, the last round): the count waits until it has gone.
    hud.setCountMessage('Under fire: respawn in 4 s');
    expect(message.textContent).toBe('The hill has moved!');
    classes.delete('on');
    hud.setCountMessage('Under fire: respawn in 3 s');
    expect([message.textContent, classes.has('on')]).toEqual(['Under fire: respawn in 3 s', true]);
    hud.setCountMessage(null);
    expect(classes.has('on')).toBe(false);
  });
});
