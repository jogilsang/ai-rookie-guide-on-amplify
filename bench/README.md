# Benchmark: `db lint` against the gate

Run it: `node scripts/bench.mjs` (Docker and the AWS CLI; no AWS credentials). Result: `evidence/09_benchmark.txt`.

**Read it as a regression set, not as an independent measurement.** The author of the gate wrote every case.
The set was also changed after results came in:

- Four first labels were wrong. `b02`, `b08`, `b09` and `b10` were written with plain Postgres habits, and Amplify had
  already protected them (event triggers turn RLS on and make views `security_invoker`; function execute is not granted
  by default). The originals are kept as safe cases `s09`–`s12`; `b02` and `b08`–`b10` now remove the protection.
- `b11` and `b12` were added after a review wrote two leaks that the gate passed (a table with no text column, and a
  search function that returns everything for `%`). The gate was fixed, and `s13` added as their safe counterpart.

- `b13`–`b16` were added to probe suspected blind spots (a parent row with children, a cascading parent, a leak behind 60
  seeded rows, a column-level grant). The gate of that moment missed `b15` and `b16`. `b13` was then narrowed to the
  delete policy alone.

- `b17` was added after a review found the gate missed a function that leaks only for NULL; NULL is now tried.

- `s14` and `b18` were added when running the gate on this course showed it called any writing function a leak.

The gate is run without `--public`, so the intentionally public menu `s08` counts as its false alarm.
