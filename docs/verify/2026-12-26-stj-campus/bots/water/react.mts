// react.mts <label> <tree> <seeds…>: botReact.test.ts's rounds on Shingle Point, one line a seed
type Combatant = any; type Vec3 = { x: number; y: number; z: number };
const [label, tree, ...ss] = process.argv.slice(2) as string[]; const seeds = ss.map(Number); const { readFileSync } = await import('node:fs'); const S: any = await import(`${tree}/packages/shared/src/index.ts`), M: any = await import(`${tree}/packages/shared/src/match.ts`); await Promise.all([S.initPhysics(), M.initNavigation()]); const { rulesForMode, CORE_BOT_PROFILES, BOT_DIFFICULTIES, TICK_RATE, horizontalDistance } = S; const { Match } = M; const r = S.loadMap(readFileSync(`${tree}/maps/shingle_point.json`, 'utf8'));
let facingAll = 0, upAll = 0, roundsAll = 0, crowded = 0, mostAll = 0, chased = 0;
    for (const seed of seeds) { const f0 = facingAll, u0 = upAll, c0 = crowded, h0 = chased;
      const match = new Match(r.map, { ...rulesForMode(r.map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, seed);
      const me = match.addHuman('me')!;
      for (let i = 0; i < 47; i++) match.addBot(`b${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, true);
      const enemies = () => match.combatants().filter((c) => c.bot && c.alive && c.faction !== me.faction);
      const kill = (match as unknown as { kill(v: Combatant, k: Combatant | null, w: string): void }).kill.bind(match);
      for (let t = 0; t < TICK_RATE * 25; t++) match.step();
      let rounds = 0;
      for (let round = 0; round < 4 && rounds < 2; round++) {
        // The player walks into the thickest knot of the enemy, and stays up until a crowd of them is shooting.
        const es = enemies();
        let best = es[0]!;
        let most = -1;
        for (const e of es) {
          const n = es.filter((o) => horizontalDistance(o.move.pos, e.move.pos) < 25).length;
          if (n > most) [most, best] = [n, e];
        }
        const p = best.move.pos;
        me.move = { pos: { x: p.x + 4, y: p.y + 1.5, z: p.z + 1.2 }, velY: 0, grounded: false };
        for (let k = 0; k < TICK_RATE * 8 && enemies().filter((c) => c.bot!.target === me.slot).length < 8; k++) {
          me.health = 100;
          match.step();
        }
        const shooting = enemies().filter((c) => c.bot!.target === me.slot);
        if (shooting.length < 6) {
          for (let t = 0; t < TICK_RATE * 10; t++) match.step();
          continue;
        }
        rounds++;
        const fell: Vec3 = { ...me.move.pos };
        kill(me, shooting[0]!, 'rifle');
        const key = (c: Combatant) => `${c.bot!.state}/${c.move.stance ?? 0}`;
        const prev = new Map(shooting.map((c) => [c.slot, key(c)]));
        let most1 = 0;
        let facing = 0;
        let up = 0;
        const corpseChasers = new Set<number>();
        for (let i = 1; i <= TICK_RATE * 3; i++) {
          match.step();
          let changed = 0;
          for (const c of shooting) {
            const s = key(c);
            if (s !== prev.get(c.slot)) changed++;
            prev.set(c.slot, s);
            // After every beat is over (1.2 s): nobody goes after, or holds, the dead player's spot.
            const seen = c.bot!.lastSeen;
            if (i > TICK_RATE * 1.3 && c.alive && seen && horizontalDistance(seen.pos, fell) < 2 && (c.bot!.state === 'chase' || c.bot!.state === 'engage' || c.bot!.state === 'cover')) corpseChasers.add(c.slot);
          }
          most1 = Math.max(most1, changed);
          if (i === TICK_RATE * 1.5) {
            for (const c of shooting) {
              if (!c.alive) continue;
              up++;
              const a = Math.atan2(fell.x - c.move.pos.x, fell.z - c.move.pos.z);
              const d = Math.abs(((((c.yaw - a) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
              if (d < 0.35) facing++;
            }
          }
        }
        // (Before: 4-7 of 12 on one tick.)
        if (most1 > 3) crowded++;
        mostAll = Math.max(mostAll, most1);
        facingAll += facing;
        upAll += up;
        if (corpseChasers.size) chased++;
        for (let t = 0; t < TICK_RATE * 12; t++) match.step();
      }
      match.destroy();
      roundsAll += rounds; console.log(JSON.stringify({ label, seed, rounds, facing: facingAll - f0, up: upAll - u0, crowded: crowded - c0, chased: chased - h0, most: mostAll }));
    }
process.exit(0);
