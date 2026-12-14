(function () {
  var cfg = { DAY: '3', TAPS: 3, GAP: 650, IDLE: 120000, SHAKE: 35 };
  var frame = null, count = 0, last = 0, idleT = null, lastAcc = null;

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
      openApp();
    }
  }, true);

  function openApp() {
    if (frame) return;
    frame = document.createElement('iframe');
    frame.src = 'app.html?v=5';
    frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:1000;background:Canvas';
    frame.onload = function () { try { inject(frame.contentWindow); } catch (e) {} };
    document.body.appendChild(frame);
    arm();
  }

  function closeApp() {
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
    b.textContent = 'Hide';
    b.style.cssText = 'position:fixed;top:calc(env(safe-area-inset-top) + 8px);right:10px;z-index:99;padding:6px 12px;border-radius:14px;background:rgba(120,120,128,.25);color:inherit;font:600 14px -apple-system,Roboto,sans-serif;border:0';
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
