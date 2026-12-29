import { describe, expect, it } from 'vitest';
import { installGlStateCache } from '../src/glStateCache.ts';

const SETTERS = [1, 2, 3, 4].flatMap((n) => ['f', 'i', 'ui'].flatMap((k) => [`uniform${n}${k}`, `uniform${n}${k}v`]));
const MATRICES = ['2', '3', '4', '2x3', '4x3'].map((n) => `uniformMatrix${n}fv`);
/** The calls that use the draw targets, with as many arguments as each takes. */
const DRAWS: [string, ...unknown[]][] = [['drawArrays', 4, 0, 3], ['drawElements', 4, 6, 5123, 0], ['drawArraysInstanced', 4, 0, 3, 2], ['drawElementsInstanced', 4, 6, 5123, 12, 2], ['clear', 16640], ['clearBufferfv', 6144, 0, [0, 0, 0, 1]], ['readPixels', 0, 0, 1, 1, 6408, 5121, null]];
const show = (x: unknown): string => (x !== null && typeof x === 'object' ? ('length' in x ? `[${Array.from(x as ArrayLike<number>)}]` : ((x as { id?: string }).id ?? '?')) : String(x));

/** A WebGL2 context stand-in that writes down each call as it arrives, its arrays as they are at that moment. */
function context() {
  const sent: string[] = [];
  const events = new Map<string, (() => void)[]>();
  const proto: Record<string, unknown> = {
    getUniformLocation: (_p: unknown, name: string) => ({ id: `loc ${name}` }),
    linkProgram: () => void sent.push('link'),
    bindFramebuffer: (...a: unknown[]) => void sent.push(`bind ${a.map(show)}`),
    deleteFramebuffer: (...a: unknown[]) => void sent.push(`delete ${a.map(show)}`),
    drawBuffers: (...a: unknown[]) => void sent.push(`targets ${a.map(show)}`),
  };
  for (const n of [...SETTERS, ...MATRICES, ...DRAWS.map(([n]) => n)]) proto[n] = (...a: unknown[]) => void sent.push(`${n} ${a.map(show).join(' ')}`);
  const gl = Object.assign(Object.create(proto) as Record<string, (...a: unknown[]) => unknown>, {
    FRAMEBUFFER: 1, DRAW_FRAMEBUFFER: 2,
    canvas: { addEventListener: (n: string, f: () => void) => void events.set(n, [...(events.get(n) ?? []), f]), removeEventListener: () => {} },
  });
  return { gl: gl as unknown as WebGL2RenderingContext & Record<string, (...a: unknown[]) => unknown>, sent, fire: (n: string) => events.get(n)?.forEach((f) => f()) };
}

describe('the GL state cache that makes nothing for a call', () => {
  it('sends and drops the very same calls as the one with an array for each', () => {
    let seed = 99;
    const rnd = (n: number) => ((seed = (seed * 16807) % 2147483647) % n);
    const [a, b] = [context(), context()];
    const [sa, sb] = [installGlStateCache(a.gl, true).stats, installGlStateCache(b.gl, false).stats];
    // (Each context its own locations and programs, by the same place in these lists.)
    const programs = [0, 1, 2].map(() => [{}, {}]);
    const locs: [unknown, unknown][] = [[null, null], [{ id: 'elsewhere' }, { id: 'elsewhere' }]];
    const look = () => {
      const p = programs[rnd(3)]!;
      const name = `u${rnd(6)}${rnd(4) ? '' : '[0]'}`;
      locs.push([a.gl.getUniformLocation(p[0]!, name), b.gl.getUniformLocation(p[1]!, name)]);
    };
    for (let i = 0; i < 12; i++) look();
    const buffers = [null, { id: 'A' }, { id: 'B' }, { id: 'C' }];
    // The callers' own arrays, sent again and again and changed in between.
    const own = [2, 3, 4, 9, 16, 48, 64, 65, 200].flatMap((n) => [new Float32Array(n), new Int32Array(n), new Array<number>(n).fill(0)]);
    const targets = [[1], [1, 0, 0], [1, 2, 3], [0, 2, 3]];
    const both = (name: string, ...rest: unknown[]) => {
      a.gl[name]!(...rest);
      b.gl[name]!(...rest);
    };
    for (let i = 0; i < 200_000; i++) {
      const what = rnd(100);
      const [la, lb] = locs[rnd(locs.length)]!;
      const each = (name: string, ...rest: unknown[]) => {
        // (Half of them twice over, as a picture's draws send the same again.)
        for (let again = rnd(2); again >= 0; again--) {
          a.gl[name]!(la, ...rest);
          b.gl[name]!(lb, ...rest);
        }
      };
      const list = own[rnd(own.length)]!;
      if (what < 25) {
        const name = SETTERS[rnd(SETTERS.length)]!;
        if (name.endsWith('v')) each(name, list);
        else each(name, ...Array.from({ length: Number(name[7]) }, () => [0, 1, 0.1, -3, NaN, -0][rnd(6)]));
      } else if (what < 45) each(MATRICES[rnd(MATRICES.length)]!, rnd(9) === 0, list);
      else if (what < 48) each('uniform4fv', list, rnd(3), ...(rnd(2) ? [2] : []));
      else if (what < 50) each('uniformMatrix4fv', false, list, rnd(3), ...(rnd(2) ? [16] : []));
      else if (what < 62) list[rnd(list.length)] = rnd(3) / 10;
      else if (what < 76) both('drawBuffers', targets[rnd(4)]);
      else if (what < 90) both(...DRAWS[rnd(DRAWS.length)]!);
      else if (what < 97) both('bindFramebuffer', 1 + rnd(3), buffers[rnd(4)]);
      else if (what < 98) both('deleteFramebuffer', buffers[rnd(4)]);
      else if (what < 99) look();
      else if (rnd(10) === 0) {
        const p = programs[rnd(3)]!;
        a.gl.linkProgram(p[0]!);
        b.gl.linkProgram(p[1]!);
      } else if (rnd(40) === 0) for (const c of [a, b]) (c.fire('webglcontextlost'), c.fire('webglcontextrestored'));
      if (a.sent.length !== b.sent.length || a.sent.at(-1) !== b.sent.at(-1)) expect({ i, sent: a.sent.slice(-3) }).toEqual({ i, sent: b.sent.slice(-3) });
    }
    expect(a.sent.length).toBe(b.sent.length);
    expect(sa).toEqual(sb);
    expect(sa.uniformsSkipped).toBeGreaterThan(20_000);
    expect(sa.drawBuffersSent).toBeGreaterThan(1000);
    expect(sa.drawBuffersSent).toBeLessThan(sa.drawBuffers);
  });

  it("keeps a copy: a caller's own array changed after it was sent is sent again, draw targets too", () => {
    const { gl, sent } = context();
    installGlStateCache(gl);
    const l = gl.getUniformLocation({}, 'lightMatrix0')!;
    const m = new Float32Array(48);
    gl.uniformMatrix4fv(l, false, m);
    m[47] = 1;
    gl.uniformMatrix4fv(l, false, m);
    gl.uniformMatrix4fv(l, false, m);
    const t = [1, 2];
    gl.drawBuffers(t);
    gl.clear(1);
    t[1] = 0;
    gl.drawBuffers(t);
    gl.clear(1);
    gl.drawBuffers(t);
    gl.clear(1);
    expect(sent.map((s) => s.split(' ')[0])).toEqual(['uniformMatrix4fv', 'uniformMatrix4fv', 'targets', 'clear', 'targets', 'clear', 'clear']);
  });

  it('a restored context starts with nothing remembered', () => {
    const { gl, sent, fire } = context();
    installGlStateCache(gl);
    const l = gl.getUniformLocation({}, 'x')!;
    const all = () => {
      gl.uniform1i(l, 3);
      gl.uniform2fv(l, [1, 2]);
      gl.drawBuffers([1, 2]);
      gl.drawArrays(4, 0, 3);
    };
    all();
    fire('webglcontextlost');
    fire('webglcontextrestored');
    sent.length = 0;
    all();
    expect(sent).toHaveLength(4);
    all();
    // (One uniform given two kinds of value in turn: each is a change.)
    expect(sent).toHaveLength(7);
  });
});
