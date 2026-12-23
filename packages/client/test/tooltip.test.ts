import { describe, expect, it } from 'vitest';
import { tipPlace } from '../src/frontend/tooltip.ts';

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
