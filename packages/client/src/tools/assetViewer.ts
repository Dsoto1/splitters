import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { Scene } from '@babylonjs/core/scene';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { CreateLines, CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder';
import provenance from '../../../../content/provenance.json';
import { ModelLibrary } from '../content/models.ts';
import { KhronosTextureContainer2 } from '@babylonjs/core/Misc/khronosTextureContainer2';

/**
 * Asset viewer (team tool, `?mode=assets`): every built model laid out on a
 * 10 cm grid with a +Z forward arrow, plus its source, licence and budget
 * figures, so imports can be checked for orientation, scale and colour.
 */
export async function openAssetViewer(engine: AbstractEngine, canvas: HTMLCanvasElement): Promise<() => void> {
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.16, 0.18, 0.21, 1);
  const camera = new ArcRotateCamera('cam', -Math.PI / 2, 0.55, 4.2, new Vector3(1.1, 0, 0.7), scene);
  camera.minZ = 0.01;
  camera.wheelPrecision = 60;
  camera.attachControl(canvas, true);
  new HemisphericLight('hemi', new Vector3(0.3, 1, 0.2), scene).intensity = 0.9;
  new DirectionalLight('sun', new Vector3(-0.4, -1, 0.5), scene).intensity = 0.6;

  const lines: Vector3[][] = [];
  for (let i = -10; i <= 40; i++) lines.push([new Vector3(i * 0.1, 0, -1), new Vector3(i * 0.1, 0, 2)]);
  for (let j = -10; j <= 20; j++) lines.push([new Vector3(-1, 0, j * 0.1), new Vector3(4, 0, j * 0.1)]);
  const grid = CreateLineSystem('grid', { lines }, scene);
  grid.color = new Color3(0.35, 0.4, 0.46);

  const library = new ModelLibrary(scene);
  const panel = document.createElement('div');
  panel.id = 'asset-panel';
  panel.style.cssText = 'position:fixed;right:0;top:0;bottom:0;width:340px;overflow:auto;background:rgba(21,24,29,.94);padding:12px;font:12px/1.4 system-ui;color:#eee';
  panel.innerHTML = `<h2 style="margin:0 0 8px">Asset viewer</h2><p style="color:#9aa">Orbit: drag · Zoom: wheel · Red arrow = +Z (forward) · Grid = 10 cm</p>`;
  document.body.append(panel);

  // ?set=props (or creatures) shows that folder instead of weapons and vehicles; ?filter=sf_ narrows it by file name.
  const params = new URLSearchParams(location.search);
  const set = params.get('set') ?? 'models';
  const filter = params.get('filter') ?? '';
  const assets = provenance.assets.filter((a) => a.file.startsWith(`${set}/`) && a.file.includes(filter));
  const big = set !== 'models';
  const cols = big ? Math.ceil(Math.sqrt(assets.length)) : 3;
  // Props and creatures are metres across: space them out and pull the camera back.
  const step = big ? 5.5 : 1.1;
  if (big) {
    camera.target = new Vector3(((cols - 1) * step) / 2, 0, ((Math.ceil(assets.length / cols) - 1) * step) / 2);
    camera.radius = cols * step * 1.1;
    camera.maxZ = 1000;
  }
  const roots = await Promise.all(
    assets.map(async (a, i) => {
      const x = (i % cols) * step;
      const z = Math.floor(i / cols) * (big ? step : 0.75) - (big ? 0 : 0.3);
      const root = await library.instantiate(set === 'models' ? a.file.replace(/^models\//, '') : a.file, `asset_${i}`);
      root.position.set(x, big ? 0 : 0.15, z);
      const arrow = CreateLines(`fwd_${i}`, { points: [new Vector3(x, 0.01, z), new Vector3(x, 0.01, z + (big ? 1.5 : 0.3))] }, scene);
      arrow.color = new Color3(1, 0.3, 0.3);
      const row = document.createElement('div');
      row.style.cssText = 'padding:8px 0;border-top:1px solid #333';
      row.innerHTML = `<b>#${i + 1} ${a.file}</b><br>${a.triangles} tris · ${(a.bytes / 1024).toFixed(0)} KiB<br>${a.title} — ${a.creator} (${a.license})<br><span style="color:#9aa">${a.source}</span>`;
      panel.append(row);
      return root;
    }),
  );
  // One prop or creature (?filter=<its file>): a three-quarter view of its front (+Z) that frames it, however tall.
  if (big && roots.length === 1) {
    const { min, max } = roots[0]!.getHierarchyBoundingVectors(true);
    camera.target = min.add(max).scale(0.5);
    camera.alpha = Math.PI / 2 - 0.6;
    camera.beta = 1.2;
    camera.radius = Math.max(1, max.subtract(min).length() * 1.4);
  }
  // PROTO (proto/ktx2-model-maps, never merged): the camera, the scene and a timed KTX2 transcode for tools/proto/ktx2-pictures.mjs.
  Object.assign(window, {
    __assetCam: camera,
    __assetScene: scene,
    __assetRoots: roots,
    __ktx2Decode: async (bytes: Uint8Array) => {
      const k = new KhronosTextureContainer2(engine as never) as unknown as { _decodeAsync: (d: Uint8Array, o?: unknown) => Promise<{ transcodedFormat: number; mipmaps: { width: number; height: number; data: Uint8Array | null }[] }> };
      const t0 = performance.now();
      const d = await k._decodeAsync(bytes, {});
      return { ms: performance.now() - t0, format: d.transcodedFormat, levels: d.mipmaps.length, bytes: d.mipmaps.reduce((s, m) => s + (m.data?.byteLength ?? 0), 0) };
    },
    // PROTO (pilot, tools/proto/ktx2-pilot.mjs): load one model the way the game does (its own ModelLibrary, so nothing is
    // reused), timed: file loaded, every new texture ready, three frames drawn after that, then the card's queue emptied.
    __protoLoad: async (path: string) => {
      const lib = new ModelLibrary(scene);
      const before = new Set(engine.getLoadedTexturesCache());
      const frame = () => new Promise<void>((ok) => scene.onAfterRenderObservable.addOnce(() => ok()));
      const t0 = performance.now();
      const root = await lib.instantiate(path, `proto_${performance.now() | 0}`);
      const loaded = performance.now() - t0;
      const mine = () => engine.getLoadedTexturesCache().filter((t) => !before.has(t));
      while (!mine().every((t) => t.isReady)) await frame();
      const ready = performance.now() - t0;
      for (let i = 0; i < 3; i++) await frame();
      const shown = performance.now() - t0;
      const f0 = performance.now();
      (engine as unknown as { _gl: WebGL2RenderingContext })._gl.finish();
      const finish = performance.now() - f0;
      const BPT: Record<number, number> = { 37492: 0.5, 37496: 1, 36196: 0.5, 37808: 1, 36492: 1, 33776: 0.5, 33779: 1 };
      const textures = mine().map((t) => ({ url: (t.url || '').replace(/^.*\//, ''), width: t.width, height: t.height, format: t.format, mips: t.generateMipMaps, bytes: Math.round(t.width * t.height * (BPT[t.format] ?? 4) * (t.generateMipMaps ? 4 / 3 : 1)) }));
      (window as unknown as { __protoFree: () => Promise<void> }).__protoFree = async () => {
        root.dispose();
        (await lib.load(path)).dispose();
      };
      return { loaded, ready, shown, finish, textures };
    },
  });
  (window as unknown as { __assetsReady: boolean }).__assetsReady = true;

  engine.runRenderLoop(() => scene.render());
  return () => {
    panel.remove();
    scene.dispose();
  };
}
