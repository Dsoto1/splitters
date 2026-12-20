// Reads fixture-probe.mjs's output and checks the loader's rules on it.  node summarise.mjs <probe.json>
import { readFileSync } from 'node:fs';
const r = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const ev = (tr, step, kind) => tr.filter((e) => e[0] === step && (kind === undefined || kindOf(tr, e[2]) === kind));
const kinds = new Map();
for (const e of r.trace.concat(r.restore.trace ?? [])) if (e[0] === 'in') kinds.set(e[2], e[3]);
function kindOf(_, url) { return kinds.get(url) ?? (/\/characters\//.test(url) ? 'c' : 'o'); }
const t = r.trace;
const oIn = ev(t, 'in', 'o'), oD0 = ev(t, 'd0', 'o'), oUp = ev(t, 'up', 'o'), cIn = ev(t, 'in', 'c');
const inPlay = (e) => e[1] >= r.playAt;
const blobWorkers = r.workers.filter((w) => w.url.startsWith('blob:'));
let maxLive = 0;
for (const w of blobWorkers) maxLive = Math.max(maxLive, blobWorkers.filter((x) => x.t <= w.t && (x.end === null || x.end > w.t)).length);
// Character decodes in flight when each character decode starts (the pool is shared: the transcoder's queue depth).
const cD0 = ev(t, 'd0', 'c');
const out = {
  texcap: r.texcap,
  given: r.given ?? [],
  heldInPlay: oIn.filter((e) => inPlay(e) && /\.(medium|high)\.glb/.test(e[2])).map((e) => e[2].replace(/^.*\/models\//, '')),
  routedGunModels: r.routed.length,
  pageErrors: r.errors.length,
  nonCharacterMaps: { in: oIn.length, decodes: oD0.length, uploads: oUp.length, inPlay: oD0.filter(inPlay).length, bytesBefore: oIn.reduce((s, e) => s + e[5], 0), bytesAfter: oIn.reduce((s, e) => s + e[6], 0), levelsDroppedForDevice: [...new Set(oIn.map((e) => e[7]))] },
  characterMaps: { in: cIn.length, wholeUploadsOffMatch: ev(t, 'c0').length, decodesSpread: cD0.length },
  order: {
    // The gate: a non-character decode starts only when no character decode is queued or running.
    oDecodeWithCharacterInFlight: oD0.filter((e) => e[3] > 0).length,
    // In play, one non-character decode at a time (its own is counted: 1).
    oDecodeInPlayWithOtherRunning: oD0.filter((e) => inPlay(e) && e[4] > 1).length,
    oDecodeBeforePlayMaxRunning: Math.max(0, ...oD0.filter((e) => !inPlay(e)).map((e) => e[4])),
    oUploadsWithCharacterUploadsWaiting: oUp.filter((e) => e[3] > 0).length,
    firstODecodeMs: oD0[0]?.[1] ?? null,
    lastCharacterDecodeEndMs: Math.max(0, ...ev(t, 'd1', 'c').map((e) => e[1]), ...ev(t, 'c1').map((e) => e[1])),
  },
  waitInPlay: (() => {
    // From a map coming in (in play) to its decode starting and to the card, in ms; the held gun's copies apart.
    const q = (a, f) => (a.length ? a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * f))] : null);
    const rows = oIn.filter(inPlay).map((e) => {
      const d0 = oD0.find((x) => x[2] === e[2] && x[1] >= e[1]);
      const up = oUp.find((x) => x[2] === e[2] && x[1] >= e[1]);
      return { held: /\.(medium|high)\.glb/.test(e[2]), toDecode: d0 ? d0[1] - e[1] : null, toCard: up ? up[1] - e[1] : null };
    });
    const sum = (rs) => ({ n: rs.length, neverDecoded: rs.filter((r) => r.toDecode === null).length, neverOnCard: rs.filter((r) => r.toCard === null).length, toDecodeP50: q(rs.filter((r) => r.toDecode !== null).map((r) => r.toDecode), 0.5), toDecodeMax: q(rs.filter((r) => r.toDecode !== null).map((r) => r.toDecode), 1), toCardP50: q(rs.filter((r) => r.toCard !== null).map((r) => r.toCard), 0.5), toCardMax: q(rs.filter((r) => r.toCard !== null).map((r) => r.toCard), 1) });
    return { held: sum(rows.filter((r) => r.held)), other: sum(rows.filter((r) => !r.held)), decodeStartsWithCharactersInFlight: oD0.filter((e) => inPlay(e) && e[3] > 0).length };
  })(),
  workers: { cores: r.cores, poolCap: Math.min(Math.floor(r.cores / 2), 4), blobWorkersMade: blobWorkers.length, maxBlobWorkersAlive: maxLive, otherWorkers: r.workers.length - blobWorkers.length },
  card: Object.values(r.card.reduce((g, c) => { const k = `${c.w}x${c.h} ${c.format} inTable ${c.inTable} ready ${c.ready}`; (g[k] ??= { kind: k, n: 0, readout: c.readout, exact: c.exact, readoutVsExact: +(c.readout / c.exact).toFixed(5) }).n++; return g; }, {})),
  restore: r.restore.lost ? {
    wentAway: r.restore.wentAway, back: r.restore.back, redrawn: r.restore.redrawn, contextState: r.restore.contextState,
    oIn: ev(r.restore.trace, 'in', 'o').length, oInMarkedRestore: ev(r.restore.trace, 'in', 'o').filter((e) => e[4]).length,
    oUploads: ev(r.restore.trace, 'up', 'o').length,
    oInToUploadMsMax: Math.max(0, ...ev(r.restore.trace, 'in', 'o').filter((e) => e[4]).map((e) => (ev(r.restore.trace, 'up', 'o').find((u) => u[2] === e[2] && u[1] >= e[1])?.[1] ?? Infinity) - e[1])),
    cardAfter: Object.values(r.restore.after.reduce((g, c) => { const k = `${c.w} ${c.format} ready ${c.ready}`; (g[k] ??= { kind: k, n: 0 }).n++; return g; }, {})),
  } : { lost: false },
};
console.log(JSON.stringify(out, null, 1));
