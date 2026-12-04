// A runner-speed baseline for the perf gates (docs/MAPMAKER_BUILD_TOOL.md, section 9, "A slow runner"): a fixed piece
// of work that uses what MapMaker's Test start uses (software GL drawing on the CPU, workers beside the page), timed in
// a blank page of the same browser in the same job, so it reads how fast this machine is right now and nothing of the
// code under test. A gate's budget is set for a runner at its usual speed; on a runner measured slower than that the
// budget grows by as much, up to a cap. It never shrinks, so a fast machine is held to the budget as given.
//
// (A single-threaded JS loop does not do: on 2026-12-03 one ran as fast on CI's runner as on the dev box while the
// editor's work was 2x slower there. GitHub's runner is slow at software GL and at several threads at once, and a
// slow runner (another VM busy on the host) is slower at all of it: St. Jasper's opened in 10–12.7 s and its
// navigation check took 30–35 s on the two runs Test missed 10 s, against 5–6 s and 18–22 s on the others.)

/** The page's work: one round. Draws `frames` full-screen frames of a fragment-heavy shader (each read back, so the
 * drawing is done when timed) while `workers` workers run a fixed sort; resolves with the round's wall time (ms). */
export function benchPageRound({ frames, workers, workerN }) {
  const workerSrc = `onmessage = (e) => {
    const n = e.data;
    let seed = 7;
    const a = new Float64Array(n);
    for (let k = 0; k < 6; k++) {
      for (let i = 0; i < n; i++) a[i] = (seed = (seed * 16807) % 2147483647) / 2147483647;
      a.sort();
    }
    postMessage(a[n >> 1]);
  };`;
  const url = URL.createObjectURL(new Blob([workerSrc], { type: 'text/javascript' }));
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;
  document.body.appendChild(canvas);
  const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: false });
  if (!gl) throw new Error('no WebGL2 for the runner-speed baseline');
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, '#version 300 es\nin vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }'));
  gl.attachShader(
    prog,
    sh(
      gl.FRAGMENT_SHADER,
      `#version 300 es
precision highp float;
uniform float t;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / vec2(1280.0, 720.0);
  vec3 c = vec3(0.0);
  for (int i = 0; i < 24; i++) {
    float f = float(i) * 0.37 + t;
    c += 0.04 * vec3(sin(uv.x * 9.0 + f), cos(uv.y * 7.0 - f), sin((uv.x + uv.y) * 5.0 + f * 1.3));
  }
  o = vec4(c, 1.0);
}`,
    ),
  );
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const tLoc = gl.getUniformLocation(prog, 't');
  const px = new Uint8Array(4);
  // (A first frame outside the timing: the shader's compile.)
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const t0 = performance.now();
  const done = [];
  for (let w = 0; w < workers; w++) {
    const wk = new Worker(url);
    done.push(
      new Promise((res) => {
        wk.onmessage = () => {
          wk.terminate();
          res();
        };
      }),
    );
    wk.postMessage(workerN);
  }
  // (Drawn in macrotasks, so the workers' answers are taken as they come.)
  const draw = new Promise((res) => {
    let k = 0;
    const step = () => {
      for (let j = 0; j < 4 && k < frames; j++, k++) {
        gl.uniform1f(tLoc, k * 0.01);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      }
      if (k < frames) setTimeout(step, 0);
      else res();
    };
    step();
  });
  return Promise.all([draw, ...done]).then(() => {
    const ms = performance.now() - t0;
    canvas.remove();
    URL.revokeObjectURL(url);
    return ms;
  });
}

// (Mostly the four workers: under a busy host, a few threads at once slow most, as Test start does; 1.6 s on the
// dev box, 2.4 s with four busy loops beside it, when its Test start went 3.5 → 6.6 s.)
export const BENCH_WORK = { frames: 20, workers: 4, workerN: 800000 };

/** Times the work in a fresh page of `browser` (its own context), `rounds` times; returns each round's ms. */
export async function measureRunnerSpeed(browser, rounds = 3) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  try {
    const page = await context.newPage();
    await page.setContent('<!doctype html><html><body style="margin:0"></body></html>');
    const out = [];
    for (let i = 0; i < rounds; i++) out.push(Math.round(await page.evaluate(benchPageRound, BENCH_WORK)));
    return out;
  } finally {
    await context.close();
  }
}

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : null;
};

/**
 * How much a budget grows on this machine: its baseline (the median of the rounds measured) against the usual one for
 * the machine the budget was set on (`usualMs`), never below 1 and at most `cap`. No rounds or no usual time: 1.
 */
export function speedScale(rounds, usualMs, cap = 1.5) {
  const m = median(rounds.filter((x) => Number.isFinite(x) && x > 0));
  if (!m || !(usualMs > 0)) return 1;
  return Math.min(cap, Math.max(1, m / usualMs));
}

/** A budget grown by the scale (rounded to the ms); 0 (no gate) stays 0. */
export function scaledBudget(ms, scale) {
  return ms ? Math.round(ms * scale) : 0;
}
