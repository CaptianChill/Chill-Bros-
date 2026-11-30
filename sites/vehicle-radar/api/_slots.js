// Shop calendar math. Pure functions plus one read helper that takes the sql client.
// Times are stored in UTC and shown in the shop's time zone (San Antonio = America/Chicago).

export const DEFAULT_BOOKING = Object.freeze({
  tz: 'America/Chicago',
  // weekday (0 = Sunday) -> [open hour, close hour] in shop time, null = closed. Matches the public site.
  hours: { 0: null, 1: [9, 19], 2: [9, 19], 3: [9, 19], 4: [9, 19], 5: [9, 19], 6: [10, 17] },
  slot_minutes: 60,     // one bookable drop-off / visit window
  capacity: 1,          // bookings allowed in the same window
  min_notice_hours: 12, // customers can't grab a slot sooner than this
  horizon_days: 21,     // how far ahead customers can book
  last_slot_before_close_minutes: 60,
});

const int = (v, lo, hi, d) => (Number.isInteger(v) && v >= lo && v <= hi ? v : d);
export function bookingConfig(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const hours = {};
  for (let d = 0; d < 7; d++) {
    const h = r.hours?.[d] ?? r.hours?.[String(d)];
    hours[d] = h === null ? null
      : Array.isArray(h) && h.length === 2 && Number.isInteger(h[0]) && Number.isInteger(h[1]) && h[0] >= 0 && h[1] <= 24 && h[0] < h[1] ? [h[0], h[1]]
      : DEFAULT_BOOKING.hours[d];
  }
  let tz = DEFAULT_BOOKING.tz;
  if (typeof r.tz === 'string') { try { new Intl.DateTimeFormat('en-US', { timeZone: r.tz }); tz = r.tz; } catch {} }
  return {
    tz, hours,
    slot_minutes: [15, 30, 45, 60, 90, 120, 180, 240].includes(r.slot_minutes) ? r.slot_minutes : DEFAULT_BOOKING.slot_minutes,
    capacity: int(r.capacity, 1, 20, DEFAULT_BOOKING.capacity),
    min_notice_hours: int(r.min_notice_hours, 0, 168, DEFAULT_BOOKING.min_notice_hours),
    horizon_days: int(r.horizon_days, 1, 90, DEFAULT_BOOKING.horizon_days),
    last_slot_before_close_minutes: int(r.last_slot_before_close_minutes, 0, 480, DEFAULT_BOOKING.last_slot_before_close_minutes),
  };
}

const parts = (date, tz) => Object.fromEntries(new Intl.DateTimeFormat('en-US', {
  timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
}).formatToParts(date).filter(p => p.type !== 'literal').map(p => [p.type, Number(p.value)]));
const offsetMinutes = (date, tz) => { const p = parts(date, tz); return (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(date.getTime() / 1000) * 1000) / 60000; };

// Wall-clock time in tz -> real instant (handles daylight saving).
export function zonedTime(y, m, d, h, min, tz) {
  const guess = Date.UTC(y, m - 1, d, h, min);
  const off = offsetMinutes(new Date(guess), tz);
  let t = guess - off * 60000;
  const off2 = offsetMinutes(new Date(t), tz);
  if (off2 !== off) t = guess - off2 * 60000;
  return new Date(t);
}

// Every open window from now to the horizon that still has room.
export function openSlots({ now = new Date(), busy = [], config = bookingConfig(), notice = true } = {}) {
  const c = config, slotMs = c.slot_minutes * 60000;
  const earliest = now.getTime() + (notice ? c.min_notice_hours * 3600000 : 0);
  const taken = busy.map(b => { const s = new Date(b.starts_at).getTime(); return [s, s + (b.minutes || c.slot_minutes) * 60000]; }).filter(([s]) => Number.isFinite(s));
  const today = parts(now, c.tz), out = [];
  for (let i = 0; i <= c.horizon_days; i++) {
    const day = new Date(Date.UTC(today.year, today.month - 1, today.day + i));
    const hours = c.hours[day.getUTCDay()];
    if (!hours) continue;
    const lastStart = hours[1] * 60 - Math.max(c.slot_minutes, c.last_slot_before_close_minutes);
    for (let m = hours[0] * 60; m <= lastStart; m += c.slot_minutes) {
      const start = zonedTime(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate(), Math.floor(m / 60), m % 60, c.tz).getTime();
      if (start < earliest) continue;
      const used = taken.filter(([s, e]) => s < start + slotMs && e > start).length;
      if (used < c.capacity) out.push(new Date(start).toISOString());
    }
  }
  return out;
}

export const isOpenSlot = (iso, args) => { const t = new Date(iso); return Number.isFinite(t.getTime()) && openSlots(args).includes(t.toISOString()); };

export function formatWhen(iso, tz = DEFAULT_BOOKING.tz) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(d).replace(/, (\d+:\d+)/, ' at $1');
}

// Everything already on the shop calendar: jobs not yet finished plus confirmed visits.
export async function loadBusy(sql, buyerId, config, excludeAppointmentId = null) {
  const rows = await sql`SELECT scheduled_at AS starts_at, ${config.slot_minutes}::int AS minutes FROM vr_jobs
      WHERE buyer_id=${buyerId} AND status<>'completed' AND scheduled_at > now() - interval '1 day'
    UNION ALL SELECT starts_at, duration_minutes FROM vr_appointments
      WHERE buyer_id=${buyerId} AND status='confirmed' AND starts_at > now() - interval '1 day' AND id IS DISTINCT FROM ${excludeAppointmentId}::bigint`;
  return rows.map(r => ({ starts_at: r.starts_at, minutes: Number(r.minutes) }));
}
