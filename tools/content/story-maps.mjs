// The Story campaign's maps (content/campaign.json: the sectors' and the convergences'). Each has a larger picture beside
// its card's: Story's page shows it behind the mission (packages/client/public/maps/story/<id>.webp; capture-map-shots.mjs
// takes it, pnpm content:check wants it, docs/CONTENT_PIPELINE.md, "Story's picture").
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

export const STORY_PICTURE = { width: 1280, height: 720, maxBytes: 160 * 1024 };
/** How light a picture is on average for Story's page (0 to 255), and how far its middle is lifted at most. */
const LIGHT = 95;
const MOST = 1.7;

/**
 * A picture as a longer exposure takes it: Story's page lies dark over it, so a jungle as it looks in a match would be all but black there. A curve
 * through black and white lifts what is between them, by the brightest of a point's three colours, so that they keep their strength. One light enough
 * stays as it is. Raw pixels in and out (sharp's `raw`, `info`).
 */
export function exposed(data, info) {
  const n = info.channels;
  let sum = 0;
  for (let i = 0; i < data.length; i += n) sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
  const mean = Math.min(254, Math.max(1, sum / (data.length / n)));
  const power = Math.max(1 / MOST, Math.min(1, Math.log(LIGHT / 255) / Math.log(mean / 255)));
  const out = Buffer.from(data);
  if (power === 1) return out;
  for (let i = 0; i < data.length; i += n) {
    const top = Math.max(data[i], data[i + 1], data[i + 2]);
    const times = top ? (255 * (top / 255) ** power) / top : 1;
    for (let c = 0; c < 3; c++) out[i + c] = Math.min(255, Math.round(data[i + c] * times));
  }
  return out;
}

/** The ids of the maps in a campaign, each once. */
export const mapsOf = (campaign) => [...new Set([...campaign.sectors.flatMap((s) => s.maps.map((m) => m.map)), ...campaign.convergences.flatMap((c) => c.maps)])];

export const storyMapIds = (root) => mapsOf(JSON.parse(readFileSync(join(root, 'content/campaign.json'), 'utf8')));

/** What is wrong with Story's pictures: one for each map of the campaign, of the size, within its weight, and nothing else in the folder. */
export async function storyPictureProblems(root) {
  const dir = join(root, 'packages/client/public/maps/story');
  const names = storyMapIds(root).map((id) => `${id}.webp`);
  const problems = [];
  let bytes = 0;
  for (const name of names) {
    if (!existsSync(join(dir, name))) {
      problems.push(`maps/story/${name}: missing (run tools/content/capture-map-shots.mjs)`);
      continue;
    }
    const file = readFileSync(join(dir, name));
    const { format, width, height } = await sharp(file).metadata();
    bytes += file.length;
    if (format !== 'webp' || width !== STORY_PICTURE.width || height !== STORY_PICTURE.height) problems.push(`maps/story/${name}: must be a ${STORY_PICTURE.width}×${STORY_PICTURE.height} WebP`);
    if (file.length > STORY_PICTURE.maxBytes) problems.push(`maps/story/${name}: ${file.length} bytes exceeds budget ${STORY_PICTURE.maxBytes}`);
  }
  for (const f of existsSync(dir) ? readdirSync(dir) : []) if (!names.includes(f)) problems.push(`maps/story/${f}: not a map of the Story campaign`);
  return { problems, count: names.length, bytes };
}
