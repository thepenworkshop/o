(async () => {
  const note = $('#pageStatus');
  if (!db) return say(note, OFFLINE);
  if (!(await session())) return location.replace('login.html');
  if (!(await db.rpc('is_admin')).data) return say(note, 'This page is for studio staff only.');
  const { data, error } = await db.from('repair_requests').select('*').order('created_at', { ascending: false });
  if (error) return say(note, 'Orders could not be loaded.');
  const make = (tag, props) => Object.assign(document.createElement(tag), props);
  STATUSES.forEach((s) => $('#filter').add(new Option(s)));
  const cards = data.map((r) => {
    const card = make('div', { className: 'request' });
    const status = make('select', { ariaLabel: 'Status' });
    STATUSES.forEach((s) => status.add(new Option(s)));
    status.value = r.status;
    const text = make('textarea', { placeholder: 'Write your reply to the customer', value: r.reply || '' });
    const out = make('p', { className: 'status', hidden: true });
    const send = make('button', { className: 'btn', type: 'button', textContent: 'Send email reply' });
    const save = make('button', { className: 'btn secondary', type: 'button', textContent: 'Save status' });
    const mail = make('a', { textContent: ' Open in my email app', href: '#' });
    mail.onclick = () => { mail.href = `mailto:${encodeURIComponent(r.email)}?subject=${encodeURIComponent('Your repair #' + r.id)}&body=${encodeURIComponent(text.value)}`; };
    send.onclick = async () => {
      if (!text.value.trim()) return say(out, 'Write a reply first.');
      send.disabled = true;
      const res = await db.functions.invoke('reply', { body: { id: r.id, status: status.value, message: text.value } });
      send.disabled = false;
      if (res.error) say(out, 'Email not sent. Check the reply function setup.');
      else { r.status = status.value; say(out, 'Email sent.', true); }
    };
    save.onclick = async () => {
      const res = await db.from('repair_requests').update({ status: status.value }).eq('id', r.id);
      if (!res.error) r.status = status.value;
      say(out, res.error ? 'Status not saved.' : 'Status saved.', !res.error);
    };
    card.append(`#${r.id} · ${r.name} · ${r.email}\n${r.pen || 'Pen not given'}\n${r.service}\n${r.problem}`, status, text, send, ' ', save, mail, out);
    $('#orders').append(card);
    return [r, card];
  });
  if (!data.length) $('#orders').textContent = 'No orders yet.';
  const apply = () => cards.forEach(([r, c]) => {
    const f = $('#filter').value, q = $('#find').value.toLowerCase();
    c.hidden = (!!f && r.status !== f) || !`${r.name} ${r.email} ${r.pen}`.toLowerCase().includes(q);
  });
  $('#filter').onchange = $('#find').oninput = apply;
})();
