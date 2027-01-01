import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { STORY_PICTURE, exposed, mapsOf, storyMapIds, storyPictureProblems } from '../story-maps.mjs';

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

it('a dark picture is taken lighter, black and white and the colours as they were; one light enough stays as it is', () => {
  const [black, white, green, dim] = [[0, 0, 0], [255, 255, 255], [30, 60, 15], [8, 8, 8]];
  const shot = (...points) => Buffer.from(points.flat());
  const dark = exposed(shot(black, white, green, dim, dim, dim, dim, dim), { channels: 3 });
  const at = (i) => [...dark.subarray(i * 3, i * 3 + 3)];
  expect([at(0), at(1)]).toEqual([black, white]);
  const [r, g, b] = at(2);
  expect(g).toBeGreaterThan(90);
  expect(r / g).toBeCloseTo(0.5, 1);
  expect(b / g).toBeCloseTo(0.25, 1);
  const light = shot(white, [120, 130, 110], [90, 100, 80]);
  expect(exposed(light, { channels: 3 }).equals(light)).toBe(true);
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
