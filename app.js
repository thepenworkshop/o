const cfg = window.NIB_CONFIG || {};
const db = cfg.supabaseUrl && cfg.supabaseKey && window.supabase
  ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey) : null;
const STATUSES = ['Received', 'Inspecting', 'Estimate sent', 'In repair', 'Ready', 'Completed'];
const $ = (s) => document.querySelector(s);
const OFFLINE = 'Accounts are not available yet. Please try again later.';
const EMAIL_SETUP = 'Email delivery needs recipient activation. Open the first FormSubmit verification email in the studio inbox and confirm it.';
const hashError = new URLSearchParams(location.hash.slice(1)).get('error_description');

function say(el, text, ok) {
  el.textContent = text;
  el.className = 'status ' + (ok ? 'success' : 'error');
  el.hidden = false;
}
async function session() {
  return db ? (await db.auth.getSession()).data.session : null;
}
function check({ error, data }) {
  if (error) throw error;
  return data;
}
function matching(d) {
  if (d.password !== d.confirm) throw new Error('The passwords do not match.');
}
function onSubmit(id, handler) {
  const form = $(id);
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const button = form.querySelector('[type=submit]');
    const out = form.querySelector('.status');
    const label = button.textContent;
    out.hidden = true;
    button.disabled = true;
    button.textContent = id === '#repairForm' ? 'Sending Request...' : 'Please wait...';
    try { await handler(Object.fromEntries(new FormData(form)), out, form); }
    catch (err) { say(out, err.message || 'Something went wrong. Please try again.'); }
    button.disabled = false;
    button.textContent = label;
  });
}
function needDb() { if (!db) throw new Error(OFFLINE); }

// Log in, sign up, reset
document.querySelectorAll('[data-tab]').forEach((tab) => tab.addEventListener('click', () => {
  document.querySelectorAll('[data-tab]').forEach((t) => {
    t.setAttribute('aria-pressed', t === tab);
    $('#' + t.dataset.tab).hidden = t !== tab;
  });
}));
onSubmit('#loginForm', async ({ email, password }) => {
  needDb();
  check(await db.auth.signInWithPassword({ email, password }));
  location.href = 'account.html';
});
onSubmit('#signupForm', async (d, out, form) => {
  needDb();
  matching(d);
  const data = check(await db.auth.signUp({ email: d.email, password: d.password,
    options: { data: { full_name: d.full_name }, emailRedirectTo: new URL('account.html', location.href).href } }));
  if (data.session) { location.href = 'account.html'; return; }
  form.reset();
  say(out, 'Check your email for a link to confirm your account.', true);
});
onSubmit('#resetForm', async ({ email }, out) => {
  needDb();
  check(await db.auth.resetPasswordForEmail(email, { redirectTo: new URL('account.html', location.href).href }));
  say(out, 'If an account exists for that email, a reset link is on its way.', true);
});
onSubmit('#passwordForm', async (d, out, form) => {
  matching(d);
  check(await db.auth.updateUser({ password: d.password }));
  form.reset();
  say(out, 'Password saved.', true);
});

// Repair request
onSubmit('#repairForm', async (d, out, form) => {
  if (d.botcheck) return;
  d.service = new FormData(form).getAll('service').join(', ') || 'Please inspect';
  d.pen = `${d.brand} ${d.model}`.trim();
  const note = d.notes ? `\nNotes: ${d.notes}` : '';
  const user = (await session().catch(() => null))?.user;
  let saved = false, sent = false;
  if (db) {
    const { name, email, pen, service, problem } = d;
    saved = !(await db.from('repair_requests').insert({ name, email, pen, service, problem: problem + note + `\nContact: ${d.contact}` })).error;
  }
  if (cfg.repairInbox) {
    const payload = {
      name: d.name,
      email: d.email,
      _replyto: d.email,
      pen: d.pen || 'Not specified',
      service: d.service,
      problem: d.problem,
      notes: d.notes || 'None',
      preferred_contact: d.contact,
      submitted: new Date().toLocaleString(),
      _subject: 'New Repair Request | Nib & Co.',
      _template: 'table',
      _captcha: 'true'
    };
    try {
      const res = await fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload)
      });
      const result = await res.json();
      sent = res.ok && String(result.success) === 'true';
    } catch (e) { /* handled below */ }
  }
  if (!saved && !sent) throw new Error('The request could not be sent. Check your connection and try again. If this is the first submission, the inbox owner must activate FormSubmit from its verification email.');
  form.reset();
  say(out, user && saved ? 'Your request is saved. You can follow it under My account.' : sent ? `Your repair request has been sent. We will reply to ${d.email}.` : 'Your request is saved, but the email alert failed. Please also email se303.op.2013@gmail.com.', true);
});

// Page setup
(async () => {
  const user = (await session())?.user;
  if (user) document.querySelectorAll('[data-account]').forEach((a) => {
    a.textContent = 'My account';
    a.href = 'account.html';
  });
  const repair = $('#repairForm');
  if (repair) repair.elements._replyto.value = '';
  if (repair && user) {
    repair.elements.email.value = user.email;
    repair.elements.name.value = user.user_metadata.full_name || '';
  }
  if ($('#loginForm')) {
    if (user) location.replace('account.html');
    else if (!db) say($('#pageStatus'), OFFLINE);
    else if (location.search.includes('expired')) say($('#pageStatus'), 'That link has expired. Request a new one.');
  }
  if (!$('#account')) return;
  if (!db) return say($('#pageStatus'), OFFLINE);
  if (!user) return location.replace('login.html' + (hashError ? '?expired' : ''));
  $('#account').hidden = false;
  $('#welcome').textContent = 'Welcome, ' + (user.user_metadata.full_name || user.email);
  $('#signOut').addEventListener('click', async () => {
    await db.auth.signOut();
    location.href = './';
  });
  const { data, error } = await db.from('repair_requests').select('*').eq('user_id', user.id).order('created_at', { ascending: false });
  const list = $('#requests');
  if (error) list.textContent = 'Your requests could not be loaded. Refresh to try again.';
  else if (!data.length) list.textContent = 'No repair requests yet. Send one and it will appear here.';
  else data.forEach((r) => {
    const card = document.createElement('div');
    card.className = 'request';
    card.textContent = `${r.pen || 'Fountain pen'}, ${r.service}. Status: ${r.status}. Sent ${new Date(r.created_at).toLocaleDateString()}. ${r.problem}`;
    if (r.reply) card.append(`\n\nStudio reply: ${r.reply}`);
    const bar = document.createElement('progress');
    bar.max = STATUSES.length;
    bar.value = STATUSES.indexOf(r.status) + 1;
    card.prepend(bar);
    list.append(card);
  });
})();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

// Catalogue: filters, model search, selected services
const all = (s) => document.querySelectorAll(s);
all('[data-filter]').forEach((b) => b.addEventListener('click', () => {
  all('[data-filter]').forEach((btn) => btn.setAttribute('aria-pressed', btn === b));
  all('[data-cat]').forEach((c) => {
    c.hidden = b.dataset.filter !== 'All' && c.dataset.cat !== b.dataset.filter;
  });
}));
$('#search')?.addEventListener('input', (e) => all('[data-model]').forEach((m) => {
  m.hidden = !m.dataset.model.toLowerCase().includes(e.target.value.toLowerCase());
}));
all('[data-model]').forEach((m) => m.addEventListener('click', () => {
  $('#repairForm').elements.brand.value = m.dataset.model.split(' ')[0];
  $('#repairForm').elements.model.value = m.dataset.model.split(' ').slice(1).join(' ');
  $('#booking').scrollIntoView();
}));
function showPicked() {
  const names = [...all('[name=service]:checked')].map((i) => i.value);
  if ($('#picked')) $('#picked').textContent = names.length ? 'Selected: ' + names.join(', ') : 'No services selected. We will inspect and advise.';
}
document.addEventListener('change', showPicked);
$('#repairForm')?.addEventListener('reset', () => setTimeout(showPicked));

// Mobile menu; hide log in until accounts are configured
const bar = document.querySelector('.topbar'), menu = document.createElement('button');
menu.className = 'menu'; menu.type = 'button'; menu.textContent = 'Menu';
menu.setAttribute('aria-expanded', 'false');
const toggle = (open) => { bar.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); };
menu.onclick = () => toggle(!bar.classList.contains('open'));
bar.querySelector('nav').addEventListener('click', () => toggle(false));
bar.insertBefore(menu, bar.querySelector('nav')); bar.classList.add('js');
if (!db) all('[data-account]').forEach((l) => { l.hidden = true; });
