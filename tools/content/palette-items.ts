// Lists every MapMaker palette piece that has a model picture (tiles, props, vehicles and turrets, set
// pieces) with its atlas (paletteCatalog.ts atlasGroup: one per Style Pack's tiles, one per content
// pack's props, one for vehicles, one for set pieces) and a hash of what its picture is drawn from (the
// tile's definition, the model file's bytes, or a set piece's definition with the role pack it is
// pictured in, its tiles' definitions and its props' models). Printed as JSON for
// tools/content/build-palette-atlas.mjs and content:check.
//   node --experimental-transform-types --no-warnings tools/content/palette-items.ts
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MOUNT_DEFS, builtInSetPieces, coreCatalog, getKitFamily, getProp, picturedFromBehind } from '../../packages/shared/src/index.ts';
import { atlasGroup, pictureKeys } from '../../packages/client/src/editor/paletteCatalog.ts';
import { loadPropManifest } from './props-manifest.mjs';

const PUBLIC = join(resolve(dirname(fileURLToPath(import.meta.url)), '../..'), 'packages/client/public');
const MODELS = join(PUBLIC, 'models');
const sha = (data: string | Buffer) => createHash('sha256').update(data).digest('hex').slice(0, 16);
// Same rule as the client's model loader: kit folders sit in public/, the rest under public/models/.
const modelBytes = (file: string) => readFileSync(/^(props|kit|creatures|city|packs|env)\//.test(file) ? join(PUBLIC, file) : join(MODELS, file));
/** Prop id (`prop.<id>`) → its content pack (content/props/<pack>.json): the prop's atlas. */
const packOf = new Map(loadPropManifest().props.map((p: { id: string; pack: string }) => [`prop.${p.id}`, p.pack]));
const library = builtInSetPieces();
/** A set piece's picture is drawn in its first role pack (paletteBuilder.ts setPieceThumbDoc): that, its tiles and its props' models. */
function setPieceHash(id: string): string {
  const def = library.pieces.get(id)!;
  const full = def.packs[0] ? library.packs.get(def.packs[0]) : undefined;
  // A style's trim (MapMaker 3b) is drawn only on buildings made of parts, never on a palette picture.
  const building = full?.building ? (({ trim: _trim, ...rest }) => rest)(full.building) : undefined;
  const pack = full?.building?.trim ? (({ building: _b, ...rest }) => (Object.keys(building!).length ? { ...rest, building } : rest))(full) : full;
  const tiles = [...new Set(def.parts.flatMap((p) => (p.kind === 'tile' ? [p.tile] : [])))].sort().map((t) => coreCatalog.get(t));
  const models = [...new Set(def.parts.flatMap((p) => (p.kind === 'prop' ? [p.model] : [])))].sort().map((m) => sha(modelBytes(getProp(m)!.file)));
  return sha(JSON.stringify({ def, pack, tiles, models, ...(picturedFromBehind.has(id) ? { pictured: 'back' } : {}) }));
}
const items = pictureKeys().map(({ key, tile, file, setPiece }) => {
  // A part of a larger build (a kit family with `within`) is framed by its own outline (modelThumbs.ts `mesh` fit):
  // the framing is part of what its picture is drawn from.
  const within = key.startsWith('prop:') && getKitFamily(key.slice(5))?.within;
  // A vehicle drawn with its tire model on every hub (modelThumbs.ts getMount): the tire, the hubs and the body's ride
  // height and drawn size are part of its picture too.
  const mount = key.startsWith('mount:') ? MOUNT_DEFS[key.slice(6) as keyof typeof MOUNT_DEFS] : undefined;
  const tires = mount?.wheels ? Buffer.concat([modelBytes(mount.wheels.model), Buffer.from(JSON.stringify({ wheels: mount.wheels, ride: mount.rideHeight ?? 0, scale: mount.scale ?? 1 }))]) : null;
  // Which side a model is pictured from (modelThumbs.ts VIEWS): its front, or the other side where the prop says so.
  const side = key.startsWith('prop:') ? getProp(key.slice(5))?.pictured : undefined;
  const model = (...more: Buffer[]) => sha(Buffer.concat([modelBytes(file!), Buffer.from(`view:${side ?? 'front'}`), ...more]));
  const hash = tile ? sha(JSON.stringify(coreCatalog.get(tile))) : setPiece ? setPieceHash(setPiece) : within ? model(Buffer.from('fit:mesh:1')) : tires ? model(tires) : model();
  return { key, group: atlasGroup(key, key.startsWith('prop:') ? packOf.get(key.slice(5)) : undefined), hash };
});
process.stdout.write(JSON.stringify(items));
