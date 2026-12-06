// Thank-you banner after Square checkout (?paid=launch).
if (new URLSearchParams(location.search).get('paid')) {
  const b = document.getElementById('paid-banner');
  if (b) { b.hidden = false; b.scrollIntoView({ block: 'start' }); }
}
// FlowBuilt public site: booking form. Sends to /api/public/book, which saves an "Actively looking" lead.
const form = document.getElementById('book-form');
if (form) {
const status = document.getElementById('book-status');
const day = form.elements.day;
const plan = new URLSearchParams(location.search).get('plan');
if (plan) { if (plan === 'leads') form.elements.want.value = 'leads'; form.elements.about.value = 'Interested in: ' + plan.replace(/[^a-z]/g, '') + '\n'; }
const tomorrow = new Date(Date.now() + 86400000);
if (day) day.min = tomorrow.toISOString().slice(0, 10);

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  status.className = 'status';
  if (!data.name.trim() || !data.business.trim()) { status.textContent = 'Add your name and business name.'; status.classList.add('bad'); return; }
  if (!data.phone.replace(/\D/g, '') && !data.email.includes('@')) { status.textContent = 'Add a phone number or email so we can reach you.'; status.classList.add('bad'); return; }
  const button = form.querySelector('button');
  button.disabled = true; status.textContent = 'Sending…';
  try {
    const r = await fetch('/api/public/book', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    const out = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(out.error || 'Something went wrong. Please email satxnewopenings@gmail.com.');
    form.reset();
    status.textContent = data.want === 'partner' ? `Thanks, ${data.name.split(' ')[0]}! You're signed up. We'll reach out within 1 business day with your partner details.` : `You're booked. We'll reach out${data.day ? ' on ' + data.day : ''} to confirm. Thanks, ${data.name.split(' ')[0]}!`;
    status.classList.add('ok');
  } catch (err) {
    status.textContent = err.message; status.classList.add('bad');
  } finally { button.disabled = false; }
});
}

// Free website scan form on /site/audit.html. Same endpoint, want=scan; the server checks the site right away.
const scan = document.getElementById('scan-form');
if (scan) {
  const st = document.getElementById('scan-status');
  scan.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(scan));
    st.className = 'status';
    const bad = m => { st.textContent = m; st.classList.add('bad'); };
    if (!data.website.trim()) return bad('Add your website address, like yourbusiness.com.');
    if (!data.name.trim() || !data.business.trim()) return bad('Add your name and business name.');
    if (!data.phone.replace(/\D/g, '') && !data.email.includes('@')) return bad('Add a phone number or email so we can send your results.');
    const button = scan.querySelector('button');
    button.disabled = true; st.textContent = 'Checking your site…';
    try {
      const r = await fetch('/api/public/book', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      const out = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(out.error || 'Something went wrong. Please email satxnewopenings@gmail.com.');
      scan.reset();
      st.textContent = `Got it, ${data.name.split(' ')[0]}! Your free scan results arrive within 1 business day.`;
      st.classList.add('ok');
    } catch (err) { bad(err.message); } finally { button.disabled = false; }
  });
}

// Break-even calculator on the pricing page. Example inputs only; nothing is sent anywhere.
const roiOut = document.getElementById('roi-out');
if (roiOut) {
  const v = id => Math.max(0, Number(document.getElementById(id).value) || 0);
  const usd = n => '$' + Math.round(n).toLocaleString('en-US');
  const calc = () => {
    const cost = v('roi-cost'), job = v('roi-job'), keep = Math.min(100, v('roi-margin')) / 100, extra = v('roi-extra');
    const perJob = job * keep;
    if (!perJob) { roiOut.textContent = 'Add your average job and what you keep from it.'; return; }
    const need = Math.ceil(cost / perJob), sales = extra * job, left = extra * perJob - cost;
    roiOut.textContent = `About ${need} extra job${need === 1 ? '' : 's'} a month covers ${usd(cost)}. With ${extra} extra jobs: ${usd(sales)} in sales and ${left >= 0 ? usd(left) + ' left after FlowBuilt' : usd(-left) + ' short of the cost'}.`;
  };
  ['roi-cost', 'roi-job', 'roi-margin', 'roi-extra'].forEach(id => document.getElementById(id).addEventListener('input', calc));
  calc();
}
