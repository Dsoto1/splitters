import { afterEach, describe, expect, it, vi } from 'vitest';
import { perfProbe, type FrameSample } from '../src/game/perfProbe.ts';
import { nameNewShaders, shadersOf, SHADERS_NAMED_MAX } from '../src/game/shaderNames.ts';

// The recording names the shader programs built while it runs (docs/perf/2026-12-19-safari-capture.md, candidate 3:
// the owner's Safari capture counted 16 programs built in play and couldn't say which).

const key = (shader: string, ...defines: string[]) => `${shader}@${defines.map((d) => `#define ${d}`).join('\n')}`;

describe('naming new shader programs', () => {
  it("names only programs not yet seen, by the defines that differ from the nearest earlier one of the same shaders", () => {
    const keys = [key('default', 'DIFFUSE', 'NORMAL'), key('pbr', 'ALBEDO'), key('default', 'DIFFUSE', 'NORMAL', 'CLOUDSHADOW'), key('default', 'DIFFUSE', 'NORMAL', 'CLOUDSHADOW', 'UV1', 'OPACITY')];
    const seen = new Set(keys.slice(0, 3));
    const users = vi.fn((k: string) => (k === keys[3] ? ['avatar_2_flash|avatar_2_flashMat', 'other|m', 'third|m'] : []));
    const named = nameNewShaders(keys, seen, 46.6, users);
    expect(named).toEqual([{ t: 46.6, shader: 'default', differs: ['+UV1', '+OPACITY'], users: ['avatar_2_flash|avatar_2_flashMat', 'other|m'] }]);
    // Marked seen: the next read names nothing, and looks for no users.
    expect(nameNewShaders(keys, seen, 47, users)).toEqual([]);
    expect(users).toHaveBeenCalledTimes(1);
  });

  it('says so when a program is the first of its shaders, and reads a key without defines', () => {
    const named = nameNewShaders([key('default', 'DIFFUSE'), 'glow+glowFrag'], new Set([key('default', 'DIFFUSE')]), 2, () => []);
    expect(named).toEqual([{ t: 2, shader: 'glow+glowFrag', differs: null, users: [] }]);
    expect(shadersOf('glow+glowFrag')).toBe('glow+glowFrag');
  });

  it('names at most the cap, and still marks the rest seen', () => {
    const keys = Array.from({ length: 5 }, (_, i) => key('default', `D${i}`));
    const seen = new Set<string>();
    expect(nameNewShaders(keys, seen, 0, () => [], 2)).toHaveLength(2);
    expect(seen.size).toBe(5);
  });
});

// A stand-in page (the memory readout counts the DOM, the file names the screen) and the build's constants.
const page = () => {
  vi.stubGlobal('__APP_VERSION__', '0.0.0');
  vi.stubGlobal('__ASSET_VERSION__', 'test');
  const target = { addEventListener: () => {}, removeEventListener: () => {} };
  vi.stubGlobal('document', { ...target, hidden: false, getElementsByTagName: () => [] });
  vi.stubGlobal('window', target);
  vi.stubGlobal('screen', { width: 640, height: 360 });
  vi.stubGlobal('innerWidth', 640);
  vi.stubGlobal('innerHeight', 360);
  vi.stubGlobal('devicePixelRatio', 1);
};

describe('the recording lists the programs built while it ran', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    for (const who of [...perfProbe.users]) perfProbe.use(who, false);
    perfProbe.reset();
  });

  it('names a program built during the recording, not those built before it', { timeout: 60_000 }, async () => {
    page();
    const { PerfRecorder } = await import('../src/game/perfRecorder.ts');
    const compiled = [key('default', 'DIFFUSE'), key('pbr', 'ALBEDO')];
    const ctx = { map: 'm', mode: 'core.tdm', players: 2, match: 'local', renderer: 'WebGL2', pos: null, server: null, shaders: compiled.length, outsideMs: 0, newShaders: (seen: Set<string>, t: number) => nameNewShaders(compiled, seen, t, () => ['splat_blood|splat_bloodMat']) };
    const rec = new PerfRecorder(() => ctx);
    // Built in play: the splat's program without the cloud shadow.
    compiled.push(key('default', 'DIFFUSE', 'SPLAT'));
    ctx.shaders = compiled.length;
    const frame: FrameSample = { dt: 40, sim: 0, ticks: 0, batch: 0, msg: 0, js: 20, render: 12, sys: [], n: [] };
    perfProbe.last = frame;
    rec.noteFrame({ draws: 1, meshes: 1, casters: 0, characters: 0, effects: 0 });
    const out = rec.finish() as { shadersBuilt: { shader: string; differs: string[] | null; users: string[] }[] | null };
    expect(out.shadersBuilt?.map((s) => [s.shader, s.differs, s.users])).toEqual([['default', ['+SPLAT'], ['splat_blood|splat_bloodMat']]]);
    expect(SHADERS_NAMED_MAX).toBeGreaterThan(16);
  });

  it('leaves the list null when the page gives no names (an old caller)', { timeout: 60_000 }, async () => {
    page();
    const { PerfRecorder } = await import('../src/game/perfRecorder.ts');
    const rec = new PerfRecorder(() => ({ map: 'm', mode: 'core.tdm', players: 2, match: 'local', renderer: 'WebGL2', pos: null, server: null, shaders: 0, outsideMs: 0 }));
    perfProbe.last = { dt: 40, sim: 0, ticks: 0, batch: 0, msg: 0, js: 20, render: 12, sys: [], n: [] };
    rec.noteFrame({ draws: 1, meshes: 1, casters: 0, characters: 0, effects: 0 });
    expect((rec.finish() as { shadersBuilt: unknown }).shadersBuilt).toBeNull();
  });
});
