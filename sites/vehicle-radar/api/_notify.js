// Customer + shop + owner notifications (email and text) with a durable outbox.
//
// NOTIFY_MODE controls what happens:
//   preview (default) - every message is written to vr_notifications as "held" and nothing is sent.
//                       The shop sees exactly what would go out on its Schedule tab.
//   live              - messages are sent. Email needs RESEND_API_KEY + NOTIFY_FROM_EMAIL,
//                       text needs TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN + TWILIO_FROM (or TWILIO_MESSAGING_SERVICE_SID).
//                       A channel without credentials is recorded as "skipped", never an error.
//   off               - nothing is recorded or sent.
// A notification never breaks the action that triggered it: every failure is caught and logged.
// The same event for the same record is recorded once (dedupe_key), so retries and double taps don't double-text.

const SHOP = {
  address: "13850 O'Connor Rd, Ste 102, San Antonio, TX 78233",
  phone: '(210) 857-3456', phoneRaw: '+12108573456', hours: 'Mon–Fri 9–7 · Sat 10–5',
};
const VP_MAPS = 'https://www.google.com/maps/dir/?api=1&destination=13850+O%27Connor+Rd+Ste+102+San+Antonio+TX+78233';
const fmtPhone = p => { const d = String(p || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''); return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : String(p || '').trim(); };
const zoneOk = tz => { try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch { return false; } };
// Who the customer hears from. V Performance keeps its own copy; every other shop gets its own name,
// phone, address, hours and time zone (from buyers + its saved setup), never V Performance's.
export function shopBrand(shop) {
  const isVP = !shop || (process.env.VPERFORMANCE_BUYER_ID && String(shop.id) === String(process.env.VPERFORMANCE_BUYER_ID)) || /v\s*performance/i.test(shop.business_name || '');
  if (isVP) return finish({ isVP: true, name: 'V Performance', ...SHOP, maps: VP_MAPS, tz: 'America/Chicago', logo: '' });
  const phone = fmtPhone(shop.phone), address = String(shop.address || '').trim().replace(/\s*\n\s*/g, ', ');
  return finish({ isVP: false, name: String(shop.business_name || 'Your shop').trim(), address, phone: phone || 'the shop', phoneRaw: e164(shop.phone),
    hours: String(shop.hours || '').trim(), logo: /^https:\/\//i.test(shop.logo_url || '') ? shop.logo_url : '',
    maps: address ? 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(address) : '', tz: zoneOk(shop.tz) ? shop.tz : 'America/Chicago' });
}
function finish(S) {
  return { ...S, addr: S.address ? S.address + '. ' : '', contact: [S.address, S.phone].filter(Boolean).join(' · '), when: whenIn(S.tz) };
}
export const notifyMode = () => (['live', 'preview', 'off'].includes(process.env.NOTIFY_MODE) ? process.env.NOTIFY_MODE : 'preview');
// Which channels can actually deliver right now (live mode plus provider keys).
export function channels() {
  const live = notifyMode() === 'live';
  const email = Boolean(process.env.RESEND_API_KEY && process.env.NOTIFY_FROM_EMAIL);
  const sms = Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && (process.env.TWILIO_FROM || process.env.TWILIO_MESSAGING_SERVICE_SID));
  return { mode: notifyMode(), email_keys: email, sms_keys: sms, email: live && email, sms: live && sms,
    owner_email: validEmail(process.env.OWNER_NOTIFY_EMAIL), owner_phone: Boolean(e164(process.env.OWNER_NOTIFY_PHONE)) };
}
export const siteUrl = () => String(process.env.PUBLIC_SITE_URL || 'https://sa-ppf-wrap-quotes.vercel.app').replace(/\/+$/, '');

const TZ = 'America/Chicago';
const money = c => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(c || 0) / 100);
const whenIn = tz => iso => { const d = new Date(iso); return Number.isFinite(d.getTime()) ? new Intl.DateTimeFormat('en-US', { timeZone: tz || TZ, weekday: 'long', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(d).replace(/, (\d+:\d+)/, ' at $1') : ''; };
const first = name => String(name || '').trim().split(/\s+/)[0] || 'there';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function e164(phone) {
  const d = String(phone || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  return d.length === 10 ? '+1' + d : '';
}
const t = s => String(s ?? '');
const validEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || ''));

// ---- Message copy. Each event returns { customer?, shop?, owner? }: { subject, lines[], cta?: [label, url], sms }.
const COPY = {
  lead_received: (c, S) => ({
    customer: { subject: `We got your request, ${first(c.customer.name)}`, eyebrow: 'Request received',
      heading: 'It’s with the shop.', lines: [`Thanks for reaching out about ${c.service ? c.service.toLowerCase() : 'your car'}${c.vehicle ? ` on your ${c.vehicle}` : ''}.`, 'We’ll get back to you shortly with your price and open times. Need it sooner? Call or text us.'],
      sms: `${S.name}: got your request${c.service ? ` for ${c.service}` : ''}, ${first(c.customer.name)}. We'll text you your price and open times shortly. Questions? ${S.phone}. Reply STOP to opt out.` },
    shop: { subject: `New lead: ${c.customer.name}${c.service ? ' · ' + c.service : ''}`, eyebrow: 'New lead',
      heading: c.customer.name, lines: [[c.service, c.vehicle].filter(Boolean).join(' · ') || 'Service not given', `Phone: ${c.customer.phone || 'n/a'}${c.customer.email ? ` · Email: ${c.customer.email}` : ''}`, c.notes ? `“${c.notes}”` : '', 'Call within the hour if you can. Quote requests go cold fast.'].filter(Boolean),
      cta: c.portalUrl ? ['Open your leads', c.portalUrl] : null,
      sms: `New lead: ${c.customer.name}, ${[c.service, c.vehicle].filter(Boolean).join(', ') || 'no details'}. Call ${c.customer.phone}.${c.portalUrl ? ' ' + c.portalUrl : ''}` },
    owner: { subject: `New lead: ${c.customer.name}${c.service ? ' · ' + c.service : ''}${c.shopName ? ' → ' + c.shopName : ' (unassigned)'}`, eyebrow: 'New lead',
      heading: c.customer.name, lines: [[c.service, c.vehicle].filter(Boolean).join(' · ') || 'Service not given', c.shopName ? `Sent to ${c.shopName}.` : 'Not routed to a shop yet. Assign it in your console.'],
      cta: ['Open console', siteUrl() + '/owner'], sms: `New lead: ${c.customer.name}, ${c.service || 'no service'}${c.shopName ? ' → ' + c.shopName : ' (unassigned)'}.` },
  }),
  visit_booked: (c, S) => ({
    customer: { subject: `You're booked: ${S.when(c.startsAt)}`, eyebrow: 'Appointment confirmed', heading: `See you ${S.when(c.startsAt).split(',')[0]}.`,
      lines: [`Your visit at ${S.name} is set for <b>${t(S.when(c.startsAt))}</b>.`, c.purpose ? `For: ${c.purpose}` : '', `${S.addr}Need to change it? Call or text ${S.phone}.`].filter(Boolean),
      cta: S.maps ? ['Get directions', S.maps] : null,
      sms: `${S.name}: you're booked for ${S.when(c.startsAt)}. ${S.addr}To change it call/text ${S.phone}.` },
    owner: { subject: `Booked: ${c.customer.name} · ${S.when(c.startsAt)}`, eyebrow: 'Visit booked', heading: c.customer.name, lines: [S.when(c.startsAt), c.purpose || ''].filter(Boolean), sms: `Booked: ${c.customer.name}, ${S.when(c.startsAt)}.` },
  }),
  visit_cancelled: (c, S) => ({
    customer: { subject: 'Your visit was cancelled', eyebrow: 'Appointment update', heading: 'Let’s find a new time.', lines: [`Your visit on ${t(S.when(c.startsAt))} was cancelled.`, `Call or text ${S.phone} and we'll get you rebooked.`],
      sms: `${S.name}: your ${S.when(c.startsAt)} visit was cancelled. Call/text ${S.phone} to rebook.` },
  }),
  quote_sent: (c, S) => ({
    customer: { subject: `Your quote is ready: ${c.title}`, eyebrow: 'Your quote', heading: c.title,
      lines: [`Hi ${t(first(c.customer.name))}, your price from ${S.name} is ready.`, `Total: <b>${money(c.totalCents)}</b>${c.depositCents ? ` · Deposit: ${money(c.depositCents)}` : ''}`, c.scheduling === 'customer' ? 'Approve it online, then pick a drop-off time that works for you.' : 'Approve it online and we’ll lock in your time.'],
      cta: ['Review & approve', c.link], sms: `${S.name}: your quote for ${c.title} is ready (${money(c.totalCents)}). Review & approve: ${c.link}` },
  }),
  quote_approved: (c, S) => ({
    customer: { subject: 'Approved. Thank you!', eyebrow: 'Quote approved', heading: 'You’re all set.',
      lines: c.scheduling === 'customer' ? ['Thanks for approving your quote. Pick the drop-off time that works best for you.'] : ['Thanks for approving your quote. We’ll confirm your drop-off time shortly.'],
      cta: c.scheduling === 'customer' ? ['Pick your time', c.link] : null,
      sms: c.scheduling === 'customer' ? `${S.name}: thanks for approving! Pick your drop-off time: ${c.link}` : `${S.name}: thanks for approving! We'll text you your confirmed time shortly.` },
    shop: { subject: `Approved: ${c.customer.name} · ${c.title} (${money(c.totalCents)})`, eyebrow: 'Quote approved', heading: `${c.customer.name} said yes.`,
      lines: [`${c.title} · ${money(c.totalCents)}`, c.scheduling === 'customer' ? 'They can pick a time from your open slots. You’ll get a heads-up when they book.' : 'Pick a time in your shop workspace and they’ll be told automatically.'],
      cta: c.workspaceUrl ? ['Open workspace', c.workspaceUrl] : null,
      sms: `Approved: ${c.customer.name}, ${c.title} (${money(c.totalCents)}). ${c.scheduling === 'customer' ? 'They pick the time.' : 'Schedule it in your workspace.'}` },
    owner: { subject: `Approved: ${c.customer.name} · ${money(c.totalCents)}`, eyebrow: 'Quote approved', heading: c.customer.name, lines: [`${c.title} · ${money(c.totalCents)}`], sms: `Approved: ${c.customer.name}, ${money(c.totalCents)}.` },
  }),
  job_booked: (c, S) => ({
    customer: { subject: `You're booked: ${S.when(c.startsAt)}`, eyebrow: 'Appointment confirmed', heading: `See you ${S.when(c.startsAt).split(',')[0]}.`,
      lines: [`Drop-off: <b>${t(S.when(c.startsAt))}</b>`, `Work: ${t(c.title)}`, 'Bring your keys and remove valuables. We’ll keep you posted while your car is with us.', S.contact],
      cta: S.maps ? ['Get directions', S.maps] : null,
      sms: `${S.name}: you're booked for ${S.when(c.startsAt)} (${c.title}). ${S.addr}Questions? ${S.phone}` },
    shop: c.bookedBy === 'customer' ? { subject: `${c.customer.name} booked ${S.when(c.startsAt)}`, eyebrow: 'Customer booked', heading: c.customer.name, lines: [`${S.when(c.startsAt)} · ${c.title}`], cta: c.workspaceUrl ? ['Open workspace', c.workspaceUrl] : null, sms: `${c.customer.name} booked ${S.when(c.startsAt)} for ${c.title}.` } : null,
    owner: { subject: `Job booked: ${c.customer.name} · ${S.when(c.startsAt)}`, eyebrow: 'Job booked', heading: c.customer.name, lines: [`${S.when(c.startsAt)} · ${c.title}`], sms: `Job booked: ${c.customer.name}, ${S.when(c.startsAt)}.` },
  }),
  job_rescheduled: (c, S) => ({
    customer: { subject: `New time: ${S.when(c.startsAt)}`, eyebrow: 'Appointment update', heading: 'Your time changed.', lines: [`Your drop-off for ${t(c.title)} is now <b>${t(S.when(c.startsAt))}</b>.`, `Questions? Call or text ${S.phone}.`],
      sms: `${S.name}: your drop-off is now ${S.when(c.startsAt)}. Questions? ${S.phone}` },
  }),
  invoice_sent: (c, S) => ({
    customer: { subject: `Invoice: ${money(c.balanceCents)} due`, eyebrow: 'Invoice', heading: `${money(c.balanceCents)} due`,
      lines: [`Your ${t(c.title)} is done. Thanks for choosing ${S.name}.`, `Total ${money(c.totalCents)}${c.paidCents ? ` · already paid ${money(c.paidCents)}` : ''}.`],
      cta: ['View invoice', c.link], sms: `${S.name}: your ${c.title} is done! ${money(c.balanceCents)} due. Invoice: ${c.link}` },
  }),
  invoice_paid: (c, S) => ({
    customer: { subject: 'Paid in full. Thank you!', eyebrow: 'Payment received', heading: 'Thank you.', lines: [`We received your payment. Invoice for ${t(c.title)} is paid in full (${money(c.totalCents)}).`],
      cta: ['View receipt', c.link], sms: `${S.name}: payment received, your invoice is paid in full. Thank you! ${c.link}` },
    shop: { subject: `Paid: ${c.customer.name} · ${money(c.totalCents)}`, eyebrow: 'Invoice paid', heading: c.customer.name, lines: [`${c.title} · ${money(c.totalCents)} paid in full.`], sms: `Paid in full: ${c.customer.name}, ${money(c.totalCents)}.` },
    owner: { subject: `Paid: ${c.customer.name} · ${money(c.totalCents)}`, eyebrow: 'Invoice paid', heading: c.customer.name, lines: [`${c.title} · ${money(c.totalCents)}`], sms: `Paid: ${c.customer.name}, ${money(c.totalCents)}.` },
  }),
  // Sent by the daily run the day after a job is paid in full (needs the shop's review link).
  review_request: (c, S) => ({
    customer: { subject: `How did we do, ${first(c.customer.name)}?`, eyebrow: 'Thank you', heading: 'Got a minute?',
      lines: [`Thanks for trusting ${S.name} with your ${t(c.title || 'car')}.`, 'If we earned it, a quick review helps a local shop more than you know. It takes about 30 seconds.', `Anything not right? Call or text ${S.phone} and we'll make it right.`],
      cta: ['Leave a review', c.link], unsubscribe: c.unsubscribe, sms: `${S.name}: thanks again for coming in! If we earned it, a quick review means a lot: ${c.link} Reply STOP to opt out.` },
  }),
  // Sent by the daily run months after a job (the shop sets how many).
  service_reminder: (c, S) => ({
    customer: { subject: `Time to check in on your ${c.vehicle || 'vehicle'}`, eyebrow: 'Service reminder', heading: 'Due for a check-in.',
      lines: [`Hi ${t(first(c.customer.name))}, it's been about ${c.months} months since your ${t(c.title || 'visit')} at ${S.name}.`, c.note || 'Book a quick check-in and we\u2019ll make sure everything still looks and runs right.'],
      cta: c.link ? ['Book a visit', c.link] : null, unsubscribe: c.unsubscribe,
      sms: `${S.name}: hi ${first(c.customer.name)}, it's been ~${c.months} months since your ${c.title || 'visit'}. Time for a check-in? ${c.link ? 'Book: ' + c.link + ' ' : ''}Or call ${S.phone}. Reply STOP to opt out.` },
  }),
  // BookedUp bill to a shop owner (from BookedUp, not from the shop).
  bill_sent: (c) => ({
    shop: { subject: `BookedUp bill: ${money(c.amountCents)} due`, eyebrow: 'BookedUp bill', heading: `${money(c.amountCents)} due`,
      lines: [t(c.description || 'Your BookedUp plan'), 'Pay by card online in a minute. Thank you for running your shop on BookedUp.'],
      cta: ['View and pay', c.link], sms: `BookedUp: your bill for ${c.description} (${money(c.amountCents)}) is ready. Pay online: ${c.link}` },
  }),
  // A shop paid its BookedUp bill online: heads-up to the owner.
  bill_paid: (c) => ({
    owner: { subject: `Paid: ${c.shopName} · ${money(c.amountCents)}`, eyebrow: 'BookedUp bill paid', heading: c.shopName, lines: [`${t(c.description || 'BookedUp bill')} · ${money(c.amountCents)} paid by card.`, c.setAside ? `Set aside for taxes: move ${money(c.setAside)} to your TAXES account (${c.setAsidePct}% of this payment, before rep commission; advisory, not tax advice).` : ''].filter(Boolean),
      cta: ['Open billing', siteUrl() + '/owner#billing'], sms: `BookedUp bill paid: ${c.shopName}, ${money(c.amountCents)}.${c.setAside ? ` Move ${money(c.setAside)} to TAXES.` : ''}` },
  }),
  // The watchdog found a problem, or one cleared (owner only).
  watch_alert: (c) => ({
    owner: { subject: `${c.resolved ? 'Fixed' : c.level === 'critical' ? 'URGENT' : 'Heads-up'}: ${t(c.title)}`, eyebrow: c.resolved ? 'BookedUp watchdog · cleared' : 'BookedUp watchdog',
      heading: t(c.title), lines: [t(c.detail), c.repair ? `What I already did: ${t(c.repair)}` : '', c.resolved ? 'This is back to normal.' : ''].filter(Boolean),
      cta: ['Open the owner console', siteUrl() + '/owner#health'], sms: `BookedUp ${c.resolved ? 'fixed' : c.level === 'critical' ? 'URGENT' : 'alert'}: ${t(c.title)}${c.repair ? ' (' + t(c.repair) + ')' : ''}`.slice(0, 300) },
  }),
  // Owner-only check that email and texts reach the owner's inbox and phone.
  test_message: () => ({
    owner: { subject: 'BookedUp test message', eyebrow: 'Test', heading: 'Messages work.', lines: ['This is a test from your BookedUp owner console. If you can read it, this channel is on.'], sms: 'BookedUp test: texts are working.' },
  }),
};
export const EVENTS = Object.keys(COPY);
// BookedUp itself as the sender (bills to shops, owner tests). Never a shop's name or V Performance's.
export const BOOKEDUP_BRAND = finish({ isVP: false, name: 'BookedUp', address: '', phone: '', phoneRaw: '', hours: 'Powered by Chill Pros', logo: '', maps: '', tz: 'America/Chicago' });

// Brand-kit email layout (dark header + V10 logo, violet-to-gold rule, white body, dark footer).
export function emailHtml(m, S = shopBrand(null)) {
  const logo = S.isVP ? siteUrl() + '/brand/vp-logo-full-480.png?v=10' : S.logo;
  const lines = m.lines.map(l => `<p style="margin:0 0 12px">${esc(l).replace(/&lt;(\/?)b&gt;/g, '<$1b>')}</p>`).join('');
  const cta = m.cta ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 4px"><tr><td style="background:#f4ec2a;background-image:linear-gradient(180deg,#fffb9a,#f4ec2a 30%,#f5c518 60%,#c98a00);border-radius:4px;border:1px solid #9d5cff"><a href="${esc(m.cta[1])}" style="display:inline-block;padding:14px 26px;font:700 15px Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#0a0a0a;text-decoration:none">${esc(m.cta[0])}</a></td></tr></table>` : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><title>${esc(m.subject)}</title></head>
<body style="margin:0;padding:0;background:#050506"><div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(m.lines[0] || '').replace(/&lt;\/?b&gt;/g, '')}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#050506"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:100%">
<tr><td style="background:#0d0d10;background-image:radial-gradient(60% 120% at 100% 100%,rgba(157,92,255,.30),rgba(0,0,0,0) 70%);padding:26px 32px;border-radius:12px 12px 0 0">${S.isVP ? `<a href="${siteUrl()}/vperformance" style="text-decoration:none"><img src="${logo}" width="280" alt="V PERFORMANCE" style="display:block;width:280px;max-width:100%;height:auto;border:0;color:#f5c518;font:900 22px Arial,sans-serif"></a>` : logo ? `<img src="${esc(logo)}" width="200" alt="${esc(S.name)}" style="display:block;width:200px;max-width:100%;height:auto;border:0;color:#f5c518;font:900 22px Arial,sans-serif">` : `<span style="font:900 24px Arial,sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#f5c518">${esc(S.name)}</span>`}</td></tr>
<tr><td height="3" style="height:3px;line-height:3px;font-size:0;background:#f5c518;background-image:linear-gradient(90deg,#9d5cff,#f4ec2a 50%,#c98a00)">&nbsp;</td></tr>
<tr><td style="background:#ffffff;padding:34px 32px;font:16px/1.55 'Segoe UI',Arial,sans-serif;color:#2a2a31">
<div style="font:700 11px Arial,sans-serif;letter-spacing:.22em;text-transform:uppercase;color:#7a4fd0;margin:0 0 8px">${esc(m.eyebrow || '')}</div>
<h1 style="margin:0 0 16px;font:900 30px/1.05 'Arial Narrow',Arial,sans-serif;text-transform:uppercase;color:#0b0b0e">${esc(m.heading || m.subject)}</h1>${lines}${cta}</td></tr>
<tr><td style="background:#0d0d10;padding:22px 32px;border-radius:0 0 12px 12px;font:13px/1.6 'Segoe UI',Arial,sans-serif;color:#a9adb8"><b style="color:#e9ebf0;letter-spacing:.06em;text-transform:uppercase">${esc(S.name)}</b>${S.isVP ? ' · Every repair. Every upgrade. One shop.' : ''}<br>${[esc(S.address), S.phoneRaw ? `<a href="tel:${S.phoneRaw}" style="color:#f4ec2a;text-decoration:none">${esc(S.phone)}</a>` : ''].filter(Boolean).join(' · ')}${S.hours ? '<br>' + esc(S.hours) : ''}${m.unsubscribe ? `<br><a href="${esc(m.unsubscribe)}" style="color:#a9adb8">Unsubscribe</a> from review requests and reminders.` : ''}</td></tr>
</table></td></tr></table></body></html>`;
}
const plain = (m, S = shopBrand(null)) => [m.heading && m.heading !== m.subject ? m.heading : '', ...m.lines.map(l => l.replace(/<\/?b>/g, '')), m.cta ? `${m.cta[0]}: ${m.cta[1]}` : '', '', [S.name, S.address, S.phoneRaw ? S.phone : ''].filter(Boolean).join(' · '), m.unsubscribe ? `Unsubscribe: ${m.unsubscribe}` : ''].filter((x, i) => x || i > 0).join('\n');

// Who gets what. ctx.customer / ctx.shop are rows with name, phone, email. Owner comes from env.
export function buildMessages(event, ctx) {
  const S = ctx.brand || shopBrand(ctx.shop);
  const copy = COPY[event]?.(ctx, S);
  if (!copy) return [];
  const targets = {
    customer: ctx.customer, shop: ctx.skipShop ? null : ctx.shop,
    owner: { email: process.env.OWNER_NOTIFY_EMAIL, phone: process.env.OWNER_NOTIFY_PHONE },
  };
  const out = [];
  for (const audience of ['customer', 'shop', 'owner']) {
    const m = copy[audience], who = targets[audience];
    if (!m || !who) continue;
    if (validEmail(who.email)) out.push({ audience, channel: 'email', to: String(who.email).trim().toLowerCase(), subject: m.subject, body: plain(m, S), html: emailHtml(m, S) });
    if (e164(who.phone) && m.sms && !(audience === 'customer' && ctx.customer?.sms === false)) out.push({ audience, channel: 'sms', to: e164(who.phone), subject: '', body: m.sms.slice(0, 480) });
  }
  return out;
}

async function sendEmail(m) {
  const key = process.env.RESEND_API_KEY, from = process.env.NOTIFY_FROM_EMAIL;
  if (!key || !from) return { status: 'skipped', error: 'Email is not set up (RESEND_API_KEY / NOTIFY_FROM_EMAIL).' };
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', signal: AbortSignal.timeout(8000),
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [m.to], subject: m.subject, html: m.html, text: m.body, ...(process.env.NOTIFY_REPLY_TO ? { reply_to: process.env.NOTIFY_REPLY_TO } : {}) }) });
  const j = await r.json().catch(() => ({}));
  return r.ok ? { status: 'sent', provider_id: String(j.id || '') } : { status: 'failed', error: String(j.message || r.status).slice(0, 300) };
}
async function sendSms(m) {
  const sid = process.env.TWILIO_ACCOUNT_SID, token = process.env.TWILIO_AUTH_TOKEN, from = process.env.TWILIO_FROM, svc = process.env.TWILIO_MESSAGING_SERVICE_SID;
  if (!sid || !token || !(from || svc)) return { status: 'skipped', error: 'Texting is not set up (TWILIO_*).' };
  const form = new URLSearchParams({ To: m.to, Body: m.body, ...(svc ? { MessagingServiceSid: svc } : { From: from }) });
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, { method: 'POST', signal: AbortSignal.timeout(8000),
    headers: { Authorization: 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' }, body: form });
  const j = await r.json().catch(() => ({}));
  return r.ok ? { status: 'sent', provider_id: String(j.sid || '') } : { status: 'failed', error: String(j.message || r.status).slice(0, 300) };
}

// Record (and in live mode, send) every message for one event. Never throws.
export async function notify(sql, event, ctx, ref) {
  const mode = notifyMode();
  if (mode === 'off') return [];
  try {
    if (ctx.shop?.id && ctx.shop.address === undefined) {
      const [cfg] = await sql`SELECT config->>'address' AS address, config->>'business_hours' AS hours, config->>'logo_url' AS logo_url, config->'booking'->>'tz' AS tz FROM vr_business_settings WHERE buyer_id=${ctx.shop.id}`.catch(() => []);
      ctx = { ...ctx, shop: { ...ctx.shop, address: cfg?.address || '', hours: cfg?.hours || '', logo_url: cfg?.logo_url || '', tz: cfg?.tz || '' } };
    }
    const messages = buildMessages(event, ctx);
    const results = await Promise.all(messages.map(async m => {
      const key = `${event}:${ref}:${m.audience}:${m.channel}`;
      const [row] = await sql`INSERT INTO vr_notifications(buyer_id,event,audience,channel,recipient,subject,body,dedupe_key,status)
        VALUES(${ctx.shop?.id ?? null},${event},${m.audience},${m.channel},${m.to},${m.subject},${m.body},${key},${mode === 'live' ? 'sending' : 'held'})
        ON CONFLICT(dedupe_key) DO NOTHING RETURNING id`;
      if (!row || mode !== 'live') return { key, status: row ? 'held' : 'duplicate' };
      let r;
      try { r = await (m.channel === 'email' ? sendEmail(m) : sendSms(m)); } catch (e) { r = { status: 'failed', error: String(e?.name || 'send error') }; }
      await sql`UPDATE vr_notifications SET status=${r.status},provider_id=${r.provider_id || null},error=${r.error || null},sent_at=${r.status === 'sent' ? new Date().toISOString() : null} WHERE id=${row.id}`;
      return { key, status: r.status };
    }));
    return results;
  } catch (e) {
    console.error('[notify]', event, e?.code || e?.name || 'error');
    return [];
  }
}

// Self-repair: send again the messages that failed in the last day (a provider hiccup), at most twice each.
// Only messages that already passed every rule (consent, opt-out, dedupe) are in the outbox, so nothing new is sent.
export async function retryFailed(sql, { limit = 20 } = {}) {
  if (notifyMode() !== 'live') return { retried: 0, sent: 0 };
  const rows = await sql`UPDATE vr_notifications SET status='sending' WHERE id IN (
      SELECT n.id FROM vr_notifications n LEFT JOIN vr_message_retries r ON r.message_id = n.id
      WHERE n.status='failed' AND coalesce(r.attempts, 0) < 2 AND n.created_at > now() - interval '1 day' ORDER BY n.id LIMIT ${limit} FOR UPDATE OF n SKIP LOCKED)
    RETURNING id, channel, recipient, subject, body`;
  if (rows.length) await sql`INSERT INTO vr_message_retries (message_id, attempts) SELECT unnest(${rows.map((r) => r.id)}::bigint[]), 1
    ON CONFLICT (message_id) DO UPDATE SET attempts = vr_message_retries.attempts + 1, last_at = now()`;
  let sent = 0;
  for (const row of rows) {
    const m = { to: row.recipient, subject: row.subject, body: row.body, html: undefined };
    let r;
    try { r = await (row.channel === 'email' ? sendEmail(m) : sendSms(m)); } catch (e) { r = { status: 'failed', error: String(e?.name || 'send error') }; }
    if (r.status === 'sent') sent++;
    await sql`UPDATE vr_notifications SET status=${r.status},provider_id=${r.provider_id || null},error=${r.error || null},sent_at=${r.status === 'sent' ? new Date().toISOString() : null} WHERE id=${row.id}`;
  }
  return { retried: rows.length, sent };
}

export const buyerRow = async (sql, id) => id ? (await sql`SELECT id,business_name,contact_name AS name,phone,email,token FROM buyers WHERE id=${id}`)[0] || null : null;
