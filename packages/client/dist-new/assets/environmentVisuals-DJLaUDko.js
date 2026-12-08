import { Q as Quaternion, V as Vector3, M as Matrix } from "./babylon-ovio-Tqh.js";
import { S as SMALL_ENV_CATEGORIES, e as envShadowSets, a as envShadowSector, b as bySquare, p as partMesh, l as loadEnvModel } from "./shadowGenerator-xb8c1zWS.js";
import { E as ENV_TIERS, a as EnvMaterials, b as ENV_LOOK_KIND } from "./envMaterials-DMaqgif1.js";
import { g as getEnvSpecies, e as envModelFile, c as envTilts } from "./kitProps-Dq_L4wNd.js";
import { bh as terrainHeightAt } from "./index-BeUfPjlg.js";
import { w as groundNormal } from "./settle-B_hyxwet.js";
import "./rapier-BmnBVapV.js";
import "./thinInstanceMesh.pure-Cp7mEkCK.js";
import "./babylonFileParser.function-CbkFZ5Hm.js";
import "./materialPluginBase-fvN_d4CM.js";
import "./vendor-BdnktCrm.js";
const MAX_SHARED_LOOKS = 4;
function same(a, b) {
  if (!a || !b) return !a && !b;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
function sameShape(a, b) {
  if (a.crossed || b.crossed || a.parts.length !== b.parts.length) return false;
  return a.parts.every((p, i) => {
    const q = b.parts[i];
    return !p.texture && !q.texture && p.material === q.material && p.sideOrientation === q.sideOrientation && !!p.data.colors && !!q.data.colors && same(p.data.positions, q.data.positions) && same(p.data.indices, q.data.indices) && same(p.data.normals, q.data.normals) && same(p.data.uvs, q.data.uvs) && same(p.wind, q.wind);
  });
}
function lookSets(files, levelOf, max = MAX_SHARED_LOOKS) {
  const sets = [];
  for (const f of files) {
    const level = levelOf(f);
    if (!level) continue;
    const set = sets.find((s) => s.files.length < max && sameShape(s.base, level));
    if (set) set.files.push(f);
    else sets.push({ base: level, files: [f] });
  }
  return sets.map((s) => s.files);
}
function speciesOfFile(file) {
  const name = file.replace(/^.*\//, "").replace(/\.glb$/, "");
  return name.slice(0, name.lastIndexOf("."));
}
const SECTOR = 64;
const GROWTH = 2;
const MAX_GROWTH = 8;
function sectorSize(sector, level) {
  return sector * Math.min(MAX_GROWTH, GROWTH ** Math.max(0, level));
}
const HYSTERESIS = 0.1;
class EnvironmentVisuals {
  constructor(scene, quality, options = {}) {
    this.scene = scene;
    this.tier = ENV_TIERS[quality] ?? ENV_TIERS.medium;
    this.materials = new EnvMaterials(scene, this.tier);
    this.sector = options.sector ?? SECTOR;
    this.shadowSets = options.shadowSets ?? false;
  }
  scene;
  materials;
  models = /* @__PURE__ */ new Map();
  loaded = /* @__PURE__ */ new Map();
  templates = /* @__PURE__ */ new Map();
  /** Shared looks' templates by `<set key>` (one level's parts, the other looks' colours on them). */
  lookTemplates = /* @__PURE__ */ new Map();
  groups = [];
  /** Batches by `<file>|<level>|<square>`, made on first use. */
  batches = /* @__PURE__ */ new Map();
  build = 0;
  lastX = Infinity;
  lastZ = Infinity;
  lastY = Infinity;
  forced = null;
  tier;
  visible = true;
  sector;
  shadowSets;
  /** The static shadow-only batches (with `shadowSets`): made once the placements' models are in. */
  shadowMeshes = [];
  /** Show or hide every copy (the bench's border-off comparison). */
  setVisible(on) {
    this.visible = on;
    for (const b of this.batches.values()) for (const m of b.meshes) m.isVisible = on;
    for (const m of this.shadowMeshes) m.isVisible = on;
  }
  /** Whether a placement is drawn here (an env species), not as a prop node. */
  static draws(e) {
    return !!getEnvSpecies(e.model);
  }
  /** (Re)build for these placements. Resolves when every model is in and drawn. */
  async setPlacements(entities, terrain) {
    const build = ++this.build;
    this.clearBatches();
    const byFile = /* @__PURE__ */ new Map();
    for (const e of entities) {
      const species = getEnvSpecies(e.model);
      if (!species) continue;
      const file = envModelFile(e.model, e.variant);
      const matrix = placementMatrix(e, species, terrain);
      let g = byFile.get(file);
      if (!g) byFile.set(file, g = { file, copies: [], shared: [] });
      g.copies.push({ matrix, x: e.position[0], y: e.position[1], z: e.position[2], level: -1, group: g });
    }
    await Promise.all([...byFile.keys()].map((f) => this.model(f)));
    if (build !== this.build) return;
    this.groups = [...byFile.values()].filter((g) => this.loaded.has(g.file));
    this.shareLooks();
    this.lastX = this.lastY = this.lastZ = Infinity;
    if (this.shadowSets) this.buildShadowSets();
  }
  /**
   * The static shadow-only batches (game/shadowCasters.ts): per species variant, shadow set (level and cascades) and
   * square, one mesh per part holding every copy in the square. Drawn by no camera (layer mask 0); they never change, so
   * the static shadow cache keeps them from the start (`staticCaster`).
   */
  buildShadowSets() {
    const done = /* @__PURE__ */ new Set();
    for (const g of this.groups) {
      const m = this.loaded.get(g.file);
      const species = g.file.slice(4, -4);
      const small = SMALL_ENV_CATEGORIES.has(getEnvSpecies(`env.${speciesOfFile(g.file)}`)?.category ?? "");
      for (const set of envShadowSets(m.levels, small)) {
        const shared = g.shared[set.level];
        if (shared) {
          if (shared.set.files[0] !== g.file || done.has(`${shared.set.key}|${set.mask}`)) continue;
          done.add(`${shared.set.key}|${set.mask}`);
        }
        const all = shared ? shared.set.groups.flatMap((o) => o.copies) : g.copies;
        const size = envShadowSector(set.mask);
        for (const [sq, copies] of bySquare(all, size)) {
          const buffer = new Float32Array(copies.length * 16);
          copies.forEach((c, i) => buffer.set(c.matrix, 16 * i));
          (this.templates.get(g.file)?.[set.level] ?? []).forEach((tpl, pi) => {
            const mesh = tpl.clone(`envshadow_${species}_l${set.level}_p${pi}_${sq}`, null, true);
            mesh.makeGeometryUnique();
            mesh.thinInstanceSetBuffer("matrix", buffer, 16, true);
            mesh.freezeWorldMatrix();
            mesh.doNotSyncBoundingInfo = true;
            mesh.thinInstanceRefreshBoundingInfo(false);
            mesh.isPickable = false;
            mesh.layerMask = 0;
            mesh.isVisible = this.visible;
            mesh.setEnabled(true);
            mesh.metadata = { envShadow: true, shadowLayers: set.mask, staticCaster: true };
            this.shadowMeshes.push(mesh);
          });
        }
      }
    }
  }
  /**
   * Sort the placed looks of each species into sets sharing a batch, level by level (envLooks.ts), and make each
   * set's templates: the base look's parts with the others' colours on them. A look alone keeps its own batches.
   */
  shareLooks() {
    const bySpecies = /* @__PURE__ */ new Map();
    for (const g of this.groups) {
      const k = speciesOfFile(g.file);
      const list = bySpecies.get(k);
      if (list) list.push(g);
      else bySpecies.set(k, [g]);
    }
    for (const groups of bySpecies.values()) {
      for (const g of groups) g.shared = [];
      if (groups.length < 2) continue;
      const levels = Math.max(...groups.map((g) => this.loaded.get(g.file).levels.length));
      for (let level = 0; level < levels; level++) {
        const sets = lookSets(
          groups.map((g) => g.file),
          (f) => this.loaded.get(f).levels[level]
        );
        for (const files of sets) {
          if (files.length < 2) continue;
          const key = `looks:${files.join("+")}:${level}`;
          const set = { key, files, groups: files.map((f) => groups.find((g) => g.file === f)) };
          set.groups.forEach((g, look) => g.shared[level] = { set, look });
          if (!this.lookTemplates.has(key)) {
            const base = this.loaded.get(files[0]).levels[level];
            this.lookTemplates.set(
              key,
              base.parts.map(
                (part, pi) => partMesh(this.scene, `env_tpl_${key}_${pi}`, part, this.materials, files.slice(1).map((f) => this.loaded.get(f).levels[level].parts[pi]))
              )
            );
          }
        }
      }
    }
  }
  model(file) {
    let p = this.models.get(file);
    if (!p) {
      p = loadEnvModel(this.scene, file).then(
        (m) => {
          this.loaded.set(file, m);
          this.templates.set(
            file,
            m.levels.map((l, li) => l.parts.map((part, pi) => partMesh(this.scene, `env_tpl_${file}_${li}_${pi}`, part, this.materials)))
          );
          return m;
        },
        (e) => {
          console.warn(`environment: ${file} failed to load`, e);
          return null;
        }
      );
      this.models.set(file, p);
    }
    return p;
  }
  /** Every level from `level` on (envlab: see one level everywhere); null for distance as usual. */
  forceLevel(level) {
    this.forced = level;
    this.lastX = Infinity;
  }
  setTier(quality) {
    this.tier = ENV_TIERS[quality] ?? this.tier;
    this.materials.setWind(this.tier.wind);
    this.lastX = Infinity;
  }
  get currentTier() {
    return this.tier;
  }
  /** Pick each copy's level from the camera. Cheap when the camera hasn't moved a metre. */
  update(camera) {
    if ((camera.x - this.lastX) ** 2 + (camera.y - this.lastY) ** 2 + (camera.z - this.lastZ) ** 2 < 1) return;
    this.lastX = camera.x;
    this.lastY = camera.y;
    this.lastZ = camera.z;
    const scale = this.tier.lodScale;
    for (const g of this.groups) {
      const m = this.loaded.get(g.file);
      const n = m.levels.length;
      for (const c of g.copies) {
        let level;
        if (this.forced !== null) level = Math.min(n - 1, this.forced);
        else {
          const d = Math.hypot(c.x - camera.x, c.y - camera.y, c.z - camera.z) / scale;
          level = 0;
          for (let i = 1; i < n; i++) if (d >= m.levels[i].distance) level = i;
          if (c.level >= 0 && level !== c.level) {
            const edge = m.levels[Math.max(level, c.level)].distance;
            if (Math.abs(d - edge) < edge * HYSTERESIS) level = c.level;
          }
        }
        if (level === c.level) continue;
        if (c.level >= 0) this.dirty(this.batch(g, c.level, c));
        this.dirty(this.batch(g, level, c));
        c.level = level;
      }
    }
    for (const b of this.changed.splice(0)) {
      b.dirty = false;
      let count = 0;
      for (const c of b.copies) {
        if (c.level !== b.level) continue;
        if (b.looks) b.looks[count] = c.group.shared[b.level]?.look ?? 0;
        b.buffer.set(c.matrix, 16 * count++);
      }
      for (const mesh of b.meshes) {
        mesh.setEnabled(count > 0);
        if (!count) continue;
        mesh.thinInstanceCount = count;
        mesh.thinInstanceBufferUpdated("matrix");
        if (b.looks) mesh.thinInstanceBufferUpdated(ENV_LOOK_KIND);
        mesh.thinInstanceRefreshBoundingInfo(false);
      }
    }
  }
  /** Batches a copy joined or left this update. */
  changed = [];
  dirty(b) {
    if (b.dirty) return;
    b.dirty = true;
    this.changed.push(b);
  }
  /**
   * The batch drawing copy `c` of group `g` at `level` (made on first use: one clone of each part's template): the
   * group's own, or its shared looks' (every look of the set in the square).
   */
  batch(g, level, c) {
    const size = sectorSize(this.sector, level);
    const sx = Math.floor(c.x / size);
    const sz = Math.floor(c.z / size);
    const sector = `${sx}:${sz}`;
    const set = g.shared[level]?.set ?? null;
    const key = `${set ? set.key : g.file}|${level}|${sector}`;
    let b = this.batches.get(key);
    if (b) return b;
    const copies = (set ? set.groups.flatMap((o) => o.copies) : g.copies).filter((o) => Math.floor(o.x / size) === sx && Math.floor(o.z / size) === sz);
    const buffer = new Float32Array(copies.length * 16);
    const looks = set ? new Float32Array(copies.length) : null;
    const species = g.file.slice(4, -4);
    const far = level >= Math.max(2, (this.loaded.get(g.file)?.levels.length ?? 0) - 1);
    const templates = set ? this.lookTemplates.get(set.key) : this.templates.get(g.file)?.[level];
    const meshes = (templates ?? []).map((tpl, pi) => {
      const mesh = tpl.clone(`env_${species}${set ? set.files.slice(1).map((f) => `+${f.slice(f.lastIndexOf(".", f.length - 5) + 1, -4)}`).join("") : ""}_l${level}_p${pi}_${sector}`, null, true);
      mesh.makeGeometryUnique();
      mesh.thinInstanceSetBuffer("matrix", buffer, 16, false);
      if (looks) mesh.thinInstanceSetBuffer(ENV_LOOK_KIND, looks, 1, false);
      mesh.freezeWorldMatrix();
      mesh.doNotSyncBoundingInfo = true;
      mesh.isPickable = false;
      mesh.isVisible = this.visible;
      mesh.metadata = far || this.shadowSets ? { castsNoShadow: true } : null;
      return mesh;
    });
    b = { level, copies, meshes, buffer, looks, set, dirty: false };
    this.batches.set(key, b);
    return b;
  }
  /** Counts for diagnostics (F3, client-perf.mjs groups meshes named env_*). */
  stats() {
    const perLevel = [];
    const lastLevel = [];
    let batches = 0;
    let drawn = 0;
    let copies = 0;
    let triangles = 0;
    for (const g of this.groups) {
      const m = this.loaded.get(g.file);
      copies += g.copies.length;
      const last = m.levels.length - 1;
      lastLevel[last] = (lastLevel[last] ?? 0) + g.copies.length;
      for (const c of g.copies) {
        if (c.level < 0) continue;
        perLevel[c.level] = (perLevel[c.level] ?? 0) + 1;
        triangles += m.triangles[c.level] ?? 0;
      }
    }
    for (const b of this.batches.values()) {
      batches += b.meshes.length;
      drawn += b.meshes.filter((x) => x.isEnabled() && x.isVisible).length;
    }
    return { batches, drawnBatches: drawn, copies, perLevel: [...perLevel].map((v) => v ?? 0), lastLevel: [...lastLevel].map((v) => v ?? 0), triangles, shadowBatches: this.shadowMeshes.length };
  }
  clearBatches() {
    for (const b of this.batches.values()) for (const m of b.meshes) m.dispose();
    this.batches.clear();
    for (const m of this.shadowMeshes) m.dispose();
    this.shadowMeshes = [];
    this.changed.length = 0;
    this.groups = [];
  }
  dispose() {
    this.build++;
    this.clearBatches();
    for (const list of this.templates.values()) for (const l of list) for (const m of l) m.dispose();
    this.templates.clear();
    for (const list of this.lookTemplates.values()) for (const m of list) m.dispose();
    this.lookTemplates.clear();
    this.materials.dispose();
  }
}
const UP = new Vector3(0, 1, 0);
function placementMatrix(e, species, terrain) {
  const yaw = Quaternion.RotationAxis(UP, e.yaw);
  let rot = yaw;
  if (terrain && envTilts(e.model)) {
    const ground = terrainHeightAt(terrain, e.position[0], e.position[2]);
    if (ground !== null && Math.abs(e.position[1] - ground) < 0.6) {
      const n = groundNormal(terrain, e.position[0], e.position[2], Math.max(0.4, species.variants[0].size[0] * e.scale * 0.5));
      if (n && n.y < 0.9995) {
        const lean = new Quaternion();
        Quaternion.FromUnitVectorsToRef(UP, new Vector3(n.x, n.y, n.z), lean);
        rot = lean.multiply(yaw);
      }
    }
  }
  const m = Matrix.Compose(new Vector3(e.scale, e.scale, e.scale), rot, new Vector3(e.position[0], e.position[1], e.position[2]));
  return Float32Array.from(m.asArray());
}
export {
  EnvironmentVisuals,
  placementMatrix,
  sectorSize
};
