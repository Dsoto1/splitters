/**
 * A texture's bytes on the card, for the device budget (game/deviceBudget.ts) and the memory readout (memoryReadout.ts):
 * compressed formats at their own size, mip chains and cube faces counted. Kept apart and free of the engine so the
 * readout (in the menu's first chunk) can use it.
 */

/** Bytes a texel of the compressed formats the KTX2 transcoder picks (GL enums: ASTC 4x4, BC7, BC1/3, ETC1/2, PVRTC). */
const COMPRESSED_BPT: Readonly<Record<number, number>> = { 0x93b0: 1, 0x93d0: 1, 0x8e8c: 1, 0x8e8d: 1, 0x83f0: 0.5, 0x83f1: 0.5, 0x83f3: 1, 0x9274: 0.5, 0x9275: 0.5, 0x9278: 1, 0x9279: 1, 0x8d64: 0.5, 0x8c00: 0.5, 0x8c02: 0.5 };

/** A texture's bytes on the card: compressed formats at their own size, mip chains and cube faces counted. */
export function textureBytes(t: { width: number; height: number; depth?: number; format?: number; type?: number; generateMipMaps?: boolean; isCube?: boolean; is3D?: boolean; is2DArray?: boolean }): number {
  const texel = COMPRESSED_BPT[t.format ?? -1] ?? (t.type === 1 ? 16 : t.type === 2 ? 8 : 4);
  const layers = t.isCube ? 6 : t.is3D || t.is2DArray ? Math.max(1, t.depth ?? 1) : 1;
  return t.width * t.height * texel * layers * (t.generateMipMaps ? 4 / 3 : 1);
}
