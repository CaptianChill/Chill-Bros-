# FlowBuilt national sales overhaul — delivery record

December 11, 2026. Production publication status and URLs are recorded below after release verification. This document distinguishes delivered software from merchant setup and operational fulfillment.

## Implemented

- Six customer needs on the homepage; five service categories plus a guided starting page.
- Twenty public pages, including focused campaign landing pages, transparent retail pricing, payment terms, FAQs, portfolio examples and a fictional owner-workflow demo.
- Existing FlowBuilt logo, fonts and palette retained. No owner name in customer-facing pages, campaign copy, generated quotes or proposal templates. Future AI drafts are instructed to sign as FlowBuilt team.
- Current retail catalog synchronized with delivery tools and staff quote helpers. Obsolete checkout URLs removed from active tools; retired offers are retained for historical records and rejected for new sales. Existing accepted amounts are not rewritten.
- Lead subscriptions require explicit fulfillment-capacity confirmation before recording a sale. Recurring terms remain separate from one-time 50/50 terms.
- Signed Square webhook validation retained; concurrent completed-event replays now produce one payment record and one owner payment event.
- In the Call Desk branch: diagnose-first AI instructions, focused four-page fillable PDF proposals, exact supplied logo in PDF headers, and no automatic historical customer discount.
- Owner-only national workflow: recommended service, segmentation, evidence/date, contact permissions, suppression, proposal delivery, fulfillment, payments, costs, campaign attribution and contact history.
- Recorded referral eligibility uses 15% of eligible collected initial fees after clearance and refund period; exclusions apply. Concurrent duplicate payout/payment references are blocked and recorded payouts are locked. No payout is initiated by this UI.
- Actual profit is unknown until fulfillment cost is entered and accounts for the eligible referral reward. This is owner-entered accounting, not automatic Square reconciliation.
- Suppression is persisted, follows matching business-phone duplicates and blocks call initiation/coaching/follow-up assistance. External communication tools still need to consult suppression.
- Acuario's existing live customer record was updated to “Meeting completed - no sale” with an owner-supplied factual note. The original meeting, proposals and history remain. No reason, permanent refusal or automatic follow-up was invented.

## Sales materials

- [Campaign preview](sites/flowhq/marketing/national-launch/preview.html): 11 campaigns × three PNG formats, 33 images total.
- [Captions](sites/flowhq/marketing/national-launch/captions.md), 11 email templates and 11 short video scripts in the same folder.
- [Current research, channel rules, sales script, seven-day launch schedule and owner checklist](sites/flowhq/marketing/national-launch/research-and-launch.md).
- [Research queue](sites/flowhq/marketing/national-launch/national-research-queue.csv): eight public-source candidates across three states. These are unqualified research records; no buying intent, deficiency, Google condition or contact permission is invented. They were not bulk-imported into customer records.

Campaign files are drafts outside the public web directory. No advertising, bulk email, social posting, customer message, real-money test or referral payout was performed.

## Capability evidence and limits

| Capability | Evidence | Status |
|---|---|---|
| AI-assisted business / listing research | Existing `customer-research.ts`, `flowbrain.js`, lead-bot and site-check modules | Source reviewed. Claude configured in Call Desk metadata; no new paid model research test performed. OpenAI absent from relevant project-level environment metadata. |
| Industry and location matching | Customer-specific research input and returned-source validation | Implemented checks; exact match still requires review per opportunity. |
| Recent customer request discovery | Dated-source filtering in Call Desk research | Candidate discovery; not verified inventory or permission to resell. |
| Freshness and duplicates | Existing lead-quality/opportunity tests and request source/date checks | Automated checks pass. Individual opportunities require current evidence. |
| Qualification / permission | Existing lead standards and readiness gates | Implemented gates; no claim that every saved lead is qualified or permission-verified. |
| Exclusive assignment | Existing owner assignment modules | Source reviewed. One assignment does not by itself prove market exclusivity or customer consent. |
| Appointment confirmation | Existing meeting/calendar modules | Local records exist. Google synchronization is not verified or sold as included. Relevant project-level OAuth credentials were not found. |
| Customer proposals | Focused PDF generation, archive and authenticated download routes | Locally tested PDF, fields, calculations and archive behavior. Typed approval fields are not a full e-signature audit service. |
| Owner dashboard / follow-up | Existing hub plus new owner-only workflow | Persistence, permissions and responsive layout tested on isolated branches. |
| Payment collection | Existing webhook plus new replay protection | Synthetic non-charging validation passes. Hosted checkout, merchant reconciliation, receipts and balances are blocked as described below. |

## Exact payment blocker

The FlowBuilt `flowhq` project's environment metadata includes a webhook signature key but no project-level `SQUARE_ACCESS_TOKEN` or `SQUARE_LOCATION_ID`. Its current source does not provide a verified customer-order/deposit/balance checkout implementation. A connected core Chill Pros payment path in the same repository is a separate working integration and was left intact.

To finish: securely connect the intended merchant and location with the required Orders/Payments/Invoices/Customers access; provide sandbox credentials/location and sandbox webhook configuration; agree written refund/renewal/credit terms; then test multi-service totals, deposits, balance invoices, failed payments, receipts, merchant matching and duplicate-checkout behavior. No claim is made that these unavailable production flows are functioning. Current public buttons create inquiries, not charges.

## Validation record

- Seven FlowBuilt test files pass, reported as 30 Node test results. Additional assertions cover all 22 retail offers, matching delivery prices, deposits, removal of automatic introductory discounts, owner-name removal and truthful demo forms.
- Public browser audit: 20 pages at 320, 390, 768 and 1440px; no horizontal overflow or browser exceptions; internal links/assets and 11 campaign destinations checked.
- Service-selection flow and a simulated form submission pass. Campaign attribution reaches the submitted inquiry payload. The form request was intercepted, so no real customer request was submitted in this browser test.
- Isolated FlowBuilt API check: owner/rep permissions, actual returned catalog/delivery prices, signature rejection and simultaneous webhook replays pass. Synthetic payment events are database fixtures, not Square transactions.
- Call Desk type checking and production build pass; focused four-page PDF test passes, including deposit arithmetic and AcroForm fields.
- Isolated Call Desk owner UI and database persistence checks pass. Final run (Dec 11, isolated QA branches): representative denied owner finances, concurrent duplicate referral/payment references blocked, recorded payout locked, suppression follows duplicate business phones, suppressed call start rejected.
- Proposal downloads (`scripts/check-national-downloads.cjs`): archive and PDFs owner-only, cross-site creation refused, valid PDF served with no-store, no owner name/phone/address in the PDF, unpurchased delivery version withheld, invalid versions rejected.
- Production databases checked after QA: no QA users, payments or events present.
- Existing live audio, actual merchant checkout, real notification delivery, cross-state legal clearance and sales fulfillment were not established by a build or synthetic fixture.

## Remaining operational work

1. Complete the merchant setup and non-charging payment acceptance tests above.
2. Approve the prepared campaigns and enter a valid business postal address before commercial email. No campaign publication is assumed.
3. Confirm deliverable scope, delivery capacity and written refund/renewal/credit terms before selling subscriptions.
4. Qualify research candidates and verify contact rules/permission before outreach. The eight-record queue is a starting point, not a completed national prospect database. Full state-by-state outbound legal clearance and representative competitor complaint-rate research remain incomplete; current research marks its limits.
5. Customer-specific Command Center integrations require a scoped demonstration and delivery tests. Do not sell calendar synchronization, autonomous website execution or guaranteed lead volumes as already operational.

## Release links

Preview deployments (not production; Vercel-protected, team access required):

- FlowBuilt public site + owner app: branch `codex/flowbuilt-national-overhaul` @ `7fc8754`, deployment `dpl_4xCrRsPkNiccXStEtijNEAJM2VXq` — READY. About and pricing pages fetched: 200, CSP hash matches the inline tracker, no owner name.
- Call Desk: branch `codex/flowbuilt-national-sales` @ `aac656c`, deployment `dpl_C6CX5P2T6wN6KNsSfq1UU2MbYfQz` — READY. Anonymous `/api/national-sales` returns 403.
- PRs: Chill-Bros- #376 and flowbuilt-calldesk #2, both draft and stacked on earlier codex branches. Not merged and not promoted to production; production FlowBuilt still serves `7f3124b`. Promotion is an owner decision.
