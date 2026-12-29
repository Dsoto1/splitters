/**
 * Which pictures a rebuild of the palette's sheets draws, and which it takes over from the sheets there are
 * (tools/content/build-palette-atlas.mjs). A sheet is WebP, which loses a little each time it is packed: a sheet that gets
 * a new picture is therefore drawn whole, or its old pictures would be packed again with every change and drift in colour.
 * Pictures are taken over only for a sheet that can be put together without drawing anything (after a merge, say).
 *
 * `groups`: [name, items][], `old(item)`: its picture in the sheets there are, if unchanged. Sheets to leave alone aren't given.
 */
export function sheetPictures(groups, old) {
  const take = new Map();
  const draw = [];
  for (const [, items] of groups) {
    const had = items.map(old);
    if (had.every(Boolean)) items.forEach((it, i) => take.set(it.key, had[i]));
    else draw.push(...items);
  }
  return { take, draw };
}
