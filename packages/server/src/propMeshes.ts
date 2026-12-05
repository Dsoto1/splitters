import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Where a server reads prop model files for bullets' shot shapes (Match opts `propMeshes`, sim/propShotShapes.ts): the
 * built site (packages/client/dist) when there is one, else the client's public folder (the same files, unbuilt).
 */
const CLIENT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../client');
const ROOTS = [resolve(CLIENT, 'dist'), resolve(CLIENT, 'public')];

/** A model file's bytes (relative to the client's public folder), or null when neither folder has it. */
export function readPropMesh(file: string): Uint8Array | null {
  if (file.includes('..')) return null;
  for (const root of ROOTS) {
    const path = resolve(root, file);
    if (existsSync(path)) return readFileSync(path);
  }
  return null;
}
