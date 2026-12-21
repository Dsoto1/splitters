/**
 * Which shader programs a match built while recording, by name (the owner's Safari capture of 2026-12-19: 16 programs
 * built in play, lining up with 120-175 ms frames, and the recording could only count them; docs/perf/
 * 2026-12-19-safari-capture.md, candidate 3). Each new program is named by its shaders, the defines that set it apart
 * from the nearest program of the same shaders built before it, and a mesh or material that draws with it: enough to add
 * it to the loading gate's warm-up (view.ts prewarm).
 *
 * Babylon keeps compiled programs in `engine._compiledEffects`, keyed `<shaders>@<defines>` in the order they were
 * built (a released one can leave it, so new ones are told by key, not by position).
 */

/** A program built while recording. */
export interface ShaderBuilt {
  /** Seconds into the recording. */
  t: number;
  /** Its shaders (the key's part before `@`: "default", "pbr", or "vertex+fragment"). */
  shader: string;
  /** The defines it has (+) or lacks (-) against the nearest earlier program of the same shaders; null: the first of them. */
  differs: string[] | null;
  /** Meshes (`mesh|material`) or materials that draw with it, at most two; empty if none was found. */
  users: string[];
}

/** At most this many programs are named in one recording (the count goes on). */
export const SHADERS_NAMED_MAX = 120;
/** At most this many differing defines are kept for one program. */
const DIFFERS_MAX = 12;

/** The defines of a program key (`<shaders>@#define A\n#define B …`). */
function definesOf(key: string): Set<string> {
  const at = key.indexOf('@');
  if (at < 0) return new Set();
  return new Set(
    key
      .slice(at + 1)
      .split('\n')
      .map((x) => x.replace('#define ', '').trim())
      .filter(Boolean),
  );
}

/** The shaders part of a program key. */
export function shadersOf(key: string): string {
  const at = key.indexOf('@');
  return at < 0 ? key : key.slice(0, at);
}

/**
 * Name the programs in `keys` (the compiled programs' keys in build order) that `seen` doesn't hold, each against the
 * nearest program of the same shaders before it, and add them to `seen`. `usersOf` finds who draws with a program (kept
 * cheap by the caller: it runs only for new programs). At most `max` are named; the rest are still marked seen.
 */
export function nameNewShaders(keys: readonly string[], seen: Set<string>, t: number, usersOf: (key: string) => string[], max = SHADERS_NAMED_MAX): ShaderBuilt[] {
  const out: ShaderBuilt[] = [];
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]!;
    if (seen.has(key)) continue;
    seen.add(key);
    if (out.length >= max) continue;
    const shader = shadersOf(key);
    const mine = definesOf(key);
    let best: string[] | null = null;
    for (let j = 0; j < i; j++) {
      const other = keys[j]!;
      if (shadersOf(other) !== shader) continue;
      const theirs = definesOf(other);
      const d = [...[...mine].filter((x) => !theirs.has(x)).map((x) => `+${x}`), ...[...theirs].filter((x) => !mine.has(x)).map((x) => `-${x}`)];
      if (!best || d.length < best.length) best = d;
    }
    out.push({ t, shader, differs: best ? best.slice(0, DIFFERS_MAX) : null, users: usersOf(key).slice(0, 2) });
  }
  return out;
}
