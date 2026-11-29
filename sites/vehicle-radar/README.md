# Vehicle Radar

Standalone automotive lead app (PPF, vinyl, fleet branding). Separate from the Chill Bros app:
its own Vercel project (`sa-ppf-wrap-quotes`) and its own Neon database (`sa-ppf-wrap-quotes`).

- `/` neutral customer quote page (local + commercial)
- `/vperformance` V Performance public site: `/vperformance` (home), `/services`, `/work`, `/about`, `/contact`, `/quote` (live quote form posting to `/api/lead`). Source in `vperformance/`.
- `/brand/` official brand kit: approved logos, icons, social graphics, `brand.css` design tokens (every page links it), `platform.css` dashboard layer, usage guide in `brand/README.md`
- `/owner` owner console (PIN in `ADMIN_PIN` env var)
- `/p/<token>` buyer (mechanic) portal, one private link per buyer
- `api/` Vercel functions: `lead` (public form), `owner` (PIN), `portal` (token)

## Lead scanner

`api/scan.js` + `api/_scanner.js` find businesses around the shop (25 km of 13850 O'Connor Rd by default) that buy PPF, wraps, fleet graphics or collision work, or that refer it: luxury/EV and franchise dealers, used lots, powersports/RV dealers, rental fleets, service-trade fleets (HVAC, plumbing, roofing, cleaning), towing, insurance agents, and repair/glass/tire shops. Wrap, tint, PPF, detailing and sign shops are excluded as competitors.

- Source: OpenStreetMap through the public Overpass API (ODbL). Every card links its OSM record and is marked unverified. No Google Places (its terms forbid storing or reselling Places content).
- `POST /api/scan` with `x-admin-pin`: body `{ limit (1-40, default 15), radius_km (3-60, default 25), assign }`. `assign: true` also delivers the new cards to the shop configured in `VPERFORMANCE_BUYER_ID`. Returns `{ ok, scanned, matched, added, assigned, cards: [{id, name, score, type}] }`.
- `GET /api/scan` is the daily Vercel cron (12:17 UTC). It needs `CRON_SECRET` set in Vercel and only adds `new` cards for owner review.
- Cards are discovery only. Nothing is ever sent to a prospect from here.
- Tests: `node tests/scanner.mjs` (also part of `npm test`).
