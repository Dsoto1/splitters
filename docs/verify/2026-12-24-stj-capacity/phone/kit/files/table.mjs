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
    const both = (id, k) => [at(id, 1, k), at(id, 2, k)].filter(Boolean);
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
      return {
        id: q.id, label: q.label, load, lost, ms: mean(per.map((p) => p.ms)), js: mean(per.map((p) => p.js)), draws: mean(per.map((p) => p.draws)), tris: mean(per.map((p) => p.tris)),
        worst: { place: PLACES[worst.k].name, ms: worst.ms }, over60: per.filter((p) => p.ms > 1000 / 60).length, over30: per.filter((p) => p.ms > 1000 / 30).length,
        rounds: twice.length ? [1, 2].map((n) => mean(twice.map((k) => at(q.id, n, k).ms))) : null,
      };
    });
    for (const q of rows) if (q.ms && rows[0].ms) q.more = q.ms / rows[0].ms - 1;
    const pairs = twice.flatMap((k) => live.map((q) => [at(q.id, 1, k).ms, at(q.id, 2, k).ms]));
    return {
      level: levelName(r, level), size: r.game?.drawn ?? null, places: ks.length, of: PLACES.length, rows,
      // How far the same place of the same copy lies apart between its two rounds, and how much slower the second round was.
      apart: pairs.length ? middle(pairs.map(([a, b]) => Math.abs(a - b) / ((a + b) / 2))) : null,
      later: pairs.length ? mean(pairs.map((p) => p[1])) / mean(pairs.map((p) => p[0])) - 1 : null,
    };
  });
}
