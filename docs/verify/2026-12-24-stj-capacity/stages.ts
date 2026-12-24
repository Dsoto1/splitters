// The common copy and lists on top of it, as docs/coordination/2026-12-24-stj-team/base.sh makes them, in one process instead of nine:
// the stages, their lists and seeds are read from base.sh itself, and each list is run as tools/maps/apply-steps.ts runs it (the same
// maps come out: weigh.ts counts). Every list of your own has a seed of its own (200, 201, …), as in base.sh since 708aba3b; before that
// all had 200, and the second list that placed something got the first one's ids and stopped: "ID prop_… already exists".
//   node --experimental-transform-types --no-warnings stages.ts <folder for the copies> [your steps.json …]     from the checkout's root
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const s: any = await import('../../../packages/shared/src/index.ts');
const [out, ...own] = process.argv.slice(2) as [string, ...string[]];
mkdirSync(out, { recursive: true });
const sh = readFileSync('docs/coordination/2026-12-24-stj-team/base.sh', 'utf8');
const dir = /^B=(.+)$/m.exec(sh)![1]!;
const stages = [...sh.matchAll(/^step "\$OUT\/(\S+)" "\$OUT\/(\S+)" (.+)$/gm)].map((m) => ({ from: m[1]!, to: m[2]!, lists: m[3]!.split(' ').map((x) => ({ seed: Number(x.split(':')[0]), file: x.slice(x.indexOf(':') + 1).replace('$B', dir) })) }));
if (stages.length < 4) throw new Error('base.sh reads otherwise than it did: its step lines');
if (own.length) stages.push({ from: stages.at(-1)!.to, to: '5-yours.json', lists: own.map((file, i) => ({ seed: 200 + i, file })) });
const text: Record<string, string> = { '0-today.json': readFileSync('maps/st_johns.json', 'utf8') };
writeFileSync(`${out}/0-today.json`, text['0-today.json']!);
for (const { from, to, lists } of stages) {
  // (A stage already in the folder is taken as it is: check.sh keeps the common copy of an unchanged checkout.)
  if (to !== '5-yours.json' && existsSync(`${out}/${to}`)) { text[to] = readFileSync(`${out}/${to}`, 'utf8'); continue; }
  let t = text[from]!;
  for (const { seed, file } of lists) {
    s.setIdRandom(s.createRng(seed));
    const loaded = s.loadMap(t, undefined, { forEditing: true, openWithErrors: true });
    if (!loaded.ok) throw new Error(`${to}: ${loaded.issues[0]?.message}`);
    const maker = new s.MapActions(loaded.map);
    const raw = JSON.parse(readFileSync(file, 'utf8'));
    (Array.isArray(raw) ? raw : raw.steps).forEach((step: any, i: number) => {
      if (step.skip) return;
      try { maker.step(step); } catch (e) { console.error(`${file}, step ${i + 1} (${step.op}): ${(e as Error).message}${step.what ? ` (${step.what})` : ''}`); process.exit(1); }
    });
    t = maker.exportJson();
  }
  text[to] = t;
  writeFileSync(`${out}/${to}`, t);
}
console.log(Object.keys(text).join(', '));
