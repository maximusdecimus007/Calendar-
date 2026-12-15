(function () {
  if (!document.getElementById('pp-css')) {
    var st = document.createElement('style');
    st.id = 'pp-css';
    st.textContent = `
.pp{position:fixed;inset:0;z-index:2000;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(5,5,10,.84);-webkit-backdrop-filter:blur(28px) saturate(1.4);backdrop-filter:blur(28px) saturate(1.4);color:#fff;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","Segoe UI",Roboto,sans-serif;-webkit-user-select:none;user-select:none;touch-action:manipulation}
.pp-x{position:absolute;top:calc(env(safe-area-inset-top) + 14px);left:14px;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.1);color:#fff;border:0;padding:0}
.pp-t{font-size:20px;font-weight:600;letter-spacing:-.01em}
.pp-s{min-height:20px;margin-top:6px;font-size:14px;color:rgba(255,255,255,.6)}
.pp-d{display:flex;gap:18px;margin:26px 0 34px}
.pp-d i{width:13px;height:13px;border-radius:50%;border:1.5px solid rgba(255,255,255,.85);transition:background .12s,transform .12s}
.pp-d i.f{background:#fff;transform:scale(1.08)}
.pp-d.sh{animation:ppsh .42s}
@keyframes ppsh{0%,100%{transform:translateX(0)}20%{transform:translateX(-10px)}40%{transform:translateX(10px)}60%{transform:translateX(-7px)}80%{transform:translateX(7px)}}
.pp-k{display:grid;grid-template-columns:repeat(3,68px);gap:16px 22px}
.pp-k button{width:68px;height:68px;border-radius:50%;border:0;padding:0;display:grid;place-items:center;color:#fff;font:300 29px/1 -apple-system,BlinkMacSystemFont,"SF Pro Display","Segoe UI",Roboto,sans-serif;font-variant-numeric:tabular-nums;background:rgba(255,255,255,.1);box-shadow:inset 0 0 0 .5px rgba(255,255,255,.14);transition:background .15s}
.pp-k button:active{background:rgba(255,255,255,.34);transition:none}
.pp-k .ghost{background:none;box-shadow:none;pointer-events:none}
.pp-k .del{background:none;box-shadow:none}
.pp-k .del:active{background:rgba(255,255,255,.14)}`;
    document.head.appendChild(st);
  }

  var DEL = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1z"/><path d="M17 9.5l-5 5M12 9.5l5 5"/></svg>';
  var CLOSE = '<svg width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M3 3l12 12M15 3 3 15"/></svg>';

  function PinPad(o) {
    var el = document.createElement('div');
    el.className = 'pp';
    var keys = '';
    for (var n = 1; n <= 9; n++) keys += '<button type="button" data-k="' + n + '">' + n + '</button>';
    keys += '<button type="button" class="ghost" tabindex="-1"></button><button type="button" data-k="0">0</button><button type="button" class="del" data-k="x" aria-label="Delete">' + DEL + '</button>';
    el.innerHTML = '<button type="button" class="pp-x" aria-label="Close">' + CLOSE + '</button><div class="pp-t"></div><div class="pp-s"></div><div class="pp-d"><i></i><i></i><i></i><i></i></div><div class="pp-k">' + keys + '</div>';
    document.body.appendChild(el);

    var pin = '', locked = false, sub = o.sub || '';
    var tt = el.querySelector('.pp-t'), ss = el.querySelector('.pp-s'), dd = el.querySelector('.pp-d');
    tt.textContent = o.title || 'Enter PIN';
    ss.textContent = sub;

    function paint() {
      [].forEach.call(dd.children, function (d, i) { d.classList.toggle('f', i < pin.length); });
    }
    var api = {
      setTitle: function (t) { tt.textContent = t; },
      setSub: function (t) { sub = t || ''; ss.textContent = sub; },
      reset: function () { pin = ''; paint(); },
      shake: function (msg) {
        locked = true;
        if (msg) ss.textContent = msg;
        dd.classList.add('sh');
        try { if (navigator.vibrate) navigator.vibrate(120); } catch (e) {}
        setTimeout(function () { dd.classList.remove('sh'); pin = ''; paint(); locked = false; }, 450);
      },
      close: function () { el.remove(); }
    };

    el.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.classList.contains('pp-x')) { api.close(); if (o.onClose) o.onClose(); return; }
      var k = b.getAttribute('data-k');
      if (k === null || locked) return;
      if (k === 'x') { pin = pin.slice(0, -1); paint(); return; }
      if (pin.length >= 4) return;
      if (pin.length === 0) ss.textContent = sub;
      pin += k;
      paint();
      if (pin.length === 4) {
        locked = true;
        setTimeout(function () { locked = false; o.onComplete(pin, api); }, 120);
      }
    });
    return api;
  }
  window.PinPad = PinPad;

  function sha(s) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode('nova:' + s)).then(function (b) {
      return Array.from(new Uint8Array(b)).map(function (x) { return x.toString(16).padStart(2, '0'); }).join('');
    });
  }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  /* Settings: replace the password form with PIN setup */
  var sw = document.getElementById('secSw');
  if (sw) {
    var framed = window.top !== window;
    var form = document.getElementById('secForm');
    if (form) form.remove();
    var hint = document.querySelector('#settings .trow small');
    if (hint) hint.textContent = 'The app opens as a calendar. Triple-tap the 3rd of any month, then enter your 4-digit PIN.';
    function go(p) { (framed ? parent : window).location.replace(p); }

    sw.onclick = function () {
      if (lsGet('secret') === '1') {
        if (!confirm('Turn off secret mode?')) return;
        lsSet('secret', '0');
        try { localStorage.removeItem('pinHash'); localStorage.removeItem('secretHash'); } catch (e) {}
        go('app.html');
        return;
      }
      var first = null;
      PinPad({
        title: 'Create PIN',
        sub: 'Choose 4 digits',
        onComplete: function (pin, api) {
          if (first === null) { first = pin; api.setTitle('Repeat PIN'); api.setSub(''); api.reset(); return; }
          if (pin !== first) { first = null; api.setTitle('Create PIN'); api.setSub('Choose 4 digits'); api.shake('PINs did not match'); return; }
          sha(pin).then(function (h) {
            lsSet('pinHash', h);
            lsSet('secret', '1');
            go('index.html');
          });
        }
      });
    };
  }
})();
