import { S as Scene, C as Color4, H as HemisphericLight, V as Vector3, D as DirectionalLight, a as CreateGround, d as CreateBox, f as CreateDisc, R as RenderingGroup, b as StandardMaterial, c as Color3, T as TransformNode, g as Mesh, F as FreeCamera } from "./babylon-ovio-Tqh.js";
import "./groundBuilder-Dx20EJnR.js";
import { R as Ray } from "./weatherVisuals-DHVZVGtg.js";
import { W as WEAPON_OPTICS } from "./optics.generated-CP5pKkmC.js";
import { c as createViewCamera, p as poseCamera, S as SIGHT_FITS, D as DEFAULT_FOV, A as ADS_FOV, a as SIGHT_EXCLUDED, b as SIGHT_TOLERANCE_DEG, f as fitFirstPersonArms, d as aimPlacement, e as blendPlacement, s as sightPicture, g as sightError, o as offAxis, h as placed } from "./view-MZGwBZWE.js";
import { P as PLAYER, a as CharacterLibrary, M as ModelLibrary, f as armsLookFor, D as DEFAULT_LOOK, b as CharacterAnimator } from "./index-BeUfPjlg.js";
import { o as opticOf, a as opticNone, h as hasGlass, e as eyepieceOf, b as opticFrame, g as glassHalf, c as glassCentre } from "./optics-CyD4RkKU.js";
import { CLIP_NAME, attachOptic, markAudit } from "./opticHousing-BYjcGp6r.js";
import { d as drawHoldover, h as holdoverFor } from "./holdover-B4BbXVTT.js";
import { C as CORE_WEAPONS, g as getWeapon } from "./weaponTable-4Tb3UNEu.js";
import "./shadowGenerator-xb8c1zWS.js";
import "./rapier-BmnBVapV.js";
import "./settle-B_hyxwet.js";
import "./kitProps-Dq_L4wNd.js";
import "./vendor-BdnktCrm.js";
import "./thinInstanceMesh.pure-Cp7mEkCK.js";
import "./envMaterials-DMaqgif1.js";
import "./materialPluginBase-fvN_d4CM.js";
import "./babylonFileParser.function-CbkFZ5Hm.js";
import "./linesBuilder-DUv4olfZ.js";
import "./shaderMaterial.pure-Zwg4b1cD.js";
import "./cylinderBuilder-BaS2IXRK.js";
import "./capsuleBuilder-B2Pnx_LJ.js";
import "./sphereBuilder.pure-BOU5xGRI.js";
import "./torusBuilder-BYhb6Qri.js";
import "./items-DoGm0VSS.js";
import "./weaponScale-CgVsQ0oJ.js";
import "./shaderMaterial-CD3gKqrR.js";
import "./gunplay-CPIZUfN3.js";
import "./mapMeshes-DJkCpyow.js";
import "./dynamicTexture.pure-ZsgNwIKl.js";
import "./scenarioDefs-BL5O8eiv.js";
import "./combatRules-HCrTSLE7.js";
import "./mounts-BRIVlMZQ.js";
import "./mounts.generated-DD_y9mWa.js";
import "./geometryBufferRenderer.pure-BfF6h-hm.js";
import "./multiRenderTarget.pure-DN5Ok81z.js";
import "./zipline-hU4lIiLJ.js";
import "./bakedVertexAnimation-BOPBLkFc.js";
import "./morphTargetsVertex-CUn9wSC-.js";
import "./clipPlaneVertex-CYNw6lH9.js";
import "./instancesDeclaration-__PogOtk.js";
import "./pointCloudVertex-DlGqIDZV.js";
import "./bonesVertex-Dv5DmO4Z.js";
import "./instancesVertex-C5Q69_QD.js";
import "./morphTargetsVertex-CKt3DVg5.js";
import "./instancesDeclaration-Bd5yK5qR.js";
import "./weaponFinish-C2z_swTU.js";
import "./mountVisuals-HYAaXjwz.js";
import "./insignia-BOFS4EHd.js";
import "./environmentVisuals-DJLaUDko.js";
import "./shieldArm3p-lhYIT0Bo.js";
import "./attachments-Cr_EMcB1.js";
import "./attachments-CZjijV6L.js";
import "./hitboxOverlay-LR3rX-wo.js";
import "./lookHitbox-BQYxIHXg.js";
import "./blood-w07xAWqe.js";
import "./wheelCategories-3LbaWVGd.js";
import "./mapPlan-B1464bpC.js";
const ARMS_SEARCH_DEG = 8;
const ARMS_CLEAR_DEG = 3;
const statusOf = (def) => def.view.optic ? "optic" : def.view.zoomFov ? "scope" : hasGlass(opticOf(def)) ? "glass" : SIGHT_FITS[def.id] ? "fitted" : def.kind === "melee" || def.slot === 0 ? "none" : "unfitted";
const RULES = { ballistics: "standard" };
async function openSightSheet(engine) {
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.62, 0.7, 0.78, 1);
  new HemisphericLight("hemi", new Vector3(0.3, 1, 0.4), scene).intensity = 0.95;
  new DirectionalLight("sun", new Vector3(-0.4, -1, 0.6), scene).intensity = 0.8;
  const flat = (name, colour) => {
    const m = new StandardMaterial(name, scene);
    m.diffuseColor = colour;
    m.specularColor = Color3.Black();
    return m;
  };
  const ground = CreateGround("ground", { width: 200, height: 200 }, scene);
  ground.material = flat("groundMat", new Color3(0.36, 0.42, 0.33));
  const board = CreateBox("board", { width: 0.5, height: 1.8, depth: 0.05 }, scene);
  board.position.set(0, 0.9, 15);
  board.material = flat("boardMat", new Color3(0.82, 0.8, 0.74));
  const targets = [board];
  for (const [i, r] of [0.2, 0.12, 0.04].entries()) {
    const ring = CreateDisc(`ring${i}`, { radius: r, tessellation: 48 }, scene);
    ring.position.set(0, PLAYER.eyeHeight, 15 - 0.03 - i * 2e-3);
    targets.push(ring);
    ring.material = flat(`ringMat${i}`, i === 2 ? new Color3(0.85, 0.15, 0.1) : i === 1 ? new Color3(0.95, 0.95, 0.95) : new Color3(0.15, 0.15, 0.18));
  }
  const eye = createViewCamera("eye", scene);
  eye.minZ = 0.1;
  eye.position.set(0, PLAYER.eyeHeight, 0);
  poseCamera(eye, 0, 0);
  scene.activeCamera = eye;
  window.addEventListener("resize", () => engine.resize());
  scene.setRenderingOrder(1, (a, b) => {
    const ma = a.getMesh().name === "sight_mask" || a.getMesh().name === CLIP_NAME;
    const mb = b.getMesh().name === "sight_mask" || b.getMesh().name === CLIP_NAME;
    return ma === mb ? RenderingGroup.PainterSortCompare(a, b) : ma ? -1 : 1;
  });
  const characters = new CharacterLibrary(scene, { atlas: true });
  const models = new ModelLibrary(scene);
  const still = { speed: 0, moveAngle: 0, airborne: false, alive: true, pitch: 0, celebrate: false };
  const mark = document.createElement("div");
  mark.id = "sight-mark";
  mark.style.cssText = "position:fixed;left:50%;top:50%;width:0;height:0;pointer-events:none;z-index:5";
  for (const [w, h, x, y] of [[14, 1, -22, 0], [14, 1, 8, 0], [1, 14, 0, -22], [1, 14, 0, 8]]) {
    const arm = document.createElement("div");
    arm.style.cssText = `position:absolute;width:${w}px;height:${h}px;left:${x}px;top:${y}px;background:#35ff6a;box-shadow:0 0 1px #000`;
    mark.append(arm);
  }
  const label = document.createElement("div");
  label.id = "sight-label";
  label.style.cssText = "position:fixed;left:12px;top:10px;font:13px/1.4 system-ui,sans-serif;color:#fff;text-shadow:0 1px 2px #000;pointer-events:none;z-index:5;white-space:pre";
  document.body.append(mark, label);
  const rows = Object.values(CORE_WEAPONS).map((def) => {
    const status = statusOf(def);
    const fit = SIGHT_FITS[def.id];
    const o = opticOf(def);
    const fov = o ? o.mag ? 2 * Math.atan(Math.tan(DEFAULT_FOV / 2) / o.mag) : DEFAULT_FOV * (o.kind.adsFov ?? 1) : DEFAULT_FOV * ADS_FOV;
    const optic = o ? { id: o.id, name: o.kind.name, reticle: o.kind.reticle, mag: Math.round(Math.tan(DEFAULT_FOV / 2) / Math.tan(fov / 2) * 100) / 100, allowed: WEAPON_OPTICS[def.id]?.allowed ?? [] } : null;
    return { id: def.id, name: def.displayName, status, detail: status === "fitted" && fit ? fit.kind : status === "optic" ? "optic" : opticNone(def) ?? SIGHT_EXCLUDED[def.id] ?? "", corrected: status === "fitted" && !!fit?.corrected, optic };
  });
  const pages = rows.filter((r) => r.status !== "none");
  const scopeEl = document.getElementById("scope");
  const opticEl = document.getElementById("optic");
  for (const el of [scopeEl, opticEl]) {
    el.hidden = true;
    el.style.cssText += ";position:fixed;inset:0;z-index:4;animation:none";
    el.querySelector("[id$=breath]")?.remove();
    document.body.append(el);
  }
  const scopeMarks = scopeEl.querySelector(".holdover");
  const opticMarks = opticEl.querySelector(".holdover");
  let frames = 0;
  let shown = null;
  let state = { ads: 1, fitted: true, arms: true };
  let placement = null;
  let picture = 1;
  const place = () => {
    if (!shown) return;
    const def = shown.def;
    const aim = aimPlacement(def, shown.bounds, state.fitted, shown.optic);
    placement = blendPlacement(def, aim, state.ads);
    shown.viewRoot.position.set(placement.x, placement.y, placement.z);
    shown.viewRoot.rotation.set(placement.pitch, placement.yaw, 0);
    eye.fov = DEFAULT_FOV * (1 + (ADS_FOV - 1) * state.ads);
    const full = state.picture ?? (state.fitted ? sightPicture(def, aim, shown.optic) : 1);
    picture = 1 + (full - 1) * state.ads * state.ads * (3 - 2 * state.ads);
    shown.frame.scaling.set(picture, picture, 1);
    scopeEl.hidden = true;
    opticEl.hidden = true;
    shown.viewRoot.setEnabled(true);
    shown.mask?.setEnabled(false);
    shown.arms?.setEnabled(true);
    shown.node.getChildMeshes().find((m) => m.name === CLIP_NAME)?.setEnabled(state.fitted && state.ads > 0.7);
    const aimed = state.ads >= 1 && state.fitted;
    if (aimed && def.view.zoomFov) {
      eye.fov = def.view.zoomFov;
      shown.viewRoot.setEnabled(false);
      shown.arms?.setEnabled(false);
      scopeEl.hidden = false;
      scopeEl.dataset.reticle = shown.optic?.kind.reticle ?? "fine";
      drawHoldover(scopeMarks, holdoverFor(def, RULES, Math.tan(eye.fov / 2) * Math.min(1, innerWidth / Math.max(1, innerHeight))), 1);
    } else if (aimed && eyepieceOf(def, shown.optic)) {
      const eyepiece = eyepieceOf(def, shown.optic);
      const f = opticFrame(eyepiece, DEFAULT_FOV * ADS_FOV, DEFAULT_FOV, 1);
      eye.fov = f.worldFov;
      shown.frame.scaling.set(f.squash, f.squash, 1);
      shown.mask?.setEnabled(true);
      shown.arms?.setEnabled(false);
      opticEl.hidden = false;
      opticEl.style.setProperty("--r", `${(f.lens * 50).toFixed(3)}vh`);
      opticEl.style.setProperty("--o", "1");
      opticEl.dataset.reticle = shown.optic?.kind.reticle ?? eyepiece.reticle ?? "duplex";
      const marks = holdoverFor(def, RULES, Math.tan(f.worldFov / 2) * f.lens, 3.6);
      drawHoldover(opticMarks, marks, 1.4);
      opticEl.classList.toggle("holdover-on", marks.length > 0);
    }
    const row = rows.find((r) => r.id === def.id);
    const o = shown.optic;
    const carries = o ? `${o.kind.name}${o.id !== row.optic?.id ? " (not its default)" : ""} · ${(Math.tan(DEFAULT_FOV / 2) / Math.tan(eye.fov / 2)).toFixed(2)}x${picture > 1.001 ? ` · gun drawn x${picture.toFixed(2)}` : ""}` : "no optic: the aim it had";
    label.textContent = `${row.name}  (${row.id})
${carries}
${row.status}${row.status === "fitted" ? `: ${row.detail}${row.corrected ? ", corrected by hand" : ""}` : row.detail ? `: ${row.detail}` : ""}
${state.fitted ? "as fitted" : "before the fit"} · aim ${Math.round(state.ads * 100)} %   ←/→ weapon · A aim · B before/after · M mark`;
  };
  engine.runRenderLoop(() => {
    shown?.anim?.update(1 / 30, still);
    scene.render();
    frames++;
  });
  const settle = async (n) => {
    const until = frames + n;
    while (frames < until) await new Promise((r) => setTimeout(r, 10));
  };
  let queue = Promise.resolve();
  function show(weapon, opts = {}) {
    queue = queue.then(() => showNow(weapon, opts)).catch((e) => console.error(e));
    return queue;
  }
  async function showNow(weapon, opts) {
    state = { ads: opts.ads ?? 1, fitted: opts.fitted ?? true, arms: opts.arms ?? true, ...opts.optic ? { optic: opts.optic } : {}, ...opts.picture ? { picture: opts.picture } : {} };
    const carried = opticOf(getWeapon(weapon), state.optic);
    if (shown?.def.id !== weapon || shown.anim !== null !== state.arms || shown.optic?.id !== carried?.id) {
      shown?.dispose();
      shown = null;
      const def = getWeapon(weapon);
      const frame = new TransformNode("sight_frame", scene);
      frame.parent = eye;
      const viewRoot = new TransformNode("sight_view", scene);
      viewRoot.parent = frame;
      const node = await models.instantiate(def.view.model, "sight_viewmodel");
      const b = node.getHierarchyBoundingVectors(true);
      const bounds = { sightTop: b.max.y, stockZ: b.min.z };
      node.parent = viewRoot;
      for (const m of node.getChildMeshes()) m.renderingGroupId = 1;
      attachOptic(scene, node, def, true, carried, (path) => models.instantiate(path, "sight_scope"));
      let mask = null;
      const eyepiece = eyepieceOf(def, carried);
      if (eyepiece) {
        mask = CreateDisc("sight_mask", { radius: eyepiece.radius, tessellation: 48, sideOrientation: Mesh.DOUBLESIDE }, scene);
        const mat = new StandardMaterial("sight_maskMat", scene);
        mat.disableColorWrite = true;
        mat.disableLighting = true;
        mask.material = mat;
        mask.renderingGroupId = 1;
        mask.parent = viewRoot;
        mask.position.set(...eyepiece.eye);
        mask.setEnabled(false);
      }
      let anim = null;
      let armsRoot = null;
      if (state.arms) {
        armsRoot = new TransformNode("sight_arms", scene);
        armsRoot.parent = eye;
        const ch = await characters.create({ look: armsLookFor(opts.look ?? DEFAULT_LOOK), armsOnly: true }, "sight_arms_ch");
        fitFirstPersonArms(ch, armsRoot);
        anim = new CharacterAnimator(scene, ch);
        anim.gripExternal(node, def.view.hold);
      }
      shown = {
        def,
        node,
        viewRoot,
        frame,
        bounds,
        anim,
        arms: armsRoot,
        optic: carried,
        mask,
        dispose: () => {
          anim?.dispose();
          node.dispose();
          viewRoot.dispose();
          armsRoot?.dispose();
          frame.dispose();
        }
      };
    }
    place();
    await settle(state.arms ? 30 : 4);
  }
  const gunMeshes = () => shown ? shown.node.getChildMeshes(false).filter((m) => m.isEnabled() && m.getTotalVertices() > 0 && m.name !== "opticGlass" && m.name !== CLIP_NAME) : [];
  function castAt(meshes, up, right) {
    const [u, r] = [up * Math.PI / 180, right * Math.PI / 180];
    const dir = new Vector3(Math.tan(r), Math.tan(u), 1).normalize();
    const ray = new Ray(eye.position.clone(), dir, 5);
    let best = null;
    for (const m of meshes) {
      const hit = ray.intersectsMesh(m, false);
      if (hit.hit && (best === null || hit.distance < best)) best = hit.distance;
    }
    return best;
  }
  async function audit() {
    if (!shown) return null;
    const def = shown.def;
    const glass = state.fitted && hasGlass(shown.optic) ? shown.optic : null;
    const fit = state.fitted && !glass && !eyepieceOf(def, shown.optic) ? SIGHT_FITS[def.id] : void 0;
    const aim = aimPlacement(def, shown.bounds, state.fitted, shown.optic);
    scene.render();
    const meshes = gunMeshes();
    for (const m of meshes) m.computeWorldMatrix(true);
    const STEP = 5e-3;
    let drawn = null;
    let at = null;
    if (castAt(meshes, 0, 0) !== null) {
      for (let a = STEP; a <= 1 && drawn === null; a += STEP) if (castAt(meshes, a, 0) === null) drawn = a - STEP;
    } else {
      for (let a = -STEP; a >= -1 && drawn === null; a -= STEP) if (castAt(meshes, a, 0) !== null) drawn = a + STEP;
    }
    let drawnAcross = null;
    if (drawn !== null) {
      const under = drawn - 0.02;
      at = castAt(meshes, under, 0);
      if (at !== null) {
        const same = (d) => d !== null && Math.abs(d - at) < 0.03;
        let l = 0;
        let r = 0;
        while (l > -0.5 && same(castAt(meshes, under, l - STEP))) l -= STEP;
        while (r < 0.5 && same(castAt(meshes, under, r + STEP))) r += STEP;
        if (l > -0.5 && r < 0.5) drawnAcross = (l + r) / 2;
      }
    }
    let nearest = Infinity;
    const half = eye.fov / 2 * (180 / Math.PI);
    const wide = Math.atan(Math.tan(eye.fov / 2) * engine.getAspectRatio(eye)) * 180 / Math.PI;
    for (let u = -half; u <= half; u += half / 12) {
      for (let r = -wide; r <= wide; r += wide / 16) {
        const d = castAt(meshes, u, r);
        if (d !== null) nearest = Math.min(nearest, d * Math.cos(u * Math.PI / 180) * Math.cos(r * Math.PI / 180));
      }
    }
    const arms = state.arms && shown.arms?.isEnabled() ? await armsOffset(shown.arms) : null;
    const placedError = fit ? sightError(fit, aim) : null;
    const round = (v) => v === null ? null : Math.round(v * 1e3) / 1e3;
    const scoped = !scopeEl.hidden ? scopeEl : !opticEl.hidden ? opticEl : null;
    const reticle = glass ? await markOffset() : scoped ? reticleOffset(scoped) : null;
    const window2 = glass ? glassHalf(glass)[1] * picture / (glassCentre(glass)[2] + aim.z) / Math.tan(eye.fov / 2) : null;
    const drawnGlass = glass ? shown.node.getChildMeshes(false).find((m) => m.name === "opticGlass") : void 0;
    let lens = null;
    if (drawnGlass) {
      drawnGlass.computeWorldMatrix(true);
      const c = drawnGlass.getBoundingInfo().boundingSphere.centerWorld.subtract(eye.position);
      lens = offAxis([c.x, c.y, c.z]);
    } else if (eyepieceOf(def, shown.optic)) lens = offAxis(placed(eyepieceOf(def, shown.optic).eye, aim).map((v, i) => i === 2 ? v || 1e-9 : v));
    const sightsPass = !!fit && placedError <= SIGHT_TOLERANCE_DEG && drawn !== null && Math.abs(drawn) <= SIGHT_TOLERANCE_DEG && Math.abs(drawnAcross ?? 0) <= SIGHT_TOLERANCE_DEG;
    const onAim = castAt(meshes, 0, 0);
    const clipAt = glass?.window ? placed(glass.window.at, aim)[2] : Infinity;
    const opticPass = reticle !== null && reticle <= SIGHT_TOLERANCE_DEG && (lens === null || lens <= SIGHT_TOLERANCE_DEG) && (!glass || onAim === null || onAim >= clipAt - 2e-3);
    const armsPass = arms === null || arms >= ARMS_CLEAR_DEG || !!scoped;
    const pass = (fit ? sightsPass : glass || scoped ? opticPass : true) && armsPass && (scoped === scopeEl || nearest > eye.minZ || !!eyepieceOf(def, shown.optic));
    return { id: def.id, fitted: !!fit, placed: round(placedError), drawn: fit ? round(drawn) : null, drawnAcross: fit ? round(drawnAcross) : null, nearest: Math.round(nearest * 1e3) / 1e3, reticle: round(reticle), lens: round(lens), window: round(window2), arms, picture: Math.round(picture * 100) / 100, pass };
  }
  async function markOffset() {
    const [w, h] = [engine.getRenderWidth(), engine.getRenderHeight()];
    const half = Math.round(h * 0.12);
    const [x0, y0] = [Math.floor(w / 2) - half, Math.floor(h / 2) - half];
    const grab = async (off2) => {
      markAudit.off = off2;
      scene.render();
      return new Uint8Array((await engine.readPixels(x0, y0, half * 2, half * 2)).buffer.slice(0));
    };
    for (const t of targets) t.setEnabled(false);
    const on = await grab(false);
    const off = await grab(true);
    for (const t of targets) t.setEnabled(true);
    markAudit.off = false;
    scene.render();
    let [sum, sx, sy] = [0, 0, 0];
    for (let j = 0; j < half * 2; j++) {
      for (let i = 0; i < half * 2; i++) {
        const k = (j * half * 2 + i) * 4;
        if (Math.abs(on[k] - off[k]) + Math.abs(on[k + 1] - off[k + 1]) + Math.abs(on[k + 2] - off[k + 2]) < 24) continue;
        sum++;
        sx += x0 + i + 0.5 - w / 2;
        sy += y0 + j + 0.5 - h / 2;
      }
    }
    if (!sum) return null;
    return Math.atan(Math.hypot(sx / sum, sy / sum) * 2 * Math.tan(eye.fov / 2) / h) * 180 / Math.PI;
  }
  async function armsOffset(arms) {
    const [w, h] = [engine.getRenderWidth(), engine.getRenderHeight()];
    const px = Math.tan(ARMS_SEARCH_DEG * Math.PI / 180) / Math.tan(eye.fov / 2) * (h / 2);
    const half = Math.min(Math.floor(h / 2), Math.ceil(px));
    const [x0, y0] = [Math.floor(w / 2) - half, Math.floor(h / 2) - half];
    const grab = async (on2) => {
      arms.setEnabled(on2);
      scene.render();
      return new Uint8Array((await engine.readPixels(x0, y0, half * 2, half * 2)).buffer.slice(0));
    };
    const off = await grab(false);
    const on = await grab(true);
    let best = Infinity;
    for (let j = 0; j < half * 2; j++) {
      for (let i = 0; i < half * 2; i++) {
        const k = (j * half * 2 + i) * 4;
        if (Math.abs(on[k] - off[k]) + Math.abs(on[k + 1] - off[k + 1]) + Math.abs(on[k + 2] - off[k + 2]) < 24) continue;
        best = Math.min(best, Math.hypot(x0 + i + 0.5 - w / 2, y0 + j + 0.5 - h / 2));
      }
    }
    if (!Number.isFinite(best)) return null;
    const deg = Math.atan(best * 2 * Math.tan(eye.fov / 2) / h) * 180 / Math.PI;
    return deg <= ARMS_SEARCH_DEG ? Math.round(deg * 100) / 100 : null;
  }
  function reticleOffset(el) {
    const svg = el.querySelector("svg");
    const m = svg?.getScreenCTM();
    if (!svg || !m) return null;
    const p = new DOMPoint(0, 0).matrixTransform(m);
    const px = Math.hypot(p.x - innerWidth / 2, p.y - innerHeight / 2);
    return Math.atan(px * 2 * Math.tan(eye.fov / 2) / innerHeight) * 180 / Math.PI;
  }
  function sightPoints() {
    const fit = shown && SIGHT_FITS[shown.def.id];
    if (!fit || !placement) return null;
    const k = engine.getRenderHeight() / engine.getHardwareScalingLevel() / window.devicePixelRatio / 2 / Math.tan(eye.fov / 2);
    const px = (p) => {
      const c = placed(p, placement);
      return [c[0] / c[2] * k, c[1] / c[2] * k];
    };
    return { rear: px(fit.rear), front: px(fit.front) };
  }
  let inspector = null;
  async function inspect(view) {
    await queue;
    if (!view || !shown) {
      scene.activeCamera = eye;
      place();
      await settle(2);
      return;
    }
    shown.arms?.setEnabled(false);
    scopeEl.hidden = true;
    opticEl.hidden = true;
    shown.viewRoot.setEnabled(true);
    shown.mask?.setEnabled(false);
    shown.node.getChildMeshes().find((m2) => m2.name === CLIP_NAME)?.setEnabled(false);
    shown.node.computeWorldMatrix(true);
    const b = shown.node.getHierarchyBoundingVectors(true);
    const centre = b.min.add(b.max).scale(0.5);
    const size = b.max.subtract(b.min).length();
    const m = shown.node.getWorldMatrix();
    const fwd = Vector3.TransformNormal(new Vector3(0, 0, 1), m).normalize();
    const up = Vector3.TransformNormal(new Vector3(0, 1, 0), m).normalize();
    const right = Vector3.Cross(up, fwd).normalize();
    const dir = view === "rear" ? fwd.scale(-1).add(up.scale(0.18)) : view === "front" ? fwd.add(up.scale(0.18)) : view === "side" ? right : up.add(fwd.scale(-0.02));
    inspector ??= new FreeCamera("inspect", Vector3.Zero(), scene);
    inspector.minZ = 5e-3;
    inspector.fov = 0.5;
    inspector.position = centre.add(dir.normalize().scale(size * (view === "rear" || view === "front" ? 1.6 : 2.1)));
    inspector.upVector = view === "top" ? fwd : up;
    inspector.setTarget(view === "rear" || view === "front" ? centre.add(up.scale(size * 0.08)) : centre);
    scene.activeCamera = inspector;
    await settle(3);
  }
  const api = {
    inspect,
    /** Every weapon with how it aims. */
    list: () => rows,
    /** The weapons the sheet has a page for (they aim with the gun in view). */
    pages: () => pages,
    show,
    audit,
    sightPoints,
    /** The crosshair mark and the label on or off (pictures). */
    marks: (on, text = on) => {
      mark.style.display = on ? "" : "none";
      label.style.display = text ? "" : "none";
    },
    tolerance: SIGHT_TOLERANCE_DEG,
    get frames() {
      return frames;
    }
  };
  Object.assign(window, { __sights: api });
  let page = Math.max(0, pages.findIndex((r) => r.id === (new URLSearchParams(location.search).get("w") ?? "core.rifle")));
  window.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      page = (page + (e.key === "ArrowRight" ? 1 : pages.length - 1)) % pages.length;
      void show(pages[page].id, state);
    } else if (e.key.toLowerCase() === "a") void show(pages[page].id, { ...state, ads: state.ads > 0.5 ? 0 : 1 });
    else if (e.key.toLowerCase() === "b") void show(pages[page].id, { ...state, fitted: !state.fitted });
    else if (e.key.toLowerCase() === "m") mark.style.display = mark.style.display === "none" ? "" : "none";
  });
  await show(pages[page].id);
}
export {
  ARMS_CLEAR_DEG,
  ARMS_SEARCH_DEG,
  openSightSheet
};
