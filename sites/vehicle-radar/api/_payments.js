// Records a card payment that Square has confirmed. Used by the webhook and by the return-from-checkout check,
// so both paths apply exactly the same rules. A payment is only recorded after re-reading it from Square
// with the right account's credentials and matching order, location, currency and amount.
import { notify, buyerRow, siteUrl, BOOKEDUP_BRAND } from './_notify.js';
import { scheduleFollowups } from './_followups.js';
import { setAsideFor, setAsidePct } from './_setaside.js';

export const paymentMatches = (payment, row) => payment?.order_id === row.square_order_id && payment.location_id === row.location_id
  && payment.amount_money?.currency === 'USD' && Number(payment.amount_money.amount) === Number(row.amount_cents);
const receiptOf = (payment) => (typeof payment.receipt_url === 'string' && /^https:\/\//.test(payment.receipt_url) ? payment.receipt_url : null);

// A customer paying a shop (estimate deposit or invoice). `request` is a vr_payment_requests row with root_estimate_id.
export async function applyShopPayment(sql, request, payment) {
  await sql.transaction([
    sql`SELECT pg_advisory_xact_lock(hashtextextended(${`vr-payment:${request.buyer_id}:${request.root_estimate_id}`},0))`,
    sql`UPDATE vr_payment_requests SET status='completed',square_payment_id=${payment.id},receipt_url=${receiptOf(payment)},completed_at=now() WHERE id=${request.id} AND status='pending'`,
    // Totals = online payments + counter payments (vr_manual_payments). Never online alone, or a counter payment is lost.
    sql`UPDATE vr_estimates e SET deposit_paid_cents=LEAST(e.deposit_cents,
        (SELECT coalesce(sum(p.amount_cents),0) FROM vr_payment_requests p WHERE p.estimate_id=e.id AND p.buyer_id=e.buyer_id AND p.status='completed')
        +(SELECT coalesce(sum(m.amount_cents),0) FROM vr_manual_payments m WHERE m.estimate_id=e.id AND m.buyer_id=e.buyer_id))
      WHERE e.id=${request.estimate_id} AND e.buyer_id=${request.buyer_id}`,
    sql`UPDATE vr_invoices i SET paid_cents=totals.paid,status=CASE WHEN totals.paid>=i.total_cents THEN 'paid' WHEN totals.paid>0 THEN 'partial' ELSE 'unpaid' END FROM (SELECT i2.id,LEAST(i2.total_cents,coalesce(e.deposit_paid_cents,0)
        +(SELECT coalesce(sum(p.amount_cents),0) FROM vr_payment_requests p WHERE p.invoice_id=i2.id AND p.buyer_id=i2.buyer_id AND p.status='completed')
        +(SELECT coalesce(sum(m.amount_cents),0) FROM vr_manual_payments m WHERE m.invoice_id=i2.id AND m.buyer_id=i2.buyer_id)) AS paid
      FROM vr_invoices i2 JOIN vr_jobs j ON j.id=i2.job_id AND j.buyer_id=i2.buyer_id JOIN vr_estimates e ON e.id=j.estimate_id AND e.buyer_id=j.buyer_id WHERE i2.buyer_id=${request.buyer_id} AND j.estimate_id=${request.root_estimate_id}) totals WHERE i.id=totals.id AND i.buyer_id=${request.buyer_id}`,
  ]);
  // Paid in full online: tell the customer and the shop (after the money is safely recorded), then line up the review request and reminder.
  const [paid] = await sql`SELECT i.id,i.total_cents,i.invoice_token,e.title,c.name,c.phone,c.email FROM vr_invoices i JOIN vr_jobs j ON j.id=i.job_id AND j.buyer_id=i.buyer_id
    JOIN vr_estimates e ON e.id=j.estimate_id AND e.buyer_id=j.buyer_id JOIN vr_customers c ON c.id=e.customer_id AND c.buyer_id=e.buyer_id
    WHERE i.buyer_id=${request.buyer_id} AND j.estimate_id=${request.root_estimate_id} AND i.status='paid'`.catch(() => []);
  if (paid) {
    await notify(sql, 'invoice_paid', { customer: { name: paid.name, phone: paid.phone, email: paid.email }, shop: await buyerRow(sql, request.buyer_id), title: paid.title, totalCents: paid.total_cents, link: `${siteUrl()}/customer?invoice=${encodeURIComponent(paid.invoice_token)}` }, `paid:${paid.id}`);
    await scheduleFollowups(sql, request.buyer_id, request.root_estimate_id);
  }
}

// A shop paying BookedUp. `bill` is a vr_shop_bills row.
export async function applyBillPayment(sql, bill, payment) {
  const [row] = await sql`UPDATE vr_shop_bills SET status='paid',paid_at=now(),paid_method='card_online',square_payment_id=${payment.id},receipt_url=${receiptOf(payment)}
    WHERE id=${bill.id} AND status='open' RETURNING *`;
  if (row) {
    const shop = await buyerRow(sql, row.buyer_id).catch(() => null);
    await notify(sql, 'bill_paid', { brand: BOOKEDUP_BRAND, shop: null, shopName: shop?.business_name || 'A shop', description: row.description, amountCents: row.amount_cents, setAside: setAsideFor(row.amount_cents).income_tax_cents, setAsidePct: setAsidePct() }, `bill-paid:${row.id}`);
  }
  return row;
}
