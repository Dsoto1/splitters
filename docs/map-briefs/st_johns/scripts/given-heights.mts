// given-heights.mts <tree> <map> <seed:list.json>...: carries the lists out one after another and says where a thing doesn't stand at the height its last step gave it.
// Why: a `move` sets x, then the height, then z; near the lawn's height the last of these beds the thing on the lawn again, under a floor that lies on it. The cure is a
// second step with the height alone: "to": [null, 1, null].
import { readFileSync } from 'node:fs';
const [tree, file, ...lists] = process.argv.slice(2) as string[];
const S: any = await import(`${tree}/packages/shared/src/index.ts`);
const loaded = S.loadMap(readFileSync(file!, 'utf8'), undefined, { forEditing: true, openWithErrors: true });
const maker = new S.MapActions(loaded.map), given = new Map<string, { y: number; list: string; n: number; what: string }>();
let steps = 0;
for (const l of lists) {
  const [seed, path] = [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1)];
  S.setIdRandom(S.createRng(Number(seed)));
  const raw = JSON.parse(readFileSync(path, 'utf8'));
  (raw.steps ?? raw).forEach((s: any, i: number) => {
    if (s.skip) return;
    const log: string = maker.step(s); steps++;
    if (s.op !== 'move' && s.op !== 'place') return;
    const to = s.op === 'move' ? s.to : s.pos, id = (s.op === 'move' ? /^moved (\S+)/ : /(\w+_\w{6,})/).exec(log)?.[1];
    if (!id || !to) return;
    if (typeof to[1] === 'number') given.set(id, { y: to[1], list: path.split('/').pop()!, n: i + 1, what: s.what ?? '' });
    else given.delete(id);
  });
}
const now = new Map(JSON.parse(maker.exportJson()).entities.map((e: any) => [e.id, e]));
let bad = 0;
for (const [id, g] of given) {
  const e: any = now.get(id);
  if (e && Math.abs(e.position[1] - g.y) > 0.001) { bad++; console.log(`${g.list} step ${g.n}: ${id} ${e.model ?? e.kind} was given ${g.y}, stands at ${e.position[1]} (${g.what.slice(0, 70)})`); }
}
console.log(`${steps} steps, ${given.size} things with a height given, ${bad} stand elsewhere`);
