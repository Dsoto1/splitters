import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import type { DataBuffer } from '@babylonjs/core/Buffers/dataBuffer';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { refillThinInstances } from '../src/game/contextLosses.ts';
import { GodotVfx, seedVfxDraws } from '../src/game/godotVfx.ts';

/**
 * A part of an effect sends its pieces in one buffer (DRAW-CALLS, docs/perf/2026-12-29-draw-calls): what lies on the card
 * for every piece drawn, read as its shader reads it, is what the three buffers held (`?perfoff=fxonebuffer`), in every
 * picture, for effects made anew and ones with parts used again, and after a lost context.
 */

const PACKS = ['explosion_fx', 'hit_fx', 'fire_vfx', 'poison_fx', 'portal_fx', 'smoke_fx'];
const realFetch = globalThis.fetch;
beforeAll(async () => {
  globalThis.fetch = (async (url: string) => {
    const file = new URL(`../public/vfx/${String(url).split('/').pop()!.split('?')[0]!}`, import.meta.url);
    if (!existsSync(file)) return { ok: false, json: async () => null } as unknown as Response;
    return { ok: true, json: async () => JSON.parse(readFileSync(file, 'utf8')) } as unknown as Response;
  }) as typeof fetch;
  await GodotVfx.preload(...PACKS);
});
afterAll(() => {
  globalThis.fetch = realFetch;
  seedVfxDraws(null);
});
const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
  vi.unstubAllGlobals();
});

/** An engine whose buffers hold what was sent to them, and how often something was. */
class Card extends NullEngine {
  readonly held = new Map<DataBuffer, Uint8Array>();
  /** Those that change: Babylon makes a static one again by itself. */
  readonly changing = new Set<DataBuffer>();
  sent = 0;
  bytes = 0;
  private keep(b: DataBuffer, data: Float32Array): DataBuffer {
    this.held.set(b, new Uint8Array(new Float32Array(data).buffer));
    return b;
  }
  override createVertexBuffer(data: Float32Array): DataBuffer {
    return this.keep(super.createVertexBuffer(data), data);
  }
  override createDynamicVertexBuffer(data: Float32Array): DataBuffer {
    const b = this.keep(super.createDynamicVertexBuffer(data), data);
    this.changing.add(b);
    return b;
  }
  override updateDynamicVertexBuffer(b: DataBuffer, data: Float32Array, byteOffset = 0, byteLength?: number): void {
    const from = new Uint8Array(data.buffer, data.byteOffset, byteLength ?? data.byteLength);
    this.held.get(b)!.set(from, byteOffset);
    this.sent++;
    this.bytes += from.length;
  }
}

/** Every piece drawn, as its shader reads it from the card. */
function onCard(card: Card, scene: Scene): number[] {
  const out: number[] = [];
  for (const m of scene.meshes as Mesh[]) {
    if (!m.isEnabled() || !m.thinInstanceCount || !m.isVerticesDataPresent('pextra')) continue;
    out.push(m.thinInstanceCount);
    for (const kind of ['world0', 'world1', 'world2', 'world3', 'pcolor', 'pextra']) {
      const vb = m.getVertexBuffer(kind)!;
      expect(vb.getIsInstanced(), kind).toBe(true);
      expect(vb.getSize(), kind).toBe(4);
      const bytes = card.held.get(vb.getBuffer()!)!;
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      for (let i = 0; i < m.thinInstanceCount; i++) for (let k = 0; k < 4; k++) out.push(view.getFloat32(vb.byteOffset + i * vb.byteStride + k * 4, true));
    }
  }
  return out;
}

const effects = (pack: string): string[] => Object.keys((JSON.parse(readFileSync(new URL(`../public/vfx/${pack}.json`, import.meta.url), 'utf8')) as { effects: Record<string, unknown> }).effects).sort();

function play(one: boolean, lose: boolean): { frames: number[][]; sent: number; bytes: number; reused: number } {
  const card = new Card();
  engines.push(card);
  const s = new Scene(card);
  const cam = new FreeCamera('cam', new Vector3(2, 3, -8), s);
  cam.setTarget(Vector3.Zero());
  s.activeCamera = cam;
  const fx = new GodotVfx(s);
  (fx as unknown as { pieces: { together: boolean } }).pieces.together = one;
  fx.quality = 'high';
  const frames: number[][] = [];
  // Twice: made anew, then with the parts of the first time.
  for (let round = 0; round < 2; round++) {
    for (const pack of PACKS) {
      for (const effect of effects(pack)) {
        seedVfxDraws(77 + effect.length + round);
        fx.play(pack, effect, new Vector3(1, 0.5, 2), { scale: 0.8, up: new Vector3(0, 1, 0.3), yaw: 0.7 });
        // (Begun after this picture's effects were moved: what is there is drawn as it is.)
        frames.push(onCard(card, s));
        for (let f = 0; f < 12; f++) {
          fx.update(50);
          if (lose && f === 6) {
            // The card's memory is gone and comes back empty; the page fills it again.
            for (const b of card.changing) card.held.get(b)!.fill(0);
            refillThinInstances(s);
          }
          frames.push(onCard(card, s));
        }
        for (let f = 0; f < 100; f++) fx.update(60);
      }
    }
  }
  const reused = (fx as unknown as { pieces: { reused: number } }).pieces.reused;
  fx.dispose();
  s.dispose();
  return { frames, sent: card.sent, bytes: card.bytes, reused };
}

describe("an effect's part in one buffer", () => {
  for (const lose of [false, true]) {
    it(`gives the card what three buffers did${lose ? ', after a lost context too' : ''}`, () => {
      const three = play(false, lose);
      const one = play(true, lose);
      expect(one.reused).toBe(three.reused);
      expect(one.reused).toBeGreaterThan(20);
      expect(one.frames.length).toBe(three.frames.length);
      let numbers = 0;
      one.frames.forEach((f, i) => {
        numbers += f.length;
        expect(f.length, `picture ${i}`).toBe(three.frames[i]!.length);
        const at = f.findIndex((x, k) => x !== three.frames[i]![k]);
        expect(at, `picture ${i}`).toBe(-1);
      });
      expect(numbers).toBeGreaterThan(50_000);
      expect(one.sent).toBeLessThan(three.sent * 0.45);
      expect(one.bytes).toBeLessThanOrEqual(three.bytes);
    });
  }
});
