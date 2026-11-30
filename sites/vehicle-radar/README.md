# Vehicle Radar

Standalone automotive lead app (PPF, vinyl, fleet branding). Separate from the Chill Bros app:
its own Vercel project (`sa-ppf-wrap-quotes`) and its own Neon database (`sa-ppf-wrap-quotes`).

- `/` neutral customer quote page (local + commercial)
- `/vperformance` V Performance public site: `/vperformance` (home), `/services`, `/work`, `/about`, `/contact`, `/quote` (live quote form posting to `/api/lead`). Source in `vperformance/`.
- `/brand/` official brand kit: approved logos, icons, social graphics, `brand.css` design tokens (every page links it), `platform.css` dashboard layer, usage guide in `brand/README.md`
- `/owner` owner console (PIN in `ADMIN_PIN` env var)
- `/p/<token>` buyer (mechanic) portal, one private link per buyer
- `/onboarding` **Launch a shop**: 6-step guided setup (basics, services, hours and calendar, look, plan and tools, go live). Saves after every step (`config.setup`), writes the real booking calendar (`config.booking`), and the shop's logo and color show on its portal, workspace and customer documents (`shop-brand.js`). New shops start from `/owner` → Shops → **+ Launch a shop**.
- Plans: BookedUp (powered by Chill Pros) shop software tiers live in `api/_plans.js` (draft prices, edit there). The plan is recorded on the shop; nothing bills automatically yet.
- Shop first login: a welcome card on the portal and a **Get rolling** checklist on the workspace Today tab (first customer, estimate, approval, job, invoice), which hides itself once done.
- `api/` Vercel functions: `lead` (public form), `owner` (PIN), `portal` (token)

## Scheduling and customer messages

- **Calendar:** open times come from shop hours (Mon–Fri 9–7, Sat 10–5, San Antonio time), one booking per hour by default. Override per shop in `vr_business_settings.config.booking` (`hours`, `slot_minutes`, `capacity`, `min_notice_hours`, `horizon_days`).
- **Lead page `/p/<token>`:** *Schedule* on any customer quote books (or moves) a visit; the *Schedule* tab lists visits + jobs and the message log.
- **Quotes:** the shop picks who sets the drop-off time. "Customer picks" shows open slots on `/customer?token=…` right after approval.
- **Messages** (`api/_notify.js`, outbox table `vr_notifications`): lead received, visit booked/cancelled, quote sent/approved, job booked/moved, invoice sent/paid, to the customer, the shop (buyer phone/email) and the owner (`OWNER_NOTIFY_EMAIL`, `OWNER_NOTIFY_PHONE`).
  - `NOTIFY_MODE=preview` (default): logged as "preview", nothing sent.
  - `NOTIFY_MODE=live`: email via Resend (`RESEND_API_KEY`, `NOTIFY_FROM_EMAIL`, optional `NOTIFY_REPLY_TO`), text via Twilio (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` or `TWILIO_MESSAGING_SERVICE_SID`). A channel without keys is skipped.
  - `PUBLIC_SITE_URL` sets the links in messages (default `https://sa-ppf-wrap-quotes.vercel.app`).
- Needs migrations `004-payment-ledger.sql` and `005-scheduling-notifications.sql` (after 001–003).
