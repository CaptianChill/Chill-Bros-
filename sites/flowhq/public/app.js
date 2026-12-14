// FlowBuilt web app: owner, salesperson and client screens. Builds the page with DOM calls only (no innerHTML with data).
const $ = id => document.getElementById(id);
const main = $('main');
const WORKING_EXAMPLE = 'https://sa-ppf-wrap-quotes.vercel.app/vperformance';
const STAGES = ['prospect', 'intake', 'review', 'approved', 'onboarding', 'launch_ready'];
const ROLE_NAMES = { owner: 'Owner', rep: 'Salesperson', client: 'Client' };
const STAGE_NAMES = { prospect: 'Prospect', intake: 'Intake', review: 'Review', approved: 'Approved', onboarding: 'Onboarding', launch_ready: 'Ready to launch', cancelled: 'Cancelled' };
const state = { practice: false, tour: null, dash: null, clientId: null, tab: 'overview', view: 'client', stageFilter: null, search: '', lastNotified: 0, forms: null, policy: undefined, clientInvites:{} };

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'text') el.textContent = v;
    else if (k === 'class') el.className = v;
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  return el;
}
// Screens build their children with optional parts (cond ? el : null). Skip those empty slots
// everywhere instead of printing the word "null" on the page.
{ const rc = Element.prototype.replaceChildren; Element.prototype.replaceChildren = function (...k) { return rc.apply(this, k.flat().filter(x => x !== null && x !== undefined && x !== false)); }; }
const field = (label, input) => { const id = input.id || ('f' + Math.random().toString(36).slice(2)); input.id = id; return [h('label', { for: id, text: label }), input]; };
const when = t => {
  if(!t)return '';let value=String(t).replace(' ','T');
  const zoned=/T.*(?:Z|[+-]\d{2}(?::?\d{2})?)$/i.test(value);
  if(zoned)value=value.replace(/([+-]\d{2})$/,'$1:00');else if(value.includes('T'))value+='Z';
  const date=new Date(value);return Number.isFinite(date.getTime())?date.toLocaleString():'Date unavailable';
};

let toastTimer;
function toast(text, bad = false) {
  const t = $('toast'); t.textContent = text; t.className = bad ? 'error' : ''; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 5000);
}
// Practice mode: every call goes to the in-browser sandbox (practice.js), never the server.
async function api(path, body) {
  if (state.practice) return window.Practice.handle(path, body, realApi);
  return realApi(path, body);
}
async function realApi(path, body) {
  const opts = body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
  const r = await fetch(path, opts);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(Error(data.error || 'Something went wrong.'), { status: r.status });
  return data;
}
// Run a button's action with the button disabled, show errors as a toast.
function action(fn) {
  return async e => {
    if (e && e.preventDefault) e.preventDefault();
    const btn = e?.submitter || (e?.currentTarget instanceof HTMLButtonElement ? e.currentTarget : null);
    if (btn) btn.disabled = true;
    try { await fn(e); } catch (err) { if (err.status === 401) return showLogin(); toast(err.message, true); }
    finally { if (btn) btn.disabled = false; }
  };
}

// ---------- sign-in screens ----------
function authCard(title, intro, inputs, label, submit) {
  const form = h('form', { class: 'card narrow', onsubmit: action(async () => { await submit(form); }) },
    h('h1', { text: title }), intro ? h('p', { class: 'muted', text: intro }) : null, ...inputs, h('button', { type: 'submit', text: label }));
  $('topnav').hidden = true; main.replaceChildren(form);
  form.querySelector('input')?.focus();
}
const inp = (name, type = 'text', extra = {}) => h('input', { name, type, required: true, ...extra });
const val = (form, name) => form.elements[name].value;

function showSetup(token) {
  authCard('Create the owner account', 'One-time setup. This becomes the only owner account.', [
    ...field('Your name', inp('name', 'text', { autocomplete: 'name' })),
    ...field('Email', inp('email', 'email', { autocomplete: 'email' })),
    ...field('Password (12 or more characters)', inp('password', 'password', { minlength: 12, autocomplete: 'new-password' })),
  ], 'Create owner account', async f => {
    await api('/api/auth/setup', { setup_token: token, name: val(f, 'name'), email: val(f, 'email'), password: val(f, 'password') });
    await loadApp();
  });
}
function showJoin(token) {
  authCard('Join FlowBuilt', 'You were invited. Choose your name and password.', [
    ...field('Your name', inp('name', 'text', { autocomplete: 'name' })),
    ...field('Password (12 or more characters)', inp('password', 'password', { minlength: 12, autocomplete: 'new-password' })),
  ], 'Join', async f => {
    await api('/api/auth/join', { token, name: val(f, 'name'), password: val(f, 'password') });
    await loadApp();
  });
}
function showReset(token) {
  authCard('Set a new password', 'This link works once. Choose a new password for your FlowBuilt login.', [
    ...field('New password (12 or more characters)', inp('password', 'password', { minlength: 12, autocomplete: 'new-password' })),
  ], 'Save and sign in', async f => {
    await api('/api/auth/reset', { token, password: val(f, 'password') });
    toast('Password saved. You are signed in.'); await loadApp();
  });
}
function showLogin() {
  stopPolling();
  authCard('Sign in', null, [
    ...field('Email', inp('email', 'email', { autocomplete: 'username' })),
    ...field('Password', inp('password', 'password', { autocomplete: 'current-password' })),
  ], 'Sign in', async f => {
    await api('/api/auth/login', { email: val(f, 'email'), password: val(f, 'password') });
    await loadApp();
  });
}

// ---------- main app ----------
async function refresh() {
  state.dash = await api('/api/dashboard');
  const { user, clients } = state.dash;
  if (user.role === 'client') state.clientId = user.client_id;
  else if (state.clientId && !clients.some(c => c.id === state.clientId)) state.clientId = null;
  if (!state.lastNotified) state.lastNotified = maxAttention();
}
async function loadApp() {
  await refresh();
  const { user } = state.dash;
  if(user.role==='client' && user.client_id===5){location.replace('/mmhm/');return;}
  $('topnav').hidden = false;
  practiceControls();
  $('who').textContent = `${user.name} · ${user.role === 'rep' ? 'Salesperson' : user.role === 'owner' ? 'Owner' : 'Client'}`;
  render(); startPolling();
}
function render() {
  if (state.dash?.user?.role === 'rep' && state.view === 'client' && !state.clientId && !(state.dash.clients || []).length) state.view = 'myleads';
  const { user } = state.dash;
  document.body.dataset.role = user.role; document.body.classList.add('studio');
  updateBell(); practiceBanner(); tourCard();
  // Clients always work inside their one account.
  if (user.role === 'client' && state.view === 'client') state.clientId = state.dash.clients[0]?.id ?? null;
  const v = state.view;
  const right = v === 'myleads' && user.role === 'rep' ? myLeadsPanel() : v === 'leads' && user.role === 'owner' ? leadsPanel() : v === 'builder' && user.role === 'owner' ? builderPanel() : v === 'payments' && user.role === 'owner' ? paymentsPanel() : v === 'campaigns' && user.role === 'owner' ? campaignsPanel() : v === 'deliver' && user.role === 'owner' ? deliverPanel() : v === 'team' && user.role === 'owner' ? teamPanel() : v === 'new' && user.role === 'owner' ? newAccountPanel()
    : v === 'updates' ? feedCard() : v === 'login' ? loginPanel() : state.clientId ? clientPanel()
    : user.role === 'client' ? h('section', { class: 'card' }, h('h2', { text: 'Your account is being set up.' }), h('p', { class: 'muted', text: 'Your FlowBuilt contact will link it shortly.' })) : workflowHome();
  main.replaceChildren(h('div',{class:'owner-layout'},ownerNavigation(),h('div',{class:'owner-canvas'},ownerHeader(),right)));
  applyClientBrand();
}
const ROLE_COPY = {
  owner: { eyebrow: 'FLOWBUILT / OWNER WORKSPACE', lead: 'Your ', pop: 'clients.', label: 'Owner workspace' },
  rep: { eyebrow: 'FLOWBUILT / SALES WORKSPACE', lead: 'Move the ', pop: 'work.', label: 'Sales workspace' },
  client: { eyebrow: 'FLOWBUILT / CLIENT PORTAL', lead: '', pop: '', label: 'Client portal' },
};
function ownerHeader() {
  const {clients, notification_count, user} = state.dash;
  const copy = ROLE_COPY[user.role];
  const home=state.view==='client'&&!state.clientId;
  const titles={builder:'Website Builder.',leads:'Lead Hub.',team:'Team & access.',updates:user.role==='client'?'Your updates.':'Needs your attention.',new:'Add a client.',login:'Your login.'};
  const aside = user.role === 'client'
    ? h('div',{class:'owner-header-aside'},h('span',{class:'system-label'},h('i',{'aria-hidden':'true'}),'YOUR PROJECT, IN VIEW'),
        h('div',{class:'owner-metrics'},h('span',{},'Project stage ',h('b',{text:STAGES.indexOf(clients[0]?.status)+1||'—'}),` of ${STAGES.length}`),
          h('button',{class:'attention-link',type:'button',onclick:()=>ownerGo('updates')},h('b',{text:notification_count}),' new')))
    : null;
  if (aside) return h('header', {class:'owner-header compact', 'aria-label':copy.label},
    h('div',{},h('p',{class:'eyebrow',text:copy.eyebrow}),h('h1',{class:'context-title',text:titles[state.view]||'Your project.'})), aside);
  return h('header', {class:'owner-header'+(home?'':' compact'), 'aria-label':copy.label},
    h('div',{},h('p',{class:'eyebrow',text:copy.eyebrow}),
      home?h('h1',{class:'display-title'},copy.lead,h('span',{text:copy.pop})):h(state.clientId?'p':'h1',{class:'context-title',text:titles[state.view]||'Account workspace.'})),
    h('div',{class:'owner-header-aside'},
      h('span',{class:'system-label'},h('i',{'aria-hidden':'true'}),'YOUR WORK, IN VIEW'),
      h('div',{class:'owner-metrics'},h('span',{},h('b',{text:clients.filter(c=>c.status!=='cancelled').length}),' active'),
        h('button',{class:'attention-link',type:'button',onclick:()=>ownerGo('updates')},h('b',{text:notification_count}),' need attention'))));
}
function ownerGo(view='client',clientId=null,tab='overview'){state.view=view;state.clientId=clientId;state.tab=tab;render();window.scrollTo(0,0);const target=main.querySelector(clientId?'.client-detail>h1':'.context-title,.display-title');if(target){target.tabIndex=-1;target.focus({preventScroll:true});}}
function ownerNavigation(){
  const role=state.dash.user.role;
  const current=state.view==='client'?(state.clientId&&role!=='client'?'account':'client'):state.view;
  const items=role==='owner'?[['client','01','Overview'],['leads','02','Lead Hub'],['deliver','03','Delivery'],['payments','04','Payments & partners'],['builder','05','Website Builder'],['updates','06','Activity'],['team','07','Team & access'],['login','08','My login']]
    :role==='rep'?((state.dash?.clients||[]).length?[['myleads','01','My leads'],['client','02','My accounts'],['updates','03','Activity'],['login','04','My login']]:[['myleads','01','My leads'],['login','02','My login']])
    :[['client','01','My project'],['updates','02','Updates'],['login','03','My login']];
  return h('aside',{class:'owner-navigation','aria-label':ROLE_COPY[role].label+' navigation'},
    h('div',{class:'nav-caption',text:'THE WORKSPACE'}),
    h('nav',{'aria-label':'Workspace sections'},items.map(([id,number,label])=>h('button',{type:'button',class:'owner-nav-item','data-view':id,'aria-current':current===id?'page':null,onclick:()=>ownerGo(id)},
      h('span',{class:'nav-index',text:number}),label,id==='updates'&&state.dash.notification_count?h('span',{class:'nav-badge',text:state.dash.notification_count}):null))),
    role==='owner'?h('button',{type:'button',class:'new-account-button',onclick:()=>ownerGo('new')},h('span',{'aria-hidden':'true',text:'+'}),' New account'):null,
    h('div',{class:'nav-bottom'},h('span',{class:'nav-orbit','aria-hidden':'true',text:'✳'}),h('p',{},'Less noise.',h('br'),'More momentum.')));
}
function newAccountPanel(){
  const reps=state.dash.reps.filter(r=>r.active);
  const select=h('select',{name:'rep'},h('option',{value:'',text:'Assign later'}),reps.map(r=>h('option',{value:r.id,text:r.name})));
  const f=h('form',{class:'new-account-panel',onsubmit:action(async()=>{
    const {id}=await api('/api/clients',{name:val(f,'name'),rep_id:Number(select.value)||null});await refresh();ownerGo('client',id);toast('Account created.');
  })},h('p',{class:'eyebrow',text:'STEP 1 / ADD YOUR CLIENT'}),h('h2',{text:'Who are we working with?'}),
    ...field('Business name',inp('name','text',{maxlength:160,autocomplete:'organization'})),...field('Salesperson',select),
    h('div',{class:'row'},h('button',{type:'submit',text:'Create account ↗'}),h('button',{type:'button',class:'ghost',onclick:()=>ownerGo()},'Back to overview')));
  return f;
}
function welcome() {
  const owner = state.dash.user.role === 'owner';
  if(owner) return workflowHome();
  return h('section', { class: 'card' }, h('h1', { text: 'Welcome to FlowBuilt' }),
    h('p', { text: owner ? 'Pick an account on the left, or open Team & settings to invite salespeople and clients and set FlowBrain\'s approved claims and prices.' : 'Pick one of your accounts on the left.' }),
    h('p', { class: 'muted', text: 'Every account moves through: ' + STAGES.map(s => STAGE_NAMES[s]).join(' → ') }));
}
function workflowHome() {
  const clients=state.dash.clients;
  const descriptions=['Qualify the fit','Collect the details','Check the scope','Get the decision','Build and configure','Complete the checks'];
  const rail=h('section',{class:'flow-spine','aria-label':'Filter by workflow step'},
    h('div',{class:'spine-heading'},h('h2',{text:'The sequence'}),h('span',{text:'01—06'})),
    h('button',{type:'button',class:'spine-all','aria-pressed':String(!state.stageFilter),onclick:()=>{state.stageFilter=null;render();}},'All active accounts',h('span',{text:clients.filter(c=>c.status!=='cancelled').length})),
    h('ol',{},STAGES.map((stage,i)=>{
    const count=clients.filter(c=>c.status===stage).length;
    return h('li',{},h('button',{class:'spine-step'+(state.stageFilter===stage?' selected':''),type:'button','data-stage':stage,'aria-pressed':String(state.stageFilter===stage),onclick:()=>{state.stageFilter=state.stageFilter===stage?null:stage;render();main.querySelector(`[data-stage="${stage}"]`)?.focus({preventScroll:true});}},
      h('span',{class:'spine-number',text:String(i+1).padStart(2,'0')}),h('span',{class:'spine-copy'},h('b',{text:STAGE_NAMES[stage]}),h('small',{text:descriptions[i]})),h('span',{class:'spine-count',text:count})));
  })));
  const holder=h('div',{id:'account-results','aria-live':'polite'});
  const search=h('input',{type:'search',id:'account-search',placeholder:'Find an account…',value:state.search,'aria-label':'Search accounts',oninput:e=>{state.search=e.target.value;fillAccounts(holder);}});
  fillAccounts(holder);
  const start=h('section',{class:'client-start'},h('div',{},h('p',{class:'eyebrow',text:'START HERE'}),h('h2',{text:'Bring your next client in.'}),h('p',{text:'Add their account. Make their invite link. We will show you the next step inside their account.'})),h('div',{class:'row'},h('button',{type:'button',onclick:()=>ownerGo('new'),text:'Start a new client ↗'})));
  const route=h('div',{class:'client-route','aria-label':'Client process'},['Add client','Invite','Collect details','Review & set up'].map((text,i)=>h('span',{},h('b',{text:String(i+1).padStart(2,'0')}),text)));
  return h('div',{class:'flow-workspace'},start,route,h('details',{class:'workflow-filter'},h('summary',{text:'Filter clients by step'}),rail),h('section',{class:'work-ledger'},
    h('div',{class:'ledger-heading'},h('div',{},h('p',{class:'eyebrow',text:'CLIENT ACCOUNTS'}),h('h2',{text:state.stageFilter?STAGE_NAMES[state.stageFilter]:'Choose your client.'})),h('span',{class:'ledger-mark','aria-hidden':'true',text:'↗'})),
    h('label',{class:'search-line',for:'account-search'},h('span',{'aria-hidden':'true',text:'⌕'}),search,h('kbd',{text:'/'})),holder,
    h('div',{class:'ledger-foot'},h('span',{text:'ONE WORKFLOW. EVERY DETAIL.'}),h('span',{text:'FLOWBUILT / 001'}))));
}
function fillAccounts(holder){
  const clients=state.dash.clients;
  const matching=clients.filter(c=>(state.stageFilter?c.status===state.stageFilter:c.status!=='cancelled')&&c.name.toLowerCase().includes(state.search.trim().toLowerCase()));
  const actions={prospect:'Invite client',intake:'Continue intake',review:'Review account',approved:'Start onboarding',onboarding:'View onboarding',launch_ready:'Review readiness'};
  holder.replaceChildren(h('div',{class:'ledger-columns','aria-hidden':'true'},h('span',{text:'ACCOUNT / STAGE'}),h('span',{text:'NEXT ACTION'})),
    matching.length?h('div',{class:'ledger-rows'},matching.map(c=>h('button',{type:'button',class:'ledger-row',onclick:()=>ownerGo('client',c.id,'overview')},
      h('span',{class:'ledger-identity'},h('b',{text:c.name}),h('span',{class:'ledger-stage'},h('i',{'aria-hidden':'true'}),STAGE_NAMES[c.status]||c.status)),
      h('span',{class:'ledger-action'},actions[c.status]||'Open account',h('span',{'aria-hidden':'true',text:'↗'}))))):h('div',{class:'ledger-empty'},h('span',{'aria-hidden':'true',text:'∅'}),h('h3',{text:state.search?'Nothing by that name.':state.stageFilter?'This step is clear.':'Room for your first client.'}),h('p',{text:state.search?'Try a different search.':state.stageFilter?'Choose another step or view all accounts.':'Create an account to start the sequence.'}),!clients.length?h('button',{type:'button',onclick:()=>ownerGo('new'),text:'Create an account ↗'}):null),
    h('p',{class:'result-count',text:`${matching.length} ${matching.length===1?'account':'accounts'}${state.search?' matching your search':''}`}));
}

function accountsCard() {
  const { user, clients, reps } = state.dash;
  const list = h('ul', { class: 'list' }, clients.map(c => h('li', {}, h('button', {
    class: 'pick', 'aria-current': String(state.clientId === c.id && state.view === 'client'),
    onclick: () => { state.clientId = c.id; state.view = 'client'; state.tab = 'overview'; render(); },
  }, h('div', { text: c.name }), h('span', { class: 'pill' + (c.status === 'launch_ready' ? ' lime' : ''), text: STAGE_NAMES[c.status] || c.status })))));
  const card = h('section', { class: 'card' }, h('div', { class: 'row' }, h('h2', { text: 'Accounts' })),
    clients.length ? list : h('p', { class: 'muted', text: user.role === 'owner' ? 'No accounts yet.' : 'No accounts are assigned to you yet.' }));
  if (user.role === 'owner') {
    const repSel = h('select', { name: 'rep' }, h('option', { value: '', text: 'No salesperson yet' }), reps.filter(r => r.active).map(r => h('option', { value: r.id, text: r.name })));
    const form = h('form', { id:'new-account-form', onsubmit: action(async () => {
      const { id } = await api('/api/clients', { name: val(form, 'name'), rep_id: Number(repSel.value) || null });
      state.clientId = id; state.view = 'client'; state.tab = 'overview'; await refresh(); render(); toast('Account created.');
    }) }, h('h3', { text: 'New account' }), ...field('Business name', inp('name')), ...field('Salesperson', repSel), h('button', { type: 'submit', text: 'Add account' }));
    card.append(h('details',{class:'new-account'},h('summary',{text:'+ New account'}),form), h('button', { class: 'ghost', type: 'button', onclick: () => { state.view = 'team'; render(); } }, 'Team & settings ↗'));
  }
  return card;
}

function feedCard() {
  const { events, preferences } = state.dash;
  const notifyOn = preferences.notify_open === 1 && 'Notification' in window && Notification.permission === 'granted';
  const toggle = h('button', { class: 'ghost small', type: 'button', onclick: action(async () => {
    if (notifyOn) { await api('/api/preferences', { notify_open: false }); toast('Desktop alerts off.'); }
    else {
      if (!('Notification' in window)) throw Error('This browser cannot show alerts.');
      const p = await Notification.requestPermission();
      if (p !== 'granted') throw Error('Alerts were blocked in the browser settings.');
      await api('/api/preferences', { notify_open: true }); toast('Desktop alerts on. Only items needing action will pop up.');
    }
    await refresh(); render();
  }) }, notifyOn ? 'Alerts: on' : 'Turn on alerts');
  const seen = h('button', { class: 'ghost small', type: 'button', onclick: action(async () => { await api('/api/preferences', { mark_seen: true, notify_open: notifyOn }); await refresh(); render(); }) }, 'Mark all seen');
  const items = events.slice(0, 30).map(e => h('li', { class: 'feed-item' + (e.attention && e.id > preferences.seen_event ? ' attn' : '') },
    e.client_id && state.dash.clients.some(c => c.id === e.client_id)
      ? h('button', { type: 'button', class: 'feed-open', onclick: () => ownerGo('client', e.client_id, /approval|message/.test(e.kind) ? 'messages' : e.kind === 'intake_submitted' ? 'forms' : 'overview') },
          h('span', { text: e.subject }), h('span', { class: 'muted', text: when(e.created_at) }))
      : h('div', { class: 'feed-open' }, h('span', { text: e.subject }), h('span', { class: 'muted', text: when(e.created_at) }))));
  return h('section', { class: 'card', id: 'feed' }, h('h2', { text: 'Updates' }), h('div', { class: 'row' }, toggle, seen),
    items.length ? h('ul', { class: 'list' }, items) : h('p', { class: 'muted', text: 'Nothing yet.' }));
}

// ---------- account detail ----------
function clientPanel() {
  const client = state.dash.clients.find(c => c.id === state.clientId);
  if (!client) return welcome();
  const role = state.dash.user.role;
  const tabs = [['overview', 'Overview'], ['chat', 'Chat'], ['messages', 'Messages'], ['forms', role === 'rep' ? 'Forms sent in' : 'Forms']];
  if (role !== 'client') tabs.push(['brain', 'FlowBrain']);
  const body = h('div', { id:'client-tab-panel',role:'tabpanel','aria-labelledby':'client-tab-'+state.tab,tabindex:0,text: 'Loading...' });
  const selectTab=id=>{state.tab=id;render();$('client-tab-'+id)?.focus({preventScroll:true});};
  const tabKey=(e,id)=>{const at=tabs.findIndex(([name])=>name===id);let next;if(e.key==='ArrowRight')next=(at+1)%tabs.length;else if(e.key==='ArrowLeft')next=(at+tabs.length-1)%tabs.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=tabs.length-1;else return;e.preventDefault();selectTab(tabs[next][0]);};
  const panel = h('section', { class: 'card client-detail' },
    role !== 'client' ? h('button',{class:'ghost small back-to-workflow',type:'button',onclick:()=>{state.clientId=null;state.view='client';render();}},role === 'rep' ? '← My accounts' : '← Workflow') : null,
    h('h1', { text: client.name }),
    h('p', {}, h('span', { class: 'pill lime', text: STAGE_NAMES[client.status] || client.status })),
    role === 'owner' ? brandEditor(client) : null,
    referralCard(role),
    h('div', { class: 'tabs', role: 'tablist','aria-label':'Account sections' }, tabs.map(([id, label]) => h('button', { id:'client-tab-'+id,type: 'button', role: 'tab','aria-controls':'client-tab-panel',tabindex:state.tab===id?0:-1,'aria-selected': String(state.tab === id), onclick: () => selectTab(id),onkeydown:e=>tabKey(e,id) }, label))),
    body);
  loadClient(client, body).catch(err => { if (err.status === 401) return showLogin(); body.replaceChildren(h('p', { class: 'error', text: err.message })); });
  return panel;
}
async function loadClient(client, body) {
  const tab=state.tab;
  const detail = await api('/api/client?id=' + client.id);
  if(!body.isConnected||state.clientId!==client.id||state.tab!==tab)return;
  const views = { overview: overviewTab, chat: chatTab, messages: messagesTab, forms: formsTab, brain: brainTab };
  const contents=await (views[tab] || overviewTab)(detail);
  if(body.isConnected&&state.clientId===client.id&&state.tab===tab)body.replaceChildren(...[].concat(contents));
}

function ownerNextStep({client,messages,intakes},approved){
  const next=h('section',{class:'next-step-card'},h('p',{class:'eyebrow',text:'YOUR NEXT STEP'}));
  const open=tab=>()=>ownerGo('client',client.id,tab);
  const link=state.clientInvites[client.id];
  if(link)next.append(h('p',{text:'Client invite ready. Copy it and send it directly to your client. Nothing was emailed or texted.'}),h('p',{class:'copy'},h('code',{text:link})),h('button',{type:'button',class:'ghost small',onclick:action(async()=>{await navigator.clipboard.writeText(link);toast('Client invite copied.');}),text:'Copy client invite'}));
  if(client.status==='prospect'){
    next.prepend(h('h2',{text:'Invite your client.'}));
    const form=h('form',{onsubmit:action(async()=>{
      const r=await api('/api/invites',{role:'client',email:val(form,'email'),client_id:client.id});state.clientInvites[client.id]=r.invitation;
      await api('/api/client/status',{client_id:client.id,status:'intake',evidence:'Owner created a private client invitation to collect intake. Delivery is manual.'});
      await refresh();render();toast('Invite ready. Copy the link and share it with your client.');
    })},h('p',{text:'They will use this link to set their password and fill in their details.'}),...field('Client email',inp('email','email',{autocomplete:'email'})),h('button',{type:'submit',text:'Create client invite'}));next.append(form);
  }else if(client.status==='intake'){
    next.prepend(h('h2',{text:intakes.length?'Review their details.':'Collect their details.'}));
    next.append(h('p',{text:intakes.length?'Their form is in. Open it, check the information, then continue to Review below.':'Your client opens Forms in their portal and submits New customer registration. You can help complete it here if needed.'}),h('button',{type:'button',onclick:open('forms'),text:intakes.length?'Review submitted forms':'Open customer registration'}));
  }else if(client.status==='review'){
    next.prepend(h('h2',{text:approved?'Client approval received.':'Get the client’s approval.'}));
    if(approved)next.append(h('p',{text:'The latest request is approved. Record your review note below and continue to Approved.'}));
    else if(messages.some(m=>m.approval&&m.decision==='pending'))next.append(h('p',{text:'The approval request is waiting in their portal. Ask your client to open Messages and approve or decline it.'}),h('button',{type:'button',onclick:open('messages'),text:'View approval request'}));
    else{
      const form=h('form',{onsubmit:action(async()=>{
        await api('/api/messages',{client_id:client.id,target:'client',subject:'Please approve your project scope',body:val(form,'scope'),approval:true});await refresh();render();toast('Approval request posted in the client portal.');
      })},h('p',{text:'Write the agreed scope and exact approved price. This request appears in the client’s portal.'}),...field('Scope and price for approval',h('textarea',{name:'scope',required:true,rows:5,maxlength:12000})),h('button',{type:'submit',text:'Request client approval'}));next.append(form);
    }
  }else if(['approved','onboarding'].includes(client.status)){
    next.prepend(h('h2',{text:'Set up and check the work.'}));next.append(h('p',{text:'Confirm the agreed configuration, content, access and handoff checks with your client. Use forms and messages to record the evidence, then continue below.'}),h('button',{type:'button',onclick:open('forms'),text:'Open setup forms'}));
  }else{next.prepend(h('h2',{text:client.status==='launch_ready'?'Ready for your final handoff.':'This account is closed.'}));next.append(h('p',{text:'Review the recorded details and messages before your next client conversation.'}));}
  for(const p of next.querySelectorAll(':scope > p:not(.eyebrow):not(.copy), :scope > form > p')){p.classList.add('system-guidance');p.prepend(h('span',{class:'system-label-inline',text:'FLOWBUILT GUIDANCE'}));}
  for(const f of next.querySelectorAll('form'))f.prepend(h('p',{class:'your-action-label',text:'YOUR ACTION'}));
  return next;
}
function overviewTab({ client, messages, intakes }) {
  const role = state.dash.user.role;
  const at = STAGES.indexOf(client.status);
  const steps = h('ol', { class: 'stepper' }, STAGES.map((s, i) => h('li', { class: i < at ? 'done' : i === at ? 'now' : '', 'aria-current': i === at ? 'step' : null },
    h('span', { class: 'dot', text: i < at ? '✓' : String(i + 1) }), h('span', { text: STAGE_NAMES[s] }))));
  const pending = messages.filter(m => m.approval && m.decision === 'pending').length;
  const approved = [...messages].filter(m=>m.approval&&m.target==='client').sort((a,b)=>b.id-a.id)[0]?.decision==='approved';
  const go = tab => () => { state.tab = tab; render(); };
  const stats = h('div', { class: 'stats' },
    h('button', { type: 'button', class: 'stat', onclick: go('forms') }, h('b', { text: String(intakes.length) }), h('span', { text: 'Forms sent in' })),
    h('button', { type: 'button', class: 'stat', onclick: go('messages') }, h('b', { text: String(messages.length) }), h('span', { text: 'Messages' })),
    h('button', { type: 'button', class: 'stat', onclick: go('messages') }, h('b', { text: String(pending) }), h('span', { text: 'Approvals waiting' })));
  const hints = role === 'client' ? {
    prospect: 'Welcome. Your FlowBuilt contact is getting your project ready.',
    intake: intakes.length ? 'Thanks, your form is in. We are reviewing it now.' : 'Next: open Forms and fill in your intake so we can get started.',
    review: 'We are reviewing your details. Watch Messages for anything we need from you.',
    approved: 'Approved. Onboarding starts next.',
    onboarding: 'We are setting everything up. Check Messages for updates.',
    launch_ready: 'Everything is ready to launch.',
    cancelled: 'This project is closed.',
  } : role === 'rep' ? {
    prospect: 'Next: qualify the fit. The owner sends the client their invite.',
    intake: intakes.length ? 'The client sent in a form. The owner moves the account to Review.' : 'Waiting on the client to send in a form under Forms.',
    review: approved ? 'Approval received. The owner can move this to Approved.' : 'Ask for the decision in Messages (tick "Ask the recipient to approve").',
    approved: 'Approved. Onboarding is next.',
    onboarding: 'Setup in progress with the client.',
    launch_ready: 'This account is ready to launch.',
    cancelled: 'This account was cancelled.',
  } : {
    prospect: 'Next: invite the client from Team & access, then move this account to Intake.',
    intake: intakes.length ? 'A form is in. Check it under Forms, then move to Review.' : 'Waiting on the client to send in a form under Forms.',
    review: approved ? 'Approval received. Move to Approved.' : 'Send an approval request in Messages. The recipient must approve it before this can move to Approved.',
    approved: 'Start onboarding, then move to Onboarding.',
    onboarding: 'Finish setup with the client, then move to Ready to launch.',
    launch_ready: 'This account is ready to launch.',
    cancelled: 'This account was cancelled.',
  };
  const progress = [h('div', { class: 'section-head' }, h('h2', { text: 'Progress' }), h('span', { class: 'muted', text: `Stage ${Math.max(at, 0) + 1} of ${STAGES.length}` })),
    client.status === 'cancelled' ? h('p', { class: 'muted', text: 'Cancelled' }) : steps,
    h('aside', { class: 'system-guidance' },h('span',{class:'system-label-inline',text:'FLOWBUILT GUIDANCE'}),h('p',{text:hints[client.status] || ''})), stats];
  const out=role==='owner'?[...(client.id===5?[h('a',{class:'button',href:'/mmhm/',target:'_blank',rel:'noopener',text:'Open MMHM owner dashboard ↗'})]:[]),ownerNextStep({client,messages,intakes},approved),h('details',{class:'progress-details'},h('summary',{text:'View all progress and activity counts'}),progress)]:progress;
  if (role === 'owner' && client.status !== 'cancelled') {
    const next = STAGES[STAGES.indexOf(client.status) + 1];
    const evidence = h('textarea', { name: 'evidence', required: true, placeholder: 'What happened that supports this move? e.g. "Intake form received and checked."' });
    const move = status => action(async () => {
      if (!evidence.value.trim()) throw Error('Write what supports this change first.');
      await api('/api/client/status', { client_id: client.id, status, evidence: evidence.value });
      await refresh(); render(); toast('Stage updated.');
    });
    out.push(h('h3', { text: 'Move this account' }), ...field('Evidence for the change', evidence),
      h('div', { class: 'row' }, next ? h('button', { type: 'button', onclick: move(next) }, 'Move to ' + STAGE_NAMES[next]) : null,
        h('button', { type: 'button', class: 'ghost', onclick: move('cancelled') }, 'Cancel account')),
      h('p', { class: 'muted', text: 'Review needs a submitted intake. Approved needs the client to approve the latest request. Each step keeps a note of what you checked.' }));
  }
  if (role === 'owner') {
    const reps = state.dash.reps.filter(r => r.active || r.id === client.rep_id);
    const repSel = h('select', { name: 'rep' }, h('option', { value: '', text: 'No salesperson' }), reps.map(r => h('option', { value: r.id, text: r.name, selected: r.id === client.rep_id })));
    const ef = h('form', { class: 'account-edit', onsubmit: action(async () => {
      await api('/api/client/update', { client_id: client.id, name: val(ef, 'name'), rep_id: Number(repSel.value) || null });
      await refresh(); render(); toast('Account updated.');
    }) }, ...field('Business name', inp('name', 'text', { value: client.name, maxlength: 160 })), ...field('Salesperson', repSel), h('button', { type: 'submit', class: 'ghost', text: 'Save account details' }));
    out.push(h('details', { class: 'account-details' }, h('summary', { text: 'Account details' }), ef));
  }
  return out;
}

// Chat box: ask for updates, request changes or schedule a time. Answers come from this account's records;
// anything the owner must act on is filed as a message to the owner automatically.
async function chatTab({ client }) {
  const role = state.dash.user.role;
  const { chat, ai } = state.practice ? { chat: [], ai: false } : await api('/api/assistant?client_id=' + client.id);
  const log = h('div', { class: 'chat-log', role: 'log', 'aria-live': 'polite' });
  const bubble = (who, text, meta) => h('div', { class: 'bubble ' + who }, h('p', { text }), meta ? h('span', { class: 'muted bubble-meta', text: meta }) : null);
  const add = el => { log.append(el); log.scrollTop = log.scrollHeight; };
  if (!chat.length) add(bubble('bot', role === 'client'
    ? 'Hi! Ask me where your project stands, tell me what you want changed, or give me a few times that work for a call.'
    : 'Ask about this account, or type a request. Client requests here are sent to the owner automatically.'));
  for (const m of chat) add(bubble(m.role === 'user' ? 'me' : 'bot', m.content, (m.role === 'user' ? m.user_name + ' · ' : '') + when(m.created_at) + (m.request_kind ? ' · sent to owner' : '')));
  const box = h('textarea', { name: 'text', rows: 2, maxlength: 2000, required: true, placeholder: 'Type here… e.g. "Can we add our new phone number?" or "Free Tuesday after 2 for a call"' });
  const send = h('button', { type: 'submit', text: 'Send' });
  const form = h('form', { class: 'chat-form', onsubmit: async e => {
    e.preventDefault(); const text = box.value.trim(); if (!text) return;
    if (state.practice) return toast('Chat is off in practice mode.');
    add(bubble('me', text)); box.value = ''; send.disabled = true; const wait = bubble('bot', '…'); add(wait);
    try { const r = await api('/api/assistant', { client_id: client.id, text }); wait.replaceWith(bubble('bot', r.reply, r.request ? 'sent to owner' : '')); }
    catch (err) { wait.replaceWith(bubble('bot', err.message)); }
    finally { send.disabled = false; box.focus(); }
  } }, ...field('Message', box), send);
  box.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
  return [h('h2', { text: 'Chat' }), !ai && role === 'owner' ? h('p', { class: 'muted', text: 'AI answers are off until ANTHROPIC_API_KEY is added in Vercel. Client chats still reach you as messages and phone alerts.' }) : null, log, form];
}
function messagesTab({ client, messages }) {
  const role = state.dash.user.role;
  const viewer = h('div');
  const list = h('ul', { class: 'list message-list' }, messages.map(m => h('li', {}, h('button', { type: 'button', class: 'pick message-row', 'data-id': m.id, onclick: action(async e => {
      list.querySelectorAll('.message-row').forEach(b => b.setAttribute('aria-current', String(b.dataset.id === String(m.id))));
      await openMessage(m.id, viewer, client); }) },
    h('span', { class: 'message-subject', text: m.subject }),
    h('span', { class: 'muted message-meta', text: `${m.sender_name || 'Someone'} → ${ROLE_NAMES[m.target]} · ${when(m.created_at)}` }),
    h('span', { class: 'message-state' }, m.approval ? h('span', { class: 'pill' + (m.decision === 'pending' ? ' lime' : ''), text: 'Approval: ' + m.decision }) : null)))));
  const targets = (role === 'client' ? [['owner', 'Owner'], ['rep', 'Salesperson']] : [['client', 'Client'], ['owner', 'Owner'], ['rep', 'Salesperson']])
    .filter(([t]) => t !== role && (t !== 'rep' || client.rep_id));
  const targetSel = h('select', { name: 'target' }, targets.map(([v, l]) => h('option', { value: v, text: l })));
  const approval = h('input', { type: 'checkbox', name: 'approval' });
  const form = h('form', { onsubmit: action(async () => {
    await api('/api/messages', { client_id: client.id, target: targetSel.value, subject: val(form, 'subject'), body: val(form, 'body'), approval: approval.checked });
    form.reset(); await refresh(); render(); toast('Message posted in FlowBuilt. Nothing was emailed or texted.');
  }) }, h('h3', { text: 'New message' }), ...field('To', targetSel), ...field('Subject', inp('subject', 'text', { maxlength: 160 })),
    ...field('Message', h('textarea', { name: 'body', required: true, maxlength: 12000 })),
    role !== 'client' ? h('label', {}, approval, 'Ask the recipient to approve or decline this') : null,
    h('button', { type: 'submit', text: 'Post message' }));
  return [h('h2', { text: 'Messages' }), messages.length ? list : h('p', { class: 'muted', text: 'No messages yet.' }), viewer, form];
}
async function openMessage(id, viewer, client) {
  const { message: m, can_decide } = await api('/api/message?id=' + id);
  const decide = d => action(async () => { await api('/api/message/decision', { message_id: m.id, decision: d }); await refresh(); render(); toast('Decision recorded: ' + d + '.'); });
  viewer.replaceChildren(h('div', { class: 'card message-open' }, h('h3', { text: m.subject }), h('p', { class: 'muted', text: `From ${m.sender_name || 'someone'} to ${ROLE_NAMES[m.target]} · ${when(m.created_at)}` }), h('pre', { text: m.body }),
    can_decide ? h('div', { class: 'row' }, h('button', { type: 'button', onclick: decide('approved') }, 'Approve'), h('button', { type: 'button', class: 'ghost', onclick: decide('declined') }, 'Decline')) : null));
  viewer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

async function formsTab({ client, intakes }) {
  const role = state.dash.user.role;
  if (!state.forms) state.forms = (await api('/api/forms')).forms;
  const labelOf = (formId, key) => state.forms.find(f => f.id === formId)?.sections.flatMap(s => s.fields).find(x => x.id === key)?.label || key.replaceAll('_', ' ');
  const done = h('ul', { class: 'list' }, intakes.map(i => h('li', {}, h('details', {}, h('summary', { text: `${formTitle(i.form_id)} · ${when(i.created_at)}` }),
    h('dl', { class: 'answers' }, Object.entries(i.answers).flatMap(([k, v]) => [h('dt', { class: 'muted', text: labelOf(i.form_id, k) }), h('dd', { text: v || '—' })]))))));
  const out = [h('h2', { text: 'Forms sent in' }), intakes.length ? done : h('p', { class: 'muted', text: 'None yet.' })];
  if (role === 'rep') { out.push(h('p', { class: 'muted', text: 'Clients fill in their own forms. Invite them through the owner, or ask them in Messages.' })); return out; }
  const forms = state.forms.filter(f => f.group !== 'company');
  const GROUPS = { customer: 'Customer forms', industry: 'Industry questionnaires' };
  const pick = h('select', {}, Object.entries(GROUPS).map(([g, label]) => h('optgroup', { label }, forms.filter(f => f.group === g).map(f => h('option', { value: f.id, text: `${f.documentId} · ${f.title}` })))));
  const holder = h('div');
  const show = () => holder.replaceChildren(intakeForm(forms.find(f => f.id === pick.value), client.id));
  pick.addEventListener('change', show);
  const start = h('button', { type: 'button', onclick: () => { start.hidden = true; show(); holder.scrollIntoView({ block: 'start' }); } }, role === 'client' ? 'Open this form' : 'Open this form for the client');
  out.push(h('h2', { class: 'subhead', text: 'Fill in a form' }), h('p', { class: 'muted', text: role === 'client' ? 'Pick a form, open it, and send it in. Your answers go only to your FlowBuilt team.' : 'Clients usually fill these in themselves. You can also fill one in for them here.' }),
    ...field('Form', pick), start, holder);
  pick.addEventListener('change', () => { start.hidden = true; });
  return out;
}
const formTitle = id => state.forms?.find(f => f.id === id)?.title || id.replaceAll('-', ' ');
function intakeForm(form, clientId) {
  let key = crypto.randomUUID();
  const el = h('form', { onsubmit: action(async () => {
    const answers = {};
    for (const f of form.sections.flatMap(s => s.fields)) answers[f.id] = el.elements[f.id].value;
    await api('/api/intake', { form_id: form.id, version: form.version, submission_key: key, client_id: clientId, answers });
    key = crypto.randomUUID(); await refresh(); render(); toast('Form sent in for review. This is not a signature or a payment.');
  }) },
  h('aside', { class: 'system-guidance' },h('span',{class:'system-label-inline',text:'FLOWBUILT INSTRUCTIONS'}),h('p',{text:`${form.purpose || ''} Required questions have *. Complete one section, then choose Continue.`})),
  form.legalReview ? h('p', { class: 'error', text: 'Draft waiting for attorney review. Not an approved agreement.' }) : null,
  form.sections.map(s => h('fieldset', {}, h('legend', { tabindex:-1,text: s.title }), s.fields.flatMap(f => field(f.label + (f.required ? ' *' : ''), h('textarea', { name: f.id, required: f.required, maxlength: f.maxLength, rows: 2 }))))),
  h('aside', { class: 'system-guidance' },h('span',{class:'system-label-inline',text:'BEFORE YOU SUBMIT'}),h('p',{text:'Do not enter card numbers, passwords, Social Security or tax ID numbers.'})),
  h('button', { type: 'submit', text: 'Send in for review' }));
  const sections=[...el.querySelectorAll('fieldset')],submit=el.querySelector('button[type=submit]');let step=0;
  const count=h('p',{class:'form-step-count',role:'status','aria-live':'polite'});
  const back=h('button',{type:'button',class:'ghost',text:'Back',onclick:()=>showStep(step-1,true)});
  const forward=h('button',{type:'button',text:'Continue',onclick:()=>{
    const invalid=[...sections[step].querySelectorAll('textarea,input,select')].find(input=>!input.checkValidity());
    if(invalid)return invalid.reportValidity();showStep(step+1,true);
  }});
  const showStep=(index,focus=false)=>{step=index;sections.forEach((section,i)=>{section.hidden=i!==step;});count.textContent=`Form section ${step+1} of ${sections.length} · ${form.sections[step].title}`;back.hidden=step===0;forward.hidden=step===sections.length-1;submit.hidden=step!==sections.length-1;if(focus){sections[step].querySelector('legend').focus();sections[step].scrollIntoView({block:'start',behavior:'instant'});}};
  el.prepend(count);el.append(h('div',{class:'form-step-controls row'},back,forward));
  el.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'&&step<sections.length-1){e.preventDefault();forward.click();}});
  showStep(0);
  return el;
}

async function brainTab({ client }) {
  if (state.policy === undefined) state.policy = (await api('/api/brain/policy')).policy;
  const p = state.policy;
  const out = [h('h2', { text: 'FlowBrain' }), h('p', { class: 'muted', text: 'Drafts only. Read and edit before you use anything with a client. Prices and claims come only from the owner-approved list.' })];
  // Local AI prep notes
  const notesOut = h('div');
  const rf = h('form', { onsubmit: action(async () => {
    notesOut.replaceChildren(h('p', { class: 'muted', text: 'Drafting call prep. This can take up to a minute...' }));
    const r = await api('/api/brain/research', { client_id: client.id, business_name: val(rf, 'business_name'), industry: val(rf, 'industry'), location: rf.elements.location.value, notes: rf.elements.notes.value });
    notesOut.replaceChildren(h('p', { class: 'hint', text: 'AI draft. Check every fact before you use it with a client.' }), h('pre', { text: r.findings || 'No findings returned.' }),
      r.sources?.length ? h('ul', { class: 'list sources' }, r.sources.map(x => h('li', {}, h('a', { href: x.url, target: '_blank', rel: 'noopener noreferrer', text: x.title || x.url })))) : null);
  }) }, h('h3', { text: '1. Call prep (AI draft)' }),
  ...field('Business name', inp('business_name', 'text', { value: client.name })), ...field('Industry', inp('industry', 'text', { placeholder: 'e.g. plumbing, auto detailing' })),
  ...field('Location (optional)', h('input', { name: 'location', placeholder: 'San Antonio, TX' })), ...field('Your notes (optional)', h('textarea', { name: 'notes' })),
  h('button', { type: 'submit', text: 'Draft call prep' }), notesOut);
  out.push(rf);
  // Approved pitch plan
  if (!p) { out.push(h('h3', { text: '2. Pitch plan' }), h('p', { class: 'muted', text: 'The owner has not approved claims and prices yet (Team & settings).' })); return out; }
  const offerSel = h('select', { name: 'offer' }, p.offers.map(o => h('option', { value: o.id, text: `${o.name} — ${o.price_text}` })));
  const planOut = h('div');
  const pf = h('form', { onsubmit: action(async () => {
    const r = await api('/api/brain/plan', { client_id: client.id, business_name: val(pf, 'business_name'), industry: val(pf, 'industry'), pain_point: val(pf, 'pain_point'), offer_id: offerSel.value });
    const sec = (t, x) => [h('h3', { text: t }), h('pre', { text: Array.isArray(x) ? x.map(v => '• ' + v).join('\n') : x })];
    planOut.replaceChildren(...sec('Discovery questions', r.discovery), ...sec('Pitch', r.pitch),
      h('a',{class:'button ghost',href:WORKING_EXAMPLE,target:'_blank',rel:'noopener noreferrer',text:'See a working example — V Performance ↗'}),
      ...sec('Objections', Object.entries(r.objections).map(([k, v]) => `${k.replace('_', ' ')}: ${v}`)), ...sec('Close', r.close),
      ...sec('Follow-up draft', r.follow_up), ...sec('Onboarding steps', r.onboarding), ...sec('Rules', r.holds));
  }) }, h('h3', { text: `2. Pitch plan (approved list rev. ${p.revision})` }),
  ...field('Business name', inp('business_name', 'text', { value: client.name })), ...field('Industry', inp('industry')),
  ...field('The problem they told you about', h('textarea', { name: 'pain_point', required: true })), ...field('Offer', offerSel),
  h('button', { type: 'submit', text: 'Build pitch plan' }), planOut);
  out.push(pf);
  return out;
}

// ---------- my login (every role) ----------
function loginPanel() {
  const { user } = state.dash;
  const f = h('form', { onsubmit: action(async () => {
    if (val(f, 'next') !== val(f, 'again')) throw Error('The two new passwords do not match.');
    await api('/api/auth/password', { current_password: val(f, 'current'), new_password: val(f, 'next') });
    f.reset(); toast('Password changed. Your other devices were signed out.');
  }) }, h('h2', { text: 'Change password' }),
    h('p', { class: 'muted', text: `Signed in as ${user.name} (${user.email}).` }),
    ...field('Current password', inp('current', 'password', { autocomplete: 'current-password' })),
    ...field('New password (12 or more characters)', inp('next', 'password', { minlength: 12, maxlength: 128, autocomplete: 'new-password' })),
    ...field('New password again', inp('again', 'password', { minlength: 12, maxlength: 128, autocomplete: 'new-password' })),
    h('button', { type: 'submit', text: 'Change password' }));
  return h('div', {}, h('section', { class: 'card login-card' }, f));
}

// ---------- owner: team & settings ----------
function teamPanel() {
  const { reps, clients } = state.dash;
  const linkOut = h('div');
  const roleSel = h('select', { name: 'role' }, h('option', { value: 'rep', text: 'Salesperson' }), h('option', { value: 'client', text: 'Client' }));
  const clientSel = h('select', { name: 'client' }, clients.filter(c => c.status !== 'cancelled').map(c => h('option', { value: c.id, text: c.name })));
  const clientWrap = h('div', {}, ...field('Their account', clientSel)); clientWrap.hidden = true;
  roleSel.addEventListener('change', () => { clientWrap.hidden = roleSel.value !== 'client'; });
  const inv = h('form', { onsubmit: action(async () => {
    const r = await api('/api/invites', { role: roleSel.value, email: val(inv, 'email'), client_id: roleSel.value === 'client' ? Number(clientSel.value) : undefined });
    const copy = h('button', { type: 'button', class: 'small', onclick: action(async () => { await navigator.clipboard.writeText(r.invitation); toast('Link copied.'); }) }, 'Copy link');
    linkOut.replaceChildren(h('p', { class: 'copy' }, h('code', { text: r.invitation })), copy, h('p', { class: 'muted', text: `Works for ${r.expires_in_hours} hours, once. ${r.delivery}` }));
  }) }, h('h2', { text: 'Invite someone' }), ...field('They are a', roleSel), clientWrap, ...field('Their email', inp('email', 'email')),
  h('button', { type: 'submit', text: 'Make invite link' }), linkOut);

  const resetOut = h('div');
  const person = (u, detail) => h('li', { class: 'person-row' },
    h('span', { class: 'person-id' }, h('b', { text: u.name }), h('small', { text: detail })),
    h('span', { class: 'person-actions' }, u.active ? [
      h('button', { type: 'button', class: 'ghost small', onclick: action(async () => {
        const r = await api('/api/users/reset', { user_id: u.id });
        resetOut.replaceChildren(h('p', { class: 'muted', text: `Password reset link for ${u.name}:` }), h('p', { class: 'copy' }, h('code', { text: r.link })),
          h('button', { type: 'button', class: 'small', onclick: action(async () => { await navigator.clipboard.writeText(r.link); toast('Link copied.'); }) }, 'Copy link'),
          h('p', { class: 'muted', text: `Works once, for ${r.expires_in_hours} hours. ${r.delivery}` }));
        resetOut.scrollIntoView({ block: 'nearest' });
      }) }, 'Reset password'),
      h('button', { type: 'button', class: 'ghost small', onclick: action(async () => {
        if (!confirm(`Turn off ${u.name}'s access? They are signed out right away.`)) return;
        await api('/api/users/disable', { user_id: u.id }); await refresh(); render(); toast('Access turned off.');
      }) }, 'Turn off access')] : [h('span', { class: 'pill', text: 'Off' }),
      h('button', { type: 'button', class: 'ghost small', onclick: action(async () => { await api('/api/users/enable', { user_id: u.id }); await refresh(); render(); toast('Access turned back on.'); }) }, 'Turn back on')]));
  const clientUsers = state.dash.client_users || [];
  const team = h('section', { class: 'card' }, h('h2', { text: 'Salespeople' }), reps.length ? h('ul', { class: 'list people' }, reps.map(r => person(r, r.email))) : h('p', { class: 'muted', text: 'No salespeople yet. Invite one above.' }),
    h('h2', { class: 'subhead', text: 'Client logins' }), clientUsers.length ? h('ul', { class: 'list people' }, clientUsers.map(u => person(u, `${u.email} · ${u.client_name || 'No account'}`))) : h('p', { class: 'muted', text: 'No client logins yet. Invite a client above.' }),
    resetOut);

  return h('div', {}, h('section', { class: 'card' }, inv), team, policyCard());
}
function policyCard() {
  const card = h('section', { class: 'card' }, h('h2', { text: 'FlowBrain approved claims and prices' }), h('p', { text: 'Loading...' }));
  api('/api/brain/policy').then(({ policy: p }) => {
    state.policy = p;
    const packages=h('div',{class:'policy-packages'});
    const addPackage=(offer={})=>{
      if(packages.children.length>=12)return toast('You can approve up to 12 packages.',true);
      const row=h('fieldset',{'data-offer-id':offer.id||'offer_'+crypto.randomUUID()},h('legend',{text:'Your package'}),
        ...field('Package name',h('input',{'data-offer-field':'name',required:true,maxlength:100,value:offer.name||''})),
        ...field('Exact approved price',h('input',{'data-offer-field':'price_text',required:true,maxlength:300,value:offer.price_text||'',placeholder:'Write the full setup and recurring price, if applicable'})),
        ...field('What is included',h('textarea',{'data-offer-field':'scope',required:true,maxlength:1000,rows:3,text:offer.scope||''})),
        h('button',{type:'button',class:'ghost small',text:'Remove package',onclick:()=>row.remove()}));packages.append(row);
    };
    (p?.offers?.length?p.offers:[{}]).forEach(addPackage);
    const f = h('form', { onsubmit: action(async () => {
      const offers=[...packages.children].map(row=>({id:row.dataset.offerId,...Object.fromEntries([...row.querySelectorAll('[data-offer-field]')].map(input=>[input.dataset.offerField,input.value.trim()]))}));
      const policy = { revision: val(f, 'revision'), terms_reference: val(f, 'terms'), claims: f.elements.claims.value.split('\n').map(s => s.trim()).filter(Boolean), offers, approved: f.elements.approved.checked };
      await api('/api/brain/policy', { policy }); state.policy = undefined; toast('Approved list saved. Salespeople see it right away.'); render();
    }) },
    h('aside', { class: 'system-guidance' },h('span',{class:'system-label-inline',text:'FLOWBUILT GUIDANCE'}),h('p',{text:'First list the capabilities you can actually deliver. Then add your packages and exact prices. Only you can approve this list; salespeople cannot change it.'})),
    ...field('Name this approved list', inp('revision', 'text', { value: p?.revision || 'Owner-approved list v1' })),
    ...field('Your approved service agreement reference', inp('terms', 'text', { value: p?.terms_reference || '', placeholder: 'Name the approved agreement used with these packages' })),
    ...field('Approved claims, one per line', h('textarea', { name: 'claims', required: true, rows: 5, text: (p?.claims || []).join('\n') })),
    packages,h('button',{type:'button',class:'ghost',text:'+ Add another package',onclick:()=>addPackage()}),
    h('label', {}, h('input', { type: 'checkbox', name: 'approved', required: true }), 'I approve these claims and prices for sales use'),
    h('button', { type: 'submit', text: 'Save approved list' }));
    card.replaceChildren(card.firstChild, f);
  }).catch(e => card.replaceChildren(h('p', { class: 'error', text: e.message })));
  return card;
}

// ---------- alerts ----------
function maxAttention() { return Math.max(0, ...state.dash.events.filter(e => e.attention).map(e => e.id)); }
function updateBell() {
  const n = state.dash.notification_count; const c = $('bell-count');
  c.textContent = String(n); c.hidden = !n; document.title = n ? `(${n}) FlowBuilt` : 'FlowBuilt';
  const updates=main.querySelector('.owner-nav-item[data-view="updates"]');
  if(updates){let badge=updates.querySelector('.nav-badge');if(n){if(!badge){badge=h('span',{class:'nav-badge'});updates.append(badge);}badge.textContent=String(n);}else badge?.remove();}
}
let poll;
function startPolling() { stopPolling(); poll = setInterval(checkUpdates, 30000); }
function stopPolling() { clearInterval(poll); }
async function checkUpdates() {
  try {
    await refresh();
    const fresh = state.dash.events.filter(e => e.attention && e.id > state.lastNotified);
    state.lastNotified = Math.max(state.lastNotified, maxAttention());
    updateBell();
    if(fresh.length&&!document.hidden)toast(`${fresh.length} new ${fresh.length===1?'update':'updates'}. Open ${state.dash.user.role==='client'?'Updates':'Activity'} to review. Drafts stay unchanged.`);
    // One grouped alert per check, only when the window is in the background, so it never floods.
    if (fresh.length && document.hidden && state.dash.preferences.notify_open && 'Notification' in window && Notification.permission === 'granted')
      new Notification('FlowBuilt', { body: fresh.length === 1 ? fresh[0].subject : `${fresh.length} updates need your attention`, tag: 'flowhq' });
    // Refresh only the Updates list so nothing half-typed elsewhere is lost.
    if (fresh.length) $('feed')?.replaceWith(feedCard());
  } catch (e) { if (e.status === 401) showLogin(); }
}

// ---------- practice mode ----------
function practiceControls() {
  const btn = $('practice'), help = $('tour-btn');
  btn.hidden = state.dash.user.role !== 'owner' && !state.practice;
  btn.textContent = state.practice ? 'Exit practice' : 'Practice mode';
  btn.setAttribute('aria-pressed', String(state.practice));
  help.hidden = !state.practice;
}
async function setPractice(on) {
  if (on) { const real = (await realApi('/api/dashboard')).user; if (real.role !== 'owner') throw Error('Practice mode is for the owner.'); window.Practice.seed(real); }
  state.practice = on; state.clientId = on ? 9001 : null; state.view = 'client'; state.tab = 'overview'; state.lastNotified = 0;
  state.tour = on ? 0 : null;
  await refresh(); state.lastNotified = maxAttention(); practiceControls(); render();
  toast(on ? 'Practice mode on. Nothing you do here is saved or sent.' : 'Back to your live accounts.');
}
function practiceBanner() {
  let bar = $('practice-bar');
  if (!state.practice) { bar?.remove(); document.body.classList.remove('practicing'); return; }
  document.body.classList.add('practicing');
  if (bar) return;
  bar = h('div', { id: 'practice-bar', role: 'status' },
    h('b', { text: 'PRACTICE' }), h('span', { text: ' Sample data only. Nothing is sent or saved to real accounts.' }),
    h('button', { type: 'button', class: 'small ghost', onclick: action(async () => { window.Practice.reset(); state.clientId = 9001; state.tab = 'overview'; await refresh(); render(); toast('Practice data reset.'); }) }, 'Reset practice data'),
    h('button', { type: 'button', class: 'small', onclick: action(async () => setPractice(false)) }, 'Exit practice'));
  document.querySelector('header.top').after(bar);
}
const TOUR = [
  { title: 'Your accounts', text: 'Every business you work with is on Overview with its stage. "Sample Shop Co." is open now. Use "← Workflow" to see them all.', go: { tab: 'overview' } },
  { title: '1. Intake', text: 'Open the Forms tab. Pat\'s intake form is already in. Click it to read the answers. You can also fill in a form for the client here.', go: { tab: 'forms' } },
  { title: '2. Messages', text: 'In Messages, click "Question about start date" to read it, then post a reply at the bottom. Practice messages are never emailed or texted.', go: { tab: 'messages' } },
  { title: '3. Approvals', text: 'Click "Sample Shop wants the Launch package" and press Approve. Approvals are what let an account move to the Approved stage.', go: { tab: 'messages' } },
  { title: '4. Stage tracker and Next line', text: 'Back on Overview, the row of 6 stages shows where the account is, and the "Next" line tells you what to do. Write what happened in "Evidence" and press "Move to Review". Try Demo Detailing too: approve its request, then move it to Approved.', go: { tab: 'overview' } },
  { title: 'You\'re done', text: 'Press "Reset practice data" any time to start over, or "Exit practice" to go back to your real accounts. Reopen this guide with the ? button.', go: null },
];
function tourCard() {
  $('tour')?.remove();
  if (!state.practice || state.tour === null) return;
  const i = state.tour, step = TOUR[i];
  const goto = n => () => { state.tour = n; const g = TOUR[n]?.go; if (g) { state.view = 'client'; state.clientId = state.clientId || 9001; state.tab = g.tab; } render(); };
  document.body.append(h('aside', { id: 'tour', 'aria-label': 'Practice walkthrough' },
    h('span', { class: 'muted', text: `Step ${i + 1} of ${TOUR.length}` }), h('h3', { text: step.title }), h('p', { text: step.text }),
    h('div', { class: 'row' },
      i > 0 ? h('button', { type: 'button', class: 'ghost small', onclick: goto(i - 1) }, 'Back') : null,
      i < TOUR.length - 1 ? h('button', { type: 'button', class: 'small', onclick: goto(i + 1) }, 'Next') : null,
      h('button', { type: 'button', class: 'ghost small', onclick: () => { state.tour = null; render(); } }, i < TOUR.length - 1 ? 'Skip' : 'Close'))));
}
$('practice').addEventListener('click', action(async () => setPractice(!state.practice)));
$('tour-btn').addEventListener('click', () => { state.tour = 0; render(); });

$('logout').addEventListener('click', action(async () => { await realApi('/api/auth/logout', {}); state.practice = false; state.tour = null; practiceBanner(); tourCard(); state.dash = null; state.clientId = null; showLogin(); }));
$('bell').addEventListener('click', () => { if (state.dash) { if(state.dash.user.role==='owner')return ownerGo('updates');state.view = 'client'; render(); $('feed')?.scrollIntoView({ behavior: 'smooth' }); } });
document.addEventListener('keydown',e=>{if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.closest('input,textarea,select,[contenteditable]')){const search=$('account-search');if(search){e.preventDefault();search.focus();}}});

(async function boot() {
  const hash = new URLSearchParams(location.hash.slice(1));
  const setup = hash.get('setup'), invite = hash.get('invite'), reset = hash.get('reset');
  if (setup || invite || reset) history.replaceState(null, '', location.pathname); // keep tokens out of the address bar
  try {
    const { setup_required } = await api('/api/auth/status');
    if (setup_required) return setup ? showSetup(setup) : authCard('Setup needed', 'Open the private setup link to create the owner account.', [], 'Reload', async () => location.reload());
    if (invite) return showJoin(invite);
    if (reset) return showReset(reset);
    await loadApp();
  } catch (e) { if (e.status === 401) showLogin(); else main.replaceChildren(h('p', { class: 'error', text: e.message })); }
})();

// Client portals wear the client's own brand (owner request 2026-12-05). FlowBuilt stays as a small "Powered by" mark.
function applyClientBrand() {
  const c = state.clientId ? state.dash.clients.find(x => x.id === state.clientId) : null;
  const root = document.documentElement.style, logo = document.querySelector('.top .brand img');
  if (logo && !logo.dataset.flow) logo.dataset.flow = logo.getAttribute('src');
  if (!c || (!c.brand_color && !c.has_logo)) { ['--accent', '--accent-ink'].forEach(k => root.removeProperty(k)); if (logo) { logo.src = logo.dataset.flow; logo.alt = 'FlowBuilt'; } $('powered')?.remove(); return; }
  if (c.brand_color) { const n = parseInt(c.brand_color.slice(1), 16), lum = (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; root.setProperty('--accent', c.brand_color); root.setProperty('--accent-ink', lum > 0.6 ? '#1c1c1c' : '#ffffff'); }
  if (logo && c.has_logo) { logo.src = `/api/client/logo?id=${c.id}&v=${c.logo_v}`; logo.alt = c.name; }
  if (!$('powered')) document.querySelector('.top .brand')?.append(h('small', { id: 'powered', class: 'powered', text: 'Powered by FlowBuilt' }));
}
function brandEditor(client) {
  const color = h('input', { type: 'color', value: client.brand_color || '#c2d694', 'aria-label': 'Brand color' });
  const file = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', 'aria-label': 'Logo file' });
  const save = action(async () => {
    const body = { client_id: client.id, brand_color: color.value };
    const f = file.files[0];
    if (f) { if (f.size > 290000) throw new Error('Use a logo under 300 KB.'); body.brand_logo = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); }); }
    await api('/api/client/brand', body); await refresh(); render(); toast('Brand saved. Their portal now uses it.');
  });
  return h('details', { class: 'brand-editor' }, h('summary', { text: 'Their brand: color and logo' }),
    h('p', { class: 'muted', text: 'Their portal shows in these colors with their logo, plus a small "Powered by FlowBuilt".' }),
    h('div', { class: 'row' }, h('label', {}, 'Main color ', color), h('label', {}, 'Logo ', file), h('button', { type: 'button', onclick: save }, 'Save brand')));
}

// Every client gets the referral deal from day one of onboarding.
function referralCard(role) {
  return h('aside', { class: 'referral-card' },
    h('b', { text: role === 'client' ? 'Refer a business, get paid.' : 'Referral deal (shown to this client too)' }),
    h('span', { text: 'Send us a business that needs a website or more work. When they sign up you get $50 (Essentials), $100 (Launch), $150 (Growth) or $200 (Dominate), paid after their first month clears, or take it as credit on your monthly bill.' }),
    h('a', { href: '/site/partners.html', target: '_blank', rel: 'noopener', text: 'Referral details and sign-up ↗' }));
}
