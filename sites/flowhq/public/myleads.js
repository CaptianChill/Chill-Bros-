// Salesperson screen: the leads the owner sent them, with the problem to mention, what to offer and one-tap results.
function myLeadsPanel() {
  const box = h('div', { class: 'camp-list' }, h('p', { class: 'muted', text: 'Loading your leads…' }));
  const draw = async () => {
    const { rows } = await api('/api/my-leads');
    if (!rows.length) { box.replaceChildren(h('p', { class: 'muted', text: 'No leads yet. The owner sends them here; check back soon.' })); return; }
    box.replaceChildren(...rows.map(l => {
      const done = h('span', { class: 'muted small' });
      const mark = (result, label) => h('button', { type: 'button', class: result === 'interested' || result === 'sold' ? 'small' : 'ghost small', onclick: async () => {
        const note = result === 'no' || result === 'interested' ? (prompt('Quick note (optional):') || '') : '';
        try { await api('/api/my-leads/update', { id: l.id, result, note }); done.textContent = label + ' ✓'; } catch (e) { done.textContent = e.message; } } }, label);
      return h('div', { class: 'camp-row' },
        h('div', {}, h('b', { text: l.name }), h('small', { text: [l.trade || l.category, l.phone, l.email, l.website].filter(Boolean).join(' · ') }),
          h('small', { class: 'finding-line', text: 'Mention this problem: ' + (l.finding || 'Not checked yet. Google them first and find one issue, or offer the free website scan.') }),
          h('small', { text: 'Offer: ' + l.offer }), l.stage !== 'new' ? h('small', { class: 'muted', text: 'Status: ' + l.stage }) : null),
        h('div', { class: 'camp-actions' }, l.phone ? h('a', { class: 'btn small', href: 'tel:' + l.phone.replace(/[^\d+]/g, '') }, 'Call') : null,
          mark('called', 'Called'), l.email ? mark('emailed', 'Emailed') : null, mark('interested', 'Interested'), mark('no', 'Not interested'), done));
    }));
  };
  draw().catch(e => box.replaceChildren(h('p', { class: 'muted', text: e.message })));
  return h('section', {}, h('p', { class: 'eyebrow', text: 'SALES' }), h('h1', { class: 'display-title', text: 'My leads' }),
    h('p', { class: 'muted', text: 'Every first call or email: name one real problem we found, then make one offer. Interested? Tell the owner and mark it here.' }), box);
}
