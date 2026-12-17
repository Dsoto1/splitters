import { afterEach, describe, expect, it, vi } from 'vitest';
import { firstLaunchSetup, gpuTier, setupFor, setupLine } from '../src/firstLaunch.ts';

const memory = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};

/** First-launch auto-setup (src/firstLaunch.ts): settings for the device on a first launch, nothing saved ever overridden. */
describe('first launch', () => {
  it('reads a graphics chip', () => {
    expect(gpuTier('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)')).toBe('low');
    expect(gpuTier('ANGLE (NVIDIA, NVIDIA GeForce RTX 3070 Direct3D11 vs_5_0 ps_5_0, D3D11)')).toBe('high');
    expect(gpuTier('Apple M2 Max')).toBe('high');
    expect(gpuTier('ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11)')).toBe('mid');
    expect(gpuTier('Apple GPU')).toBe('mid');
    expect(gpuTier('unknown')).toBe('mid');
  });

  it('picks by device: phones light, tablets Medium at Auto, computers by their chip, a software renderer low', () => {
    expect(setupFor('phone', 'high')).toMatchObject({ quality: 'low', scale: 'performance', controls: 'touch' });
    expect(setupFor('tablet', 'mid')).toMatchObject({ quality: 'medium', scale: 'auto', controls: 'touch' });
    expect(setupFor('computer', 'high')).toMatchObject({ quality: 'high', scale: 'auto', controls: 'keyboard' });
    expect(setupFor('computer', 'mid')).toMatchObject({ quality: 'medium', scale: 'auto' });
    expect(setupFor('computer', 'low')).toMatchObject({ quality: 'low', scale: 'performance' });
    expect(setupLine(setupFor('computer', 'high'))).toBe('Set up for this computer: High graphics · keyboard and mouse or a controller');
  });

  it('saves the pick once, and never touches settings already saved', () => {
    const fresh = memory();
    const s = firstLaunchSetup({ automated: false, asked: false, store: fresh, renderer: () => 'NVIDIA GeForce RTX 4080', kind: 'computer' });
    expect(s?.quality).toBe('high');
    expect(fresh.m.get('tiletrigger.graphics')).toBe('high');
    expect(fresh.m.get('tiletrigger.renderScale')).toBe('auto');
    // The next launch: set up already.
    expect(firstLaunchSetup({ automated: false, asked: false, store: fresh, renderer: () => 'x', kind: 'computer' })).toBeNull();
    // A player's own Low stays Low.
    const saved = memory({ 'tiletrigger.graphics': 'low' });
    expect(firstLaunchSetup({ automated: false, asked: false, store: saved, renderer: () => 'NVIDIA GeForce RTX 4080', kind: 'computer' })).toBeNull();
    expect(saved.m.get('tiletrigger.graphics')).toBe('low');
    expect(saved.m.has('tiletrigger.renderScale')).toBe(false);
    // Browser tests skip it unless they ask.
    const test = memory();
    expect(firstLaunchSetup({ automated: true, asked: false, store: test, kind: 'phone' })).toBeNull();
    expect(test.m.size).toBe(0);
    expect(firstLaunchSetup({ automated: true, asked: true, store: test, kind: 'phone' })?.quality).toBe('low');
  });
});

/**
 * GPT audit LD05 (docs/audits/gpt/LAUNCH.md on wip/gpt-engine-audit): a write that fails part-way through first launch
 * kept a partial setup (a SwiftShader computer: Low quality stored, the Performance scale not, so Auto: 1.25 instead of
 * 0.75 at pixel ratio 2), and the next launch marked that partial state as the player's own. Each visit here is a fresh
 * module (the live settings are per visit), on one browser's storage, read back by the game's own readers.
 */
describe('first launch with failing writes (GPT audit LD05)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  const SETTINGS = ['tiletrigger.graphics', 'tiletrigger.renderScale'];
  /** localStorage whose `n`th write (1-based) fails, or every write from `n` on with `after`, or reads too with `reads`. */
  function storage(init: Record<string, string> = {}) {
    const data = new Map(Object.entries(init));
    const s = {
      writes: 0,
      fail: (_n: number, _key: string) => false,
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => {
        s.writes++;
        if (s.fail(s.writes, k)) throw new DOMException('quota', 'QuotaExceededError');
        data.set(k, v);
      },
      data,
    };
    return s;
  }
  /** A visit: the boot's first-launch step on a SwiftShader computer, then what the game's readers say. */
  async function visit(ls: ReturnType<typeof storage>) {
    vi.resetModules();
    vi.stubGlobal('localStorage', ls);
    vi.stubGlobal('window', { devicePixelRatio: 2, location: { search: '' }, dispatchEvent: () => true });
    const fl = await import('../src/firstLaunch.ts');
    const gs = await import('../src/game/graphicsSettings.ts');
    const setup = fl.firstLaunchSetup({ automated: false, asked: false, renderer: () => 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)', kind: 'computer' });
    return { setup, quality: gs.loadGraphicsQuality(), scale: gs.loadRenderScale(), ratio: gs.renderRatio(gs.loadRenderScale(), 2) };
  }

  it("the audit's case: only the scale's write fails; Low and Performance hold this visit, and the next launch finishes the setup", async () => {
    const ls = storage();
    ls.fail = (_n, k) => k === 'tiletrigger.renderScale';
    const first = await visit(ls);
    expect(first.setup?.quality).toBe('low');
    expect([first.quality, first.scale, first.ratio]).toEqual(['low', 'performance', 0.75]);
    // Writes work again: the next launch completes the automatic choice (it isn't taken for a player's own Low).
    ls.fail = () => false;
    const next = await visit(ls);
    expect([next.quality, next.scale, next.ratio]).toEqual(['low', 'performance', 0.75]);
    expect(ls.data.get('tiletrigger.renderScale')).toBe('performance');
    expect(ls.data.get('tiletrigger.graphics')).toBe('low');
  });

  it('a failure at any one write, or from any write on: Low and Performance this visit and after the next launch', async () => {
    for (const after of [false, true]) {
      for (let n = 1; n <= 4; n++) {
        const ls = storage();
        ls.fail = (w) => (after ? w >= n : w === n);
        const first = await visit(ls);
        expect([first.quality, first.scale], `write ${n}${after ? ' on' : ''}`).toEqual(['low', 'performance']);
        ls.fail = () => false;
        const next = await visit(ls);
        expect([next.quality, next.scale], `write ${n}${after ? ' on' : ''}, next launch`).toEqual(['low', 'performance']);
        expect(SETTINGS.map((k) => ls.data.get(k)), `write ${n}${after ? ' on' : ''}, stored`).toEqual(['low', 'performance']);
        // And a third launch changes nothing.
        const writes = ls.writes;
        expect((await visit(ls)).setup).toBeNull();
        expect(ls.writes).toBe(writes);
      }
    }
  });

  it('a malformed setup marker or an invalid saved quality does not stop the setup; valid player choices are kept', async () => {
    const bad = storage({ 'tiletrigger.setup': 'garbage' });
    expect((await visit(bad)).setup?.quality).toBe('low');
    expect(SETTINGS.map((k) => bad.data.get(k))).toEqual(['low', 'performance']);
    const invalid = storage({ 'tiletrigger.graphics': 'ultra' });
    expect((await visit(invalid)).setup?.quality).toBe('low');
    expect(SETTINGS.map((k) => invalid.data.get(k))).toEqual(['low', 'performance']);
    // A player's own High and Native, or a single setting of theirs, stay as they are.
    const mine = storage({ 'tiletrigger.graphics': 'high', 'tiletrigger.renderScale': 'native' });
    const v = await visit(mine);
    expect([v.setup, v.quality, v.scale]).toEqual([null, 'high', 'native']);
    const one = storage({ 'tiletrigger.renderScale': 'native' });
    expect((await visit(one)).setup).toBeNull();
    expect(one.data.has('tiletrigger.graphics')).toBe(false);
  });
});
