// Live new-lead alerts for every owner page (/owner, /onboarding, /audit).
// A bell in the corner shows how many quote requests you haven't opened. Tap it to see them,
// tap one to open the full request. New arrivals slide in as a clickable card (and a pop-up,
// if you turned those on). Checks every 20 seconds while the page is open.
(() => {
  if (window.VPAlerts) return;
  const POLL_MS = 20000;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const when = (d) => (d ? new Date(d).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');
  const onOwner = location.pathname.replace(/\.html$/, '') === '/owner';
  const href = (id) => (onOwner ? '' : '/owner') + '#lead/' + id;
  const title = (l) => (l.kind === 'commercial' && l.company ? l.company : l.name) || 'Quote request';
  const detail = (l) => [l.service, l.vehicle].filter(Boolean).join(' · ') || 'Quote request';
  const seenLocal = () => { try { return new Set(JSON.parse(localStorage.getItem('vp_seen_leads') || '[]').map(Number)); } catch { return new Set(); } };
  const baseTitle = document.title.replace(/^\(\d+\)\s*/, '');
  let known = null, open = false, list = [], timer = null;

  const css = document.createElement('style');
  css.textContent = `
  #vp-bell{position:fixed;right:16px;bottom:16px;z-index:9998;display:flex;align-items:center;gap:8px;background:#141417;color:#f5f5f5;border:1px solid #f5c518;border-radius:999px;padding:10px 16px;font:700 14px system-ui,sans-serif;cursor:pointer;box-shadow:0 6px 24px #0008}
  #vp-bell[hidden]{display:none}#vp-bell .c{background:#f5c518;color:#111;border-radius:999px;min-width:22px;padding:2px 7px;text-align:center}
  #vp-bell.zero{border-color:#3a3a3f}#vp-bell.zero .c{background:#3a3a3f;color:#ddd}
  #vp-panel{position:fixed;right:16px;bottom:70px;z-index:9999;width:min(380px,calc(100vw - 32px));max-height:min(70vh,560px);overflow:auto;background:#141417;color:#f5f5f5;border:1px solid #3a3a3f;border-radius:10px;box-shadow:0 12px 40px #000a;font:14px/1.4 system-ui,sans-serif}
  #vp-panel[hidden]{display:none}#vp-panel h3{margin:0;padding:14px 16px 10px;font-size:15px;border-bottom:1px solid #2a2a2e}
  #vp-panel a.it{display:block;padding:12px 16px;border-bottom:1px solid #2a2a2e;color:inherit;text-decoration:none}#vp-panel a.it:hover,#vp-panel a.it:focus{background:#f5c5181a;outline:none}
  #vp-panel a.it b{display:block;font-size:15px}#vp-panel a.it span{color:#a1a1aa;font-size:13px}#vp-panel a.it em{float:right;font-style:normal;color:#f5c518;font-weight:700}
  #vp-panel .ft{display:flex;justify-content:space-between;gap:8px;padding:10px 16px}#vp-panel .ft a,#vp-panel .ft button{color:#f5c518;background:none;border:0;font:700 13px system-ui;cursor:pointer;padding:0;text-decoration:none}
  #vp-panel .none{padding:16px;color:#a1a1aa}
  #vp-pop{position:fixed;right:16px;bottom:70px;z-index:10000;width:min(360px,calc(100vw - 32px));background:#1b1b1f;color:#fff;border:1px solid #f5c518;border-left:4px solid #f5c518;border-radius:10px;padding:14px 16px;box-shadow:0 12px 40px #000a;font:14px/1.4 system-ui,sans-serif;text-decoration:none;display:block;animation:vpin .25s ease-out}
  #vp-pop small{display:block;color:#f5c518;font-weight:800;letter-spacing:.08em;font-size:11px}#vp-pop b{display:block;font-size:16px;margin:2px 0}#vp-pop span{color:#c9c9cf}
  @keyframes vpin{from{transform:translateY(12px);opacity:0}to{transform:none;opacity:1}}`;
  document.head.appendChild(css);

  const bell = document.createElement('button');
  bell.id = 'vp-bell'; bell.type = 'button'; bell.hidden = true; bell.setAttribute('aria-haspopup', 'true');
  const panel = document.createElement('div');
  panel.id = 'vp-panel'; panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'New leads');
  document.body.append(bell, panel);

  function paint(count) {
    bell.hidden = false;
    bell.classList.toggle('zero', !count);
    bell.innerHTML = `<span aria-hidden="true">🔔</span> New leads <span class="c">${count}</span>`;
    bell.setAttribute('aria-label', `${count} new leads. Open the list.`);
    document.title = (count ? `(${count}) ` : '') + baseTitle;
    panel.innerHTML = `<h3>${count ? `${count} new quote request${count === 1 ? '' : 's'}` : 'No new leads'}</h3>`
      + (list.length ? list.map((l) => `<a class="it" href="${href(l.id)}"><em>Open →</em><b>${esc(title(l))}</b><span>${esc(detail(l))}</span><br><span>${esc(l.phone || '')} · ${when(l.created_at)}${l.buyer_id ? '' : ' · not sent to a shop'}</span></a>`).join('')
        : '<div class="none">You\'re caught up. New quote requests show up here within 20 seconds.</div>')
      + `<div class="ft"><a href="${onOwner ? '' : '/owner'}#new">See all new leads</a>${'Notification' in window && Notification.permission === 'default' ? '<button type="button" id="vp-notify">Turn on pop-up alerts</button>' : ''}</div>`;
  }
  function pop(l, n) {
    document.getElementById('vp-pop')?.remove();
    const a = document.createElement('a');
    a.id = 'vp-pop'; a.href = n > 1 ? (onOwner ? '#new' : '/owner#new') : href(l.id);
    a.innerHTML = `<small>NEW LEAD${n > 1 ? 'S' : ''}</small><b>${n > 1 ? `${n} new quote requests` : esc(title(l))}</b><span>${n > 1 ? 'Tap to review them' : esc(detail(l)) + ' · tap to open'}</span>`;
    a.addEventListener('click', () => a.remove());
    document.body.appendChild(a);
    setTimeout(() => a.remove(), 15000);
    if ('Notification' in window && Notification.permission === 'granted') {
      try { const note = new Notification(n > 1 ? `${n} new V Performance leads` : `New lead: ${title(l)}`, { body: n > 1 ? 'Tap to review them.' : detail(l), tag: 'vp-lead-' + l.id }); note.onclick = () => { window.focus(); location.href = a.href; }; } catch {}
    }
  }
  async function check() {
    const pin = sessionStorage.getItem('vr_pin');
    if (!pin || document.visibilityState !== 'visible') return;
    let data;
    try {
      const r = await fetch('/api/owner?alerts=1', { headers: { 'x-admin-pin': pin } });
      if (!r.ok) return;
      data = await r.json();
    } catch { return; }
    const seen = seenLocal();
    list = (data.leads || []).filter((l) => !seen.has(Number(l.id)));
    const count = Math.max(0, Number(data.count || 0) - (data.leads || []).filter((l) => seen.has(Number(l.id))).length);
    const ids = new Set(list.map((l) => Number(l.id)));
    if (known) {
      const arrived = list.filter((l) => !known.has(Number(l.id)));
      if (arrived.length) { pop(arrived[0], arrived.length); window.dispatchEvent(new CustomEvent('vp-new-leads', { detail: arrived })); }
    }
    known = new Set([...(known || []), ...ids]);
    paint(count);
  }
  bell.addEventListener('click', () => { open = !open; panel.hidden = !open; });
  panel.addEventListener('click', async (e) => {
    if (e.target.id === 'vp-notify') { try { await Notification.requestPermission(); } catch {} paint(list.length); return; }
    if (e.target.closest('a')) { open = false; panel.hidden = true; }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) { open = false; panel.hidden = true; bell.focus(); } });
  document.addEventListener('click', (e) => { if (open && !panel.contains(e.target) && !bell.contains(e.target)) { open = false; panel.hidden = true; } });
  document.addEventListener('visibilitychange', check);
  window.addEventListener('vp-leads-reviewed', () => setTimeout(check, 300));
  const start = () => { if (timer) return; check(); timer = setInterval(check, POLL_MS); };
  window.VPAlerts = { start, check };
  if (sessionStorage.getItem('vr_pin')) start();
})();
