# Vehicle Radar demo and integration check

This loopback-only demo uses synthetic records and runs the actual Vehicle Radar API handlers against an embedded PostgreSQL database. It uses no production account, database, or payment processor. It starts with an empty inquiry inbox. Restart to reset it.

From the repository root with Node.js 22 or newer:

```sh
npm --prefix sites/vehicle-radar install --no-package-lock
npm --prefix tools/vehicle-radar-demo ci
node tools/vehicle-radar-demo/server.mjs
```

The server prints three local links and the demo PIN. Open V Performance, submit a clearly labeled test inquiry, and open its owner portal to see the lead and update its status. Open the admin console to view the assignment or provision a second business using the specialty checkboxes.

For the integration check, run the following in a separate terminal against a fresh demo server:

```sh
node tools/vehicle-radar-demo/integration.mjs
```

`node tools/vehicle-radar-demo/bookedup-integration.mjs` (server started with `VR_FAKE_SQUARE=1`, after `integration.mjs`) checks shop websites + lead routing, customer card payments (return check and webhook), review requests and reminders, and BookedUp billing. Fake Square only.

After `integration.mjs`, `business-integration.mjs` and `scheduling-integration.mjs`, `node tools/vehicle-radar-demo/owner-leads-integration.mjs` checks the owner console's full quote request view and New Leads review marks. `node tools/vehicle-radar-demo/shop-launch-integration.mjs` checks the guided Launch a shop setup (hours, brand, plan, go-live).

This check verifies intake, source attribution, tenant isolation, lead status, reassignment privacy, business prospect delivery, new account provisioning, and access link rotation and revocation. It creates synthetic records. Restart the server before a customer walkthrough. To test persistence across server restarts, set `VR_FIXTURE_DIR` to a directory reserved for synthetic data before starting the server and run the integration script with `--verify-persistence` after restarting.
