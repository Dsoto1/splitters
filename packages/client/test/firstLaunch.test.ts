import { describe, expect, it } from 'vitest';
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
