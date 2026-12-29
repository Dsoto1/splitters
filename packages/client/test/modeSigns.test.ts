import { describe, expect, it, vi } from 'vitest';
import { GAME_MODES } from '@tiletrigger/shared';

/** Enough of the page to draw a sign. */
class El {
  attributes: Record<string, string> = {};
  children: El[] = [];
  setAttribute(k: string, v: string) {
    this.attributes[k] = v;
  }
  append(...c: El[]) {
    this.children.push(...c);
  }
}
vi.stubGlobal('document', { createElementNS: () => new El() });
const { modeIcon } = await import('../src/frontend/modeIcons.ts');
const { modeSign } = await import('../src/frontend/design/modeSigns.ts');
const line = (svg: SVGSVGElement) => (svg as unknown as El).children[0]!.attributes.d!;

describe("the modes' signs", () => {
  it.each([['icon', modeIcon], ['sign', modeSign]] as const)('no two modes have the same %s', (_, draw) => {
    const seen = new Map<string, string>();
    for (const mode of GAME_MODES) {
      const d = line(draw(mode));
      expect(seen.get(d), `${mode} is drawn as`).toBeUndefined();
      seen.set(d, mode);
    }
  });

  // Quick Match shows Deathmatch's icon, Match Setup its sign: a skull in one and a crosshair in the other were two modes.
  it('Deathmatch is the crosshair and Elimination the skull, as sign and as icon', () => {
    const crosshair = (svg: SVGSVGElement) => /M[\d.]+ [\d.]+[hH]\d/.test(line(svg));
    expect([modeSign, modeIcon].map((draw) => crosshair(draw('core.deathmatch')))).toEqual([true, true]);
    expect([modeSign, modeIcon].map((draw) => crosshair(draw('core.elim')))).toEqual([false, false]);
  });
});
