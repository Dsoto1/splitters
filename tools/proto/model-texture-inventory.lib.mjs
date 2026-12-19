// Shared by the prototype tools: bytes of a mip chain at `bpt` bytes a texel (block formats: whole 4x4 blocks).
export function chain(w, h, bpt, block = false) {
  let sum = 0;
  for (;;) {
    sum += block ? Math.ceil(w / 4) * Math.ceil(h / 4) * 16 * bpt : w * h * bpt;
    if (w <= 1 && h <= 1) break;
    [w, h] = [Math.max(1, w >> 1), Math.max(1, h >> 1)];
  }
  return sum;
}
