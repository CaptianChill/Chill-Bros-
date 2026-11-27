# Vehicle Radar jobs test

Checks the estimate → approval → work order → invoice → payment/refund → receipt flow and shop isolation,
using the real API handlers against a throwaway local PostgreSQL (through `psql`, no npm install needed).

```sh
TEST_PG_URL="postgresql://user@/db?host=/tmp&port=5432" node --import ./register.mjs jobs.test.mjs
# UI walkthrough server (seed first): psql "$TEST_PG_URL" -f seed.sql && node --import ./register.mjs server.mjs
```

Never point TEST_PG_URL at the production database: the test drops and recreates tables.
