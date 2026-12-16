import { describe, expect, it } from 'vitest';
import { ASSET_VERSION } from '../src/assetUrl.ts';
import { pictureSource, shippedCardPicture, shippedPicture } from '../src/frontend/mapThumbs.ts';

// LD04: a map's card and banner carry the build's version like models do, so after an update a browser or the CDN
// doesn't keep showing the previous build's copy, and a tab on the previous build gets its own (site.ts).
describe('shipped map pictures', () => {
  it("carry the build's version", () => {
    expect(shippedCardPicture('arena')).toBe(`/maps/cards/arena.webp?v=${ASSET_VERSION}`);
    expect(shippedPicture('arena')).toBe(`/maps/shots/arena.jpg?v=${ASSET_VERSION}`);
    expect(pictureSource({ metadata: { id: 'arena' } } as never, true, true)).toBe(shippedCardPicture('arena'));
  });
  it("leave a map's own picture as it is", () => {
    expect(pictureSource({ metadata: { id: 'x', thumbnail: 'data:image/webp;base64,AAAA' } } as never, true)).toBe('data:image/webp;base64,AAAA');
  });
});
