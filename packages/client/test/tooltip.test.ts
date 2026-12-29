import { describe, expect, it, vi } from 'vitest';
import { installTooltips, tipPlace } from '../src/frontend/tooltip.ts';
import { body, El, page, pageDom } from './pageDom.ts';

// The card that says what a control does (frontend/tooltip.ts), in a window of 1024 × 576: never on what it is about.
const at = (left: number, top: number, width: number, height: number) => ({ left, top, width, height, right: left + width });
const place = (r: ReturnType<typeof at>, w: number, h: number, above?: boolean, vw = 1024, vh = 576) => tipPlace(r, w, h, vw, vh, above);

describe('where a tooltip stands', () => {
  it('at the left of what it is about, level with its middle; at the right where the left has no room', () => {
    expect(place(at(700, 200, 80, 20), 300, 60)).toEqual([390, 180]);
    expect(place(at(40, 200, 80, 20), 300, 60)).toEqual([130, 180]);
  });

  it('inside the window, also at its edges', () => {
    expect(place(at(700, 4, 80, 20), 300, 60)).toEqual([390, 8]);
    expect(place(at(700, 550, 80, 20), 300, 60)).toEqual([390, 508]);
    expect(place(at(40, 200, 200, 20), 300, 60, false, 390, 844)).toEqual([82, 180]);
  });

  it('over what asks for it, clear of it and inside the window', () => {
    expect(place(at(905, 470, 70, 30), 300, 90, true)).toEqual([716, 370]);
    expect(place(at(500, 470, 70, 30), 300, 90, true)).toEqual([385, 370]);
    expect(place(at(12, 700, 60, 45), 300, 90, true, 390, 844)).toEqual([8, 600]);
  });

  it('beside it after all where there is no room over it', () => {
    expect(place(at(700, 80, 80, 20), 300, 90, true)).toEqual(place(at(700, 80, 80, 20), 300, 90));
  });
});

describe('a tooltip under a finger', () => {
  it('stays from a tap until the next, but never over the neighbours of what does something', () => {
    pageDom();
    const html = new El('html');
    vi.stubGlobal('document', Object.assign(page, { documentElement: html }));
    installTooltips(body as unknown as HTMLElement);
    const card = body.lastChild!;
    const about = (tip: string, touch?: string) => {
      const e = new El('button');
      Object.assign(e.dataset, { tip, ...(touch ? { tipTouch: touch } : {}) });
      body.append(e);
      return e;
    };
    const [info, mode] = [about('What this is'), about('How it is played', 'none')];
    const focus = (target: El) => (body.dispatch('focusin', { target }), card.hidden ? null : card.textContent);
    // (The browser gives what was pressed the focus as well.)
    const press = (target: El, pointerType: string) => (body.dispatch('pointerdown', { target, pointerType }), focus(target));
    expect(press(info, 'touch')).toBe('What this is');
    expect(press(mode, 'touch')).toBeNull();
    // By the keyboard, a controller or the mouse it says what it is.
    body.dispatch('keydown');
    expect(focus(mode)).toBe('How it is played');
    expect(press(mode, 'touch')).toBeNull();
    html.dataset.input = 'pad';
    expect(focus(mode)).toBe('How it is played');
    html.dataset.input = 'kbm';
    expect(press(mode, 'mouse')).toBe('How it is played');
  });
});
