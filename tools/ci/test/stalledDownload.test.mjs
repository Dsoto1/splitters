import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const DIR = new URL('../../../.github/workflows/', import.meta.url);
/** A workflow's variables for all its jobs: the `env:` block before `jobs:`. */
const variables = (text) => /^env:\n((?: {2}.*\n)+)/m.exec(text.slice(0, text.search(/^jobs:$/m)))?.[1] ?? '';
const workflows = readdirSync(DIR).filter((f) => /\.ya?ml$/.test(f)).map((file) => ({ file, text: readFileSync(new URL(file, DIR), 'utf8') }));
const withCode = workflows.filter(({ text }) => text.includes('actions/checkout@'));

/** The jobs of a workflow that check out the code: name, time limit (minutes) and steps, with what `&name` writes down put in where `*name` repeats it. */
function jobsWithCode(text) {
  const steps = new Map();
  const inputs = new Map([...text.matchAll(/^ {8}with: &([\w-]+)\n((?: {10}.*\n)+)/gm)].map((m) => [m[1], m[2]]));
  return text
    .slice(text.search(/^jobs:$/m))
    .split(/^(?= {2}[\w-]+:$)/m)
    .slice(1)
    .map((job) => ({
      name: /^ {2}([\w-]+):/.exec(job)[1],
      limit: Number(/^ {4}timeout-minutes: (\d+)$/m.exec(job)?.[1] ?? 360),
      steps: job
        .split(/^(?= {6}- )/m)
        .slice(1)
        .map((step) => {
          const said = /^ {6}- &([\w-]+)$/m.exec(step)?.[1];
          if (said) steps.set(said, step);
          const repeated = /^ {6}- \*([\w-]+)$/m.exec(step)?.[1];
          const own = repeated ? steps.get(repeated) : step;
          return own.replace(/^ {8}with: \*([\w-]+)\n/m, (_, name) => `        with:\n${inputs.get(name)}`).replace(/with: &[\w-]+$/m, 'with:');
        }),
    }))
    .filter((job) => job.steps.some((s) => s.includes('actions/checkout@')));
}
const inputsOf = (step) => /^ {8}with:\n((?: {10}.*\n)+)/m.exec(step)?.[1] ?? '';

describe('a stalled download of the code is given up on and tried again', () => {
  it('finds the workflows and their jobs', () => {
    expect(withCode.map(({ file }) => file)).toEqual(expect.arrayContaining(['ci.yml', 'autoland.yml']));
    const jobs = jobsWithCode(withCode.find(({ file }) => file === 'ci.yml').text);
    expect(jobs.map((j) => j.name)).toEqual(expect.arrayContaining(['plan', 'build', 'check', 'unit', 'e2e', 'perf', 'release']));
    expect(inputsOf(jobs.find((j) => j.name === 'e2e').steps.find((s) => s.includes('actions/checkout@')))).toContain('!/packages/client/public/');
  });
  for (const { file, text } of withCode) {
    it(`${file}: by git itself, where nothing comes for two minutes`, () => {
      expect(variables(text)).toMatch(/^ {2}GIT_HTTP_LOW_SPEED_LIMIT: 1000$/m);
      expect(variables(text)).toMatch(/^ {2}GIT_HTTP_LOW_SPEED_TIME: 120$/m);
    });
    // (Files that trickle in, or that git fetches while it writes them out, are nothing the checkout step tries again.)
    it.each(jobsWithCode(text).map((j) => [j.name, j]))(`${file}: %s has the code in two steps, the first with a time limit, the second only if it failed`, (_, { limit, steps }) => {
      const at = steps.findIndex((s) => s.includes('actions/checkout@'));
      const [first, second] = [steps[at], steps[at + 1]];
      const minutes = Number(/^ {8}timeout-minutes: (\d+)$/m.exec(first)?.[1]);
      expect(minutes).toBeLessThanOrEqual(4);
      expect(first).toMatch(/^ {8}id: code$/m);
      expect(first).toMatch(/^ {8}continue-on-error: true$/m);
      expect(second).toMatch(/uses: actions\/checkout@/);
      expect(second).toMatch(/^ {8}if: steps\.code\.outcome != 'success'$/m);
      expect(second).not.toMatch(/continue-on-error|timeout-minutes/);
      expect(inputsOf(second)).toBe(inputsOf(first));
      expect(steps.filter((s) => s.includes('actions/checkout@'))).toHaveLength(2);
      // The job has time for a first try given up on, a second as long and some work.
      expect(limit).toBeGreaterThan(2 * minutes);
    });
  }
});
