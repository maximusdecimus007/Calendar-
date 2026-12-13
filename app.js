const firebaseConfig = { apiKey: "AIzaSyDxFXHoMrvULeh-VT1KtiOJwCb8x98r2GQ", authDomain: "calendar-app-c61c3.firebaseapp.com", projectId: "calendar-app-c61c3", storageBucket: "calendar-app-c61c3.firebasestorage.app", messagingSenderId: "662996683826", appId: "1:662996683826:web:34f872fb2c01cc52f8c02b" };
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth(), db = firebase.firestore();
const $ = id => document.getElementById(id);
let mode = 'login', slide = 0, busy = false, seen = false;
try { seen = !!localStorage.getItem('seen'); } catch (e) {}

function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
}

function setSlide(n) {
  slide = n;
  document.querySelectorAll('.slide').forEach((s, i) => s.classList.toggle('on', i === n));
  document.querySelectorAll('#dots i').forEach((d, i) => d.classList.toggle('on', i === n));
  $('nextBtn').textContent = n === 2 ? 'Get started' : 'Next';
}
function done() {
  seen = true;
  try { localStorage.setItem('seen', '1'); } catch (e) {}
  show('auth');
}
$('nextBtn').onclick = () => (slide < 2 ? setSlide(slide + 1) : done());
$('skipBtn').onclick = done;

function setMode(m) {
  mode = m;
  const up = m === 'signup';
  $('username').hidden = !up;
  $('authTitle').textContent = up ? 'Create account' : 'Log in';
  $('goBtn').textContent = up ? 'Sign up' : 'Log in';
  $('toggle').textContent = up ? 'Have an account? Log in' : 'New here? Sign up';
  $('err').textContent = '';
}
$('toggle').onclick = () => setMode(mode === 'login' ? 'signup' : 'login');

function nice(er) {
  const m = {
    'auth/email-already-in-use': 'That email already has an account',
    'auth/invalid-email': 'Check your email address',
    'auth/weak-password': 'Password needs 6+ characters',
    'auth/invalid-credential': 'Wrong email or password',
    'auth/user-not-found': 'Wrong email or password',
    'auth/wrong-password': 'Wrong email or password',
    'auth/network-request-failed': 'No internet connection',
    'auth/too-many-requests': 'Too many tries, wait a bit'
  };
  return m[er.code] || er.message || 'Something went wrong';
}

async function signUp(name, email, pass) {
  if (!/^[a-z0-9_.]{3,20}$/.test(name)) throw { message: 'Username: 3-20 letters, numbers, _ or .' };
  const u = (await auth.createUserWithEmailAndPassword(email, pass)).user;
  try {
    await db.runTransaction(async t => {
      const ref = db.collection('usernames').doc(name);
      if ((await t.get(ref)).exists) throw { message: 'That username is taken' };
      t.set(ref, { uid: u.uid });
      t.set(db.collection('users').doc(u.uid), {
        username: name,
        email: email,
        created: firebase.firestore.FieldValue.serverTimestamp()
      });
    });
    u.sendEmailVerification().catch(() => {});
  } catch (er) {
    await u.delete().catch(() => {});
    throw er;
  }
}

$('form').onsubmit = async e => {
  e.preventDefault();
  const email = $('email').value.trim(), pass = $('pass').value;
  const name = $('username').value.trim().toLowerCase();
  $('goBtn').disabled = true;
  $('err').textContent = '';
  busy = true;
  try {
    if (mode === 'login') await auth.signInWithEmailAndPassword(email, pass);
    else await signUp(name, email, pass);
  } catch (er) {
    $('err').textContent = nice(er);
  }
  busy = false;
  $('goBtn').disabled = false;
  route(auth.currentUser);
};

async function route(user) {
  if (!user) return show(seen ? 'auth' : 'welcome');
  let name = '';
  try {
    const d = await db.collection('users').doc(user.uid).get();
    if (d.exists) name = d.data().username;
  } catch (e) {}
  $('hello').textContent = name ? 'Hi @' + name : 'Hi';
  show('home');
}

$('out').onclick = () => auth.signOut();
auth.onAuthStateChanged(u => { if (!busy) route(u); });
