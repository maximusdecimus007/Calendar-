(function () {
  var framed = window.top !== window;
  var DEF = {
    normal: { title: '{name}', body: '{message}' },
    secret: { title: 'Calendar', body: 'Event reminder' }
  };

  var css = `
#home{padding-top:calc(env(safe-area-inset-top) + 60px)}
#gear{position:absolute;top:calc(env(safe-area-inset-top) + 10px);left:12px;width:42px;height:42px;display:grid;place-items:center;border-radius:50%;color:#a9a9ff;background:var(--in);border:1px solid var(--line);padding:0}
.sset{justify-content:flex-start!important;text-align:left;padding-top:calc(env(safe-area-inset-top) + 14px)!important;overflow-y:auto}
.sethead{display:flex;align-items:center;gap:10px;margin-bottom:18px}
.sethead button{color:#a9a9ff;font-size:30px;line-height:1;padding:0 8px 0 0}
.sethead b{font-size:22px}
.card{background:var(--in);border:1px solid var(--line);border-radius:18px;padding:6px 16px;margin-bottom:16px;-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px)}
.item{display:flex;align-items:center;gap:12px;width:100%;padding:15px 0;text-align:left;font-size:17px;border-bottom:1px solid var(--line)}
.item:last-child{border-bottom:0}
.item span{flex:1}
.item i{font-style:normal;color:var(--muted);font-size:22px;line-height:1}
.item small{color:var(--muted);font-size:14px}
.trow{display:flex;align-items:center;gap:14px;padding:12px 0}
.trow div{flex:1}
.trow b{font-size:17px;display:block}
.trow small{color:var(--muted);font-size:13px;line-height:1.35;display:block;margin-top:4px}
.sw{position:relative;width:52px;height:32px;border-radius:16px;background:rgba(255,255,255,.18);flex:none;transition:.2s}
.sw::after{content:"";position:absolute;top:3px;left:3px;width:26px;height:26px;border-radius:50%;background:#fff;transition:.2s}
.sw.on{background:linear-gradient(135deg,var(--violet),var(--blue))}
.sw.on::after{transform:translateX(20px)}
.sset form input{margin-top:8px}
.sset label{display:block;color:var(--muted);font-size:13px;margin:14px 0 2px;text-transform:uppercase;letter-spacing:.04em}
.msgerr{color:#ff6b6b;min-height:18px;font-size:14px;margin-top:8px}
.msgok{color:#6bdc8b;min-height:18px;font-size:14px;margin-top:8px}
.tip{color:var(--muted);font-size:13px;line-height:1.4;margin:6px 0 0}
.red{color:#ff6b6b}
.prev{margin-top:16px;padding:14px;border-radius:16px;background:rgba(255,255,255,.07);border:1px solid var(--line)}
.prev b{display:block;font-size:15px}
.prev span{color:var(--muted);font-size:14px}`;
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  function sec(id, title, back, html) {
    var s = document.createElement('section');
    s.id = id;
    s.className = 'screen sset';
    s.innerHTML = '<div class="sethead"><button type="button" data-back="' + back + '">‹</button><b>' + title + '</b></div>' + html;
    $('app').appendChild(s);
    s.querySelector('[data-back]').onclick = function () { show(back); };
    return s;
  }

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function getNotif(mode) {
    try {
      var o = JSON.parse(lsGet('notif_' + mode) || 'null');
      if (o && typeof o.title === 'string') return o;
    } catch (e) {}
    return { on: true, title: DEF[mode].title, body: DEF[mode].body };
  }
  window.getNotifSettings = getNotif;

  /* main settings */
  sec('settings', 'Settings', 'home', `
    <div class="card">
      <button class="item" id="goProfile" type="button"><span>Profile</span><small id="pName"></small><i>›</i></button>
      <button class="item" id="goNotif" type="button"><span>Notifications</span><i>›</i></button>
    </div>
    <div class="card">
      <div class="trow">
        <div><b>Secret mode</b><small>The app opens as a calendar. Triple-tap the 3rd of any month, then enter your secret password.</small></div>
        <button id="secSw" class="sw" type="button" aria-label="Secret mode"></button>
      </div>
      <form id="secForm" hidden>
        <input id="sp1" type="password" placeholder="Create secret password (4+ characters)" autocomplete="new-password">
        <input id="sp2" type="password" placeholder="Repeat password" autocomplete="new-password">
        <p class="msgerr" id="secErr"></p>
        <button class="btn" type="submit">Turn on</button>
      </form>
    </div>
    <div class="card"><button class="item red" id="signOut2" type="button"><span>Sign out</span></button></div>`);

  /* profile */
  sec('sProfile', 'Profile', 'settings', `
    <div class="card"><div class="item"><span>Username</span><small id="pUser"></small></div>
    <div class="item"><span>Email</span><small id="pMail"></small></div></div>`);

  /* notifications menu */
  sec('sNotif', 'Notifications', 'settings', `
    <div class="card"><button class="item" id="goCustom" type="button"><span>Custom notification</span><i>›</i></button></div>
    <p class="tip">Choose what your notifications say. You can write your own text for normal chat and for secret chat.</p>`);

  /* custom menu */
  sec('sCustom', 'Custom notification', 'sNotif', `
    <div class="card">
      <button class="item" id="goNormal" type="button"><span>Normal chat</span><i>›</i></button>
      <button class="item" id="goSecret" type="button"><span>Secret chat</span><i>›</i></button>
    </div>`);

  /* editor, shared by both */
  var cur = 'normal';
  sec('sEdit', 'Custom text', 'sCustom', `
    <div class="card"><div class="trow"><div><b>Notifications</b></div><button id="nOn" class="sw" type="button" aria-label="Notifications"></button></div></div>
    <form id="nForm">
      <label>Title</label>
      <input id="nTitle" maxlength="60" autocomplete="off">
      <label>Message</label>
      <input id="nBody" maxlength="120" autocomplete="off">
      <p class="tip">Your text replaces the real message. In normal chat you can use {name} for the sender and {message} for the text.</p>
      <div class="prev"><b id="pvT"></b><span id="pvB"></span></div>
      <p class="msgok" id="nMsg"></p>
      <button class="btn" type="submit">Save</button>
      <button class="link" id="nDef" type="button">Use default</button>
    </form>`);

  function preview() {
    var t = $('nTitle').value, b = $('nBody').value;
    function fill(x) { return x.replace(/\{name\}/g, 'Brad').replace(/\{message\}/g, 'Hey, are you free?'); }
    $('pvT').textContent = fill(t) || ' ';
    $('pvB').textContent = fill(b) || ' ';
  }
  function openEdit(mode) {
    cur = mode;
    var n = getNotif(mode);
    $('nOn').classList.toggle('on', n.on !== false);
    $('nTitle').value = n.title;
    $('nBody').value = n.body;
    $('nMsg').textContent = '';
    document.querySelector('#sEdit .sethead b').textContent = mode === 'normal' ? 'Normal chat' : 'Secret chat';
    preview();
    show('sEdit');
  }
  $('nTitle').oninput = preview;
  $('nBody').oninput = preview;
  $('nOn').onclick = function () { $('nOn').classList.toggle('on'); };
  $('nForm').onsubmit = function (e) {
    e.preventDefault();
    lsSet('notif_' + cur, JSON.stringify({
      on: $('nOn').classList.contains('on'),
      title: $('nTitle').value.trim(),
      body: $('nBody').value.trim()
    }));
    $('nMsg').textContent = 'Saved';
  };
  $('nDef').onclick = function () {
    lsSet('notif_' + cur, JSON.stringify({ on: true, title: DEF[cur].title, body: DEF[cur].body }));
    openEdit(cur);
    $('nMsg').textContent = 'Back to default';
  };

  $('goProfile').onclick = function () {
    var u = auth.currentUser;
    $('pUser').textContent = $('hello').textContent.replace(/^Hi\s*/, '');
    $('pMail').textContent = u ? u.email : '';
    show('sProfile');
  };
  $('goNotif').onclick = function () { show('sNotif'); };
  $('goCustom').onclick = function () { show('sCustom'); };
  $('goNormal').onclick = function () { openEdit('normal'); };
  $('goSecret').onclick = function () { openEdit('secret'); };

  /* gear */
  var gear = document.createElement('button');
  gear.id = 'gear';
  gear.type = 'button';
  gear.setAttribute('aria-label', 'Settings');
  gear.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
  $('home').appendChild(gear);
  gear.onclick = function () { paint(); $('secForm').hidden = true; show('settings'); };

  var oldOut = $('out');
  if (oldOut) oldOut.remove();
  $('signOut2').onclick = function () { auth.signOut(); };

  /* secret mode */
  function sha(s) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode('nova:' + s)).then(function (b) {
      return Array.from(new Uint8Array(b)).map(function (x) { return x.toString(16).padStart(2, '0'); }).join('');
    });
  }
  function isOn() { return lsGet('secret') === '1'; }
  function paint() { $('secSw').classList.toggle('on', isOn()); }
  function go(page) { (framed ? parent : window).location.replace(page); }

  $('secSw').onclick = function () {
    if (isOn()) {
      if (!confirm('Turn off secret mode?')) return;
      lsSet('secret', '0');
      try { localStorage.removeItem('secretHash'); } catch (e) {}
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
      lsSet('secretHash', h);
      lsSet('secret', '1');
      go('index.html');
    });
  };
})();
