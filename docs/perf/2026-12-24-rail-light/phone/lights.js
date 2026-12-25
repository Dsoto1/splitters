// The Rail Light's part of the private test page: what the page has to do beside opening the match and drawing the places
// (places.json) on the map (night-house.json). A plain script for the game's own page, before the game.
//
//   LIGHTS.before();              before the game starts: your rifle has the light on it
//   …the match has loaded, by itself in the worker (address: gamemode=core.deathmatch&bots=4&test=1&god=1, `views` rows also &seats=4)…
//   await LIGHTS.stage(word);     the row's scene (below): hands out the rifles, holds everybody in place, waits for the lights
//
// | word        | who is there                                        | lights | camera             |
// | dark        | nobody else in sight                                | off    | the place's        |
// | own         | the same                                            | yours  | the place's        |
// | people      | three people in the room with you                   | off    | the place's        |
// | four        | the same three                                      | all 4  | the place's        |
// | views       | four players on one screen, each in a place of their own | off | the players' own |
// | views-lit   | the same                                            | all 4  | the players' own   |
//
// The rows, with their addresses: rows.json; which to compare, and what the page has to do for them: README.md.
(() => {
  const GUN = 'core.rifle';
  const PICK = { [`${GUN}-sr`]: 'raillight' };
  const HOUSE = { x: -2.6, z: 1.2, yaw: 0, pitch: -0.06 };
  // Where the three stand and look when they are in the picture; else far outside, behind the house.
  const ROOM = [{ x: -4.6, z: 5.6, yaw: 1.9 }, { x: -1.2, z: 6.4, yaw: 3.6 }, { x: -4.9, z: 2.4, yaw: 0.9 }];
  const AWAY = [{ x: 13, z: 13, yaw: 0 }, { x: 12, z: 13, yaw: 0 }, { x: 11, z: 13, yaw: 0 }];
  // The other three players of a shared screen: at the doorway, on the street before the house, beside you before the white wall.
  const SEATS = [{ x: -2.4, z: 6.9, yaw: 1.57, pitch: -0.03 }, { x: -2.6, z: -8.5, yaw: 0, pitch: 0.04 }, { x: -2.6, z: 4.8, yaw: 1.57, pitch: 0 }];
  window.LIGHTS = {
    before() {
      localStorage.setItem('tiletrigger.optics', JSON.stringify(PICK));
    },
    async stage(word) {
      const cs = window.__cs;
      const views = word.startsWith('views');
      const lit = word === 'own' || word === 'four' || word === 'views-lit';
      const spots = word === 'people' || word === 'four' ? ROOM : AWAY;
      const seats = views ? (window.__couch?.seats ?? []).map((s) => s.seat) : [];
      const at = { [cs.slot]: HOUSE, ...Object.fromEntries(seats.map((s, i) => [s.slot, SEATS[i]])) };
      await window.__sim.eval(
        `(m, me, [gun, pick, spots, at]) => {
          self.__stand = { spots, at };
          const bots = m.combatants().filter((c) => c.bot).slice(0, 3);
          // Bots have no picks of their own: the roster is made to say they have.
          if (!Object.hasOwn(m, 'roster')) m.roster = function () { return Object.getPrototypeOf(m).roster.call(m).map((p) => ({ ...p, op: { ...p.op, ...pick } })); };
          for (const [i, c] of bots.entries()) if (!c.queue.held) {
            c.queue.push = (...inputs) => Array.prototype.push.apply(c.queue, inputs.map((n) => ({ ...n, forward: 0, right: 0, buttons: 0, weapon: 0, yaw: self.__stand.spots[i].yaw, pitch: 0 })));
            c.queue.held = true;
          }
          // (One who fell or changed guns before this has the rifle again.)
          const put = (c, p) => {
            if (!c || !p) return;
            if (c.current !== c.__gun) { m.give(c, gun); c.__gun = c.current; }
            c.health = 100;
            c.move = { ...c.move, pos: { x: p.x, y: 0.03, z: p.z }, vx: 0, vz: 0, velY: 0 };
          };
          clearInterval(self.__pin);
          self.__pin = setInterval(() => { bots.forEach((c, i) => put(c, self.__stand.spots[i])); for (const s in self.__stand.at) put(m.slots[s], self.__stand.at[s]); }, 50);
          return bots.length;
        }`,
        [GUN, PICK, spots, at],
      );
      const look = () => {
        Object.assign(cs.input, { yaw: HOUSE.yaw, pitch: HOUSE.pitch });
        seats.forEach((s, i) => s.input && Object.assign(s.input, { yaw: SEATS[i].yaw, pitch: SEATS[i].pitch }));
      };
      look();
      clearInterval(window.LIGHTS.looking);
      window.LIGHTS.looking = setInterval(look, 50);
      // (The roster goes out again when a player's picks change.)
      cs.transport.sendOptics({ ...PICK, 'core.burst_rifle-sr': 'raillight' });
      const bots = new Set([...cs.view.avatars.keys()].filter((s) => !(s in at)));
      cs.view.railLightOn = (slot) => lit && (!bots.has(slot) || spots === ROOM);
      // (They come on one after the other, up to a second apart: until none has for a second and a half.)
      for (let still = 0, was = -1; still < 15; ) {
        await new Promise((ok) => setTimeout(ok, 100));
        const n = cs.view.railLights.stats.lit;
        still = n === was ? still + 1 : 0;
        was = n;
      }
    },
  };
})();
