// rooms-run.mts <checkout> [room: lessons, maps or science]: bodies of the three sizes run at the gaps between a classroom's rows of desks, as a player does, by the game's own movement.
// From 13 spots 8 cm apart before each gap they walk, run or run and hop to its window end and back again, in both rooms of the bay, straight and at an angle. Counted: who gets in (its middle
// within 30 cm of the end) and out again, who is squeezed up onto the desks (stands over 30 cm high without having jumped in the last second), and the seconds it pushes and gets nowhere.
const [tree, room = 'lessons'] = process.argv.slice(2) as string[];
const S: any = await import(`${tree}/packages/shared/src/index.ts`), H: any = await import(`${tree}/packages/shared/test/helpers.ts`);
await S.initPhysics();
const base = H.makeMap([{ id: 'home', tile: 'core.room', x: -20, y: -20, z: 0, rotation: 0 }], [[-160, 0, -160]]), HZ = S.TICK_RATE;
const r = S.loadMap(S.serializeMap({ ...base, setPieces: [{ id: 'piece', piece: 'setpiece.classroom_bay', x: 0, y: 0, z: 0, rotation: 0, mirror: false, pack: 'collegiate', overrides: { options: { south: room, north: room } } }], terrain: S.newTerrain(200, 2, [0, 0], 'grass') }));
if (!r.ok) throw new Error(r.issues.map((i: any) => i.message).join('; '));
const map = r.map, world = new S.PhysicsWorld([...S.buildMapGeometry(map), ...S.propBoxes(map, true), ...S.blockBoxes(map, true)], S.mapTerrainMesh(map), S.environmentShapes(map)), body = world.createPlayerCollider();
const rows = (north: boolean) => { const m = new Map<string, any>(); for (const e of map.entities) if (e.kind === 'prop' && /school_desks|school\.table/.test(e.model) && e.position[2] > 4 === north) m.set(e.id, { x0: 9, x1: -9, z0: 9, z1: -9 });
  for (const b of [...S.propBoxes(map), ...S.propBoxes(map, true)]) { const w = m.get(b.sourceId); if (!w) continue; const B = S.boxBounds(b), z = north ? [8 - B.max[2], 8 - B.min[2]] : [B.min[2], B.max[2]]; w.x0 = Math.min(w.x0, B.min[0]); w.x1 = Math.max(w.x1, B.max[0]); w.z0 = Math.min(w.z0, z[0]!); w.z1 = Math.max(w.z1, z[1]!); }
  return [...m.values()].sort((a, b) => a.x0 - b.x0); };
for (const [name, b] of Object.entries<any>(S.BODY_SIZES)) {
  const n = { goes: 0, in: 0, out: 0, squeezed: 0, still: 0, seconds: 0 }, gaps = new Set<string>(), foot = { goes: 0, in: 0 }, hops = { goes: 0, in: 0, on: 0 };
  for (const north of [false, true]) { const w = rows(north);
    for (let g = 0; g + 1 < w.length; g++) { const x0 = w[g].x1, x1 = w[g + 1].x0, xc = (x0 + x1) / 2, end = Math.max(w[g].z0, w[g + 1].z0) + 0.5, mouth = Math.max(w[g].z1, w[g + 1].z1); gaps.add((x1 - x0).toFixed(2));
      for (const gait of ['walk', 'run', 'hop']) for (let i = -6; i <= 6; i++) {
        const W = (x: number, z: number) => ({ x, z: north ? 8 - z : z }), from = W(xc + i * 0.08, mouth + 0.9), goal = W(xc, end);
        if (!world.headroom({ x: from.x, y: 0.03, z: from.z }, S.PLAYER.height * b.scale, S.PLAYER.radius * b.scale)) throw new Error(`${name}: no room at its start (${from.x.toFixed(2)}, ${from.z.toFixed(2)})`);
        let s: any = { pos: { x: from.x, y: 0.03, z: from.z }, velY: 0, grounded: true }, hop = -9 * HZ, up = false, was = { ...s.pos }, tick = 0, got = false, out = false, sq = false; n.goes++;
        const go = (to: any, seconds: number, near: number) => { for (let k = 0; k < seconds * HZ; k++) { tick++; const buttons = gait === 'walk' ? 0 : S.BUTTON_SPRINT | (gait === 'hop' && tick % 45 < 4 ? S.BUTTON_JUMP : 0); if (gait === 'hop' && tick % 45 < 4) hop = tick;
          s = S.stepMovement(world, body, s, { ...S.emptyInput(tick), forward: 1, right: 0, yaw: Math.atan2(to.x - s.pos.x, to.z - s.pos.z), buttons }, 1, undefined, 1, { scale: b.scale, ladders: [], liquids: [] }); n.seconds += 1 / HZ;
          if (s.pos.y > 0.3 && s.grounded) { if (!up && tick - hop > HZ) sq = true; up = true; } else if (s.pos.y < 0.3) up = false;
          if (tick % (HZ / 2) === 0) { if (Math.hypot(s.pos.x - was.x, s.pos.z - was.z, s.pos.y - was.y) < 0.05) n.still += 0.5; was = { ...s.pos }; }
          if (Math.hypot(s.pos.x - to.x, s.pos.z - to.z) < near && s.pos.y < 0.3) return true; } return false; };
        got = go(goal, 3, 0.3); const f = gait === 'hop' ? hops : foot; f.goes++; if (got) f.in++; else if (gait === 'hop' && s.pos.y > 0.3) hops.on++;
        if (got) { n.in++; out = go(from, 3, 0.3); if (out) n.out++; } if (sq) n.squeezed++;
      } } }
  console.log(`${room}, ${name} (${(2 * S.PLAYER.radius * b.scale).toFixed(2)} m), gaps ${[...gaps].join(', ')} m: on foot in ${foot.in} of ${foot.goes}, hopping ${hops.in} of ${hops.goes} (${hops.on} ended up on a desk); out again ${n.out} of ${n.in}; squeezed up onto the desks ${n.squeezed}, pushing without moving ${n.still.toFixed(1)} s of ${n.seconds.toFixed(0)}`);
}
process.exit(0);
