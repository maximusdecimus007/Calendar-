(function () {
  var cfg = { DAY: '3', TAPS: 3, GAP: 650, IDLE: 120000, SHAKE: 35 };
  var frame = null, pad = null, bad = 0, until = 0, count = 0, last = 0, idleT = null, lastAcc = null;

  function sha(s) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode('nova:' + s)).then(function (b) {
      return Array.from(new Uint8Array(b)).map(function (x) { return x.toString(16).padStart(2, '0'); }).join('');
    });
  }
  function withPad(cb) {
    if (window.PinPad) return cb();
    var s = document.createElement('script');
    s.src = 'pin.js?v=1';
    s.onload = cb;
    document.head.appendChild(s);
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button.day');
    if (!b || b.dataset.d !== cfg.DAY) { count = 0; return; }
    var now = Date.now();
    count = now - last < cfg.GAP ? count + 1 : 1;
    last = now;
    if (count >= cfg.TAPS) {
      count = 0;
      e.preventDefault();
      e.stopPropagation();
      var h = null;
      try { h = localStorage.getItem('pinHash'); } catch (er) {}
      if (h) ask(h); else openApp();
    }
  }, true);

  function ask(h) {
    if (pad || frame) return;
    withPad(function () {
      pad = PinPad({
        title: 'Enter PIN',
        onClose: function () { pad = null; },
        onComplete: function (pin, api) {
          if (Date.now() < until) { api.shake('Wait ' + Math.ceil((until - Date.now()) / 1000) + 's'); return; }
          sha(pin).then(function (x) {
            if (x === h) { api.close(); pad = null; bad = 0; openApp(); }
            else {
              bad++;
              if (bad >= 5) { until = Date.now() + 30000; bad = 0; api.shake('Too many tries, wait 30s'); }
              else api.shake('Wrong PIN');
            }
          });
        }
      });
    });
  }

  function closeAsk() {
    if (pad) { pad.close(); pad = null; }
  }

  function openApp() {
    if (frame) return;
    frame = document.createElement('iframe');
    frame.src = 'app.html?v=15';
    frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:1000;background:Canvas';
    frame.onload = function () { try { inject(frame.contentWindow); } catch (e) {} };
    document.body.appendChild(frame);
    arm();
  }

  function closeApp() {
    closeAsk();
    if (!frame) return;
    frame.remove();
    frame = null;
    clearTimeout(idleT);
  }

  function arm() {
    clearTimeout(idleT);
    idleT = setTimeout(closeApp, cfg.IDLE);
  }

  function inject(win) {
    var d = win.document;
    var b = d.createElement('button');
    b.setAttribute('aria-label', 'Hide');
    b.innerHTML = '<span style="display:block;width:46px;height:5px;border-radius:3px;background:rgba(255,255,255,.45);margin:0 auto"></span>';
    b.style.cssText = 'position:fixed;top:calc(env(safe-area-inset-top) + 2px);left:50%;transform:translateX(-50%);z-index:99;width:90px;height:24px;padding:0;border:0;background:transparent';
    b.onclick = closeApp;
    d.body.appendChild(b);
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (t) {
      d.addEventListener(t, arm, true);
    });
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) closeApp();
  });

  window.addEventListener('devicemotion', function (e) {
    if (!frame) return;
    var a = e.accelerationIncludingGravity;
    if (!a) return;
    if (lastAcc) {
      var delta = Math.abs(a.x - lastAcc.x) + Math.abs(a.y - lastAcc.y) + Math.abs(a.z - lastAcc.z);
      if (delta > cfg.SHAKE) closeApp();
    }
    lastAcc = { x: a.x, y: a.y, z: a.z };
  });
})();
