// The Rail Light's part of the phone test: what the page has to do beside opening the match and drawing the places
// (places.json) on the map (night-house.json). A plain script for the game's own page, before the game.
//
//   LIGHTS.before();                      before the game starts: your rifle has the light on it
//   …the match has loaded (address: gamemode=core.deathmatch, bots=3, test=1, god=1)…
//   await LIGHTS.stage(row);              row: 'dark', 'own', 'people' or 'four'; hands out the rifles and holds everybody in place
//
// Rows that belong together: 'own' against 'dark' (nobody else in sight), 'four' against 'people' (the same three people
// in the room with you, lights off). The first of each pair carries the lamps' shaders as well: that is what a match pays
// that somebody brings a light to. `?rail=off` in the address is a match nobody brings one to.
(() => {
  const GUN = 'core.rifle';
  const PICK = { [`${GUN}-sr`]: 'raillight' };
  // Where the three stand and look when they are in the picture; else far outside, behind the house.
  const ROOM = [{ x: -4.6, z: 5.6, yaw: 1.9 }, { x: -1.2, z: 6.4, yaw: 3.6 }, { x: -4.9, z: 2.4, yaw: 0.9 }];
  const AWAY = [{ x: 13, z: 13, yaw: 0 }, { x: 12, z: 13, yaw: 0 }, { x: 11, z: 13, yaw: 0 }];
  window.LIGHTS = {
    before() {
      localStorage.setItem('tiletrigger.optics', JSON.stringify(PICK));
      localStorage.setItem('tiletrigger.sim', 'main');
    },
    async stage(row) {
      const cs = window.__cs;
      const lit = row === 'own' || row === 'four';
      const spots = row === 'people' || row === 'four' ? ROOM : AWAY;
      await window.__sim.eval(
        `(m, me, [gun, pick, spots]) => {
          const bots = m.combatants().filter((c) => c.bot).slice(0, 3);
          for (const c of [me, ...bots]) if (c && !c.__gun) { c.__gun = true; m.give(c, gun); }
          // Bots have no picks of their own: the roster is made to say they have.
          if (!Object.hasOwn(m, 'roster')) m.roster = function () { return Object.getPrototypeOf(m).roster.call(m).map((p) => ({ ...p, op: { ...p.op, ...pick } })); };
          for (const [i, c] of bots.entries()) if (!c.queue.held) {
            c.queue.push = (...inputs) => Array.prototype.push.apply(c.queue, inputs.map((n) => ({ ...n, forward: 0, right: 0, buttons: 0, yaw: self.__spots[i].yaw, pitch: 0 })));
            c.queue.held = true;
          }
          self.__spots = spots;
          clearInterval(self.__pin);
          self.__pin = setInterval(() => bots.forEach((c, i) => { c.health = 100; c.move = { ...c.move, pos: { x: spots[i].x, y: 0.03, z: spots[i].z }, vx: 0, vz: 0, velY: 0 }; }), 50);
          return bots.length;
        }`,
        [GUN, PICK, spots],
      );
      // (The roster goes out again when a player's picks change.)
      cs.transport.sendOptics({ ...PICK, 'core.burst_rifle-sr': 'raillight' });
      cs.view.railLightOn = (slot) => lit && (slot === cs.slot || spots === ROOM);
    },
  };
})();
