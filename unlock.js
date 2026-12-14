(function () {
  var cfg = { DAY: '3', TAPS: 3, GAP: 650, IDLE: 120000, SHAKE: 35 };
  var frame = null, ov = null, count = 0, last = 0, idleT = null, lastAcc = null;

  function sha(s) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode('nova:' + s)).then(function (b) {
      return Array.from(new Uint8Array(b)).map(function (x) { return x.toString(16).padStart(2, '0'); }).join('');
    });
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
      try { h = localStorage.getItem('secretHash'); } catch (er) {}
      if (h) ask(h); else openApp();
    }
  }, true);

  function ask(h) {
    if (ov || frame) return;
    ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;z-index:900;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)';
    ov.innerHTML = '<form style="width:min(320px,86vw);padding:22px;border-radius:22px;background:rgba(28,28,34,.94);border:1px solid rgba(255,255,255,.14);text-align:center;color:#fff;font-family:-apple-system,Roboto,sans-serif"><div style="font-size:18px;font-weight:600;margin-bottom:14px">Enter password</div><input type="password" autocomplete="off" style="width:100%;padding:14px;border-radius:14px;border:1px solid rgba(255,255,255,.15);background:rgba(255,255,255,.08);color:#fff;font-size:17px;outline:none"><div class="e" style="color:#ff6b6b;font-size:14px;min-height:20px;margin:8px 0"></div><button type="submit" style="width:100%;padding:14px;border-radius:14px;border:0;background:linear-gradient(135deg,#7c5cff,#0a84ff);color:#fff;font-size:17px;font-weight:600">Unlock</button></form>';
    document.body.appendChild(ov);
    var f = ov.firstChild, inp = f.querySelector('input'), er = f.querySelector('.e');
    inp.focus();
    ov.onclick = function (e) { if (e.target === ov) closeAsk(); };
    f.onsubmit = function (e) {
      e.preventDefault();
      sha(inp.value).then(function (x) {
        if (x === h) { closeAsk(); openApp(); }
        else { er.textContent = 'Wrong password'; inp.value = ''; }
      });
    };
  }

  function closeAsk() {
    if (ov) { ov.remove(); ov = null; }
  }

  function openApp() {
    if (frame) return;
    frame = document.createElement('iframe');
    frame.src = 'app.html?v=10';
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
