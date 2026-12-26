import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { STORY_PICTURE, mapsOf, storyMapIds, storyPictureProblems } from '../story-maps.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const campaign = { sectors: [{ maps: [{ map: 'one' }, { map: 'two' }] }], convergences: [{ maps: ['two', 'three'] }] };
const picture = (width, height, format = 'webp') => sharp({ create: { width, height, channels: 3, background: '#234' } })[format]().toBuffer();
let root;
const put = (name, data) => writeFileSync(join(root, 'packages/client/public/maps/story', name), data);

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'story-maps-'));
  for (const d of ['content', 'packages/client/public/maps/story']) mkdirSync(join(root, d), { recursive: true });
  writeFileSync(join(root, 'content/campaign.json'), JSON.stringify(campaign));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

it('the maps of a campaign: the sectors’ and the convergences’, each once; ours are maps we have', () => {
  expect(mapsOf(campaign)).toEqual(['one', 'two', 'three']);
  for (const id of storyMapIds(ROOT)) expect(() => readFileSync(join(ROOT, 'maps', `${id}.json`))).not.toThrow();
});

it('the content check wants one picture for each, of the size and within its weight, and nothing else beside them', async () => {
  const good = await picture(STORY_PICTURE.width, STORY_PICTURE.height);
  for (const id of ['one', 'two', 'three']) put(`${id}.webp`, good);
  expect(await storyPictureProblems(root)).toEqual({ problems: [], count: 3, bytes: good.length * 3 });
  rmSync(join(root, 'packages/client/public/maps/story/one.webp'));
  put('two.webp', await picture(640, 360));
  put('three.webp', await picture(STORY_PICTURE.width, STORY_PICTURE.height, 'jpeg'));
  put('four.webp', good);
  const { problems } = await storyPictureProblems(root);
  expect(problems.map((p) => p.replace(/ \(run.*/, ''))).toEqual(['maps/story/one.webp: missing', 'maps/story/two.webp: must be a 1280×720 WebP', 'maps/story/three.webp: must be a 1280×720 WebP', 'maps/story/four.webp: not a map of the Story campaign']);
  // Too heavy: noise, which no format makes small.
  const noise = Buffer.from(Array.from({ length: STORY_PICTURE.width * STORY_PICTURE.height * 3 }, (_, i) => (i * 7919 + ((i * i) % 251) * 13) % 256));
  put('three.webp', await sharp(noise, { raw: { width: STORY_PICTURE.width, height: STORY_PICTURE.height, channels: 3 } }).webp({ quality: 95 }).toBuffer());
  expect((await storyPictureProblems(root)).problems.some((p) => /^maps\/story\/three\.webp: \d+ bytes exceeds budget/.test(p))).toBe(true);
});
