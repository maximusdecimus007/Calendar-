(function () {
  const css = `
#home{justify-content:flex-start;overflow-y:auto}
#home h1{margin-top:8px;text-align:left}
#home h2{font-size:14px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;margin:22px 0 4px;text-align:left}
.row{display:flex;align-items:center;gap:8px;background:var(--in);border-radius:14px;padding:12px 14px;margin-top:8px}
.row span{flex:1;text-align:left;font-size:17px;font-weight:500}
.row button{color:var(--blue);font-weight:600;padding:6px 8px}
.note{margin-top:10px;font-size:15px}
#home .empty{margin:14px 0}`;
  const st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  $('home').innerHTML = `
    <h1>Chats</h1>
    <p id="hello"></p>
    <input id="q" placeholder="Search username" autocapitalize="none" autocorrect="off">
    <div id="found"></div>
    <h2 id="reqH" hidden>Requests</h2>
    <div id="reqs"></div>
    <h2>Your chats</h2>
    <div id="chats"></div>
    <button id="out" class="link">Sign out</button>`;
  $('out').onclick = () => auth.signOut();

  let me = null, unsubs = [], myChats = {}, t;
  const stamp = () => firebase.firestore.FieldValue.serverTimestamp();

  function say(m) {
    const box = $('found');
    box.innerHTML = '';
    const p = document.createElement('p');
    p.className = 'note';
    p.textContent = m;
    box.appendChild(p);
  }

  function row(box, label, actions) {
    const d = document.createElement('div');
    d.className = 'row';
    const s = document.createElement('span');
    s.textContent = label;
    d.appendChild(s);
    actions.forEach(a => {
      const b = document.createElement('button');
      b.textContent = a[0];
      b.onclick = () => {
        b.disabled = true;
        Promise.resolve(a[1]()).catch(e => say(e.message || 'Something went wrong'));
      };
      d.appendChild(b);
    });
    box.appendChild(d);
  }

  $('q').oninput = () => { clearTimeout(t); t = setTimeout(search, 400); };

  async function search() {
    const name = $('q').value.trim().toLowerCase().replace(/^@/, '');
    $('found').innerHTML = '';
    if (!name || !me) return;
    if (name === me.name) return say('That is you');
    const s = await db.collection('usernames').doc(name).get().catch(() => null);
    if (!s || !s.exists) return say('No user @' + name);
    const uid = s.data().uid;
    row($('found'), '@' + name, [['Send request', () => sendReq(uid, name)]]);
  }

  async function sendReq(uid, name) {
    const cid = [me.uid, uid].sort().join('_');
    if (myChats[cid]) return say('You are already connected');
    await db.collection('requests').doc(me.uid + '_' + uid).set({
      from: me.uid, fromName: me.name, to: uid, toName: name,
      status: 'pending', created: stamp()
    });
    say('Request sent to @' + name);
  }

  async function accept(r) {
    const cid = [r.from, r.to].sort().join('_');
    const names = {};
    names[r.from] = r.fromName;
    names[r.to] = r.toName;
    const b = db.batch();
    b.set(db.collection('chats').doc(cid), { members: [r.from, r.to], names: names, created: stamp() });
    b.update(db.collection('requests').doc(r.id), { status: 'accepted' });
    await b.commit();
  }

  async function decline(r) {
    await db.collection('requests').doc(r.id).update({ status: 'declined' });
  }

  function showReqs(snap) {
    const box = $('reqs');
    box.innerHTML = '';
    $('reqH').hidden = snap.empty;
    snap.forEach(d => {
      const r = Object.assign({ id: d.id }, d.data());
      row(box, '@' + r.fromName, [['Accept', () => accept(r)], ['Decline', () => decline(r)]]);
    });
  }

  function showChats(snap) {
    const box = $('chats');
    box.innerHTML = '';
    myChats = {};
    snap.forEach(d => {
      const c = d.data();
      myChats[d.id] = 1;
      const other = c.members.find(x => x !== me.uid);
      row(box, '@' + ((c.names && c.names[other]) || '?'), []);
    });
    if (snap.empty) box.innerHTML = '<p class="empty">No chats yet. Search a username above.</p>';
  }

  function listen() {
    unsubs.push(db.collection('chats').where('members', 'array-contains', me.uid).onSnapshot(showChats, console.error));
    unsubs.push(db.collection('requests').where('to', '==', me.uid).where('status', '==', 'pending').onSnapshot(showReqs, console.error));
  }

  auth.onAuthStateChanged(async u => {
    unsubs.forEach(f => f());
    unsubs = [];
    me = null;
    if (!u) return;
    let d = null;
    for (let i = 0; i < 6 && !d; i++) {
      const s = await db.collection('users').doc(u.uid).get().catch(() => null);
      if (s && s.exists) d = s.data();
      else await new Promise(r => setTimeout(r, 500));
    }
    if (!d) return;
    me = { uid: u.uid, name: d.username };
    listen();
  });
})();
