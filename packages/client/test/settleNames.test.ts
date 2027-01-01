import { beforeEach, describe, expect, it, vi } from 'vitest';
import { groundFitSection, settleNames } from '../src/editor/groundFitPanel.ts';
import type { EditorApp } from '../src/editor/editorApp.ts';
import { pageDom, type El } from './pageDom.ts';

/**
 * TWO-SETTLES: with several props picked MapMaker showed "Settle on ground" and, further down, "Settle onto the ground".
 * The first sets each one down on what is under it, the second takes all of them down as one onto the lawn; the names now
 * say which is which.
 */
describe('the two ways to settle what is picked', () => {
  beforeEach(() => void pageDom());

  it('are told apart by their names: each prop on what is under it, or all as one onto the ground', () => {
    const { props, all } = settleNames(3);
    expect(props).toMatch(/each prop on what's under it/);
    expect(all).toMatch(/as one onto the ground/);
    // One thing picked: neither "each" nor "as one".
    expect(settleNames(1)).toEqual({ props: "Settle on what's under it", all: 'Settle onto the ground' });
  });

  it('the Ground section names its button by how much is picked', () => {
    const named = (picked: number) => {
      const app = { selCount: () => picked, groundBlend: 6, edits: { settleOnGround: vi.fn(), fitGround: vi.fn() } };
      const box = groundFitSection(app as unknown as EditorApp) as unknown as El;
      return box.querySelector('#ed-settle-ground')?.textContent;
    };
    expect(named(1)).toBe('Settle onto the ground');
    expect(named(4)).toBe('Settle as one onto the ground');
  });
});
