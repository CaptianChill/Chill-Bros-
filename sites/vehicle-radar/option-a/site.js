// V Performance site: shared behavior for every page (menu, hours, tabs, gallery, quote form).
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const params = new URLSearchParams(location.search);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Mobile menu
  const burger = $('#burger'), menu = $('#menu');
  if (burger && menu) {
    const set = (open) => {
      document.body.classList.toggle('menu-open', open);
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };
    burger.addEventListener('click', () => set(!document.body.classList.contains('menu-open')));
    addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
  }

  // Header gets solid once scrolled
  const hdr = $('.hdr');
  if (hdr) { const f = () => hdr.classList.toggle('scrolled', scrollY > 24); addEventListener('scroll', f, { passive: true }); f(); }

  // Open / closed status in shop time (America/Chicago)
  const HOURS = { 0: null, 1: [9, 19], 2: [9, 19], 3: [9, 19], 4: [9, 19], 5: [9, 19], 6: [10, 17] };
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Chicago' }));
  const day = now.getDay(), h = now.getHours() + now.getMinutes() / 60, today = HOURS[day];
  const open = !!today && h >= today[0] && h < today[1];
  const fmt = (x) => (x > 12 ? x - 12 : x) + (x >= 12 ? ' PM' : ' AM');
  let label;
  if (open) label = 'Open now · until ' + fmt(today[1]);
  else {
    let d = day;
    if (today && h < today[0]) label = 'Closed · opens ' + fmt(today[0]) + ' today';
    else {
      do { d = (d + 1) % 7; } while (!HOURS[d]);
      const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      label = 'Closed · opens ' + (d === (day + 1) % 7 ? 'tomorrow' : names[d]) + ' ' + fmt(HOURS[d][0]);
    }
  }
  $$('[data-open-status]').forEach((el) => { el.textContent = label; el.classList.toggle('is-open', open); });
  $$('[data-day]').forEach((row) => row.classList.toggle('today', Number(row.dataset.day) === day));

  // Reveal on scroll
  const rev = $$('.rv');
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    rev.forEach((el) => io.observe(el));
  } else rev.forEach((el) => el.classList.add('in'));

  // Services tabs (?c=wraps opens that tab)
  const tabs = $$('[role="tab"]');
  if (tabs.length) {
    const show = (tab, focus) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        $('#' + t.getAttribute('aria-controls')).hidden = !on;
      });
      if (focus) tab.focus();
      const u = new URL(location); u.searchParams.set('c', tab.dataset.c); history.replaceState(null, '', u);
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => show(t));
      t.addEventListener('keydown', (e) => {
        const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (k) { e.preventDefault(); show(tabs[(i + k + tabs.length) % tabs.length], true); }
      });
    });
    show(tabs.find((t) => t.dataset.c === params.get('c')) || tabs[0]);
  }

  // Gallery filters + lightbox
  const chips = $$('[data-filter]'), shots = $$('.shot');
  chips.forEach((c) => c.addEventListener('click', () => {
    chips.forEach((x) => x.setAttribute('aria-pressed', String(x === c)));
    shots.forEach((s) => { s.hidden = c.dataset.filter !== 'all' && s.dataset.cat !== c.dataset.filter; });
  }));
  const lb = $('#lightbox');
  if (lb && shots.length) {
    const img = $('img', lb), cap = $('.lb-cap', lb);
    let idx = 0;
    const visible = () => shots.filter((s) => !s.hidden);
    const go = (i) => {
      const v = visible(); idx = (i + v.length) % v.length;
      const s = v[idx], im = $('img', s);
      img.src = im.currentSrc || im.src; img.alt = im.alt; cap.textContent = s.dataset.cap || im.alt;
    };
    shots.forEach((s) => s.addEventListener('click', () => { go(visible().indexOf(s)); lb.showModal(); }));
    $('.lb-prev', lb).addEventListener('click', () => go(idx - 1));
    $('.lb-next', lb).addEventListener('click', () => go(idx + 1));
    $('.lb-close', lb).addEventListener('click', () => lb.close());
    lb.addEventListener('click', (e) => { if (e.target === lb) lb.close(); });
    lb.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') go(idx + 1); if (e.key === 'ArrowLeft') go(idx - 1); });
  }

  // Videos: tap to play / pause, autoplay muted when in view
  $$('.reel').forEach((r) => {
    const v = $('video', r), b = $('.pp', r);
    const sync = () => { r.classList.toggle('playing', !v.paused); b.setAttribute('aria-label', v.paused ? 'Play video' : 'Pause video'); };
    const toggle = () => { r.dataset.user = '1'; if (v.paused) { v.play().catch(() => {}); } else v.pause(); };
    b.addEventListener('click', toggle); v.addEventListener('click', toggle);
    v.addEventListener('play', sync); v.addEventListener('pause', sync); sync();
    if ('IntersectionObserver' in window && !reduce) new IntersectionObserver(([e]) => {
      if (e.isIntersecting && r.dataset.user !== '1') { v.preload = 'auto'; v.play().catch(() => {}); }
      else if (!e.isIntersecting && !v.paused) v.pause();
    }, { threshold: 0.5 }).observe(r);
  });

  // Quote form: posts to /api/lead exactly like the current site.
  const form = $('#quote');
  if (!form) return;
  const SERVICES = {
    local: ['Performance upgrade / custom build', 'Engine tuning', 'Exhaust, downpipe, turbo or supercharger', 'Coilovers / suspension', 'Repair or diagnostic', 'Maintenance / oil change', 'Diesel service', 'Vinyl wrap', 'Paint protection film (PPF)', 'Window tint', 'Ceramic coating', 'Wheels / rims', 'Auto body / collision', 'Insurance claim', 'Not sure, need advice'],
    commercial: ['Fleet maintenance & repair', 'Fleet wrap / branding', 'Diesel service', 'Collision / body work', 'PPF or tint on company vehicles', 'Not sure, need advice'],
  };
  const g = (id) => document.getElementById(id);
  let KIND = 'local';
  const setKind = (k) => {
    KIND = k;
    $$('.door').forEach((d) => { d.classList.toggle('on', d.dataset.kind === k); d.setAttribute('aria-pressed', String(d.dataset.kind === k)); });
    const biz = k === 'commercial';
    g('biz').hidden = !biz;
    $$('input, select', g('biz')).forEach((f) => { f.disabled = !biz; });
    g('vehLabel').textContent = biz ? 'Example vehicle (optional)' : 'Vehicle (year, make, model)';
    g('vehicle').placeholder = biz ? 'e.g. 2024 Ford F-250' : 'e.g. 2021 BMW M4';
    g('service').innerHTML = SERVICES[k].map((s) => `<option>${s}</option>`).join('');
  };
  $$('.door').forEach((d) => d.addEventListener('click', () => setKind(d.dataset.kind)));
  setKind(params.get('for') === 'business' ? 'commercial' : 'local');
  const want = params.get('service');
  if (want && SERVICES[KIND].includes(want)) g('service').value = want;
  const submit = g('submit'), pd = g('preferred-date');
  const t = new Date(); t.setMinutes(t.getMinutes() - t.getTimezoneOffset()); pd.min = t.toISOString().slice(0, 10);
  submit.disabled = false;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (submit.disabled) return;
    const msg = g('msg'); msg.textContent = '';
    const data = Object.fromEntries(new FormData(form).entries());
    data.kind = KIND; data.site = 'vperformance'; data.consent = g('consent').checked;
    data.coverage = KIND === 'commercial' ? 'Fleet / business' : '';
    data.source = params.get('src')?.trim() || params.get('utm_source')?.trim() || (document.referrer ? new URL(document.referrer).hostname : 'direct');
    const fail = (text, id) => { msg.textContent = text; g(id).focus(); };
    if (KIND === 'commercial' && !data.company?.trim()) return fail('Please enter your business name.', 'company');
    if (!data.name.trim()) return fail('Please enter your name.', 'name');
    if (data.phone.replace(/\D/g, '').length < 10) return fail('Please enter a valid phone number.', 'phone');
    if (!g('email').validity.valid) return fail('Please enter a valid email address or leave it blank.', 'email');
    if (!pd.validity.valid) return fail('Please pick today or a future date.', 'preferred-date');
    if (!data.consent) return fail('Please check the box so the shop can contact you.', 'consent');
    if (pd.value) data.notes = ['Preferred appointment date: ' + pd.value, data.notes.trim()].filter(Boolean).join('\n');
    if (window.VP_PREVIEW) { g('formBody').hidden = true; const d = g('quote-confirmation'); d.hidden = false; d.querySelector('p').textContent = 'Preview only: on the live site this sends the request to the shop.'; d.focus(); return; }
    submit.disabled = true; const label = submit.textContent; submit.textContent = 'Sending…';
    try {
      const r = await fetch('/api/lead', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal: AbortSignal.timeout(15000) });
      const res = await r.json().catch(() => ({}));
      if (!r.ok || res?.ok !== true) { msg.textContent = typeof res?.error === 'string' ? res.error : 'We could not confirm receipt. Please try again or call the shop.'; return; }
      g('formBody').hidden = true;
      const done = g('quote-confirmation'); done.hidden = false; done.focus();
    } catch { msg.textContent = 'We could not confirm receipt. Please try again or call the shop.'; }
    finally { submit.disabled = false; submit.textContent = label; }
  });
})();
