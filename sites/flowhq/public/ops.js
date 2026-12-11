// Lead bot controls (run now + optional schedule) and the Payments list. Owner only.
const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const hourLabel = n => `${n % 12 || 12}:00 ${n < 12 ? 'AM' : 'PM'}`;
function botBox() {
  const box = h('details', { class: 'bot-box' }, h('summary', {}, h('b', { text: 'Lead bots' }), ' · press Run now to find new prospects (Re-grade only re-sorts what you already have)'), h('div', { class: 'bot-list' }, h('p', { class: 'muted', text: 'Loading…' })));
  box.addEventListener('toggle', () => { if (box.open) api('/api/hub/bots').then(r => drawBots(box, r.bots)).catch(e => toast(e.message, true)); });
  return box;
}
function drawBots(box, bots) {
  const list = box.querySelector('.bot-list'); list.replaceChildren();
  for (const b of bots) {
    const mode = h('select', { 'aria-label': b.name + ' schedule' }, [['off', 'Off (run by hand)'], ['daily', 'Every day'], ['weekly', 'Once a week']].map(([v, t]) => h('option', { value: v, selected: b.mode === v ? '' : null, text: t })));
    const hour = h('select', { 'aria-label': b.name + ' time' }, Array.from({ length: 24 }, (_, i) => h('option', { value: i, selected: b.hour === i ? '' : null, text: hourLabel(i) + ' CT' })));
    const dow = h('select', { 'aria-label': b.name + ' day' }, DOW.map((d, i) => h('option', { value: i, selected: b.dow === i ? '' : null, text: d })));
    const sync = () => { hour.hidden = mode.value === 'off'; dow.hidden = mode.value !== 'weekly'; };
    mode.onchange = sync; sync();
    const last = b.last_run ? `Last run ${when(b.last_run.at)} (${b.last_run.by}): ${b.id === 'sites' ? `${b.last_run.found} checked, ${b.last_run.broken ?? 0} broken, ${b.last_run.outdated ?? 0} outdated` : `${b.last_run.found} found, ${b.last_run.saved} saved`}${b.last_run.failed?.length ? ', some sources did not answer' : ''}.` : 'Not run yet.';
    list.append(h('div', { class: 'bot-row' },
      h('div', {}, h('b', { text: b.name }), h('p', { class: 'muted', text: b.what }),
        b.markets ? h('div', { class: 'bot-markets', role: 'group', 'aria-label': 'Markets' }, b.markets.map(m => h('label', {}, h('input', { type: 'checkbox', value: m.id, checked: m.on ? '' : null, onchange: action(async () => { const on = [...box.querySelectorAll('.bot-markets input:checked')].map(i => i.value); const r = await api('/api/hub/markets', { markets: on }); drawBots(box, r.bots); toast('Markets saved: ' + r.bots.find(x => x.id === 'map').markets.filter(x => x.on).map(x => x.name).join(', ')); }) }), ' ' + m.name))) : null, h('p', { class: 'bot-best', text: 'Best time: ' + b.best }), h('p', { class: 'muted small', text: last })),
      h('div', { class: 'bot-actions' },
        h('button', { type: 'button', class: 'small', onclick: action(async () => { toast(b.name + ' running. This can take a minute…'); const r = await api('/api/hub/bots', { bot: b.id }); drawBots(box, r.bots); await loadLeads(); toast(`${b.name} done: ${r[b.id]?.found ?? 0} found, ${r[b.id]?.saved ?? 0} saved.`); }) }, 'Run now'),
        h('div', { class: 'bot-sched' }, mode, dow, hour,
          h('button', { type: 'button', class: 'ghost small', onclick: action(async () => { const r = await api('/api/hub/bots/schedule', { bot: b.id, mode: mode.value, hour: Number(hour.value), dow: Number(dow.value) }); drawBots(box, r.bots); toast(mode.value === 'off' ? b.name + ' schedule off.' : `${b.name} scheduled ${mode.value === 'weekly' ? DOW[dow.value] + 's' : 'every day'} at ${hourLabel(Number(hour.value))} CT.`); }) }, 'Save schedule')))));
  }
}
function paymentsPanel() {
  const root = h('div', { class: 'payments' }, h('p', { class: 'eyebrow', text: 'PAYMENTS' }), h('h1', { class: 'display-title', text: 'Sales and partners' }),
    h('p', { class: 'muted', text: 'For now, Square emails each FlowBuilt sale to chillprostx@gmail.com. Sales will also list here automatically once FlowBuilt moves to its own Square location and gets its own webhook. Chill Pros payments are always left out.' }),
    h('div', { id: 'pay-list' }, h('p', { class: 'muted', text: 'Loading…' })));
  api('/api/payments').then(({ payments, partners = [] }) => {
    const el = document.getElementById('pay-list'); if (!el) return;
    el.replaceChildren(payments.length ? h('div', { class: 'table-scroll' }, h('table', { class: 'pay-table' },
      h('thead', {}, h('tr', {}, ['When', 'What', 'Amount', 'Status', 'Buyer', ''].map(t => h('th', { text: t })))),
      h('tbody', {}, payments.map(p => h('tr', {}, h('td', { text: when(p.created_at) }), h('td', { text: p.product }), h('td', { text: '$' + (p.amount_cents / 100).toFixed(2) }), h('td', { text: p.status === 'COMPLETED' ? 'Paid' : p.status.toLowerCase() }), h('td', { text: p.buyer_email || '—' }),
        h('td', {}, p.status === 'COMPLETED' && !p.client_id && p.product !== 'FlowFix List' && p.product !== 'FlowFix lead pack' ? h('button', { type: 'button', class: 'ghost small', onclick: () => ownerGo('new') }, 'Create account') : null))))))
      : h('p', { class: 'muted', text: 'Nothing listed yet. Check chillprostx@gmail.com for Square sale emails.' }),
      h('h2', { class: 'gap-top', text: 'Referral partners' }),
      h('p', { class: 'muted', text: 'Sign-ups from the partners page. Reward: 15% of eligible collected initial one-time service fees after full payment clears and the refund period ends. Exclude taxes, refunds, pass-through expenses, self-referrals, reviews, recurring subscriptions and lead-only purchases. Record one referrer and the payment reference in the customer history; check for prior rewards before payout. No unauthorized discount stacking.' }),
      partners.length ? h('div', { class: 'table-scroll' }, h('table', { class: 'pay-table' }, h('thead', {}, h('tr', {}, ['Signed up', 'Name', 'Business', 'Phone', 'Email', 'Works with'].map(t => h('th', { text: t })))),
        h('tbody', {}, partners.map(p => h('tr', {}, h('td', { text: when(p.created_at) }), h('td', { text: p.name }), h('td', { text: p.business }), h('td', { text: p.phone || '—' }), h('td', { text: p.email || '—' }), h('td', { text: p.about || '—' }))))))
        : h('p', { class: 'muted', text: 'No partners yet. Share flowhq-orpin.vercel.app/site/partners.html with accountants, insurance agents and wrap shops.' }));
  }).catch(e => toast(e.message, true));
  return root;
}
