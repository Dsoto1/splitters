import type { Engine } from '@babylonjs/core/Engines/engine';

/** Written into a material's shader for a mesh whose indices are 32 bits wide (more than 65,535 corners). */
const LINE = '#define VERTEX_PULLING_INDEX_BUFFER_32BITS\n';

/**
 * Only WebGPU's shaders read how wide a mesh's indices are. On WebGL the line made a second shader, the same letter for
 * letter, wherever one material draws a small and a large mesh: four pairs on Breakyard, twelve on Market Town, some of
 * them built in play (docs/perf/2026-12-25-shaders-late). It is left out on its way to the engine, WebGL's alone.
 */
export function ignoreIndexSize(engine: Engine): void {
  const create = engine.createEffect.bind(engine) as (name: unknown, options: unknown, ...rest: unknown[]) => unknown;
  engine.createEffect = ((name: unknown, options: { defines?: string }, ...rest: unknown[]) => {
    // (Materials hand their lines over in one object with the rest; it stays as it is, the material keeps it to compare.)
    const large = typeof options?.defines === 'string' && options.defines.includes(LINE);
    return create(name, large ? { ...options, defines: options.defines!.replace(LINE, '') } : options, ...rest);
  }) as unknown as Engine['createEffect'];
}
