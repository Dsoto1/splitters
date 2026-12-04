import { glbShotMesh, propShotFiles, type MapDocument, type PropMeshReader, type ShotMesh } from '@tiletrigger/shared';
import { versioned } from '../assetUrl.ts';

/**
 * The triangles of a map's prop models, for bullets' shot shapes (shared sim/propShotShapes.ts): fetched by the same
 * URLs the renderer loads the models by (content/models.ts), so mostly from the browser's cache, and read once for
 * both users in this tab: the browser host's match (matchHost.ts) and your shots' prediction (session.ts). Only the
 * last map's are kept.
 */
let kept: { key: string; meshes: Promise<Map<string, ShotMesh>> } | null = null;

/** How many files are fetched at once. */
const PARALLEL = 6;

async function fetchAll(files: readonly string[]): Promise<Map<string, ShotMesh>> {
  const out = new Map<string, ShotMesh>();
  let next = 0;
  const one = async (): Promise<void> => {
    while (next < files.length) {
      const f = files[next++]!;
      try {
        const r = await fetch(versioned(`${import.meta.env.BASE_URL}${f}`));
        if (!r.ok) continue;
        const m = glbShotMesh(new Uint8Array(await r.arrayBuffer()));
        if (m) out.set(f, m);
      } catch {
        // (A file that can't be had: its props stay boxes to shots.)
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(PARALLEL, files.length) }, one));
  return out;
}

/** A reader of the map's prop model triangles (Match opts `propMeshes`, PropShotShapes.build), once they are all in. */
export async function propShotMeshes(map: MapDocument): Promise<PropMeshReader> {
  const files = propShotFiles(map);
  const key = files.join('|');
  if (kept?.key !== key) kept = { key, meshes: fetchAll(files) };
  const meshes = await kept.meshes;
  return (file) => meshes.get(file) ?? null;
}
