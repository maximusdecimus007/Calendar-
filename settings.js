(function () {
  var framed = window.top !== window;
  var css = `
#settings{justify-content:flex-start;text-align:left;padding-top:calc(env(safe-area-inset-top) + 14px)}
.sethead{display:flex;align-items:center;gap:10px;margin-bottom:18px}
.sethead button{color:#a9a9ff;font-size:30px;line-height:1;padding:0 8px 0 0}
.sethead b{font-size:22px}
.card{background:var(--in);border:1px solid var(--line);border-radius:18px;padding:16px;-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px)}
.trow{display:flex;align-items:center;gap:14px}
.trow div{flex:1}
.trow b{font-size:17px;display:block}
.trow small{color:var(--muted);font-size:13px;line-height:1.35;display:block;margin-top:4px}
.sw{position:relative;width:52px;height:32px;border-radius:16px;background:rgba(255,255,255,.18);flex:none;transition:.2s}
.sw::after{content:"";position:absolute;top:3px;left:3px;width:26px;height:26px;border-radius:50%;background:#fff;transition:.2s}
.sw.on{background:linear-gradient(135deg,var(--violet),var(--blue))}
.sw.on::after{transform:translateX(20px)}
#secForm[hidden]{display:none}
#secForm{margin-top:14px}
#secErr{color:#ff6b6b;min-height:18px;font-size:14px;margin-top:8px}`;
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  var sec = document.createElement('section');
  sec.id = 'settings';
  sec.className = 'screen';
  sec.innerHTML = `
    <div class="sethead"><button id="setBack" type="button">‹</button><b>Settings</b></div>
    <div class="card">
      <div class="trow">
        <div><b>Secret mode</b><small>The app opens as a calendar. Triple-tap the 3rd of any month, then enter your secret password.</small></div>
        <button id="secSw" class="sw" type="button" aria-label="Secret mode"></button>
      </div>
      <form id="secForm" hidden>
        <input id="sp1" type="password" placeholder="Create secret password (4+ characters)" autocomplete="new-password">
        <input id="sp2" type="password" placeholder="Repeat password" autocomplete="new-password">
        <p id="secErr"></p>
        <button class="btn" type="submit">Turn on</button>
      </form>
    </div>`;
  $('app').appendChild(sec);

  var setBtn = document.createElement('button');
  setBtn.className = 'link';
  setBtn.id = 'setBtn';
  setBtn.textContent = 'Settings';
  $('home').insertBefore(setBtn, $('out'));

  function sha(s) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode('nova:' + s)).then(function (b) {
      return Array.from(new Uint8Array(b)).map(function (x) { return x.toString(16).padStart(2, '0'); }).join('');
    });
  }
  function isOn() { try { return localStorage.getItem('secret') === '1'; } catch (e) { return false; } }
  function paint() { $('secSw').classList.toggle('on', isOn()); }
  function go(page) { (framed ? parent : window).location.replace(page); }

  setBtn.onclick = function () { paint(); $('secForm').hidden = true; show('settings'); };
  $('setBack').onclick = function () { show('home'); };

  $('secSw').onclick = function () {
    if (isOn()) {
      if (!confirm('Turn off secret mode?')) return;
      try { localStorage.setItem('secret', '0'); localStorage.removeItem('secretHash'); } catch (e) {}
      go('app.html');
    } else {
      $('secForm').hidden = !$('secForm').hidden;
    }
  };

  $('secForm').onsubmit = function (e) {
    e.preventDefault();
    var a = $('sp1').value, b = $('sp2').value;
    if (a.length < 4) { $('secErr').textContent = 'Use at least 4 characters'; return; }
    if (a !== b) { $('secErr').textContent = 'Passwords do not match'; return; }
    sha(a).then(function (h) {
      try { localStorage.setItem('secretHash', h); localStorage.setItem('secret', '1'); } catch (er) {}
      go('index.html');
    });
  };
})();
