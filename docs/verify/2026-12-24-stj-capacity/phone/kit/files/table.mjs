// What a run comes to: one table for the computer's window, the phone's last page and the private page (phone/page).
const LEVELS = { low: 'Low', medium: 'Medium', high: 'High' };
export const levelName = (r, level) => (level === 'own' ? LEVELS[r.game?.level] ?? 'its own level' : LEVELS[level]);

export const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
export const middle = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
/** Every copy beside the first one, from a run's steps (`kit.rows`: the copies, `kit.places`: the places measured). */
export function table(kit, r) {
  const PLACES = kit.places;
  return [...new Set(r.steps.map((s) => s.level))].map((level) => {
    const steps = (id, round) => r.steps.find((s) => s.row === id && s.level === level && s.round === round);
    const at = (id, round, k) => steps(id, round)?.places.find((p) => p.k === k);
    // A phone changes its own pace: for seconds, once for a minute and a half, every picture took 0.4 to 0.75 of its usual time, whatever was drawn
    // (results-2026-12-25.md). Such a value says nothing about a copy. measure.js times a fixed piece of arithmetic beside each place (`pace`). And where the
    // copies are almost alike (`kit.alike`), what a place usually takes is the middle one of all its values here: one under 0.8 of that is such a moment too.
    // (Alike are those that are compared with each other: one player's view and two on one screen never are.)
    const named = new Set(kit.rows.map((q) => q.against).filter(Boolean));
    const kin = (id) => { const up = kit.rows.find((q) => q.id === id)?.against; return up ? kin(up) : named.has(id) ? id : kit.rows[0].id; };
    const mine = r.steps.filter((s) => s.level === level && kit.rows.some((q) => q.id === s.row));
    const usual = Object.fromEntries([...new Set(kit.rows.map((q) => kin(q.id)))].map((of) => [of, PLACES.map((_, k) => { const all = mine.filter((s) => kin(s.row) === of).flatMap((s) => s.places.filter((p) => p.k === k).map((p) => p.ms)); return all.length ? middle(all) : 0; })]));
    const paces = r.steps.flatMap((s) => s.places).filter((p) => p.pace).map((p) => Math.min(...p.pace));
    // (A quick `pace` alone isn't enough: a browser can run that arithmetic at two speeds by itself, and the pictures take as long as ever, seen on 26 December.
    // The picture must have been quicker too: than the place usually is, or, where copies aren't alike, than the same copy's other round.)
    const rounds = (id, k) => mine.filter((s) => s.row === id).flatMap((s) => s.places.filter((p) => p.k === k).map((p) => p.ms));
    const quick = (p, k, id) => p.pace && Math.min(...p.pace) < 0.85 * middle(paces) && p.ms < 0.92 * (kit.alike ? usual[kin(id)][k] : Math.max(...rounds(id, k)));
    const calm = (p, k, id) => !quick(p, k, id) && (!kit.alike || p.ms >= 0.8 * usual[kin(id)][k]);
    let fast = 0;
    for (const s of mine) for (const p of s.places) if (!calm(p, p.k, s.row)) fast++;
    const both = (id, k) => [at(id, 1, k), at(id, 2, k)].filter((p) => p && calm(p, k, id));
    // Only places every copy was measured at: one that was left out halfway would be compared on other pictures. (A copy that never
    // came to a place at all doesn't hold up the others.)
    const live = kit.rows.filter((q) => PLACES.some((_, k) => both(q.id, k).length));
    const ks = PLACES.map((_, k) => k).filter((k) => live.length && live.every((q) => both(q.id, k).length));
    const twice = ks.filter((k) => live.every((q) => both(q.id, k).length === 2));
    const rows = kit.rows.map((q) => {
      const load = [1, 2].map((n) => steps(q.id, n)?.load?.shown).filter((x) => x > 0);
      const lost = r.steps.filter((s) => s.row === q.id && s.level === level).reduce((n, s) => n + s.notes.filter((x) => x.includes(' start lost: ')).length, 0);
      if (!ks.length || !live.includes(q)) return { id: q.id, label: q.label, load, lost };
      const per = ks.map((k) => ({ k, ms: mean(both(q.id, k).map((p) => p.ms)), js: mean(both(q.id, k).map((p) => p.js)), draws: mean(both(q.id, k).map((p) => p.draws)), tris: mean(both(q.id, k).map((p) => p.tris)) }));
      const worst = per.reduce((a, b) => (b.ms > a.ms ? b : a));
      // (A walk's longest picture: the shorter one of the two rounds, so that one hiccup of the phone's own doesn't count.)
      const w = ks.find((k) => PLACES[k].walk), strolls = w === undefined ? [] : both(q.id, w);
      const walk = strolls.length ? { place: PLACES[w].name, most: Math.min(...strolls.map((p) => p.most)), over: Math.min(...strolls.map((p) => p.over)), n: strolls[0].n } : null;
      return {
        id: q.id, label: q.label, load, lost, ms: mean(per.map((p) => p.ms)), js: mean(per.map((p) => p.js)), draws: mean(per.map((p) => p.draws)), tris: mean(per.map((p) => p.tris)),
        ...(walk ? { walk } : {}),
        worst: { place: PLACES[worst.k].name, ms: worst.ms }, over60: per.filter((p) => p.ms > 1000 / 60).length, over30: per.filter((p) => p.ms > 1000 / 30).length,
        rounds: twice.length ? [1, 2].map((n) => mean(twice.map((k) => at(q.id, n, k).ms))) : null,
      };
    });
    // (Beside the first copy, or beside the one a row names itself: `against`.)
    for (const [i, q] of rows.entries()) {
      const b = rows.find((x) => x.id === kit.rows[i].against) ?? rows[0];
      if (kit.rows[i].against) q.against = b.label;
      if (q.ms && b.ms) q.more = q.ms / b.ms - 1;
    }
    const pairs = twice.flatMap((k) => live.map((q) => [at(q.id, 1, k).ms, at(q.id, 2, k).ms]));
    return {
      level: levelName(r, level), size: r.game?.drawn ?? null, places: ks.length, of: PLACES.length, rows, fast,
      // How far the same place of the same copy lies apart between its two rounds, and how much slower the second round was.
      apart: pairs.length ? middle(pairs.map(([a, b]) => Math.abs(a - b) / ((a + b) / 2))) : null,
      later: pairs.length ? mean(pairs.map((p) => p[1])) / mean(pairs.map((p) => p[0])) - 1 : null,
    };
  });
}
