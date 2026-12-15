(function () {
  var me = null, cid = null, replyTo = null;
  var hidden = {};
  var st = document.createElement('style');
  st.textContent = `
#room{position:absolute}
#room #msgs{padding:12px 12px 6px}
.mw{display:flex;flex-direction:column;max-width:78%;transition:transform .15s}
.mw.me{align-self:flex-end;align-items:flex-end}
.mw.them{align-self:flex-start;align-items:flex-start}
.mw .m{max-width:100%}
.mt{font-size:11px;color:var(--muted);margin:2px 6px 0}
.rq{border-left:3px solid rgba(255,255,255,.7);padding:2px 8px;margin-bottom:5px;font-size:13px;opacity:.85;border-radius:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}
.rx{display:flex;gap:4px;margin:-6px 8px 0;position:relative;z-index:1}
.rx span{background:#1c1c22;border:1px solid var(--line);border-radius:12px;padding:1px 7px;font-size:13px}
.rx span.mine{border-color:var(--blue)}
.rbar{display:flex;align-items:center;gap:10px;padding:8px 14px;border-top:1px solid var(--line);flex:none;text-align:left;width:100%}
.rbar div{flex:1;border-left:3px solid var(--blue);padding-left:10px;overflow:hidden}
.rbar b{display:block;font-size:13px;color:#a9a9ff}
.rbar span{font-size:14px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}
.rbar button{color:var(--muted);font-size:20px;padding:4px 8px}
.mov{position:fixed;inset:0;z-index:300;background:rgba(0,0,0,.45);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px}
.mov .em{display:flex;gap:6px;background:#1c1c22;border:1px solid var(--line);border-radius:30px;padding:8px 10px}
.mov .em button{font-size:26px;padding:4px 6px;border-radius:50%}
.mov .em button.on{background:rgba(10,132,255,.35)}
.mov .mn{background:#1c1c22;border:1px solid var(--line);border-radius:16px;min-width:230px;overflow:hidden}
.mov .mn button{display:block;width:100%;text-align:left;padding:14px 18px;font-size:17px;border-bottom:1px solid var(--line)}
.mov .mn button:last-child{border-bottom:0}
.mov .mn .red{color:#ff6b6b}
#dots3{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:var(--in);border:1px solid var(--line);color:#fff;padding:0;margin-left:auto}
#hidePill{position:fixed;top:calc(env(safe-area-inset-top) + 6px);left:50%;transform:translateX(-50%);z-index:90;width:46px;height:5px;border-radius:3px;background:rgba(255,255,255,.4);padding:0}
#hidePill::after{content:"";position:absolute;inset:-12px -14px}`;
  document.head.appendChild(st);

  var EMO = ['❤️', '👍', '😂', '😮', '😢', '🙏'];
  var T = firebase.firestore.FieldValue;
  function msgs() { return db.collection('chats').doc(cid).collection('messages'); }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function loadHidden() { try { hidden = JSON.parse(lsGet('hid_' + me + '_' + cid) || '{}'); } catch (e) { hidden = {}; } }
  function saveHidden() { lsSet('hid_' + me + '_' + cid, JSON.stringify(hidden)); }
  function clock(ts) {
    if (!ts || !ts.toDate) return '';
    return ts.toDate().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }

  /* three dots + menu */
  var head = document.querySelector('#room .rhead');
  var dots = document.createElement('button');
  dots.id = 'dots3';
  dots.type = 'button';
  dots.innerHTML = '<svg width="20" height="20" viewBox="0 0 22 22" fill="currentColor"><circle cx="4" cy="11" r="2"/><circle cx="11" cy="11" r="2"/><circle cx="18" cy="11" r="2"/></svg>';
  head.appendChild(dots);

  function sheet(build) {
    var o = document.createElement('div');
    o.className = 'mov';
    o.onclick = function (e) { if (e.target === o) o.remove(); };
    build(o);
    document.body.appendChild(o);
    return o;
  }
  function menu(o, items) {
    var mn = document.createElement('div');
    mn.className = 'mn';
    items.forEach(function (it) {
      var b = document.createElement('button');
      b.textContent = it[0];
      if (it[2]) b.className = 'red';
      b.onclick = function () { o.remove(); it[1](); };
      mn.appendChild(b);
    });
    o.appendChild(mn);
  }

  dots.onclick = function () {
    sheet(function (o) {
      menu(o, [
        ['Clear chat for me', function () { clearMe(); }],
        ['Clear chat for both', function () {
          if (confirm('Clear this chat for everyone? This cannot be undone.')) clearBoth();
        }, 1]
      ]);
    });
  };
  function clearMe() {
    msgs().get().then(function (s) {
      s.forEach(function (d) { hidden[d.id] = 1; });
      saveHidden();
      redraw();
    });
  }
  function clearBoth() {
    msgs().get().then(function (s) {
      var b = db.batch(), n = 0;
      s.forEach(function (d) { b.delete(d.ref); n++; });
      return n ? b.commit() : null;
    }).catch(function (e) { alert(e.message); });
  }

  /* reply bar */
  var rbar = document.createElement('div');
  rbar.className = 'rbar';
  rbar.hidden = true;
  rbar.innerHTML = '<div><b></b><span></span></div><button type="button">✕</button>';
  $('room').insertBefore(rbar, $('rForm'));
  rbar.querySelector('button').onclick = function () { setReply(null); };
  function setReply(r) {
    replyTo = r;
    rbar.hidden = !r;
    if (r) {
      rbar.querySelector('b').textContent = r.mine ? 'You' : $('rTitle').textContent.replace(/^@/, '');
      rbar.querySelector('span').textContent = r.text;
      $('rIn').focus();
    }
  }

  /* send with reply: capture before messages.js sends */
  $('rForm').addEventListener('submit', function (e) {
    var text = $('rIn').value.trim();
    if (!text || !cid) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    $('rIn').value = '';
    $('rIn').focus();
    var data = { from: me, text: text, t: T.serverTimestamp() };
    if (replyTo) data.reply = { id: replyTo.id, text: replyTo.text.slice(0, 80), mine: replyTo.mine };
    setReply(null);
    msgs().add(data).catch(function (err) { alert(err.message); });
  }, true);

  /* actions on a message */
  function actions(id, d, mine) {
    sheet(function (o) {
      var em = document.createElement('div');
      em.className = 'em';
      var cur = d.reactions && d.reactions[me];
      EMO.forEach(function (x) {
        var b = document.createElement('button');
        b.textContent = x;
        if (cur === x) b.className = 'on';
        b.onclick = function () {
          o.remove();
          var up = {};
          up['reactions.' + me] = cur === x ? T.delete() : x;
          msgs().doc(id).update(up).catch(function (e) { alert(e.message); });
        };
        em.appendChild(b);
      });
      o.appendChild(em);
      var items = [
        ['Reply', function () { setReply({ id: id, text: d.text, mine: mine }); }],
        ['Copy', function () { try { navigator.clipboard.writeText(d.text); } catch (e) {} }],
        ['Delete for me', function () { hidden[id] = 1; saveHidden(); redraw(); }]
      ];
      if (mine) items.push(['Delete for everyone', function () {
        msgs().doc(id).delete().catch(function (e) { alert(e.message); });
      }, 1]);
      menu(o, items);
    });
  }

  /* redraw messages */
  var lastSnap = null, unsub = null;
  function redraw() { if (lastSnap) render(lastSnap); }
  function render(snap) {
    lastSnap = snap;
    var box = $('msgs'), keep = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
    box.innerHTML = '';
    snap.docs.slice().reverse().forEach(function (doc) {
      if (hidden[doc.id]) return;
      var d = doc.data(), mine = d.from === me;
      var w = document.createElement('div');
      w.className = 'mw ' + (mine ? 'me' : 'them');
      var m = document.createElement('div');
      m.className = 'm ' + (mine ? 'me' : 'them');
      if (d.reply) {
        var q = document.createElement('div');
        q.className = 'rq';
        q.textContent = d.reply.text;
        m.appendChild(q);
      }
      var tx = document.createElement('span');
      tx.textContent = d.text;
      m.appendChild(tx);
      w.appendChild(m);
      var rx = d.reactions ? Object.keys(d.reactions) : [];
      if (rx.length) {
        var r = document.createElement('div');
        r.className = 'rx';
        var count = {};
        rx.forEach(function (u) { count[d.reactions[u]] = (count[d.reactions[u]] || 0) + 1; });
        Object.keys(count).forEach(function (e) {
          var s = document.createElement('span');
          s.textContent = e + (count[e] > 1 ? ' ' + count[e] : '');
          if (d.reactions[me] === e) s.className = 'mine';
          r.appendChild(s);
        });
        w.appendChild(r);
      }
      var tm = document.createElement('div');
      tm.className = 'mt';
      tm.textContent = clock(d.t);
      w.appendChild(tm);
      gesture(w, doc.id, d, mine);
      box.appendChild(w);
    });
    if (keep) box.scrollTop = box.scrollHeight;
  }

  /* long press + swipe */
  function gesture(w, id, d, mine) {
    var x0 = 0, y0 = 0, dx = 0, timer = null, moved = false;
    w.addEventListener('touchstart', function (e) {
      var t = e.touches[0];
      x0 = t.clientX; y0 = t.clientY; dx = 0; moved = false;
      timer = setTimeout(function () {
        timer = null;
        try { if (navigator.vibrate) navigator.vibrate(15); } catch (er) {}
        actions(id, d, mine);
      }, 450);
    }, { passive: true });
    w.addEventListener('touchmove', function (e) {
      var t = e.touches[0];
      dx = t.clientX - x0;
      var dy = t.clientY - y0;
      if (Math.abs(dx) > 8 || Math.abs(dy) > 8) { clearTimeout(timer); timer = null; }
      if (Math.abs(dy) > Math.abs(dx)) return;
      moved = true;
      w.style.transform = 'translateX(' + Math.max(-70, Math.min(70, dx)) + 'px)';
    }, { passive: true });
    w.addEventListener('touchend', function () {
      clearTimeout(timer);
      w.style.transform = '';
      if (moved && Math.abs(dx) > 55) setReply({ id: id, text: d.text, mine: mine });
    });
    w.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  /* take over the message list for the open chat */
  function listen() {
    if (unsub) unsub();
    lastSnap = null;
    unsub = msgs().orderBy('t', 'desc').limit(200).onSnapshot(render, console.error);
  }
  var origShow = window.show;
  window.show = function (id) {
    origShow(id);
    if (id === 'room') {
      var label = $('rTitle').textContent;
      cid = null;
      db.collection('chats').where('members', 'array-contains', me).get().then(function (s) {
        s.forEach(function (d) {
          var c = d.data(), other = c.members.find(function (x) { return x !== me; });
          if ('@' + ((c.names && c.names[other]) || '?') === label) cid = d.id;
        });
        if (!cid) return;
        loadHidden();
        setReply(null);
        listen();
      });
    } else if (id !== 'room') {
      if (unsub) unsub();
      unsub = null; cid = null; lastSnap = null;
    }
  };

  /* hide pill at top center, replaces the round button */
  setInterval(function () {
    if (window.top === window) return;
  }, 5000);

  /* phone back button steps back one screen */
  var parentOf = { room: 'home', settings: 'home', sProfile: 'settings', sNotif: 'settings', sCustom: 'sNotif', sEdit: 'sCustom' };
  var prevShow = window.show;
  function currentScreen() {
    var s = document.querySelector('.screen.on');
    return s ? s.id : null;
  }
  window.show = function (id) {
    prevShow(id);
    var top = history.state && history.state.nova;
    if (id !== 'home' && id !== 'welcome' && id !== 'auth' && !top) history.pushState({ nova: 1 }, '');
  };
  window.addEventListener('popstate', function () {
    var cur = currentScreen();
    if (parentOf[cur]) prevShow(parentOf[cur]);
  });

  auth.onAuthStateChanged(function (u) { me = u ? u.uid : null; });
})();
