// Shared sign-in for the 67 Broadway pages. The pages hold no deal content:
// everything private comes from the API after an emailed code proves who you are.
const API = 'https://vps.mike-wolf.com/67-broadway';
const store = {
  get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} }
};
async function api(path, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  const t = store.get('b67.token'); if (t) headers.authorization = 'Bearer ' + t;
  if (opts.json !== undefined) { headers['content-type'] = 'application/json'; opts.body = JSON.stringify(opts.json); }
  const r = await fetch(API + path, { method: opts.method || (opts.body ? 'POST' : 'GET'), headers, body: opts.body, signal: opts.signal });
  if (r.status === 401 && !path.startsWith('/auth/')) { store.set('b67.token', null); throw Object.assign(new Error('signed out'), { status: 401 }); }
  if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { status: r.status });
  return opts.raw ? r : r.json();
}
// Resolves with {email, admin} once the visitor is signed in, drawing the sign-in form if needed.
function signIn(box) {
  return new Promise(resolve => {
    const check = () => api('/me').then(resolve, () => draw());
    function draw(step = 'email', email = store.get('b67.email') || '', msg = '') {
      box.hidden = false;
      box.innerHTML = step === 'email' ? `
        <h1>Sign in</h1>
        <p>These pages are private. Enter your email address and we'll send you a six-digit code.</p>
        <form id="f"><label for="em">Email</label><input id="em" type="email" autocomplete="email" required>
        <button>Send code</button></form><p class="msg" id="msg"></p>` : `
        <h1>Check your email</h1>
        <p>If <b id="who"></b> has access, a code is on its way. It can take a minute to arrive.</p>
        <form id="f"><label for="cd">Code</label><input id="cd" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required>
        <button>Sign in</button></form><p class="msg" id="msg"></p><p><a href="#" id="back">Use a different address</a></p>`;
      box.querySelector('#msg').textContent = msg;
      if (step === 'email') { box.querySelector('#em').value = email; box.querySelector('#em').focus(); }
      else { box.querySelector('#who').textContent = email; box.querySelector('#cd').focus(); box.querySelector('#back').onclick = e => { e.preventDefault(); draw('email', email); }; }
      box.querySelector('#f').onsubmit = async e => {
        e.preventDefault();
        const b = box.querySelector('button'); b.disabled = true;
        try {
          if (step === 'email') {
            const em = box.querySelector('#em').value.trim().toLowerCase();
            store.set('b67.email', em);
            await api('/auth/request', { json: { email: em } });
            draw('code', em);
          } else {
            const r = await api('/auth/verify', { json: { email, code: box.querySelector('#cd').value } });
            store.set('b67.token', r.token);
            box.hidden = true; box.innerHTML = '';
            check();
          }
        } catch (err) {
          b.disabled = false;
          box.querySelector('#msg').textContent = step === 'email' ? 'Couldn’t send the code. Check your connection and try again.' : 'That code didn’t work. Check it, or go back and ask for a new one.';
        }
      };
    }
    if (store.get('b67.token')) check(); else draw();
  });
}
function signOut() { store.set('b67.token', null); location.reload(); }
