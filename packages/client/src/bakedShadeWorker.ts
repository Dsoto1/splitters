// The baked shade of a level, worked out beside the page (bakedShade.ts shadeAside).
import { shadeAll, type ShadeTask } from './bakedShade.ts';

const here = self as unknown as { onmessage: ((e: MessageEvent<ShadeTask>) => void) | null; postMessage(m: unknown, pass: Transferable[]): void };
here.onmessage = (e) => {
  const made = shadeAll(e.data);
  here.postMessage(
    made,
    // (The arrays are views of somewhat longer ones: each buffer once.)
    made.flatMap((m) => [m.positions, m.normals, m.uvs, m.indices, m.light].map((a) => (a as Float32Array).buffer as ArrayBuffer)),
  );
};
