/**
 * In-house weapon sound synthesiser. Each sound is a hand-written recipe of
 * layered noise and oscillators (crack, body, thump, mechanics, room tail),
 * rendered at load time into a sample buffer. Seeds make every variant
 * deterministic, so a recipe always produces the same sound.
 *
 * This is ordinary signal processing written by us, in the same spirit as the
 * procedural map materials. Recorded CC0 gunshots can replace any recipe later
 * by switching its entry in content/sounds.json to file variants.
 */

export const SYNTH_RATE = 44100;

export type SynthRecipe = 'pistol' | 'rifle' | 'smg' | 'shotgun' | 'sniper' | 'launcher' | 'plasma' | 'swing' | 'dryfire' | 'flame' | 'beep' | 'alarm' | 'laser' | 'railgun' | 'arc' | 'bubble' | 'splat' | 'disc' | 'nail' | 'vortex' | 'freeze' | 'hitmark' | 'hum' | 'hithead' | 'hitarmor' | 'killconfirm' | 'splash' | 'crack' | 'engine' | 'rain' | 'wind' | 'heartbeat' | 'servo' | 'purr' | 'eyehum' | 'foamshot' | 'foamset' | 'foamhit' | 'foambreak' | 'empshot' | 'empburst' | 'empdown' | 'empup' | 'emphum' | 'empjam' | 'empback' | 'rewindtick' | 'rewindsnap' | 'rewindfail' | 'rewindbreak' | 'bubbles' | 'strain' | 'gasp' | 'breath' | 'bell';

export const SYNTH_RECIPES: readonly SynthRecipe[] = ['pistol', 'rifle', 'smg', 'shotgun', 'sniper', 'launcher', 'plasma', 'swing', 'dryfire', 'flame', 'beep', 'alarm', 'laser', 'railgun', 'arc', 'bubble', 'splat', 'disc', 'nail', 'vortex', 'freeze', 'hitmark', 'hum', 'hithead', 'hitarmor', 'killconfirm', 'splash', 'crack', 'engine', 'rain', 'wind', 'heartbeat', 'servo', 'purr', 'eyehum', 'foamshot', 'foamset', 'foamhit', 'foambreak', 'empshot', 'empburst', 'empdown', 'empup', 'emphum', 'empjam', 'empback', 'rewindtick', 'rewindsnap', 'rewindfail', 'rewindbreak', 'bubbles', 'strain', 'gasp', 'breath', 'bell'];

/** Recipes that play as loops: made of whole turns, their end runs on into their start (every variant the same). */
export const SYNTH_LOOPS: ReadonlySet<SynthRecipe> = new Set(['emphum', 'empjam']);

/** Small seeded PRNG (mulberry32) returning [-1, 1). */
function noiseSource(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1;
  };
}

/** RBJ biquad, coefficients recomputed on demand so the cutoff can sweep. */
class Biquad {
  private b0 = 1;
  private b1 = 0;
  private b2 = 0;
  private a1 = 0;
  private a2 = 0;
  private x1 = 0;
  private x2 = 0;
  private y1 = 0;
  private y2 = 0;

  constructor(private readonly type: 'lowpass' | 'highpass' | 'bandpass') {}

  set(freq: number, q: number): this {
    const w = (2 * Math.PI * Math.min(freq, SYNTH_RATE * 0.45)) / SYNTH_RATE;
    const cos = Math.cos(w);
    const alpha = Math.sin(w) / (2 * q);
    const a0 = 1 + alpha;
    let b0: number, b1: number, b2: number;
    if (this.type === 'lowpass') [b0, b1, b2] = [(1 - cos) / 2, 1 - cos, (1 - cos) / 2];
    else if (this.type === 'highpass') [b0, b1, b2] = [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2];
    else [b0, b1, b2] = [alpha, 0, -alpha];
    this.b0 = b0 / a0;
    this.b1 = b1 / a0;
    this.b2 = b2 / a0;
    this.a1 = (-2 * cos) / a0;
    this.a2 = (1 - alpha) / a0;
    return this;
  }

  run(x: number): number {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

/** Exponential decay envelope with a short linear attack. */
const env = (t: number, attack: number, decay: number) => (t < 0 ? 0 : t < attack ? t / attack : Math.exp(-(t - attack) / decay));

interface GunParams {
  length: number;
  /** Broadband transient at the very start. */
  crack: { gain: number; decay: number };
  /** Filtered noise blast. */
  body: { gain: number; cutoff: number; decay: number };
  /** Low sine "punch" sweeping down in pitch. */
  thump: { gain: number; from: number; to: number; decay: number };
  /** Darker, longer noise standing in for room reflections. */
  tail: { gain: number; cutoff: number; decay: number };
  /** Mechanical clicks (slide, bolt, pump): [time s, gain, centre Hz]. */
  clicks: [number, number, number][];
  /** Discrete echoes of the whole shot: [delay s, gain]. */
  echoes: [number, number][];
}

const GUNS: Record<'pistol' | 'rifle' | 'smg' | 'shotgun' | 'sniper', GunParams> = {
  pistol: {
    length: 0.45,
    crack: { gain: 0.9, decay: 0.003 },
    body: { gain: 0.8, cutoff: 3200, decay: 0.035 },
    thump: { gain: 0.7, from: 190, to: 60, decay: 0.05 },
    tail: { gain: 0.18, cutoff: 1400, decay: 0.12 },
    clicks: [[0.07, 0.25, 3800]],
    echoes: [[0.09, 0.18]],
  },
  rifle: {
    length: 0.4,
    crack: { gain: 1.0, decay: 0.0025 },
    body: { gain: 0.85, cutoff: 4800, decay: 0.028 },
    thump: { gain: 0.65, from: 150, to: 55, decay: 0.055 },
    tail: { gain: 0.2, cutoff: 1800, decay: 0.11 },
    clicks: [[0.045, 0.18, 4500]],
    echoes: [[0.07, 0.15]],
  },
  // Lighter and snappier than the rifle: a small calibre at a high rate.
  smg: {
    length: 0.28,
    crack: { gain: 0.8, decay: 0.002 },
    body: { gain: 0.7, cutoff: 5200, decay: 0.02 },
    thump: { gain: 0.45, from: 210, to: 80, decay: 0.035 },
    tail: { gain: 0.14, cutoff: 2200, decay: 0.07 },
    clicks: [[0.03, 0.12, 5200]],
    echoes: [[0.06, 0.1]],
  },
  shotgun: {
    length: 0.9,
    crack: { gain: 0.8, decay: 0.004 },
    body: { gain: 1.0, cutoff: 2200, decay: 0.085 },
    thump: { gain: 1.0, from: 120, to: 40, decay: 0.12 },
    tail: { gain: 0.3, cutoff: 1100, decay: 0.22 },
    // Pump: back, then forward.
    clicks: [
      [0.42, 0.35, 1800],
      [0.55, 0.45, 2400],
    ],
    echoes: [[0.11, 0.2]],
  },
  sniper: {
    length: 1.6,
    crack: { gain: 1.0, decay: 0.002 },
    body: { gain: 0.9, cutoff: 6000, decay: 0.045 },
    thump: { gain: 0.9, from: 95, to: 35, decay: 0.15 },
    tail: { gain: 0.28, cutoff: 900, decay: 0.45 },
    // Bolt cycle.
    clicks: [
      [0.75, 0.3, 2600],
      [0.92, 0.35, 3400],
    ],
    echoes: [
      [0.14, 0.3],
      [0.31, 0.18],
      [0.52, 0.1],
    ],
  },
};

function renderGun(p: GunParams, seed: number): Float32Array<ArrayBuffer> {
  const n = Math.ceil(p.length * SYNTH_RATE);
  const dry = new Float32Array(n);
  const rnd = noiseSource(seed);
  const vary = 1 + rnd() * 0.06; // per-variant colour
  const bodyLp = new Biquad('lowpass').set(p.body.cutoff * vary, 0.8);
  const tailLp = new Biquad('lowpass').set(p.tail.cutoff * vary, 0.7);
  const crackHp = new Biquad('highpass').set(1500, 0.7);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SYNTH_RATE;
    const w = rnd();
    let s = crackHp.run(w) * p.crack.gain * env(t, 0.0003, p.crack.decay) * 2;
    s += bodyLp.run(w) * p.body.gain * env(t, 0.0015, p.body.decay) * 2.2;
    s += tailLp.run(rnd()) * p.tail.gain * env(t, 0.01, p.tail.decay) * 2.5;
    const f = p.thump.to + (p.thump.from - p.thump.to) * Math.exp(-t / (p.thump.decay * 0.5));
    phase += (2 * Math.PI * f) / SYNTH_RATE;
    s += Math.sin(phase) * p.thump.gain * env(t, 0.002, p.thump.decay);
    dry[i] = s;
  }
  for (const [at, gain, centre] of p.clicks) addClick(dry, at, gain, centre, rnd);
  const out = dry.slice();
  for (const [delay, gain] of p.echoes) {
    const d = Math.round(delay * SYNTH_RATE);
    const lp = new Biquad('lowpass').set(2000, 0.7);
    for (let i = d; i < n; i++) out[i]! += lp.run(dry[i - d]!) * gain;
  }
  return finish(out);
}

/** A short resonant metallic click. */
function addClick(buf: Float32Array, at: number, gain: number, centre: number, rnd: () => number): void {
  const start = Math.round(at * SYNTH_RATE);
  const len = Math.round(0.03 * SYNTH_RATE);
  const bp = new Biquad('bandpass').set(centre, 6);
  const bp2 = new Biquad('bandpass').set(centre * 1.63, 8);
  for (let i = 0; i < len && start + i < buf.length; i++) {
    const t = i / SYNTH_RATE;
    const w = rnd() * env(t, 0.0002, 0.0015);
    buf[start + i]! += (bp.run(w) * 6 + bp2.run(w) * 4) * gain * env(t, 0.0002, 0.008);
  }
}

/** Grenade launcher: a muffled "foomp" with an airy hiss, no supersonic crack. */
function renderLauncher(seed: number): Float32Array<ArrayBuffer> {
  const n = Math.ceil(0.8 * SYNTH_RATE);
  const out = new Float32Array(n);
  const rnd = noiseSource(seed);
  const lp = new Biquad('lowpass').set(700 * (1 + rnd() * 0.08), 0.9);
  const hiss = new Biquad('bandpass').set(3000, 0.8);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SYNTH_RATE;
    const f = 45 + 70 * Math.exp(-t / 0.06);
    phase += (2 * Math.PI * f) / SYNTH_RATE;
    let s = Math.sin(phase) * env(t, 0.006, 0.14) * 1.1;
    s += lp.run(rnd()) * env(t, 0.004, 0.08) * 2.5;
    s += hiss.run(rnd()) * env(t - 0.01, 0.03, 0.18) * 0.9;
    out[i] = s;
  }
  addClick(out, 0.002, 0.3, 1200, rnd);
  return finish(out);
}

/** Knife swing: band-passed noise whose centre sweeps up and back down. */
function renderSwing(seed: number): Float32Array<ArrayBuffer> {
  const n = Math.ceil(0.26 * SYNTH_RATE);
  const out = new Float32Array(n);
  const rnd = noiseSource(seed);
  const bp = new Biquad('bandpass');
  const peak = 2200 + rnd() * 500;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const shape = Math.sin(Math.PI * Math.pow(u, 0.7));
    if (i % 16 === 0) bp.set(500 + peak * shape, 1.6);
    out[i] = bp.run(rnd()) * shape * shape * 2.5;
  }
  return finish(out);
}

/** Plasma bolt: a falling, buzzing zap over a fizz of filtered noise. */
function renderPlasma(seed: number): Float32Array<ArrayBuffer> {
  const n = Math.ceil(0.32 * SYNTH_RATE);
  const out = new Float32Array(n);
  const rnd = noiseSource(seed);
  const bp = new Biquad('bandpass').set(3200, 2);
  const start = 1500 + rnd() * 200;
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SYNTH_RATE;
    const u = i / n;
    const freq = start * Math.pow(0.18, u);
    phase += (2 * Math.PI * freq) / SYNTH_RATE;
    const env = Math.min(1, t / 0.004) * Math.exp(-t / 0.09);
    // Square-ish tone (buzzy) plus a fizz.
    const tone = Math.tanh(Math.sin(phase) * 3) * 0.7 + Math.sin(phase * 2.01) * 0.2;
    out[i] = (tone + bp.run(rnd()) * 0.5) * env;
  }
  return finish(out);
}

/** Empty-magazine trigger click. */
function renderDryfire(seed: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.ceil(0.08 * SYNTH_RATE));
  const rnd = noiseSource(seed);
  addClick(out, 0.001, 1, 4200, rnd);
  addClick(out, 0.018, 0.5, 2900, rnd);
  return finish(out);
}

/**
 * Hit confirm: a short, bright "tick" with a little metallic ring and a soft
 * low knock under it, so landing a hit feels solid without masking the world.
 */
function renderHitmark(seed: number, variant: number): Float32Array<ArrayBuffer> {
  const n = Math.ceil(0.09 * SYNTH_RATE);
  const out = new Float32Array(n);
  const rnd = noiseSource(seed);
  const hp = new Biquad('highpass').set(3500, 0.8);
  const ring = 2600 + variant * 140;
  for (let i = 0; i < n; i++) {
    const t = i / SYNTH_RATE;
    const click = hp.run(rnd()) * Math.exp(-t / 0.0025) * 0.9;
    const tone = (Math.sin(2 * Math.PI * ring * t) + 0.4 * Math.sin(2 * Math.PI * ring * 1.51 * t)) * Math.exp(-t / 0.022) * 0.5;
    const knock = Math.sin(2 * Math.PI * (210 - t * 900) * t) * Math.exp(-t / 0.018) * 0.45;
    out[i] = click + tone + knock;
  }
  return finish(out);
}

/** Head hit: a bright, ringing "ding" an octave over the body tick, with a little shimmer (GUNPLAY_SPEC §21). */
function renderHitHead(seed: number, variant: number): Float32Array<ArrayBuffer> {
  const hp = new Biquad('highpass').set(4000, 0.8);
  const ring = 4200 + variant * 160;
  return render(0.16, seed, (t, _u, rnd) => {
    const click = hp.run(rnd()) * Math.exp(-t / 0.002) * 0.8;
    const tone = (Math.sin(2 * Math.PI * ring * t) + 0.5 * Math.sin(2 * Math.PI * ring * 2.01 * t) + 0.25 * Math.sin(2 * Math.PI * ring * 2.98 * t)) * Math.exp(-t / 0.05) * 0.55;
    return click + tone;
  });
}

/** Armor hit: a dull, hollow clank (a plate soaked it), lower and duller than flesh. */
function renderHitArmor(seed: number, variant: number): Float32Array<ArrayBuffer> {
  const bp = new Biquad('bandpass').set(1400 + variant * 90, 4);
  return render(0.12, seed, (t, _u, rnd) => {
    const clank = bp.run(rnd()) * Math.exp(-t / 0.03) * 2.2;
    const body = (Math.sin(2 * Math.PI * 620 * t) + 0.6 * Math.sin(2 * Math.PI * 931 * t)) * Math.exp(-t / 0.028) * 0.45;
    return clank + body;
  });
}

/**
 * Kill confirmation (GUNPLAY_SPEC §22): short and crunchy so rapid kills make
 * a rhythm, not clutter: a crunch of band-passed noise, a low punch and a
 * bright snap on top. Played faster for each kill in a row.
 */
function renderKillConfirm(seed: number): Float32Array<ArrayBuffer> {
  const crunch = new Biquad('bandpass').set(2400, 1.2);
  const snapHp = new Biquad('highpass').set(5000, 0.7);
  return render(0.22, seed, (t, _u, rnd) => {
    const grit = Math.sign(Math.sin(2 * Math.PI * 95 * t)) * 0.3;
    const c = crunch.run(rnd() + grit) * Math.exp(-t / 0.035) * 2.6;
    const punch = Math.sin(2 * Math.PI * (150 - t * 400) * t) * Math.exp(-t / 0.05) * 0.9;
    const snap = snapHp.run(rnd()) * Math.exp(-t / 0.004) * 0.9;
    const tone = Math.sin(2 * Math.PI * 1760 * t) * Math.exp(-((t - 0.03) ** 2) / 0.0004) * 0.35;
    return c + punch + snap + tone;
  });
}

/** Flame jet: a low, flickering roar of filtered noise that swells and dies away. */
function renderFlame(seed: number): Float32Array<ArrayBuffer> {
  const n = Math.ceil(1.6 * SYNTH_RATE);
  const out = new Float32Array(n);
  const rnd = noiseSource(seed);
  const lp = new Biquad('lowpass').set(900, 0.7);
  const crackle = new Biquad('bandpass').set(2500, 1.5);
  for (let i = 0; i < n; i++) {
    const t = i / SYNTH_RATE;
    const swell = Math.min(1, t / 0.08) * Math.exp(-Math.max(0, t - 0.9) / 0.25);
    const flicker = 0.75 + 0.25 * Math.sin(t * 37 + Math.sin(t * 11) * 3);
    const pop = rnd() > 0.9985 ? 3 : 0;
    out[i] = (lp.run(rnd()) * 3 * flicker + crackle.run(rnd() * (0.3 + pop))) * swell;
  }
  return finish(out);
}

/** Three short warning beeps (proximity mines and traps arming). */
function renderBeep(): Float32Array<ArrayBuffer> {
  const n = Math.ceil(0.36 * SYNTH_RATE);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SYNTH_RATE;
    const k = t % 0.12;
    const on = k < 0.06 ? Math.min(1, k / 0.003, (0.06 - k) / 0.003) : 0;
    out[i] = Math.sin(2 * Math.PI * 1900 * t) * on * 0.8;
  }
  return finish(out);
}

/** Two-tone siren for the alarm cue. */
function renderAlarm(): Float32Array<ArrayBuffer> {
  const n = Math.ceil(2.4 * SYNTH_RATE);
  const out = new Float32Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SYNTH_RATE;
    const f = 620 + 260 * (0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 0.9));
    phase += (2 * Math.PI * f) / SYNTH_RATE;
    // A square-ish wave reads as "klaxon" better than a pure sine.
    const v = Math.tanh(Math.sin(phase) * 3) * 0.6 + Math.sin(phase * 2) * 0.15;
    out[i] = v * Math.min(1, t / 0.05, (2.4 - t) / 0.2);
  }
  return finish(out);
}

/**
 * A slow heartbeat, lub-dub (the low-health warning, lowHealth.ts): two soft low thumps, no click or high edge, so it
 * reads under gunfire without startling. Variants differ a little in pitch and in the second beat's place.
 */
function renderHeartbeat(seed: number): Float32Array<ArrayBuffer> {
  const rnd = noiseSource(seed);
  const pitch = 1 + rnd() * 0.06;
  const gap = 0.2 + rnd() * 0.03;
  const lp = new Biquad('lowpass').set(140, 0.7);
  const a = osc();
  const b = osc();
  return render(0.62, seed, (t, _u, r) => {
    const thump = (at: number, f: number, gain: number, w: (freq: number) => number) => {
      const k = t - at;
      if (k < 0) return 0;
      const env = Math.min(1, k / 0.008) * Math.exp(-k * 16);
      return w(f * pitch * (1 - Math.min(0.25, k * 1.4))) * env * gain;
    };
    return thump(0, 58, 1, a) + thump(gap, 66, 0.7, b) + lp.run(r()) * 0.6 * Math.exp(-Math.min(t, Math.abs(t - gap)) * 30);
  });
}

/** Render `seconds` of sound sample by sample: `f(t, u, rnd)` with t in seconds and u in 0..1. */
function render(seconds: number, seed: number, f: (t: number, u: number, rnd: () => number) => number): Float32Array<ArrayBuffer> {
  const n = Math.ceil(seconds * SYNTH_RATE);
  const out = new Float32Array(n);
  const rnd = noiseSource(seed);
  for (let i = 0; i < n; i++) out[i] = f(i / SYNTH_RATE, i / n, rnd);
  return finish(out);
}

/** A sine oscillator whose frequency can change every sample. */
function osc(): (freq: number) => number {
  let phase = 0;
  return (freq) => {
    phase += (2 * Math.PI * freq) / SYNTH_RATE;
    return Math.sin(phase);
  };
}

/** A loop: `f` made of whole turns over its `seconds`, so its end runs on into its start. */
function renderLoop(seconds: number, f: (t: number) => number): Float32Array<ArrayBuffer> {
  const n = Math.round(seconds * SYNTH_RATE);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = f(i / SYNTH_RATE);
  return finish(out, true);
}

/** EMP fired: a low, round "whum" let go of, no crack to it. */
function renderEmpShot(seed: number): Float32Array<ArrayBuffer> {
  const a = osc();
  const b = osc();
  const air = new Biquad('bandpass');
  return render(0.55, seed, (t, u, rnd) => {
    const swell = Math.sin(Math.PI * Math.min(1, t / 0.5)) ** 0.6;
    air.set(420 - 240 * u, 1.6);
    return a(74 + 62 * Math.exp(-t * 9)) * swell + b(148 + 118 * Math.exp(-t * 9)) * env(t, 0.02, 0.13) * 0.55 + air.run(rnd()) * env(t, 0.03, 0.12) * 1.4;
  });
}

/** The pulse: a soft thump, a breath drawn in after it, then nothing, as if the room lost its power. */
function renderEmpBurst(seed: number): Float32Array<ArrayBuffer> {
  const o = osc();
  const h = osc();
  const lp = new Biquad('lowpass');
  return render(0.7, seed, (t, _u, rnd) => {
    lp.set(900 * Math.exp(-t * 6) + 90, 0.9);
    const mains = t < 0.42 ? Math.tanh(h(100) * 3) * 0.16 * (1 - t / 0.42) ** 0.5 : 0;
    return o(44 + 58 * Math.exp(-t * 16)) * env(t, 0.012, 0.16) * 1.1 + lp.run(rnd()) * env(t, 0.02, 0.14) * 1.5 + mains;
  });
}

/** Power leaving (`up` false): a motor's tone falling and cut short; coming back: the same tone rising till it holds. */
function renderEmpPower(seed: number, up: boolean): Float32Array<ArrayBuffer> {
  const a = osc();
  const b = osc();
  const lp = new Biquad('lowpass');
  const long = up ? 0.75 : 0.6;
  let own: number | null = null;
  return render(long, seed, (t, _u, rnd) => {
    own ??= 1 + rnd() * 0.05;
    const w = Math.min(1, t / long);
    const pitch = (up ? 70 + 250 * w ** 1.6 : 320 * (1 - w) ** 1.5 + 38) * own;
    lp.set(400 + pitch * 5, 0.8);
    const tone = Math.tanh((a(pitch) + 0.5 * b(pitch * 2.01)) * 1.6);
    const level = up ? Math.min(1, t / 0.12) * Math.min(1, (long - t) / 0.16) : Math.min(1, t / 0.01) * (t > 0.5 ? Math.max(0, 1 - (t - 0.5) / 0.03) : 1 - 0.35 * w);
    return lp.run(tone) * level;
  });
}

/** Charging: a steady hum, a fifth in it already leaning up (played faster as the charge fills). */
const renderEmpHum = (): Float32Array<ArrayBuffer> => renderLoop(1, (t) => {
  const w = 2 * Math.PI * t;
  return (Math.sin(110 * w) + 0.5 * Math.sin(220 * w + 0.4 * Math.sin(2 * w)) + 0.22 * Math.sin(330 * w)) * (0.85 + 0.15 * Math.sin(4 * w)) * 0.5;
});

/** Jammed: a thin, steady whine, for the one jammed alone. */
const renderEmpJam = (): Float32Array<ArrayBuffer> => renderLoop(1, (t) => {
  const w = 2 * Math.PI * t;
  return (Math.sin(1480 * w) + 0.6 * Math.sin(1483 * w) + 0.12 * Math.sin(2960 * w)) * 0.4;
});

/** The display is back: one soft chime, two notes a fifth apart, the upper one after the lower. */
function renderEmpBack(seed: number): Float32Array<ArrayBuffer> {
  const a = osc();
  const b = osc();
  let own: number | null = null;
  return render(0.55, seed, (t, _u, rnd) => {
    own ??= 1 + rnd() * 0.004;
    return a(587 * own) * env(t, 0.006, 0.14) * 0.7 + (t > 0.09 ? b(880 * own) * env(t - 0.09, 0.006, 0.16) : 0);
  });
}

/** Laser beam pulse: a short, bright, falling tone with a fizz (repeats fast while the beam is held). */
function renderLaser(seed: number): Float32Array<ArrayBuffer> {
  const o = osc();
  const bp = new Biquad('bandpass').set(5000, 3);
  return render(0.09, seed, (t, u, rnd) => (Math.tanh(o(2400 - 900 * u) * 2) * 0.6 + bp.run(rnd()) * 0.3) * Math.min(1, t / 0.002) * (1 - u));
}

/** Railgun: a rising charge whine that ends in a hard crack and a long metallic ring. */
function renderRailgun(seed: number): Float32Array<ArrayBuffer> {
  const whine = osc();
  const ring = osc();
  const hp = new Biquad('highpass').set(1800, 0.7);
  return render(1.1, seed, (t, _u, rnd) => {
    const charge = t < 0.12 ? whine(600 + 9000 * t) * (t / 0.12) * 0.35 : 0;
    const k = t - 0.12;
    const crack = k >= 0 ? hp.run(rnd()) * Math.exp(-k / 0.025) * 1.6 : 0;
    const tail = k >= 0 ? ring(3100 - 400 * Math.min(1, k)) * Math.exp(-k / 0.35) * 0.45 : 0;
    return charge + crack + tail;
  });
}

/** Electric arc: bursts of crackling noise with a buzzing 120 Hz hum underneath. */
function renderArc(seed: number): Float32Array<ArrayBuffer> {
  const hum = osc();
  const bp = new Biquad('bandpass').set(4200, 1.2);
  let gate = 0;
  return render(0.28, seed, (t, u, rnd) => {
    if (rnd() > 0.985) gate = 1;
    gate *= 0.993;
    return (bp.run(rnd()) * 2.2 * gate + Math.tanh(hum(120) * 4) * 0.25) * (1 - u) * Math.min(1, t / 0.003);
  });
}

/** Electric fence hum: a mains buzz (60 Hz and its harmonics) with the odd crackle, faded at both ends so repeats overlap smoothly. */
function renderHum(seed: number): Float32Array<ArrayBuffer> {
  const o1 = osc();
  const o2 = osc();
  const o3 = osc();
  const hp = new Biquad('highpass').set(2500, 0.8);
  let crack = 0;
  return render(2, seed, (_t, u, rnd) => {
    if (rnd() > 0.9993) crack = 1;
    crack *= 0.995;
    const buzz = Math.tanh(o2(120) * 2.5) * 0.45 + o1(60) * 0.35 + o3(180) * 0.12;
    return (buzz + hp.run(rnd()) * crack * 0.9) * Math.sin(Math.PI * u) ** 0.6;
  });
}

/**
 * Vehicle engine: a low combustion rumble (a firing pulse train near 46 Hz over its saw and a couple of harmonics,
 * a breath of exhaust noise on each pulse), low-passed. 1.2 s with a sine-squared fade at both ends, so copies
 * restarted every 0.6 s add up to a steady drone (SessionAudio.engine pitches each copy by speed).
 */
function renderEngine(seed: number): Float32Array<ArrayBuffer> {
  const lp = new Biquad('lowpass').set(900, 0.7);
  const o2 = osc();
  const o3 = osc();
  const wobble = (seed % 97) / 15;
  let phase = 0;
  return render(1.2, seed, (t, u, rnd) => {
    const f = 46 * (1 + 0.012 * Math.sin(t * 7 + wobble));
    phase = (phase + f / SYNTH_RATE) % 1;
    const pulse = Math.exp(-phase * 6);
    const s = Math.tanh((phase * 2 - 1) * 0.45 + pulse * 0.8 + o2(f * 2) * 0.25 + o3(f * 3) * 0.12 + rnd() * 0.3 * pulse);
    return lp.run(s) * Math.sin(Math.PI * u) ** 2;
  });
}

/**
 * Rain (weather, map format v34): a hiss of high, band-limited noise with a patter of drops on it (short ticks at
 * random pitches), 2.4 s with a sine-squared fade at both ends: copies restarted every 1.2 s add up to a steady wash
 * (game/weatherAudio.ts).
 */
function renderRain(seed: number): Float32Array<ArrayBuffer> {
  const hiss = new Biquad('bandpass').set(3800, 0.5);
  const low = new Biquad('lowpass').set(900, 0.6);
  const tick = new Biquad('bandpass').set(2600, 4);
  let drop = 0;
  return render(2.4, seed, (_t, u, rnd) => {
    if (rnd() > 0.9965) {
      drop = 0.6 + Math.abs(rnd()) * 0.6;
      tick.set(1800 + Math.abs(rnd()) * 3200, 5);
    }
    drop *= 0.992;
    const n = rnd();
    return (hiss.run(n) * 0.9 + low.run(n) * 0.25 + tick.run(rnd()) * drop * 2.2) * Math.sin(Math.PI * u) ** 2;
  });
}

/**
 * Wind (weather): low-passed noise whose brightness and loudness swell in slow gusts, with a faint whistle on the
 * gusts, 2.4 s with a sine-squared fade at both ends (copies every 1.2 s overlap into a steady wind).
 */
function renderWind(seed: number): Float32Array<ArrayBuffer> {
  const body = new Biquad('lowpass').set(500, 0.7);
  const whistle = new Biquad('bandpass').set(900, 9);
  const gust = (seed % 13) / 13;
  let i = 0;
  return render(2.4, seed, (t, u, rnd) => {
    const g = 0.6 + 0.4 * Math.sin(t * 2.1 + gust * 6) * Math.sin(t * 0.9 + gust * 3);
    if (i++ % 64 === 0) body.set(260 + g * 520, 0.7);
    const n = rnd();
    return (body.run(n) * (0.8 + g * 0.6) + whistle.run(n) * g * g * 0.5) * Math.sin(Math.PI * u) ** 2;
  });
}

/** Bubble: a wobbling upward bloop. */
function renderBubble(seed: number): Float32Array<ArrayBuffer> {
  const o = osc();
  let pitch: number | null = null;
  return render(0.22, seed, (t, u, rnd) => {
    pitch ??= 220 + (rnd() + 1) * 60;
    return o(pitch + 700 * u * u + 40 * Math.sin(t * 90)) * Math.sin(Math.PI * Math.min(1, u * 1.2)) * 0.9;
  });
}

/**
 * Bubbles let go of under water: each is a note that dies at once and rises a little as it does, a small one high and
 * short, a large one low (a bubble a centimetre across rings at about 650 Hz). A clutch has them in all sizes, crowded
 * at first and then thinning out.
 */
function clutch(seed: number, count: number, over: number, from: number): (t: number) => number {
  const rnd = noiseSource(seed ^ 0x5bd1);
  const all = Array.from({ length: count }, (_, i) => {
    const size = 0.5 + 0.5 * rnd();
    const f = 260 * 7 ** (1 - size);
    return { at: from + over * ((i + 0.5 + 0.5 * rnd()) / count) ** 1.5, f, long: 9 / f + 0.006, gain: 0.35 + 0.65 * size, o: osc() };
  });
  return (t) => {
    let v = 0;
    for (const b of all) {
      const at = t - b.at;
      if (at >= 0 && at < 8 * b.long) v += b.o(b.f * (1 + 2.2 * at)) * env(at, 0.0015, b.long) * b.gain;
    }
    return v;
  };
}
function renderBubbles(seed: number): Float32Array<ArrayBuffer> {
  const pops = clutch(seed, 26, 0.72, 0.005);
  const rush = new Biquad('bandpass').set(330, 1.1);
  return render(0.95, seed, (t, _u, rnd) => pops(t) * 0.6 + rush.run(rnd()) * env(t, 0.05, 0.16) * (0.6 + 0.4 * Math.sin(t * 118)) * 0.7);
}

/** The throat working against the held breath, heard from inside: two short presses, dull and close, and a little air lost. */
function renderStrain(seed: number): Float32Array<ArrayBuffer> {
  const throat = new Biquad('bandpass').set(240, 2.2);
  const chest = new Biquad('lowpass').set(120, 0.8);
  const pops = clutch(seed, 5, 0.2, 0.18);
  const press = (t: number, at: number): number => (t < at ? 0 : Math.min(1, (t - at) / 0.05) * Math.exp(-Math.max(0, t - at - 0.05) / 0.07));
  return render(0.62, seed, (t, _u, rnd) => {
    const n = rnd();
    const k = press(t, 0) + 0.6 * press(t, 0.21);
    return (throat.run(n) * 2.4 + chest.run(n) * 3) * k + pops(t) * 0.22;
  });
}

/** Air through an open mouth: noise in the three places a throat rings, `open` 0..1 raising them, with a rasp of `rough`. */
function mouth(): (n: number, t: number, open: number, rough: number) => number {
  const f1 = new Biquad('bandpass');
  const f2 = new Biquad('bandpass');
  const f3 = new Biquad('bandpass').set(2900, 3);
  const lips = new Biquad('lowpass').set(3800, 0.6);
  const teeth = new Biquad('lowpass').set(5200, 0.6);
  return (n, t, open, rough) => {
    f1.set(480 + 420 * open, 3.4);
    f2.set(1250 + 500 * open, 4.5);
    const rasp = 1 - rough * 0.5 * (1 + Math.sin(t * 2 * Math.PI * 31 + 2 * Math.sin(t * 57)));
    return teeth.run(lips.run(f1.run(n) * 1.9 + f2.run(n) * 2.1 + f3.run(n) * 0.8)) * rasp;
  };
}

/** Up for air after a long dive: one deep breath drawn in sharply, water still in the throat, and let go. */
function renderGasp(seed: number): Float32Array<ArrayBuffer> {
  const air = mouth();
  const drops = clutch(seed, 5, 0.25, 0.01);
  return render(1.35, seed, (t, _u, rnd) => {
    const n = rnd();
    const draw = t < 0.62 ? Math.min(1, t / 0.05) * (0.75 + 0.5 * (t / 0.62)) * Math.min(1, (0.62 - t) / 0.06) : 0;
    const o = t - 0.72;
    const out = o > 0 ? Math.min(1, o / 0.08) * Math.exp(-o / 0.2) * 0.5 : 0;
    const open = t < 0.66 ? 0.35 + 0.65 * (t / 0.62) : Math.max(0, 0.5 - o);
    return air(n, t, open, t < 0.2 ? 0.7 - 3 * t : 0) * (draw + out) + drops(t) * 0.12;
  });
}

/** A breath in and out as it calms down again. */
function renderBreath(seed: number): Float32Array<ArrayBuffer> {
  const air = mouth();
  return render(1.25, seed, (t, _u, rnd) => {
    const n = rnd();
    const draw = t < 0.42 ? Math.sin((Math.PI * t) / 0.42) ** 1.3 * 0.8 : 0;
    const o = t - 0.5;
    const out = o > 0 ? Math.min(1, o / 0.09) * Math.exp(-o / 0.24) : 0;
    return air(n, t, t < 0.46 ? 0.45 + t * 0.5 : Math.max(0, 0.3 - o * 0.5), 0) * (draw + out);
  });
}

/**
 * A tower clock's bell, struck: the partials of a cast bell (the hum an octave under the note, the prime, the minor
 * third that makes it a bell and not a bar, the fifth, the note itself, and the bright ones over it), the high ones
 * dying first, each a hair doubled so it beats; and the hammer's knock.
 */
const BELL: readonly (readonly [ratio: number, level: number, decay: number])[] = [
  [0.5, 0.34, 1.25],
  [1, 0.52, 1.0],
  [1.189, 0.5, 0.8],
  [1.5, 0.16, 0.55],
  [2, 0.9, 0.62],
  [2.52, 0.14, 0.4],
  [3.01, 0.42, 0.34],
  [4.17, 0.26, 0.22],
  [5.43, 0.15, 0.14],
  [6.79, 0.08, 0.09],
];
/** (Low bells lie where the wind does: an octave and a half lower and nobody heard it at 45 m, docs/AUDIO.md.) */
const BELL_NOTE = 622;
function renderBell(seed: number): Float32Array<ArrayBuffer> {
  const knock = new Biquad('bandpass').set(1900, 1.1);
  const vary = noiseSource(seed ^ 0x5bd1e995);
  // Each partial rings as a resonator (two multiplications a sample; twenty sines would hold a phone up): a, b, y1, y2.
  const parts = new Float64Array(BELL.length * 8);
  const ring = (k: number, freq: number, level: number, decay: number) => {
    const w = (2 * Math.PI * freq) / SYNTH_RATE;
    const r = Math.exp(-1 / (decay * SYNTH_RATE));
    parts.set([2 * r * Math.cos(w), -r * r, level * r * Math.sin(w), 0], k * 4);
  };
  BELL.forEach(([ratio, level, decay], k) => {
    const l = level * (1 + 0.12 * vary());
    ring(k * 2, BELL_NOTE * ratio, l * 0.72, decay);
    ring(k * 2 + 1, BELL_NOTE * ratio * (1 + 0.0011 * (1.3 + vary())), l * 0.28, decay);
  });
  return render(2.45, seed, (t, _u, rnd) => {
    let v = 0;
    for (let k = 0; k < parts.length; k += 4) {
      const y = parts[k]! * parts[k + 2]! + parts[k + 1]! * parts[k + 3]!;
      parts[k + 3] = parts[k + 2]!;
      parts[k + 2] = y;
      v += y;
    }
    return (v * Math.min(1, t / 0.0025) + knock.run(rnd()) * Math.exp(-t / 0.006) * 1.6) * 0.4;
  });
}

/** Splat: a wet, low thud of filtered noise (goo, oil). */
function renderSplat(seed: number): Float32Array<ArrayBuffer> {
  const lp = new Biquad('lowpass').set(700, 1.4);
  const o = osc();
  return render(0.25, seed, (t, _u, rnd) => (lp.run(rnd()) * 2.5 + o(110 - 200 * t) * 0.6) * Math.exp(-t / 0.06) * Math.min(1, t / 0.004));
}

/** Splash: a hollow plunge into water (a falling "bloop" under a spray of filtered noise). */
function renderSplash(seed: number): Float32Array<ArrayBuffer> {
  const o = osc();
  const bp = new Biquad('bandpass');
  const lp = new Biquad('lowpass').set(2400, 0.7);
  return render(0.55, seed, (t, _u, rnd) => {
    bp.set(1800 - 1200 * Math.min(1, t / 0.4), 1.2);
    const spray = bp.run(rnd()) * 2.2 * Math.exp(-t / 0.16) * Math.min(1, t / 0.008);
    const plunge = o(320 * Math.exp(-t * 9) + 90) * Math.exp(-t / 0.07) * 0.7;
    return lp.run(spray) + plunge;
  });
}

/** Glass crack: a sharp, bright tick with a short ring (bulletproof glass taking a hit). */
function renderCrack(seed: number): Float32Array<ArrayBuffer> {
  const ring = osc();
  const hp = new Biquad('highpass').set(2600, 0.9);
  let pitch: number | null = null;
  return render(0.16, seed, (t, _u, rnd) => {
    pitch ??= 4300 + rnd() * 600;
    return hp.run(rnd()) * Math.exp(-t / 0.004) * 1.6 + ring(pitch) * Math.exp(-t / 0.035) * 0.35;
  });
}

/** Disc launch: a spinning whoosh over a deep thoom. */
function renderDisc(seed: number): Float32Array<ArrayBuffer> {
  const o = osc();
  const bp = new Biquad('bandpass');
  return render(0.5, seed, (t, _u, rnd) => {
    bp.set(900 + 600 * Math.sin(t * 60), 4);
    return o(70 * Math.exp(-t * 3)) * Math.exp(-t / 0.12) * 1.2 + bp.run(rnd()) * 1.8 * Math.exp(-t / 0.22) * Math.min(1, t / 0.02);
  });
}

/** Nailgun: a sharp pneumatic tick with a short metallic ping. */
function renderNail(seed: number): Float32Array<ArrayBuffer> {
  const ping = osc();
  const hp = new Biquad('highpass').set(3000, 0.8);
  return render(0.12, seed, (t, _u, rnd) => hp.run(rnd()) * Math.exp(-t / 0.006) * 1.5 + ping(5200) * Math.exp(-t / 0.03) * 0.3);
}

/** Singularity: a deep tone falling away with a breathy roar. */
function renderVortex(seed: number): Float32Array<ArrayBuffer> {
  const o = osc();
  const o2 = osc();
  const lp = new Biquad('lowpass').set(400, 0.8);
  return render(1.3, seed, (t, u, rnd) => (o(180 * Math.pow(0.25, u)) * 0.8 + o2(181.5 * Math.pow(0.25, u)) * 0.5 + lp.run(rnd()) * 2) * Math.min(1, t / 0.05) * (1 - u));
}

/** Freeze ray: a glassy shimmer of high partials. */
function renderFreeze(seed: number): Float32Array<ArrayBuffer> {
  const a = osc();
  const b = osc();
  const c = osc();
  let shift: number | null = null;
  return render(0.12, seed, (t, u, rnd) => {
    shift ??= 1 + rnd() * 0.06;
    return (a(3800 * shift + 200 * Math.sin(t * 80)) + b(5100 * shift) * 0.6 + c(6900 * shift) * 0.4 + rnd() * 0.05) * 0.4 * Math.min(1, t / 0.004) * (1 - u);
  });
}

/**
 * Night sight's cue (game/nightSightCue.ts), a quiet eye sound by the character's type. Servo: a robot's eye focusing,
 * a small motor whirring up and settling, with a couple of soft gear ticks.
 */
function renderServo(seed: number): Float32Array<ArrayBuffer> {
  const o = osc();
  const o2 = osc();
  const bp = new Biquad('bandpass').set(2400, 4);
  return render(0.55, seed, (t, u, rnd) => {
    const f = 520 + 380 * Math.sin(Math.PI * Math.min(1, u * 1.4));
    const motor = Math.tanh(o(f) * 1.6) * 0.35 + o2(f * 2.01) * 0.12;
    const tick = (Math.abs(t - 0.08) < 0.004 || Math.abs(t - 0.42) < 0.004 ? 1 : 0) * bp.run(rnd()) * 1.2;
    return (motor + tick) * Math.sin(Math.PI * u) ** 0.7;
  });
}

/** Purr: a cat's soft purr (low noise pulsing about 25 times a second), ending in a short rising chirp. */
function renderPurr(seed: number): Float32Array<ArrayBuffer> {
  const lp = new Biquad('lowpass').set(380, 0.9);
  const chirp = osc();
  return render(0.8, seed, (t, u, rnd) => {
    const purr = lp.run(rnd()) * 2.6 * (0.55 + 0.45 * Math.sin(2 * Math.PI * 25 * t)) * (u < 0.7 ? Math.sin((Math.PI * u) / 0.7) ** 0.5 : 0);
    const c = u >= 0.72 ? (u - 0.72) / 0.28 : -1;
    const ch = c >= 0 ? chirp(900 + 900 * c) * Math.sin(Math.PI * c) * 0.45 : 0;
    return purr + ch;
  });
}

/** Eye hum: an alien's eyes adjusting, two close tones beating slowly and gliding up a little, soft at both ends. */
function renderEyeHum(seed: number): Float32Array<ArrayBuffer> {
  const a = osc();
  const b = osc();
  const c = osc();
  let shift: number | null = null;
  return render(0.9, seed, (t, u, rnd) => {
    shift ??= 1 + rnd() * 0.04;
    const f = (300 + 120 * u) * shift;
    return (a(f) * 0.5 + b(f * 1.012) * 0.4 + c(f * 2.5 + 6 * Math.sin(t * 30)) * 0.12) * Math.sin(Math.PI * u) ** 1.2;
  });
}

/** Foam cannon: a hollow "thoomp" out of a wide tube, wet at its edges. */
function renderFoamShot(seed: number): Float32Array<ArrayBuffer> {
  const tube = osc();
  const ring = osc();
  const drip = osc();
  const lp = new Biquad('lowpass');
  const wet = new Biquad('bandpass');
  let pitch: number | null = null;
  return render(0.5, seed, (t, _u, rnd) => {
    pitch ??= 1 + rnd() * 0.05;
    const n = rnd();
    lp.set(1500 * Math.exp(-t * 14) + 180, 1.1);
    wet.set(900 + 500 * Math.sin(t * 70), 3);
    // The tube's own note falls as the glob leaves it, and rings on, hollow, a twelfth above.
    const thump = tube((62 + 150 * Math.exp(-t * 22)) * pitch) * env(t, 0.006, 0.085) * 0.85;
    const hollow = ring((250 + 190 * Math.exp(-t * 18)) * pitch) * env(t, 0.004, 0.075) * 0.95;
    // Two late bubbles: what clings to the muzzle.
    const b = t > 0.24 ? t - 0.24 : t > 0.15 ? t - 0.15 : -1;
    const bubble = b < 0 ? 0 : drip(380 + 5200 * b) * env(b, 0.006, 0.018) * 0.3;
    return thump + hollow + lp.run(n) * env(t, 0.003, 0.05) * 1.6 + wet.run(n) * env(t, 0.02, 0.09) * 2.6 + bubble;
  });
}

/** Foam setting: it swells with a breath of air and squeaks as it stiffens, three rubs, each shorter and higher. */
function renderFoamSet(seed: number): Float32Array<ArrayBuffer> {
  const air = new Biquad('bandpass');
  const body = new Biquad('bandpass').set(1500, 1.6);
  const saw = osc();
  const saw2 = osc();
  const RUBS = [[0.05, 0.17, 620], [0.25, 0.12, 840], [0.4, 0.07, 1120]] as const;
  let pitch: number | null = null;
  return render(0.52, seed, (t, u, rnd) => {
    pitch ??= 1 + rnd() * 0.07;
    const n = rnd();
    air.set(500 + 900 * u, 0.8);
    let squeak = 0;
    for (const [from, long, hz] of RUBS) {
      const w = (t - from) / long;
      if (w < 0 || w > 1) continue;
      // Stick and slip: the note climbs, shivers and is rough.
      const f = hz * pitch * (1 + 0.45 * w + 0.03 * Math.sin(t * 520)) * (1 + 0.22 * n);
      squeak = (saw(f) + 0.5 * saw2(f * 2.02)) * Math.sin(Math.PI * w) ** 0.7 * (0.6 + 0.4 * Math.sin(t * 410 + 3 * Math.sin(t * 97)));
    }
    return body.run(squeak) * 0.8 + squeak * 0.25 + air.run(n) * 0.9 * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 2;
  });
}

/** A shot into foam: a dull "pock", no ring and no top. */
function renderFoamHit(seed: number): Float32Array<ArrayBuffer> {
  const o = osc();
  const lp = new Biquad('lowpass').set(1100, 0.8);
  let pitch: number | null = null;
  return render(0.12, seed, (t, _u, rnd) => {
    pitch ??= 1 + rnd() * 0.12;
    return o((210 + 260 * Math.exp(-t * 90)) * pitch) * env(t, 0.0015, 0.022) + lp.run(rnd()) * env(t, 0.001, 0.014) * 1.3;
  });
}

/** Foam breaking: a dry crunch, hundreds of small cells snapping, thick at first and thinning out. */
function renderFoamBreak(seed: number): Float32Array<ArrayBuffer> {
  const mid = new Biquad('bandpass').set(1500, 0.8);
  const top = new Biquad('bandpass').set(3400, 1.1);
  const o = osc();
  let grain = 0;
  let left = 0;
  let decay = 1;
  return render(0.6, seed, (t, _u, rnd) => {
    // Each snap is a few milliseconds of noise; how often they come falls away.
    if ((rnd() + 1) / 2 < (650 * Math.exp(-t / 0.13) + 18) / SYNTH_RATE) {
      left = 0.35 + 0.65 * Math.abs(rnd());
      decay = Math.exp(-1 / (SYNTH_RATE * (0.0012 + 0.003 * Math.abs(rnd()))));
    }
    left *= decay;
    grain = rnd() * left;
    return mid.run(grain) * 2.4 + top.run(grain) * 1.1 + o(120 * Math.exp(-t * 6) + 50) * env(t, 0.003, 0.05) * 0.4;
  });
}

/** The Rewind Mine's tick, played backwards: it swells out of nothing and stops dead where a tick would start. */
function renderRewindTick(seed: number): Float32Array<ArrayBuffer> {
  const body = new Biquad('bandpass').set(2300, 3.5);
  const o = osc();
  let pitch: number | null = null;
  return render(0.085, seed, (_t, u, rnd) => {
    pitch ??= 1 + rnd() * 0.05;
    const swell = u ** 4;
    return body.run(rnd()) * swell * 1.8 + o(1450 * pitch) * swell * 0.5;
  });
}

/** Sent back: clockwork run backwards, ever faster and higher, into a soft bell that swells and stops where it was struck. */
function renderRewindSnap(seed: number): Float32Array<ArrayBuffer> {
  const zip = new Biquad('bandpass');
  const partials = [523, 1046 * 1.004, 1568 * 1.01, 2210].map((hz) => ({ hz, o: osc() }));
  const whirr = osc();
  let phase = 0;
  return render(0.62, seed, (t, _u, rnd) => {
    const z = Math.min(1, t / 0.3);
    phase += (26 + 120 * z * z) / SYNTH_RATE;
    // (Each tooth of the wheel is a tick the wrong way round: it swells and stops.)
    const tooth = (phase % 1) ** 5;
    zip.set(700 + 2900 * z, 2.2);
    const run = t < 0.3 ? 0.35 + 0.65 * z : Math.exp(-(t - 0.3) / 0.03);
    const wheel = (zip.run(rnd()) * tooth * 2.4 + whirr(180 + 900 * z * z) * 0.16) * run;
    let bell = 0;
    partials.forEach(({ hz, o }, i) => (bell += (o(hz) * Math.exp(-(0.56 - Math.min(t, 0.56)) * (7 + i * 5))) / (1 + i * 0.9)));
    return wheel + bell * 0.55 * (t > 0.56 ? Math.exp(-(t - 0.56) / 0.012) : 1);
  });
}

/** No place to go back to: three dull knocks of a wheel that won't turn, each weaker. No ring, no bell. */
function renderRewindFail(seed: number): Float32Array<ArrayBuffer> {
  const o = osc();
  const lp = new Biquad('lowpass').set(620, 0.9);
  let pitch: number | null = null;
  return render(0.42, seed, (t, _u, rnd) => {
    pitch ??= 1 + rnd() * 0.06;
    let out = 0;
    for (const [at, level] of [[0, 1], [0.11, 0.6], [0.2, 0.35]] as const) {
      const b = t - at;
      if (b < 0) continue;
      out += o((95 + 130 * Math.exp(-b * 60)) * pitch) * env(b, 0.002, 0.04) * level + lp.run(rnd()) * env(b, 0.001, 0.02) * 1.1 * level;
    }
    return out;
  });
}

/** Shot: a clock's spring let go ("sproing"), and its cogs on the floor. */
function renderRewindBreak(seed: number): Float32Array<ArrayBuffer> {
  const spring = osc();
  const over = osc();
  const crack = new Biquad('highpass').set(1800, 0.7);
  const cogs = [0.19, 0.27, 0.32, 0.41].map((at, i) => ({ at, hz: 1900 + 730 * i, o: osc() }));
  let pitch: number | null = null;
  return render(0.7, seed, (t, _u, rnd) => {
    pitch ??= 1 + rnd() * 0.07;
    // The note falls while its wobble quickens, as a coil swinging itself out.
    const f = (340 + 420 * Math.exp(-t * 5)) * pitch * (1 + 0.22 * Math.exp(-t * 3) * Math.sin(t * (110 + 190 * t)));
    let clink = 0;
    for (const { at, hz, o } of cogs) if (t > at) clink += o(hz * pitch) * env(t - at, 0.001, 0.028) * 0.22;
    return (spring(f) + 0.45 * over(f * 2.71)) * env(t, 0.003, 0.15) * 0.9 + crack.run(rnd()) * env(t, 0.001, 0.016) + clink;
  });
}

/** Soft-clip, normalise to a fixed peak and fade the last few ms to avoid a pop (a `loop` runs on into its own start: none). */
function finish(buf: Float32Array<ArrayBuffer>, loop = false): Float32Array<ArrayBuffer> {
  let peak = 0;
  for (let i = 0; i < buf.length; i++) {
    buf[i] = Math.tanh(buf[i]! * 1.2);
    peak = Math.max(peak, Math.abs(buf[i]!));
  }
  const scale = peak > 0 ? 0.9 / peak : 0;
  const fade = loop ? 0 : Math.min(buf.length, Math.round(0.005 * SYNTH_RATE));
  for (let i = 0; i < buf.length; i++) {
    const tailGain = i >= buf.length - fade ? (buf.length - 1 - i) / fade : 1;
    buf[i]! *= scale * tailGain;
  }
  return buf;
}

/** Render one variant of a recipe as mono samples at {@link SYNTH_RATE}. */
export function synthesize(recipe: SynthRecipe, variant: number): Float32Array<ArrayBuffer> {
  const seed = 0x5eed + variant * 7919 + recipe.length * 104729 + recipe.charCodeAt(0) * 31;
  switch (recipe) {
    case 'pistol':
    case 'rifle':
    case 'smg':
    case 'shotgun':
    case 'sniper':
      return renderGun(GUNS[recipe], seed);
    case 'plasma':
      return renderPlasma(seed);
    case 'launcher':
      return renderLauncher(seed);
    case 'swing':
      return renderSwing(seed);
    case 'dryfire':
      return renderDryfire(seed);
    case 'flame':
      return renderFlame(seed);
    case 'beep':
      return renderBeep();
    case 'alarm':
      return renderAlarm();
    case 'heartbeat':
      return renderHeartbeat(seed);
    case 'laser':
      return renderLaser(seed);
    case 'railgun':
      return renderRailgun(seed);
    case 'arc':
      return renderArc(seed);
    case 'bubble':
      return renderBubble(seed);
    case 'bubbles':
      return renderBubbles(seed);
    case 'strain':
      return renderStrain(seed);
    case 'gasp':
      return renderGasp(seed);
    case 'breath':
      return renderBreath(seed);
    case 'bell':
      return renderBell(seed);
    case 'splat':
      return renderSplat(seed);
    case 'splash':
      return renderSplash(seed);
    case 'crack':
      return renderCrack(seed);
    case 'disc':
      return renderDisc(seed);
    case 'nail':
      return renderNail(seed);
    case 'vortex':
      return renderVortex(seed);
    case 'freeze':
      return renderFreeze(seed);
    case 'hitmark':
      return renderHitmark(seed, variant);
    case 'hum':
      return renderHum(seed);
    case 'hithead':
      return renderHitHead(seed, variant);
    case 'hitarmor':
      return renderHitArmor(seed, variant);
    case 'killconfirm':
      return renderKillConfirm(seed);
    case 'engine':
      return renderEngine(seed);
    case 'rain':
      return renderRain(seed);
    case 'wind':
      return renderWind(seed);
    case 'servo':
      return renderServo(seed);
    case 'purr':
      return renderPurr(seed);
    case 'eyehum':
      return renderEyeHum(seed);
    case 'foamshot':
      return renderFoamShot(seed);
    case 'foamset':
      return renderFoamSet(seed);
    case 'foamhit':
      return renderFoamHit(seed);
    case 'foambreak':
      return renderFoamBreak(seed);
    case 'empshot':
      return renderEmpShot(seed);
    case 'empburst':
      return renderEmpBurst(seed);
    case 'empdown':
      return renderEmpPower(seed, false);
    case 'empup':
      return renderEmpPower(seed, true);
    case 'emphum':
      return renderEmpHum();
    case 'empjam':
      return renderEmpJam();
    case 'empback':
      return renderEmpBack(seed);
    case 'rewindtick':
      return renderRewindTick(seed);
    case 'rewindsnap':
      return renderRewindSnap(seed);
    case 'rewindfail':
      return renderRewindFail(seed);
    case 'rewindbreak':
      return renderRewindBreak(seed);
  }
}
