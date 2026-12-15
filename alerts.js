(function () {
  var me = null, subs = {}, stopChats = null, names = {}, labels = {}, msgs = {}, first = {}, inRoom = null, ctx = null;
  var base = document.title || 'Nova';

  var st = document.createElement('style');
  st.textContent = `
.udot{min-width:22px;height:22px;padding:0 6px;border-radius:11px;background:linear-gradient(135deg,var(--violet),var(--blue));color:#fff;font-size:13px;font-weight:700;display:grid;place-items:center}
#banner{position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top) + 56px);z-index:50;padding:12px 16px;border-radius:18px;background:rgba(28,28,34,.94);border:1px solid rgba(255,255,255,.14);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);color:#fff;text-align:left;transform:translateY(-160%);transition:transform .3s}
#banner.on{transform:none}
#banner:not(.on){opacity:0;pointer-events:none}
#banner b{display:block;font-size:15px}
#banner span{font-size:14px;color:#c9c9d3}`;
  document.head.appendChild(st);

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function seenKey(cid) { return 'seen_' + me + '_' + cid; }
  function getSeen(cid) { return parseInt(lsGet(seenKey(cid)) || '0', 10); }
  function setSeen(cid, ms) { lsSet(seenKey(cid), String(ms)); }

  function markSeen(cid) {
    var m = msgs[cid] || {}, s = getSeen(cid);
    for (var id in m) if (m[id].t > s) s = m[id].t;
    setSeen(cid, s);
  }
  function unreadOf(cid) {
    var s = getSeen(cid), n = 0, m = msgs[cid] || {};
    for (var id in m) if (m[id].from !== me && m[id].t > s) n++;
    return n;
  }
  function total() {
    var n = 0;
    for (var c in subs) n += unreadOf(c);
    return n;
  }
  function paintBadges() {
    document.querySelectorAll('#chats .row').forEach(function (r) {
      var old = r.querySelector('.udot');
      if (old) old.remove();
      var sp = r.querySelector('span');
      if (!sp) return;
      var cid = labels[sp.textContent];
      if (!cid) return;
      var n = unreadOf(cid);
      if (!n) return;
      var d = document.createElement('b');
      d.className = 'udot';
      d.textContent = n > 99 ? '99+' : n;
      r.appendChild(d);
    });
  }
  function refresh() {
    paintBadges();
    var n = total();
    document.title = n ? '(' + n + ') ' + base : base;
  }

  /* sound */
  function audio() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = ctx || new AC();
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch (e) { return null; }
  }
  document.addEventListener('pointerdown', audio, { once: true, capture: true });
  function beep() {
    var c = audio();
    if (!c) return;
    [880, 1175].forEach(function (f, i) {
      var o = c.createOscillator(), g = c.createGain(), t = c.currentTime + i * 0.12;
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.15, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g);
      g.connect(c.destination);
      o.start(t);
      o.stop(t + 0.2);
    });
  }

  /* banner */
  var bn = document.createElement('div');
  bn.id = 'banner';
  bn.innerHTML = '<b></b><span></span>';
  document.body.appendChild(bn);
  var bt, bcid = null;
  function banner(t, b, cid) {
    bn.firstChild.textContent = t;
    bn.lastChild.textContent = b;
    bcid = cid;
    bn.classList.add('on');
    clearTimeout(bt);
    bt = setTimeout(function () { bn.classList.remove('on'); }, 3500);
  }
  bn.onclick = function () {
    bn.classList.remove('on');
    var label = null;
    for (var l in labels) if (labels[l] === bcid) label = l;
    if (!label) return;
    show('home');
    var rows = document.querySelectorAll('#chats .row');
    for (var i = 0; i < rows.length; i++) {
      var sp = rows[i].querySelector('span');
      if (sp && sp.textContent === label) { rows[i].click(); break; }
    }
  };

  function alertFor(cid, d) {
    if (inRoom === cid && !document.hidden) { markSeen(cid); refresh(); return; }
    var mode = lsGet('secret') === '1' ? 'secret' : 'normal';
    var n = window.getNotifSettings ? window.getNotifSettings(mode) : { on: true, title: '{name}', body: '{message}' };
    if (n.on === false) return;
    var nm = names[cid] || 'New message';
    function fill(x) { return String(x || '').replace(/\{name\}/g, nm).replace(/\{message\}/g, d.text || ''); }
    var t = fill(n.title), b = fill(n.body);
    beep();
    try { if (navigator.vibrate) navigator.vibrate([60, 40, 60]); } catch (e) {}
    banner(t || b || 'New message', t ? b : '', cid);
  }

  function watch(cid) {
    if (subs[cid]) return;
    var seen = getSeen(cid);
    if (!seen) { seen = Date.now(); setSeen(cid, seen); }
    msgs[cid] = {};
    first[cid] = true;
    subs[cid] = db.collection('chats').doc(cid).collection('messages')
      .where('t', '>', firebase.firestore.Timestamp.fromMillis(seen))
      .orderBy('t').limit(200)
      .onSnapshot(function (snap) {
        var fresh = [];
        snap.docChanges().forEach(function (c) {
          if (c.type === 'removed') { delete msgs[cid][c.doc.id]; return; }
          var d = c.doc.data();
          if (!d.t || !d.t.toMillis) return;
          var isNew = !msgs[cid][c.doc.id];
          msgs[cid][c.doc.id] = { from: d.from, text: d.text, t: d.t.toMillis() };
          if (isNew && !first[cid] && d.from !== me) fresh.push(d);
        });
        first[cid] = false;
        if (inRoom === cid && !document.hidden) markSeen(cid);
        refresh();
        fresh.forEach(function (d) { alertFor(cid, d); });
      }, console.error);
  }

  /* track which chat is open */
  var origShow = window.show;
  window.show = function (id) {
    var prev = inRoom;
    origShow(id);
    if (id === 'room') {
      inRoom = labels[$('rTitle').textContent] || null;
      if (inRoom) markSeen(inRoom);
    } else {
      if (prev) markSeen(prev);
      inRoom = null;
    }
    refresh();
  };
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && inRoom) { markSeen(inRoom); refresh(); }
  });
  new MutationObserver(paintBadges).observe($('chats'), { childList: true });

  auth.onAuthStateChanged(function (u) {
    if (stopChats) stopChats();
    stopChats = null;
    Object.keys(subs).forEach(function (c) { subs[c](); });
    subs = {}; msgs = {}; first = {}; names = {}; labels = {}; inRoom = null;
    me = u ? u.uid : null;
    document.title = base;
    if (!u) return;
    stopChats = db.collection('chats').where('members', 'array-contains', u.uid).onSnapshot(function (snap) {
      var ids = {};
      labels = {};
      snap.forEach(function (d) {
        var c = d.data();
        var other = c.members.find(function (x) { return x !== u.uid; });
        var nm = (c.names && c.names[other]) || '?';
        names[d.id] = nm;
        labels['@' + nm] = d.id;
        ids[d.id] = 1;
        watch(d.id);
      });
      Object.keys(subs).forEach(function (c) {
        if (!ids[c]) { subs[c](); delete subs[c]; delete msgs[c]; }
      });
      refresh();
    }, console.error);
  });
})();
