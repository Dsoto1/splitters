import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * index.html's start-up watchdog (LD02): run its inline script against a stand-in page and check what it shows when
 * the game's code fails to load, hangs, throws before starting, or starts (late or on time).
 */
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
const watch = scripts.find((m) => m[2]!.includes('__bootWatch'));

interface Page {
  win: { __bootWatch?: { started(): void; state(): string } };
  panel: { hidden: boolean; role: string | null; text: string; focused: number };
  fire(target: unknown, extra?: Record<string, unknown>): void;
  domReady(): void;
}

function load(opts: { panelParsed?: boolean } = {}): Page {
  let parsed = opts.panelParsed ?? true;
  const listeners: ((e: unknown) => void)[] = [];
  const ready: (() => void)[] = [];
  const panel = { hidden: true, role: null as string | null, text: '', focused: 0 };
  const el = {
    get hidden() {
      return panel.hidden;
    },
    set hidden(v: boolean) {
      panel.hidden = v;
    },
    setAttribute: (k: string, v: string) => k === 'role' && (panel.role = v),
    querySelector: (sel: string) =>
      sel === 'p'
        ? {
            set textContent(t: string) {
              panel.text = t;
            },
          }
        : { focus: () => panel.focused++ },
  };
  const document = {
    getElementById: (id: string) => (id === 'boot-fail' && parsed ? el : null),
    addEventListener: (type: string, f: () => void) => type === 'DOMContentLoaded' && ready.push(f),
  };
  const win: Page['win'] = {};
  const addEventListener = (type: string, f: (e: unknown) => void, capture?: boolean) => {
    expect(type).toBe('error');
    // Load errors don't bubble: only a capturing listener on the window sees a script's.
    expect(capture).toBe(true);
    listeners.push(f);
  };
  new Function('window', 'document', 'addEventListener', watch![2]!)(win, document, addEventListener);
  return {
    win,
    panel,
    fire: (target, extra = {}) => listeners.forEach((f) => f({ target, ...extra })),
    domReady: () => ((parsed = true), ready.splice(0).forEach((f) => f())),
  };
}

const moduleScript = { tagName: 'SCRIPT', type: 'module' };
const classicScript = { tagName: 'SCRIPT', type: '' };

describe('the start-up watchdog in index.html', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('is an inline classic script, before every other script, with its Reload line inside the loading screen', () => {
    expect(watch, 'the watchdog script').toBeTruthy();
    expect(watch![1]!.trim(), 'inline and classic: nothing to fetch, runs as it is parsed').toBe('');
    expect(scripts.indexOf(watch!)).toBe(0);
    expect(html).toMatch(/<div id="boot"[^>]*>.*<div id="boot-fail" hidden><p><\/p><button type="button" onclick="location\.reload\(\)">Reload<\/button><\/div><\/div>/);
    // Calm (Reduce flashing): nothing in its styles animates.
    const css = html.match(/#boot-fail[^\n]*/g) ?? [];
    expect(css.length).toBeGreaterThan(0);
    for (const line of css) expect(line).not.toMatch(/animation|transition/);
  });

  it('says at once when the game\'s code fails to load, with Reload focused', () => {
    const p = load();
    p.fire(moduleScript);
    expect(p.panel.hidden).toBe(false);
    expect(p.panel.role).toBe('alert');
    expect(p.panel.text).toMatch(/didn't load.*new version/);
    expect(p.panel.focused).toBe(1);
    expect(p.win.__bootWatch!.state()).toBe('failed');
    // A failure stays a failure (the slow line doesn't replace it).
    vi.advanceTimersByTime(20_000);
    expect(p.panel.text).toMatch(/didn't load/);
    expect(p.panel.focused).toBe(1);
  });

  it('says a start that takes too long may be slow, and goes when the game starts after all', () => {
    const p = load();
    vi.advanceTimersByTime(14_000);
    expect(p.panel.hidden).toBe(true);
    vi.advanceTimersByTime(1_000);
    expect(p.panel.hidden).toBe(false);
    expect(p.panel.role).toBe('status');
    expect(p.panel.text).toMatch(/longer than it should/);
    // Late success: the line goes and nothing else happens (no reload, no second start).
    p.win.__bootWatch!.started();
    expect(p.panel.hidden).toBe(true);
    expect(p.win.__bootWatch!.state()).toBe('started');
    p.fire(moduleScript);
    expect(p.panel.hidden).toBe(true);
  });

  it('turns a slow start into a failure when the code then fails', () => {
    const p = load();
    vi.advanceTimersByTime(15_000);
    p.fire(moduleScript);
    expect(p.panel.text).toMatch(/didn't load/);
    expect(p.panel.role).toBe('alert');
  });

  it('stands down once the game starts', () => {
    const p = load();
    p.win.__bootWatch!.started();
    vi.advanceTimersByTime(60_000);
    p.fire(moduleScript);
    p.fire(undefined, { filename: 'https://example.test/assets/index-abc.js' });
    expect(p.panel.hidden).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('ignores the sign-in settings script and other files; a throw in the game\'s code before it starts is a failure', () => {
    const p = load();
    p.fire(classicScript);
    p.fire({ tagName: 'LINK' });
    p.fire({ tagName: 'IMG' });
    p.fire(undefined, { filename: 'https://example.test/auth-config.js' });
    expect(p.panel.hidden).toBe(true);
    p.fire(undefined, { filename: 'https://example.test/assets/index-abc.js' });
    expect(p.panel.hidden).toBe(false);
    expect(p.panel.text).toMatch(/didn't load/);
  });

  it('waits for the page to be parsed when a failure comes first', () => {
    const p = load({ panelParsed: false });
    p.fire(moduleScript);
    expect(p.panel.hidden).toBe(true);
    p.domReady();
    expect(p.panel.hidden).toBe(false);
    expect(p.panel.text).toMatch(/didn't load/);
  });
});
