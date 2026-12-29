// The post-match card's words for a reward (docs/PLAYER_PROFILES_PLAN.md, Unlocks): what the game calls it elsewhere. A
// Style Pack was "New tileset" here, a word no other screen has.
import { describe, expect, it, vi } from 'vitest';
import { UNLOCKS, levelOf, type MatchProgress, type Unlock, type UnlockKind } from '@tiletrigger/shared';
import { FakeElement } from './fakeDom.ts';

/** An element that has a part for every selector it is asked for (the screen writes its frame as HTML). */
class El extends FakeElement {
  id = '';
  style: Record<string, string> = {};
  private readonly parts = new Map<string, El>();
  override querySelector(s = ''): El {
    return this.parts.get(s) ?? this.parts.set(s, new El('div')).get(s)!;
  }
  querySelectorAll(): El[] {
    return [];
  }
  setAttribute(): void {}
  prepend(): void {}
  focus(): void {}
  remove(): void {
    if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this);
  }
  get parentElement(): El {
    return new El('div');
  }
}
vi.stubGlobal('document', { createElement: (tag: string) => new El(tag) });
vi.stubGlobal('window', { setTimeout: () => 0, clearTimeout: () => undefined, matchMedia: () => ({ matches: false }) });
const { ProgressScreen } = await import('../src/game/progressScreen.ts');
const { loadWeaponTable } = await import('../src/weaponTableLoader.ts');
// A weapon's picture waits for the weapon table: here before the cards are made, so that no load is cut off when this file ends.
await loadWeaponTable();

const one = (kind: UnlockKind): Unlock => UNLOCKS.find((u) => u.kind === kind)!;
/** The words on the card of `u` just unlocked, and on its small picture under "Next" before that. */
function words(u: Unlock): { card: string; next: string } {
  const screen = new ProgressScreen(new El('div') as unknown as HTMLElement);
  const el = screen.el as unknown as El;
  const before = levelOf(100);
  const next = { level: { level: 9, xp: 500, unlocks: [u] }, challenges: [] } as unknown as MatchProgress['next'];
  screen.show({ before, after: levelOf(150), xp: 50, lines: [], unlocked: [u], next, stats: { kills: 1, deaths: 0, assists: 0, accuracy: null, headshots: 0, bestStreak: 1, seconds: 60 } });
  const small = el.querySelector('.mp-next').all().find((e) => e.className === 'mp-next-item')!;
  return { card: el.querySelector('.mp-cards').textContent, next: small.title };
}

describe('a reward on the post-match card', () => {
  it('is called what it is called elsewhere: a Style Pack is one, not a tileset', () => {
    const pack = one('tileset');
    expect(words(pack).card).toContain(`New Style Pack${pack.name}`);
    expect(words(pack).next).toBe(`${pack.name} (Style Pack)`);
    expect(words(one('weapon')).card).toContain('New weapon');
    expect(words(one('character')).card).toContain('New character');
  });
});
