import { describe, expect, it } from 'vitest';
import { opacityText, setHidden, setStyle, setText, setTitle } from '../src/game/domWrites.ts';

/** A stand-in element that counts its writes. */
function fakeEl(text = '') {
  let t: string | null = text;
  const css = new Map<string, string>();
  const el = {
    writes: 0,
    get textContent() {
      return t;
    },
    set textContent(v: string | null) {
      el.writes++;
      t = v;
    },
    style: {
      getPropertyValue: (n: string) => css.get(n) ?? '',
      setProperty: (n: string, v: string) => {
        el.writes++;
        css.set(n, v);
      },
    },
  };
  return el;
}

describe('HUD writes (domWrites.ts)', () => {
  it('writes a text only when it changed', () => {
    const el = fakeEl('100');
    setText(el, '100');
    expect(el.writes).toBe(0);
    setText(el, '75');
    expect(el.writes).toBe(1);
    expect(el.textContent).toBe('75');
    setText(el, '75');
    expect(el.writes).toBe(1);
  });

  it('writes a style only when it changed', () => {
    const el = fakeEl();
    setStyle(el, 'width', '50%');
    setStyle(el, 'width', '50%');
    expect(el.writes).toBe(1);
    setStyle(el, 'width', '49%');
    expect(el.writes).toBe(2);
    expect(el.style.getPropertyValue('width')).toBe('49%');
  });

  it('keeps an opacity to three places, in range, so it reads back equal', () => {
    expect(opacityText(1 / 3)).toBe('0.333');
    expect(opacityText(1)).toBe('1');
    expect(opacityText(0)).toBe('0');
    expect(opacityText(-0.2)).toBe('0');
    expect(opacityText(1.4)).toBe('1');
    const el = fakeEl();
    setStyle(el, 'opacity', opacityText(0.33333333));
    setStyle(el, 'opacity', opacityText(0.3333334));
    expect(el.writes).toBe(1);
  });

  it('sets hidden and a tooltip only when they change', () => {
    let writes = 0;
    let h = true;
    let t = '';
    const el = {
      get hidden() {
        return h;
      },
      set hidden(v: boolean) {
        writes++;
        h = v;
      },
      get title() {
        return t;
      },
      set title(v: string) {
        writes++;
        t = v;
      },
    };
    setHidden(el, true);
    setTitle(el, '');
    expect(writes).toBe(0);
    setHidden(el, false);
    setTitle(el, 'Grenades');
    setTitle(el, 'Grenades');
    expect(writes).toBe(2);
    expect(el.hidden).toBe(false);
  });
});
