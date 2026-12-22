/**
 * A stand-in for the shooting drill: it shows which build this is, the frames a second really drawn and the way back
 * to the start page, and hands Player 2 their controller. The real drill replaces this file.
 */
(function () {
  var build = window.__trialBuild || { name: '?', sha: '?', home: 'http://127.0.0.1:5200' };
  var asked = new URLSearchParams(location.search);

  // The game asks "Leave this game?" when a page with a match in it closes. Not for our own link back.
  var leaving = false;
  addEventListener('beforeunload', function (e) { if (leaving) e.stopImmediatePropagation(); }, true);

  // Player 2's character (&look2=): the game's address has one for Player 1 only, so it is put into the message that
  // seats Player 2 in the match, where the game's own split screen menu puts it.
  var look2 = asked.get('look2');
  if (look2) {
    var post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (m) {
      if (m && m.k === 'seat' && m.i === 1 && !m.look) m.look = look2;
      return post.apply(this, arguments);
    };
  }

  // Frames drawn, counted where the game draws them (not the screen's refreshes: the game skips some to keep its cap).
  var scene = null;
  var drawn = 0;
  function watch() {
    var cs = window.__cs;
    var now = cs && cs.view && cs.view.scene;
    if (now && now !== scene) {
      scene = now;
      scene.onAfterRenderObservable.add(function () { drawn++; });
    }
    return !!(now && cs.phase && cs.phase() === 'playing');
  }

  // A browser hides a controller from a page until one of its buttons is pressed there, and the game hands controllers
  // out once, as the match comes up. One seen only later would never reach Player 2, so it is handed over here, the way
  // the game does it itself (session.ts setSeatPad). True once Player 2 has one.
  function secondPad() {
    var other = window.__couch && window.__couch.seats && window.__couch.seats[0];
    var input = other && other.seat && other.seat.input;
    if (!input) return true;
    if (input.padChoice !== 'none') return true;
    var pads = [].slice.call(navigator.getGamepads ? navigator.getGamepads() : []);
    for (var i = 0; i < pads.length; i++) {
      var g = pads[i];
      if (!g || !g.connected || g.mapping !== 'standard') continue;
      input.padChoice = g.index;
      input.rebasePad();
      return true;
    }
    return false;
  }

  function start() {
    var box = document.createElement('div');
    box.id = 'trial';
    box.setAttribute('style', 'position:fixed;left:50%;top:0;transform:translateX(-50%);z-index:2147483000;max-width:96vw;padding:6px 14px;border-radius:0 0 8px 8px;background:rgba(14,18,26,.86);color:#f2f4f7;font:15px/1.4 system-ui,sans-serif;text-align:center');
    var name = document.createElement('b');
    name.textContent = (build.name === 'b1' ? 'B1' : 'Today') + ' (' + build.sha + ')';
    var rate = document.createElement('span');
    rate.textContent = ' · starting · ';
    var back = document.createElement('a');
    back.href = build.home + '/';
    back.textContent = 'Back to the start page';
    back.setAttribute('style', 'color:#9fc8ff');
    back.addEventListener('click', function () { leaving = true; });
    var note = document.createElement('div');
    note.hidden = true;
    note.textContent = 'Player 2: press a button on your controller';
    box.append(name, rate, back, note);
    document.body.append(box);

    var total = 0;
    var seconds = 0;
    var last = performance.now();
    setInterval(function () { note.hidden = secondPad(); }, 250);
    setInterval(function () {
      var playing = watch();
      var now = performance.now();
      var n = drawn;
      var s = (now - last) / 1000;
      drawn = 0;
      last = now;
      if (!playing || document.hidden) return;
      total += n;
      seconds += s;
      rate.textContent = ' · ' + (n / s).toFixed(0) + ' frames a second now, ' + (total / seconds).toFixed(1) + ' on average (cap ' + (asked.get('fps') || '60') + ') · ';
    }, 1000);
  }
  if (document.body) start();
  else addEventListener('DOMContentLoaded', start);
})();
