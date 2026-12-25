import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const DIR = new URL('../../../.github/workflows/', import.meta.url);
/** A workflow's variables for all its jobs: the `env:` block before `jobs:`. */
const variables = (text) => /^env:\n((?: {2}.*\n)+)/m.exec(text.slice(0, text.search(/^jobs:$/m)))?.[1] ?? '';
const workflows = readdirSync(DIR).filter((f) => /\.ya?ml$/.test(f)).map((file) => ({ file, text: readFileSync(new URL(file, DIR), 'utf8') }));

describe('a stalled download of the code is given up on, so that the checkout step tries again', () => {
  it('finds the workflows', () => {
    expect(workflows.filter(({ text }) => text.includes('actions/checkout@')).map(({ file }) => file)).toContain('ci.yml');
  });
  for (const { file, text } of workflows.filter(({ text }) => text.includes('actions/checkout@'))) {
    it(file, () => {
      expect(variables(text)).toMatch(/^ {2}GIT_HTTP_LOW_SPEED_LIMIT: 1000$/m);
      expect(variables(text)).toMatch(/^ {2}GIT_HTTP_LOW_SPEED_TIME: 120$/m);
    });
  }
});
