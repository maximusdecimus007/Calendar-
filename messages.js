(function () {
  const css = `
#room{padding:0;justify-content:flex-start}
#room>*{max-width:none}
.rhead{display:flex;align-items:center;gap:10px;padding:10px 12px;padding-top:calc(env(safe-area-inset-top) + 10px);border-bottom:.5px solid var(--in);flex:none}
.rhead button{color:var(--blue);font-size:30px;line-height:1;padding:0 8px}
.rhead b{font-size:17px}
#msgs{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:6px;text-align:left}
.m{max-width:78%;padding:9px 13px;border-radius:18px;font-size:16px;line-height:1.3;word-wrap:break-word;white-space:pre-wrap}
.m.me{align-self:flex-end;background:var(--blue);color:#fff}
.m.them{align-self:flex-start;background:var(--in)}
#rForm{display:flex;gap:8px;align-items:center;padding:8px 12px calc(env(safe-area-inset-bottom) + 8px);flex:none}
#rForm input{flex:1;min-width:0;margin:0;border-radius:22px;padding:11px 16px}
#rForm button{color:var(--blue);font-weight:600;font-size:17px;padding:0 6px}
#chats .row{cursor:pointer}`;
  const st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  const room = document.createElement('section');
  room.id = 'room';
  room.className = 'screen';
  room.innerHTML = `
    <div class="rhead"><button id="rBack" type="button">‹</button><b id="rTitle"></b></div>
    <div id="msgs"></div>
    <form id="rForm"><input id="rIn" placeholder="Message" autocomplete="off" maxlength="2000"><button type="submit">Send</button></form>`;
  $('app').appendChild(room);

  let me = null, map = {}, stopChats = null, stopMsgs = null, cur = null;

  function render(snap) {
    const box = $('msgs');
    box.innerHTML = '';
    snap.docs.slice().reverse().forEach(d => {
      const m = d.data();
      const div = document.createElement('div');
      div.className = 'm ' + (m.from === me ? 'me' : 'them');
      div.textContent = m.text;
      box.appendChild(div);
    });
    box.scrollTop = box.scrollHeight;
  }

  function open(cid, label) {
    cur = cid;
    $('rTitle').textContent = label;
    $('msgs').innerHTML = '';
    show('room');
    if (stopMsgs) stopMsgs();
    stopMsgs = db.collection('chats').doc(cid).collection('messages')
      .orderBy('t', 'desc').limit(200).onSnapshot(render, console.error);
  }

  function close() {
    if (stopMsgs) stopMsgs();
    stopMsgs = null;
    cur = null;
    show('home');
  }

  $('rBack').onclick = close;

  $('rForm').onsubmit = e => {
    e.preventDefault();
    const text = $('rIn').value.trim();
    if (!text || !cur) return;
    $('rIn').value = '';
    $('rIn').focus();
    db.collection('chats').doc(cur).collection('messages').add({
      from: me,
      text: text,
      t: firebase.firestore.FieldValue.serverTimestamp()
    }).catch(err => alert(err.message));
  };

  $('chats').addEventListener('click', e => {
    const r = e.target.closest('.row');
    if (!r) return;
    const label = r.querySelector('span').textContent;
    if (map[label]) open(map[label], label);
  });

  auth.onAuthStateChanged(u => {
    if (stopChats) stopChats();
    if (stopMsgs) stopMsgs();
    stopChats = stopMsgs = null;
    map = {};
    me = u ? u.uid : null;
    cur = null;
    if (!u) return;
    stopChats = db.collection('chats').where('members', 'array-contains', u.uid).onSnapshot(snap => {
      map = {};
      snap.forEach(d => {
        const c = d.data();
        const other = c.members.find(x => x !== u.uid);
        map['@' + ((c.names && c.names[other]) || '?')] = d.id;
      });
    }, console.error);
  });
})();
