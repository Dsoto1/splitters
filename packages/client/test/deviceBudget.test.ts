/**
 * The device's memory cap (game/deviceBudget.ts; QUEUE Bugs "St. Jasper's on an iPad, High"): which devices get the
 * 1024 texture tier and a GPU budget, what a texture is cut to, and the retries a failed model file gets.
 */
import { describe, expect, it } from 'vitest';
import { capFor, deviceBudget, deviceKind, heldQuality, highEffects, highTargetsMB, IPAD_BUDGET_MB, IPHONE_BUDGET_MB, isRenderTargetFailure, mipsToDrop, RENDER_TARGET_SHARE, scaledSize, textureBytes } from '../src/game/deviceBudget.ts';
import { retrying } from '../src/content/retryLoad.ts';

const SAFARI_IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';
const IPAD_UA = 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const CHROME_MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

describe('which devices are capped', () => {
  it("an iPad's Safari (a Mac's user agent with touch points) and an iPadOS user agent are iPads", () => {
    expect(deviceKind({ userAgent: SAFARI_IPAD, maxTouchPoints: 5 })).toBe('ipad');
    expect(deviceKind({ userAgent: IPAD_UA, maxTouchPoints: 5 })).toBe('ipad');
  });
  it('a Mac is a desktop: same user agent, no touch points (or one, a touch bar emulation)', () => {
    expect(deviceKind({ userAgent: SAFARI_IPAD, maxTouchPoints: 0 })).toBe('desktop');
    expect(deviceKind({ userAgent: CHROME_MAC, maxTouchPoints: 1, deviceMemory: 8 })).toBe('desktop');
  });
  it('an iPhone; a browser saying 4 GB or less is small-memory; 8 GB is a desktop', () => {
    expect(deviceKind({ userAgent: IPHONE, maxTouchPoints: 5 })).toBe('iphone');
    expect(deviceKind({ userAgent: ANDROID, maxTouchPoints: 5, deviceMemory: 4 })).toBe('small-memory');
    expect(deviceKind({ userAgent: ANDROID, maxTouchPoints: 5, deviceMemory: 8 })).toBe('desktop');
  });
  it('iPads get the 1024 tier and the iPad budget, iPhones and 2 GB browsers the smaller one, desktops nothing', () => {
    expect(deviceBudget({ userAgent: SAFARI_IPAD, maxTouchPoints: 5 })).toEqual({ kind: 'ipad', textureCap: 1024, gpuBudgetMB: IPAD_BUDGET_MB });
    expect(deviceBudget({ userAgent: IPHONE, maxTouchPoints: 5 })).toEqual({ kind: 'iphone', textureCap: 1024, gpuBudgetMB: IPHONE_BUDGET_MB });
    expect(deviceBudget({ userAgent: ANDROID, maxTouchPoints: 5, deviceMemory: 2 }).gpuBudgetMB).toBe(IPHONE_BUDGET_MB);
    expect(deviceBudget({ userAgent: ANDROID, maxTouchPoints: 5, deviceMemory: 4 }).gpuBudgetMB).toBe(IPAD_BUDGET_MB);
    expect(deviceBudget({ userAgent: CHROME_MAC, maxTouchPoints: 0, deviceMemory: 8 })).toEqual({ kind: 'desktop', textureCap: null, gpuBudgetMB: null });
  });
  it('?texcap= forces it either way', () => {
    expect(deviceBudget({ userAgent: SAFARI_IPAD, maxTouchPoints: 5, force: 'off' }).textureCap).toBeNull();
    expect(deviceBudget({ userAgent: CHROME_MAC, maxTouchPoints: 0, force: '1024' })).toMatchObject({ textureCap: 1024, gpuBudgetMB: IPAD_BUDGET_MB });
    expect(deviceBudget({ userAgent: CHROME_MAC, maxTouchPoints: 0, force: '512' }).textureCap).toBe(512);
  });
});

describe('the budget', () => {
  const ipad = deviceBudget({ userAgent: SAFARI_IPAD, maxTouchPoints: 5 });
  it('within it, 1024; past it (or once stepped down, as after a lost context) 512; no cap stays none', () => {
    expect(capFor(ipad, 300, false)).toBe(1024);
    expect(capFor(ipad, IPAD_BUDGET_MB + 1, false)).toBe(512);
    expect(capFor(ipad, 100, true)).toBe(512);
    expect(capFor({ kind: 'desktop', textureCap: null, gpuBudgetMB: null }, 5000, true)).toBeNull();
  });
  it("High's held gun is Medium's copy under a cap; Low and Medium unchanged; no cap keeps High", () => {
    expect(heldQuality('high', 1024)).toBe('medium');
    expect(heldQuality('medium', 1024)).toBe('medium');
    expect(heldQuality('low', 512)).toBe('low');
    expect(heldQuality('high', null)).toBe('high');
  });
});

describe('what a texture is cut to', () => {
  const chain = (n: number) => Array.from({ length: Math.log2(n) + 1 }, (_, i) => ({ width: n >> i, height: n >> i }));
  it("a 2048 KTX2 map drops its top level at 1024 and two at 512; a 1024 one none; a single level can't drop", () => {
    expect(mipsToDrop(chain(2048), 1024)).toBe(1);
    expect(mipsToDrop(chain(2048), 512)).toBe(2);
    expect(mipsToDrop(chain(1024), 1024)).toBe(0);
    expect(mipsToDrop([{ width: 2048, height: 2048 }], 1024)).toBe(0);
    expect(mipsToDrop(chain(2048), null)).toBe(0);
  });
  it('an image is drawn down with its shape kept, and left alone when it fits', () => {
    expect(scaledSize(2048, 2048, 1024)).toEqual({ width: 1024, height: 1024 });
    expect(scaledSize(2048, 512, 1024)).toEqual({ width: 1024, height: 256 });
    expect(scaledSize(1024, 1024, 1024)).toBeNull();
    expect(scaledSize(4096, 4096, null)).toBeNull();
  });
  it('a compressed texture counts at its own bytes a texel (the readout counted four)', () => {
    const astc = textureBytes({ width: 2048, height: 2048, format: 0x93b0, generateMipMaps: true });
    const rgba = textureBytes({ width: 2048, height: 2048, format: 5, type: 0, generateMipMaps: true });
    expect(rgba / astc).toBeCloseTo(4);
    expect(textureBytes({ width: 1024, height: 1024, format: 0x9274 })).toBe(512 * 1024);
  });
});

describe('a failed load is tried again', () => {
  const now = () => Promise.resolve();
  it('twice more, then its caller hears; a success on the way is what it gets', async () => {
    let n = 0;
    await expect(retrying(() => (++n < 3 ? Promise.reject(new Error('dropped')) : Promise.resolve('model')), () => true, [1, 1], now)).resolves.toBe('model');
    expect(n).toBe(3);
    n = 0;
    await expect(retrying(() => (n++, Promise.reject(new Error('gone'))), () => true, [1, 1], now)).rejects.toThrow('gone');
    expect(n).toBe(3);
  });
  it('not once the scene has gone', async () => {
    let n = 0;
    await expect(retrying(() => (n++, Promise.reject(new Error('x'))), () => false, [1, 1], now)).rejects.toThrow('x');
    expect(n).toBe(1);
  });
});

describe("High's render targets (crash reports 2026-12-02: an iPad's Safari on High, 'Unable to create texture')", () => {
  // An iPad Pro's 1366 x 1024 points at Auto's 1.25 pixels per point; a 1440p desktop.
  const IPAD_PX = 1708 * 1280;
  const DESKTOP_PX = 2560 * 1440;
  const webgl2 = { maxSamples: 4, drawBuffers: true, webgl2: true, webgpu: false };
  const ipad = deviceBudget({ userAgent: SAFARI_IPAD, maxTouchPoints: 5 });
  const mac = deviceBudget({ userAgent: SAFARI_IPAD, maxTouchPoints: 0 });

  it("an iPad's High draws no ambient occlusion (its pre-pass is the MultiRenderTarget that failed) and stays within its share", () => {
    const fx = highEffects(ipad, { ...webgl2, pixels: IPAD_PX });
    expect(fx.ssao).toBe(false);
    expect(fx.samples).toBe(4);
    expect(fx.estimateMB).toBeLessThanOrEqual(IPAD_BUDGET_MB * RENDER_TARGET_SHARE);
    // With the pre-pass it was far past it.
    expect(highTargetsMB(IPAD_PX, 4, true)).toBeGreaterThan(IPAD_BUDGET_MB * RENDER_TARGET_SHARE);
  });
  it('a phone with a big drawing buffer also gives up samples to stay within its share', () => {
    const phone = deviceBudget({ userAgent: IPHONE, maxTouchPoints: 5 });
    const fx = highEffects(phone, { ...webgl2, pixels: 2532 * 1170 });
    expect(fx.ssao).toBe(false);
    expect(fx.samples).toBeLessThan(4);
    expect(fx.estimateMB).toBeLessThanOrEqual(IPHONE_BUDGET_MB * RENDER_TARGET_SHARE);
  });
  it('a desktop is as before: ambient occlusion and 4x multisampling', () => {
    expect(highEffects(mac, { ...webgl2, pixels: DESKTOP_PX })).toMatchObject({ ssao: true, samples: 4 });
  });
  it("the GL's limits: no multiple draw buffers, no ambient occlusion; its sample count caps ours; WebGL1 and WebGPU", () => {
    expect(highEffects(mac, { ...webgl2, drawBuffers: false, pixels: DESKTOP_PX }).ssao).toBe(false);
    expect(highEffects(mac, { ...webgl2, maxSamples: 2, pixels: DESKTOP_PX }).samples).toBe(2);
    expect(highEffects(mac, { ...webgl2, webgl2: false, pixels: DESKTOP_PX }).samples).toBe(1);
    expect(highEffects(mac, { ...webgl2, webgpu: true, pixels: DESKTOP_PX })).toMatchObject({ ssao: false, samples: 4 });
  });
  it('which errors are a render target the card would not make (the fallback switches the effect off for these only)', () => {
    expect(isRenderTargetFailure(new Error('Unable to create texture'))).toBe(true);
    expect(isRenderTargetFailure(new Error('Unable to create multi sampled framebuffer'))).toBe(true);
    expect(isRenderTargetFailure(new Error('Unable to create render buffer'))).toBe(true);
    expect(isRenderTargetFailure(new TypeError("Cannot read properties of undefined (reading 'x')"))).toBe(false);
    expect(isRenderTargetFailure('Unable to create program')).toBe(false);
  });
});
