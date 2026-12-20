/**
 * `?glnames=1`: names every shader program in a Safari Graphics recording (docs/perf/2026-12-20-safari-levers.md;
 * read by tools/perf/safari-capture.mjs). A Graphics recording keeps every WebGL call of the frames it records, but
 * names a program only if its compile calls are among them, and ours compile at the loading screen. So with the flag,
 * at the start of each frame, each compiled program gets one `getUniformLocation(program, "__tt:|<shaders>|<defines>")`:
 * a lookup of a name no program has (it returns null and changes nothing), kept in the recording with the program and
 * our string. Diagnostic only: it doesn't change which programs compile or when. Without the flag nothing is installed:
 * no observer, no GL call, no allocation.
 */

/** The flag (any value but 0 or empty). */
export function glNamesWanted(search: string): boolean {
  const v = new URLSearchParams(search).get('glnames');
  return v !== null && v !== '' && v !== '0';
}

/** The marker for a program key (`<shaders>@#define A\n#define B 4…`): the shaders and the names of the defines on. */
export function glNameOf(key: string): string {
  const at = key.indexOf('@');
  const shaders = at < 0 ? key : key.slice(0, at);
  const defines =
    at < 0
      ? []
      : key
          .slice(at + 1)
          .split('\n')
          // (A define set to 0 is off: Babylon writes `#define NUM_BONE_INFLUENCERS 0` into unskinned programs.)
          .map((l) => /^#define\s+(\w+)(?:\s+(\S+))?/.exec(l.trim()))
          .filter((m): m is RegExpExecArray => !!m && m[2] !== '0')
          .map((m) => m[1]!);
  return `__tt:|${shaders.replace(/\|/g, '/')}|${defines.join(',')}`;
}

/** The parts of a WebGL engine this reads (Babylon's `_gl`, `_compiledEffects`, `onBeginFrameObservable`). */
export interface GlNamesEngine {
  _gl?: { getUniformLocation(program: unknown, name: string): unknown } | null;
  _compiledEffects?: Record<string, { _pipelineContext?: { program?: unknown } | null } | undefined>;
  onBeginFrameObservable: { add(cb: () => void): unknown };
}

/** With the flag in `search`, mark every compiled program at the start of each frame; true if installed. */
export function installGlNames(engine: GlNamesEngine, search: string): boolean {
  if (!glNamesWanted(search)) return false;
  const gl = engine._gl;
  if (!gl) return false;
  const names = new Map<string, string>();
  engine.onBeginFrameObservable.add(() => {
    const table = engine._compiledEffects;
    if (!table) return;
    for (const key in table) {
      const program = table[key]?._pipelineContext?.program;
      if (!program) continue;
      let name = names.get(key);
      if (name === undefined) names.set(key, (name = glNameOf(key)));
      gl.getUniformLocation(program, name);
    }
  });
  return true;
}
