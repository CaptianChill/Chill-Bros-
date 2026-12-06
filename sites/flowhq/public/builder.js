// FlowBuilt Website Builder (owner only): chat with Claude, open the samples it drops, pick one, keep refining.
// Uses h, api, action, toast, state, render from app.js.
const builderUI = { id: null, data: null, list: null, busy: false, logo: '' };
const STEP_NAMES = { intake: '1 · Intake', options: '2 · Three options', refine: '3 · Refine', final: '4 · Final', launched: '5 · Launched' };
const STARTERS = [
  ['Start intake', 'Start the intake for this client. Ask me what you need first.'],
  ['Make 3 options', 'Make 3 clearly different website options based on what we have so far.'],
  ['Night version', 'Show the picked design in night (dark) mode and make sure the day/night toggle works.'],
  ['Phone check', 'Review the picked design on a phone: tap targets, sticky call bar, form length. Fix anything weak.'],
  ['Finalize', 'Make the final version and give me the launch checklist.'],
];

function builderPanel() {
  const root = h('div', { id: 'builder-root', class: 'builder' }, h('p', { class: 'muted', text: 'Loading the builder…' }));
  loadBuilder().catch(e => toast(e.message, true));
  return root;
}
async function loadBuilder() {
  builderUI.list = await api('/api/builder');
  if (builderUI.id) builderUI.data = await api('/api/builder/project?id=' + builderUI.id);
  drawBuilder();
}
function drawBuilder() {
  const root = document.getElementById('builder-root'); if (!root) return;
  const { projects } = builderUI.list;
  const name = h('input', { placeholder: 'Client or business name', maxlength: 120, 'aria-label': 'New project name' });
  const side = h('aside', { class: 'b-side' },
    h('h2', { text: 'Website Builder' }),
    h('p', { class: 'muted', text: 'Chat to build a client site: intake, 3 options, refine, final.' }),
    h('form', { class: 'b-new', onsubmit: action(async e => { e.preventDefault(); const r = await api('/api/builder/new', { title: name.value }); builderUI.id = r.id; await loadBuilder(); }) }, name, h('button', { type: 'submit', text: '+ New site' })),
    h('nav', { class: 'b-list', 'aria-label': 'Projects' }, projects.length ? projects.map(p => h('button', { type: 'button', class: 'b-item', 'aria-current': String(p.id === builderUI.id), onclick: async () => { builderUI.id = p.id; await loadBuilder(); } },
      h('b', { text: p.title }), h('span', { text: `${STEP_NAMES[p.stage] || p.stage} · ${p.drafts} samples` }))) : h('p', { class: 'muted', text: 'No projects yet.' })));
  root.replaceChildren(side, builderUI.data ? chatPane(builderUI.data) : h('section', { class: 'b-chat empty' }, h('h2', { text: 'Start a new site on the left.' }), h('p', { class: 'muted', text: 'Then tell Claude about the business, attach their logo, and ask for 3 options. Samples drop into the chat for you to open and pick.' })));
  const log = root.querySelector('.b-log'); if (log) log.scrollTop = log.scrollHeight;
}
function draftCard(d, picked) {
  const frame = h('iframe', { title: d.label, loading: 'lazy', sandbox: 'allow-scripts allow-forms', src: '/api/builder/preview?id=' + d.id });
  const box = h('div', { class: 'b-frame desktop' }, frame);
  const mode = m => { box.className = 'b-frame ' + m; };
  return h('details', { class: 'b-draft' + (picked ? ' picked' : '') },
    h('summary', {}, h('b', { text: d.label }), picked ? h('span', { class: 'b-pick', text: 'PICKED' }) : h('span', { class: 'muted', text: 'Open sample' })),
    h('div', { class: 'row b-tools' },
      h('button', { type: 'button', class: 'ghost small', onclick: () => mode('desktop') }, 'Laptop'),
      h('button', { type: 'button', class: 'ghost small', onclick: () => mode('phone') }, 'Phone'),
      h('a', { class: 'button ghost small', href: '/api/builder/preview?id=' + d.id, target: '_blank', rel: 'noopener' }, 'Full screen ↗'),
      picked ? null : h('button', { type: 'button', class: 'small', onclick: action(async () => { builderUI.data = await api('/api/builder/pick', { draft_id: d.id }); drawBuilder(); toast('Picked. Tell Claude what to change.'); }) }, 'Pick this one')),
    box);
}
function chatPane(v) {
  const { project: p, messages, drafts } = v;
  const byMsg = id => drafts.filter(d => d.message_id === id);
  const log = h('div', { class: 'b-log', 'aria-live': 'polite' }, messages.length ? messages.map(m => h('div', { class: 'b-msg ' + m.role },
    h('span', { class: 'b-who', text: m.role === 'user' ? 'You' : 'Claude' }),
    h('div', { class: 'b-text', text: m.content }),
    ...byMsg(m.id).map(d => draftCard(d, d.id === p.picked)))) : h('p', { class: 'muted', text: 'Say hello, or tap "Start intake" below.' }),
    builderUI.busy ? h('div', { class: 'b-msg assistant' }, h('span', { class: 'b-who', text: 'Claude' }), h('div', { class: 'b-text', text: 'Working on it… samples can take a minute or two.' })) : null);
  const text = h('textarea', { rows: 3, maxlength: 8000, placeholder: 'Tell Claude about the business, or what to change…', 'aria-label': 'Message' });
  const file = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', 'aria-label': 'Attach logo' });
  const sendIt = async msg => {
    if (!msg.trim() || builderUI.busy) return;
    let logo = '';
    const f = file.files[0];
    if (f) { if (f.size > 1000000) return toast('Use a logo under 1 MB.', true); logo = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); }); }
    builderUI.busy = true; builderUI.data.messages.push({ id: -1, role: 'user', content: msg }); drawBuilder();
    try { builderUI.data = await api('/api/builder/send', { project_id: p.id, text: msg, logo }); }
    catch (e) { toast(e.message, true); builderUI.data = await api('/api/builder/project?id=' + p.id); }
    finally { builderUI.busy = false; drawBuilder(); builderUI.list = await api('/api/builder'); }
  };
  return h('section', { class: 'b-chat' },
    h('header', { class: 'b-head' }, h('h2', { text: p.title }),
      h('div', { class: 'b-steps', role: 'group', 'aria-label': 'Step' }, Object.entries(STEP_NAMES).map(([k, t]) =>
        h('button', { type: 'button', class: 'ghost small', 'aria-pressed': String(p.stage === k), onclick: action(async () => { builderUI.data = await api('/api/builder/stage', { project_id: p.id, stage: k }); drawBuilder(); }) }, t)))),
    log,
    h('div', { class: 'b-starters' }, STARTERS.map(([t, msg]) => h('button', { type: 'button', class: 'ghost small', disabled: builderUI.busy, onclick: () => sendIt(msg) }, t))),
    h('form', { class: 'b-input', onsubmit: e => { e.preventDefault(); const m = text.value; text.value = ''; sendIt(m); } },
      text, h('div', { class: 'row' }, h('label', { class: 'muted' }, 'Logo ', file), h('button', { type: 'submit', disabled: builderUI.busy, text: builderUI.busy ? 'Working…' : 'Send' }))));
}
